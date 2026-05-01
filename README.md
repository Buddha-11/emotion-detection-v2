# EmoScan: Real-time Emotion Detection & Analytics 🧠✨

EmoScan is a modern, full-stack web application that uses deep learning to detect and track human emotions in real-time via a webcam. It features a stunning, calming dark-themed UI, comprehensive analytics, and a temporal model that understands how expressions change over time.

---


## 🚀 Key Features

It includes pretrained models and inference code for:
- frame-level emotion feature extraction (CNN backbone)
- temporal emotion modeling (LSTM)
- video-level and real-time webcam prediction
- optional audio emotion recognition
- optional text emotion recognition with HuggingFace GoEmotions


- **Real-time Detection**: Live facial emotion analysis using your webcam.
- **Temporal Intelligence**: Uses LSTM (Long Short-Term Memory) networks to analyze sequences of frames for higher accuracy.
- **Personal Dashboard**: Track your emotional trends over time with beautiful charts.
- **Secure Authentication**: Private accounts to store and review your emotional history.
- **Modern UI/UX**: A sleek, high-performance interface built with React and Vite.

---


## 🏗️ Architecture Overview

### Inference stack
- Python + NumPy + SciPy + Pandas
- OpenCV for image/video processing
- batch-face (RetinaFace) for face detection
- TensorFlow models (`.h5`) and optional TorchScript model artifacts (`.pth`)
- PyTorch for the audio and text helper modules
- HuggingFace Transformers for text emotion inference


The project is divided into three distinct layers that work together in real-time:

1.  **Frontend (React/Vite)**: Captures webcam frames, sends them to the ML server, and displays live feedback and historical analytics.
2.  **Backend API (Node.js/Express)**: Manages user accounts, authentication (JWT), and stores emotional reports in MongoDB.
3.  **ML Socket Server (Python/Flask-SocketIO)**: The brain of the project. It receives frames, runs the deep learning models, and emits emotion predictions.

---

## 🧠 The AI Model Stack

EmoScan doesn't just look at a single image; it understands the *flow* of expressions.

### 1. Face Detection (RetinaFace)
- **What it does**: Locates your face in the webcam frame.
- **Why**: Ensures that only the relevant facial area is processed, ignoring the background. It is highly robust to different head poses and lighting.

### 2. Feature Extraction (EE Model - EmoAffectnet)
- **Architecture**: Based on **ResNet50** (specifically the VGGFace variant).
- **Process**: The detected face is cropped and resized to 224x224 pixels. This model then extracts a **512-dimensional feature vector** that captures the unique geometry and "signature" of the facial expression.
- **Output**: Instead of a simple classification, it outputs high-level features that are passed to the next stage.

### 3. Temporal Classification (LSTM Layer)
- **Architecture**: A multi-layer **LSTM** (Long Short-Term Memory) network.
- **The Magic**: This model takes a sequence of the **last 10 feature vectors** (approx. 2 seconds of video).
- **Benefit**: By looking at a sequence, the model can distinguish between a brief micro-expression and a sustained emotion. It helps filter out noise and provides a much smoother, more "human" detection experience.
- **Labels**: Detects 7 emotions: `Neutral`, `Happiness`, `Sadness`, `Surprise`, `Fear`, `Disgust`, and `Anger`.

---

## 🛠️ Detailed Setup Guide

### Prerequisites
- **Python 3.8+**
- **Node.js 16+**
- **MongoDB** (Local or Atlas)
- **Webcam**


### 1. ML Socket Server (Python)
This server handles the heavy lifting of AI inference.
```bash
# Navigate to root
pip install -r requirements.txt
# Ensure weights are in models/ directory
python app.py

- `run.py`: batch video inference and CSV report generation
- `visualization.py`: create visualization videos from generated reports
- `webcam_realtime.py`: real-time webcam inference pipeline
- `app/realtime_app.py`: compatibility entrypoint for the existing webcam pipeline
- `app/multimodal_app.py`: webcam + microphone + text emotion fusion app
- `src/audio/`: modular audio preprocessing, model, and inference helpers
- `src/text/`: modular text preprocessing, model, and runtime helpers
- `functions/get_models.py`: model definitions and weight loading
- `functions/get_face_areas.py`: face detection and preprocessing for videos
- `functions/sequences.py`: temporal sequence construction
- `models/`: downloaded pretrained weights
- `report/`: output CSV predictions

## 5) Setup and Run on Your System (Windows)

These are the exact steps to run this project in a clean Python-only workflow.

### Step 1: Create and activate environment

```powershell
py -3.10 -m venv .venv_exec
.\.venv_exec\Scripts\activate
python -m pip install --upgrade pip setuptools wheel

```
*The server will start on `http://localhost:5000`.*


### 2. Backend API (Node.js)
Handles users and data persistence.
```bash
cd server
npm install
# Create a .env file with:
# PORT=8000
# MONGO_URI=your_mongodb_uri
# JWT_SECRET=your_secret_key
node server.js

### Step 2: Install dependencies

```powershell
python -m pip install -r requirements.txt
python -m pip install transformers

```
*The API will start on `http://localhost:8000`.*

### 3. Frontend Client (React)
The interactive user interface.
```bash
cd client
npm install
npm run dev
```
*The application will be available at `http://localhost:5173` (or 5174).*

---


## 📝 How to Use
1.  **Sign Up**: Create an account to start tracking your sessions.
2.  **Start a Scan**: Go to the "Scan" page. Grant camera permissions.
3.  **Calibrate**: Ensure your face is well-lit and centered in the frame.
4.  **Record**: Click "Start 15s Scan". The model will analyze your expressions in real-time.
5.  **Review**: Once finished, your report is saved automatically. Head to the **Dashboard** to see your emotional trends across all sessions.

Use this command for the original video-only webcam pipeline:


---


## ⚖️ License
This project is licensed under the MIT License - see the LICENSE file for details.

Press `q` to stop the webcam window.

You can also use the compatibility wrapper:

```powershell
.\.venv_exec\Scripts\python.exe app\realtime_app.py
```

### Step 5: Run multimodal webcam + microphone inference (optional)

This keeps the existing video pipeline intact and adds audio as a separate module. For microphone support, install `sounddevice` first if it is not already available:

```powershell
python -m pip install sounddevice
```

Then run:

```powershell
.\.venv_exec\Scripts\python.exe app\multimodal_app.py --enable_audio --camera 0 --conf 0.7 --step 5 --gpu_id -1
```

Press `q` to stop the window. If microphone input is unavailable, the app falls back to video-only mode instead of crashing.

### Step 6: Run full multimodal emotion recognition with text input (optional)

This enables the HuggingFace RoBERTa GoEmotions text model and fuses video + audio + text with default weights `0.5 / 0.3 / 0.2`.

```powershell
.\.venv_exec\Scripts\python.exe app\multimodal_app.py --enable_audio --enable_text --camera 0 --conf 0.7 --step 5 --gpu_id -1
```

During runtime, type a text line into the terminal and press Enter. The latest text prediction is included in the fused emotion output.

To pass a one-shot text sample from the command line, use:

```powershell
.\.venv_exec\Scripts\python.exe app\multimodal_app.py --enable_audio --enable_text --text_input "I am feeling calm and optimistic" --camera 0 --conf 0.7 --step 5 --gpu_id -1
```

### Step 7: Use GPU acceleration when available

If your NVIDIA GPU and PyTorch build are configured correctly, use `--gpu_id 0` to enable GPU face detection and inference paths where supported:

```powershell
.\.venv_exec\Scripts\python.exe app\multimodal_app.py --enable_audio --enable_text --camera 0 --conf 0.7 --step 5 --gpu_id 0
```

If you want to confirm GPU access from Python, run:

```powershell
.\.venv_exec\Scripts\python.exe -c "import torch; print('cuda_available=', torch.cuda.is_available()); print('device=', torch.cuda.get_device_name(0) if torch.cuda.is_available() else 'CPU')"
```

### Step 8: Run batch video inference (optional)

```powershell
.\.venv_exec\Scripts\python.exe run.py --path_video video/ --path_save report/
```

This creates CSV reports under `report/`.

### Step 9: Create visualization videos from reports (optional)

```powershell
.\.venv_exec\Scripts\python.exe visualization.py
```

## 6) Notes for Examiners

This repository demonstrates:
- cross-corpus robust emotion recognition design
- hybrid CNN + LSTM pipeline for dynamic facial affect
- practical deployment flow from pretrained research weights to real-time webcam inference
- modular audio and text extensions that do not break the original webcam pipeline

The implementation supports both:
- research inspection via notebooks
- executable production-like scripts for webcam and video processing

## 7) Troubleshooting

### `ModuleNotFoundError: No module named 'batch_face'`
You are likely using the wrong Python interpreter. Use:

```powershell
.\.venv_exec\Scripts\python.exe webcam_realtime.py --camera 0 --conf 0.7 --step 5 --gpu_id -1
```

### `Could not open webcam`
- Check webcam permissions in Windows settings.
- Try a different camera index (`--camera 1`, `--camera 2`).

### CUDA/GPU not available
Use CPU-safe mode:
- `--gpu_id -1`

If text inference fails to load, the app will continue in video + audio mode.

## 8) Citation

If you use this work, cite:

Ryumina, E., Dresvyanskiy, D., Karpov, A. (2022).
In Search of a Robust Facial Expressions Recognition Model: A Large-Scale Visual Cross-Corpus Study.
Neurocomputing.
DOI: 10.1016/j.neucom.2022.10.013

