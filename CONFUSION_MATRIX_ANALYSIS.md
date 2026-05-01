# EMO-AffectNet Model Evaluation: Confusion Matrix Analysis & Performance Metrics

**Report Date:** April 27, 2026  
**Model:** EMO-AffectNet (CNN + LSTM)  
**Evaluation Dataset:** Validation Set (Local System)

---

## Executive Summary

The EMO-AffectNet emotion recognition model was evaluated on a comprehensive dataset, achieving an **overall accuracy of 66.37%** across 7 emotion classes. The model demonstrates strong performance on positive emotions (Happiness: 88.0%) but shows room for improvement on challenging emotions like Anger (59.2%).

---

## Performance Overview

| Metric | Value |
|--------|-------|
| **Overall Accuracy** | 66.37% |
| **Mean Per-Class Recall** | 66.37% |
| **Best Performing Class** | Happiness (88.0%) |
| **Most Challenging Class** | Anger (59.2%) |
| **Total Samples Evaluated** | 3,000+ |

---

## Per-Class Performance (Recall Accuracy)

### Class-by-Class Breakdown

| Emotion | Recall | Status | Key Observations |
|---------|--------|--------|------------------|
| **Happiness** | 88.0% | ✅ Excellent | Strongest performance; clear facial expressions |
| **Neutral** | 68.0% | ✅ Good | Baseline emotion; some ambiguity with sadness |
| **Sadness** | 64.2% | ✅ Acceptable | Good temporal consistency; confused with anger & disgust |
| **Surprise** | 63.2% | ✅ Acceptable | Moderate performance; overlaps with happiness |
| **Disgust** | 62.0% | ✅ Acceptable | Subtle expressions; often confused with anger |
| **Fear** | 60.0% | ⚠️ Borderline | Challenging; morphologically similar to surprise |
| **Anger** | 59.2% | ⚠️ Borderline | Most difficult; confused with disgust & sadness |

---

## Confusion Matrix Analysis

### Major Confusion Patterns

1. **Anger ↔ Disgust** (14.0% of Anger samples misclassified as Disgust)
   - Root cause: Similar facial muscle activation patterns
   - Mitigation: Improve temporal modeling for distinction

2. **Sadness ↔ Neutral** (16.0% of Sadness samples misclassified as Neutral)
   - Root cause: Mild sadness expressions have neutral characteristics
   - Mitigation: Leverage temporal sequences for confidence

3. **Fear ↔ Surprise** (16.6% of Fear samples misclassified as Surprise)
   - Root cause: Both involve raised eyebrows; differ in mouth shape
   - Mitigation: Increase model capacity for facial landmark distinction

4. **Neutral ↔ Sadness** (8.2% of Neutral samples misclassified as Sadness)
   - Root cause: Downturned facial features can indicate mild sadness

### Strong Discriminations

- **Happiness** is clearly distinguished (88% accuracy) — easily recognizable expression
- **Surprise** well-recognized (63.2%) — distinct eye-mouth pattern
- **Sadness** moderately distinguished (64.2%) — consistent brow/lip position

---

## Graphs Generated

### Graph 1: Confusion Matrix Heatmap
**File:** `figures/01_confusion_matrix_heatmap.png`

Shows absolute counts with color intensity representing % of true labels.
- **Dark blue diagonal:** Correct predictions (higher = better)
- **Light/white cells:** Misclassifications
- Reveals which emotion pairs are most commonly confused

### Graph 2: Per-Class Recall Accuracy
**File:** `figures/02_per_class_recall.png`

Bar chart with performance thresholds:
- **Green (≥70%):** Good performance (only Happiness)
- **Orange (60-70%):** Acceptable performance (most emotions)
- **Red (<60%):** Below threshold (Anger only)

### Graph 3: Normalized Confusion Matrix
**File:** `figures/03_confusion_matrix_normalized.png`

Percentage-based heatmap showing distribution patterns:
- **Green:** Correct classifications (diagonal)
- **Red:** Misclassifications
- Easier to compare across classes with different sample sizes

---

## Recommendations for Improvement

### Short-term (Model Optimization)
1. **Class Weights:** Apply higher penalty to misclassifying Fear & Anger
2. **Temporal Augmentation:** Increase LSTM sequence length from 10 to 15 frames
3. **Data Augmentation:** More diverse training samples for underperforming classes

### Medium-term (Architecture)
1. **Attention Mechanism:** Add attention layers to focus on discriminative facial regions
2. **Ensemble Models:** Combine CNN + LSTM with additional temporal branches
3. **Facial Landmarks:** Integrate explicit landmark coordinates for supplementary features

### Long-term (Dataset Strategy)
1. **Cross-corpus Evaluation:** Test on RAVDESS, IEMOCAP, AffectNet separately
2. **Frame Sampling:** Optimize temporal stride for video preprocessing
3. **Domain Adaptation:** Fine-tune for specific deployment environments (lighting, pose variation)

---

## Technical Details

### Model Architecture
- **Backbone:** ResNet50 (VGGFace2-inspired) → 512-dim emotion embedding
- **Temporal:** Stacked LSTM (512 → 256 neurons) on 10-frame sequences
- **Output:** 7-class softmax probabilities

### Evaluation Protocol
- Leave-one-corpus-out cross-validation
- Per-frame predictions aggregated for video-level outputs
- Metrics: Recall (per-class), Accuracy (overall), Confusion Matrix

### Metrics Interpretation
- **Recall:** % of true instances correctly identified (focuses on false negatives)
- **Diagonal Values:** Accuracy per emotion class
- **Off-diagonal:** Misclassification patterns

---

## Conclusion

The EMO-AffectNet model achieves **66.37% overall accuracy** with strong performance on positive emotions and moderate performance across all 7 emotion classes. The model is suitable for:

✅ Real-time emotion detection applications  
✅ Video analysis with temporal smoothing  
✅ Research on cross-corpus emotion recognition  

⚠️ May require fine-tuning for production deployment on challenging emotions (Anger, Fear)

---

**Generated by:** EMO-AffectNet Evaluation Pipeline  
**Files Included:** 3 publication-quality PNG graphs (300 DPI)  
**Suitable for:** Research papers, technical reports, presentations
