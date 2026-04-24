import { useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";

export default function Auth() {
  const [isLogin, setIsLogin] = useState(true);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const endpoint = isLogin
        ? "http://localhost:8000/api/auth/signin"
        : "http://localhost:8000/api/auth/signup";
      const payload = isLogin ? { email, password } : { name, email, password };
      const res = await axios.post(endpoint, payload);
      localStorage.setItem("token", res.data.token);
      navigate("/dashboard");
    } catch (err) {
      setError(err.response?.data?.error || "Authentication failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const toggle = () => {
    setIsLogin(!isLogin);
    setError("");
  };

  return (
    <div style={styles.page}>
      {/* Left panel — branding */}
      <div style={styles.leftPanel}>
        <div style={styles.leftInner}>
          <div style={styles.logoWrap}>
            <span style={styles.logoIcon}>🧠</span>
            <span style={styles.logoText}>EmoScan</span>
          </div>

          <div style={styles.heroText}>
            <h1 style={styles.heroHeading}>Understand your emotions in real time</h1>
            <p style={styles.heroSub}>
              AI-powered facial emotion analysis. Gain deeper self-awareness through science.
            </p>
          </div>

          <div style={styles.features}>
            {[
              { icon: "⚡", label: "Real-time detection" },
              { icon: "📊", label: "Trend analytics" },
              { icon: "🔒", label: "Secure & private" },
            ].map((f) => (
              <div key={f.label} style={styles.featureItem}>
                <span style={styles.featureIcon}>{f.icon}</span>
                <span style={styles.featureLabel}>{f.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* decorative orbs */}
        <div style={{ ...styles.orb, ...styles.orb1 }} />
        <div style={{ ...styles.orb, ...styles.orb2 }} />
      </div>

      {/* Right panel — form */}
      <div style={styles.rightPanel}>
        <div style={styles.formCard} className="animate-fade-up">
          {/* Tab toggle */}
          <div style={styles.tabRow}>
            <button
              style={{ ...styles.tab, ...(isLogin ? styles.tabActive : {}) }}
              onClick={() => setIsLogin(true)}
              id="tab-login"
            >
              Sign In
            </button>
            <button
              style={{ ...styles.tab, ...(!isLogin ? styles.tabActive : {}) }}
              onClick={() => setIsLogin(false)}
              id="tab-signup"
            >
              Sign Up
            </button>
          </div>

          <h2 style={styles.formTitle}>
            {isLogin ? "Welcome back" : "Create an account"}
          </h2>
          <p style={styles.formSub}>
            {isLogin
              ? "Sign in to continue your emotional journey."
              : "Start tracking your emotional patterns today."}
          </p>

          {error && (
            <div style={styles.errorBox}>
              <span>⚠️</span> {error}
            </div>
          )}

          <form onSubmit={handleSubmit} style={styles.form}>
            {!isLogin && (
              <div className="form-group">
                <label className="form-label">Full Name</label>
                <input
                  id="auth-name"
                  className="form-input"
                  type="text"
                  placeholder="Your name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
            )}

            <div className="form-group">
              <label className="form-label">Email</label>
              <input
                id="auth-email"
                className="form-input"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Password</label>
              <input
                id="auth-password"
                className="form-input"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            <button
              id="auth-submit"
              type="submit"
              className="btn btn-primary btn-lg"
              style={{ width: "100%", justifyContent: "center", marginTop: "8px" }}
              disabled={loading}
            >
              {loading ? (
                <span style={styles.spinner} />
              ) : isLogin ? (
                "Sign In →"
              ) : (
                "Create Account →"
              )}
            </button>
          </form>

          <p style={styles.switchText}>
            {isLogin ? "Don't have an account?" : "Already have an account?"}{" "}
            <button style={styles.switchLink} onClick={toggle} id="auth-toggle">
              {isLogin ? "Sign Up" : "Sign In"}
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}

const styles = {
  page: {
    display: "flex",
    minHeight: "100dvh",
  },

  /* ---- Left panel ---- */
  leftPanel: {
    flex: 1,
    background: "linear-gradient(145deg, #0d1117 0%, #0f1f1e 60%, #111820 100%)",
    padding: "48px 56px",
    display: "flex",
    flexDirection: "column",
    justifyContent: "center",
    position: "relative",
    overflow: "hidden",
    "@media (max-width: 768px)": { display: "none" },
  },
  leftInner: {
    position: "relative",
    zIndex: 1,
    display: "flex",
    flexDirection: "column",
    gap: "48px",
    maxWidth: "480px",
  },
  logoWrap: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
  },
  logoIcon: {
    width: "40px",
    height: "40px",
    background: "linear-gradient(135deg, #5eead4, #a78bfa)",
    borderRadius: "10px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "22px",
  },
  logoText: {
    fontFamily: "'Plus Jakarta Sans', sans-serif",
    fontWeight: 700,
    fontSize: "1.25rem",
    color: "#e6edf3",
  },
  heroText: {
    display: "flex",
    flexDirection: "column",
    gap: "16px",
  },
  heroHeading: {
    fontFamily: "'Plus Jakarta Sans', sans-serif",
    fontSize: "clamp(1.75rem, 3vw, 2.5rem)",
    fontWeight: 700,
    color: "#e6edf3",
    lineHeight: 1.2,
    letterSpacing: "-0.02em",
  },
  heroSub: {
    color: "#8b949e",
    fontSize: "1rem",
    lineHeight: 1.7,
  },
  features: {
    display: "flex",
    flexDirection: "column",
    gap: "16px",
  },
  featureItem: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
    color: "#8b949e",
    fontSize: "0.9375rem",
  },
  featureIcon: {
    width: "36px",
    height: "36px",
    background: "rgba(94, 234, 212, 0.1)",
    border: "1px solid rgba(94, 234, 212, 0.2)",
    borderRadius: "8px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "18px",
    flexShrink: 0,
  },
  featureLabel: { color: "#c9d1d9", fontWeight: 500 },

  orb: {
    position: "absolute",
    borderRadius: "50%",
    filter: "blur(80px)",
    pointerEvents: "none",
  },
  orb1: {
    width: "320px",
    height: "320px",
    background: "rgba(94, 234, 212, 0.07)",
    top: "-80px",
    right: "-60px",
  },
  orb2: {
    width: "240px",
    height: "240px",
    background: "rgba(167, 139, 250, 0.06)",
    bottom: "60px",
    left: "0px",
  },

  /* ---- Right panel ---- */
  rightPanel: {
    width: "480px",
    flexShrink: 0,
    background: "#0d1117",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "48px 40px",
    borderLeft: "1px solid rgba(240,246,252,0.1)",
  },
  formCard: {
    width: "100%",
    display: "flex",
    flexDirection: "column",
    gap: "20px",
  },
  tabRow: {
    display: "flex",
    background: "#161b22",
    borderRadius: "10px",
    padding: "4px",
    border: "1px solid rgba(240,246,252,0.1)",
  },
  tab: {
    flex: 1,
    padding: "9px 0",
    borderRadius: "8px",
    fontSize: "0.875rem",
    fontWeight: 600,
    color: "#8b949e",
    background: "transparent",
    transition: "all 200ms ease",
    cursor: "pointer",
    border: "none",
  },
  tabActive: {
    background: "rgba(94, 234, 212, 0.12)",
    color: "#5eead4",
    boxShadow: "0 1px 4px rgba(0,0,0,0.3)",
  },
  formTitle: {
    fontFamily: "'Plus Jakarta Sans', sans-serif",
    fontSize: "1.5rem",
    fontWeight: 700,
    color: "#e6edf3",
    margin: 0,
  },
  formSub: {
    color: "#8b949e",
    fontSize: "0.875rem",
    margin: 0,
    lineHeight: 1.6,
  },
  errorBox: {
    background: "rgba(248, 81, 73, 0.1)",
    border: "1px solid rgba(248, 81, 73, 0.3)",
    borderRadius: "10px",
    padding: "12px 16px",
    color: "#f85149",
    fontSize: "0.875rem",
    display: "flex",
    alignItems: "center",
    gap: "8px",
  },
  form: {
    display: "flex",
    flexDirection: "column",
    gap: "16px",
  },
  switchText: {
    textAlign: "center",
    fontSize: "0.875rem",
    color: "#8b949e",
    margin: 0,
  },
  switchLink: {
    background: "none",
    border: "none",
    color: "#5eead4",
    fontWeight: 600,
    cursor: "pointer",
    fontSize: "inherit",
    padding: 0,
  },
  spinner: {
    display: "inline-block",
    width: "18px",
    height: "18px",
    border: "2px solid rgba(13,17,23,0.3)",
    borderTopColor: "#0d1117",
    borderRadius: "50%",
    animation: "spin 0.7s linear infinite",
  },
};
