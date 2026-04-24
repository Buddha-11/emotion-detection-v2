import mongoose from "mongoose";

const schema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  emotion: String,
  timestamp: Date,
});

export default mongoose.model("Emotion", schema);