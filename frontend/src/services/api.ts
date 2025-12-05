import { ChatRequest } from '../types';

export interface WebSocketMessage {
  type: string;
  data?: any;
}

export interface HumanInputRequest {
  id: string;
  question: string;
  onAnswer: (answer: string) => void;
}

export class ApiService {
  private socket: WebSocket | null = null;
  private messageHandlers: Map<string, (data: any) => void> = new Map();
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectDelay = 1000;
  private pingInterval: NodeJS.Timeout | null = null;
  private isConnecting = false;

  constructor() {
    this.connect();
  }

  // Connect to WebSocket
  connect = () => {
    if (this.isConnecting || (this.socket && (this.socket.readyState === WebSocket.CONNECTING || this.socket.readyState === WebSocket.OPEN))) {
      console.log("WebSocket connection already in progress or established");
      return;
    }

    this.isConnecting = true;
    console.log("Connecting to WebSocket...");
    console.log("API_BASE_URL:", process.env.REACT_APP_API_URL || 'http://localhost:8000');
    
    try {
      const wsUrl = `${(process.env.REACT_APP_API_URL || 'http://localhost:8000').replace('http', 'ws')}/ws/chat`;
      console.log("WebSocket URL:", wsUrl);
      
      this.socket = new WebSocket(wsUrl);
      
      this.socket.onopen = () => {
        console.log("WebSocket connected");
        this.isConnecting = false;
        this.reconnectAttempts = 0;
        
        // Wait a moment before sending init message to ensure connection is fully established
        setTimeout(() => {
          if (this.socket && this.socket.readyState === WebSocket.OPEN) {
            this.sendMessage({ type: "init" });
          } else {
            console.error("WebSocket connection not ready for init message");
          }
        }, 100);
      };

      this.socket.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data);
          console.log("Received message:", message);
          
          const handler = this.messageHandlers.get(message.type);
          if (handler) {
            handler(message.data);
          }
        } catch (error) {
          console.error("Error parsing WebSocket message:", error);
        }
      };

      this.socket.onclose = (event) => {
        console.log("WebSocket closed:", event.code, event.reason);
        this.isConnecting = false;
        
        // Log specific close codes
        switch (event.code) {
          case 1000:
            console.log("WebSocket closed normally");
            break;
          case 1001:
            console.log("WebSocket closing due to endpoint going away");
            break;
          case 1002:
            console.log("WebSocket closing due to protocol error");
            break;
          case 1003:
            console.log("WebSocket closing due to unsupported data");
            break;
          case 1006:
            console.log("WebSocket connection was closed abnormally");
            break;
          case 1015:
            console.log("WebSocket closing due to TLS handshake failure");
            break;
          default:
            console.log(`WebSocket closed with code: ${event.code}`);
        }
        
        // Try to reconnect if not a normal closure
        if (event.code !== 1000 && this.reconnectAttempts < this.maxReconnectAttempts) {
          this.reconnectAttempts++;
          console.log(`Attempting to reconnect (${this.reconnectAttempts}/${this.maxReconnectAttempts})...`);
          setTimeout(this.connect, this.reconnectDelay * this.reconnectAttempts);
        }
      };

      this.socket.onerror = (error) => {
        console.error("WebSocket error:", error);
        console.error("WebSocket state:", this.socket ? this.socket.readyState : 'undefined');
        console.error("WebSocket URL:", wsUrl);
        this.isConnecting = false;
      };

    } catch (error) {
      console.error("Failed to create WebSocket connection:", error);
      this.isConnecting = false;
    }
  };

  // Send a message through WebSocket
  sendMessage = (message: any) => {
    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify(message));
    } else {
      console.error("WebSocket is not connected");
    }
  };

  // Register a message handler
  onMessage = (type: string, handler: (data: any) => void) => {
    this.messageHandlers.set(type, handler);
  };

  // Disconnect WebSocket
  disconnect = () => {
    if (this.socket) {
      this.socket.close(1000, "Manual disconnect");
      this.socket = null;
    }
    if (this.pingInterval) {
      clearInterval(this.pingInterval);
      this.pingInterval = null;
    }
  };
}

// Create a singleton instance
const apiService = new ApiService();

// Export the methods that the app uses
export const connectWebSocket = () => apiService.connect();
export const sendMessage = (message: any) => apiService.sendMessage(message);
export const onWebSocketMessage = (type: string, handler: (data: any) => void) => apiService.onMessage(type, handler);
export const disconnectWebSocket = () => apiService.disconnect();

// Legacy API functions for backward compatibility
export const fetchConversations = async () => {
  try {
    const response = await fetch(`${process.env.REACT_APP_API_URL || 'http://localhost:8000'}/api/conversations`);
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    return await response.json();
  } catch (error) {
    console.error('Error fetching conversations:', error);
    throw error;
  }
};

export const createConversation = async (title: string) => {
  try {
    const response = await fetch(`${process.env.REACT_APP_API_URL || 'http://localhost:8000'}/api/conversations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ title }),
    });
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    return await response.json();
  } catch (error) {
    console.error('Error creating conversation:', error);
    throw error;
  }
};

export const deleteConversation = async (id: string) => {
  try {
    const response = await fetch(`${process.env.REACT_APP_API_URL || 'http://localhost:8000'}/api/conversations/${id}`, {
      method: 'DELETE',
    });
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    return true;
  } catch (error) {
    console.error('Error deleting conversation:', error);
    throw error;
  }
};

export const updateConversationTitle = async (id: string, title: string) => {
  try {
    const response = await fetch(`${process.env.REACT_APP_API_URL || 'http://localhost:8000'}/api/conversations/${id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ title }),
    });
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    return await response.json();
  } catch (error) {
    console.error('Error updating conversation title:', error);
    throw error;
  }
};

export const getConversationMessages = async (id: string) => {
  try {
    const response = await fetch(`${process.env.REACT_APP_API_URL || 'http://localhost:8000'}/api/conversations/${id}/messages`);
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    return await response.json();
  } catch (error) {
    console.error('Error fetching conversation messages:', error);
    throw error;
  }
};

export const createWebSocketConnection = (
  onMessage: (message: WebSocketMessage) => void,
  onConnectionChange?: (isConnected: boolean) => void,
  reconnectIntervalMs: number = 3000
): { socket: WebSocket | null; disconnect: () => void } => {
  // Create a new WebSocket instance for this connection
  let socket: WebSocket | null = null;
  let reconnectTimer: NodeJS.Timeout | null = null;
  let isConnected = false;
  let isDisconnecting = false; // Flag to prevent reconnection when manually disconnecting
  
  const wsUrl = process.env.REACT_APP_WS_URL || 'ws://localhost:8000/ws/chat';
  
  const disconnect = () => {
    isDisconnecting = true; // Set flag to prevent reconnection
    
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    
    if (socket) {
      // Remove event handlers to prevent any further callbacks
      socket.onopen = null;
      socket.onmessage = null;
      socket.onclose = null;
      socket.onerror = null;
      
      socket.close(1000, 'Manual disconnect');
      socket = null;
    }
    
    isConnected = false;
    if (onConnectionChange) onConnectionChange(false);
  };
  
  const connect = () => {
    try {
      console.log(`Connecting to WebSocket at ${wsUrl}`);
      socket = new WebSocket(wsUrl);
      
      socket.onopen = () => {
        console.log('WebSocket connection established');
        isConnected = true;
        if (onConnectionChange) onConnectionChange(true);
        
        // Send initial message
        try {
          socket!.send(JSON.stringify({ type: 'init' }));
        } catch (error) {
          console.error('Error sending init message:', error);
        }
      };
      
      socket.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data);
          onMessage(message as WebSocketMessage);
        } catch (error) {
          console.error('Error parsing WebSocket message:', error);
        }
      };
      
      socket.onclose = (event) => {
        console.log('WebSocket connection closed:', event.code, event.reason);
        isConnected = false;
        if (onConnectionChange) onConnectionChange(false);
        
        // Try to reconnect if not a normal closure and not manually disconnecting
        if (event.code !== 1000 && !isDisconnecting) {
          console.log(`Attempting to reconnect in ${reconnectIntervalMs}ms...`);
          reconnectTimer = setTimeout(connect, reconnectIntervalMs);
        }
      };
      
      socket.onerror = (error) => {
        console.error('WebSocket error:', error);
        console.error('WebSocket URL:', wsUrl);
        isConnected = false;
        if (onConnectionChange) onConnectionChange(false);
      };
      
    } catch (error) {
      console.error('Failed to create WebSocket connection:', error);
      isConnected = false;
      if (onConnectionChange) onConnectionChange(false);
    }
  };
  
  // Start connection
  connect();
  
  return {
    socket,
    disconnect
  };
};

export const sendChatRequest = (socket: WebSocket | null, request: ChatRequest) => {
  if (socket && socket.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify({
      type: 'chat_request',
      data: request
    }));
  } else {
    console.error('WebSocket is not connected');
  }
};

export const sendHumanInputResponse = (socket: WebSocket | null, inputRequestId: string, response: string) => {
  if (socket && socket.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify({
      type: 'human_input_response',
      data: {
        inputRequestId,
        response
      }
    }));
  } else {
    console.error('WebSocket is not connected');
  }
};