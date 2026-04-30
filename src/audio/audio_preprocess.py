from __future__ import annotations

from typing import Literal, Tuple

import numpy as np

try:
    import torch
    import torchaudio
except Exception:  # pragma: no cover - optional dependency fallback
    torch = None
    torchaudio = None


FeatureType = Literal["mfcc", "logmel"]

TARGET_SAMPLE_RATE = 16_000
DEFAULT_NUM_FEATURES = 40


def _to_numpy_audio(audio: np.ndarray | "torch.Tensor") -> np.ndarray:
    if torch is not None and isinstance(audio, torch.Tensor):
        return audio.detach().cpu().numpy()
    return np.asarray(audio)


def to_mono(audio: np.ndarray | "torch.Tensor") -> np.ndarray:
    """Convert audio to a 1-D mono waveform."""

    audio_np = _to_numpy_audio(audio)
    if audio_np.ndim == 1:
        return audio_np.astype(np.float32, copy=False)
    if audio_np.ndim == 2:
        if audio_np.shape[0] == 1:
            return audio_np[0].astype(np.float32, copy=False)
        if audio_np.shape[1] == 1:
            return audio_np[:, 0].astype(np.float32, copy=False)
        return audio_np.mean(axis=1).astype(np.float32, copy=False)
    raise ValueError(f"Unsupported audio shape: {audio_np.shape}")


def _resample(audio: np.ndarray, sample_rate: int, target_sample_rate: int) -> np.ndarray:
    if sample_rate == target_sample_rate:
        return audio.astype(np.float32, copy=False)

    if torchaudio is not None and torch is not None:
        waveform = torch.from_numpy(audio.astype(np.float32, copy=False)).unsqueeze(0)
        resampled = torchaudio.functional.resample(waveform, sample_rate, target_sample_rate)
        return resampled.squeeze(0).cpu().numpy().astype(np.float32, copy=False)

    # Lightweight fallback so the module still works without torchaudio.
    source_positions = np.linspace(0.0, 1.0, num=audio.shape[0], endpoint=False)
    target_length = int(round(audio.shape[0] * float(target_sample_rate) / float(sample_rate)))
    target_positions = np.linspace(0.0, 1.0, num=max(1, target_length), endpoint=False)
    return np.interp(target_positions, source_positions, audio).astype(np.float32, copy=False)


def _extract_torchaudio_features(
    audio: np.ndarray,
    sample_rate: int,
    feature_type: FeatureType,
    num_features: int,
) -> np.ndarray:
    waveform = torch.from_numpy(audio.astype(np.float32, copy=False)).unsqueeze(0)

    if feature_type == "logmel":
        transform = torchaudio.transforms.MelSpectrogram(
            sample_rate=sample_rate,
            n_fft=1024,
            hop_length=256,
            n_mels=num_features,
            power=2.0,
        )
        features = transform(waveform)
        features = torchaudio.transforms.AmplitudeToDB(stype="power")(features)
    else:
        transform = torchaudio.transforms.MFCC(
            sample_rate=sample_rate,
            n_mfcc=num_features,
            melkwargs={"n_fft": 1024, "hop_length": 256, "n_mels": max(40, num_features)},
        )
        features = transform(waveform)

    feature_mean = features.mean(dim=-1).squeeze(0)
    feature_std = features.std(dim=-1).squeeze(0)
    return torch.cat([feature_mean, feature_std], dim=0).cpu().numpy().astype(np.float32, copy=False)


def _extract_numpy_features(
    audio: np.ndarray,
    sample_rate: int,
    feature_type: FeatureType,
    num_features: int,
) -> np.ndarray:
    try:
        from scipy import fftpack, signal
    except Exception as exc:  # pragma: no cover - scipy is expected, but keep a readable failure.
        raise RuntimeError("scipy is required when torchaudio is unavailable") from exc

    # Build a compact log-mel-like representation with NumPy/SciPy only.
    frame_length = int(0.025 * sample_rate)
    hop_length = int(0.010 * sample_rate)
    frame_length = max(frame_length, 1)
    hop_length = max(hop_length, 1)

    window = signal.windows.hann(frame_length, sym=False)
    if audio.shape[0] < frame_length:
        audio = np.pad(audio, (0, frame_length - audio.shape[0]), mode="constant")

    frames = []
    for start in range(0, max(1, audio.shape[0] - frame_length + 1), hop_length):
        frame = audio[start : start + frame_length]
        if frame.shape[0] < frame_length:
            frame = np.pad(frame, (0, frame_length - frame.shape[0]), mode="constant")
        frames.append(frame * window)

    framed = np.stack(frames, axis=0)
    spectrum = np.abs(np.fft.rfft(framed, axis=1)) ** 2
    log_spectrum = np.log1p(spectrum)

    if feature_type == "mfcc":
        coeffs = fftpack.dct(log_spectrum, type=2, axis=1, norm="ortho")[:, :num_features]
    else:
        coeffs = log_spectrum[:, :num_features]

    feature_mean = coeffs.mean(axis=0)
    feature_std = coeffs.std(axis=0)
    return np.concatenate([feature_mean, feature_std]).astype(np.float32, copy=False)


def preprocess_audio(
    audio: np.ndarray | "torch.Tensor",
    sample_rate: int,
    target_sample_rate: int = TARGET_SAMPLE_RATE,
    feature_type: FeatureType = "mfcc",
    num_features: int = DEFAULT_NUM_FEATURES,
) -> Tuple[np.ndarray, int]:
    """Prepare a waveform for the audio emotion model.

    Returns a compact feature vector and the effective sample rate used by the model.
    """

    mono_audio = to_mono(audio)
    if mono_audio.size == 0:
        raise ValueError("Audio buffer is empty")

    normalized_audio = mono_audio.astype(np.float32, copy=False)
    peak = float(np.max(np.abs(normalized_audio)))
    if peak > 0:
        normalized_audio = normalized_audio / peak

    resampled_audio = _resample(normalized_audio, sample_rate, target_sample_rate)

    if torchaudio is not None and torch is not None:
        features = _extract_torchaudio_features(resampled_audio, target_sample_rate, feature_type, num_features)
    else:
        features = _extract_numpy_features(resampled_audio, target_sample_rate, feature_type, num_features)

    return features, target_sample_rate
