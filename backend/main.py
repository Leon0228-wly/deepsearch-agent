from fastapi import FastAPI, WebSocket, WebSocketDisconnect, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import json
import os
import asyncio
from typing import Dict, List, Any, Optional
import logging
from dotenv import load_dotenv

# Load environment variables from .env file
load_dotenv()

# Import models and services
from app.models.schemas import ChatRequest, ChatResponse, HumanInputResponse
from app.agents.orchestrator import get_root_agent
from app.services.conversation import conversation_manager
from app.utils.logger import setup_logger

# Setup logging
logger = setup_logger(__name__)

# Initialize FastAPI app
app = FastAPI(title="Deep Research Agent API")

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:3001", "http://localhost:3002"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Global variable to store the root agent
root_agent = None

# Dependency to get the root agent
def get_agent():
    global root_agent
    if root_agent is None:
        root_agent = get_root_agent()
    return root_agent

# WebSocket connection manager
class ConnectionManager:
    def __init__(self):
        self.active_connections: List[WebSocket] = []
        self.human_input_handlers: Dict[str, Any] = {}

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.append(websocket)

    def disconnect(self, websocket: WebSocket):
        self.active_connections.remove(websocket)

    async def send_personal_message(self, message: dict, websocket: WebSocket):
        await websocket.send_text(json.dumps(message))

    async def broadcast(self, message: dict):
        for connection in self.active_connections:
            await connection.send_text(json.dumps(message))

manager = ConnectionManager()

# API Routes
@app.get("/")
async def root():
    return {"message": "Deep Research Agent API"}

@app.get("/api/conversations", response_model=List[dict])
async def get_conversations():
    """Get all conversations"""
    try:
        conversations = conversation_manager.get_all_conversations()
        return conversations
    except Exception as e:
        logger.error(f"Error getting conversations: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/conversations/{conversation_id}", response_model=dict)
async def get_conversation(conversation_id: str):
    """Get a specific conversation"""
    try:
        conversation = conversation_manager.get_conversation(conversation_id)
        if not conversation:
            raise HTTPException(status_code=404, detail="Conversation not found")
        return conversation
    except Exception as e:
        logger.error(f"Error getting conversation: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/conversations", response_model=dict)
async def create_conversation(title: Optional[str] = None):
    """Create a new conversation"""
    try:
        conversation = conversation_manager.create_conversation(title)
        return conversation
    except Exception as e:
        logger.error(f"Error creating conversation: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@app.delete("/api/conversations/{conversation_id}")
async def delete_conversation(conversation_id: str):
    """Delete a conversation"""
    try:
        success = conversation_manager.delete_conversation(conversation_id)
        if not success:
            raise HTTPException(status_code=404, detail="Conversation not found")
        return {"status": "success"}
    except Exception as e:
        logger.error(f"Error deleting conversation: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/chat", response_model=ChatResponse)
async def chat(request: ChatRequest, agent=Depends(get_agent)):
    """Process a chat request and return a response"""
    try:
        response_content = ""
        message_id = None
        conversation_id = None
        
        async for chunk in agent.process_query(request):
            if chunk["type"] == "message_start":
                message_id = chunk.get("message_id")
                conversation_id = chunk.get("conversation_id")
            elif chunk["type"] == "content":
                response_content += chunk.get("content", "")
        
        return ChatResponse(
            conversation_id=conversation_id,
            message_id=message_id,
            content=response_content,
            done=True
        )
    except Exception as e:
        logger.error(f"Error in chat endpoint: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/human-input")
async def process_human_input(response: HumanInputResponse, agent=Depends(get_agent)):
    """Process a human input response"""
    try:
        await agent.process_human_input_response(response.request_id, response.response)
        return {"status": "success"}
    except Exception as e:
        logger.error(f"Error processing human input: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

# WebSocket endpoint for streaming responses
@app.websocket("/ws/chat")
async def websocket_endpoint(websocket: WebSocket):
    client_host = websocket.client.host if websocket.client else "unknown"
    client_port = websocket.client.port if websocket.client else "unknown"
    logger.info(f"WebSocket connection attempt from {client_host}:{client_port}")
    
    try:
        await manager.connect(websocket)
        logger.info(f"WebSocket connection established with {client_host}:{client_port}")
        
        while True:
            try:
                # Receive message from client with timeout
                logger.info(f"Waiting for message from {client_host}:{client_port}")
                data = await asyncio.wait_for(websocket.receive_text(), timeout=30.0)
                message_data = json.loads(data)
                logger.info(f"Received message: {message_data.get('type')}")
                
                if message_data.get("type") == "chat_request":
                    # Get agent when processing a chat request
                    agent = get_agent()
                    # Process chat request
                    request = ChatRequest(**message_data.get("data"))
                    
                    # Stream response
                    async for chunk in agent.process_query(request):
                        await manager.send_personal_message(chunk, websocket)
                
                elif message_data.get("type") == "human_input_response":
                    # Get agent when processing human input
                    agent = get_agent()
                    # Process human input response
                    response_data = message_data.get("data")
                    await agent.process_human_input_response(
                        response_data.get("inputRequestId"),
                        response_data.get("response")
                    )
                
                elif message_data.get("type") == "ping":
                    # Respond to ping with pong
                    logger.info("Received ping, sending pong")
                    await manager.send_personal_message({"type": "pong"}, websocket)
                
                elif message_data.get("type") == "init":
                    # Respond to init with acknowledgment
                    logger.info("Sending connection_established message")
                    await manager.send_personal_message({"type": "connection_established"}, websocket)
                    logger.info("connection_established message sent")
                    # Continue the loop to keep the connection open
                    
            except asyncio.TimeoutError:
                # Send a ping to keep connection alive
                logger.info("Timeout reached, sending ping to keep connection alive")
                await manager.send_personal_message({"type": "ping"}, websocket)
                
    except WebSocketDisconnect:
        logger.info(f"WebSocket disconnected from {client_host}:{client_port}")
        manager.disconnect(websocket)
    except Exception as e:
        logger.error(f"WebSocket error from {client_host}:{client_port}: {str(e)}")
        logger.error(f"Exception type: {type(e)}")
        import traceback
        logger.error(f"Traceback: {traceback.format_exc()}")
        try:
            await manager.send_personal_message({
                "type": "error",
                "message": str(e)
            }, websocket)
        except:
            logger.error("Failed to send error message to client")

# Startup event
@app.on_event("startup")
async def startup_event():
    logger.info("Starting up Deep Research Agent API")
    # Initialize the root agent
    get_agent()

# Shutdown event
@app.on_event("shutdown")
async def shutdown_event():
    logger.info("Shutting down Deep Research Agent API")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)