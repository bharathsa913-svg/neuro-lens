from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from pymongo import MongoClient
from dotenv import load_dotenv
import os
from datetime import datetime
from typing import Optional, List
from emergentintegrations.llm.chat import LlmChat, UserMessage
import asyncio

load_dotenv()

app = FastAPI()

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# MongoDB connection
client = MongoClient(os.getenv("MONGO_URL"))
db = client["neurolens_db"]
conversations_collection = db["conversations"]
emotion_logs_collection = db["emotion_logs"]
user_preferences_collection = db["user_preferences"]

# Models
class ConsentRequest(BaseModel):
    user_id: str
    consent_given: bool
    local_only: bool = False

class TextMessage(BaseModel):
    user_id: str
    text: str
    session_id: str

class EmotionAnalysisResponse(BaseModel):
    emotion_label: str
    confidence: float
    valence: float  # -1 to 1
    arousal: float  # 0 to 1
    explanation: str

class ChatResponse(BaseModel):
    response: str
    emotion_analysis: EmotionAnalysisResponse
    ui_hint: Optional[str] = None
    color_theme: str

# Emotion analysis using LLM
async def analyze_text_emotion(text: str) -> EmotionAnalysisResponse:
    """Analyze emotion from text using GPT-4o-mini"""
    try:
        emotion_analyzer = LlmChat(
            api_key=os.getenv("EMERGENT_LLM_KEY"),
            session_id="emotion_analysis",
            system_message="""You are an emotion analysis expert. Analyze the emotional content of user messages.
            
Respond in this EXACT JSON format (no markdown, no code blocks):
            {
                "emotion_label": "one of: neutral, happy, sad, angry, fearful, anxious, excited, bored",
                "confidence": 0.0-1.0,
                "valence": -1.0 to 1.0 (negative to positive),
                "arousal": 0.0 to 1.0 (calm to energized),
                "explanation": "brief reason for classification"
            }
            
            Be accurate and empathetic in your analysis."""
        ).with_model("openai", "gpt-4o-mini")
        
        message = UserMessage(text=f"Analyze emotion: {text}")
        response = await emotion_analyzer.send_message(message)
        
        # Parse JSON response
        import json
        response_clean = response.strip()
        if response_clean.startswith("```json"):
            response_clean = response_clean[7:]
        if response_clean.startswith("```"):
            response_clean = response_clean[3:]
        if response_clean.endswith("```"):
            response_clean = response_clean[:-3]
        response_clean = response_clean.strip()
        
        emotion_data = json.loads(response_clean)
        
        return EmotionAnalysisResponse(
            emotion_label=emotion_data["emotion_label"],
            confidence=emotion_data["confidence"],
            valence=emotion_data["valence"],
            arousal=emotion_data["arousal"],
            explanation=emotion_data["explanation"]
        )
    except Exception as e:
        print(f"Error analyzing emotion: {e}")
        # Fallback neutral response
        return EmotionAnalysisResponse(
            emotion_label="neutral",
            confidence=0.3,
            valence=0.0,
            arousal=0.5,
            explanation="Unable to analyze emotion accurately"
        )

# Adaptive chat response
async def generate_adaptive_response(text: str, emotion: EmotionAnalysisResponse, session_id: str) -> tuple[str, str, str]:
    """Generate emotion-adaptive chat response"""
    try:
        # Build system prompt with emotion context
        system_prompt = f"""You are NeuroLens, an emotionally intelligent assistant.
        
Current user emotion context:
- EMOTION_LABEL: {emotion.emotion_label}
- EMOTION_CONFIDENCE: {emotion.confidence:.2f}
- VALENCE: {emotion.valence:.2f} (negative to positive)
- AROUSAL: {emotion.arousal:.2f} (calm to energized)

Behavior rules:
1. If EMOTION_CONFIDENCE < 0.4, acknowledge uncertainty and ask a gentle clarifying question.
2. For negative emotions (valence < -0.2), respond with high empathy: acknowledge the feeling, keep responses brief (2-3 sentences), offer calm and supportive suggestions.
3. For positive emotions (valence > 0.3), mirror warmth and enthusiasm, offer engaging next-steps.
4. Never provide medical, legal, or crisis advice. If user expresses severe distress, show compassion and suggest professional help.
5. Adapt your tone:
   - anxious/sad → calm, gentle, reassuring
   - happy/excited → warm, upbeat
   - neutral → balanced, helpful
6. End with an optional actionable suggestion.

Keep responses natural, empathetic, and conversational."""
        
        chat = LlmChat(
            api_key=os.getenv("EMERGENT_LLM_KEY"),
            session_id=session_id,
            system_message=system_prompt
        ).with_model("openai", "gpt-4o-mini")
        
        message = UserMessage(text=text)
        response = await chat.send_message(message)
        
        # Determine UI hint based on emotion
        ui_hint = None
        if emotion.valence < -0.3:
            ui_hint = "Try a 60-second breathing exercise"
        elif emotion.arousal > 0.7:
            ui_hint = "Would you like to talk more about this?"
        
        # Determine color theme
        if emotion.valence < -0.3:
            color_theme = "calm_blue"  # Calming for negative emotions
        elif emotion.valence > 0.3:
            color_theme = "warm_orange"  # Warm for positive emotions
        else:
            color_theme = "neutral_gray"  # Neutral
        
        return response, ui_hint, color_theme
        
    except Exception as e:
        print(f"Error generating response: {e}")
        return "I'm here to listen. How can I help you today?", None, "neutral_gray"

@app.get("/")
async def root():
    return {"message": "NeuroLens API is running", "version": "1.0.0"}

@app.post("/api/consent")
async def save_consent(request: ConsentRequest):
    """Save user consent preferences"""
    try:
        user_preferences_collection.update_one(
            {"user_id": request.user_id},
            {
                "$set": {
                    "consent_given": request.consent_given,
                    "local_only": request.local_only,
                    "timestamp": datetime.utcnow().isoformat()
                }
            },
            upsert=True
        )
        return {"success": True, "message": "Consent preferences saved"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/chat", response_model=ChatResponse)
async def chat(message: TextMessage):
    """Process chat message with emotion analysis and adaptive response"""
    try:
        # Analyze emotion from text
        emotion_analysis = await analyze_text_emotion(message.text)
        
        # Generate adaptive response
        response_text, ui_hint, color_theme = await generate_adaptive_response(
            message.text,
            emotion_analysis,
            message.session_id
        )
        
        # Save to database
        conversation_entry = {
            "user_id": message.user_id,
            "session_id": message.session_id,
            "user_message": message.text,
            "bot_response": response_text,
            "emotion_analysis": {
                "label": emotion_analysis.emotion_label,
                "confidence": emotion_analysis.confidence,
                "valence": emotion_analysis.valence,
                "arousal": emotion_analysis.arousal,
                "explanation": emotion_analysis.explanation
            },
            "timestamp": datetime.utcnow().isoformat()
        }
        conversations_collection.insert_one(conversation_entry)
        
        # Log emotion
        emotion_logs_collection.insert_one({
            "user_id": message.user_id,
            "session_id": message.session_id,
            "emotion_label": emotion_analysis.emotion_label,
            "confidence": emotion_analysis.confidence,
            "valence": emotion_analysis.valence,
            "arousal": emotion_analysis.arousal,
            "modality": "text",
            "timestamp": datetime.utcnow().isoformat()
        })
        
        return ChatResponse(
            response=response_text,
            emotion_analysis=emotion_analysis,
            ui_hint=ui_hint,
            color_theme=color_theme
        )
        
    except Exception as e:
        print(f"Chat error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/history/{session_id}")
async def get_conversation_history(session_id: str):
    """Get conversation history for a session"""
    try:
        conversations = list(conversations_collection.find(
            {"session_id": session_id},
            {"_id": 0}
        ).sort("timestamp", 1))
        return {"conversations": conversations}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/emotion-stats/{user_id}")
async def get_emotion_stats(user_id: str):
    """Get emotion statistics for a user"""
    try:
        emotions = list(emotion_logs_collection.find(
            {"user_id": user_id},
            {"_id": 0}
        ).sort("timestamp", -1).limit(50))
        
        # Calculate averages
        if emotions:
            avg_valence = sum(e["valence"] for e in emotions) / len(emotions)
            avg_arousal = sum(e["arousal"] for e in emotions) / len(emotions)
            emotion_counts = {}
            for e in emotions:
                label = e["emotion_label"]
                emotion_counts[label] = emotion_counts.get(label, 0) + 1
        else:
            avg_valence = 0
            avg_arousal = 0
            emotion_counts = {}
        
        return {
            "recent_emotions": emotions[:10],
            "avg_valence": avg_valence,
            "avg_arousal": avg_arousal,
            "emotion_distribution": emotion_counts
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8001)