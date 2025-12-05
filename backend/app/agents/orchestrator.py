from typing import Dict, List, Any, Optional, AsyncGenerator
import uuid
import asyncio
from datetime import datetime
from app.agents.base import BaseAgent
from app.agents.task_decomposition import TaskDecompositionAgent
from app.agents.information_collection import InformationCollectionAgent
from app.agents.information_processing import InformationProcessingAgent
from app.agents.report_generation import ReportGenerationAgent
from app.agents.deep_research import DeepResearchAgent
from app.services.conversation import conversation_manager
from app.models.schemas import (
    Message, 
    MessageType, 
    MessageRole, 
    ChatRequest,
    ChatResponse,
    Conversation,
    HumanInputRequest,
    HumanInputResponse,
    InputType
)

class RootAgent:
    def __init__(self):
        self.task_decomposition_agent = TaskDecompositionAgent()
        self.information_collection_agent = InformationCollectionAgent()
        self.information_processing_agent = InformationProcessingAgent()
        self.report_generation_agent = ReportGenerationAgent()
        self.pending_human_inputs: Dict[str, asyncio.Future] = {}
    
    async def process_human_input_response(self, request_id: str, response: Any):
        """Process a human input response"""
        if request_id in self.pending_human_inputs:
            future = self.pending_human_inputs.pop(request_id)
            future.set_result(response)
    
    async def process_query(self, request: ChatRequest) -> AsyncGenerator[Dict[str, Any], None]:
        """Process a user query through the agent pipeline"""
        # Get or create conversation
        if request.conversation_id:
            conversation = conversation_manager.get_conversation(request.conversation_id)
            if not conversation:
                conversation = conversation_manager.create_conversation(request.conversation_id)
        else:
            conversation = conversation_manager.create_conversation()
        
        # Add user message to conversation
        user_message = Message(
            id=str(uuid.uuid4()),
            role=MessageRole.USER,
            content=request.message,
            message_type=MessageType.USER
        )
        conversation_manager.add_message(conversation.id, user_message)
        
        # Create response message
        response_message_id = str(uuid.uuid4())
        
        # Send message start
        yield {
            "type": "message_start",
            "conversation_id": conversation.id,
            "message_id": response_message_id
        }
        
        try:
            # Step 1: Task Decomposition
            yield {
                "type": "agent_call",
                "agent_name": "TaskDecompositionAgent",
                "task": "Decompose user query into subtasks"
            }
            
            tasks = await self.task_decomposition_agent.process_query(request.message)
            
            yield {
                "type": "agent_result",
                "agent_name": "TaskDecompositionAgent",
                "result": tasks
            }
            
            # Step 2: Information Collection
            yield {
                "type": "agent_call",
                "agent_name": "InformationCollectionAgent",
                "task": "Collect information for each subtask"
            }
            
            collected_info = {}
            for task in tasks:
                # Check if this task requires human input
                if "requires_human_input" in task and task["requires_human_input"]:
                    # Create a future for the response
                    future = asyncio.Future()
                    request_id = str(uuid.uuid4())
                    self.pending_human_inputs[request_id] = future
                    
                    # Send human input request
                    yield {
                        "type": "human_input_request",
                        "inputRequestId": request_id,
                        "inputType": task.get("input_type", "text_input"),
                        "prompt": task.get("prompt", "Please provide input for this task"),
                        "options": task.get("options"),
                        "currentValue": task.get("current_value"),
                        "requiresInput": True
                    }
                    
                    # Wait for human response
                    try:
                        human_response = await future
                        task["human_input"] = human_response
                    except asyncio.CancelledError:
                        task["human_input"] = None
                
                # Process the task with or without human input
                task_info = await self.information_collection_agent.process_query(task)
                collected_info[task["id"]] = task_info
            
            yield {
                "type": "agent_result",
                "agent_name": "InformationCollectionAgent",
                "result": collected_info
            }
            
            # Step 3: Information Processing
            yield {
                "type": "agent_call",
                "agent_name": "InformationProcessingAgent",
                "task": "Process and analyze collected information"
            }
            
            processed_info = await self.information_processing_agent.process_query(collected_info)
            
            yield {
                "type": "agent_result",
                "agent_name": "InformationProcessingAgent",
                "result": processed_info
            }
            
            # Step 4: Report Generation
            yield {
                "type": "agent_call",
                "agent_name": "ReportGenerationAgent",
                "task": "Generate final report"
            }
            
            final_report = await self.report_generation_agent.process_query(processed_info)
            
            yield {
                "type": "agent_result",
                "agent_name": "ReportGenerationAgent",
                "result": final_report
            }
            
            # Add assistant message to conversation
            assistant_message = Message(
                id=response_message_id,
                role=MessageRole.ASSISTANT,
                content=final_report,
                message_type=MessageType.ASSISTANT
            )
            conversation_manager.add_message(conversation.id, assistant_message)
            
            # Send final response
            yield {
                "type": "content",
                "content": final_report
            }
            
        except Exception as e:
            error_message = f"Error processing query: {str(e)}"
            yield {
                "type": "content",
                "content": error_message
            }
            
            # Add error message to conversation
            error_msg = Message(
                id=response_message_id,
                role=MessageRole.ASSISTANT,
                content=error_message,
                message_type=MessageType.ASSISTANT
            )
            conversation_manager.add_message(conversation.id, error_msg)
        
        finally:
            # Send message end
            yield {
                "type": "message_end",
                "conversation_id": conversation.id,
                "message_id": response_message_id
            }

# Global root agent instance - will be initialized after environment variables are loaded
root_agent = None

def get_root_agent():
    global root_agent
    if root_agent is None:
        root_agent = RootAgent()
    return root_agent