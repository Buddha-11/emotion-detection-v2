import { useEffect, useRef, useState } from "react";
import Webcam from "react-webcam";
import { io } from "socket.io-client";
import axios from "axios";

const socket = io("http://localhost:5000");

const EMOTIONS = [
  "Neutral","Happiness","Sadness","Surprise",
  "Fear","Disgust","Anger"
];

export default function WebcamFeed() {
  const webcamRef = useRef(null);

  const [emotion, setEmotion] = useState("...");
  const [timer, setTimer] = useState(15);
  const [isRecording, setIsRecording] = useState(false);

  const emotionBuffer = useRef([]);

  // =========================
  // SOCKET LISTENER
  // =========================
  useEffect(() => {
    socket.on("emotion", (data) => {
      if (!data || !data.emotion) return;

      if (["loading", "processing"].includes(data.emotion)) return;

      setEmotion(data.emotion);

      if (isRecording) {
        emotionBuffer.current.push(data.emotion);
      }
    });

    return () => socket.off("emotion");
  }, [isRecording]);

  // =========================
  // SEND FRAME
  // =========================
  const sendFrame = () => {
    if (!webcamRef.current) return;

    const imageSrc = webcamRef.current.getScreenshot();
    if (!imageSrc) return;

    socket.emit("frame", imageSrc);
  };

  useEffect(() => {
    const interval = setInterval(sendFrame, 200); // ~5 FPS
    return () => clearInterval(interval);
  }, []);

  // =========================
  // START SCAN
  // =========================
  const startScan = () => {
    setIsRecording(true);
    setTimer(15);
    emotionBuffer.current = [];

    const countdown = setInterval(() => {
      setTimer((t) => t - 1);
    }, 1000);

    setTimeout(() => {
      clearInterval(countdown);
      setIsRecording(false);
      processResults();
    }, 15000);
  };

  // =========================
  // PROCESS RESULTS
  // =========================
  const processResults = async () => {
    const counts = {};
    emotionBuffer.current.forEach((e) => {
      counts[e] = (counts[e] || 0) + 1;
    });

    const total = emotionBuffer.current.length || 1;

    const distribution = {};
    EMOTIONS.forEach((e) => {
      distribution[e] = (counts[e] || 0) / total;
    });

    try {
      await axios.post(
        "http://localhost:8000/api/emotion/report",
        { distribution },
        {
          headers: {
            Authorization: localStorage.getItem("token"),
          },
        }
      );
      console.log("Report saved");
    } catch (err) {
      console.error("Save failed", err);
    }
  };

  // =========================
  // UI
  // =========================
  return (
    <div style={{ textAlign: "center" }}>
      <h1>Emotion Scanner</h1>

      <Webcam
        ref={webcamRef}
        screenshotFormat="image/jpeg"
        width={400}
      />

      <h2>
        {isRecording ? `⏱ ${timer}s` : `Emotion: ${emotion}`}
      </h2>

      <button onClick={startScan} disabled={isRecording}>
        Start 15s Scan
      </button>
    </div>
  );
}