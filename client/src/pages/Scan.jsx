import { useEffect, useRef, useState } from "react";
import Webcam from "react-webcam";
import { io } from "socket.io-client";
import axios from "axios";
import { useNavigate } from "react-router-dom";

const socket = io("http://localhost:5000");

const EMOTIONS = ["Neutral", "Happiness", "Sadness", "Surprise", "Fear", "Disgust", "Anger"];

const EMOTION_META = {
  Neutral: { color: "#8b949e", icon: "😐", desc: "Calm and composed" },
  Happiness: { color: "#3fb950", icon: "😄", desc: "Feeling joyful" },
  Sadness: { color: "#58a6ff", icon: "😢", desc: "Feeling low" },
  Surprise: { color: "#e3b341", icon: "😲", desc: "Caught off guard" },
  Fear: { color: "#a78bfa", icon: "😨", desc: "Feeling anxious" },
  Disgust: { color: "#f0883e", icon: "😒", desc: "Feeling averse" },
  Anger: { color: "#f85149", icon: "😠", desc: "Feeling frustrated" },
};

const SCAN_DURATION = 15;

export default function Scan() {
  const webcamRef = useRef(null);
  const navigate = useNavigate();
  const emotionBuffer = useRef([]);

  const [emotion, setEmotion] = useState(null);
  const [timer, setTimer] = useState(SCAN_DURATION);
  const [isRecording, setIsRecording] = useState(false);
  const [saveStatus, setSaveStatus] = useState(null); // null | "saving" | "done" | "error"

  // ── Socket listener ──────────────────────────────────
  useEffect(() => {
    socket.on("emotion", (data) => {
      if (!data?.emotion) return;
      if (["loading", "processing", "no_face", "invalid_frame"].includes(data.emotion)) return;
      setEmotion(data.emotion);
      if (isRecording) emotionBuffer.current.push(data.emotion);
    });
    return () => socket.off("emotion");
  }, [isRecording]);

  // ── Frame sender ─────────────────────────────────────
  useEffect(() => {
    const id = setInterval(() => {
      if (!webcamRef.current) return;
      const img = webcamRef.current.getScreenshot();
      if (img) socket.emit("frame", img);
    }, 200);
    return () => clearInterval(id);
  }, []);

  // ── Start scan ───────────────────────────────────────
  const startScan = () => {
    setIsRecording(true);
    setTimer(SCAN_DURATION);
    setSaveStatus(null);
    emotionBuffer.current = [];

    const countdown = setInterval(() => setTimer((t) => t - 1), 1000);

    setTimeout(() => {
      clearInterval(countdown);
      setIsRecording(false);
      processResults();
    }, SCAN_DURATION * 1000);
  };

  // ── Process & save ───────────────────────────────────
  const processResults = async () => {
    setSaveStatus("saving");
    const counts = {};
    emotionBuffer.current.forEach((e) => { counts[e] = (counts[e] || 0) + 1; });
    const total = emotionBuffer.current.length || 1;
    const distribution = {};
    EMOTIONS.forEach((e) => { distribution[e] = (counts[e] || 0) / total; });

    try {
      await axios.post(
        "http://localhost:8000/api/emotion/report",
        { distribution },
        { headers: { Authorization: localStorage.getItem("token") } }
      );
      setSaveStatus("done");
      setTimeout(() => navigate("/dashboard"), 1800);
    } catch (err) {
      console.error("SAVE ERROR:", err.response?.data || err.message);
      setSaveStatus("error");
    }
  };

  // Timer ring
  const radius = 36;
  const circ = 2 * Math.PI * radius;
  const progress = isRecording ? (timer / SCAN_DURATION) * circ : circ;

  const meta = emotion ? EMOTION_META[emotion] : null;

  return (
    <div className="page">
      {/* ── Navbar ── */}
      <nav className="navbar">
        <div className="navbar-inner">
          <div className="navbar-brand">
            <div className="brand-icon">🧠</div>
            EmoScan
          </div>
          <button
            id="btn-back"
            className="btn btn-ghost"
            onClick={() => navigate("/dashboard")}
          >
            ← Dashboard
          </button>
        </div>
      </nav>

      {/* ── Main ── */}
      <main style={styles.main}>
        <div className="container">
          <div style={styles.layout}>

            {/* Left: webcam + controls */}
            <div style={styles.leftCol} className="animate-fade-up">
              <div style={styles.sectionLabel}>Camera Feed</div>

              <div className={`webcam-container${isRecording ? " recording" : ""}`} style={styles.webcamWrap}>
                <Webcam
                  ref={webcamRef}
                  screenshotFormat="image/jpeg"
                  screenshotQuality={0.8}
                  width={400}
                  videoConstraints={{ width: 400, facingMode: "user" }}
                  style={{ width: "100%", height: "auto", display: "block" }}
                />

                {/* Status pill */}
                <div className={`webcam-status-pill${isRecording ? " live" : ""}`}>
                  <span className="dot" />
                  {isRecording ? "Recording" : "Live Preview"}
                </div>

                {/* Emotion chip — always show when an emotion is detected */}
                {emotion && (
                  <div
                    className="emotion-chip"
                    style={{ borderColor: `${meta?.color}60`, color: meta?.color }}
                  >
                    {meta?.icon} {emotion}
                  </div>
                )}

                {/* Timer overlay during recording */}
                {isRecording && (
                  <div style={styles.timerOverlay}>
                    <svg width="80" height="80" viewBox="0 0 80 80">
                      <circle cx="40" cy="40" r={radius} className="timer-ring-bg" />
                      <circle
                        cx="40"
                        cy="40"
                        r={radius}
                        className="timer-ring-track"
                        strokeDasharray={circ}
                        strokeDashoffset={circ - progress}
                        style={{ transform: "rotate(-90deg)", transformOrigin: "50% 50%" }}
                      />
                    </svg>
                    <div style={styles.timerLabel}>
                      <span style={styles.timerNum}>{timer}</span>
                      <span style={styles.timerSub}>sec</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Live emotion banner — shown during recording */}
              {isRecording && emotion && (
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "12px",
                    padding: "12px 20px",
                    borderRadius: "12px",
                    background: `${meta?.color}12`,
                    border: `1px solid ${meta?.color}40`,
                    boxShadow: `0 0 16px ${meta?.color}18`,
                    transition: "all 0.4s ease",
                  }}
                >
                  <span style={{ fontSize: "1.75rem", lineHeight: 1 }}>{meta?.icon}</span>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: "0.7rem", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.08em", color: "#8b949e", marginBottom: "2px" }}>Currently Detecting</div>
                    <div style={{ fontSize: "1.1rem", fontWeight: 700, color: meta?.color, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>{emotion}</div>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <div style={{ fontSize: "0.7rem", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.08em", color: "#8b949e", marginBottom: "2px" }}>Time Left</div>
                    <div style={{ fontSize: "1.1rem", fontWeight: 700, color: "#5eead4", fontFamily: "'Plus Jakarta Sans', sans-serif" }}>{timer}s</div>
                  </div>
                </div>
              )}

              {/* Start button / save status */}
              {saveStatus === "saving" && (
                <div style={styles.saveMsg}>
                  <div style={styles.miniSpinner} />
                  Saving your report…
                </div>
              )}
              {saveStatus === "done" && (
                <div style={{ ...styles.saveMsg, color: "#3fb950" }}>
                  ✅ Saved! Redirecting…
                </div>
              )}
              {saveStatus === "error" && (
                <div style={{ ...styles.saveMsg, color: "#f85149" }}>
                  ⚠️ Failed to save. Please try again.
                </div>
              )}

              {!saveStatus && (
                <button
                  id="btn-start-scan"
                  className={`btn btn-primary btn-lg${isRecording ? " btn-disabled" : ""}`}
                  style={{ width: "100%", justifyContent: "center" }}
                  onClick={startScan}
                  disabled={isRecording}
                >
                  {isRecording ? `⏱ Recording… ${timer}s` : "▶  Start 15s Scan"}
                </button>
              )}

              <p style={styles.hint}>
                Position your face clearly in the frame. The scan runs for 15 seconds and saves automatically.
              </p>
            </div>

            {/* Right: live emotion panel */}
            <div style={styles.rightCol} className="animate-fade-up delay-1">
              <div style={styles.sectionLabel}>Live Analysis</div>

              {/* Current emotion card */}
              <div
                className="card"
                style={{
                  ...styles.emotionCard,
                  borderColor: meta ? `${meta.color}40` : undefined,
                  boxShadow: meta ? `0 0 24px ${meta.color}18` : undefined,
                }}
              >
                {meta ? (
                  <>
                    <div style={{ ...styles.bigEmoji, filter: `drop-shadow(0 0 12px ${meta.color}60)` }}>
                      {meta.icon}
                    </div>
                    <div style={{ textAlign: "center" }}>
                      <div style={{ ...styles.emotionName, color: meta.color }}>{emotion}</div>
                      <div style={styles.emotionDesc}>{meta.desc}</div>
                    </div>
                  </>
                ) : (
                  <>
                    <div style={styles.bigEmoji}>🎭</div>
                    <div style={{ textAlign: "center" }}>
                      <div style={styles.emotionName}>Waiting…</div>
                      <div style={styles.emotionDesc}>Face the camera to start detection</div>
                    </div>
                  </>
                )}
              </div>

              {/* Emotion legend */}
              <div className="card" style={{ marginTop: "20px" }}>
                <div className="card-header" style={{ marginBottom: "12px" }}>
                  <span className="card-title">Emotion Legend</span>
                </div>
                <div style={styles.legendGrid}>
                  {EMOTIONS.map((e) => (
                    <div
                      key={e}
                      style={{
                        ...styles.legendItem,
                        background: emotion === e ? `${EMOTION_META[e].color}15` : "transparent",
                        border: `1px solid ${emotion === e ? EMOTION_META[e].color + "40" : "transparent"}`,
                      }}
                    >
                      <span style={styles.legendDot(EMOTION_META[e].color)} />
                      <span style={styles.legendIcon}>{EMOTION_META[e].icon}</span>
                      <span style={{ fontSize: "0.8125rem", color: emotion === e ? EMOTION_META[e].color : "#8b949e", fontWeight: emotion === e ? 600 : 400 }}>
                        {e}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Tips card */}
              <div className="card" style={{ marginTop: "20px", background: "rgba(94,234,212,0.04)", borderColor: "rgba(94,234,212,0.15)" }}>
                <div className="card-title" style={{ marginBottom: "12px" }}>💡 Tips for accurate results</div>
                {[
                  "Ensure good lighting on your face",
                  "Keep your face centred in the frame",
                  "Avoid moving too quickly",
                  "Remove sunglasses or face coverings",
                ].map((t) => (
                  <div key={t} style={styles.tipRow}>
                    <span style={{ color: "#5eead4", marginTop: "2px" }}>✓</span>
                    <span style={{ color: "#8b949e", fontSize: "0.875rem" }}>{t}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

const styles = {
  main: { flex: 1, padding: "40px 0 60px" },
  layout: {
    display: "grid",
    gridTemplateColumns: "1fr 380px",
    gap: "28px",
    alignItems: "start",
  },
  leftCol: { display: "flex", flexDirection: "column", gap: "16px" },
  rightCol: { display: "flex", flexDirection: "column" },
  sectionLabel: {
    fontSize: "0.75rem",
    fontWeight: 600,
    textTransform: "uppercase",
    letterSpacing: "0.08em",
    color: "#8b949e",
    marginBottom: "4px",
  },
  webcamWrap: { position: "relative", borderRadius: "18px", overflow: "hidden" },

  timerOverlay: {
    position: "absolute",
    inset: 0,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "rgba(13,17,23,0.55)",
    backdropFilter: "blur(4px)",
  },
  timerLabel: {
    position: "absolute",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    lineHeight: 1,
  },
  timerNum: { fontSize: "1.5rem", fontWeight: 700, color: "#5eead4", fontFamily: "'Plus Jakarta Sans', sans-serif" },
  timerSub: { fontSize: "0.625rem", fontWeight: 500, color: "#8b949e", textTransform: "uppercase", letterSpacing: "0.1em", marginTop: "2px" },

  saveMsg: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    justifyContent: "center",
    color: "#8b949e",
    fontSize: "0.9375rem",
    fontWeight: 500,
  },
  miniSpinner: {
    width: "18px",
    height: "18px",
    border: "2px solid rgba(94,234,212,0.2)",
    borderTopColor: "#5eead4",
    borderRadius: "50%",
    animation: "spin 0.7s linear infinite",
  },
  hint: { fontSize: "0.8125rem", textAlign: "center", color: "#484f58", lineHeight: 1.6 },

  emotionCard: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: "16px",
    padding: "32px 24px",
    minHeight: "180px",
    justifyContent: "center",
    transition: "border-color 0.4s ease, box-shadow 0.4s ease",
  },
  bigEmoji: { fontSize: "3.5rem", lineHeight: 1, transition: "filter 0.4s ease" },
  emotionName: { fontSize: "1.5rem", fontWeight: 700, fontFamily: "'Plus Jakarta Sans', sans-serif", transition: "color 0.4s ease" },
  emotionDesc: { color: "#8b949e", fontSize: "0.875rem", marginTop: "4px" },

  legendGrid: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" },
  legendItem: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    padding: "6px 10px",
    borderRadius: "8px",
    transition: "background 0.3s, border 0.3s",
    cursor: "default",
  },
  legendDot: (color) => ({ width: "8px", height: "8px", borderRadius: "50%", background: color, flexShrink: 0 }),
  legendIcon: { fontSize: "1rem" },

  tipRow: { display: "flex", gap: "10px", alignItems: "flex-start", marginBottom: "8px" },
};