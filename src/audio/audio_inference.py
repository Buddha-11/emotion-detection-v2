from __future__ import annotations

import threading
import time
from collections import deque
from dataclasses import dataclass, field
from typing import Optional

import numpy as np

from .audio_model import AUDIO_EMOTIONS, AudioEmotionModel, AudioPrediction, load_audio_model, predict_emotions
from .audio_preprocess import DEFAULT_NUM_FEATURES, TARGET_SAMPLE_RATE, preprocess_audio

try:
    import sounddevice as sd
except Exception:  # pragma: no cover - microphone support is optional at runtime.
    sd = None


@dataclass
class AudioEmotionResult:
    emotion: str = "Unknown"
    confidence: float = 0.0
    probabilities: np.ndarray = field(default_factory=lambda: np.zeros(len(AUDIO_EMOTIONS), dtype=np.float32))
    available: bool = False
    error: Optional[str] = None

    def to_dict(self) -> dict:
        return {
            "emotion": self.emotion,
            "confidence": float(self.confidence),
            "probabilities": [float(value) for value in self.probabilities.tolist()],
        }


class MicrophoneEmotionRecognizer:
    """Capture microphone audio in the background and predict emotions periodically."""

    def __init__(
        self,
        model: Optional[AudioEmotionModel] = None,
        checkpoint_path: Optional[str] = None,
        device: Optional[str] = None,
        sample_rate: int = TARGET_SAMPLE_RATE,
        feature_type: str = "mfcc",
        num_features: int = DEFAULT_NUM_FEATURES,
        buffer_seconds: float = 4.0,
        update_interval: float = 2.0,
        input_device: Optional[int] = None,
    ):
        self.sample_rate = sample_rate
        self.feature_type = feature_type
        self.num_features = num_features
        self.buffer_seconds = buffer_seconds
        self.update_interval = update_interval
        self.input_device = input_device
        self.device = device
        self.model = model or load_audio_model(checkpoint_path=checkpoint_path, device=device, input_dim=num_features * 2)

        self._stream = None
        self._running = False
        self._worker_thread: Optional[threading.Thread] = None
        self._lock = threading.Lock()
        self._audio_chunks: deque[np.ndarray] = deque()
        self._latest_result = AudioEmotionResult()
        self._last_update = 0.0
        self._latest_error: Optional[str] = None

    @property
    def is_available(self) -> bool:
        return sd is not None

    def _audio_callback(self, indata, frames, time_info, status):
        if status:
            self._latest_error = str(status)
        mono_chunk = np.asarray(indata[:, 0], dtype=np.float32).copy()
        with self._lock:
            self._audio_chunks.append(mono_chunk)

            max_chunks = int(np.ceil(self.buffer_seconds * self.sample_rate / max(1, frames))) + 2
            while len(self._audio_chunks) > max_chunks:
                self._audio_chunks.popleft()

    def start(self) -> bool:
        if not self.is_available:
            self._latest_result = AudioEmotionResult(
                emotion="Unknown",
                confidence=0.0,
                probabilities=np.full(len(AUDIO_EMOTIONS), 1.0 / len(AUDIO_EMOTIONS), dtype=np.float32),
                available=False,
                error="sounddevice is not installed",
            )
            return False

        if self._running:
            return True

        try:
            blocksize = int(self.sample_rate * 0.5)
            self._stream = sd.InputStream(
                samplerate=self.sample_rate,
                channels=1,
                dtype="float32",
                blocksize=blocksize,
                callback=self._audio_callback,
                device=self.input_device,
            )
            self._stream.start()
            self._running = True
            self._worker_thread = threading.Thread(target=self._update_loop, daemon=True)
            self._worker_thread.start()
            return True
        except Exception as exc:
            self._latest_error = str(exc)
            self._latest_result = AudioEmotionResult(
                emotion="Unknown",
                confidence=0.0,
                probabilities=np.full(len(AUDIO_EMOTIONS), 1.0 / len(AUDIO_EMOTIONS), dtype=np.float32),
                available=False,
                error=self._latest_error,
            )
            self._running = False
            self._stream = None
            return False

    def stop(self) -> None:
        self._running = False

        if self._stream is not None:
            try:
                self._stream.stop()
                self._stream.close()
            finally:
                self._stream = None

        if self._worker_thread is not None and self._worker_thread.is_alive():
            self._worker_thread.join(timeout=1.0)
        self._worker_thread = None

    def _collect_audio_buffer(self) -> Optional[np.ndarray]:
        with self._lock:
            if not self._audio_chunks:
                return None
            audio = np.concatenate(list(self._audio_chunks)).astype(np.float32, copy=False)

        required_samples = int(self.buffer_seconds * self.sample_rate)
        if audio.shape[0] < required_samples:
            return None
        return audio[-required_samples:]

    def _predict_current_buffer(self) -> Optional[AudioPrediction]:
        audio = self._collect_audio_buffer()
        if audio is None:
            return None

        try:
            features, _ = preprocess_audio(
                audio,
                sample_rate=self.sample_rate,
                target_sample_rate=self.sample_rate,
                feature_type=self.feature_type,  # type: ignore[arg-type]
                num_features=self.num_features,
            )
            return predict_emotions(self.model, features, device=self.device)
        except Exception as exc:
            self._latest_error = str(exc)
            return None

    def _update_loop(self) -> None:
        while self._running:
            now = time.time()
            if now - self._last_update >= self.update_interval:
                prediction = self._predict_current_buffer()
                if prediction is not None:
                    self._latest_result = AudioEmotionResult(
                        emotion=prediction.emotion,
                        confidence=prediction.confidence,
                        probabilities=prediction.probabilities,
                        available=True,
                        error=None,
                    )
                self._last_update = now
            time.sleep(0.05)

    def get_latest_result(self) -> AudioEmotionResult:
        if self._latest_error and not self._latest_result.available:
            return AudioEmotionResult(
                emotion="Unknown",
                confidence=0.0,
                probabilities=np.full(len(AUDIO_EMOTIONS), 1.0 / len(AUDIO_EMOTIONS), dtype=np.float32),
                available=False,
                error=self._latest_error,
            )
        return self._latest_result
