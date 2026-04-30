from __future__ import annotations

import threading
import time
from dataclasses import dataclass
from typing import Optional

import numpy as np

from .text_model import TextEmotionModel, TextPrediction, TEXT_EMOTIONS


@dataclass
class TextEmotionResult:
    emotion: str = "Unknown"
    confidence: float = 0.0
    probabilities: Optional[np.ndarray] = None
    available: bool = False
    error: Optional[str] = None

    def to_dict(self) -> dict:
        return {
            "emotion": self.emotion,
            "confidence": float(self.confidence),
            "probabilities": [float(x) for x in (self.probabilities.tolist() if self.probabilities is not None else [1.0 / len(TEXT_EMOTIONS)] * len(TEXT_EMOTIONS))],
        }


class TextInputListener:
    """Background listener that reads lines from stdin without blocking the main loop.

    The listener stores the latest line typed by the user. Works only when launched from a terminal.
    """

    def __init__(self):
        self._latest_text: Optional[str] = None
        self._lock = threading.Lock()
        self._thread: Optional[threading.Thread] = None
        self._running = False

    def start(self) -> None:
        if self._thread is not None:
            return
        self._running = True
        self._thread = threading.Thread(target=self._reader_loop, daemon=True)
        self._thread.start()

    def stop(self) -> None:
        self._running = False
        if self._thread is not None:
            self._thread.join(timeout=0.1)
        self._thread = None

    def _reader_loop(self) -> None:
        # This will block on input() but only in background thread
        while self._running:
            try:
                line = input()
            except Exception:
                break
            with self._lock:
                self._latest_text = line.strip()

    def get_latest(self) -> Optional[str]:
        with self._lock:
            return self._latest_text
