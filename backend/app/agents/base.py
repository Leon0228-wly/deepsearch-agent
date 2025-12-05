from langchain_openai import ChatOpenAI
from langchain_core.prompts import ChatPromptTemplate, MessagesPlaceholder
from langchain_core.tools import Tool
from langchain_core.messages import HumanMessage, AIMessage, SystemMessage
from langchain_core.callbacks import BaseCallbackHandler
from typing import List, Dict, Any, Optional, AsyncGenerator, Callable
import uuid
import asyncio
from app.models.schemas import (
    Message, MessageType, MessageRole, ToolCall, ToolResult, 
    AgentConfig, HumanInputRequest, HumanInputResponse, InputType
)

class StreamingCallbackHandler(BaseCallbackHandler):
    def __init__(self):
        self.tokens = []
        self.tool_calls = []
        self.tool_results = []
    
    def on_llm_new_token(self, token: str, **kwargs) -> None:
        self.tokens.append(token)
    
    def on_tool_start(self, serialized: Dict[str, Any], input_str: str, **kwargs) -> None:
        tool_name = serialized.get("name", "unknown_tool")
        tool_call_id = str(uuid.uuid4())
        self.tool_calls.append({
            "id": tool_call_id,
            "name": tool_name,
            "arguments": {"input": input_str}
        })
    
    def on_tool_end(self, output: str, **kwargs) -> None:
        if self.tool_calls:
            tool_call_id = self.tool_calls[-1]["id"]
            self.tool_results.append({
                "tool_call_id": tool_call_id,
                "result": output
            })

class BaseAgent:
    def __init__(self, config: AgentConfig, tools: List[Tool] = None):
        self.config = config
        self.tools = tools or []
        self.llm = ChatOpenAI(
            model=config.model,
            temperature=config.temperature,
            max_tokens=config.max_tokens,
            streaming=True
        )
        self.agent_executor = self._create_agent_executor()
        self.human_input_callback: Optional[Callable[[HumanInputRequest], Any]] = None
    
    def set_human_input_callback(self, callback: Callable[[HumanInputRequest], Any]):
        """Set a callback function to handle human input requests"""
        self.human_input_callback = callback
    
    async def request_human_input(
        self, 
        input_type: InputType, 
        prompt: str, 
        options: Optional[List[str]] = None,
        current_value: Optional[str] = None
    ) -> Any:
        """Request input from a human and wait for response"""
        if not self.human_input_callback:
            return
            
        request = HumanInputRequest(
            id=str(uuid.uuid4()),
            type=input_type,
            prompt=prompt,
            options=options,
            current_value=current_value
        )
        
        # Send the request to the frontend
        yield {
            "type": "human_input_request",
            "inputRequestId": request.id,
            "inputType": input_type.value,
            "prompt": prompt,
            "options": options,
            "currentValue": current_value,
            "requiresInput": True
        }
    
    def _create_agent_executor(self):
        # Create a simple executor that uses the LLM directly
        class SimpleExecutor:
            def __init__(self, llm, tools, config):
                self.llm = llm
                self.tools = tools
                self.config = config
                
            async def ainvoke(self, input, callbacks=None):
                # Simple implementation that just calls the LLM
                messages = [
                    SystemMessage(content=self.config.system_prompt),
                    HumanMessage(content=input["input"])
                ]
                
                response = await self.llm.ainvoke(messages)
                
                return {"output": response.content}
        
        return SimpleExecutor(self.llm, self.tools, self.config)
    
    async def run(self, query: str, chat_history: List[Dict[str, Any]] = None) -> AsyncGenerator[Dict[str, Any], None]:
        chat_history = chat_history or []
        callback_handler = StreamingCallbackHandler()
        
        # Convert chat history to LangChain format
        langchain_history = []
        for msg in chat_history:
            if msg["role"] == "user":
                langchain_history.append(HumanMessage(content=msg["content"]))
            elif msg["role"] == "assistant":
                langchain_history.append(AIMessage(content=msg["content"]))
        
        # Run the agent with streaming
        result = await self.agent_executor.ainvoke(
            input={"input": query, "chat_history": langchain_history},
            callbacks=[callback_handler]
        )
        
        # Yield the result
        yield {
            "content": result.get("output", ""),
            "tool_calls": callback_handler.tool_calls,
            "tool_results": callback_handler.tool_results
        }

class DeepResearchAgent(BaseAgent):
    def __init__(self):
        config = AgentConfig(
            name="DeepResearchAgent",
            description="An agent that performs deep research on user queries",
            system_prompt="""You are a Deep Research Agent designed to help users with comprehensive research tasks.
            
            Your capabilities include:
            1. Breaking down complex research questions into smaller, manageable parts
            2. Gathering information from multiple sources
            3. Synthesizing information into coherent insights
            4. Providing well-structured research reports with citations
            
            When given a research task:
            1. First, understand the user's intent and clarify if needed
            2. Break down the research into logical components
            3. Use available tools to gather relevant information
            4. Analyze and synthesize the findings
            5. Present a comprehensive report with clear conclusions
            
            Always be thorough, objective, and cite your sources when possible.""",
            model="gpt-4",
            temperature=0.1,
            max_tokens=4000
        )
        super().__init__(config)

class TaskDecompositionAgent(BaseAgent):
    def __init__(self):
        config = AgentConfig(
            name="TaskDecompositionAgent",
            description="An agent that breaks down complex tasks into smaller subtasks",
            system_prompt="""You are a Task Decomposition Agent specializing in breaking down complex research questions into smaller, manageable subtasks.
            
            Your process:
            1. Analyze the main research question to understand its scope
            2. Identify key components and dimensions of the research
            3. Create a logical sequence of subtasks that will lead to a comprehensive answer
            4. Prioritize subtasks based on importance and dependencies
            
            Output your plan as a numbered list of subtasks, each with:
            - A clear description of what needs to be done
            - The type of information needed
            - How it contributes to the overall research goal
            
            Be specific and actionable in your task breakdown.""",
            model="gpt-4",
            temperature=0.1,
            max_tokens=2000
        )
        super().__init__(config)

class InformationCollectionAgent(BaseAgent):
    def __init__(self, tools: List[Tool] = None):
        config = AgentConfig(
            name="InformationCollectionAgent",
            description="An agent that gathers information from various sources",
            system_prompt="""You are an Information Collection Agent specialized in gathering relevant information for research tasks.
            
            Your process:
            1. Understand the specific information needed for each subtask
            2. Use appropriate tools to search for relevant information
            3. Evaluate the credibility and relevance of sources
            4. Extract key facts, data, and insights
            5. Organize information in a structured way
            
            When searching:
            - Use specific, targeted search queries
            - Look for authoritative and recent sources
            - Gather multiple perspectives on the topic
            - Note any conflicting information or gaps
            
            Always include source information with the data you collect.""",
            model="gpt-4",
            temperature=0.1,
            max_tokens=3000
        )
        super().__init__(config, tools)

class InformationProcessingAgent(BaseAgent):
    def __init__(self):
        config = AgentConfig(
            name="InformationProcessingAgent",
            description="An agent that processes and synthesizes collected information",
            system_prompt="""You are an Information Processing Agent specializing in analyzing and synthesizing collected information.
            
            Your process:
            1. Review all collected information for relevance and quality
            2. Identify key themes, patterns, and insights
            3. Resolve any contradictions or inconsistencies
            4. Organize information into logical categories
            5. Highlight the most important findings
            
            Focus on:
            - Extracting actionable insights
            - Identifying trends and patterns
            - Noting knowledge gaps or areas needing further research
            - Connecting different pieces of information into a coherent whole
            
            Present your analysis in a clear, structured format with appropriate citations.""",
            model="gpt-4",
            temperature=0.1,
            max_tokens=3000
        )
        super().__init__(config)

class ReportGenerationAgent(BaseAgent):
    def __init__(self):
        config = AgentConfig(
            name="ReportGenerationAgent",
            description="An agent that generates comprehensive research reports",
            system_prompt="""You are a Report Generation Agent specializing in creating comprehensive research reports.
            
            Your process:
            1. Structure the report with clear sections and subsections
            2. Present key findings and insights prominently
            3. Include supporting evidence and citations
            4. Provide actionable conclusions and recommendations
            5. Note any limitations or areas for further research
            
            Report structure:
            1. Executive Summary
            2. Introduction/Background
            3. Methodology (how information was gathered)
            4. Key Findings (organized by theme)
            5. Analysis and Insights
            6. Conclusions and Recommendations
            7. References/Sources
            
            Write in a clear, professional style appropriate for the topic. Ensure all claims are supported by evidence from your research.""",
            model="gpt-4",
            temperature=0.2,
            max_tokens=4000
        )
        super().__init__(config)