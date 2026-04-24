import mongoose from "mongoose";

const emotionReportSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },

  distribution: {
    Neutral: Number,
    Happiness: Number,
    Sadness: Number,
    Surprise: Number,
    Fear: Number,
    Disgust: Number,
    Anger: Number,
  },

  dominantEmotion: String,

  createdAt: {
    type: Date,
    default: Date.now,
  }
});

export default mongoose.model("EmotionReport", emotionReportSchema);