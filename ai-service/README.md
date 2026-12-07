# AI Image Matching Service (Python + FastAPI + OpenCV + CLIP)

## Model & Pipeline Overview

- **Model**: Pre-trained CLIP (`ViT-B-32`, `openai` weights) via `open-clip-torch`.
- **Image Validation & Preprocessing**: OpenCV (`cv2.imdecode`, dimension check >= 16x16, `cv2.INTER_AREA` downscaling above 1024px, `BGR -> RGB` conversion) followed by CLIP's standard normalization transform.
- **Embeddings**: Extracts 512-dimensional L2-normalized image feature vectors (`||v||_2 = 1`).
- **Cosine Similarity**: Computed as the dot product of unit vectors (`cos(theta) = a . b / (||a|| ||b||)`), clamped to `[0, 1]`.
- **Combined Match Score**:
  - `combinedScore = 0.70 * imageSimilarity + 0.30 * metadataScore`
  - Where `metadataScore = 0.50 * exactCategoryMatch + 0.25 * locationOverlap + 0.25 * textOverlap`.
- **Threshold**: Configurable (`AI_MATCH_THRESHOLD`, default `0.55`).

## Limitations

1. CLIP measures visual/semantic similarity, not unique serial numbers, signatures, or micro-scratches.
2. Lighting differences, heavy cropping, or occlusion can lower cosine similarity.
3. **Important**: High similarity only suggests *potential* matches and never proves ownership. Human proof verification and admin approval are always required.

## Running Locally

```bash
cd ai-service
python -m venv venv
# Windows:
venv\Scripts\activate
pip install -r requirements.txt
uvicorn app:app --host 127.0.0.1 --port 8000 --reload
```
