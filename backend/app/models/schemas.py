from pydantic import BaseModel, Field
from typing import List, Dict, Any, Optional, Literal
from datetime import datetime
from enum import Enum

class MessageType(str, Enum):
    USER = "user"
    ASSISTANT = "assistant"
    SYSTEM = "system"
    TOOL_CALL = "tool_call"
    TOOL_RESULT = "tool_result"
    AGENT_CALL = "agent_call"
    AGENT_RESULT = "agent_result"
    HUMAN_INPUT_REQUEST = "human_input_request"
    HUMAN_INPUT_RESPONSE = "human_input_response"

class InputType(str, Enum):
    CONFIRMATION = "confirmation"
    TEXT_INPUT = "text_input"
    SELECTION = "selection"
    CORRECTION = "correction"

class HumanInputRequest(BaseModel):
    id: str
    type: InputType
    prompt: str
    options: Optional[List[str]] = None
    current_value: Optional[str] = None

class HumanInputResponse(BaseModel):
    request_id: str
    response: Any

class MessageRole(str, Enum):
    USER = "user"
    ASSISTANT = "assistant"
    SYSTEM = "system"
    TOOL = "tool"
    AGENT = "agent"

class ToolCall(BaseModel):
    id: str
    name: str
    arguments: Dict[str, Any]

class ToolResult(BaseModel):
    tool_call_id: str
    result: Any

class AgentCall(BaseModel):
    id: str
    name: str
    task: str
    input_data: Dict[str, Any]

class AgentResult(BaseModel):
    agent_call_id: str
    result: Any

class Message(BaseModel):
    id: str
    role: MessageRole
    content: str
    message_type: MessageType
    timestamp: datetime = Field(default_factory=datetime.now)
    metadata: Dict[str, Any] = Field(default_factory=dict)
    tool_calls: Optional[List[ToolCall]] = None
    tool_results: Optional[List[ToolResult]] = None
    agent_calls: Optional[List[AgentCall]] = None
    agent_results: Optional[List[AgentResult]] = None

class Conversation(BaseModel):
    id: str
    title: str
    messages: List[Message] = Field(default_factory=list)
    created_at: datetime = Field(default_factory=datetime.now)
    updated_at: datetime = Field(default_factory=datetime.now)

class ChatRequest(BaseModel):
    conversation_id: Optional[str] = None
    message: str
    stream: bool = True

class ChatResponse(BaseModel):
    conversation_id: str
    message_id: str
    content: str
    done: bool = False
    message_type: MessageType = MessageType.ASSISTANT

class AgentConfig(BaseModel):
    name: str
    description: str
    system_prompt: str
    model: str = "gpt-4"
    temperature: float = 0.1
    max_tokens: int = 4000
    tools: List[str] = Field(default_factory=list)