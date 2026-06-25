import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

// API base has NO trailing /api — e.g. http://localhost:5000
const API = import.meta.env.VITE_API_URL || "http://localhost:5000";

const injectStyles = () => {
  if (document.getElementById("__df_gas_styles")) return;
  const el = document.createElement("style");
  el.id = "__df_gas_styles";
  el.textContent = `
    @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&display=swap');
    html,body{margin:0;padding:0;height:100%;overflow:hidden;}
    .__dfgas *{font-family:'DM Sans',sans-serif;box-sizing:border-box;}
    @keyframes dfgas-spin    {to{transform:rotate(360deg)}}
    @keyframes dfgas-pop     {from{opacity:0;transform:scale(.94) translateY(14px)}to{opacity:1;transform:scale(1) translateY(0)}}
    @keyframes dfgas-fade-up {from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:translateY(0)}}
    @keyframes dfgas-blob    {0%,100%{border-radius:60% 40% 55% 45%/50% 60% 40% 50%}33%{border-radius:40% 60% 45% 55%/60% 40% 60% 40%}66%{border-radius:55% 45% 60% 40%/40% 55% 45% 60%}}
    @keyframes dfgas-dot     {0%,80%,100%{transform:translateY(0);opacity:.4}40%{transform:translateY(-7px);opacity:1}}
    .dfgas-blob{animation:dfgas-blob 12s ease-in-out infinite;will-change:border-radius;}
    .__dfgas,.__dfgas *{scrollbar-width:none;-ms-overflow-style:none;}
    .__dfgas ::-webkit-scrollbar{display:none;}
  `;
  document.head.appendChild(el);
};

function Shell({ children }) {
  return (
    <div className="__dfgas" style={{
      height:"100vh", overflow:"hidden", display:"flex", alignItems:"center", justifyContent:"center",
      background:"linear-gradient(145deg,#fff7ed 0%,#fef3e8 60%,#fff7ed 100%)", position:"relative",
    }}>
      <div className="dfgas-blob" style={{ position:"fixed", top:"-12%", right:"-10%", width:340, height:340, background:"rgba(249,115,22,.08)", pointerEvents:"none" }}/>
      <div className="dfgas-blob" style={{ position:"fixed", bottom:"-10%", left:"-8%", width:260, height:260, background:"rgba(234,88,12,.06)", pointerEvents:"none", animationDelay:"5s" }}/>
      <div style={{ position:"relative", zIndex:1 }}>{children}</div>
    </div>
  );
}

export default function GoogleAuthSuccess() {
  const { login }  = useAuth();
  const navigate   = useNavigate();
  const [error, setError] = useState("");
  const ran = useRef(false);

  useEffect(() => {
    injectStyles();
    if (ran.current) return;
    ran.current = true;

    // Backend sets httpOnly cookie then redirects here.
    // Call /api/auth/me to load the user into context.
    fetch(`${API}/api/auth/me`, { credentials: "include" })
      .then(r => r.ok ? r.json() : Promise.reject())
      .then(data => {
        login(data.user);
        setTimeout(() => navigate("/", { replace: true }), 1000);
      })
      .catch(() => {
        setError("Google sign-in failed. Please try again.");
      });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (error) {
    return (
      <Shell>
        <div style={{
          background:"#fff", borderRadius:20, padding:"44px 48px", textAlign:"center",
          boxShadow:"0 24px 80px rgba(249,115,22,.14),0 0 0 1px rgba(249,115,22,.08)",
          maxWidth:380, width:"90%", animation:"dfgas-pop .4s cubic-bezier(.22,1,.36,1) both",
        }}>
          <div style={{ width:64, height:64, borderRadius:"50%", background:"linear-gradient(135deg,#FEE2E2,#FECACA)", display:"flex", alignItems:"center", justifyContent:"center", margin:"0 auto 18px", fontSize:30 }}>⚠</div>
          <h2 style={{ fontSize:20, fontWeight:700, color:"#0f172a", marginBottom:8 }}>Sign-In Failed</h2>
          <p style={{ fontSize:13, color:"#6b7280", lineHeight:1.65, marginBottom:26 }}>{error}</p>
          <div style={{ display:"flex", gap:10, justifyContent:"center" }}>
            <button onClick={() => navigate("/login")}
              style={{ padding:"10px 20px", background:"#fff7ed", color:"#f97316", border:"1.5px solid #fed7aa", borderRadius:9, fontSize:13.5, fontWeight:600, cursor:"pointer", fontFamily:"inherit" }}>
              ← Login
            </button>
          </div>
        </div>
      </Shell>
    );
  }

  return (
    <Shell>
      <div style={{
        background:"#fff", borderRadius:20, padding:"44px 52px", textAlign:"center",
        boxShadow:"0 24px 80px rgba(249,115,22,.14),0 0 0 1px rgba(249,115,22,.08)",
        animation:"dfgas-pop .45s cubic-bezier(.22,1,.36,1) both", minWidth:300,
      }}>
        <div style={{ position:"relative", width:60, height:60, margin:"0 auto 22px" }}>
          <div style={{ width:60, height:60, border:"2.5px solid #fed7aa", borderTopColor:"#f97316", borderRadius:"50%", animation:"dfgas-spin .85s linear infinite" }}/>
          <div style={{ position:"absolute", inset:0, display:"flex", alignItems:"center", justifyContent:"center" }}>
            <svg width="26" height="26" viewBox="0 0 48 48">
              <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34.5 6.5 29.5 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.6-.4-3.9z"/>
              <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.5 16 19 13 24 13c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34.5 6.5 29.5 4 24 4 16.3 4 9.7 8.5 6.3 14.7z"/>
              <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.3 35.3 26.8 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.6 39.4 16.3 44 24 44z"/>
              <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.3 4.1-4.2 5.4l6.2 5.2C41.3 35.1 44 30 44 24c0-1.3-.1-2.6-.4-3.9z"/>
            </svg>
          </div>
        </div>
        <p style={{ fontSize:16, color:"#0f172a", fontWeight:700, margin:"0 0 5px", animation:"dfgas-fade-up .4s .15s cubic-bezier(.22,1,.36,1) both" }}>
          Signing you in with Google
        </p>
        <p style={{ fontSize:13, color:"#6b7280", margin:"0 0 20px", fontWeight:400, animation:"dfgas-fade-up .4s .25s cubic-bezier(.22,1,.36,1) both" }}>
          Verifying your account…
        </p>
        <div style={{ display:"flex", justifyContent:"center", gap:6 }}>
          {[0,1,2].map(i => (
            <div key={i} style={{ width:7, height:7, borderRadius:"50%", background:"#f97316", animation:"dfgas-dot 1.2s ease-in-out infinite", animationDelay:`${i * 0.18}s` }}/>
          ))}
        </div>
      </div>
    </Shell>
  );
}