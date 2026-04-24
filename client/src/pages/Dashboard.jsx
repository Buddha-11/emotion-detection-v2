import { useEffect, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import {
  RadarChart, Radar, PolarGrid, PolarAngleAxis, ResponsiveContainer,
  BarChart, Bar, XAxis, YAxis, Tooltip, Cell,
  AreaChart, Area, Legend,
} from "recharts";

// Emotion meta
const EMOTION_META = {
  Neutral: { color: "#8b949e", icon: "😐" },
  Happiness: { color: "#3fb950", icon: "😄" },
  Sadness: { color: "#58a6ff", icon: "😢" },
  Surprise: { color: "#e3b341", icon: "😲" },
  Fear: { color: "#a78bfa", icon: "😨" },
  Disgust: { color: "#f0883e", icon: "😒" },
  Anger: { color: "#f85149", icon: "😠" },
};

function formatRelTime(dateStr) {
  const diff = Date.now() - new Date(dateStr);
  const m = Math.floor(diff / 60000);
  if (m < 1) return "Just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

// Custom tooltip for recharts
function CustomTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const { name, value, color } = payload[0];
  return (
    <div style={tooltipStyle}>
      <span style={{ color }}>{EMOTION_META[name]?.icon} {name}</span>
      <strong style={{ color: "#e6edf3" }}>{(value * 100).toFixed(1)}%</strong>
    </div>
  );
}

function TrendTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ ...tooltipStyle, flexDirection: "column", gap: "6px", minWidth: "160px" }}>
      <div style={{ fontSize: "0.75rem", color: "#8b949e", marginBottom: "2px" }}>Session {label}</div>
      {payload.map((p) => (
        <div key={p.dataKey} style={{ display: "flex", justifyContent: "space-between", gap: "16px" }}>
          <span style={{ color: p.color }}>{EMOTION_META[p.dataKey]?.icon} {p.dataKey}</span>
          <strong style={{ color: "#e6edf3" }}>{(p.value * 100).toFixed(0)}%</strong>
        </div>
      ))}
    </div>
  );
}

const tooltipStyle = {
  background: "#1c2330",
  border: "1px solid rgba(240,246,252,0.12)",
  borderRadius: "10px",
  padding: "10px 16px",
  display: "flex",
  gap: "12px",
  alignItems: "center",
  fontSize: "0.875rem",
  boxShadow: "0 4px 16px rgba(0,0,0,0.5)",
};

export default function Dashboard() {
  const [reports, setReports] = useState([]);
  const [trends, setTrends] = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchData = async () => {
      try {
        const token = localStorage.getItem("token");
        const headers = { Authorization: token };
        const [rRes, tRes] = await Promise.all([
          axios.get("http://localhost:8000/api/emotion/reports", { headers }),
          axios.get("http://localhost:8000/api/emotion/trends", { headers }),
        ]);
        setReports(rRes.data);
        setTrends(tRes.data);
      } catch (err) {
        console.error("Dashboard fetch error:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const logout = () => {
    localStorage.removeItem("token");
    navigate("/");
  };

  const latest = reports[0];

  // Build chart data from trends
  const barData = trends
    ? Object.entries(trends).map(([name, value]) => ({ name, value }))
    : [];

  const radarData = trends
    ? Object.entries(trends).map(([subject, value]) => ({
      subject,
      A: parseFloat((value * 100).toFixed(1)),
    }))
    : [];

  const totalSessions = reports.length;
  const dominantOverall =
    trends
      ? Object.entries(trends).sort((a, b) => b[1] - a[1])[0]?.[0]
      : "—";

  // Session trend data — chronological (oldest first), pick top 4 emotions to avoid clutter
  const TOP_EMOTIONS = ["Happiness", "Neutral", "Sadness", "Anger", "Fear", "Surprise", "Disgust"];
  const sessionTrendData = [...reports]
    .reverse()
    .map((r, i) => ({
      session: i + 1,
      date: new Date(r.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      ...Object.fromEntries(TOP_EMOTIONS.map((e) => [e, r.distribution?.[e] ?? 0])),
    }));

  // Find top 3 emotions by overall trend to render in area chart
  const topTrendEmotions = trends
    ? Object.entries(trends)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([e]) => e)
    : ["Happiness", "Neutral", "Sadness"];

  return (
    <div className="page">
      {/* ===== NAVBAR ===== */}
      <nav className="navbar">
        <div className="navbar-inner">
          <div className="navbar-brand">
            <div className="brand-icon">🧠</div>
            EmoScan
          </div>
          <div className="navbar-actions">
            <button
              id="btn-new-scan"
              className="btn btn-primary"
              onClick={() => navigate("/scan")}
            >
              ＋ New Scan
            </button>
            <button
              id="btn-logout"
              className="btn btn-ghost"
              onClick={logout}
            >
              Sign out
            </button>
          </div>
        </div>
      </nav>

      {/* ===== MAIN ===== */}
      <main style={styles.main}>
        <div className="container">

          {/* Page heading */}
          <div style={styles.pageHeader} className="animate-fade-up">
            <div>
              <h1 style={{ marginBottom: "6px" }}>Your Dashboard</h1>
              <p>Track and understand your emotional patterns over time.</p>
            </div>
            <span className="badge badge-brand">
              {totalSessions} session{totalSessions !== 1 ? "s" : ""}
            </span>
          </div>

          {loading ? (
            <div style={styles.loadingWrap}>
              <div style={styles.loadingSpinner} />
              <p>Loading your data…</p>
            </div>
          ) : (
            <>
              {/* ===== STAT ROW ===== */}
              <div className="grid-4 animate-fade-up delay-1" style={{ marginBottom: "28px" }}>
                <div className="stat-card">
                  <span className="stat-label">Total Sessions</span>
                  <span className="stat-value">{totalSessions}</span>
                  <span className="stat-sub">emotion scans done</span>
                </div>
                <div className="stat-card">
                  <span className="stat-label">Top Emotion</span>
                  <span className="stat-value" style={{ fontSize: "1.5rem", color: EMOTION_META[dominantOverall]?.color || "#5eead4" }}>
                    {EMOTION_META[dominantOverall]?.icon || "—"} {dominantOverall}
                  </span>
                  <span className="stat-sub">most frequent</span>
                </div>
                <div className="stat-card">
                  <span className="stat-label">Latest Session</span>
                  <span className="stat-value" style={{ fontSize: "1.25rem", color: latest ? EMOTION_META[latest.dominantEmotion]?.color : "#5eead4" }}>
                    {latest ? `${EMOTION_META[latest.dominantEmotion]?.icon} ${latest.dominantEmotion}` : "—"}
                  </span>
                  <span className="stat-sub">{latest ? formatRelTime(latest.createdAt) : "No scans yet"}</span>
                </div>
                <div className="stat-card">
                  <span className="stat-label">Happiness Rate</span>
                  <span className="stat-value" style={{ color: "#3fb950" }}>
                    {trends ? `${(trends.Happiness * 100).toFixed(0)}%` : "—"}
                  </span>
                  <span className="stat-sub">of all sessions</span>
                </div>
              </div>

              {/* ===== CHARTS ROW ===== */}
              <div className="grid-2 animate-fade-up delay-2" style={{ marginBottom: "28px" }}>
                {/* Bar chart */}
                <div className="card">
                  <div className="card-header">
                    <span className="card-title">Emotion Distribution</span>
                    <span className="badge badge-brand">All Time</span>
                  </div>
                  {barData.length > 0 ? (
                    <ResponsiveContainer width="100%" height={220}>
                      <BarChart data={barData} barCategoryGap="28%">
                        <XAxis
                          dataKey="name"
                          tick={{ fill: "#8b949e", fontSize: 11, fontFamily: "Inter" }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis
                          tickFormatter={(v) => `${(v * 100).toFixed(0)}%`}
                          tick={{ fill: "#8b949e", fontSize: 11, fontFamily: "Inter" }}
                          axisLine={false}
                          tickLine={false}
                          width={40}
                        />
                        <Tooltip content={<CustomTooltip />} cursor={{ fill: "rgba(255,255,255,0.03)" }} />
                        <Bar dataKey="value" radius={[6, 6, 0, 0]}>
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
                    <div className="empty-state">
                      <span className="empty-icon">📊</span>
                      <p>No data yet. Run your first scan!</p>
                    </div>
                  )}
                </div>

                {/* Radar chart */}
                <div className="card">
                  <div className="card-header">
                    <span className="card-title">Emotional Radar</span>
                    <span className="badge badge-accent">Holistic View</span>
                  </div>
                  {radarData.length > 0 ? (
                    <ResponsiveContainer width="100%" height={220}>
                      <RadarChart cx="50%" cy="50%" outerRadius="70%" data={radarData}>
                        <PolarGrid stroke="rgba(240,246,252,0.07)" />
                        <PolarAngleAxis
                          dataKey="subject"
                          tick={{ fill: "#8b949e", fontSize: 11, fontFamily: "Inter" }}
                        />
                        <Radar
                          name="Emotion"
                          dataKey="A"
                          stroke="#5eead4"
                          fill="#5eead4"
                          fillOpacity={0.15}
                          strokeWidth={2}
                        />
                      </RadarChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="empty-state">
                      <span className="empty-icon">🕸️</span>
                      <p>No data yet.</p>
                    </div>
                  )}
                </div>
              </div>

              {/* ===== SESSION TRENDS CHART (full width) ===== */}
              <div className="card animate-fade-up delay-3" style={{ marginBottom: "28px" }}>
                <div className="card-header">
                  <span className="card-title">Session Trends</span>
                  <span className="badge badge-brand">{totalSessions} sessions</span>
                </div>
                {sessionTrendData.length >= 2 ? (
                  <>
                    <p style={{ fontSize: "0.8125rem", color: "#8b949e", marginBottom: "16px" }}>
                      How your top emotions shifted across sessions over time.
                    </p>
                    <ResponsiveContainer width="100%" height={240}>
                      <AreaChart data={sessionTrendData} margin={{ top: 4, right: 8, left: -10, bottom: 0 }}>
                        <defs>
                          {topTrendEmotions.map((e) => (
                            <linearGradient key={e} id={`grad-${e}`} x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor={EMOTION_META[e]?.color} stopOpacity={0.25} />
                              <stop offset="95%" stopColor={EMOTION_META[e]?.color} stopOpacity={0} />
                            </linearGradient>
                          ))}
                        </defs>
                        <XAxis
                          dataKey="session"
                          tick={{ fill: "#8b949e", fontSize: 11, fontFamily: "Inter" }}
                          axisLine={false}
                          tickLine={false}
                          tickFormatter={(v) => `#${v}`}
                        />
                        <YAxis
                          tickFormatter={(v) => `${(v * 100).toFixed(0)}%`}
                          tick={{ fill: "#8b949e", fontSize: 11, fontFamily: "Inter" }}
                          axisLine={false}
                          tickLine={false}
                          width={40}
                        />
                        <Tooltip content={<TrendTooltip />} cursor={{ stroke: "rgba(255,255,255,0.06)", strokeWidth: 1 }} />
                        <Legend
                          formatter={(value) => (
                            <span style={{ fontSize: "0.8rem", color: "#8b949e", fontFamily: "Inter" }}>
                              {EMOTION_META[value]?.icon} {value}
                            </span>
                          )}
                        />
                        {topTrendEmotions.map((e) => (
                          <Area
                            key={e}
                            type="monotone"
                            dataKey={e}
                            stroke={EMOTION_META[e]?.color}
                            strokeWidth={2}
                            fill={`url(#grad-${e})`}
                            dot={{ r: 4, fill: EMOTION_META[e]?.color, strokeWidth: 0 }}
                            activeDot={{ r: 6, strokeWidth: 0 }}
                          />
                        ))}
                      </AreaChart>
                    </ResponsiveContainer>
                  </>
                ) : (
                  <div className="empty-state">
                    <span className="empty-icon">📈</span>
                    <p>Need at least 2 sessions to show trends. Run another scan!</p>
                    <button
                      className="btn btn-primary btn-sm"
                      onClick={() => navigate("/scan")}
                      style={{ marginTop: "8px" }}
                    >
                      Start Scan
                    </button>
                  </div>
                )}
              </div>

              {/* ===== BOTTOM ROW ===== */}
              <div className="grid-2 animate-fade-up" style={{ animationDelay: "0.4s" }}>
                {/* Latest scan breakdown */}
                <div className="card">
                  <div className="card-header">
                    <span className="card-title">Latest Scan Breakdown</span>
                    {latest && (
                      <span
                        className="badge"
                        style={{
                          background: `${EMOTION_META[latest.dominantEmotion]?.color}20`,
                          color: EMOTION_META[latest.dominantEmotion]?.color,
                          border: `1px solid ${EMOTION_META[latest.dominantEmotion]?.color}40`,
                        }}
                      >
                        {EMOTION_META[latest.dominantEmotion]?.icon} {latest.dominantEmotion}
                      </span>
                    )}
                  </div>
                  {latest ? (
                    <div className="emotion-bar-wrap">
                      {Object.entries(latest.distribution)
                        .sort((a, b) => b[1] - a[1])
                        .map(([k, v]) => (
                          <div className="emotion-row" key={k}>
                            <span className="emotion-row-label">{EMOTION_META[k]?.icon} {k}</span>
                            <div className="emotion-track">
                              <div
                                className="emotion-fill"
                                style={{
                                  width: `${(v * 100).toFixed(1)}%`,
                                  background: EMOTION_META[k]?.color || "#5eead4",
                                  opacity: 0.85,
                                }}
                              />
                            </div>
                            <span className="emotion-pct">{(v * 100).toFixed(0)}%</span>
                          </div>
                        ))}
                    </div>
                  ) : (
                    <div className="empty-state">
                      <span className="empty-icon">🎭</span>
                      <p>No scan yet. Start your first session!</p>
                      <button
                        className="btn btn-primary btn-sm"
                        onClick={() => navigate("/scan")}
                      >
                        Start Scan
                      </button>
                    </div>
                  )}
                </div>

                {/* Session history */}
                <div className="card">
                  <div className="card-header">
                    <span className="card-title">Session History</span>
                    <span className="badge badge-brand">{totalSessions} total</span>
                  </div>
                  {reports.length > 0 ? (
                    <div style={{ overflowY: "auto", maxHeight: "300px" }}>
                      {reports.map((r, i) => (
                        <div className="history-item" key={i}>
                          <div
                            className="history-dot"
                            style={{ background: EMOTION_META[r.dominantEmotion]?.color || "#5eead4" }}
                          />
                          <div style={{ flex: 1 }}>
                            <div className="history-emotion">{EMOTION_META[r.dominantEmotion]?.icon} {r.dominantEmotion}</div>
                            <div className="history-time">{formatRelTime(r.createdAt)}</div>
                          </div>
                          <span
                            style={{
                              fontSize: "0.75rem",
                              fontWeight: 600,
                              color: EMOTION_META[r.dominantEmotion]?.color,
                              opacity: 0.8,
                            }}
                          >
                            {r.distribution?.[r.dominantEmotion]
                              ? `${(r.distribution[r.dominantEmotion] * 100).toFixed(0)}%`
                              : ""}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="empty-state">
                      <span className="empty-icon">📁</span>
                      <p>No sessions recorded yet.</p>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </main>
    </div>
  );
}

const styles = {
  main: {
    flex: 1,
    padding: "40px 0 60px",
  },
  pageHeader: {
    display: "flex",
    alignItems: "flex-start",
    justifyContent: "space-between",
    marginBottom: "32px",
    flexWrap: "wrap",
    gap: "16px",
  },
  loadingWrap: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: "16px",
    padding: "80px 0",
    color: "#8b949e",
  },
  loadingSpinner: {
    width: "36px",
    height: "36px",
    border: "3px solid rgba(94, 234, 212, 0.15)",
    borderTopColor: "#5eead4",
    borderRadius: "50%",
    animation: "spin 0.8s linear infinite",
  },
};