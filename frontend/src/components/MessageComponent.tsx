import React from 'react';
import { Message } from '../types';
import {
  Card,
  CardContent,
  Typography,
  Box,
  Chip,
  Avatar,
  IconButton,
  Tooltip,
  Collapse,
  useTheme,
} from '@mui/material';
import {
  ContentCopy as CopyIcon,
  Edit as EditIcon,
  Refresh as RefreshIcon,
  ExpandMore as ExpandMoreIcon,
  ExpandLess as ExpandLessIcon,
  Person as PersonIcon,
  SmartToy as BotIcon,
  Build as ToolIcon,
  Psychology as AgentIcon,
  Settings as SystemIcon,
} from '@mui/icons-material';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';

interface MessageComponentProps {
  message: Message;
  onCopy?: (message: Message) => void;
  onEdit?: (message: Message) => void;
  onRetry?: (message: Message) => void;
  isStreaming?: boolean;
}

const MessageComponent: React.FC<MessageComponentProps> = ({
  message,
  onCopy,
  onEdit,
  onRetry,
  isStreaming,
}) => {
  const theme = useTheme();
  const [expanded, setExpanded] = React.useState(false);

  const getAvatar = () => {
    switch (message.role) {
      case 'user':
        return <Avatar sx={{ bgcolor: theme.palette.primary.main }}><PersonIcon /></Avatar>;
      case 'assistant':
        return <Avatar sx={{ bgcolor: theme.palette.secondary.main }}><BotIcon /></Avatar>;
      case 'system':
        return <Avatar sx={{ bgcolor: theme.palette.grey[500] }}><SystemIcon /></Avatar>;
      case 'tool':
        return <Avatar sx={{ bgcolor: theme.palette.warning.main }}><ToolIcon /></Avatar>;
      case 'agent':
        return <Avatar sx={{ bgcolor: theme.palette.success.main }}><AgentIcon /></Avatar>;
      default:
        return <Avatar sx={{ bgcolor: theme.palette.grey[500] }}>?</Avatar>;
    }
  };

  const getRoleColor = () => {
    switch (message.role) {
      case 'user':
        return theme.palette.primary.main;
      case 'assistant':
        return theme.palette.secondary.main;
      case 'system':
        return theme.palette.grey[500];
      case 'tool':
        return theme.palette.warning.main;
      case 'agent':
        return theme.palette.success.main;
      default:
        return theme.palette.grey[500];
    }
  };

  const handleCopy = () => {
    if (onCopy) {
      onCopy(message);
    } else {
      navigator.clipboard.writeText(message.content);
    }
  };

  const handleEdit = () => {
    if (onEdit) {
      onEdit(message);
    }
  };

  const handleRetry = () => {
    if (onRetry) {
      onRetry(message);
    }
  };

  const formatTimestamp = (date: Date) => {
    return new Date(date).toLocaleTimeString();
  };

  return (
    <Card sx={{ mb: 2, borderLeft: `4px solid ${getRoleColor()}` }}>
      <CardContent>
        <Box display="flex" alignItems="flex-start" gap={2}>
          {getAvatar()}
          <Box flex={1}>
            <Box display="flex" alignItems="center" gap={1} mb={1}>
              <Typography variant="subtitle2" color="text.secondary">
                {message.role.charAt(0).toUpperCase() + message.role.slice(1)}
              </Typography>
              <Chip
                label={message.messageType.replace('_', ' ')}
                size="small"
                variant="outlined"
                color="primary"
              />
              <Typography variant="caption" color="text.secondary">
                {formatTimestamp(message.timestamp)}
              </Typography>
            </Box>
            
            {message.messageType === 'agent_call' && (
              <Box sx={{ mb: 1 }}>
                <Typography variant="body2" color="text.secondary">
                  <strong>Agent:</strong> {message.agentCalls?.[0]?.name}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  <strong>Task:</strong> {message.agentCalls?.[0]?.task}
                </Typography>
              </Box>
            )}
            
            {message.messageType === 'agent_result' && (
              <Box sx={{ mb: 1 }}>
                <Typography variant="body2" color="text.secondary">
                  <strong>Agent Result:</strong> {message.agentResults?.[0]?.agentCallId}
                </Typography>
              </Box>
            )}
            
            {message.messageType === 'tool_call' && (
              <Box sx={{ mb: 1 }}>
                <Typography variant="body2" color="text.secondary">
                  <strong>Tool:</strong> {message.toolCalls?.[0]?.name}
                </Typography>
                <Box sx={{ mt: 1 }}>
                  <IconButton
                    size="small"
                    onClick={() => setExpanded(!expanded)}
                    aria-label="show tool arguments"
                  >
                    {expanded ? <ExpandLessIcon /> : <ExpandMoreIcon />}
                    <Typography variant="caption">Arguments</Typography>
                  </IconButton>
                  <Collapse in={expanded} timeout="auto" unmountOnExit>
                    <Box sx={{ mt: 1, p: 1, bgcolor: 'grey.100', borderRadius: 1 }}>
                      <Typography variant="body2" component="pre">
                        {JSON.stringify(message.toolCalls?.[0]?.arguments, null, 2)}
                      </Typography>
                    </Box>
                  </Collapse>
                </Box>
              </Box>
            )}
            
            {message.messageType === 'tool_result' && (
              <Box sx={{ mb: 1 }}>
                <Typography variant="body2" color="text.secondary">
                  <strong>Tool Result:</strong>
                </Typography>
                <Box sx={{ mt: 1, p: 1, bgcolor: 'grey.100', borderRadius: 1, maxHeight: 200, overflow: 'auto' }}>
                  <Typography variant="body2" component="pre">
                    {JSON.stringify(message.toolResults?.[0]?.result, null, 2)}
                  </Typography>
                </Box>
              </Box>
            )}
            
            <Box sx={{ mt: 1 }}>
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                components={{
                  code({ node, className, children, ...props }: any) {
                    const match = /language-(\w+)/.exec(className || '');
                    const inline = props.inline || false;
                    return !inline && match ? (
                      <SyntaxHighlighter
                        style={vscDarkPlus}
                        language={match[1]}
                        PreTag="div"
                        {...props}
                      >
                        {String(children).replace(/\n$/, '')}
                      </SyntaxHighlighter>
                    ) : (
                      <code className={className} {...props}>
                        {children}
                      </code>
                    );
                  },
                }}
              >
                {message.content}
              </ReactMarkdown>
            </Box>
            
            <Box display="flex" gap={1} mt={1}>
              <Tooltip title="Copy">
                <IconButton size="small" onClick={handleCopy}>
                  <CopyIcon fontSize="small" />
                </IconButton>
              </Tooltip>
              {message.role === 'user' && (
                <Tooltip title="Edit">
                  <IconButton size="small" onClick={handleEdit}>
                    <EditIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
              )}
              {message.role === 'assistant' && (
                <Tooltip title="Retry">
                  <IconButton size="small" onClick={handleRetry}>
                    <RefreshIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
              )}
            </Box>
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
};

export default MessageComponent;