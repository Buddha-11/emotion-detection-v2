import { useEffect, useRef, useState } from "react";
import Webcam from "react-webcam";
import { io } from "socket.io-client";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, Cell, ResponsiveContainer,
} from "recharts";

const socket = io("http://localhost:5000");

const EMOTIONS = ["Neutral", "Happiness", "Sadness", "Surprise", "Fear", "Disgust", "Anger"];

const EMOTION_META = {
  Neutral:   { color: "#8b949e", icon: "😐", desc: "Calm and composed" },
  Happiness: { color: "#3fb950", icon: "😄", desc: "Feeling joyful" },
  Sadness:   { color: "#58a6ff", icon: "😢", desc: "Feeling low" },
  Surprise:  { color: "#e3b341", icon: "😲", desc: "Caught off guard" },
  Fear:      { color: "#a78bfa", icon: "😨", desc: "Feeling anxious" },
  Disgust:   { color: "#f0883e", icon: "😒", desc: "Feeling averse" },
  Anger:     { color: "#f85149", icon: "😠", desc: "Feeling frustrated" },
};

const SCAN_DURATION = 15;

// Build zero-state distribution
const zeroDistribution = () => Object.fromEntries(EMOTIONS.map((e) => [e, 0]));

// ── Custom tooltip for the live bar chart ──
function LiveBarTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const { name, value } = payload[0];
  const meta = EMOTION_META[name];
  return (
    <div style={{
      background: "#1c2330",
      border: "1px solid rgba(240,246,252,0.12)",
      borderRadius: "10px",
      padding: "8px 14px",
      display: "flex",
      gap: "10px",
      alignItems: "center",
      fontSize: "0.8125rem",
      boxShadow: "0 4px 16px rgba(0,0,0,0.5)",
    }}>
      <span style={{ color: meta?.color }}>{meta?.icon} {name}</span>
      <strong style={{ color: "#e6edf3" }}>{(value * 100).toFixed(1)}%</strong>
    </div>
  );
}

export default function Scan() {
  const webcamRef = useRef(null);
  const navigate = useNavigate();

  // Stores full probability vectors per frame (object[])
  const probBuffer = useRef([]);

  const [emotion, setEmotion] = useState(null);
  const [timer, setTimer] = useState(SCAN_DURATION);
  const [isRecording, setIsRecording] = useState(false);
  const [saveStatus, setSaveStatus] = useState(null); // null | "saving" | "done" | "error"

  // Live distribution shown in the bar chart (averages across all frames so far)
  const [liveDistribution, setLiveDistribution] = useState(zeroDistribution());

  // ── Socket listener ──────────────────────────────────
  useEffect(() => {
    socket.on("emotion", (data) => {
      if (!data?.emotion) return;
      if (["loading", "processing", "no_face", "invalid_frame", "invalid_format", "invalid_face", "invalid_crop"].includes(data.emotion)) return;

      setEmotion(data.emotion);

      if (isRecording) {
        // Use full probability vector if available, otherwise fall back to one-hot
        const probs = data.probabilities
          ? { ...data.probabilities }
          : Object.fromEntries(EMOTIONS.map((e) => [e, e === data.emotion ? 1 : 0]));

        probBuffer.current.push(probs);

        // Recompute live average distribution
        const n = probBuffer.current.length;
        const avg = zeroDistribution();
        probBuffer.current.forEach((p) => {
          EMOTIONS.forEach((e) => { avg[e] += (p[e] || 0) / n; });
        });
        setLiveDistribution({ ...avg });
      }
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
    probBuffer.current = [];
    setLiveDistribution(zeroDistribution());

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
    const n = probBuffer.current.length || 1;

    // Average the full probability vector across every captured frame
    const distribution = zeroDistribution();
    probBuffer.current.forEach((p) => {
      EMOTIONS.forEach((e) => { distribution[e] += (p[e] || 0) / n; });
    });

    // Normalise so it always sums to 1
    const total = Object.values(distribution).reduce((a, b) => a + b, 0) || 1;
    EMOTIONS.forEach((e) => { distribution[e] = distribution[e] / total; });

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

  // Build chart data sorted by value desc
  const barData = EMOTIONS.map((e) => ({ name: e, value: liveDistribution[e] }))
    .sort((a, b) => b.value - a.value);

  const hasBarData = barData.some((d) => d.value > 0);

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

                {/* Emotion chip */}
                {emotion && (
                  <div
                    className="emotion-chip"
                    style={{ borderColor: `${meta?.color}60`, color: meta?.color }}
                  >
                    {meta?.icon} {emotion}
                  </div>
                )}

                {/* Timer overlay */}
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

              {/* Live emotion banner during recording */}
              {isRecording && emotion && (
                <div style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "12px",
                  padding: "12px 20px",
                  borderRadius: "12px",
                  background: `${meta?.color}12`,
                  border: `1px solid ${meta?.color}40`,
                  boxShadow: `0 0 16px ${meta?.color}18`,
                  transition: "all 0.4s ease",
                }}>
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

            {/* Right: panels */}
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

              {/* ── Live Session Bar Chart ── */}
              <div className="card" style={{ marginTop: "20px" }}>
                <div className="card-header" style={{ marginBottom: "12px" }}>
                  <span className="card-title">Session Makeup</span>
                  <span className="badge badge-brand">
                    {isRecording ? "Live" : hasBarData ? "Final" : "Idle"}
                  </span>
                </div>

                {hasBarData ? (
                  <ResponsiveContainer width="100%" height={200}>
                    <BarChart
                      data={barData}
                      layout="vertical"
                      margin={{ top: 0, right: 8, left: 8, bottom: 0 }}
                      barCategoryGap="20%"
                    >
                      <XAxis
                        type="number"
                        domain={[0, 1]}
                        tickFormatter={(v) => `${(v * 100).toFixed(0)}%`}
                        tick={{ fill: "#8b949e", fontSize: 10, fontFamily: "Inter" }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        type="category"
                        dataKey="name"
                        width={72}
                        tick={({ x, y, payload }) => {
                          const m = EMOTION_META[payload.value];
                          return (
                            <text
                              x={x}
                              y={y}
                              dy={4}
                              textAnchor="end"
                              fill={m?.color || "#8b949e"}
                              fontSize={11}
                              fontFamily="Inter"
                            >
                              {m?.icon} {payload.value}
                            </text>
                          );
                        }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip content={<LiveBarTooltip />} cursor={{ fill: "rgba(255,255,255,0.03)" }} />
                      <Bar dataKey="value" radius={[0, 6, 6, 0]}>
                        {barData.map((entry) => (
                          <Cell
                            key={entry.name}
                            fill={EMOTION_META[entry.name]?.color || "#5eead4"}
                            fillOpacity={0.85}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div style={styles.emptyChart}>
                    <span style={{ fontSize: "1.75rem" }}>📊</span>
                    <span style={{ color: "#484f58", fontSize: "0.8125rem" }}>
                      {isRecording ? "Warming up…" : "Start a scan to see live breakdown"}
                    </span>
                  </div>
                )}

                {/* mini legend below chart */}
                {hasBarData && (
                  <div style={styles.miniLegend}>
                    {barData.filter((d) => d.value > 0.01).map((d) => (
                      <div key={d.name} style={styles.miniLegendItem}>
                        <span style={{ ...styles.miniDot, background: EMOTION_META[d.name]?.color }} />
                        <span style={{ color: "#8b949e", fontSize: "0.75rem" }}>
                          {(d.value * 100).toFixed(1)}%
                        </span>
                      </div>
                    ))}
                  </div>
                )}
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
    gridTemplateColumns: "1fr 400px",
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
    padding: "28px 24px",
    minHeight: "160px",
    justifyContent: "center",
    transition: "border-color 0.4s ease, box-shadow 0.4s ease",
  },
  bigEmoji: { fontSize: "3rem", lineHeight: 1, transition: "filter 0.4s ease" },
  emotionName: { fontSize: "1.4rem", fontWeight: 700, fontFamily: "'Plus Jakarta Sans', sans-serif", transition: "color 0.4s ease" },
  emotionDesc: { color: "#8b949e", fontSize: "0.875rem", marginTop: "4px" },

  emptyChart: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: "10px",
    padding: "28px 0",
  },

  miniLegend: {
    display: "flex",
    flexWrap: "wrap",
    gap: "8px",
    marginTop: "10px",
    paddingTop: "10px",
    borderTop: "1px solid rgba(240,246,252,0.06)",
  },
  miniLegendItem: { display: "flex", alignItems: "center", gap: "5px" },
  miniDot: { width: "8px", height: "8px", borderRadius: "50%", flexShrink: 0 },

  tipRow: { display: "flex", gap: "10px", alignItems: "flex-start", marginBottom: "8px" },
};