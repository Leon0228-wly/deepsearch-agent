import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Box, Typography, CircularProgress, Alert, Fab, Chip, IconButton } from '@mui/material';
import { Chat as ChatIcon, Refresh as RefreshIcon } from '@mui/icons-material';
import MessageComponent from './MessageComponent';
import ChatInput from './ChatInput';
import HumanInLoopComponent from './HumanInLoopComponent';
import { Message, ChatRequest, WebSocketMessage } from '../types';
import { getConversationMessages } from '../services/api';
import { useConversation } from '../context/ConversationContext';
import WebSocketManager from '../services/WebSocketManager';

interface ChatViewProps {
  conversationId?: string;
  onNewConversation?: (conversationId: string) => void;
}

const ChatView: React.FC<ChatViewProps> = ({ conversationId, onNewConversation }) => {
  const { state, dispatch } = useConversation();
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentConversationId, setCurrentConversationId] = useState<string | undefined>(conversationId);
  const [isConnected, setIsConnected] = useState(false);
  const [reconnectAttempts, setReconnectAttempts] = useState(0);
  const [streamingMessage, setStreamingMessage] = useState<Message | null>(null);
  const [humanInputRequest, setHumanInputRequest] = useState<any>(null);
  const [isWaitingForHumanInput, setIsWaitingForHumanInput] = useState(false);
  const wsManagerRef = useRef<WebSocketManager | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Load conversation if conversationId is provided
  useEffect(() => {
    if (conversationId && conversationId !== currentConversationId) {
      setCurrentConversationId(conversationId);
      loadConversation(conversationId);
    } else if (!conversationId) {
      // Reset to new conversation
      setMessages([]);
      setCurrentConversationId(undefined);
    }
  }, [conversationId]);

  // Use refs to store the latest callback functions to avoid stale closures
  const handleConnectionChangeRef = useRef<(connected: boolean) => void>(() => {});
  const handleWebSocketMessageRef = useRef<(message: WebSocketMessage) => void>(() => {});
  
  // Handle connection state changes
  handleConnectionChangeRef.current = (connected: boolean) => {
    setIsConnected(connected);
    if (connected) {
      setError(null);
      setReconnectAttempts(0);
    } else {
      setReconnectAttempts(prev => {
        const newAttempts = prev + 1;
        if (newAttempts >= 10) {
          setError('Connection lost. Please refresh the page or try reconnecting manually.');
        }
        return newAttempts;
      });
    }
  };
  
  // Initialize refs for the handlers
  useEffect(() => {
    handleWebSocketMessageRef.current = (message: WebSocketMessage) => {
      switch (message.type) {
        case 'conversation_id':
          setCurrentConversationId(message.conversationId);
          // Notify parent component about the new conversation ID
          if (onNewConversation && message.conversationId) {
            onNewConversation(message.conversationId);
          }
          break;
          
        case 'message_start':
          const newMessage: Message = {
            id: message.messageId || '',
            role: (message.role as any) || 'assistant',
            content: message.content || '',
            messageType: (message.messageType as any) || 'assistant',
            timestamp: new Date(),
          };
          setStreamingMessage(newMessage);
          break;
          
        case 'content':
          if (streamingMessage) {
            setStreamingMessage({
              ...streamingMessage,
              content: streamingMessage.content + (message.content || ''),
            });
          }
          break;
          
        case 'agent_call':
          if (streamingMessage) {
            setStreamingMessage({
              ...streamingMessage,
              messageType: 'agent_call',
              agentCalls: [{
                id: '',
                name: message.agentName || '',
                task: message.task || '',
                inputData: {},
              }],
            });
          }
          break;
          
        case 'agent_result':
          if (streamingMessage) {
            setStreamingMessage({
              ...streamingMessage,
              messageType: 'agent_result',
              agentResults: [{
                agentCallId: '',
                result: message.result || '',
              }],
            });
          }
          break;
          
        case 'tool_call':
          if (streamingMessage && message.toolCalls) {
            setStreamingMessage({
              ...streamingMessage,
              messageType: 'tool_call',
              toolCalls: message.toolCalls,
            });
          }
          break;
          
        case 'tool_result':
          if (streamingMessage && message.toolResults) {
            setStreamingMessage({
              ...streamingMessage,
              messageType: 'tool_result',
              toolResults: message.toolResults,
            });
          }
          break;
          
        case 'message_end':
          if (streamingMessage) {
            const finalMessage = {
              ...streamingMessage,
              content: streamingMessage.content,
            };
            setMessages(prev => [...prev, finalMessage]);
            
            // Add to conversation context if we have a conversation ID
            if (currentConversationId) {
              dispatch({
                type: 'ADD_MESSAGE',
                payload: {
                  conversationId: currentConversationId,
                  message: finalMessage,
                },
              });
            }
            
            setStreamingMessage(null);
          }
          break;
          
        case 'error':
          setError(message.message || 'An unknown error occurred');
          break;
          
        case 'human_input_request':
          setHumanInputRequest({
            id: message.inputRequestId,
            type: message.inputType,
            prompt: message.prompt,
            options: message.options,
            currentValue: message.currentValue,
          });
          setIsWaitingForHumanInput(true);
          break;
      }
    };
    
    handleConnectionChangeRef.current = (connected: boolean) => {
      setIsConnected(connected);
      if (connected) {
        setError(null);
        setReconnectAttempts(0);
      } else {
        setReconnectAttempts(prev => {
          const newAttempts = prev + 1;
          if (newAttempts >= 10) {
            setError('Connection lost. Please refresh the page or try reconnecting manually.');
          }
          return newAttempts;
        });
      }
    };
  }, [currentConversationId, isWaitingForHumanInput, streamingMessage]);

  // Connect to WebSocket with auto-reconnect when component mounts
  useEffect(() => {
    console.log('[ChatView] useEffect for WebSocket connection called');
    
    // Get the WebSocketManager instance
    wsManagerRef.current = WebSocketManager.getInstance();
    console.log('[ChatView] Got WebSocketManager instance:', wsManagerRef.current);
    
    // Add listeners
    wsManagerRef.current.addMessageListener((message) => handleWebSocketMessageRef.current!(message));
    wsManagerRef.current.addConnectionListener((connected) => handleConnectionChangeRef.current!(connected));
    
    // Connect to WebSocket
    console.log('[ChatView] Calling WebSocketManager.connect()');
    wsManagerRef.current.connect(3000);
    
    return () => {
      console.log('[ChatView] Cleanup function for WebSocket connection called');
      // Remove listeners when component unmounts
      if (wsManagerRef.current) {
        wsManagerRef.current.removeMessageListener((message) => handleWebSocketMessageRef.current!(message));
        wsManagerRef.current.removeConnectionListener((connected) => handleConnectionChangeRef.current!(connected));
      }
    };
  }, []); // Empty dependency array ensures this runs only once

  // Scroll to bottom when messages change
  useEffect(() => {
    scrollToBottom();
  }, [messages, streamingMessage]);

  // Manual reconnection
  const handleManualReconnect = () => {
    if (wsManagerRef.current) {
      wsManagerRef.current.disconnect();
      wsManagerRef.current.connect(3000);
      setReconnectAttempts(0);
      setError(null);
    }
  };

  const loadConversation = async (id: string) => {
    try {
      setIsLoading(true);
      const conversationMessages = await getConversationMessages(id);
      setMessages(conversationMessages);
    } catch (err) {
      setError('Failed to load conversation');
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendMessage = (request: ChatRequest) => {
    if (!wsManagerRef.current || !wsManagerRef.current.isSocketConnected()) {
      setError('Not connected to server');
      return;
    }
    
    // Add user message to the UI immediately
    const userMessage: Message = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: request.message,
      messageType: 'user',
      timestamp: new Date(),
    };
    
    setMessages(prev => [...prev, userMessage]);
    
    // Add to conversation context if we have a conversation ID
    if (currentConversationId) {
      dispatch({
        type: 'ADD_MESSAGE',
        payload: {
          conversationId: currentConversationId,
          message: userMessage,
        },
      });
    }
    
    // Send the request to the server
    wsManagerRef.current.sendChatRequest({
      ...request,
      conversationId: currentConversationId,
    });
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleCopyMessage = (message: Message) => {
    navigator.clipboard.writeText(message.content);
  };

  const handleEditMessage = (message: Message) => {
    // This would open an edit dialog or inline editor
    // For now, just log the action
    console.log('Edit message:', message);
  };

  const handleRetryMessage = (message: Message) => {
    // This would resend the message
    // For now, just log the action
    console.log('Retry message:', message);
  };

  // Handle human input response
  const handleHumanInputResponse = (requestId: string, response: any) => {
    if (wsManagerRef.current) {
      wsManagerRef.current.sendHumanInputResponse(requestId, response);
    }
    setHumanInputRequest(null);
    setIsWaitingForHumanInput(false);
  };

  // Handle human input cancellation
  const handleHumanInputCancel = (requestId: string) => {
    if (wsManagerRef.current) {
      wsManagerRef.current.sendHumanInputResponse(requestId, '');
    }
    setHumanInputRequest(null);
    setIsWaitingForHumanInput(false);
  };

  if (isLoading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" height="100vh">
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box display="flex" flexDirection="column" height="100vh">
      <Box p={2} borderBottom="1px solid #eee" display="flex" justifyContent="space-between" alignItems="center">
        <Box>
          <Typography variant="h5">Deep Research Agent</Typography>
          <Box display="flex" alignItems="center" mt={1}>
            <Chip 
              size="small" 
              color={isConnected ? "success" : "error"} 
              label={isConnected ? 'Connected' : 'Disconnected'}
            />
            {!isConnected && reconnectAttempts > 0 && (
              <Typography variant="caption" color="text.secondary" sx={{ ml: 1 }}>
                Reconnecting... (Attempt {reconnectAttempts}/10)
              </Typography>
            )}
          </Box>
        </Box>
        {!isConnected && (
          <IconButton 
            color="primary" 
            onClick={handleManualReconnect}
            title="Reconnect"
          >
            <RefreshIcon />
          </IconButton>
        )}
      </Box>

      {error && (
        <Alert 
          severity="error" 
          sx={{ m: 2 }}
          action={
            <IconButton 
              color="inherit" 
              size="small" 
              onClick={() => setError(null)}
            >
              ×
            </IconButton>
          }
        >
          {error}
        </Alert>
      )}

      <Box flex={1} overflow="auto" p={2}>
        {messages.length === 0 && !streamingMessage && (
          <Box 
            display="flex" 
            flexDirection="column" 
            alignItems="center" 
            justifyContent="center" 
            height="100%"
            color="text.secondary"
          >
            <ChatIcon sx={{ fontSize: 64, mb: 2 }} />
            <Typography variant="h6">Start a conversation</Typography>
            <Typography variant="body2">
              Ask a question or give me a task to work on
            </Typography>
          </Box>
        )}
        
        {messages.map((message) => (
          <MessageComponent
            key={message.id}
            message={message}
            onCopy={handleCopyMessage}
            onEdit={handleEditMessage}
            onRetry={handleRetryMessage}
          />
        ))}
        
        {streamingMessage && (
          <MessageComponent
            message={streamingMessage}
            onCopy={handleCopyMessage}
            onEdit={handleEditMessage}
            onRetry={handleRetryMessage}
            isStreaming={true}
          />
        )}
        
        <div ref={messagesEndRef} />
      </Box>

      {isWaitingForHumanInput && humanInputRequest && (
        <HumanInLoopComponent
          inputRequest={humanInputRequest}
          onResponse={(response) => handleHumanInputResponse(humanInputRequest.id, response)}
          onCancel={() => handleHumanInputCancel(humanInputRequest.id)}
        />
      )}

      <ChatInput
        onMessageSent={handleSendMessage}
        disabled={!isConnected}
        conversationId={currentConversationId}
        isWaitingForHumanInput={isWaitingForHumanInput}
      />
    </Box>
  );
};

export default ChatView;