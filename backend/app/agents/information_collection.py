from typing import List, Dict, Any
from app.agents.base import BaseAgent
from app.models.schemas import AgentConfig, InputType
from app.services.search import get_search_tools

class InformationCollectionAgent(BaseAgent):
    def __init__(self):
        config = AgentConfig(
            name="InformationCollectionAgent",
            description="Collects information for each subtask",
            system_prompt="You are an information collection agent. Your job is to gather relevant information for each subtask, using web search and other tools as needed."
        )
        super().__init__(config, tools=get_search_tools())
    
    async def process_query(self, task: Dict[str, Any]) -> Dict[str, Any]:
        """Process a task and collect information"""
        task_id = task.get("id")
        description = task.get("description")
        
        # For now, we'll create a simple implementation that returns hardcoded information
        # In a real implementation, this would use search tools and other resources
        
        # Check if human input was provided
        human_input = task.get("human_input")
        
        if task_id == "task_1":
            result = {
                "task_id": task_id,
                "information": "The user is asking about research methodology",
                "sources": ["internal_knowledge"],
                "human_input": human_input
            }
        elif task_id == "task_2":
            result = {
                "task_id": task_id,
                "information": "Initial information about the topic has been gathered",
                "sources": ["web_search", "internal_knowledge"],
                "human_input": human_input
            }
        elif task_id == "task_3":
            result = {
                "task_id": task_id,
                "information": f"User confirmed the research direction: {human_input}",
                "sources": ["human_input"],
                "human_input": human_input
            }
        else:
            result = {
                "task_id": task_id,
                "information": "No specific information collected for this task",
                "sources": [],
                "human_input": human_input
            }
            
        return result