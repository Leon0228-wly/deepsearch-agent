import { WebSocketMessage } from '../types';

class WebSocketManager {
  private static instance: WebSocketManager;
  private socket: WebSocket | null = null;
  private reconnectTimer: NodeJS.Timeout | null = null;
  private isConnected = false;
  private isDisconnecting = false;
  private listeners: Array<(message: WebSocketMessage) => void> = [];
  private connectionListeners: Array<(isConnected: boolean) => void> = [];
  private reconnectIntervalMs: number = 3000;
  private wsUrl: string = process.env.REACT_APP_WS_URL || 'ws://localhost:8000/ws/chat';
  private connectionId: string = Math.random().toString(36).substring(7);

  private constructor() {
    console.log(`[WebSocketManager] Creating new instance with ID: ${this.connectionId}`);
  }

  static getInstance(): WebSocketManager {
    if (!WebSocketManager.instance) {
      console.log('[WebSocketManager] Creating new singleton instance');
      WebSocketManager.instance = new WebSocketManager();
    } else {
      console.log(`[WebSocketManager] Returning existing instance with ID: ${WebSocketManager.instance.connectionId}`);
    }
    return WebSocketManager.instance;
  }

  addMessageListener(listener: (message: WebSocketMessage) => void): void {
    this.listeners.push(listener);
  }

  removeMessageListener(listener: (message: WebSocketMessage) => void): void {
    const index = this.listeners.indexOf(listener);
    if (index !== -1) {
      this.listeners.splice(index, 1);
    }
  }

  addConnectionListener(listener: (isConnected: boolean) => void): void {
    this.connectionListeners.push(listener);
    // Immediately notify the new listener of the current connection state
    listener(this.isConnected);
  }

  removeConnectionListener(listener: (isConnected: boolean) => void): void {
    const index = this.connectionListeners.indexOf(listener);
    if (index !== -1) {
      this.connectionListeners.splice(index, 1);
    }
  }

  connect(reconnectIntervalMs: number = 3000): void {
    console.log(`[WebSocketManager:${this.connectionId}] connect() called, current state:`, {
      isConnected: this.isConnected,
      isDisconnecting: this.isDisconnecting,
      socketState: this.socket ? this.socket.readyState : 'null'
    });
    
    this.reconnectIntervalMs = reconnectIntervalMs;
    
    // If already connected, do nothing
    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      console.log(`[WebSocketManager:${this.connectionId}] Already connected, skipping`);
      return;
    }

    // Clear any existing reconnect timer
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    this.isDisconnecting = false;
    this.connectInternal();
  }

  private connectInternal(): void {
    try {
      console.log(`[WebSocketManager:${this.connectionId}] Connecting to WebSocket at ${this.wsUrl}`);
      this.socket = new WebSocket(this.wsUrl);
      
      this.socket.onopen = () => {
        console.log(`[WebSocketManager:${this.connectionId}] WebSocket connection established`);
        this.isConnected = true;
        this.notifyConnectionListeners(true);
        
        // Send initial message after a short delay to ensure connection is fully established
        setTimeout(() => {
          if (this.socket && this.socket.readyState === WebSocket.OPEN) {
            try {
              console.log(`[WebSocketManager:${this.connectionId}] Sending init message`);
              this.socket.send(JSON.stringify({ type: 'init' }));
            } catch (error) {
              console.error(`[WebSocketManager:${this.connectionId}] Error sending init message:`, error);
            }
          }
        }, 100);
      };
      
      this.socket.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data);
          this.notifyMessageListeners(message as WebSocketMessage);
        } catch (error) {
          console.error(`[WebSocketManager:${this.connectionId}] Error parsing WebSocket message:`, error);
        }
      };
      
      this.socket.onclose = (event) => {
        console.log(`[WebSocketManager:${this.connectionId}] WebSocket connection closed:`, event.code, event.reason);
        this.isConnected = false;
        this.notifyConnectionListeners(false);
        
        // Try to reconnect if not a normal closure and not manually disconnecting
        if (event.code !== 1000 && !this.isDisconnecting) {
          console.log(`[WebSocketManager:${this.connectionId}] Attempting to reconnect in ${this.reconnectIntervalMs}ms...`);
          this.reconnectTimer = setTimeout(() => this.connectInternal(), this.reconnectIntervalMs);
        }
      };
      
      this.socket.onerror = (error) => {
        console.error(`[WebSocketManager:${this.connectionId}] WebSocket error:`, error);
        console.error(`[WebSocketManager:${this.connectionId}] WebSocket URL:`, this.wsUrl);
        this.isConnected = false;
        this.notifyConnectionListeners(false);
      };
      
    } catch (error) {
      console.error(`[WebSocketManager:${this.connectionId}] Failed to create WebSocket connection:`, error);
      this.isConnected = false;
      this.notifyConnectionListeners(false);
    }
  }

  private notifyMessageListeners(message: WebSocketMessage): void {
    this.listeners.forEach(listener => {
      try {
        listener(message);
      } catch (error) {
        console.error('Error in message listener:', error);
      }
    });
  }

  private notifyConnectionListeners(isConnected: boolean): void {
    this.connectionListeners.forEach(listener => {
      try {
        listener(isConnected);
      } catch (error) {
        console.error('Error in connection listener:', error);
      }
    });
  }

  disconnect(): void {
    console.log(`[WebSocketManager:${this.connectionId}] disconnect() called`);
    this.isDisconnecting = true;
    
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    
    if (this.socket) {
      console.log(`[WebSocketManager:${this.connectionId}] Closing WebSocket connection`);
      // Remove event handlers to prevent any further callbacks
      this.socket.onopen = null;
      this.socket.onmessage = null;
      this.socket.onclose = null;
      this.socket.onerror = null;
      
      this.socket.close(1000, 'Manual disconnect');
      this.socket = null;
    }
    
    this.isConnected = false;
    this.notifyConnectionListeners(false);
  }

  sendChatRequest(request: any): void {
    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify({
        type: 'chat_request',
        data: request
      }));
    } else {
      console.error('WebSocket is not connected');
    }
  }

  sendHumanInputResponse(inputRequestId: string, response: string): void {
    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify({
        type: 'human_input_response',
        data: {
          inputRequestId,
          response
        }
      }));
    } else {
      console.error('WebSocket is not connected');
    }
  }

  isSocketConnected(): boolean {
    return this.isConnected;
  }
}

export default WebSocketManager;