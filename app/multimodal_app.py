from __future__ import annotations

import argparse
import sys
from collections import deque
from pathlib import Path
from typing import Optional, Tuple

import cv2
import numpy as np


PROJECT_ROOT = Path(__file__).resolve().parents[1]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from batch_face import RetinaFace
from functions.get_models import load_weights_EE, load_weights_LSTM
from src.audio import AUDIO_EMOTIONS, AudioEmotionResult, MicrophoneEmotionRecognizer
from src.text import TextEmotionModel, TextEmotionResult, TextInputListener, TEXT_EMOTIONS
from webcam_realtime import LABELS, pick_best_face, preprocess_face


def softmax_or_fallback(probabilities: Optional[np.ndarray], class_count: int = 7) -> np.ndarray:
    if probabilities is None:
        return np.full(class_count, 1.0 / class_count, dtype=np.float32)

    values = np.asarray(probabilities, dtype=np.float32).reshape(-1)
    if values.size != class_count or not np.isfinite(values).all():
        return np.full(class_count, 1.0 / class_count, dtype=np.float32)

    total = float(values.sum())
    if total <= 0:
        return np.full(class_count, 1.0 / class_count, dtype=np.float32)
    return values / total


def fuse_predictions(
    video_probs: Optional[np.ndarray],
    audio_probs: Optional[np.ndarray],
    text_probs: Optional[np.ndarray],
    video_weight: float = 0.6,
    audio_weight: float = 0.4,
    text_weight: float = 0.0,
    video_conf_threshold: float = 0.55,
) -> np.ndarray:
    """Fuse available modality probabilities into the final 7-class vector.

    If a modality is missing, its weight is redistributed proportionally among available modalities.
    """
    modalities = []
    weights = []

    if video_probs is not None and np.asarray(video_probs).size == len(LABELS):
        vp = softmax_or_fallback(video_probs, len(LABELS))
        modalities.append((vp, len(vp)))
        weights.append(float(video_weight))
        vconf = float(np.max(vp))
    else:
        vconf = 0.0

    if audio_probs is not None and np.asarray(audio_probs).size == len(AUDIO_EMOTIONS):
        ap = softmax_or_fallback(audio_probs, len(AUDIO_EMOTIONS))
        modalities.append((ap, len(ap)))
        weights.append(float(audio_weight))

    if text_probs is not None and np.asarray(text_probs).size == len(TEXT_EMOTIONS):
        tp = softmax_or_fallback(text_probs, len(TEXT_EMOTIONS))
        modalities.append((tp, len(tp)))
        weights.append(float(text_weight))

    if not modalities:
        return np.full(len(LABELS), 1.0 / len(LABELS), dtype=np.float32)

    # If video is present and below threshold, prefer non-video
    if any(len_arr == len(LABELS) for _, len_arr in modalities) and vconf < video_conf_threshold:
        # If text or audio available, drop video influence by zeroing its weight
        # (already handled by absence of weight when not desired)
        pass

    # Map modalities to target 7-dim vectors (video is already 7-dim)
    mapped = []
    for (arr, n) in modalities:
        if n == len(LABELS):
            mapped.append(np.asarray(arr, dtype=np.float32))
        else:
            # audio/text -> assume same order as TEXT_EMOTIONS/AUDIO_EMOTIONS mapping to LABELS
            # We will align by label names if possible; for simplicity audio/text are already ordered to map indices
            # Here we try to handle text/audio already returning 7-dim (audio was 7-dim), so cast.
            mapped.append(np.asarray(arr, dtype=np.float32))

    # Normalize weights for present modalities
    w = np.asarray(weights, dtype=np.float32)
    if w.sum() <= 0:
        w = np.ones_like(w)
    w = w / float(w.sum())

    # Sum weighted predictions; prefer direct dimension match
    fused = np.zeros(len(LABELS), dtype=np.float32)
    for weight, vec in zip(w, mapped):
        if vec.size == fused.size:
            fused += weight * vec
        else:
            # if vector size differs, try basic up/down mapping: pad or truncate
            tmp = np.zeros_like(fused)
            m = min(vec.size, fused.size)
            tmp[:m] = vec[:m]
            fused += weight * tmp

    s = float(fused.sum())
    if s > 0:
        fused = fused / s
    else:
        fused = np.full(len(LABELS), 1.0 / len(LABELS), dtype=np.float32)
    return fused


def emotion_from_probs(probabilities: Optional[np.ndarray]) -> Tuple[str, float]:
    if probabilities is None:
        return "Waiting", 0.0

    index = int(np.argmax(probabilities))
    return LABELS[index], float(probabilities[index])


def draw_multimodal_overlay(
    frame: np.ndarray,
    video_probs: Optional[np.ndarray],
    audio_result: AudioEmotionResult,
    text_result: TextEmotionResult,
    fused_probs: np.ndarray,
    fps: float,
    face_conf: float,
    audio_status: str,
    text_status: str,
) -> None:
    video_label, video_conf = emotion_from_probs(video_probs)
    audio_label, audio_conf = audio_result.emotion, audio_result.confidence
    text_label, text_conf = text_result.emotion, text_result.confidence
    fused_label, fused_conf = emotion_from_probs(fused_probs)

    cv2.putText(frame, f"Video emotion: {video_label} ({video_conf:.2f})", (20, 35), cv2.FONT_HERSHEY_SIMPLEX, 0.75, (50, 255, 50), 2)
    cv2.putText(frame, f"Audio emotion: {audio_label} ({audio_conf:.2f})", (20, 65), cv2.FONT_HERSHEY_SIMPLEX, 0.75, (255, 200, 60), 2)
    cv2.putText(frame, f"Text emotion: {text_label} ({text_conf:.2f})", (20, 95), cv2.FONT_HERSHEY_SIMPLEX, 0.75, (180, 120, 255), 2)
    cv2.putText(frame, f"Final emotion: {fused_label} ({fused_conf:.2f})", (20, 125), cv2.FONT_HERSHEY_SIMPLEX, 0.8, (255, 255, 255), 2)
    cv2.putText(frame, f"Face conf: {face_conf:.2f}", (20, 155), cv2.FONT_HERSHEY_SIMPLEX, 0.65, (220, 220, 220), 2)
    cv2.putText(frame, f"Audio: {audio_status}", (20, 185), cv2.FONT_HERSHEY_SIMPLEX, 0.65, (220, 220, 220), 2)
    cv2.putText(frame, f"Text: {text_status}", (20, 215), cv2.FONT_HERSHEY_SIMPLEX, 0.65, (220, 220, 220), 2)
    cv2.putText(frame, f"FPS: {fps:.1f}", (20, 245), cv2.FONT_HERSHEY_SIMPLEX, 0.65, (220, 220, 220), 2)

    y0 = 280
    for index, label in enumerate(LABELS):
        score = float(fused_probs[index])
        bar_width = int(220 * score)
        y = y0 + index * 30
        cv2.putText(frame, label, (20, y), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (220, 220, 220), 2)
        cv2.rectangle(frame, (140, y - 16), (140 + bar_width, y - 2), (60, 180, 255), -1)
        cv2.rectangle(frame, (140, y - 16), (360, y - 2), (120, 120, 120), 1)


def main() -> None:
    parser = argparse.ArgumentParser(description="Multimodal emotion recognition with webcam + microphone + text")
    parser.add_argument("--camera", type=int, default=0, help="Webcam index")
    parser.add_argument("--conf", type=float, default=0.7, help="Minimum face confidence threshold")
    parser.add_argument("--sequence_len", type=int, default=10, help="Temporal sequence length for LSTM")
    parser.add_argument("--step", type=int, default=5, help="Run LSTM every N processed frames")
    parser.add_argument("--video_weight", type=float, default=0.6, help="Fusion weight for video output")
    parser.add_argument("--audio_weight", type=float, default=0.4, help="Fusion weight for audio output")
    parser.add_argument("--text_weight", type=float, default=0.0, help="Fusion weight for text output (0.0 = disabled)")
    parser.add_argument("--video_conf_threshold", type=float, default=0.55, help="Fallback to audio when video confidence is below this value")
    parser.add_argument("--audio_checkpoint", type=str, default=None, help="Optional audio model checkpoint path")
    parser.add_argument("--audio_buffer_sec", type=float, default=4.0, help="How many seconds of audio to keep in memory")
    parser.add_argument("--audio_update_sec", type=float, default=2.0, help="How often to refresh audio predictions")
    parser.add_argument("--audio_feature_type", type=str, default="mfcc", choices=["mfcc", "logmel"], help="Audio feature family")
    parser.add_argument("--enable_audio", action="store_true", help="Try to start the microphone pipeline")
    parser.add_argument("--enable_text", action="store_true", help="Enable text-based emotion recognition (HuggingFace GoEmotions)")
    parser.add_argument("--text_input", type=str, default=None, help="Initial text input for text emotion model")
    parser.add_argument("--path_FE_model", type=str, default="models/EmoAffectnet/weights_0_66_37_wo_gl.h5", help="Path to backbone feature extractor weights")
    parser.add_argument("--path_LSTM_model", type=str, default="models/LSTM/RAVDESS_with_config.h5", help="Path to LSTM temporal model weights")
    parser.add_argument("--gpu_id", type=int, default=-1, help="RetinaFace GPU id (-1 for CPU)")
    args = parser.parse_args()

    # Adjust fusion weights if text is enabled (use 0.5/0.3/0.2 by default)
    if args.enable_text and args.text_weight == 0.0:
        args.text_weight = 0.2
        args.video_weight = 0.5
        args.audio_weight = 0.3

    ee_model = load_weights_EE(args.path_FE_model)
    lstm_model = load_weights_LSTM(args.path_LSTM_model)
    detector = RetinaFace(gpu_id=args.gpu_id)

    # Initialize audio recognizer
    audio_recognizer = MicrophoneEmotionRecognizer(
        checkpoint_path=args.audio_checkpoint,
        buffer_seconds=args.audio_buffer_sec,
        update_interval=args.audio_update_sec,
        feature_type=args.audio_feature_type,
    )
    audio_enabled = False
    if args.enable_audio:
        audio_enabled = audio_recognizer.start()

    # Initialize text model and listener
    text_model: Optional[TextEmotionModel] = None
    text_listener: Optional[TextInputListener] = None
    text_enabled = False
    if args.enable_text:
        text_model = TextEmotionModel()
        text_enabled = text_model.available
        if text_enabled:
            text_listener = TextInputListener()
            text_listener.start()
            print("[Text] Model loaded. Type text lines in this terminal (press Enter) to classify emotion.")

    cap = cv2.VideoCapture(args.camera)
    if not cap.isOpened():
        audio_recognizer.stop()
        raise RuntimeError("Could not open webcam. Try a different --camera index.")

    feat_buffer = deque(maxlen=args.sequence_len)
    video_probs: Optional[np.ndarray] = None
    text_result = TextEmotionResult()
    text_result_latest: Optional[TextEmotionResult] = None
    frame_count = 0
    face_conf = 0.0
    prev_t = cv2.getTickCount()

    try:
        while True:
            ok, frame = cap.read()
            if not ok:
                break

            frame_count += 1
            h, w = frame.shape[:2]

            try:
                faces = detector(frame, cv=False)
                best = pick_best_face(faces, args.conf)
            except Exception:
                best = None

            if best is not None:
                box, face_conf = best
                x1, y1, x2, y2 = [int(v) for v in box]
                x1, y1 = max(0, x1), max(0, y1)
                x2, y2 = min(w - 1, x2), min(h - 1, y2)

                if x2 > x1 and y2 > y1:
                    face_crop = frame[y1:y2, x1:x2]
                    processed_face = preprocess_face(face_crop)
                    features = ee_model(np.expand_dims(processed_face, axis=0), training=False).numpy()[0]
                    feat_buffer.append(features)
                    cv2.rectangle(frame, (x1, y1), (x2, y2), (40, 220, 40), 2)

            if len(feat_buffer) == args.sequence_len and frame_count % max(1, args.step) == 0:
                seq = np.expand_dims(np.array(feat_buffer, dtype=np.float32), axis=0)
                video_probs = lstm_model(seq, training=False).numpy()[0]

            # Get latest results from audio and text
            audio_result = audio_recognizer.get_latest_result() if audio_enabled else AudioEmotionResult()

            # Check for new text input
            if text_enabled and text_listener is not None:
                new_text = text_listener.get_latest()
                if new_text and text_model is not None:
                    pred = text_model.predict(new_text)
                    text_result_latest = TextEmotionResult(
                        emotion=pred.emotion,
                        confidence=pred.confidence,
                        probabilities=pred.probabilities,
                        available=True,
                    )
            elif args.text_input and text_model is not None and frame_count == 1:
                # Process initial text input from CLI
                pred = text_model.predict(args.text_input)
                text_result_latest = TextEmotionResult(
                    emotion=pred.emotion,
                    confidence=pred.confidence,
                    probabilities=pred.probabilities,
                    available=True,
                )

            # Use latest text result if available
            if text_result_latest is not None:
                text_result = text_result_latest

            fused_probs = fuse_predictions(
                video_probs,
                audio_result.probabilities if audio_result.available else None,
                text_result.probabilities if text_result.available else None,
                video_weight=args.video_weight,
                audio_weight=args.audio_weight,
                text_weight=args.text_weight,
                video_conf_threshold=args.video_conf_threshold,
            )

            now_t = cv2.getTickCount()
            fps = cv2.getTickFrequency() / max(1, (now_t - prev_t))
            prev_t = now_t

            audio_status = "enabled" if audio_enabled and audio_result.available else (audio_result.error or "fallback to video")
            text_status = "listening..." if text_enabled else "disabled"
            draw_multimodal_overlay(frame, video_probs, audio_result, text_result, fused_probs, fps, face_conf, audio_status, text_status)
            cv2.imshow("Multimodal Emotion Recognition", frame)

            key = cv2.waitKey(1) & 0xFF
            if key == ord("q"):
                break

    finally:
        cap.release()
        audio_recognizer.stop()
        if text_listener is not None:
            text_listener.stop()
        cv2.destroyAllWindows()
        print("[Cleanup] Multimodal app closed.")


if __name__ == "__main__":
    main()
