# EmoScan: Real-time Emotion Detection & Analytics 🧠✨

EmoScan is a modern, full-stack web application that uses deep learning to detect and track human emotions in real-time via a webcam. It features a stunning, calming dark-themed UI, comprehensive analytics, and a temporal model that understands how expressions change over time.

---

## 🚀 Key Features

- **Real-time Detection**: Live facial emotion analysis using your webcam.
- **Temporal Intelligence**: Uses LSTM (Long Short-Term Memory) networks to analyze sequences of frames for higher accuracy.
- **Personal Dashboard**: Track your emotional trends over time with beautiful charts.
- **Secure Authentication**: Private accounts to store and review your emotional history.
- **Modern UI/UX**: A sleek, high-performance interface built with React and Vite.

---

## 🏗️ Architecture Overview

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

---

## ⚖️ License
This project is licensed under the MIT License - see the LICENSE file for details.
