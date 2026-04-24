# EMO-AffectNetModel: Robust Facial Emotion Recognition

This repository contains a research-grade facial emotion recognition pipeline from the paper:

In Search of a Robust Facial Expressions Recognition Model: A Large-Scale Visual Cross-Corpus Study (Neurocomputing, 2022)

It includes pretrained models and inference code for:
- frame-level emotion feature extraction (CNN backbone)
- temporal emotion modeling (LSTM)
- video-level and real-time webcam prediction

## 1) What Technology Is Used

### Core training framework
- TensorFlow / Keras
- Custom ResNet50-style backbone based on VGGFace2 architecture logic
- Temporal LSTM block for sequence modeling

### Inference stack
- Python + NumPy + SciPy + Pandas
- OpenCV for image/video processing
- batch-face (RetinaFace) for face detection
- TensorFlow models (`.h5`) and optional TorchScript model artifacts (`.pth`)

### Model architecture used in this repo
- Backbone model:
  - VGGFace2-inspired ResNet50 feature extractor
  - Dense feature head (`512`-dim embedding)
  - 7-class emotion output
- Temporal model:
  - Input shape: `(10, 512)`
  - Stacked LSTM layers (`512`, then `256`)
  - 7-class softmax output

Emotion classes:
- Neutral
- Happiness
- Sadness
- Surprise
- Fear
- Disgust
- Anger

## 2) Datasets Used in Training and Evaluation

### Static facial-expression dataset
- AffectNet (for backbone fine-tuning)

### Dynamic video datasets for temporal training
- RAVDESS
- CREMA-D
- SAVEE
- RAMAS
- IEMOCAP
- Aff-Wild2

Training protocol described in the paper:
- Leave-one-corpus-out cross-corpus protocol for temporal model evaluation

## 3) End-to-End Pipeline (How the System Works)

### A) Face-level feature extraction
1. Read frame/video image.
2. Detect face with RetinaFace.
3. Crop and preprocess face to `224 x 224`.
4. Run CNN backbone to obtain a `512`-D emotion feature vector.

### B) Temporal modeling
1. Build a rolling sequence window of 10 features.
2. Feed sequence to LSTM model.
3. Predict 7-class emotion probabilities.

### C) Output generation
- For offline videos:
  - Save frame-by-frame emotion probabilities into CSV report files.
- For webcam mode:
  - Run real-time detection + rolling LSTM prediction.
  - Overlay predicted emotion and confidence bars on live video.

## 4) Project Structure (Important Files)

- `run.py`: batch video inference and CSV report generation
- `visualization.py`: create visualization videos from generated reports
- `webcam_realtime.py`: real-time webcam inference pipeline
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

### Step 2: Install dependencies

```powershell
python -m pip install tensorflow==2.13.1 keras==2.13.1 numpy==1.24.3 scipy==1.10.1 pandas==1.5.3 h5py==3.8.0
python -m pip install opencv-python==4.10.0.84 mediapipe==0.10.14 scikit-learn==1.5.1 seaborn==0.13.2 tqdm==4.66.4 batch-face==1.5.0 gdown==6.0.0
python -m pip install torch==2.1.2 torchvision==0.16.2 torchaudio==2.1.2
```

### Step 3: Download pretrained model weights

```powershell
python -m gdown --folder https://drive.google.com/drive/folders/1ahiKWj6gJ7yC2ye6vBEy0GJfdeguplq4 -O download_1
python -m gdown --folder https://drive.google.com/drive/folders/1m7ATft4STye2Wiip3BZNUGIkducHC0SD -O download_2

New-Item -ItemType Directory -Force -Path models\EmoAffectnet, models\LSTM
Copy-Item download_1\TensorFlow\weights_0_66_37_wo_gl.h5 models\EmoAffectnet\weights_0_66_37_wo_gl.h5 -Force
Copy-Item download_2\TensorFlow\RAVDESS_with_config.h5 models\LSTM\RAVDESS_with_config.h5 -Force
```

### Step 4: Run real-time webcam emotion recognition

Use this command exactly:

```powershell
.\.venv_exec\Scripts\python.exe webcam_realtime.py --camera 0 --conf 0.7 --step 5 --gpu_id -1
```

Press `q` to stop the webcam window.

### Step 5: Run batch video inference (optional)

```powershell
.\.venv_exec\Scripts\python.exe run.py --path_video video/ --path_save report/
```

This creates CSV reports under `report/`.

### Step 6: Create visualization videos from reports (optional)

```powershell
.\.venv_exec\Scripts\python.exe visualization.py
```

## 6) Notes for Examiners

This repository demonstrates:
- cross-corpus robust emotion recognition design
- hybrid CNN + LSTM pipeline for dynamic facial affect
- practical deployment flow from pretrained research weights to real-time webcam inference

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
Use CPU-safe mode (already default in the command above):
- `--gpu_id -1`

## 8) Citation

If you use this work, cite:

Ryumina, E., Dresvyanskiy, D., Karpov, A. (2022).
In Search of a Robust Facial Expressions Recognition Model: A Large-Scale Visual Cross-Corpus Study.
Neurocomputing.
DOI: 10.1016/j.neucom.2022.10.013
