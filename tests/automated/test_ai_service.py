import base64
import io
import os
import sys
import unittest

from PIL import Image, ImageDraw

AI_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../ai-service"))
if AI_DIR not in sys.path:
    sys.path.insert(0, AI_DIR)

from fastapi.testclient import TestClient
from app import app
from matching import CLIPImageMatcher


def make_b64_image(bg_color, shape_color, shape="rect") -> str:
    img = Image.new("RGB", (224, 224), bg_color)
    draw = ImageDraw.Draw(img)
    if shape == "rect":
        draw.rectangle([50, 70, 174, 154], fill=shape_color)
    else:
        draw.ellipse([56, 56, 168, 168], fill=shape_color)
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return base64.b64encode(buf.getvalue()).decode("ascii")


class TestAIService(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.matcher = CLIPImageMatcher()
        cls.matcher.load_model()
        cls.client = TestClient(app)

    def test_rejects_corrupted_image(self):
        bad_b64 = base64.b64encode(b"not an image").decode("ascii")
        with self.assertRaises(ValueError):
            self.matcher.preprocess_with_opencv(bad_b64)

    def test_clip_embedding_and_similarity_ranking(self):
        img_blue_card_1 = make_b64_image((230, 240, 255), (30, 80, 210), "rect")
        img_blue_card_2 = make_b64_image((225, 236, 252), (35, 85, 200), "rect")
        img_red_circle = make_b64_image((255, 240, 240), (220, 30, 30), "circle")

        emb1 = self.matcher.embed_image(img_blue_card_1)
        emb2 = self.matcher.embed_image(img_blue_card_2)
        emb3 = self.matcher.embed_image(img_red_circle)

        self.assertEqual(len(emb1), 512)
        sim_similar = self.matcher.cosine_similarity(emb1, emb2)
        sim_different = self.matcher.cosine_similarity(emb1, emb3)
        self.assertGreater(sim_similar, sim_different)
        self.assertGreater(sim_similar, 0.85)

    def test_fastapi_endpoints(self):
        health_res = self.client.get("/health")
        self.assertEqual(health_res.status_code, 200)
        self.assertEqual(health_res.json()["status"], "online")

        img_a = make_b64_image((230, 240, 255), (30, 80, 210), "rect")
        img_b = make_b64_image((228, 238, 250), (35, 85, 200), "rect")

        embed_res = self.client.post("/embed", json={"imageBase64": img_a})
        self.assertEqual(embed_res.status_code, 200)
        self.assertEqual(embed_res.json()["dimensions"], 512)

        match_res = self.client.post(
            "/match",
            json={
                "source": {
                    "id": "lost-1",
                    "itemType": "lost",
                    "itemName": "College Student ID Card",
                    "category": "ID Card / Documents",
                    "description": "Blue student ID card lost in library",
                    "location": "Central Library",
                    "imageBase64": img_a,
                },
                "candidates": [
                    {
                        "id": "found-1",
                        "itemName": "Student ID Card",
                        "category": "ID Card / Documents",
                        "description": "Blue ID card found near library desk",
                        "location": "Central Library 2nd Floor",
                        "imageBase64": img_b,
                    }
                ],
                "threshold": 0.5,
            },
        )
        self.assertEqual(match_res.status_code, 200)
        body = match_res.json()
        self.assertEqual(len(body["matches"]), 1)
        self.assertGreaterEqual(body["matches"][0]["combinedScore"], 0.5)


if __name__ == "__main__":
    unittest.main(verbosity=2)
