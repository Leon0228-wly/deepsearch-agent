# Deep Research Agent Backend

This is the backend for the Deep Research Agent application, built with FastAPI and LangChain.

## Setup

1. Create a virtual environment:
```bash
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
```

2. Install dependencies:
```bash
pip install -r requirements.txt
```

3. Set up environment variables:
```bash
cp .env.example .env
# Edit .env with your API keys
```

4. Run the application:
```bash
python main.py
```

## API Endpoints

### REST API
- `POST /api/chat` - Process a chat request without streaming
- `GET /api/conversations` - Get all conversations
- `GET /api/conversations/{conversation_id}` - Get a specific conversation
- `POST /api/conversations` - Create a new conversation
- `DELETE /api/conversations/{conversation_id}` - Delete a conversation

### WebSocket
- `WS /ws/chat` - WebSocket endpoint for streaming chat responses

## Architecture

The backend consists of:

1. **Agent System**:
   - `RootAgent`: Orchestrates the entire research process
   - `TaskDecompositionAgent`: Breaks down complex queries
   - `InformationCollectionAgent`: Gathers information using search tools
   - `InformationProcessingAgent`: Processes and synthesizes information
   - `ReportGenerationAgent`: Creates comprehensive research reports

2. **Services**:
   - `ConversationManager`: Manages conversation state
   - `SearchService`: Provides web search capabilities using Tavily

3. **API Layer**:
   - REST endpoints for conversation management
   - WebSocket endpoint for real-time streaming

## Environment Variables

- `OPENAI_API_KEY`: Your OpenAI API key
- `OPENAI_BASE_URL`: OpenAI API base URL (optional)
- `TAVILY_API_KEY`: Your Tavily search API key
- `APP_HOST`: Host to bind the server to (default: 0.0.0.0)
- `APP_PORT`: Port to bind the server to (default: 8000)
- `DEBUG`: Enable debug mode (default: true)
- `MODEL_NAME`: Model to use for chat completion (default: gpt-4)
- `TEMPERATURE`: Temperature for model generation (default: 0.1)
- `MAX_TOKENS`: Maximum tokens for model generation (default: 4000)