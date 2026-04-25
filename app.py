from flask import Flask
from flask_socketio import SocketIO, emit
import numpy as np
import cv2
import base64
from collections import deque

from batch_face import RetinaFace
from functions.get_models import load_weights_EE, load_weights_LSTM
from functions import utils

# ======================
# INIT
# ======================
app = Flask(__name__)

# 🔥 IMPORTANT FIX (no eventlet)
socketio = SocketIO(app, cors_allowed_origins="*", async_mode="threading")

# ======================
# CONFIG
# ======================
LABELS = ["Neutral","Happiness","Sadness","Surprise","Fear","Disgust","Anger"]
SEQUENCE_LEN = 10
STEP = 1

feat_buffer = deque(maxlen=SEQUENCE_LEN)
frame_count = 0

# ======================
# LOAD MODELS (WITH LOGS)
# ======================
print("🔄 Loading EE model...")
ee_model = load_weights_EE("models/EmoAffectnet/weights_0_66_37_wo_gl.h5")
print("✅ EE model loaded")

print("🔄 Loading LSTM model...")
lstm_model = load_weights_LSTM("models/LSTM/RAVDESS_with_config.h5")
print("✅ LSTM model loaded")

print("🔄 Loading RetinaFace...")
detector = RetinaFace(gpu_id=-1)
print("✅ Detector loaded")

print("🚀 Server ready")

# ======================
# PREPROCESS
# ======================
def preprocess_face(face):
    face = cv2.cvtColor(face, cv2.COLOR_BGR2RGB)
    face = cv2.resize(face, (224, 224))
    arr = np.array(face).astype("float32")
    arr = utils.preprocess_input(arr, version=2)
    return arr

# ======================
# SOCKET HANDLER
# ======================
@socketio.on("frame")
def handle_frame(data):
    global frame_count

    try:
        # ======================
        # DECODE IMAGE
        # ======================
        if "," not in data:
            emit("emotion", {"emotion": "invalid_format"})
            return

        img_data = base64.b64decode(data.split(",")[1])
        npimg = np.frombuffer(img_data, np.uint8)
        frame = cv2.imdecode(npimg, cv2.IMREAD_COLOR)

        if frame is None:
            emit("emotion", {"emotion": "invalid_frame"})
            return

        frame_count += 1

        # ======================
        # FACE DETECTION
        # ======================
        faces = detector(frame, cv=False)

        if len(faces) == 0:
            emit("emotion", {"emotion": "no_face"})
            return

        faces = sorted(faces, key=lambda x: x[2], reverse=True)
        box, _, _ = faces[0]

        x1, y1, x2, y2 = map(int, box)
        h, w = frame.shape[:2]

        x1, y1 = max(0, x1), max(0, y1)
        x2, y2 = min(w - 1, x2), min(h - 1, y2)

        if x2 <= x1 or y2 <= y1:
            emit("emotion", {"emotion": "invalid_face"})
            return

        face_crop = frame[y1:y2, x1:x2]

        if face_crop.size == 0:
            emit("emotion", {"emotion": "invalid_crop"})
            return

        # ======================
        # FEATURE EXTRACTION
        # ======================
        proc = preprocess_face(face_crop)

        feat = ee_model(
            np.expand_dims(proc, axis=0),
            training=False
        ).numpy()[0]

        feat_buffer.append(feat)

        # ======================
        # TEMPORAL BUFFER
        # ======================
        if len(feat_buffer) < SEQUENCE_LEN:
            emit("emotion", {"emotion": "loading"})
            return

        # ======================
        # LSTM INFERENCE
        # ======================
        seq = np.expand_dims(np.array(feat_buffer), axis=0)

        probs = lstm_model(seq, training=False).numpy()[0]
        idx = int(np.argmax(probs))

        emit("emotion", {
            "emotion": LABELS[idx],
            "confidence": float(probs[idx]),
            "probabilities": {LABELS[i]: float(probs[i]) for i in range(len(LABELS))}
        })

    except Exception as e:
        print("❌ ERROR:", str(e))
        emit("emotion", {"error": str(e)})

# ======================
# RUN SERVER
# ======================
if __name__ == "__main__":
    print("🌐 Starting SocketIO server...")
    socketio.run(app, host="0.0.0.0", port=5000, debug=True)