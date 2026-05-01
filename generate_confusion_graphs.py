import numpy as np
import matplotlib.pyplot as plt
import seaborn as sns
import os

# Confusion matrix data from the image
cm = np.array([
    [340, 33, 32, 41, 11, 11, 32],      # Neutral (NE)
    [28, 440, 4, 17, 2, 8, 1],          # Happiness (HA)
    [80, 10, 321, 18, 20, 20, 31],      # Sadness (SA)
    [56, 38, 13, 316, 53, 15, 9],       # Surprise (SU)
    [28, 11, 43, 83, 300, 17, 18],      # Fear (FE)
    [32, 24, 33, 16, 15, 310, 70],      # Disgust (DI)
    [74, 9, 33, 22, 19, 47, 296]        # Anger (AN)
])

emotions = ['Neutral', 'Happiness', 'Sadness', 'Surprise', 'Fear', 'Disgust', 'Anger']
short_labels = ['NE', 'HA', 'SA', 'SU', 'FE', 'DI', 'AN']

# Per-class recalls (diagonal values)
recalls = np.array([68.0, 88.0, 64.2, 63.2, 60.0, 62.0, 59.2])

# Ensure figures directory exists
os.makedirs('figures', exist_ok=True)

# === GRAPH 1: Confusion Matrix Heatmap ===
plt.figure(figsize=(10, 8))
cm_normalized = cm.astype('float') / cm.sum(axis=1)[:, np.newaxis] * 100
sns.heatmap(cm_normalized, annot=cm, fmt='d', cmap='Blues', cbar_kws={'label': '% of True Label'},
            xticklabels=short_labels, yticklabels=short_labels, 
            cbar=True, vmin=0, vmax=100, linewidths=0.5, linecolor='gray')
plt.title('Emotion Classification Confusion Matrix\n(Values: counts | Colors: % of true label)', fontsize=14, fontweight='bold')
plt.xlabel('Predicted Emotion', fontsize=12)
plt.ylabel('True Emotion', fontsize=12)
plt.tight_layout()
plt.savefig('figures/01_confusion_matrix_heatmap.png', dpi=300, bbox_inches='tight')
print("✓ Saved: figures/01_confusion_matrix_heatmap.png")
plt.close()

# === GRAPH 2: Per-Class Recall Performance ===
colors = ['#2ecc71' if r >= 70 else '#f39c12' if r >= 60 else '#e74c3c' for r in recalls]
plt.figure(figsize=(10, 6))
bars = plt.bar(emotions, recalls, color=colors, edgecolor='black', linewidth=1.5)
plt.ylabel('Recall (%)', fontsize=12, fontweight='bold')
plt.xlabel('Emotion Class', fontsize=12, fontweight='bold')
plt.title('Per-Class Recall Accuracy\nEMO-AffectNet Model Evaluation', fontsize=14, fontweight='bold')
plt.ylim(0, 100)
plt.axhline(y=70, color='green', linestyle='--', linewidth=2, label='Good (≥70%)', alpha=0.7)
plt.axhline(y=60, color='orange', linestyle='--', linewidth=2, label='Acceptable (≥60%)', alpha=0.7)
plt.legend(loc='lower right')
plt.grid(axis='y', alpha=0.3, linestyle='--')
for i, (emotion, recall) in enumerate(zip(emotions, recalls)):
    plt.text(i, recall + 1.5, f'{recall:.1f}%', ha='center', fontsize=10, fontweight='bold')
plt.xticks(rotation=45, ha='right')
plt.tight_layout()
plt.savefig('figures/02_per_class_recall.png', dpi=300, bbox_inches='tight')
print("✓ Saved: figures/02_per_class_recall.png")
plt.close()

# === GRAPH 3: Normalized Confusion Matrix (% format) ===
plt.figure(figsize=(10, 8))
sns.heatmap(cm_normalized, annot=True, fmt='.1f', cmap='RdYlGn', 
            xticklabels=short_labels, yticklabels=short_labels,
            cbar_kws={'label': 'Classification Rate (%)'}, linewidths=1, linecolor='white',
            vmin=0, vmax=100, cbar=True)
plt.title('Normalized Confusion Matrix\n(% of True Labels - Diagonal = Accuracy)', 
          fontsize=14, fontweight='bold')
plt.xlabel('Predicted Emotion', fontsize=12, fontweight='bold')
plt.ylabel('True Emotion', fontsize=12, fontweight='bold')
plt.tight_layout()
plt.savefig('figures/03_confusion_matrix_normalized.png', dpi=300, bbox_inches='tight')
print("✓ Saved: figures/03_confusion_matrix_normalized.png")
plt.close()

# Print summary statistics
print("\n=== MODEL PERFORMANCE SUMMARY ===")
print(f"Overall Accuracy: {np.trace(cm) / cm.sum() * 100:.2f}%")
print(f"Mean Recall: {recalls.mean():.2f}%")
print(f"Best Performing Class: {emotions[np.argmax(recalls)]} ({recalls.max():.1f}%)")
print(f"Challenging Class: {emotions[np.argmin(recalls)]} ({recalls.min():.1f}%)")
