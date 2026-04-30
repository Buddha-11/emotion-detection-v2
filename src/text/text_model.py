from __future__ import annotations

from dataclasses import dataclass
from typing import List, Optional

import numpy as np

try:
    from transformers import pipeline
except Exception:  # transformers optional at runtime
    pipeline = None  # type: ignore


TEXT_EMOTIONS = [
    "Neutral",
    "Happiness",
    "Sadness",
    "Surprise",
    "Fear",
    "Disgust",
    "Anger",
]


@dataclass
class TextPrediction:
    emotion: str
    confidence: float
    probabilities: np.ndarray


class TextEmotionModel:
    """Wrapper around a HuggingFace text-classification pipeline for GoEmotions.

    Falls back to unavailable state if `transformers` is not installed.
    """

    def __init__(self, model_name: str = "SamLowe/roberta-base-go_emotions"):
        self.model_name = model_name
        self._pipe = None
        self.available = False
        if pipeline is not None:
            try:
                # small model, loads once
                self._pipe = pipeline("text-classification", model=self.model_name, top_k=8)
                self.available = True
            except Exception:
                self._pipe = None
                self.available = False

    def _map_label_to_index(self, label: str) -> Optional[int]:
        label = label.lower()
        if label in {"joy", "joyful", "amusement", "excitement", "admiration", "love", "optimism", "gratitude"}:
            return 1  # Happiness
        if label in {"sadness", "grief", "remorse", "disappointment"}:
            return 2  # Sadness
        if label in {"surprise", "realization"}:
            return 3  # Surprise
        if label in {"fear", "nervousness"}:
            return 4  # Fear
        if label in {"disgust", "disapproval"}:
            return 5  # Disgust
        if label in {"anger", "annoyance"}:
            return 6  # Anger
        if label in {"neutral"}:
            return 0
        # Fallback mapping for other labels
        if label in {"approval", "desire", "curiosity", "confusion", "sympathy", "caring", "pride"}:
            return 1
        return None

    def predict(self, text: str) -> TextPrediction:
        """Return mapped 7-class probabilities for input text.

        If pipeline isn't available, returns uniform probabilities and marks confidence 0.
        """
        if not self.available or self._pipe is None:
            probs = np.full(len(TEXT_EMOTIONS), 1.0 / len(TEXT_EMOTIONS), dtype=np.float32)
            return TextPrediction(emotion="Unknown", confidence=0.0, probabilities=probs)

        try:
            outputs = self._pipe(text)
        except Exception:
            probs = np.full(len(TEXT_EMOTIONS), 1.0 / len(TEXT_EMOTIONS), dtype=np.float32)
            return TextPrediction(emotion="Unknown", confidence=0.0, probabilities=probs)

        # outputs: when top_k is set, returns [[{label, score}, ...]] (nested)
        # flatten if nested
        if isinstance(outputs, list) and len(outputs) > 0 and isinstance(outputs[0], list):
            outputs = outputs[0]

        # outputs: list of dicts {'label': str, 'score': float}
        agg = np.zeros(len(TEXT_EMOTIONS), dtype=np.float32)
        for item in outputs:
            if not isinstance(item, dict):
                continue
            lab = str(item.get("label", "")).lower()
            score = float(item.get("score", 0.0))
            idx = self._map_label_to_index(lab)
            if idx is None:
                # unknown label -> add small mass to neutral
                agg[0] += 0.0
            else:
                agg[idx] += score

        # normalize
        s = float(agg.sum())
        if s <= 0:
            probs = np.full(len(TEXT_EMOTIONS), 1.0 / len(TEXT_EMOTIONS), dtype=np.float32)
        else:
            probs = agg / s

        top = int(np.argmax(probs))
        return TextPrediction(emotion=TEXT_EMOTIONS[top], confidence=float(probs[top]), probabilities=probs)
