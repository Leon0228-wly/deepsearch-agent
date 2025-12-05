from typing import List, Dict, Any
from app.agents.base import BaseAgent
from app.models.schemas import AgentConfig

class ReportGenerationAgent(BaseAgent):
    def __init__(self):
        config = AgentConfig(
            name="ReportGenerationAgent",
            description="Generates a comprehensive report based on processed information",
            system_prompt="You are a report generation agent. Your job is to create a comprehensive, well-structured report based on the processed information and analysis."
        )
        super().__init__(config)
    
    async def process_query(self, processed_info: Dict[str, Any]) -> str:
        """Generate a final report based on processed information"""
        # For now, we'll create a simple implementation that returns a hardcoded report
        # In a real implementation, this would use the LLM to generate a detailed report
        
        summary = processed_info.get("summary", "No summary available")
        key_insights = processed_info.get("key_insights", [])
        recommendations = processed_info.get("recommendations", [])
        
        report = f"""
# Research Report

## Summary
{summary}

## Key Insights
{chr(10).join(f"- {insight}" for insight in key_insights)}

## Recommendations
{chr(10).join(f"- {rec}" for rec in recommendations)}

## Conclusion
This research was conducted using a multi-agent approach with human-in-the-loop interaction. The process involved task decomposition, information collection, processing, and analysis. Human input was incorporated at key decision points to ensure the research direction aligned with user expectations.
        """.strip()
        
        return report