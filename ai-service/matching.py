import base64
import os
import re
from typing import Dict, List, Optional, Tuple

os.environ.setdefault("HF_HUB_DISABLE_XET", "1")
os.environ.setdefault("HF_HUB_DISABLE_SYMLINKS_WARNING", "1")

import cv2
import numpy as np
import open_clip
import torch
from PIL import Image

MODEL_ARCH = os.getenv("CLIP_MODEL_ARCH", "ViT-B-32-quickgelu")
MODEL_PRETRAINED = os.getenv("CLIP_PRETRAINED", "openai")

STOPWORDS = {
    "a", "an", "the", "and", "or", "with", "near", "at", "in", "on", "of",
    "to", "for", "is", "was", "it", "this", "that", "my", "lost", "found",
    "item", "by", "from", "beside",
}


class CLIPImageMatcher:
    """
    Extracts normalized 512-D visual embeddings using a pre-trained CLIP ViT-B/32 model
    after OpenCV validation & preprocessing, and computes cosine similarity + metadata relevance.
    """

    def __init__(self, model_arch: str = MODEL_ARCH, pretrained: str = MODEL_PRETRAINED) -> None:
        self.model_arch = model_arch
        self.pretrained = pretrained
        self.device = "cuda" if torch.cuda.is_available() else "cpu"
        self.model = None
        self.preprocess = None

    def load_model(self) -> None:
        if self.model is not None:
            return
        model, _, preprocess = open_clip.create_model_and_transforms(
            self.model_arch,
            pretrained=self.pretrained,
            device=self.device,
        )
        model.eval()
        self.model = model
        self.preprocess = preprocess

    @property
    def model_name(self) -> str:
        return f"CLIP-{self.model_arch} ({self.pretrained})"

    def preprocess_with_opencv(self, image_base64: str) -> Image.Image:
        if not image_base64:
            raise ValueError("Empty image payload provided.")

        # Strip optional data URI prefix
        if "," in image_base64 and image_base64.startswith("data:"):
            image_base64 = image_base64.split(",", 1)[1]

        try:
            raw_bytes = base64.b64decode(image_base64, validate=True)
        except Exception as exc:
            raise ValueError(f"Invalid base64 image data: {exc}") from exc

        np_buf = np.frombuffer(raw_bytes, dtype=np.uint8)
        bgr_image = cv2.imdecode(np_buf, cv2.IMREAD_COLOR)
        if bgr_image is None:
            raise ValueError("Unable to decode image. Ensure it is a valid JPG, PNG, or WEBP file.")

        height, width = bgr_image.shape[:2]
        if height < 16 or width < 16:
            raise ValueError("Image resolution is too small (minimum 16x16 pixels).")

        # Downscale very large images cleanly using OpenCV INTER_AREA
        max_dim = 1024
        if max(height, width) > max_dim:
            scale = max_dim / float(max(height, width))
            new_w = max(16, int(width * scale))
            new_h = max(16, int(height * scale))
            bgr_image = cv2.resize(bgr_image, (new_w, new_h), interpolation=cv2.INTER_AREA)

        # Convert BGR (OpenCV default) to RGB for CLIP
        rgb_image = cv2.cvtColor(bgr_image, cv2.COLOR_BGR2RGB)
        return Image.fromarray(rgb_image)

    def embed_image(self, image_base64: str) -> List[float]:
        self.load_model()
        pil_img = self.preprocess_with_opencv(image_base64)
        tensor = self.preprocess(pil_img).unsqueeze(0).to(self.device)

        with torch.no_grad():
            features = self.model.encode_image(tensor)
            features = features / features.norm(dim=-1, keepdim=True)

        return features.squeeze(0).cpu().numpy().astype(np.float32).tolist()

    @staticmethod
    def cosine_similarity(vec_a: List[float], vec_b: List[float]) -> float:
        a = np.asarray(vec_a, dtype=np.float32)
        b = np.asarray(vec_b, dtype=np.float32)
        norm_a = np.linalg.norm(a)
        norm_b = np.linalg.norm(b)
        if norm_a == 0.0 or norm_b == 0.0:
            return 0.0
        sim = float(np.dot(a, b) / (norm_a * norm_b))
        return max(0.0, min(1.0, sim))

    @staticmethod
    def _tokenize(text: str) -> set:
        words = re.findall(r"[a-z0-9]+", (text or "").lower())
        return {w for w in words if len(w) > 1 and w not in STOPWORDS}

    @classmethod
    def _jaccard(cls, text_a: str, text_b: str) -> float:
        tokens_a = cls._tokenize(text_a)
        tokens_b = cls._tokenize(text_b)
        if not tokens_a or not tokens_b:
            return 0.0
        union = tokens_a | tokens_b
        return len(tokens_a & tokens_b) / float(len(union))

    @classmethod
    def compute_metadata_score(cls, source: Dict, candidate: Dict) -> float:
        category_score = (
            1.0
            if (source.get("category") or "").strip().lower()
            == (candidate.get("category") or "").strip().lower()
            else 0.0
        )
        location_score = cls._jaccard(source.get("location", ""), candidate.get("location", ""))
        text_a = f"{source.get('itemName', '')} {source.get('description', '')}"
        text_b = f"{candidate.get('itemName', '')} {candidate.get('description', '')}"
        text_score = cls._jaccard(text_a, text_b)

        # Weighted metadata relevance: 50% category + 25% location + 25% name/description
        score = 0.50 * category_score + 0.25 * location_score + 0.25 * text_score
        return round(max(0.0, min(1.0, score)), 4)

    def match(
        self,
        source: Dict,
        candidates: List[Dict],
        threshold: float = 0.55,
    ) -> Tuple[List[float], List[Dict], List[Dict]]:
        """
        Returns (source_embedding, newly_computed_candidate_embeddings, sorted_matches).
        Combined score = 0.70 * CLIP_cosine_similarity + 0.30 * metadata_relevance.
        """
        source_emb: Optional[List[float]] = source.get("embedding")
        if not source_emb:
            source_emb = self.embed_image(source.get("imageBase64", ""))

        new_candidate_embeddings: List[Dict] = []
        matches: List[Dict] = []

        for cand in candidates:
            cand_id = str(cand.get("id"))
            cand_emb = cand.get("embedding")
            if not cand_emb:
                raw_b64 = cand.get("imageBase64")
                if not raw_b64:
                    continue
                try:
                    cand_emb = self.embed_image(raw_b64)
                    new_candidate_embeddings.append({"id": cand_id, "embedding": cand_emb})
                except ValueError:
                    continue

            img_sim = round(self.cosine_similarity(source_emb, cand_emb), 4)
            meta_score = self.compute_metadata_score(source, cand)
            combined = round(0.70 * img_sim + 0.30 * meta_score, 4)

            if combined >= threshold:
                matches.append(
                    {
                        "candidateId": cand_id,
                        "imageSimilarity": img_sim,
                        "metadataScore": meta_score,
                        "combinedScore": combined,
                    }
                )

        matches.sort(key=lambda m: m["combinedScore"], reverse=True)
        return source_emb, new_candidate_embeddings, matches
