from typing import List, Dict, Any
from app.agents.base import BaseAgent
from app.models.schemas import AgentConfig, InputType

class TaskDecompositionAgent(BaseAgent):
    def __init__(self):
        config = AgentConfig(
            name="TaskDecompositionAgent",
            description="Decomposes user queries into specific subtasks",
            system_prompt="You are a task decomposition agent. Your job is to break down user queries into specific, actionable subtasks. For each task, determine if it requires human input and specify the type of input needed."
        )
        super().__init__(config)
    
    async def process_query(self, query: str) -> List[Dict[str, Any]]:
        """Process a user query and decompose it into subtasks"""
        # For now, we'll create a simple implementation that returns hardcoded tasks
        # In a real implementation, this would use the LLM to analyze the query
        
        tasks = [
            {
                "id": "task_1",
                "description": "Analyze the user's query to understand the research requirements",
                "requires_human_input": False
            },
            {
                "id": "task_2", 
                "description": "Gather initial information about the topic",
                "requires_human_input": False
            },
            {
                "id": "task_3",
                "description": "Verify research direction with the user",
                "requires_human_input": True,
                "input_type": InputType.CONFIRMATION,
                "prompt": "Is this the direction you want me to pursue for the research?",
                "options": ["Yes, continue", "No, change direction"]
            }
        ]
        
        return tasks