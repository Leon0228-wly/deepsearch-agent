export interface Message {
  id: string;
  role: 'user' | 'assistant' | 'system' | 'tool' | 'agent';
  content: string;
  messageType: 'user' | 'assistant' | 'system' | 'tool_call' | 'tool_result' | 'agent_call' | 'agent_result';
  timestamp: Date;
  metadata?: Record<string, any>;
  toolCalls?: ToolCall[];
  toolResults?: ToolResult[];
  agentCalls?: AgentCall[];
  agentResults?: AgentResult[];
}

export interface ToolCall {
  id: string;
  name: string;
  arguments: Record<string, any>;
}

export interface ToolResult {
  toolCallId: string;
  result: any;
}

export interface AgentCall {
  id: string;
  name: string;
  task: string;
  inputData: Record<string, any>;
}

export interface AgentResult {
  agentCallId: string;
  result: any;
}

export interface Conversation {
  id: string;
  title: string;
  messages: Message[];
  createdAt: Date;
  updatedAt: Date;
}

export interface ChatRequest {
  conversationId?: string;
  message: string;
  stream?: boolean;
}

export interface ChatResponse {
  conversationId: string;
  messageId: string;
  content: string;
  done?: boolean;
  messageType?: 'user' | 'assistant' | 'system' | 'tool_call' | 'tool_result' | 'agent_call' | 'agent_result';
}

export interface WebSocketMessage {
  type: 'conversation_id' | 'message_start' | 'content' | 'agent_call' | 'agent_result' | 'tool_call' | 'tool_result' | 'message_end' | 'error' | 'human_input_request' | 'human_input_response';
  conversationId?: string;
  messageId?: string;
  role?: string;
  messageType?: string;
  content?: string;
  agentName?: string;
  task?: string;
  result?: string;
  toolCalls?: ToolCall[];
  toolResults?: ToolResult[];
  done?: boolean;
  message?: string; // For error messages
  // Human In Loop specific fields
  inputRequestId?: string;
  inputType?: 'confirmation' | 'text_input' | 'selection' | 'correction';
  prompt?: string;
  options?: string[];
  currentValue?: string;
  requiresInput?: boolean;
}