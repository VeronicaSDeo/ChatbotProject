import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";

const injectStyles = () => {
  if (document.getElementById("__df_auth_styles")) return;
  const el = document.createElement("style");
  el.id = "__df_auth_styles";
  el.textContent = `
    @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&display=swap');
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    html, body { height: 100%; font-family: 'DM Sans', sans-serif; background: #f8fafc; }

    @keyframes df-fade-up  { from{opacity:0;transform:translateY(14px)} to{opacity:1;transform:translateY(0)} }
    @keyframes df-spin     { to{transform:rotate(360deg)} }
    @keyframes df-toast-in { from{opacity:0;transform:translateY(-8px)} to{opacity:1;transform:translateY(0)} }
    @keyframes df-shake    { 0%,100%{transform:translateX(0)} 20%,60%{transform:translateX(-4px)} 40%,80%{transform:translateX(4px)} }

    .df-page { min-height:100vh; display:flex; flex-direction:column; align-items:center; justify-content:center; padding:24px 16px; background:#f8fafc; }

    .df-logo-row { display:flex; align-items:center; gap:10px; margin-bottom:32px; justify-content:center; }
    .df-logo-icon { width:42px; height:42px; border-radius:12px; background:linear-gradient(135deg,#f97316,#ea580c); display:flex; align-items:center; justify-content:center; box-shadow:0 4px 14px rgba(249,115,22,.28); }
    .df-logo-text { font-size:22px; font-weight:800; color:#0f172a; letter-spacing:-0.4px; }

    .df-card { background:#fff; border-radius:18px; padding:36px 32px; width:100%; max-width:420px; box-shadow:0 4px 24px rgba(0,0,0,.07), 0 1px 4px rgba(0,0,0,.04); }

    .df-card-title { font-size:22px; font-weight:700; color:#0f172a; margin-bottom:6px; text-align:center; }
    .df-card-sub   { font-size:13.5px; color:#64748b; text-align:center; margin-bottom:24px; }

    .df-tabs { display:flex; background:#f1f5f9; border-radius:10px; padding:3px; margin-bottom:22px; gap:3px; }
    .df-tab  { flex:1; border:none; background:transparent; padding:8px 0; font-size:13px; font-weight:600; color:#94a3b8; border-radius:8px; cursor:pointer; font-family:inherit; transition:all .15s; }
    .df-tab.active { background:#fff; color:#f97316; box-shadow:0 1px 6px rgba(0,0,0,.08); }

    .df-google-btn { width:100%; padding:11px; border-radius:10px; border:1.5px solid #e2e8f0; background:#fff; color:#0f172a; font-size:14px; font-weight:500; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:10px; font-family:inherit; margin-bottom:18px; transition:all .15s; }
    .df-google-btn:hover { background:#f8fafc; border-color:#cbd5e1; box-shadow:0 2px 8px rgba(0,0,0,.06); }

    .df-divider { display:flex; align-items:center; gap:10px; margin-bottom:18px; }
    .df-divider-line { flex:1; height:1px; background:#e2e8f0; }
    .df-divider-text { font-size:12px; color:#94a3b8; white-space:nowrap; }

    .df-label { font-size:13px; font-weight:600; color:#374151; display:block; margin-bottom:6px; }
    .df-input-wrap { position:relative; margin-bottom:14px; }
    .df-input-icon { position:absolute; left:12px; top:50%; transform:translateY(-50%); color:#94a3b8; display:flex; align-items:center; pointer-events:none; }
    .df-input { width:100%; padding:11px 14px 11px 38px; border:1.5px solid #e2e8f0; border-radius:10px; font-size:14px; color:#0f172a; font-family:inherit; background:#f8fafc; transition:all .18s; outline:none; }
    .df-input:focus { border-color:#f97316; background:#fff; box-shadow:0 0 0 3px rgba(249,115,22,.10); }
    .df-input.error { border-color:#ef4444; background:#fff8f8; }
    .df-input-eye { position:absolute; right:12px; top:50%; transform:translateY(-50%); background:none; border:none; cursor:pointer; color:#94a3b8; padding:2px; display:flex; }

    .df-field-err { font-size:12px; color:#ef4444; margin:-10px 0 10px; }

    .df-remember-row { display:flex; align-items:center; justify-content:space-between; margin-bottom:18px; }
    .df-remember { display:flex; align-items:center; gap:7px; cursor:pointer; }
    .df-checkbox { width:16px; height:16px; border-radius:4px; border:1.5px solid #e2e8f0; background:#fff; display:flex; align-items:center; justify-content:center; transition:all .15s; flex-shrink:0; }
    .df-checkbox.checked { background:#f97316; border-color:#f97316; }
    .df-remember-label { font-size:13px; color:#475569; }
    .df-forgot { font-size:13px; color:#f97316; font-weight:500; cursor:pointer; background:none; border:none; font-family:inherit; }
    .df-forgot:hover { text-decoration:underline; }

    .df-submit-btn { width:100%; padding:12px; border-radius:10px; border:none; background:linear-gradient(135deg,#f97316,#ea580c); color:#fff; font-size:14.5px; font-weight:700; cursor:pointer; font-family:inherit; display:flex; align-items:center; justify-content:center; gap:8px; box-shadow:0 4px 14px rgba(249,115,22,.3); transition:all .15s; margin-bottom:16px; }
    .df-submit-btn:hover:not(:disabled) { transform:translateY(-1px); box-shadow:0 6px 20px rgba(249,115,22,.38); }
    .df-submit-btn:disabled { opacity:.6; cursor:not-allowed; }

    .df-switch { text-align:center; font-size:13.5px; color:#64748b; }
    .df-switch-link { color:#f97316; font-weight:600; cursor:pointer; }
    .df-switch-link:hover { text-decoration:underline; }

    .df-strength { margin:-10px 0 12px; }
    .df-strength-bars { display:flex; gap:4px; margin-bottom:4px; }
    .df-strength-bar { flex:1; height:3px; border-radius:4px; transition:background .3s; }
    .df-strength-label { font-size:11px; font-weight:600; }

    .df-terms { display:flex; align-items:flex-start; gap:9px; margin-bottom:16px; }
    .df-terms-text { font-size:12.5px; color:#64748b; line-height:1.55; }
    .df-terms-link { color:#f97316; cursor:pointer; }

    .df-toast { position:fixed; top:20px; left:50%; transform:translateX(-50%); z-index:99999; animation:df-toast-in .3s ease; padding:11px 22px; border-radius:12px; font-size:13.5px; font-weight:600; box-shadow:0 8px 24px rgba(0,0,0,.10); white-space:nowrap; }
    .df-toast.success { background:#f0fdf4; border:1.5px solid #86efac; color:#15803d; }
    .df-toast.error   { background:#fef2f2; border:1.5px solid #fca5a5; color:#dc2626; }

    .df-shake { animation:df-shake .4s ease; }
    .df-stagger>*:nth-child(1){animation:df-fade-up .4s .04s both}
    .df-stagger>*:nth-child(2){animation:df-fade-up .4s .10s both}
    .df-stagger>*:nth-child(3){animation:df-fade-up .4s .16s both}
    .df-stagger>*:nth-child(4){animation:df-fade-up .4s .22s both}
    .df-stagger>*:nth-child(5){animation:df-fade-up .4s .28s both}
    .df-stagger>*:nth-child(6){animation:df-fade-up .4s .34s both}
    .df-stagger>*:nth-child(7){animation:df-fade-up .4s .40s both}
    .df-stagger>*:nth-child(8){animation:df-fade-up .4s .46s both}
  `;
  document.head.appendChild(el);
};

/* ── Icons ───────────────────────────────────────────────────────── */
const GoogleIcon = () => (
  <svg width="18" height="18" viewBox="0 0 48 48">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.18 1.48-4.97 2.31-8.16 2.31-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
  </svg>
);

const MailIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <rect x="2" y="4" width="20" height="16" rx="2"/><path d="m2 7 10 7 10-7"/>
  </svg>
);

const LockIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>
  </svg>
);

const UserIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7"/>
  </svg>
);

const EyeOpen = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>
  </svg>
);

const EyeClosed = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/>
    <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/>
    <line x1="1" y1="1" x2="23" y2="23"/>
  </svg>
);

const RobotSVG = () => (
  <svg width="22" height="22" viewBox="0 0 32 32" fill="none">
    <rect x="6"  y="11" width="20" height="14" rx="3" fill="#fff" fillOpacity=".95"/>
    <rect x="10" y="14" width="4"  height="4"  rx="1" fill="#f97316"/>
    <rect x="18" y="14" width="4"  height="4"  rx="1" fill="#f97316"/>
    <rect x="12" y="20" width="8"  height="2"  rx="1" fill="#f97316"/>
    <rect x="14" y="7"  width="4"  height="5"  rx="1" fill="#fff" fillOpacity=".95"/>
    <circle cx="16" cy="6" r="2.5" fill="#fff" fillOpacity=".95" stroke="#f97316" strokeWidth="1"/>
    <rect x="2"  y="14" width="3"  height="7"  rx="1.5" fill="#fff" fillOpacity=".95"/>
    <rect x="27" y="14" width="3"  height="7"  rx="1.5" fill="#fff" fillOpacity=".95"/>
    <rect x="10" y="25" width="3"  height="4"  rx="1.5" fill="#fff" fillOpacity=".95"/>
    <rect x="19" y="25" width="3"  height="4"  rx="1.5" fill="#fff" fillOpacity=".95"/>
  </svg>
);

/* ── Sub-components ──────────────────────────────────────────────── */
function FieldError({ msg }) {
  if (!msg) return null;
  return <p className="df-field-err">{msg}</p>;
}

function PasswordInput({ value, onChange, placeholder, hasError, id }) {
  const [show, setShow] = useState(false);
  return (
    <div className="df-input-wrap" style={{ marginBottom: 0 }}>
      <span className="df-input-icon"><LockIcon/></span>
      <input id={id} type={show ? "text" : "password"} value={value}
        onChange={onChange} placeholder={placeholder}
        className={`df-input${hasError ? " error" : ""}`}
        style={{ paddingLeft:38 }}/>
      <button type="button" className="df-input-eye" onClick={() => setShow(s => !s)}>
        {show ? <EyeClosed/> : <EyeOpen/>}
      </button>
    </div>
  );
}

function StrengthBar({ password }) {
  if (!password) return null;
  let score = 0;
  if (password.length >= 8)          score++;
  if (/[A-Z]/.test(password))        score++;
  if (/[0-9]/.test(password))        score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;
  const colors = ["#ef4444","#f97316","#eab308","#22c55e","#16a34a"];
  const labels = ["Too short","Weak","Fair","Good","Strong"];
  return (
    <div className="df-strength">
      <div className="df-strength-bars">
        {[1,2,3,4].map(i => (
          <div key={i} className="df-strength-bar"
            style={{ background: i <= score ? colors[score] : "#e2e8f0" }}/>
        ))}
      </div>
      <span className="df-strength-label" style={{ color: colors[score] }}>{labels[score]}</span>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════
   MAIN COMPONENT
═══════════════════════════════════════════════════════════════════ */
export default function LoginPage() {
  const { login }     = useAuth();
  const navigate      = useNavigate();
  const [tab, setTab] = useState("login");

  const [name,     setName]     = useState("");
  const [email,    setEmail]    = useState("");
  const [password, setPassword] = useState("");
  const [confirm,  setConfirm]  = useState("");
  const [remember, setRemember] = useState(false);
  const [agreed,   setAgreed]   = useState(false);
  const [errors,   setErrors]   = useState({});
  const [loading,  setLoading]  = useState(false);
  const [shake,    setShake]    = useState(false);
  const [toast,    setToast]    = useState(null);
  const timer = useRef(null);

  useEffect(() => { injectStyles(); }, []);

  const showToast = (message, type) => {
    setToast({ message, type });
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), 3500);
  };

  const triggerShake = () => {
    setShake(true);
    setTimeout(() => setShake(false), 500);
  };

  const validate = () => {
    const e = {};
    if (tab === "register" && !name.trim())             e.name     = "Full name is required";
    if (!email.trim())                                   e.email    = "Email is required";
    else if (!/\S+@\S+\.\S+/.test(email))               e.email    = "Enter a valid email";
    if (!password)                                       e.password = "Password is required";
    else if (tab === "register" && password.length < 8)  e.password = "At least 8 characters";
    if (tab === "register" && password !== confirm)      e.confirm  = "Passwords don't match";
    if (tab === "register" && !agreed)                   e.agreed   = "Please accept the terms";
    return e;
  };

  const handleSubmit = async () => {
    const errs = validate();
    if (Object.keys(errs).length) { setErrors(errs); triggerShake(); return; }
    setLoading(true);
    try {
      const r = await fetch(`${API}${tab === "login" ? "/api/auth/login" : "/api/auth/register"}`, {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(tab === "login" ? { email, password } : { name, email, password }),
      });
      const data = await r.json();
      if (!r.ok) { showToast(data.message || "Something went wrong.", "error"); triggerShake(); return; }
      login(data.user);
      showToast(tab === "login" ? "Welcome back!" : "Account created!", "success");
      setTimeout(() => navigate("/", { replace: true }), 900);
    } catch {
      showToast("Server error. Please try again.", "error");
      triggerShake();
    } finally {
      setLoading(false);
    }
  };

  const switchTab = (t) => {
    setTab(t); setErrors({});
    setName(""); setEmail(""); setPassword(""); setConfirm(""); setAgreed(false);
  };

  return (
    <>
      {toast && (
        <div className={`df-toast ${toast.type}`}>
          {toast.type === "success" ? "✓ " : "⚠ "}{toast.message}
        </div>
      )}

      <div className="df-page">
        {/* Logo */}
        <div className="df-logo-row">
          <div className="df-logo-icon"><RobotSVG/></div>
          <span className="df-logo-text">DocFinder</span>
        </div>

        {/* Card */}
        <div className={`df-card df-stagger${shake ? " df-shake" : ""}`}>

          <h2 className="df-card-title">
            {tab === "login" ? "Welcome back" : "Create your account"}
          </h2>
          <p className="df-card-sub">
            {tab === "login" ? "Please sign in to your account" : "Sign up to get started with DocFinder"}
          </p>

          {/* Tabs */}
          <div className="df-tabs">
            <button className={`df-tab${tab === "login" ? " active" : ""}`}
              onClick={() => switchTab("login")}>Sign In</button>
            <button className={`df-tab${tab === "register" ? " active" : ""}`}
              onClick={() => switchTab("register")}>Sign Up</button>
          </div>

          {/* Google */}
          <button className="df-google-btn" onClick={() => { window.location.href = `${API}/api/auth/google`; }}>
            <GoogleIcon/> Continue with Google
          </button>

          {/* Divider */}
          <div className="df-divider">
            <div className="df-divider-line"/>
            <span className="df-divider-text">or {tab === "login" ? "sign in" : "sign up"} with email</span>
            <div className="df-divider-line"/>
          </div>

          {/* Name (register) */}
          {tab === "register" && (
            <>
              <label className="df-label" htmlFor="df-name">Full Name</label>
              <div className="df-input-wrap">
                <span className="df-input-icon"><UserIcon/></span>
                <input id="df-name" type="text" placeholder="Jane Doe" value={name}
                  onChange={e => { setName(e.target.value); setErrors(v => ({...v,name:undefined})); }}
                  className={`df-input${errors.name?" error":""}`}/>
              </div>
              <FieldError msg={errors.name}/>
            </>
          )}

          {/* Email */}
          <label className="df-label" htmlFor="df-email">Email address</label>
          <div className="df-input-wrap">
            <span className="df-input-icon"><MailIcon/></span>
            <input id="df-email" type="email" placeholder="Enter your email" value={email}
              onChange={e => { setEmail(e.target.value); setErrors(v => ({...v,email:undefined})); }}
              onKeyDown={e => e.key === "Enter" && handleSubmit()}
              className={`df-input${errors.email?" error":""}`}/>
          </div>
          <FieldError msg={errors.email}/>

          {/* Password */}
          <label className="df-label" htmlFor="df-password">Password</label>
          <PasswordInput id="df-password"
            value={password} placeholder="Enter your password" hasError={!!errors.password}
            onChange={e => { setPassword(e.target.value); setErrors(v => ({...v,password:undefined})); }}/>
          {tab === "register" && <StrengthBar password={password}/>}
          <FieldError msg={errors.password}/>

          {/* Confirm (register) */}
          {tab === "register" && (
            <>
              <label className="df-label" htmlFor="df-confirm" style={{ marginTop:12 }}>Confirm Password</label>
              <PasswordInput id="df-confirm"
                value={confirm} placeholder="Re-enter your password" hasError={!!errors.confirm}
                onChange={e => { setConfirm(e.target.value); setErrors(v => ({...v,confirm:undefined})); }}/>
              <FieldError msg={errors.confirm}/>
            </>
          )}

          {/* Remember / Forgot (login) */}
          {tab === "login" && (
            <div className="df-remember-row" style={{ marginTop:12 }}>
              <label className="df-remember" onClick={() => setRemember(r => !r)}>
                <div className={`df-checkbox${remember ? " checked" : ""}`}>
                  {remember && <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3.5"><polyline points="20 6 9 17 4 12"/></svg>}
                </div>
                <span className="df-remember-label">Remember me</span>
              </label>
              <button className="df-forgot">Forgot password?</button>
            </div>
          )}

          {/* Terms (register) */}
          {tab === "register" && (
            <>
              <div className="df-terms" style={{ marginTop:14 }}>
                <div className={`df-checkbox${agreed ? " checked" : ""}`}
                  style={{ marginTop:2, cursor:"pointer", flexShrink:0 }}
                  onClick={() => setAgreed(a => !a)}>
                  {agreed && <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3.5"><polyline points="20 6 9 17 4 12"/></svg>}
                </div>
                <p className="df-terms-text">
                  I agree to DocFinder's{" "}
                  <span className="df-terms-link">Terms of Service</span>{" "}
                  and <span className="df-terms-link">Privacy Policy</span>
                </p>
              </div>
              <FieldError msg={errors.agreed}/>
            </>
          )}

          {/* Submit */}
          <button className="df-submit-btn" onClick={handleSubmit} disabled={loading}
            style={{ marginTop: tab === "login" ? 4 : 8 }}>
            {loading
              ? <><span style={{ width:15,height:15,border:"2px solid rgba(255,255,255,.35)",borderTopColor:"#fff",borderRadius:"50%",display:"inline-block",animation:"df-spin .7s linear infinite" }}/> {tab === "login" ? "Signing in…" : "Creating account…"}</>
              : <>{tab === "login" ? "→ Sign in" : "→ Create Account"}</>
            }
          </button>

          {/* Switch */}
          <p className="df-switch">
            {tab === "login" ? "Don't have an account? " : "Already have an account? "}
            <span className="df-switch-link"
              onClick={() => switchTab(tab === "login" ? "register" : "login")}>
              {tab === "login" ? "Join Now" : "Log in"}
            </span>
          </p>
        </div>
      </div>
    </>
  );
}