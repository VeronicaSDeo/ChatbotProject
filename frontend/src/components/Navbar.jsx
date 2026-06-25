import React, { useState, useEffect } from "react";
import { Search } from "lucide-react";
import { useAuth } from "../context/AuthContext";

const Navbar = ({ search, setSearch, onLogout }) => {
  const { user } = useAuth();
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);

  useEffect(() => {
    const handler = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener("resize", handler);
    return () => window.removeEventListener("resize", handler);
  }, []);

  return (
    <nav style={styles.nav}>
      <div style={isMobile ? styles.innerMobile : styles.inner}>

        {/* Row 1: Logo + Right side */}
        <div style={styles.row1}>

          {/* Logo */}
          <div style={styles.brand}>
            <svg width="30" height="30" viewBox="0 0 32 32" fill="none">
              <rect x="6"  y="11" width="20" height="14" rx="3"   fill="#f97316"/>
              <rect x="10" y="14" width="4"  height="4"  rx="1"   fill="white"/>
              <rect x="18" y="14" width="4"  height="4"  rx="1"   fill="white"/>
              <rect x="12" y="20" width="8"  height="2"  rx="1"   fill="white"/>
              <rect x="14" y="7"  width="4"  height="5"  rx="1"   fill="#f97316"/>
              <circle cx="16" cy="6" r="2.5" fill="#f97316" stroke="white" strokeWidth="1"/>
              <rect x="2"  y="14" width="3"  height="7"  rx="1.5" fill="#f97316"/>
              <rect x="27" y="14" width="3"  height="7"  rx="1.5" fill="#f97316"/>
              <rect x="10" y="25" width="3"  height="4"  rx="1.5" fill="#f97316"/>
              <rect x="19" y="25" width="3"  height="4"  rx="1.5" fill="#f97316"/>
            </svg>
            <span style={styles.brandText}>DocFinder</span>
          </div>

          {/* Search — desktop only in row 1 */}
          {!isMobile && (
            <div style={styles.searchWrap}>
              <Search size={16} color="#94a3b8" style={styles.searchIcon}/>
              <input
                style={styles.search}
                placeholder="Search doctors, specialties, hospitals..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          )}

          {/* Right side */}
          <div style={styles.right}>
            {user ? (
              <>
                {user.avatar
                  ? <img src={user.avatar} alt={user.name} style={styles.avatar}/>
                  : <div style={styles.avatarFallback}>{user.name?.[0]?.toUpperCase()}</div>
                }
                {!isMobile && (
                  <div style={styles.userInfo}>
                    <div style={styles.userName}>{user.name}</div>
                    <div style={styles.userEmail}>{user.email}</div>
                  </div>
                )}
                {isMobile && (
                  <div style={styles.userNameMobile}>
                    {user.name?.split(" ")[0]}
                  </div>
                )}
                <button
                  style={isMobile ? styles.logoutBtnSmall : styles.logoutBtn}
                  onClick={onLogout}
                >
                  Sign out
                </button>
              </>
            ) : (
              <>
                <a href="/login" style={isMobile ? styles.loginBtnSmall : styles.loginBtn}>
                  Log In
                </a>
                {!isMobile && (
                  <a href="/login" style={styles.joinBtn}>Join Now</a>
                )}
              </>
            )}
          </div>
        </div>

        {/* Row 2 (mobile only): Search bar full width */}
        {isMobile && (
          <div style={styles.row2}>
            <div style={styles.searchWrap}>
              <Search size={15} color="#94a3b8" style={styles.searchIcon}/>
              <input
                style={styles.search}
                placeholder="Search doctors, specialties..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
        )}

      </div>
    </nav>
  );
};

const styles = {
  nav:            { background:"#fff", borderBottom:"1px solid #e2e8f0", position:"sticky", top:0, zIndex:100, boxShadow:"0 1px 4px rgba(0,0,0,.06)" },
  inner:          { maxWidth:1280, margin:"0 auto", padding:"0 24px", height:64, display:"flex", alignItems:"center", gap:24 },
  innerMobile:    { maxWidth:1280, margin:"0 auto", padding:"0 12px", display:"flex", flexDirection:"column" },
  row1:           { display:"flex", alignItems:"center", gap:10, height:54, width:"100%" },
  row2:           { paddingBottom:10, width:"100%" },
  brand:          { display:"flex", alignItems:"center", gap:8, flexShrink:0 },
  brandText:      { fontFamily:"'Plus Jakarta Sans',sans-serif", fontWeight:800, fontSize:19, color:"#f97316" },
  searchWrap:     { flex:1, position:"relative", display:"flex", alignItems:"center" },
  searchIcon:     { position:"absolute", left:12 },
  search:         { width:"100%", border:"1.5px solid #e2e8f0", borderRadius:10, padding:"9px 14px 9px 38px", fontSize:14, fontFamily:"inherit", outline:"none", background:"#f8fafc", transition:"border-color .2s" },
  right:          { display:"flex", alignItems:"center", gap:8, marginLeft:"auto", flexShrink:0 },
  avatar:         { width:32, height:32, borderRadius:"50%", objectFit:"cover", border:"2px solid #fed7aa", flexShrink:0 },
  avatarFallback: { width:32, height:32, borderRadius:"50%", background:"linear-gradient(135deg,#f97316,#ea580c)", color:"#fff", display:"flex", alignItems:"center", justifyContent:"center", fontWeight:700, fontSize:13, border:"2px solid #fed7aa", flexShrink:0 },
  userInfo:       { display:"flex", flexDirection:"column" },
  userName:       { fontSize:13, fontWeight:700, color:"#0f172a", lineHeight:1.3 },
  userEmail:      { fontSize:11, color:"#94a3b8" },
  userNameMobile: { fontSize:12, fontWeight:700, color:"#0f172a", maxWidth:72, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" },
  logoutBtn:      { background:"#fff7ed", border:"1.5px solid #fed7aa", color:"#c2410c", fontSize:12, fontWeight:600, borderRadius:8, padding:"6px 14px", cursor:"pointer", fontFamily:"inherit", whiteSpace:"nowrap" },
  logoutBtnSmall: { background:"#fff7ed", border:"1.5px solid #fed7aa", color:"#c2410c", fontSize:11, fontWeight:600, borderRadius:7, padding:"5px 9px", cursor:"pointer", fontFamily:"inherit", whiteSpace:"nowrap" },
  loginBtn:       { color:"#f97316", fontSize:14, fontWeight:600, textDecoration:"none", border:"1.5px solid #f97316", borderRadius:8, padding:"7px 16px", whiteSpace:"nowrap" },
  loginBtnSmall:  { color:"#f97316", fontSize:12, fontWeight:600, textDecoration:"none", border:"1.5px solid #f97316", borderRadius:7, padding:"5px 10px", whiteSpace:"nowrap" },
  joinBtn:        { background:"linear-gradient(135deg,#f97316,#ea580c)", border:"none", color:"#fff", borderRadius:8, padding:"7px 16px", fontSize:14, fontWeight:600, cursor:"pointer", fontFamily:"inherit", textDecoration:"none", whiteSpace:"nowrap" },
};

export default Navbar;