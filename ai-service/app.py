from contextlib import asynccontextmanager
from typing import Dict, List, Optional

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

from matching import CLIPImageMatcher

matcher = CLIPImageMatcher()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    matcher.load_model()
    yield


app = FastAPI(
    title="Smart Lost & Found AI Matching Service",
    description="CLIP ViT-B/32 visual embedding & OpenCV preprocessing service for lost-and-found image matching.",
    version="1.0.0",
    lifespan=lifespan,
)


class EmbedRequest(BaseModel):
    imageBase64: str = Field(..., min_length=10)


class ItemPayload(BaseModel):
    id: str
    itemType: Optional[str] = "lost"
    itemName: str = ""
    category: str = ""
    description: str = ""
    location: str = ""
    embedding: Optional[List[float]] = None
    imageBase64: Optional[str] = None


class MatchRequest(BaseModel):
    source: ItemPayload
    candidates: List[ItemPayload] = Field(default_factory=list)
    threshold: float = Field(default=0.55, ge=0.0, le=1.0)


@app.get("/")
def root() -> Dict:
    return {
        "status": "online",
        "service": "Smart Lost and Found AI Matching Service",
        "model": matcher.model_name,
        "device": matcher.device,
        "modelLoaded": matcher.model is not None,
        "endpoints": ["/health", "/embed", "/match", "/docs"],
    }


@app.get("/health")
def health() -> Dict:
    return {
        "status": "online",
        "model": matcher.model_name,
        "device": matcher.device,
        "modelLoaded": matcher.model is not None,
    }


@app.post("/embed")
def generate_embedding(req: EmbedRequest) -> Dict:
    try:
        embedding = matcher.embed_image(req.imageBase64)
        return {
            "success": True,
            "model": matcher.model_name,
            "dimensions": len(embedding),
            "embedding": embedding,
        }
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Embedding error: {exc}") from exc


@app.post("/match")
def match_items(req: MatchRequest) -> Dict:
    try:
        source_emb, new_cand_embs, matches = matcher.match(
            source=req.source.model_dump(),
            candidates=[c.model_dump() for c in req.candidates],
            threshold=req.threshold,
        )
        return {
            "success": True,
            "model": matcher.model_name,
            "threshold": req.threshold,
            "sourceEmbedding": source_emb,
            "candidateEmbeddings": new_cand_embs,
            "matches": matches,
            "disclaimer": "Similarity scores indicate potential visual and metadata resemblance only; they do not prove ownership.",
        }
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Matching error: {exc}") from exc
