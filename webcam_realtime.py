import argparse
from collections import deque

import cv2
import numpy as np
from tensorflow.keras.preprocessing.image import img_to_array

from batch_face import RetinaFace
from functions import utils
from functions.get_models import load_weights_EE, load_weights_LSTM


LABELS = [
    "Neutral",
    "Happiness",
    "Sadness",
    "Surprise",
    "Fear",
    "Disgust",
    "Anger",
]


def preprocess_face(face_bgr: np.ndarray) -> np.ndarray:
    face_rgb = cv2.cvtColor(face_bgr, cv2.COLOR_BGR2RGB)
    face_rgb = cv2.resize(face_rgb, (224, 224), interpolation=cv2.INTER_AREA)
    arr = img_to_array(face_rgb)
    arr = utils.preprocess_input(arr, version=2)
    return arr


def pick_best_face(faces, min_conf: float):
    best = None
    best_prob = -1.0
    for face in faces:
        box, _, prob = face
        if prob >= min_conf and prob > best_prob:
            best = (box, prob)
            best_prob = prob
    return best


def draw_prediction(frame: np.ndarray, probs: np.ndarray, fps: float, face_prob: float) -> None:
    if probs is None:
        text = "Emotion: waiting for face/sequence"
        cv2.putText(frame, text, (20, 35), cv2.FONT_HERSHEY_SIMPLEX, 0.8, (0, 255, 255), 2)
        cv2.putText(frame, f"FPS: {fps:.1f}", (20, 65), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (255, 255, 255), 2)
        return

    top_idx = int(np.argmax(probs))
    top_label = LABELS[top_idx]
    top_score = float(probs[top_idx])

    cv2.putText(frame, f"Emotion: {top_label} ({top_score:.2f})", (20, 35), cv2.FONT_HERSHEY_SIMPLEX, 0.8, (50, 255, 50), 2)
    cv2.putText(frame, f"Face conf: {face_prob:.2f}", (20, 65), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (255, 255, 255), 2)
    cv2.putText(frame, f"FPS: {fps:.1f}", (20, 95), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (255, 255, 255), 2)

    y0 = 130
    for i, label in enumerate(LABELS):
        score = float(probs[i])
        bar_w = int(220 * score)
        y = y0 + i * 30
        cv2.putText(frame, label, (20, y), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (220, 220, 220), 2)
        cv2.rectangle(frame, (140, y - 16), (140 + bar_w, y - 2), (60, 180, 255), -1)
        cv2.rectangle(frame, (140, y - 16), (360, y - 2), (120, 120, 120), 1)


def main():
    parser = argparse.ArgumentParser(description="Real-time webcam emotion recognition (CNN + LSTM)")
    parser.add_argument("--camera", type=int, default=0, help="Webcam index")
    parser.add_argument("--conf", type=float, default=0.7, help="Minimum face confidence threshold")
    parser.add_argument("--sequence_len", type=int, default=10, help="Temporal sequence length for LSTM")
    parser.add_argument("--step", type=int, default=5, help="Run LSTM every N processed frames")
    parser.add_argument(
        "--path_FE_model",
        type=str,
        default="models/EmoAffectnet/weights_0_66_37_wo_gl.h5",
        help="Path to backbone feature extractor weights",
    )
    parser.add_argument(
        "--path_LSTM_model",
        type=str,
        default="models/LSTM/RAVDESS_with_config.h5",
        help="Path to LSTM temporal model weights",
    )
    parser.add_argument(
        "--gpu_id",
        type=int,
        default=-1,
        help="RetinaFace GPU id (-1 for CPU)",
    )
    args = parser.parse_args()

    ee_model = load_weights_EE(args.path_FE_model)
    lstm_model = load_weights_LSTM(args.path_LSTM_model)
    detector = RetinaFace(gpu_id=args.gpu_id)

    cap = cv2.VideoCapture(args.camera)
    if not cap.isOpened():
        raise RuntimeError("Could not open webcam. Try a different --camera index.")

    feat_buffer = deque(maxlen=args.sequence_len)
    pred_probs = None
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
            faces = detector(frame, cv=False)
            best = pick_best_face(faces, args.conf)

            if best is not None:
                box, face_conf = best
                x1, y1, x2, y2 = [int(v) for v in box]
                x1, y1 = max(0, x1), max(0, y1)
                x2, y2 = min(w - 1, x2), min(h - 1, y2)

                if x2 > x1 and y2 > y1:
                    face_crop = frame[y1:y2, x1:x2]
                    proc = preprocess_face(face_crop)
                    feat = ee_model(np.expand_dims(proc, axis=0), training=False).numpy()[0]
                    feat_buffer.append(feat)

                    cv2.rectangle(frame, (x1, y1), (x2, y2), (40, 220, 40), 2)

            if len(feat_buffer) == args.sequence_len and frame_count % max(1, args.step) == 0:
                seq = np.expand_dims(np.array(feat_buffer, dtype=np.float32), axis=0)
                pred_probs = lstm_model(seq, training=False).numpy()[0]

            now_t = cv2.getTickCount()
            fps = cv2.getTickFrequency() / max(1, (now_t - prev_t))
            prev_t = now_t

            draw_prediction(frame, pred_probs, fps, face_conf)
            cv2.imshow("Real-time Emotion Recognition", frame)

            key = cv2.waitKey(1) & 0xFF
            if key == ord("q"):
                break

    finally:
        cap.release()
        cv2.destroyAllWindows()


if __name__ == "__main__":
    main()
