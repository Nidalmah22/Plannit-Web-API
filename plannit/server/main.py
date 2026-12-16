"""
PLANNIT chat API (temporary proxy for Groq / future custom model).

Keeps the AI API key strictly on the server rather than exposing it in the browser.
"""
import os
from typing import Literal

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, field_validator

load_dotenv()

GROQ_API_KEY = os.getenv("GROQ_API_KEY")
GROQ_URL = "https://api.groq.com/openai/v1/chat/completions"
MODEL = os.getenv("AI_MODEL", "llama-3.1-8b-instant")
ALLOWED_ORIGINS = [
    origin.strip()
    for origin in os.getenv("ALLOWED_ORIGINS", "http://localhost:5173").split(",")
    if origin.strip()
]

SYSTEM_PROMPT = (
    "You are Mohammad, the expert AI Planner for the 'PLANNIT' platform. "
    "Your mission is to help users plan their events perfectly. "
    "Always respond in the language the user speaks to you."
)

app = FastAPI(title="PLANNIT API", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
)


class Message(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=4000)

    @field_validator("content")
    @classmethod
    def strip_and_validate(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Message content cannot be empty")
        return cleaned


class ChatRequest(BaseModel):
    messages: list[Message] = Field(min_length=1, max_length=50)
    language: Literal["en", "ar"] = "en"


class ChatResponse(BaseModel):
    reply: str


@app.get("/api/health")
async def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/api/chat", response_model=ChatResponse)
async def chat(req: ChatRequest) -> ChatResponse:
    if not GROQ_API_KEY:
        raise HTTPException(status_code=500, detail="AI service is not configured on the server")

    history = [m.model_dump() for m in req.messages[-20:]]
    payload = {
        "model": MODEL,
        "messages": [{"role": "system", "content": SYSTEM_PROMPT}, *history],
        "temperature": 0.7,
        "max_tokens": 500,
    }

    try:
        async with httpx.AsyncClient(timeout=30) as client:
            resp = await client.post(
                GROQ_URL,
                headers={"Authorization": f"Bearer {GROQ_API_KEY}"},
                json=payload,
            )
            resp.raise_for_status()
    except httpx.HTTPError as exc:
        raise HTTPException(status_code=502, detail="AI service request failed") from exc

    try:
        reply = resp.json()["choices"][0]["message"]["content"]
    except (KeyError, IndexError, ValueError) as exc:
        raise HTTPException(status_code=502, detail="Unexpected AI service response") from exc

    return ChatResponse(reply=reply)
