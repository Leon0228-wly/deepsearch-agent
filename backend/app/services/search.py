from langchain_core.tools import Tool
from tavily import TavilyClient
import os
from typing import Dict, Any
import json

class TavilySearchTool:
    def __init__(self, api_key: str):
        self.client = TavilyClient(api_key=api_key)
    
    def search(self, query: str, max_results: int = 5) -> str:
        """Search the web using Tavily API"""
        try:
            response = self.client.search(
                query=query,
                search_depth="advanced",
                max_results=max_results,
                include_answer=True,
                include_raw_content=True
            )
            
            # Format the search results
            results = []
            if "answer" in response and response["answer"]:
                results.append(f"Answer: {response['answer']}")
            
            for result in response.get("results", []):
                title = result.get("title", "No title")
                url = result.get("url", "")
                content = result.get("content", "")
                results.append(f"Title: {title}\nURL: {url}\nContent: {content}")
            
            return "\n\n".join(results)
        except Exception as e:
            return f"Error performing search: {str(e)}"

def get_search_tools() -> list[Tool]:
    """Get a list of search tools"""
    tavily_api_key = os.getenv("TAVILY_API_KEY")
    if not tavily_api_key:
        raise ValueError("TAVILY_API_KEY environment variable is not set")
    
    search_tool = TavilySearchTool(api_key=tavily_api_key)
    
    return [
        Tool(
            name="web_search",
            description="Search the web for current information about any topic. Use this for finding recent data, news, or general information.",
            func=search_tool.search
        )
    ]