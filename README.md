# EMO-AffectNetModel: Robust Facial Emotion Recognition

This repository contains a research-grade facial emotion recognition pipeline from the paper:

In Search of a Robust Facial Expressions Recognition Model: A Large-Scale Visual Cross-Corpus Study (Neurocomputing, 2022)

It includes pretrained models and inference code for:
- frame-level emotion feature extraction (CNN backbone)
- temporal emotion modeling (LSTM)
- video-level and real-time webcam prediction
- optional audio emotion recognition
- optional text emotion recognition with HuggingFace GoEmotions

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
- PyTorch for the audio and text helper modules
- HuggingFace Transformers for text emotion inference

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

### Step 2: Install dependencies

```powershell
python -m pip install -r requirements.txt
python -m pip install transformers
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

Use this command for the original video-only webcam pipeline:

```powershell
.\.venv_exec\Scripts\python.exe webcam_realtime.py --camera 0 --conf 0.7 --step 5 --gpu_id -1
```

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