from typing import Dict, List, Any, Optional
import uuid
from datetime import datetime
from app.models.schemas import Conversation, Message, MessageType, MessageRole
import json

class ConversationManager:
    def __init__(self):
        # In a real application, this would be replaced with a database
        self.conversations: Dict[str, Conversation] = {}
    
    def create_conversation(self, title: str = None) -> Conversation:
        """Create a new conversation"""
        conversation_id = str(uuid.uuid4())
        if not title:
            title = f"Conversation {datetime.now().strftime('%Y-%m-%d %H:%M')}"
        
        conversation = Conversation(
            id=conversation_id,
            title=title
        )
        
        self.conversations[conversation_id] = conversation
        return conversation
    
    def get_conversation(self, conversation_id: str) -> Optional[Conversation]:
        """Get a conversation by ID"""
        return self.conversations.get(conversation_id)
    
    def update_conversation(self, conversation_id: str, conversation: Conversation) -> bool:
        """Update a conversation"""
        if conversation_id in self.conversations:
            self.conversations[conversation_id] = conversation
            return True
        return False
    
    def add_message(self, conversation_id: str, message: Message) -> bool:
        """Add a message to a conversation"""
        if conversation_id in self.conversations:
            self.conversations[conversation_id].messages.append(message)
            self.conversations[conversation_id].updated_at = datetime.now()
            return True
        return False
    
    def get_all_conversations(self) -> List[Conversation]:
        """Get all conversations"""
        return list(self.conversations.values())
    
    def delete_conversation(self, conversation_id: str) -> bool:
        """Delete a conversation"""
        if conversation_id in self.conversations:
            del self.conversations[conversation_id]
            return True
        return False

# Global conversation manager instance
conversation_manager = ConversationManager()