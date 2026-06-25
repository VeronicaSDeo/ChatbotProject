import React, { useEffect, useState } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { useAuth } from "./context/AuthContext";
import LoginPage from "./pages/LoginPage";
import GoogleAuthSuccess from "./pages/GoogleAuthSuccess";
import Navbar from "./components/Navbar";
import FilterBar from "./components/FilterBar";
import DoctorCard from "./components/DoctorCard";
import Chatbot from "./components/Chatbot";
import { fetchDoctors } from "./api";

/* ── Home page (public — no login required) ─────────────────────── */
const HomePage = () => {
  const { logout } = useAuth();
  const [doctors, setDoctors]                     = useState([]);
  const [search, setSearch]                       = useState("");
  const [selectedSpecialty, setSelectedSpecialty] = useState("");
  const [specialties, setSpecialties]             = useState([]);
  const [loading, setLoading]                     = useState(true);
  const [error, setError]                         = useState("");

  useEffect(() => {
    setLoading(true);
    const params = {};
    if (search)            params.search    = search;
    if (selectedSpecialty) params.specialty = selectedSpecialty;

    fetchDoctors(params)
      .then((r) => {
        const list = r || [];
        setDoctors(list);
        const unique = [...new Set(list.map(d => d.specialty).filter(Boolean))].sort();
        setSpecialties(unique);
        setError("");
      })
      .catch(() => setError("Could not load doctors. Make sure the backend is running."))
      .finally(() => setLoading(false));
  }, [search, selectedSpecialty]);

  return (
    <div style={{ background:"#fef9f5", minHeight:"100vh" }}>
      <Navbar search={search} setSearch={setSearch} onLogout={logout}/>

      {/* ── Hero ── */}
      <div style={styles.hero}>
        <div style={styles.heroInner}>
          <div style={styles.heroBadge}>
            <span style={styles.badgeDot}/>
            Over 50+ Verified Doctors
          </div>
          <h1 style={styles.heroTitle}>
            Find the Right Doctor<br/>
            <span style={styles.heroTitleAccent}>Near You</span>
          </h1>
          <p style={styles.heroSub}>
            One platform connecting you to trusted healthcare professionals.
            <br/>Use our AI chatbot to get instant doctor suggestions based on your symptoms.
          </p>
          <div style={styles.heroStats}>
            <div style={styles.statCard}>
              <span style={styles.statNum}>50+</span>
              <span style={styles.statLabel}>Doctors</span>
            </div>
            <div style={styles.statDivider}/>
            <div style={styles.statCard}>
              <span style={styles.statNum}>20+</span>
              <span style={styles.statLabel}>Specialties</span>
            </div>
            <div style={styles.statDivider}/>
            <div style={styles.statCard}>
              <span style={styles.statNum}>4.8★</span>
              <span style={styles.statLabel}>Avg Rating</span>
            </div>
          </div>
        </div>
      </div>

      {/* ── Filter bar ── */}
      <FilterBar
        specialties={specialties}
        selectedSpecialty={selectedSpecialty}
        setSelectedSpecialty={setSelectedSpecialty}
        total={doctors.length}
      />

      {/* ── Cards grid ── */}
      <div style={styles.main}>
        {loading && (
          <div style={styles.center}>
            <div style={styles.spinner}/>
            <p style={{ color:"#94a3b8", marginTop:12 }}>Loading doctors...</p>
          </div>
        )}
        {error && <div style={styles.errorBox}>⚠️ {error}</div>}
        {!loading && !error && doctors.length === 0 && (
          <div style={styles.center}>
            <div style={{ fontSize:48 }}>🔍</div>
            <p style={{ color:"#64748b", marginTop:10 }}>No doctors found. Try a different search.</p>
          </div>
        )}
        {!loading && !error && doctors.length > 0 && (
          <div style={styles.grid}>
            {doctors.map((doc) => <DoctorCard key={doc._id} doctor={doc}/>)}
          </div>
        )}
      </div>

      <Chatbot/>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
};

/* ── App ────────────────────────────────────────────────────────── */
export default function App() {
  return (
    <Routes>
      {/* Dashboard is public — visible to everyone */}
      <Route path="/"                  element={<HomePage/>}/>

      {/* Auth routes */}
      <Route path="/login"             element={<LoginPage/>}/>
      <Route path="/auth/google/success" element={<GoogleAuthSuccess/>}/>

      {/* Catch-all */}
      <Route path="*" element={<Navigate to="/" replace/>}/>
    </Routes>
  );
}

const styles = {
  hero:            { background:"linear-gradient(160deg,#fff 0%,#fff7ed 100%)",borderBottom:"1px solid #fed7aa",padding:"56px 24px 48px" },
  heroInner:       { maxWidth:700,margin:"0 auto",textAlign:"center" },
  heroBadge:       { display:"inline-flex",alignItems:"center",gap:8,background:"#fff7ed",color:"#c2410c",fontSize:13,fontWeight:600,padding:"6px 16px",borderRadius:20,marginBottom:20,border:"1px solid #fed7aa" },
  badgeDot:        { width:7,height:7,borderRadius:"50%",background:"#f97316",display:"inline-block" },
  heroTitle:       { fontFamily:"'Plus Jakarta Sans',sans-serif",fontSize:"clamp(28px,5vw,46px)",fontWeight:800,color:"#0f172a",lineHeight:1.15,marginBottom:16 },
  heroTitleAccent: { color:"#f97316" },
  heroSub:         { color:"#64748b",fontSize:15,lineHeight:1.75,marginBottom:32 },
  heroStats:       { display:"inline-flex",alignItems:"center",background:"#fff",border:"1px solid #fed7aa",borderRadius:14,padding:"10px 28px",boxShadow:"0 2px 12px rgba(249,115,22,.08)" },
  statCard:        { display:"flex",flexDirection:"column",alignItems:"center",gap:2,padding:"0 20px" },
  statNum:         { color:"#f97316",fontWeight:800,fontSize:22,fontFamily:"'Plus Jakarta Sans',sans-serif" },
  statLabel:       { color:"#94a3b8",fontSize:12,fontWeight:500 },
  statDivider:     { width:1,height:36,background:"#fed7aa" },
  main:            { maxWidth:1280,margin:"0 auto",padding:"32px 24px 100px" },
  grid:            { display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(300px,1fr))",gap:20 },
  center:          { display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",padding:"80px 0",color:"#64748b" },
  spinner:         { width:36,height:36,border:"3px solid #fed7aa",borderTop:"3px solid #f97316",borderRadius:"50%",animation:"spin 0.8s linear infinite" },
  errorBox:        { background:"#fff7ed",color:"#c2410c",borderRadius:10,padding:"16px 20px",fontSize:14,border:"1px solid #fed7aa" },
};