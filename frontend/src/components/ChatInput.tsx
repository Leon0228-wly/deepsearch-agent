import React, { useState, useRef, useEffect } from 'react';
import {
  Box,
  TextField,
  IconButton,
  Paper,
  CircularProgress,
  Typography,
} from '@mui/material';
import { Send as SendIcon } from '@mui/icons-material';
import { ChatRequest } from '../types';
import { ApiService } from '../services/api';

interface ChatInputProps {
  onMessageSent: (request: ChatRequest) => void;
  disabled?: boolean;
  conversationId?: string;
  isWaitingForHumanInput?: boolean;
}

const ChatInput: React.FC<ChatInputProps> = ({
  onMessageSent,
  disabled = false,
  conversationId,
  isWaitingForHumanInput = false,
}) => {
  const [message, setMessage] = useState('');
  const [isSending, setIsSending] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const handleSend = async () => {
    if (!message.trim() || isSending) return;

    setIsSending(true);
    const request: ChatRequest = {
      conversationId,
      message: message.trim(),
      stream: true,
    };

    try {
      onMessageSent(request);
      setMessage('');
    } catch (error) {
      console.error('Error sending message:', error);
    } finally {
      setIsSending(false);
    }
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      handleSend();
    }
  };

  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.focus();
    }
  }, []);

  return (
    <Paper
      elevation={3}
      sx={{
        p: 2,
        borderRadius: 2,
        position: 'sticky',
        bottom: 0,
        zIndex: 100,
      }}
    >
      <Box display="flex" alignItems="flex-end" gap={2}>
        <TextField
          inputRef={inputRef}
          multiline
          maxRows={4}
          fullWidth
          placeholder="Type your message here..."
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={disabled || isSending}
          variant="outlined"
          sx={{
            '& .MuiOutlinedInput-root': {
              borderRadius: 2,
            },
          }}
        />
        <IconButton
          color="primary"
          onClick={handleSend}
          disabled={!message.trim() || disabled || isSending}
          sx={{
            bgcolor: 'primary.main',
            color: 'white',
            '&:hover': {
              bgcolor: 'primary.dark',
            },
            '&:disabled': {
              bgcolor: 'action.disabled',
            },
            p: 1.5,
          }}
        >
          {isSending ? (
            <CircularProgress size={24} color="inherit" />
          ) : (
            <SendIcon />
          )}
        </IconButton>
      </Box>
      <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: 'block' }}>
        Press Enter to send, Shift+Enter for new line
        {disabled && (
          <Box component="span" sx={{ ml: 1, color: 'error.main' }}>
            • {isWaitingForHumanInput ? 'Waiting for human input' : 'Disconnected from server'}
          </Box>
        )}
      </Typography>
    </Paper>
  );
};

export default ChatInput;