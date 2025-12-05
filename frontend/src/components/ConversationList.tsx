import React, { useState, useEffect } from 'react';
import {
  Box,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
  Typography,
  IconButton,
  Fab,
  Dialog,
  DialogTitle,
  DialogContent,
  TextField,
  DialogActions,
  Button,
  Paper,
  Divider,
} from '@mui/material';
import {
  Add as AddIcon,
  Delete as DeleteIcon,
  Chat as ChatIcon,
} from '@mui/icons-material';
import { Conversation } from '../types';
import { fetchConversations, createConversation, deleteConversation } from '../services/api';
import { useConversation } from '../context/ConversationContext';

interface ConversationListProps {
  onConversationSelect: (conversationId: string) => void;
  selectedConversationId?: string;
}

const ConversationList: React.FC<ConversationListProps> = ({
  onConversationSelect,
  selectedConversationId,
}) => {
  const { state, dispatch } = useConversation();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [newConversationDialogOpen, setNewConversationDialogOpen] = useState(false);
  const [newConversationTitle, setNewConversationTitle] = useState('');

  // Load conversations on component mount
  useEffect(() => {
    loadConversations();
  }, []);

  // Update local conversations when context changes
  useEffect(() => {
    setConversations(state.conversations);
  }, [state.conversations]);

  const loadConversations = async () => {
    try {
      setIsLoading(true);
      const conversationList = await fetchConversations();
      setConversations(conversationList);
      dispatch({ type: 'SET_CONVERSATIONS', payload: conversationList });
    } catch (error) {
      console.error('Failed to load conversations:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateConversation = async () => {
    try {
      const title = newConversationTitle.trim() || 'New Conversation';
      const newConv = await createConversation(title);
      setConversations(prev => [newConv, ...prev]);
      dispatch({ type: 'ADD_CONVERSATION', payload: newConv });
      setNewConversationDialogOpen(false);
      setNewConversationTitle('');
      onConversationSelect(newConv.id);
    } catch (error) {
      console.error('Failed to create conversation:', error);
    }
  };

  const handleDeleteConversation = async (conversationId: string, event: React.MouseEvent) => {
    event.stopPropagation(); // Prevent selecting the conversation
    
    try {
      await deleteConversation(conversationId);
      setConversations(prev => prev.filter(c => c.id !== conversationId));
      dispatch({ type: 'DELETE_CONVERSATION', payload: conversationId });
      
      // If the deleted conversation was selected, clear the selection
      if (selectedConversationId === conversationId) {
        onConversationSelect('');
      }
    } catch (error) {
      console.error('Failed to delete conversation:', error);
    }
  };

  const formatDate = (date: Date) => {
    const d = new Date(date);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    
    if (d.toDateString() === today.toDateString()) {
      return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } else if (d.toDateString() === yesterday.toDateString()) {
      return 'Yesterday';
    } else {
      return d.toLocaleDateString();
    }
  };

  const getConversationPreview = (conversation: Conversation) => {
    if (conversation.messages.length === 0) {
      return 'No messages';
    }
    
    const lastMessage = conversation.messages[conversation.messages.length - 1];
    const content = lastMessage.content;
    return content.length > 50 ? content.substring(0, 50) + '...' : content;
  };

  return (
    <Box height="100%" display="flex" flexDirection="column">
      <Box p={2} borderBottom="1px solid #eee">
        <Typography variant="h6">Conversations</Typography>
      </Box>
      
      <Box flex={1} overflow="auto">
        {isLoading ? (
          <Box p={2} textAlign="center">
            <Typography>Loading conversations...</Typography>
          </Box>
        ) : conversations.length === 0 ? (
          <Box p={2} textAlign="center" color="text.secondary">
            <ChatIcon sx={{ fontSize: 48, mb: 1 }} />
            <Typography>No conversations yet</Typography>
            <Typography variant="body2">
              Create a new conversation to get started
            </Typography>
          </Box>
        ) : (
          <List>
            {conversations.map((conversation) => (
              <ListItem
                key={conversation.id}
                disablePadding
                secondaryAction={
                  <IconButton
                    edge="end"
                    aria-label="delete"
                    onClick={(e) => handleDeleteConversation(conversation.id, e)}
                  >
                    <DeleteIcon />
                  </IconButton>
                }
              >
                <ListItemButton
                  selected={selectedConversationId === conversation.id}
                  onClick={() => onConversationSelect(conversation.id)}
                >
                  <ListItemText
                    primary={conversation.title}
                    secondary={`${getConversationPreview(conversation)} • ${formatDate(conversation.updatedAt)}`}
                  />
                </ListItemButton>
              </ListItem>
            ))}
          </List>
        )}
      </Box>
      
      <Divider />
      
      <Box p={2}>
        <Fab
          color="primary"
          aria-label="add"
          onClick={() => setNewConversationDialogOpen(true)}
          sx={{ position: 'absolute', bottom: 16, right: 16 }}
        >
          <AddIcon />
        </Fab>
      </Box>
      
      <Dialog
        open={newConversationDialogOpen}
        onClose={() => setNewConversationDialogOpen(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>New Conversation</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            margin="dense"
            label="Title (optional)"
            fullWidth
            variant="outlined"
            value={newConversationTitle}
            onChange={(e) => setNewConversationTitle(e.target.value)}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setNewConversationDialogOpen(false)}>Cancel</Button>
          <Button onClick={handleCreateConversation} variant="contained">Create</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default ConversationList;