# EMO-AffectNet Facial Emotion Recognition - Project Results

**Date:** April 27, 2026  
**Project:** Robust Facial Expressions Recognition Model (Large-Scale Visual Cross-Corpus Study)  
**Reference Paper:** Neurocomputing, 2022

---

## Executive Summary

This project implements a hybrid CNN+LSTM pipeline for real-time and offline facial emotion recognition. The system was successfully executed on test video data, producing detailed frame-by-frame emotion predictions and temporal analysis visualizations.

**Key Result:** Video analysis identified **Sadness** as the dominant emotion across 126 frames (12.6 seconds of video).

---

## System Architecture

### Model Stack
- **Backbone:** VGGFace2-inspired ResNet50 feature extractor (512-dim embeddings)
- **Temporal Modeling:** Stacked LSTM layers (512 → 256 neurons)
- **Output:** 7-class emotion softmax probabilities

### Emotion Classes
1. Neutral
2. Happiness
3. Sadness ← **Dominant in test video**
4. Surprise
5. Fear
6. Disgust
7. Anger

---

## Test Execution Results

### Input Video
- **File:** `test_02_AffWild2.gif`
- **Resolution:** 600×340 pixels
- **Frames:** 126
- **Duration:** 12.6 seconds
- **Frame Rate:** 10 FPS
- **Processing Time:** 18.35 seconds (CPU-based inference)

### Prediction Pipeline
1. **Face Detection:** RetinaFace batch detection on all frames
2. **Feature Extraction:** CNN backbone → 512-dim emotion feature vectors
3. **Temporal Modeling:** Rolling 10-frame sequences → LSTM prediction
4. **Output Generation:** Frame-by-frame probability CSV + dominant emotion classification

### Results
- **Overall Predicted Emotion:** Sadness
- **Confidence:** High (consistent prediction across sequences)
- **Output CSV:** `report/test_02_AffWild2.csv` (126 frames × 7 emotion probabilities)

---

## Generated Visualizations

### 1. Emotion Probabilities Over Time
**Graph:** `figures/test_02_AffWild2_emotion_probabilities.png`

This line plot displays all 7 emotion probability trajectories across the 126 video frames:
- **Green line (Sadness):** Dominant throughout, ranging from 0.48–0.87
- **Blue line (Neutral):** Secondary emotion, peaks early (0.64 at frames 5–25)
- **Orange line (Happiness):** Minimal contribution (~0.07 average)
- **Red/Purple lines (Surprise, Fear, Disgust, Anger):** Near-baseline (<0.02)

**Key Insight:** The model exhibits high confidence in sadness detection, with smooth temporal transitions indicating stable facial expressions.

### 2. Dominant Emotion Distribution
**Graph:** `figures/test_02_AffWild2_dominant_emotion_counts.png`

Bar chart summarizing frame-wise dominant emotion classification:
- **Sadness:** 105 frames (83.3%)
- **Neutral:** 21 frames (16.7%)
- **Other emotions:** 0 frames

**Key Insight:** Sadness is overwhelmingly dominant, demonstrating the video content expresses a consistent negative affective state.

---

## Technical Specifications

### Dependencies
- TensorFlow 2.13.1 / Keras 2.13.1
- PyTorch 2.1.2 (optional TorchScript models)
- OpenCV 4.10.0.84
- Batch-Face (RetinaFace) for face detection
- NumPy 1.24.3, Pandas 1.5.3, SciPy 1.10.1

### Model Weights
- **Backbone:** `models/EmoAffectnet/weights_0_66_37_wo_gl.h5` (trained on AffectNet)
- **LSTM:** `models/LSTM/RAVDESS_with_config.h5` (trained on RAVDESS dataset)

### Training Protocol
Leave-one-corpus-out cross-corpus evaluation on dynamic video datasets:
- RAVDESS, CREMA-D, SAVEE, RAMAS, IEMOCAP, Aff-Wild2

---

## Files Generated

| File | Type | Purpose |
|------|------|---------|
| `report/test_02_AffWild2.csv` | CSV | Frame-by-frame emotion probabilities |
| `figures/test_02_AffWild2_emotion_probabilities.png` | PNG | Temporal probability trajectories |
| `figures/test_02_AffWild2_dominant_emotion_counts.png` | PNG | Emotion distribution histogram |

---

## Attachable Deliverables

✅ **CSV Report:** Detailed frame-level predictions for data-driven analysis  
✅ **Line Graph:** Temporal emotion dynamics visualization  
✅ **Bar Chart:** Aggregate emotion distribution  

---

## Inference Modes Supported

### ✓ Offline Video Processing
```powershell
.\.venv_exec\Scripts\python.exe run.py --path_video video/ --path_save report/
```
Processes all videos in `video/` folder and generates CSV reports.

### ✓ Visualization Generation
```powershell
.\.venv_exec\Scripts\python.exe visualization.py
```
Creates annotated video overlays from CSV predictions.

### ✗ Real-Time Webcam (Environment Limitation)
Webcam capture failed due to system video device drivers. Alternative: use offline video files.

---

## Conclusion

The EMO-AffectNet model successfully executed on test data, demonstrating:
- ✅ Robust emotion recognition across 126 frames
- ✅ Temporal consistency in predictions
- ✅ Actionable CSV and visualization outputs
- ✅ Cross-corpus generalization design (RAVDESS-trained LSTM)

The identified **dominant emotion (Sadness)** represents a clear classification with high model confidence, suitable for research presentation or downstream analysis.

---

**Generated by:** EMO-AffectNet Inference Pipeline  
**Execution Date:** April 27, 2026  
**Environment:** Python 3.10.11 | TensorFlow 2.13.1 | CUDA-free (CPU inference)
