import React, { useState, useEffect } from 'react';
import {
  AppBar,
  Box,
  CssBaseline,
  Drawer,
  IconButton,
  Toolbar,
  Typography,
  useTheme,
  useMediaQuery,
  Divider,
  Button,
} from '@mui/material';
import {
  Menu as MenuIcon,
  Chat as ChatIcon,
  Close as CloseIcon,
} from '@mui/icons-material';
import ConversationList from './components/ConversationList';
import ChatView from './components/ChatView';
import { useConversation } from './context/ConversationContext';

const drawerWidth = 300;

const App: React.FC = () => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const [mobileOpen, setMobileOpen] = useState(false);
  const [selectedConversationId, setSelectedConversationId] = useState<string>('');
  const { state, dispatch } = useConversation();

  const handleDrawerToggle = () => {
    setMobileOpen(!mobileOpen);
  };

  const handleConversationSelect = (conversationId: string) => {
    setSelectedConversationId(conversationId);
    if (isMobile) {
      setMobileOpen(false);
    }
  };

  const handleNewChat = () => {
    setSelectedConversationId('');
    if (isMobile) {
      setMobileOpen(false);
    }
  };

  const drawer = (
    <Box>
      <Toolbar>
        <Typography variant="h6" noWrap component="div">
          DeepResearch Agent
        </Typography>
      </Toolbar>
      <Divider />
      <ConversationList
        onConversationSelect={handleConversationSelect}
        selectedConversationId={selectedConversationId}
      />
    </Box>
  );

  const getAppBarTitle = () => {
    if (!selectedConversationId) {
      return 'DeepResearch Agent';
    }
    
    const conversation = state.conversations.find(c => c.id === selectedConversationId);
    return conversation ? conversation.title : 'DeepResearch Agent';
  };

  return (
    <Box sx={{ display: 'flex' }}>
      <CssBaseline />
      <AppBar
        position="fixed"
        sx={{
          width: { md: `calc(100% - ${drawerWidth}px)` },
          ml: { md: `${drawerWidth}px` },
        }}
      >
        <Toolbar>
          <IconButton
            color="inherit"
            aria-label="open drawer"
            edge="start"
            onClick={handleDrawerToggle}
            sx={{ mr: 2, display: { md: 'none' } }}
          >
            {mobileOpen ? <CloseIcon /> : <MenuIcon />}
          </IconButton>
          <Typography variant="h6" noWrap component="div" sx={{ flexGrow: 1 }}>
            {getAppBarTitle()}
          </Typography>
          <Button
            color="inherit"
            startIcon={<ChatIcon />}
            onClick={handleNewChat}
          >
            New Chat
          </Button>
        </Toolbar>
      </AppBar>
      <Box
        component="nav"
        sx={{ width: { md: drawerWidth }, flexShrink: { md: 0 } }}
      >
        <Drawer
          variant={isMobile ? 'temporary' : 'persistent'}
          open={isMobile ? mobileOpen : true}
          onClose={handleDrawerToggle}
          ModalProps={{
            keepMounted: true, // Better open performance on mobile.
          }}
          sx={{
            '& .MuiDrawer-paper': {
              boxSizing: 'border-box',
              width: drawerWidth,
            },
          }}
        >
          {drawer}
        </Drawer>
      </Box>
      <Box
        component="main"
        sx={{
          flexGrow: 1,
          p: 0,
          width: { md: `calc(100% - ${drawerWidth}px)` },
          height: '100vh',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <Toolbar />
        <ChatView
          conversationId={selectedConversationId}
          onNewConversation={handleConversationSelect}
        />
      </Box>
    </Box>
  );
};

export default App;