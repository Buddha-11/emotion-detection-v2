import axios from "axios";

export const predictEmotion = async (req, res) => {
  try {
    const formData = new FormData();
    const blob = new Blob([req.file.buffer], { type: "image/jpeg" });
    formData.append("frame", blob, "frame.jpg");

    const response = await axios.post(
      "http://localhost:5000/predict",
      formData
    );

    res.json(response.data);
  } catch (err) {
    console.log(err);
    res.status(500).json({ error: "ML error" });
  }
};
import Emotion from "../model/Emotion.js";

export const saveEmotion = async (req, res) => {
  const { emotion } = req.body;

  const entry = await Emotion.create({
    user: req.user.id,
    emotion,
    timestamp: new Date(),
  });

  res.json(entry);
};

import EmotionReport from "../model/EmotionReport.js";

export const saveReport = async (req, res) => {
  try {
    const { distribution } = req.body;

    // find dominant emotion
    const dominantEmotion = Object.keys(distribution).reduce((a, b) =>
      distribution[a] > distribution[b] ? a : b
    );

    const report = await EmotionReport.create({
      user: req.user.id,
      distribution,
      dominantEmotion,
    });

    res.json(report);
  } catch (err) {
    res.status(500).json({ error: "Failed to save report" });
  }
};

export const getReports = async (req, res) => {
  const reports = await EmotionReport.find({ user: req.user.id })
    .sort({ createdAt: -1 });

  res.json(reports);
};

export const getTrends = async (req, res) => {
  const reports = await EmotionReport.find({ user: req.user.id });

  const trend = {
    Neutral: 0,
    Happiness: 0,
    Sadness: 0,
    Surprise: 0,
    Fear: 0,
    Disgust: 0,
    Anger: 0,
  };

  reports.forEach(r => {
    for (let key in trend) {
      trend[key] += r.distribution[key] || 0;
    }
  });

  // normalize
  const total = Object.values(trend).reduce((a,b)=>a+b,0);

  for (let key in trend) {
    trend[key] = total ? trend[key] / total : 0;
  }

  res.json(trend);
};