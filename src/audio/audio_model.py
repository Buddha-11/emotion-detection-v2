from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from typing import Optional

import numpy as np

try:
    import torch
    from torch import nn
except Exception as exc:  # pragma: no cover - torch is a core dependency for this project.
    raise RuntimeError("PyTorch is required for audio emotion recognition") from exc


AUDIO_EMOTIONS = [
    "Neutral",
    "Happiness",
    "Sadness",
    "Surprise",
    "Fear",
    "Disgust",
    "Anger",
]


@dataclass
class AudioPrediction:
    emotion: str
    confidence: float
    probabilities: np.ndarray

    def to_dict(self) -> dict:
        return {
            "emotion": self.emotion,
            "confidence": float(self.confidence),
            "probabilities": [float(value) for value in self.probabilities.tolist()],
        }


class AudioEmotionModel(nn.Module):
    """A small, efficient classifier for MFCC or log-mel summary features."""

    def __init__(self, input_dim: int = 80, hidden_dim: int = 128, num_classes: int = 7):
        super().__init__()
        self.network = nn.Sequential(
            nn.Linear(input_dim, hidden_dim),
            nn.ReLU(inplace=True),
            nn.Dropout(p=0.2),
            nn.Linear(hidden_dim, hidden_dim),
            nn.ReLU(inplace=True),
            nn.Dropout(p=0.2),
            nn.Linear(hidden_dim, num_classes),
        )

    def forward(self, features: torch.Tensor) -> torch.Tensor:
        if features.dim() == 1:
            features = features.unsqueeze(0)
        return self.network(features.float())


class PretrainedAudioEmotionModel:
    """Optional wrapper around a pretrained audio emotion classifier.

    This keeps the project modular: if a pretrained checkpoint is available,
    you can point the app at it. Otherwise the lightweight local model remains
    available as a fallback.
    """

    def __init__(self, model_name: str, device: str = "cpu"):
        try:
            from transformers import pipeline
        except Exception as exc:  # pragma: no cover - optional dependency.
            raise RuntimeError("transformers is required for the pretrained backend") from exc

        device_index = -1 if device == "cpu" else 0
        self.pipeline = pipeline("audio-classification", model=model_name, device=device_index)

    def predict(self, waveform: np.ndarray, sample_rate: int) -> np.ndarray:
        result = self.pipeline({"array": waveform.astype(np.float32, copy=False), "sampling_rate": sample_rate})
        probabilities = np.zeros(len(AUDIO_EMOTIONS), dtype=np.float32)
        for item in result:
            label = str(item["label"]).strip().lower()
            score = float(item["score"])
            for emotion_index, emotion_name in enumerate(AUDIO_EMOTIONS):
                if emotion_name.lower() in label:
                    probabilities[emotion_index] = score
                    break

        if probabilities.sum() <= 0:
            probabilities[:] = 1.0 / len(AUDIO_EMOTIONS)
        else:
            probabilities = probabilities / probabilities.sum()
        return probabilities


def load_audio_model(
    checkpoint_path: Optional[str] = None,
    device: Optional[str] = None,
    input_dim: int = 80,
) -> AudioEmotionModel:
    device_name = device or ("cuda" if torch.cuda.is_available() else "cpu")
    model = AudioEmotionModel(input_dim=input_dim)

    if checkpoint_path:
        checkpoint_file = Path(checkpoint_path)
        if checkpoint_file.exists():
            try:
                state_dict = torch.load(str(checkpoint_file), map_location=device_name)
                if isinstance(state_dict, dict) and "state_dict" in state_dict:
                    state_dict = state_dict["state_dict"]
                model.load_state_dict(state_dict, strict=False)
            except Exception:
                # Keep the model usable even if the checkpoint is incompatible.
                pass

    model.to(device_name)
    model.eval()
    return model


def predict_emotions(model: AudioEmotionModel, features: np.ndarray, device: Optional[str] = None) -> AudioPrediction:
    device_name = device or next(model.parameters()).device.type
    with torch.no_grad():
        tensor = torch.from_numpy(features.astype(np.float32, copy=False)).to(device_name)
        logits = model(tensor)
        probabilities = torch.softmax(logits, dim=-1).squeeze(0).cpu().numpy()

    top_index = int(np.argmax(probabilities))
    return AudioPrediction(
        emotion=AUDIO_EMOTIONS[top_index],
        confidence=float(probabilities[top_index]),
        probabilities=probabilities,
    )
