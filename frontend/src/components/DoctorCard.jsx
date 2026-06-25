import React, { useState } from "react";
import { Star, MapPin, Heart } from "lucide-react";

const DoctorCard = ({ doctor }) => {
  const [liked, setLiked] = useState(false);

  const initials = doctor.name
    .replace("Dr. ", "")
    .split(" ").slice(0,2).map(n => n[0]).join("");

  return (
    <div
      style={s.card}
      onMouseEnter={e => {
        e.currentTarget.style.boxShadow = "0 8px 32px rgba(249,115,22,.14), 0 2px 8px rgba(0,0,0,.08)";
        e.currentTarget.style.transform = "translateY(-3px)";
      }}
      onMouseLeave={e => {
        e.currentTarget.style.boxShadow = s.card.boxShadow;
        e.currentTarget.style.transform = "none";
      }}
    >
      {/* Discount badge */}
      {doctor.discountPercent > 0 && (
        <div style={s.discountBadge}>{doctor.discountPercent}% OFF</div>
      )}

      {/* Wishlist heart */}
      <button
        style={s.heartBtn}
        onClick={e => { e.stopPropagation(); setLiked(l => !l); }}
        aria-label="Save"
      >
        <Heart
          size={18}
          fill={liked ? "#f97316" : "none"}
          color={liked ? "#f97316" : "#cbd5e1"}
          style={{ transition:"all .2s" }}
        />
      </button>

      {/* Logo / Avatar area — white bg, centred like Health Card */}
      <div style={s.logoArea}>
        <div style={s.avatarCircle}>{initials}</div>
        <span style={s.specialtyEmoji}>{doctor.specialtyIcon}</span>
      </div>

      {/* Category tags */}
      <div style={s.tagRow}>
        <span style={s.categoryTag}>{doctor.specialty}</span>
        {doctor.location && <span style={s.locationTag}>• {doctor.location}</span>}
        {doctor.city && <span style={s.locationTag}>• {doctor.city}</span>}
      </div>

      {/* Name */}
      <div style={s.name}>{doctor.name}</div>

      {/* Star rating */}
      <div style={s.ratingRow}>
        {[1,2,3,4,5].map(star => (
          <Star
            key={star}
            size={13}
            fill={star <= Math.round(doctor.rating) ? "#f59e0b" : "none"}
            color="#f59e0b"
          />
        ))}
        <span style={s.ratingNum}>{doctor.rating}</span>
        <span style={s.ratingCount}>({doctor.totalReviews})</span>
      </div>

      {/* Bullet services — exactly like Health Card */}
      <ul style={s.services}>
        {doctor.services.slice(0,3).map((sv,i) => (
          <li key={i} style={s.serviceItem}>• {sv}</li>
        ))}
        {doctor.services.length > 3 && (
          <li style={{ ...s.serviceItem, color:"#f97316", fontWeight:600 }}>
            + {doctor.services.length - 3} more
          </li>
        )}
      </ul>

      <div style={s.divider}/>

      {/* Hospital & experience strip */}
      <div style={s.strip}>
        <MapPin size={11} color="#94a3b8"/>
        <span style={s.stripText}>{doctor.hospital}</span>
        <span style={s.expDot}/>
        <span style={s.stripText}>{doctor.experience} yrs exp</span>
      </div>
    </div>
  );
};

const s = {
  card: {
    background:"#fff",
    borderRadius:14,
    overflow:"hidden",
    border:"1px solid #f1f5f9",
    boxShadow:"0 1px 4px rgba(0,0,0,.06), 0 4px 14px rgba(0,0,0,.04)",
    position:"relative",
    transition:"box-shadow .22s, transform .22s",
    display:"flex", flexDirection:"column",
    cursor:"default",
  },

  /* Badges */
  discountBadge: {
    position:"absolute", top:12, left:12, zIndex:2,
    background:"#f97316", color:"#fff",
    fontSize:11, fontWeight:700,
    padding:"3px 9px", borderRadius:20,
  },
  heartBtn: {
    position:"absolute", top:10, right:10, zIndex:2,
    background:"rgba(255,255,255,.85)",
    border:"1px solid #e2e8f0",
    borderRadius:"50%", width:32, height:32,
    display:"flex", alignItems:"center", justifyContent:"center",
    cursor:"pointer", backdropFilter:"blur(4px)",
  },

  /* Logo area */
  logoArea: {
    background:"#fafafa",
    borderBottom:"1px solid #f1f5f9",
    height:140,
    display:"flex", alignItems:"center", justifyContent:"center",
    position:"relative",
  },
  avatarCircle: {
    width:80, height:80, borderRadius:"50%",
    background:"linear-gradient(135deg,#f97316,#ea580c)",
    color:"#fff", fontWeight:800, fontSize:26,
    display:"flex", alignItems:"center", justifyContent:"center",
    fontFamily:"'Plus Jakarta Sans',sans-serif",
    boxShadow:"0 4px 16px rgba(249,115,22,.3)",
  },
  specialtyEmoji: {
    position:"absolute", bottom:10, right:14,
    fontSize:26,
    filter:"drop-shadow(0 1px 2px rgba(0,0,0,.1))",
  },

  /* Below logo */
  tagRow: {
    display:"flex", alignItems:"center", gap:4,
    padding:"12px 16px 4px",
  },
  categoryTag: {
    color:"#f97316", fontSize:12, fontWeight:600,
    fontFamily:"'Plus Jakarta Sans',sans-serif",
  },
  locationTag: { color:"#94a3b8", fontSize:12 },

  name: {
    padding:"2px 16px 4px",
    fontFamily:"'Plus Jakarta Sans',sans-serif",
    fontWeight:800, fontSize:16, color:"#0f172a",
  },

  ratingRow: {
    padding:"0 16px 8px",
    display:"flex", alignItems:"center", gap:2,
  },
  ratingNum: { fontSize:12, fontWeight:700, color:"#0f172a", marginLeft:4 },
  ratingCount: { fontSize:11, color:"#94a3b8" },

  /* Services bullet list */
  services: {
    listStyle:"none", padding:"0 16px 14px",
    margin:0,
  },
  serviceItem: {
    fontSize:12, color:"#475569", lineHeight:1.8,
  },

  divider: { height:1, background:"#f8fafc", margin:"0 16px" },

  /* Hospital strip */
  strip: {
    background:"#fafafa",
    borderTop:"1px solid #f1f5f9",
    padding:"10px 16px",
    display:"flex", alignItems:"center", gap:5,
  },
  stripText: { fontSize:11, color:"#94a3b8" },
  expDot: {
    width:3, height:3, borderRadius:"50%",
    background:"#cbd5e1", flexShrink:0,
  },
};

export default DoctorCard;