import React, { useState, useRef, useEffect, useMemo } from "react";
import { X, Send, Loader, User, Star, MapPin, Calendar, XCircle, Download, ChevronLeft, RefreshCw } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { sendChat, bookAppointment, fetchAppointments, rescheduleAppointment, cancelAppointment } from "../api";

const SESSION_ID = "session_" + Date.now();
const MORNING_SLOTS = ["9:00 AM","9:30 AM","10:00 AM","10:30 AM","11:00 AM","11:30 AM"];
const EVENING_SLOTS = ["5:00 PM","5:30 PM","6:00 PM","6:30 PM"];
const MONTH_NAMES   = ["January","February","March","April","May","June","July","August","September","October","November","December"];
const DAY_LABELS    = ["Su","Mo","Tu","We","Th","Fr","Sa"];

/* ── helpers ─────────────────────────────────────────────────────────────── */
function buildCalendarGrid(today) {
  const year = today.getFullYear(), month = today.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const grid = []; let week = Array(firstDay).fill(null);
  for (let d = 1; d <= daysInMonth; d++) {
    week.push(new Date(year, month, d));
    if (week.length === 7) { grid.push(week); week = []; }
  }
  if (week.length) { while (week.length < 7) week.push(null); grid.push(week); }
  return grid;
}

function parseApptDate(date, time) {
  if (!date || !time) return null;
  const [year, month, day] = date.split("-").map(Number);
  const m = time.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!m) return null;
  let h = parseInt(m[1]); const min = parseInt(m[2]); const p = m[3].toUpperCase();
  if (p === "PM" && h !== 12) h += 12;
  if (p === "AM" && h === 12) h = 0;
  return new Date(year, month - 1, day, h, min, 0);
}

function isUpcoming(date, time) {
  const apptDate = parseApptDate(date, time);
  if (!apptDate) return false;
  return new Date() < apptDate;
}

function canModify(date, time) {
  const apptDate = parseApptDate(date, time);
  if (!apptDate) return false;
  return new Date() <= new Date(apptDate.getTime() - 60 * 60 * 1000);
}

function buildConflictMessage(conflict) {
  if (canModify(conflict.date, conflict.time)) {
    return `You already have an appointment with ${conflict.doctorName} on ${conflict.date} at ${conflict.time}. Please cancel or reschedule that one before booking this slot.`;
  }
  return `You already have an appointment with ${conflict.doctorName} on ${conflict.date} at ${conflict.time} — and it's now within 1 hour of that time, so it can no longer be cancelled or rescheduled. Please choose a different time slot instead.`;
}

function downloadReceipt(appt) {
  const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Appointment Receipt</title>
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  body{font-family:'Segoe UI',Arial,sans-serif;background:#f8fafc;display:flex;justify-content:center;padding:40px 20px;min-height:100vh}
  .receipt{background:#fff;max-width:520px;width:100%;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,.1)}
  .hdr{background:linear-gradient(135deg,#f97316,#ea580c);padding:28px;color:#fff}
  .hdr-icon{font-size:30px;margin-bottom:8px}
  .hdr h1{font-size:20px;font-weight:700;margin-bottom:4px}
  .bid{font-size:11px;opacity:.8}
  .sec{padding:20px 24px}
  .sec-title{font-size:10px;font-weight:700;color:#94a3b8;text-transform:uppercase;letter-spacing:.05em;margin-bottom:12px}
  .row{display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid #f1f5f9}
  .row:last-child{border-bottom:none}
  .lbl{font-size:12px;color:#64748b}
  .val{font-size:12px;font-weight:600;color:#0f172a}
  .badge{background:#dcfce7;color:#15803d;font-size:10px;font-weight:700;padding:2px 8px;border-radius:20px}
  .divider{height:1px;background:#f1f5f9;margin:0 24px}
  .footer{padding:16px 24px;background:#fafafa}
  .footer p{font-size:11px;color:#94a3b8;line-height:1.7}
  .wm{text-align:center;padding:12px;font-size:10px;color:#cbd5e1}
  @media print{body{background:#fff;padding:0}.receipt{box-shadow:none}}
</style></head><body>
<div class="receipt">
  <div class="hdr">
    <div class="hdr-icon">✅</div>
    <h1>Appointment Confirmed</h1>
    <div class="bid">Booking ID: ${appt.appointmentId || appt._id}</div>
  </div>
  <div class="sec">
    <div class="sec-title">Patient Information</div>
    ${appt.patientName   ? `<div class="row"><span class="lbl">Name</span><span class="val">${appt.patientName}</span></div>` : ""}
    ${appt.patientAge    ? `<div class="row"><span class="lbl">Age</span><span class="val">${appt.patientAge} years</span></div>` : ""}
    ${appt.patientGender ? `<div class="row"><span class="lbl">Gender</span><span class="val">${appt.patientGender}</span></div>` : ""}
    ${appt.patientEmail  ? `<div class="row"><span class="lbl">Email</span><span class="val">${appt.patientEmail}</span></div>` : ""}
  </div>
  <div class="divider"></div>
  <div class="sec">
    <div class="sec-title">Appointment Details</div>
    ${appt.doctorName ? `<div class="row"><span class="lbl">Doctor</span><span class="val">${appt.doctorName}</span></div>` : ""}
    ${appt.specialty  ? `<div class="row"><span class="lbl">Specialty</span><span class="val">${appt.specialty}</span></div>` : ""}
    ${appt.date       ? `<div class="row"><span class="lbl">Date</span><span class="val">${appt.date}</span></div>` : ""}
    ${appt.time       ? `<div class="row"><span class="lbl">Time</span><span class="val">${appt.time}</span></div>` : ""}
    <div class="row"><span class="lbl">Status</span><span class="val"><span class="badge">Confirmed</span></span></div>
  </div>
  <div class="divider"></div>
  <div class="footer"><p>📋 Please arrive 10 minutes early and carry a valid government-issued ID.<br>Generated by DocFinder AI.</p></div>
  <div class="wm">DocFinder AI · Your Trusted Health Partner</div>
</div>
</body></html>`;
  const blob = new Blob([html], { type: "text/html" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = `appointment-${appt.appointmentId || appt._id}.html`;
  a.click(); URL.revokeObjectURL(url);
}

/* ── RobotIcon ───────────────────────────────────────────────────────────── */
const RobotIcon = ({ size=22, color="#f97316" }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
    <rect x="6" y="11" width="20" height="14" rx="3" fill={color} fillOpacity=".95"/>
    <rect x="10" y="14" width="4" height="4" rx="1" fill="#fff"/>
    <rect x="18" y="14" width="4" height="4" rx="1" fill="#fff"/>
    <rect x="12" y="20" width="8" height="2" rx="1" fill="#fff"/>
    <rect x="14" y="7" width="4" height="5" rx="1" fill={color} fillOpacity=".95"/>
    <circle cx="16" cy="6" r="2.5" fill={color} fillOpacity=".95" stroke="#fff" strokeWidth="1"/>
    <rect x="2" y="14" width="3" height="7" rx="1.5" fill={color} fillOpacity=".95"/>
    <rect x="27" y="14" width="3" height="7" rx="1.5" fill={color} fillOpacity=".95"/>
    <rect x="10" y="25" width="3" height="4" rx="1.5" fill={color} fillOpacity=".95"/>
    <rect x="19" y="25" width="3" height="4" rx="1.5" fill={color} fillOpacity=".95"/>
  </svg>
);

/* ── AppointmentPicker ───────────────────────────────────────────────────── */
const AppointmentPicker = ({ doctorName, onConfirm, onCancel }) => {
  const today = useMemo(()=>{ const d=new Date(); d.setHours(0,0,0,0); return d; },[]);
  const maxDate = useMemo(()=>{ const d=new Date(today); d.setDate(d.getDate()+2); return d; },[today]);
  const calendarGrid = useMemo(()=>buildCalendarGrid(today),[today]);
  const nowMinutes = useMemo(()=>{ const n=new Date(); return n.getHours()*60+n.getMinutes(); },[]);
  const [selectedDate, setSelectedDate] = useState(null);
  const [selectedTime, setSelectedTime] = useState(null);
  const isSameDay = (a,b)=>a&&b&&a.toDateString()===b.toDateString();
  const isAvailable = (date)=>{
    if (!date) return false;
    const d=new Date(date); d.setHours(0,0,0,0); return d>=today&&d<=maxDate;
  };
  const parseSlotMin = (t)=>{
    const m=t.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i); if(!m) return null;
    let h=parseInt(m[1]); const min=parseInt(m[2]); const p=m[3].toUpperCase();
    if(p==="PM"&&h!==12)h+=12; if(p==="AM"&&h===12)h=0; return h*60+min;
  };
  const isPast=(t)=>{ if(!selectedDate||!isSameDay(selectedDate,today)) return false; const s=parseSlotMin(t); return s!==null&&s<=nowMinutes; };
  return (
    <div style={ps.wrap}>
      <div style={ps.doctorRow}>
        <div style={ps.doctorDot}/>
        <span style={ps.doctorName}>{doctorName||"Doctor"}</span>
        {onCancel&&<button onClick={onCancel} style={ps.xBtn}><X size={13}/></button>}
      </div>
      <div style={ps.calSection}>
        <div style={ps.sectionLabel}>{MONTH_NAMES[today.getMonth()]} {today.getFullYear()}<span style={ps.availNote}> · next 2 days only</span></div>
        <div style={ps.calGrid}>
          {DAY_LABELS.map(d=><div key={d} style={ps.dayLabel}>{d}</div>)}
          {calendarGrid.flat().map((date,i)=>{
            const avail=isAvailable(date); const sel=isSameDay(date,selectedDate); const isToday=date&&isSameDay(date,today);
            return <div key={i} onClick={()=>{ if(!date||!avail)return; const d=new Date(date); d.setHours(0,0,0,0); setSelectedDate(d); setSelectedTime(null); }}
              style={{...ps.dayCell,cursor:!date?"default":avail?"pointer":"not-allowed",background:sel?"#f97316":isToday?"#fff7ed":"transparent",color:sel?"#fff":!date?"transparent":!avail?"#cbd5e1":"#0f172a",fontWeight:isToday||sel?600:400,opacity:!date?0:!avail?0.4:1,border:isToday&&!sel?"1.5px solid #fed7aa":"1.5px solid transparent"}}>
              {date?date.getDate():""}</div>;
          })}
        </div>
      </div>
      {selectedDate&&(
        <div style={ps.slotSection}>
          <div style={ps.sectionLabel}>Morning <span style={ps.slotRange}>9:00 AM – 12:00 PM</span></div>
          <div style={ps.slotGrid}>
            {MORNING_SLOTS.map(t=><button key={t} onClick={()=>!isPast(t)&&setSelectedTime(t)} disabled={isPast(t)}
              style={{...ps.slot,...(selectedTime===t?ps.slotActive:{}),...(isPast(t)?ps.slotPast:{})}}>{t}</button>)}
          </div>
          <div style={{...ps.sectionLabel,marginTop:8}}>Evening <span style={ps.slotRange}>5:00 PM – 7:00 PM</span></div>
          <div style={ps.slotGrid}>
            {EVENING_SLOTS.map(t=><button key={t} onClick={()=>!isPast(t)&&setSelectedTime(t)} disabled={isPast(t)}
              style={{...ps.slot,...(selectedTime===t?ps.slotActive:{}),...(isPast(t)?ps.slotPast:{})}}>{t}</button>)}
          </div>
        </div>
      )}
      <button disabled={!selectedDate||!selectedTime}
        onClick={()=>{ if(!selectedDate||!selectedTime)return; onConfirm({ date:`${selectedDate.getFullYear()}-${String(selectedDate.getMonth()+1).padStart(2,"0")}-${String(selectedDate.getDate()).padStart(2,"0")}`, time:selectedTime, label:`${selectedDate.toLocaleDateString("en-IN",{weekday:"short",month:"short",day:"numeric"})} at ${selectedTime}` }); }}
        style={{...ps.confirmBtn,background:selectedDate&&selectedTime?"#f97316":"#f1f5f9",color:selectedDate&&selectedTime?"#fff":"#94a3b8",cursor:selectedDate&&selectedTime?"pointer":"not-allowed"}}>
        {selectedDate&&selectedTime?`✓ Confirm — ${selectedDate.toLocaleDateString("en-IN",{weekday:"short",month:"short",day:"numeric"})} at ${selectedTime}`:"Select a date and time above"}
      </button>
    </div>
  );
};
const ps={
  wrap:{background:"#fff",border:"1.5px solid #fed7aa",borderRadius:14,padding:12,marginBottom:4,maxWidth:"100%"},
  doctorRow:{display:"flex",alignItems:"center",gap:7,marginBottom:12},
  doctorDot:{width:7,height:7,borderRadius:"50%",background:"#22c55e",flexShrink:0},
  doctorName:{fontSize:12,fontWeight:700,color:"#0f172a",fontFamily:"'Plus Jakarta Sans',sans-serif",flex:1},
  xBtn:{background:"none",border:"none",cursor:"pointer",color:"#94a3b8",padding:2,display:"flex"},
  calSection:{marginBottom:12},
  sectionLabel:{fontSize:10,fontWeight:600,color:"#64748b",marginBottom:6},
  availNote:{fontWeight:400,color:"#f97316"},
  calGrid:{display:"grid",gridTemplateColumns:"repeat(7,1fr)",gap:2,textAlign:"center"},
  dayLabel:{fontSize:9,color:"#94a3b8",padding:"2px 0",fontWeight:600},
  dayCell:{padding:"5px 0",fontSize:11,borderRadius:6,transition:"background .12s",userSelect:"none"},
  slotSection:{borderTop:"1px solid #f1f5f9",paddingTop:10,marginBottom:10},
  slotRange:{fontWeight:400,color:"#94a3b8",fontSize:9,marginLeft:3},
  slotGrid:{display:"flex",flexWrap:"wrap",gap:4,marginTop:5},
  slot:{fontSize:10,padding:"4px 8px",borderRadius:6,border:"1.5px solid #e2e8f0",background:"#fafafa",color:"#334155",cursor:"pointer",fontFamily:"inherit",transition:"all .12s"},
  slotActive:{borderColor:"#f97316",background:"#fff7ed",color:"#f97316",fontWeight:600},
  slotPast:{opacity:0.3,cursor:"not-allowed",textDecoration:"line-through"},
  confirmBtn:{width:"100%",padding:"9px 0",borderRadius:9,border:"none",fontSize:11,fontWeight:600,fontFamily:"inherit",transition:"background .15s"},
};

/* ── PatientDetailsForm ──────────────────────────────────────────────────── */
const PatientDetailsForm = ({ doctorName, date, time, defaultEmail, onSubmit, loading }) => {
  const [name,   setName]   = useState("");
  const [age,    setAge]    = useState("");
  const [gender, setGender] = useState("");
  const [email,  setEmail]  = useState(defaultEmail || "");
  const [error,  setError]  = useState("");

  const handleSubmit = () => {
    if (!name.trim())                               return setError("Please enter your full name.");
    if (!age || isNaN(age) || age < 1 || age > 110) return setError("Please enter a valid age (1–110).");
    if (!gender)                                    return setError("Please select your gender.");
    if (!email || !email.includes("@"))             return setError("Please enter a valid email address.");
    setError("");
    onSubmit({ name: name.trim(), age: parseInt(age), gender, email: email.trim() });
  };

  return (
    <div style={pf.wrap}>
      <div style={pf.header}>
        <div style={pf.headerIcon}>📋</div>
        <div>
          <div style={pf.title}>Patient Details</div>
          <div style={pf.sub}>{doctorName} · {date} at {time}</div>
        </div>
      </div>
      <div style={pf.field}>
        <div style={pf.label}>Full Name</div>
        <input style={pf.input} placeholder="Enter your full name" value={name} onChange={e=>setName(e.target.value)}/>
      </div>
      <div style={pf.row2}>
        <div style={{flex:1}}>
          <div style={pf.label}>Age</div>
          <input
            style={pf.input}
            type="number"
            placeholder="e.g. 35"
            min="1"
            max="110"
            value={age}
            onChange={e => { if (e.target.value.length <= 3) setAge(e.target.value); }}
            onBlur={e => { const v=parseInt(e.target.value); if(v>110) setAge("110"); if(v<1&&e.target.value!=="") setAge("1"); }}
          />
        </div>
        <div style={{flex:1}}>
          <div style={pf.label}>Gender</div>
          <div style={pf.genderRow}>
            {["Male","Female","Other"].map(g=>(
              <button key={g} onClick={()=>setGender(g)}
                style={{...pf.genderBtn,...(gender===g?pf.genderActive:{})}}>{g}</button>
            ))}
          </div>
        </div>
      </div>
      <div style={pf.field}>
        <div style={pf.label}>Email for confirmation</div>
        <input style={pf.input} type="email" placeholder="your@email.com" value={email} onChange={e=>setEmail(e.target.value)}/>
      </div>
      {error && <div style={pf.error}>{error}</div>}
      <button style={{...pf.submitBtn,opacity:loading?0.6:1,cursor:loading?"not-allowed":"pointer"}}
        onClick={handleSubmit} disabled={loading}>
        {loading ? "Booking…" : "Confirm Appointment →"}
      </button>
    </div>
  );
};
const pf={
  wrap:{background:"#fff",border:"1.5px solid #fed7aa",borderRadius:14,padding:14,maxWidth:"100%"},
  header:{display:"flex",alignItems:"flex-start",gap:10,marginBottom:14},
  headerIcon:{fontSize:22,lineHeight:1},
  title:{fontSize:13,fontWeight:700,color:"#0f172a",fontFamily:"'Plus Jakarta Sans',sans-serif",marginBottom:2},
  sub:{fontSize:10,color:"#64748b"},
  field:{marginBottom:10},
  row2:{display:"flex",gap:10,marginBottom:10},
  label:{fontSize:10,fontWeight:600,color:"#64748b",marginBottom:4},
  input:{width:"100%",boxSizing:"border-box",border:"1.5px solid #e2e8f0",borderRadius:8,padding:"7px 10px",fontSize:12,fontFamily:"inherit",color:"#0f172a",outline:"none",background:"#fafafa",transition:"border-color .15s"},
  genderRow:{display:"flex",gap:4},
  genderBtn:{flex:1,padding:"6px 0",fontSize:10,fontWeight:600,borderRadius:7,border:"1.5px solid #e2e8f0",background:"#fafafa",color:"#475569",cursor:"pointer",fontFamily:"inherit",transition:"all .12s"},
  genderActive:{borderColor:"#f97316",background:"#fff7ed",color:"#f97316"},
  error:{fontSize:10,color:"#ef4444",marginBottom:8,background:"#fef2f2",padding:"6px 10px",borderRadius:7},
  submitBtn:{width:"100%",padding:"10px 0",background:"linear-gradient(135deg,#f97316,#ea580c)",border:"none",color:"#fff",borderRadius:9,fontSize:12,fontWeight:700,cursor:"pointer",fontFamily:"inherit",transition:"opacity .15s"},
};

/* ── AppointmentCard ─────────────────────────────────────────────────────── */
const AppointmentCard = ({ appointmentId, patientName, patientAge, patientGender, patientEmail,
  specialty, doctorName, date: initDate, time: initTime, initialStatus="confirmed", compact=false, checkConflict }) => {
  const [status,      setStatus]      = useState(initialStatus);
  const [currentDate, setCurrentDate] = useState(initDate);
  const [currentTime, setCurrentTime] = useState(initTime);
  const [showPicker,  setShowPicker]  = useState(false);
  const [showCancel,  setShowCancel]  = useState(false);
  const [actionLoad,  setActionLoad]  = useState(false);
  const [feedback,    setFeedback]    = useState(null);

  const modifiable = canModify(currentDate, currentTime) && status !== "cancelled";

  const handleReschedule = async ({ date, time }) => {
    setActionLoad(true); setShowPicker(false); setFeedback(null);
    try {
      if (checkConflict) {
        const conflict = await checkConflict(date, time, appointmentId);
        if (conflict) {
          setFeedback({ ok:false, msg: buildConflictMessage(conflict) });
          return;
        }
      }
      await rescheduleAppointment(appointmentId, date, time);
      setCurrentDate(date); setCurrentTime(time); setStatus("rescheduled");
      setFeedback({ ok:true, msg:`Successfully rescheduled to ${date} at ${time}.` });
    } catch(e) { setFeedback({ ok:false, msg:e.message }); }
    finally { setActionLoad(false); }
  };

  const handleCancel = async () => {
    setActionLoad(true); setShowCancel(false); setFeedback(null);
    try {
      await cancelAppointment(appointmentId);
      setStatus("cancelled");
      setFeedback({ ok:true, msg:"Appointment cancelled successfully." });
    } catch(e) { setFeedback({ ok:false, msg:e.message }); }
    finally { setActionLoad(false); }
  };

  const statusColor = status==="cancelled"?"#ef4444":status==="rescheduled"?"#f97316":"#22c55e";
  const statusLabel = status==="cancelled"?"Cancelled":status==="rescheduled"?"Rescheduled":"Confirmed";

  return (
    <div style={{...ac.card, ...(compact ? ac.cardCompact : {})}}>
      <div style={ac.topRow}>
        <div style={{...ac.iconCircle,background:statusColor}}>{status==="cancelled"?"✕":"✓"}</div>
        <div style={{flex:1}}>
          <div style={ac.title}>{doctorName}</div>
          <div style={ac.meta}>{specialty} · {currentDate} at {currentTime}</div>
        </div>
        <span style={{...ac.pill,background:statusColor+"22",color:statusColor}}>{statusLabel}</span>
      </div>

      {!compact && (
        <div style={ac.grid}>
          {patientName   && <><span style={ac.lbl}>Patient</span><span style={ac.val}>{patientName}{patientAge?`, ${patientAge}y`:""}{patientGender?` · ${patientGender}`:""}</span></>}
          {currentDate   && <><span style={ac.lbl}>Date</span><span style={ac.val}>{currentDate}</span></>}
          {currentTime   && <><span style={ac.lbl}>Time</span><span style={ac.val}>{currentTime}</span></>}
        </div>
      )}

      {feedback && (
        <div style={{...ac.feedback,background:feedback.ok?"#f0fdf4":"#fef2f2",color:feedback.ok?"#15803d":"#b91c1c",border:`1px solid ${feedback.ok?"#86efac":"#fca5a5"}`}}>
          {feedback.msg}
        </div>
      )}

      {modifiable && !showPicker && !showCancel && !actionLoad && (
        <div style={ac.btnRow}>
          <button style={ac.reschedBtn} onClick={()=>{ setShowPicker(true); setShowCancel(false); setFeedback(null); }}>
            <Calendar size={11} style={{marginRight:4}}/>Reschedule
          </button>
          <button style={ac.cancelBtn} onClick={()=>{ setShowCancel(true); setShowPicker(false); setFeedback(null); }}>
            <XCircle size={11} style={{marginRight:4}}/>Cancel
          </button>
        </div>
      )}

      {status !== "cancelled" && (
        <button style={ac.dlBtn} onClick={()=>downloadReceipt({ appointmentId, patientName, patientAge, patientGender, patientEmail, doctorName, specialty, date:currentDate, time:currentTime })}>
          <Download size={11} style={{marginRight:4}}/>Download Receipt
        </button>
      )}

      {actionLoad && (
        <div style={{display:"flex",alignItems:"center",gap:5,marginTop:8,color:"#64748b",fontSize:11}}>
          <Loader size={11} color="#f97316" style={{animation:"spin 1s linear infinite"}}/>Processing…
        </div>
      )}

      {showCancel && (
        <div style={ac.confirmBox}>
          <div style={ac.confirmText}>Are you sure you want to cancel this appointment?</div>
          <div style={{display:"flex",gap:7,marginTop:8}}>
            <button style={ac.confirmYes} onClick={handleCancel}>Yes, Cancel</button>
            <button style={ac.confirmNo}  onClick={()=>setShowCancel(false)}>Keep it</button>
          </div>
        </div>
      )}

      {showPicker && (
        <div style={{marginTop:10}}>
          <AppointmentPicker doctorName={doctorName} onConfirm={handleReschedule} onCancel={()=>setShowPicker(false)}/>
        </div>
      )}
    </div>
  );
};
const ac={
  card:{background:"#f0fdf4",border:"1.5px solid #86efac",borderRadius:12,padding:12,marginBottom:8},
  cardCompact:{padding:10},
  topRow:{display:"flex",alignItems:"flex-start",gap:8,marginBottom:6},
  iconCircle:{width:24,height:24,borderRadius:"50%",flexShrink:0,color:"#fff",display:"flex",alignItems:"center",justifyContent:"center",fontWeight:700,fontSize:11},
  title:{fontWeight:700,fontSize:12,color:"#15803d"},
  meta:{fontSize:10,color:"#166534",marginTop:1},
  pill:{fontSize:9,fontWeight:700,padding:"2px 7px",borderRadius:20,flexShrink:0},
  grid:{display:"grid",gridTemplateColumns:"auto 1fr",gap:"2px 10px",marginBottom:7},
  lbl:{fontSize:10,color:"#94a3b8"},
  val:{fontSize:10,color:"#166534",fontWeight:600},
  feedback:{fontSize:10,borderRadius:7,padding:"6px 9px",marginBottom:7},
  btnRow:{display:"flex",gap:6,marginBottom:6},
  reschedBtn:{flex:1,display:"flex",alignItems:"center",justifyContent:"center",background:"#f97316",border:"none",color:"#fff",fontSize:10,fontWeight:600,borderRadius:7,padding:"6px 0",cursor:"pointer",fontFamily:"inherit"},
  cancelBtn:{flex:1,display:"flex",alignItems:"center",justifyContent:"center",background:"#fff",border:"1.5px solid #fca5a5",color:"#ef4444",fontSize:10,fontWeight:600,borderRadius:7,padding:"6px 0",cursor:"pointer",fontFamily:"inherit"},
  dlBtn:{width:"100%",display:"flex",alignItems:"center",justifyContent:"center",background:"#f8fafc",border:"1.5px solid #e2e8f0",color:"#475569",fontSize:10,fontWeight:600,borderRadius:7,padding:"6px 0",cursor:"pointer",fontFamily:"inherit",marginBottom:6},
  confirmBox:{background:"#fef2f2",border:"1px solid #fca5a5",borderRadius:9,padding:10,marginTop:8},
  confirmText:{fontSize:11,color:"#b91c1c",fontWeight:500},
  confirmYes:{background:"#ef4444",border:"none",color:"#fff",fontSize:10,fontWeight:600,borderRadius:7,padding:"5px 12px",cursor:"pointer",fontFamily:"inherit"},
  confirmNo:{background:"#fff",border:"1.5px solid #e2e8f0",color:"#64748b",fontSize:10,fontWeight:500,borderRadius:7,padding:"5px 12px",cursor:"pointer",fontFamily:"inherit"},
};

/* ── CityPicker ──────────────────────────────────────────────────────────── */
const CityPicker = ({ cities=[], specialty, onSelect }) => {
  const [search, setSearch] = useState("");
  const filtered = cities.filter(c=>c.toLowerCase().includes(search.toLowerCase()));
  return (
    <div style={cp.wrap}>
      <div style={cp.header}>
        <span style={{fontSize:18}}>📍</span>
        <div>
          <div style={cp.title}>Select your city</div>
          {specialty&&<div style={cp.sub}>Finding <strong>{specialty}</strong> doctors near you</div>}
        </div>
      </div>
      {cities.length>6&&<input style={cp.searchInput} placeholder="Search city…" value={search} onChange={e=>setSearch(e.target.value)} autoFocus/>}
      <div style={cp.grid}>
        {filtered.length>0?filtered.map(city=>(
          <button key={city} style={cp.cityBtn} className="city-btn-hover" onClick={()=>onSelect(city)}>{city}</button>
        )):<div style={{fontSize:11,color:"#94a3b8"}}>No cities found</div>}
      </div>
    </div>
  );
};
const cp={
  wrap:{background:"#fff",border:"1.5px solid #fed7aa",borderRadius:14,padding:12,maxWidth:"100%"},
  header:{display:"flex",alignItems:"flex-start",gap:8,marginBottom:12},
  title:{fontSize:12,fontWeight:700,color:"#0f172a",fontFamily:"'Plus Jakarta Sans',sans-serif",marginBottom:2},
  sub:{fontSize:10,color:"#64748b"},
  searchInput:{width:"100%",boxSizing:"border-box",border:"1.5px solid #e2e8f0",borderRadius:8,padding:"6px 10px",fontSize:11,fontFamily:"inherit",color:"#0f172a",marginBottom:10,outline:"none",background:"#fafafa"},
  grid:{display:"flex",flexWrap:"wrap",gap:6},
  cityBtn:{background:"#fff7ed",border:"1.5px solid #fed7aa",color:"#c2410c",fontSize:11,fontWeight:600,borderRadius:20,padding:"5px 12px",cursor:"pointer",fontFamily:"inherit",transition:"all .15s"},
};

/* ── MiniDoctorCard ──────────────────────────────────────────────────────── */
const MiniDoctorCard = ({ doc, onBook }) => (
  <div style={s.miniCard} className="mini-card-hover">
    <div style={s.miniHeader}>
      <div style={s.miniAvatar}>{doc.name.replace("Dr. ","").split(" ").slice(0,2).map(n=>n[0]).join("")}</div>
      <div style={{flex:1,minWidth:0}}>
        <div style={s.miniName}>{doc.name}</div>
        <div style={s.miniSubRow}>
          <span style={s.miniSpec}>{doc.specialty}</span>
          {doc.hospital&&<><span style={s.miniDot}/><span style={s.miniHosp}>{doc.hospital}</span></>}
        </div>
      </div>
      <div style={s.miniExp}>{doc.experience}y exp</div>
    </div>
    {doc.rating>0&&(
      <div style={s.miniRatingRow}>
        {[1,2,3,4,5].map(st=><Star key={st} size={9} fill={st<=Math.round(doc.rating)?"#f59e0b":"none"} color="#f59e0b"/>)}
        <span style={s.miniRatingNum}>{doc.rating}</span>
        {doc.totalReviews>0&&<span style={s.miniRatingCount}>({doc.totalReviews})</span>}
      </div>
    )}
    {doc.services?.length>0&&(
      <ul style={s.miniServices}>
        {doc.services.slice(0,3).map((sv,i)=><li key={i} style={s.miniServiceItem}>• {sv}</li>)}
      </ul>
    )}
    <div style={s.miniFooter}>
      <div>
        <span style={s.miniFee}>₹{doc.consultationFee||doc.fee}</span>
        {doc.discountPercent>0&&<span style={s.miniFeeOld}>₹{Math.round((doc.consultationFee||doc.fee)/(1-doc.discountPercent/100))}</span>}
      </div>
      <span style={s.miniLoc}><MapPin size={9} color="#94a3b8" style={{marginRight:2,verticalAlign:-1}}/>{doc.location||doc.city}</span>
    </div>
    {onBook&&doc.available&&(
      <button style={s.bookBtn} className="book-btn-hover" onClick={()=>onBook(doc)}>Book Appointment →</button>
    )}
  </div>
);

/* ── LoginPrompt ─────────────────────────────────────────────────────────── */
const LoginPrompt = ({ onLogin }) => (
  <div style={s.loginPrompt}>
    <div style={{fontSize:22,marginBottom:6}}>🔐</div>
    <div style={s.loginPromptTitle}>Sign in to continue</div>
    <div style={s.loginPromptSub}>You need to be logged in to book and manage appointments.</div>
    <button style={s.loginPromptBtn} onClick={onLogin}>Sign In / Create Account →</button>
  </div>
);

/* ── AppointmentListMessage ──────────────────────────────────────────────── */
const AppointmentListMessage = ({ modifiable, locked, onSelect }) => {
  const all = [
    ...modifiable.map(a => ({ ...a, _locked: false })),
    ...locked.map(a => ({ ...a, _locked: true })),
  ];

  if (!all.length) return (
    <div style={al.wrap}>
      <div style={{fontSize:28,marginBottom:6}}>📭</div>
      <div style={al.empty}>No upcoming appointments found.</div>
      <div style={al.emptySub}>Book your first appointment by describing your symptoms!</div>
    </div>
  );

  return (
    <div style={al.wrap}>
      <div style={al.label}>
        {modifiable.length} appointment{modifiable.length !== 1 ? "s" : ""} you can manage
        {locked.length > 0 && (
          <span style={al.lockedBadge}>{" "}· {locked.length} within 1-hr window</span>
        )}
      </div>

      {locked.length > 0 && (
        <div style={al.lockedNotice}>
          ⏰ {locked.length} appointment{locked.length !== 1 ? "s are" : " is"} within 1 hour of their scheduled time and can no longer be changed.
        </div>
      )}

      {all.map((appt, i) => {
        const statusColor =
          appt.status === "cancelled"    ? "#ef4444" :
          appt.status === "rescheduled"  ? "#f97316" : "#22c55e";
        const statusLabel =
          appt.status === "cancelled"   ? "Cancelled" :
          appt.status === "rescheduled" ? "Rescheduled" : "Confirmed";

        return (
          <div
            key={appt._id}
            style={al.item}
            className="appt-list-item"
            onClick={() => onSelect(appt)}
          >
            <div style={{...al.itemNum, background: appt._locked ? "#94a3b8" : "#f97316"}}>{i + 1}</div>
            <div style={{ flex: 1 }}>
              <div style={al.itemDoc}>{appt.doctorName}</div>
              <div style={al.itemMeta}>{appt.specialty} · {appt.date} at {appt.time}</div>
            </div>
            <div style={{ display:"flex", flexDirection:"column", alignItems:"flex-end", gap:3 }}>
              <span style={{ ...al.itemPill, background: statusColor + "22", color: statusColor }}>
                {statusLabel}
              </span>
              <span style={{ ...al.tapHint, color: appt._locked ? "#94a3b8" : "#f97316" }}>
                {appt._locked ? "tap to view →" : "tap to manage →"}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
};
const al={
  wrap:{background:"#fff",border:"1.5px solid #e2e8f0",borderRadius:12,padding:10,maxWidth:"100%"},
  label:{fontSize:10,fontWeight:700,color:"#94a3b8",marginBottom:8,textTransform:"uppercase",letterSpacing:".04em"},
  lockedBadge:{color:"#92400e",fontWeight:700},
  lockedNotice:{
    fontSize:10,color:"#92400e",background:"#fffbeb",border:"1px solid #fde68a",
    borderRadius:7,padding:"7px 10px",marginBottom:10,lineHeight:1.5,
  },
  empty:{fontSize:13,fontWeight:700,color:"#0f172a",marginBottom:4},
  emptySub:{fontSize:11,color:"#94a3b8"},
  item:{display:"flex",alignItems:"center",gap:8,padding:"8px 6px",borderRadius:8,cursor:"pointer",transition:"background .12s",marginBottom:4,border:"1px solid #f1f5f9"},
  itemNum:{width:20,height:20,borderRadius:"50%",background:"#f97316",color:"#fff",fontSize:10,fontWeight:700,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0},
  itemDoc:{fontSize:11,fontWeight:700,color:"#0f172a"},
  itemMeta:{fontSize:10,color:"#64748b",marginTop:1},
  itemPill:{fontSize:9,fontWeight:700,padding:"2px 6px",borderRadius:20},
  tapHint:{fontSize:9,color:"#f97316",fontWeight:600},
};

/* ══════════════════════════════════════════════════════════════════════════
   Main Chatbot
══════════════════════════════════════════════════════════════════════════ */
const Chatbot = () => {
  const { user }  = useAuth();
  const navigate  = useNavigate();

  const [open, setOpen]         = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput]       = useState("");
  const [loading, setLoading]   = useState(false);
  const [formLoading, setFormLoading] = useState(false);
  const [myAppts, setMyAppts]   = useState([]);
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 540);

  const [ctx, setCtx] = useState({
    history:[], lastSpecialty:null, lastDoctorName:null,
    lastDate:null, lastTime:null, patientEmail:null,
    lastCity:null, awaitingEmail:false, enteringEmail:false, showPicker:false,
  });

  const bottomRef = useRef(null);
  const inputRef  = useRef(null);
  const sessionIdRef = useRef(0);

  const ctxRef = useRef(ctx);
  useEffect(() => { ctxRef.current = ctx; }, [ctx]);

  // Initial greeting on open
  useEffect(()=>{
    if (open && messages.length === 0) {
      const greeting = user
        ? `👋 Hi ${user.name?.split(" ")[0]}! How can I help you today? You can describe your symptoms, ask about doctors, or say something like "show my appointments".`
        : `👋 Hello! I'm DocFinder AI. Describe your symptoms and I'll find the best doctors for you!`;
      setMessages([{ role:"assistant", type:"text", content: greeting }]);
    }
  }, [open]);

  useEffect(()=>{ const h=()=>setIsMobile(window.innerWidth<=540); window.addEventListener("resize",h); return()=>window.removeEventListener("resize",h); },[]);
  useEffect(()=>{ bottomRef.current?.scrollIntoView({ behavior:"smooth" }); },[messages, open]);
  useEffect(()=>{ if (open) setTimeout(()=>inputRef.current?.focus(),100); },[open]);

  /* ── load appointments ───────────────────────────────────────────────── */
  const loadMyAppointments = async () => {
    if (!user?.email) return [];
    try {
      const data = await fetchAppointments(user.email);
      setMyAppts(data);
      return data;
    } catch { return []; }
  };

  /* ── conflict check ──────────────────────────────────────────────────── */
  const checkTimeConflict = async (date, time, excludeId = null) => {
    if (!user?.email) return null;
    try {
      const appts = await fetchAppointments(user.email);
      setMyAppts(appts);
      return appts.find(a =>
        a._id !== excludeId &&
        a.status !== "cancelled" &&
        a.date === date &&
        a.time === time
      ) || null;
    } catch {
      return null;
    }
  };

  /* ── detect appointment intent ───────────────────────────────────────── */
  const isAppointmentQuery = (text) => {
    const t = text.toLowerCase();
    return t.includes("appointment") || t.includes("booking") || t.includes("cancel") ||
           t.includes("reschedule") || t.includes("appoint") || t.includes("meri booking") ||
           t.includes("mere appointment") || t.includes("show my") || t.includes("my appointments") ||
           t.includes("appointments dikhao") || t.includes("appointments dikha");
  };

  /* ── detect greetings ────────────────────────────────────────────────── */
  const isGreeting = (text) => {
    return /^(hi+|hello+|hey+|helo|good\s*(morning|evening|afternoon|night)|howdy|sup|what'?s up|namaste|hii+|helloo+)[\s!?.]*$/i.test(text.trim());
  };

  /* ── detect off-topic / chitchat ─────────────────────────────────────── */
  // Returns true for messages that are clearly NOT medical / booking related
  const isOffTopic = (text) => {
    const t = text.toLowerCase().trim();
    // Short single-word or non-medical responses mid-flow (nope, ok, sure, thanks, etc.)
    // should still go through n8n so AI can reply naturally
    return false; // Keep n8n in the loop; off-topic handling is done by the AI's OTHER intent
  };

  /* ── detect if bot just asked for a city ─────────────────────────────── */
  const botJustAskedForCity = (msgs) => {
    const last = [...msgs].reverse().find(m => m.role === "assistant" && m.type === "text");
    if (!last) return false;
    const txt = last.content.toLowerCase();
    return txt.includes("which city") ||
           txt.includes("city are you") ||
           txt.includes("what city") ||
           txt.includes("tell me your city") ||
           txt.includes("your location") ||
           txt.includes("city you are in") ||
           txt.includes("city you're in");
  };

  /* ── looks like a bare city name ─────────────────────────────────────── */
  const looksLikeCity = (text) => {
    const t = text.trim();
    return (
      t.split(/\s+/).length <= 3 &&
      !t.includes("?") &&
      !t.toLowerCase().includes("book") &&
      !t.toLowerCase().includes("doctor") &&
      !t.toLowerCase().includes("appointment") &&
      t.length >= 2
    );
  };

  /* ── handle appointment query ────────────────────────────────────────── */
  const handleAppointmentQuery = async (text) => {
    if (!user) {
      setMessages(p=>[...p,{ role:"assistant", type:"login" }]);
      return;
    }

    const mySession = sessionIdRef.current;
    setLoading(true);

    const appts = await loadMyAppointments();
    if (mySession !== sessionIdRef.current) return;

    const nonCancelled = appts.filter(a => a.status !== "cancelled");
    const cancelled    = appts.filter(a => a.status === "cancelled");
    const upcomingAll  = nonCancelled.filter(a => isUpcoming(a.date, a.time));
    const pastAll      = nonCancelled.filter(a => !isUpcoming(a.date, a.time));
    const manageable   = upcomingAll.filter(a => canModify(a.date, a.time));
    const locked       = upcomingAll.filter(a => !canModify(a.date, a.time));

    const buildFallbackMessage = () => {
      if (appts.length === 0)
        return "You don't have any appointments yet. Would you like me to help you find a doctor?";
      if (upcomingAll.length === 0 && pastAll.length > 0)
        return "You have no upcoming appointments — your previous appointments have already passed. Would you like to book a new one?";
      if (upcomingAll.length === 0 && pastAll.length === 0)
        return "All your appointments have been cancelled. Would you like to book a new one?";
      if (manageable.length > 0 && locked.length === 0)
        return `You have ${manageable.length} upcoming appointment${manageable.length !== 1 ? "s" : ""} that you can reschedule or cancel — see below.`;
      if (manageable.length > 0 && locked.length > 0)
        return `You have ${manageable.length} appointment${manageable.length !== 1 ? "s" : ""} you can still manage, and ${locked.length} more within the 1-hour window that can no longer be changed.`;
      if (manageable.length === 0 && locked.length > 0)
        return `Your upcoming appointment${locked.length !== 1 ? "s are" : " is"} within 1 hour of the scheduled time and can no longer be rescheduled or cancelled.`;
      return "Would you like to book a new appointment?";
    };

    let aiMessage;
    try {
      const history = messages.filter(m=>m.type==="text").map(m=>({ role:m.role, content:m.content }));
      const data = await sendChat(text, history, {
        sessionId:            SESSION_ID,
        lastSpecialty:        ctx.lastSpecialty,
        lastDoctorName:       ctx.lastDoctorName,
        lastDate:             ctx.lastDate,
        lastTime:             ctx.lastTime,
        lastCity:             ctx.lastCity,
        patientEmail:         ctx.patientEmail || user?.email,
        apptTotalCount:       appts.length,
        apptUpcomingCount:    upcomingAll.length,
        apptManageableCount:  manageable.length,
        apptLockedCount:      locked.length,
        apptPastCount:        pastAll.length,
        apptCancelledCount:   cancelled.length,
      });
      if (mySession !== sessionIdRef.current) return;
      aiMessage = data?.message;
    } catch {
      if (mySession !== sessionIdRef.current) return;
      aiMessage = null;
    }

    const apptConfusedPattern = /missing|could you confirm|please confirm|confirm the doctor|confirm.*date|confirm.*time|confirm.*email|i need (more|some)|what (doctor|date|time)|which doctor/i;
    if (!aiMessage || aiMessage.trim().length === 0 || apptConfusedPattern.test(aiMessage)) {
      aiMessage = buildFallbackMessage();
    }

    setLoading(false);

    const msgs = [{ role: "assistant", type: "text", content: aiMessage }];

    if (manageable.length > 0 || locked.length > 0) {
      msgs.push({
        role: "assistant",
        type: "appointmentList",
        modifiable: manageable,
        locked: locked,
      });
    }

    setMessages(p => [...p, ...msgs]);
  };

  /* ── user selects appointment from list ──────────────────────────────── */
  const handleAppointmentSelect = (appt) => {
    setMessages((p) => [
      ...p,
      {
        role: "assistant",
        type: "text",
        content: `Here's your appointment with ${appt.doctorName}.${
          canModify(appt.date, appt.time) && appt.status !== "cancelled"
            ? " You can reschedule or cancel it below:"
            : ""
        }`,
      },
      {
        role: "assistant",
        type: "appointment",
        appointmentId: appt._id,
        patientName: appt.patientName,
        patientAge: appt.patientAge,
        patientGender: appt.patientGender,
        patientEmail: appt.patientEmail,
        specialty: appt.specialty,
        doctorName: appt.doctorName,
        date: appt.date,
        time: appt.time,
        initialStatus: appt.status,
      },
    ]);
  };

  /* ── chat helpers ────────────────────────────────────────────────────── */
  const showLoginPrompt = () => setMessages(p=>[...p,{ role:"assistant", type:"login" }]);

  const handleCitySelect = (city) => {
    setMessages(p => {
      const filtered = p.filter(m => m.type !== "cityPicker");
      return [...filtered, { role:"user", type:"text", content: city }];
    });

    const currentCtx = ctxRef.current;
    const newCtx = { ...currentCtx, lastCity: city };
    setCtx(newCtx);

    const specialty = currentCtx.lastSpecialty;
    const explicitMsg = specialty
      ? `Show me ${specialty} doctors in ${city}`
      : `Show me doctors in ${city}`;

    sendWithText(explicitMsg, { overrideCity: city, forceFetchDoctors: true });
  };

  const handleBookDoctor = (doc) => {
    if (!user) { showLoginPrompt(); return; }
    const docName   = typeof doc==="string" ? doc : doc.name;
    const docSpec   = typeof doc==="object" ? (doc.specialty || null) : null;
    setMessages(p=>[...p,
      { role:"user",      type:"text",   content:`Book appointment with ${docName}` },
      { role:"assistant", type:"text",   content:`Great! Please select a date and time for your appointment with ${docName}.` },
      { role:"assistant", type:"picker", doctorName:docName },
    ]);
    setCtx(c=>({
      ...c,
      lastDoctorName: docName,
      lastSpecialty:  docSpec || c.lastSpecialty,
      showPicker:     true,
      awaitingEmail:  false,
      lastDate:       null,
      lastTime:       null,
    }));
  };

  const handlePickerConfirm = ({ date, time, label }) => {
    setMessages(p=>[...p,
      { role:"user",      type:"text",       content:label },
      { role:"assistant", type:"patientForm", doctorName:ctx.lastDoctorName, date, time },
    ]);
    // FIX: clear showPicker so input is unblocked after picker is used
    setCtx(c=>({ ...c, showPicker:false, lastDate:date, lastTime:time }));
  };

  const handlePatientFormSubmit = async ({ name, age, gender, email }, doctorName, date, time) => {
    const mySession = sessionIdRef.current;
    setFormLoading(true);

    const conflict = await checkTimeConflict(date, time);
    if (mySession !== sessionIdRef.current) return;
    if (conflict) {
      setFormLoading(false);
      setMessages(p=>[...p,{
        role:"assistant", type:"text",
        content:`⚠️ ${buildConflictMessage(conflict)}`,
      }]);
      return;
    }

    try {
      const data = await bookAppointment({
        sessionId:     SESSION_ID,
        patientName:   name,
        patientAge:    age,
        patientGender: gender,
        patientEmail:  email,
        doctorName,
        specialty:     ctx.lastSpecialty,
        date,
        time,
      });
      if (mySession !== sessionIdRef.current) return;
      const appt = data.appointment;
      setMessages(p=>[...p,{
        role:"assistant", type:"appointment",
        appointmentId: appt._id,
        patientName:   appt.patientName,   patientAge:    appt.patientAge,
        patientGender: appt.patientGender, patientEmail:  appt.patientEmail,
        specialty:     appt.specialty,     doctorName:    appt.doctorName,
        date:          appt.date,          time:          appt.time,
      }]);
      setCtx(c=>({ ...c, patientEmail:email, lastDate:date, lastTime:time }));
    } catch(e) {
      if (mySession !== sessionIdRef.current) return;
      setMessages(p=>[...p,{ role:"assistant", type:"text", content:`❌ ${e.message}` }]);
    } finally {
      if (mySession === sessionIdRef.current) setFormLoading(false);
    }
  };

  /* ── sendWithText ────────────────────────────────────────────────────── */
  const sendWithText = async (text, opts={}) => {
    const mySession = sessionIdRef.current;
    setLoading(true);
    const { overrideDate, overrideTime, overrideCity, forceFetchDoctors } = opts;

    const currentCtx = ctxRef.current;

    // FIX: detect greeting BEFORE building payload
    const greeting = isGreeting(text);

    const effectiveCity      = overrideCity     || currentCtx.lastCity;
    const effectiveSpecialty = currentCtx.lastSpecialty;
    const effectiveDoctor    = currentCtx.lastDoctorName;

    // Greetings and off-topic messages must NEVER trigger doctor fetching
    const expectingDoctors = !greeting && (forceFetchDoctors || !!(
      effectiveCity && effectiveSpecialty && !effectiveDoctor
    ));

    try {
      const history = messages.filter(m=>m.type==="text").map(m=>({ role:m.role, content:m.content }));
      const data = await sendChat(text, history, {
        sessionId:      SESSION_ID,
        // FIX: don't carry ANY booking context on greetings — prevents n8n
        // returning EMAIL/CONFIRM/DATE intent instead of a proper hello
        lastSpecialty:  greeting ? null : effectiveSpecialty,
        lastDoctorName: greeting ? null : effectiveDoctor,
        lastDate:       greeting ? null : (overrideDate || currentCtx.lastDate),
        lastTime:       greeting ? null : (overrideTime || currentCtx.lastTime),
        lastCity:       greeting ? null : effectiveCity,
        patientEmail:   greeting ? null : (currentCtx.patientEmail || user?.email),
        fetchDoctors:   expectingDoctors,
      });
      if (mySession !== sessionIdRef.current) return;

      const hasDoctors = Array.isArray(data.doctors) && data.doctors.length > 0;

      // confusedPattern only suppresses when we expected doctors but got a confused reply
      // Greetings and OTHER intents always pass through so AI's natural reply is shown
      const confusedPattern = /missing|could you confirm|please confirm|confirm the doctor|confirm.*date|confirm.*time|confirm.*email|i need (more|some)|what (doctor|date|time)|which doctor/i;

      const showAiMessage =
        data.message &&
        data.message.trim().length > 0 &&
        !(hasDoctors && !greeting && confusedPattern.test(data.message)) &&
        !(expectingDoctors && !greeting && confusedPattern.test(data.message));

      if (showAiMessage)
        setMessages(p=>[...p,{ role:"assistant", type:"text", content:data.message }]);

      if (data.showCityPicker && data.cities?.length > 0)
        setMessages(p=>[...p,{ role:"assistant", type:"cityPicker", cities:data.cities, specialty:data.specialty }]);

      // FIX: only render doctors if this was NOT a greeting
      if (hasDoctors && !greeting)
        setMessages(p=>[...p,{ role:"assistant", type:"doctors", doctors:data.doctors }]);

      if (data.appointmentId)
        setMessages(p=>[...p,{ role:"assistant", type:"appointment",
          appointmentId:data.appointmentId, specialty:data.specialty, doctorName:data.doctorName,
          date:overrideDate||currentCtx.lastDate, time:overrideTime||currentCtx.lastTime }]);

      if (data.showPicker)
        setMessages(p=>[...p,{ role:"assistant", type:"picker", doctorName:data.doctorName||currentCtx.lastDoctorName }]);

      if (expectingDoctors && !hasDoctors && !data.showCityPicker && !data.showPicker && !data.appointmentId) {
        const city = effectiveCity;
        const specialty = data.specialty || effectiveSpecialty;
        if (!showAiMessage) {
          setMessages(p=>[...p,{
            role:"assistant", type:"text",
            content:`Got it — searching for ${specialty || "doctors"} in ${city}. Please try "Show me available doctors" if the list doesn't appear.`,
          }]);
        }
      }

      setCtx(c=>({
        ...c,
        history:        data.history || c.history,
        // FIX: don't overwrite specialty/city/doctor context on greetings
        lastSpecialty:  greeting ? c.lastSpecialty  : (data.specialty    || c.lastSpecialty),
        lastDoctorName: greeting ? c.lastDoctorName : (data.doctorName   || c.lastDoctorName),
        lastDate:       data.date         || overrideDate || c.lastDate,
        lastTime:       data.time         || overrideTime || c.lastTime,
        lastCity:       greeting ? c.lastCity       : (data.city || effectiveCity || c.lastCity),
        patientEmail:   data.patientEmail || c.patientEmail || user?.email,
        awaitingEmail:  data.emailPrompt  || false,
        enteringEmail:  false,
        // FIX: only set showPicker from n8n response if not a greeting
        // Also: don't lock input permanently — picker shown as message is enough
        showPicker: greeting ? false : (data.showPicker || false),
      }));
    } catch {
      if (mySession !== sessionIdRef.current) return;
      setMessages(p=>[...p,{ role:"assistant", type:"text", content:"⚠️ Couldn't reach the AI agent. Please make sure n8n is running." }]);
    } finally {
      if (mySession === sessionIdRef.current) setLoading(false);
    }
  };

  /* ── handleSend ──────────────────────────────────────────────────────── */
  const handleSend = async () => {
    const text = input.trim();
    if (!text || loading) return;  // FIX: removed ctx.showPicker from block condition
    setInput("");

    // FIX: greetings bypass appointment check entirely
    if (!isGreeting(text) && isAppointmentQuery(text)) {
      setMessages(p=>[...p,{ role:"user", type:"text", content:text }]);
      await handleAppointmentQuery(text);
      return;
    }

    if (!user && !isGreeting(text) && (text.toLowerCase().includes("book") || text.toLowerCase().includes("appointment"))) {
      setMessages(p=>[...p,{ role:"user", type:"text", content:text }]);
      showLoginPrompt();
      return;
    }

    setMessages(p => {
      const userMsgAdded = [...p, { role:"user", type:"text", content:text }];

      if (
        !isGreeting(text) &&
        ctx.lastSpecialty &&
        !ctx.lastCity &&
        !ctx.lastDoctorName &&
        botJustAskedForCity(p) &&
        looksLikeCity(text)
      ) {
        setTimeout(() => handleCitySelect(text), 0);
        return userMsgAdded;
      }

      setTimeout(() => sendWithText(text), 0);
      return userMsgAdded;
    });
  };

  /* ── handleQuickSend ─────────────────────────────────────────────────── */
  const handleQuickSend = async (text) => {
    if (loading) return;

    if (!isGreeting(text) && isAppointmentQuery(text)) {
      setMessages(p=>[...p,{ role:"user", type:"text", content:text }]);
      await handleAppointmentQuery(text);
      return;
    }

    setMessages(p=>[...p,{ role:"user", type:"text", content:text }]);

    const forceFetchDoctors =
      text.toLowerCase().includes("show me") ||
      text.toLowerCase().includes("available doctors");

    await sendWithText(text, { forceFetchDoctors });
  };

  const resetChat = () => {
    sessionIdRef.current += 1;
    const greeting = user
      ? `👋 Hi ${user.name?.split(" ")[0]}! How can I help you today?`
      : `👋 Hello! Describe your symptoms and I'll find the best doctors for you!`;
    setMessages([{ role:"assistant", type:"text", content: greeting }]);
    setCtx({ history:[], lastSpecialty:null, lastDoctorName:null, lastDate:null, lastTime:null, patientEmail:null, lastCity:null, awaitingEmail:false, enteringEmail:false, showPicker:false });
    setInput("");
    setLoading(false);
    setFormLoading(false);
  };

  const handleClose = () => {
    sessionIdRef.current += 1;
    setOpen(false);
    setMessages([]);
    setCtx({ history:[], lastSpecialty:null, lastDoctorName:null, lastDate:null, lastTime:null, patientEmail:null, lastCity:null, awaitingEmail:false, enteringEmail:false, showPicker:false });
    setInput("");
    setLoading(false);
    setFormLoading(false);
  };

  const quickOptions = user
    ? ["I have fever", "Chest pain", "My appointments", "Book a doctor"]
    : ["I have fever", "Chest pain", "Headache", "Eye problem"];

  // FIX: input only disabled while loading — showPicker no longer locks it
  const placeholder = loading ? "Please wait…" : "Type a message…";
  const inputDisabled = loading;

  const windowStyle = isMobile
    ? { position:"fixed",bottom:78,right:12,zIndex:2000,width:320,height:500,background:"#fef9f5",borderRadius:20,border:"1.5px solid #fed7aa",boxShadow:"0 8px 40px rgba(0,0,0,.22)",display:"flex",flexDirection:"column",overflow:"hidden" }
    : { position:"fixed",bottom:88,right:24,zIndex:2000,width:400,height:600,background:"#fef9f5",borderRadius:20,border:"1.5px solid #fed7aa",boxShadow:"0 8px 40px rgba(0,0,0,.18),0 2px 12px rgba(249,115,22,.12)",display:"flex",flexDirection:"column",overflow:"hidden" };

  return (
    <>
      <style>{`
        @keyframes floatUpDown{0%,100%{transform:translateY(0)}50%{transform:translateY(-8px)}}
        @keyframes chatSlideUp{from{opacity:0;transform:translateY(24px) scale(.97)}to{opacity:1;transform:translateY(0) scale(1)}}
        @keyframes spin{to{transform:rotate(360deg)}}
        @keyframes msgSlide{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}
        .chatbot-fab{animation:floatUpDown 2.6s ease-in-out infinite}
        .chatbot-window{animation:chatSlideUp .22s cubic-bezier(.16,1,.3,1)}
        .msg-in{animation:msgSlide .16s ease}
        .chatbot-input:focus{outline:none;border-color:#f97316!important;box-shadow:0 0 0 3px rgba(249,115,22,.12)!important}
        .chatbot-input:disabled{opacity:.5;cursor:not-allowed}
        .send-btn:not(:disabled):hover{background:#ea580c!important}
        .quick-btn:hover{background:#fff7ed!important;border-color:#f97316!important;color:#f97316!important}
        .mini-card-hover:hover{border-color:#f97316!important;box-shadow:0 4px 16px rgba(249,115,22,.12)!important}
        .chatbot-messages::-webkit-scrollbar{width:4px}
        .chatbot-messages::-webkit-scrollbar-track{background:transparent}
        .chatbot-messages::-webkit-scrollbar-thumb{background:#fed7aa;border-radius:4px}
        .book-btn-hover:hover{background:#ea580c!important}
        .city-btn-hover:hover{background:#f97316!important;color:#fff!important;border-color:#f97316!important}
        .appt-list-item:hover{background:#f8fafc!important}
        input:focus{outline:none;border-color:#f97316!important}
      `}</style>

      {/* FAB */}
      {!open&&(
        <div className="chatbot-fab" style={s.fabWrap}>
          <div style={s.helpBubble}>How may I help you?</div>
          <button onClick={()=>setOpen(true)} style={s.fab} aria-label="Open chat">
            <RobotIcon size={26} color="#fff"/>
          </button>
        </div>
      )}

      {/* Window */}
      {open&&(
        <div className="chatbot-window" style={windowStyle}>

          {/* Header */}
          <div style={s.header}>
            <div style={s.headerLeft}>
              <div style={s.headerRobot}><RobotIcon size={16} color="#f97316"/></div>
              <div>
                <div style={s.headerTitle}>DocFinder AI</div>
                <div style={s.headerSub}><span style={s.onlineDot}/>Online · Verified doctors</div>
              </div>
            </div>
            <div style={{display:"flex",alignItems:"center",gap:6}}>
              {!user&&<button style={s.headerLoginBtn} onClick={()=>{ handleClose(); navigate("/login"); }}>Sign In</button>}
              {user&&<div style={s.headerUser}>👤 {user.name?.split(" ")[0]}</div>}
              <button onClick={resetChat} title="New chat" style={s.resetBtn}><RefreshCw size={13}/></button>
              <button onClick={handleClose} style={s.closeBtn}><X size={15}/></button>
            </div>
          </div>

          {/* Chat messages */}
          <div className="chatbot-messages" style={s.messages}>
            {messages.map((msg,i)=>(
              <div key={i} className="msg-in">

                {msg.type==="text"&&(
                  <div style={{display:"flex",justifyContent:msg.role==="user"?"flex-end":"flex-start",marginBottom:10,alignItems:"flex-end",gap:6}}>
                    {msg.role==="assistant"&&<div style={s.aAvatar}><RobotIcon size={11} color="#f97316"/></div>}
                    <div style={msg.role==="user"?s.userBubble:s.botBubble}>
                      {msg.content.split("\n").map((line,j,arr)=><span key={j}>{line}{j<arr.length-1&&<br/>}</span>)}
                    </div>
                    {msg.role==="user"&&<div style={s.uAvatar}><User size={10} color="#fff"/></div>}
                  </div>
                )}

                {msg.type==="appointmentList"&&(
                  <div style={{marginBottom:10,display:"flex",gap:6,alignItems:"flex-start"}}>
                    <div style={s.aAvatar}><RobotIcon size={11} color="#f97316"/></div>
                    <AppointmentListMessage
                      modifiable={msg.modifiable}
                      locked={msg.locked}
                      onSelect={handleAppointmentSelect}
                    />
                  </div>
                )}

                {msg.type==="cityPicker"&&(
                  <div style={{marginBottom:10,display:"flex",gap:6,alignItems:"flex-start"}}>
                    <div style={s.aAvatar}><RobotIcon size={11} color="#f97316"/></div>
                    <CityPicker cities={msg.cities} specialty={msg.specialty} onSelect={handleCitySelect}/>
                  </div>
                )}

                {msg.type==="doctors"&&(
                  <div style={s.doctorSection}>
                    <div style={s.doctorSectionTitle}>🏆 Recommended Doctors</div>
                    <div style={s.doctorGrid}>
                      {msg.doctors.map(doc=>(
                        <MiniDoctorCard key={doc._id||doc.name} doc={doc}
                          onBook={user?handleBookDoctor:()=>showLoginPrompt()}/>
                      ))}
                    </div>
                  </div>
                )}

                {msg.type==="picker"&&(
                  <div style={{marginBottom:10,display:"flex",gap:6,alignItems:"flex-start"}}>
                    <div style={s.aAvatar}><RobotIcon size={11} color="#f97316"/></div>
                    <AppointmentPicker doctorName={msg.doctorName} onConfirm={handlePickerConfirm}/>
                  </div>
                )}

                {msg.type==="patientForm"&&(
                  <div style={{marginBottom:10,display:"flex",gap:6,alignItems:"flex-start"}}>
                    <div style={s.aAvatar}><RobotIcon size={11} color="#f97316"/></div>
                    <PatientDetailsForm
                      doctorName={msg.doctorName} date={msg.date} time={msg.time}
                      defaultEmail={user?.email||ctx.patientEmail}
                      loading={formLoading}
                      onSubmit={(details)=>handlePatientFormSubmit(details, msg.doctorName, msg.date, msg.time)}
                    />
                  </div>
                )}

                {msg.type==="appointment"&&(
                  <div style={{marginBottom:10}}>
                    <AppointmentCard
                      appointmentId={msg.appointmentId}
                      patientName={msg.patientName}     patientAge={msg.patientAge}
                      patientGender={msg.patientGender} patientEmail={msg.patientEmail}
                      specialty={msg.specialty}         doctorName={msg.doctorName}
                      date={msg.date}                   time={msg.time}
                      initialStatus={msg.initialStatus||"confirmed"}
                      checkConflict={checkTimeConflict}
                    />
                  </div>
                )}

                {msg.type==="login"&&(
                  <div style={{marginBottom:10}}>
                    <LoginPrompt onLogin={()=>{ handleClose(); navigate("/login"); }}/>
                  </div>
                )}
              </div>
            ))}

            {loading&&(
              <div style={{display:"flex",alignItems:"flex-end",gap:6,marginBottom:10}}>
                <div style={s.aAvatar}><RobotIcon size={11} color="#f97316"/></div>
                <div style={{...s.botBubble,display:"flex",alignItems:"center",gap:6}}>
                  <Loader size={11} color="#f97316" style={{animation:"spin 1s linear infinite"}}/>
                  <span style={{color:"#64748b",fontSize:12}}>Thinking…</span>
                </div>
              </div>
            )}

            {/* Quick chips — show on fresh chat */}
            {messages.length<=1&&!loading&&(
              <div style={s.quickWrap}>
                <div style={s.quickLabel}>Try asking:</div>
                <div style={s.quickChips}>
                  {quickOptions.map(q=>(
                    <button key={q} className="quick-btn" style={s.quickChip}
                      onClick={()=>handleQuickSend(q)}>{q}</button>
                  ))}
                </div>
              </div>
            )}

            {/* Contextual chips after specialty + city found but no doctor yet */}
            {ctx.lastSpecialty && ctx.lastCity && !ctx.lastDoctorName && !ctx.showPicker && !loading && messages.length > 1 && (
              <div style={s.quickWrap}>
                <div style={s.quickChips}>
                  {["Show me available doctors","Book an appointment"].map(q=>(
                    <button key={q} className="quick-btn" style={s.quickChip} onClick={()=>handleQuickSend(q)}>{q}</button>
                  ))}
                </div>
              </div>
            )}

            {/* Contextual chips after specialty found but no city yet */}
            {ctx.lastSpecialty && !ctx.lastCity && !ctx.lastDoctorName && !ctx.showPicker && !loading && messages.length > 1 && (
              <div style={s.quickWrap}>
                <div style={s.quickChips}>
                  {["Show me available doctors","Book an appointment"].map(q=>(
                    <button key={q} className="quick-btn" style={s.quickChip} onClick={()=>handleQuickSend(q)}>{q}</button>
                  ))}
                </div>
              </div>
            )}

            <div ref={bottomRef}/>
          </div>

          {/* Input bar */}
          <div style={s.inputArea}>
            <input ref={inputRef} className="chatbot-input" style={s.input}
              value={input} onChange={e=>setInput(e.target.value)}
              onKeyDown={e=>e.key==="Enter"&&!inputDisabled&&handleSend()}
              placeholder={placeholder} disabled={inputDisabled}/>
            <button className="send-btn" style={{...s.sendBtn,opacity:inputDisabled||!input.trim()?0.4:1,cursor:inputDisabled||!input.trim()?"not-allowed":"pointer"}}
              onClick={handleSend} disabled={inputDisabled||!input.trim()}>
              <Send size={14}/>
            </button>
          </div>
        </div>
      )}
    </>
  );
};

const s = {
  fabWrap:    { position:"fixed",bottom:24,right:20,zIndex:1000,display:"flex",flexDirection:"column",alignItems:"center",gap:8 },
  helpBubble: { background:"#fff",color:"#f97316",fontSize:11,fontWeight:700,padding:"5px 12px",borderRadius:20,boxShadow:"0 2px 14px rgba(249,115,22,.2)",border:"1.5px solid #fed7aa",whiteSpace:"nowrap",fontFamily:"'Plus Jakarta Sans',sans-serif" },
  fab:        { width:54,height:54,borderRadius:"50%",background:"linear-gradient(135deg,#f97316,#ea580c)",border:"none",color:"#fff",display:"flex",alignItems:"center",justifyContent:"center",cursor:"pointer",boxShadow:"0 4px 20px rgba(249,115,22,.45)" },
  header:        { padding:"10px 12px",borderBottom:"1px solid #fed7aa",display:"flex",justifyContent:"space-between",alignItems:"center",background:"#fff",flexShrink:0 },
  headerLeft:    { display:"flex",alignItems:"center",gap:7 },
  headerRobot:   { width:30,height:30,borderRadius:"50%",background:"#fff7ed",border:"2px solid #fed7aa",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0 },
  headerTitle:   { color:"#0f172a",fontWeight:800,fontSize:13,fontFamily:"'Plus Jakarta Sans',sans-serif" },
  headerSub:     { color:"#94a3b8",fontSize:9,fontWeight:500,marginTop:1,display:"flex",alignItems:"center",gap:3 },
  onlineDot:     { display:"inline-block",width:5,height:5,borderRadius:"50%",background:"#22c55e",flexShrink:0 },
  headerLoginBtn:{ background:"#f97316",border:"none",color:"#fff",fontSize:10,fontWeight:600,borderRadius:7,padding:"4px 8px",cursor:"pointer",fontFamily:"inherit" },
  headerUser:    { fontSize:10,fontWeight:600,color:"#f97316",background:"#fff7ed",padding:"3px 8px",borderRadius:20,border:"1px solid #fed7aa",whiteSpace:"nowrap" },
  resetBtn:      { background:"#f8fafc",border:"1px solid #e2e8f0",color:"#64748b",borderRadius:7,width:28,height:28,display:"flex",alignItems:"center",justifyContent:"center",cursor:"pointer",flexShrink:0 },
  closeBtn:      { background:"#f8fafc",border:"1px solid #e2e8f0",color:"#64748b",borderRadius:7,width:28,height:28,display:"flex",alignItems:"center",justifyContent:"center",cursor:"pointer",flexShrink:0 },
  messages:   { flex:1,overflowY:"auto",padding:"12px 10px 6px",display:"flex",flexDirection:"column",minHeight:0 },
  aAvatar:    { width:20,height:20,borderRadius:"50%",flexShrink:0,background:"#fff7ed",border:"1.5px solid #fed7aa",display:"flex",alignItems:"center",justifyContent:"center" },
  uAvatar:    { width:20,height:20,borderRadius:"50%",flexShrink:0,background:"linear-gradient(135deg,#f97316,#ea580c)",display:"flex",alignItems:"center",justifyContent:"center" },
  botBubble:  { background:"#fff",border:"1px solid #e2e8f0",borderRadius:"4px 12px 12px 12px",padding:"8px 10px",fontSize:12,color:"#334155",maxWidth:"78%",lineHeight:1.55,boxShadow:"0 1px 4px rgba(0,0,0,.05)" },
  userBubble: { background:"linear-gradient(135deg,#f97316,#ea580c)",borderRadius:"12px 4px 12px 12px",padding:"8px 10px",fontSize:12,color:"#fff",maxWidth:"72%",lineHeight:1.55,boxShadow:"0 2px 8px rgba(249,115,22,.25)" },
  quickWrap:  { marginTop:4,marginBottom:6 },
  quickLabel: { color:"#94a3b8",fontSize:10,marginBottom:5 },
  quickChips: { display:"flex",flexWrap:"wrap",gap:5 },
  quickChip:  { background:"#fff",border:"1.5px solid #e2e8f0",color:"#475569",fontSize:10,fontWeight:500,borderRadius:20,padding:"4px 9px",cursor:"pointer",fontFamily:"inherit",transition:"all .15s" },
  doctorSection:     { marginBottom:10 },
  doctorSectionTitle:{ color:"#f97316",fontSize:11,fontWeight:700,fontFamily:"'Plus Jakarta Sans',sans-serif",marginBottom:6 },
  doctorGrid:        { display:"flex",flexDirection:"column",gap:7 },
  miniCard:    { background:"#fff",border:"1.5px solid #f1f5f9",borderRadius:10,padding:9,transition:"border-color .2s,box-shadow .2s",boxShadow:"0 1px 4px rgba(0,0,0,.04)" },
  miniHeader:  { display:"flex",alignItems:"flex-start",gap:7,marginBottom:4 },
  miniAvatar:  { width:28,height:28,borderRadius:"50%",flexShrink:0,background:"linear-gradient(135deg,#f97316,#ea580c)",color:"#fff",fontWeight:700,fontSize:10,display:"flex",alignItems:"center",justifyContent:"center",fontFamily:"'Plus Jakarta Sans',sans-serif" },
  miniName:    { color:"#0f172a",fontWeight:700,fontSize:11,fontFamily:"'Plus Jakarta Sans',sans-serif",whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis" },
  miniSubRow:  { display:"flex",alignItems:"center",gap:3,marginTop:2,flexWrap:"wrap" },
  miniSpec:    { color:"#f97316",fontSize:9,fontWeight:600 },
  miniDot:     { width:2,height:2,borderRadius:"50%",background:"#cbd5e1",flexShrink:0 },
  miniHosp:    { color:"#94a3b8",fontSize:9,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap" },
  miniExp:     { background:"#fff7ed",color:"#c2410c",fontSize:9,fontWeight:700,padding:"1px 5px",borderRadius:20,border:"1px solid #fed7aa",whiteSpace:"nowrap",flexShrink:0 },
  miniRatingRow:  { display:"flex",alignItems:"center",gap:2,marginBottom:4 },
  miniRatingNum:  { fontSize:9,fontWeight:700,color:"#0f172a",marginLeft:2 },
  miniRatingCount:{ fontSize:9,color:"#94a3b8" },
  miniServices:   { listStyle:"none",padding:0,margin:"0 0 5px" },
  miniServiceItem:{ fontSize:9,color:"#64748b",lineHeight:1.7 },
  miniFooter:  { display:"flex",justifyContent:"space-between",alignItems:"center",paddingTop:4,borderTop:"1px solid #f1f5f9" },
  miniFee:     { color:"#0f172a",fontWeight:700,fontSize:11 },
  miniFeeOld:  { color:"#94a3b8",fontSize:9,textDecoration:"line-through",marginLeft:3 },
  miniLoc:     { color:"#94a3b8",fontSize:9,display:"flex",alignItems:"center" },
  bookBtn:     { width:"100%",marginTop:6,padding:"6px 0",background:"linear-gradient(135deg,#f97316,#ea580c)",border:"none",color:"#fff",borderRadius:7,fontSize:10,fontWeight:700,cursor:"pointer",fontFamily:"inherit" },
  loginPrompt:     { background:"#fff",border:"1.5px solid #fed7aa",borderRadius:12,padding:"14px 12px",textAlign:"center",marginBottom:10,boxShadow:"0 2px 10px rgba(249,115,22,.08)" },
  loginPromptTitle:{ fontSize:12,fontWeight:700,color:"#0f172a",marginBottom:4 },
  loginPromptSub:  { fontSize:10,color:"#64748b",marginBottom:10,lineHeight:1.6 },
  loginPromptBtn:  { background:"linear-gradient(135deg,#f97316,#ea580c)",border:"none",color:"#fff",fontSize:11,fontWeight:700,borderRadius:9,padding:"7px 16px",cursor:"pointer",fontFamily:"inherit",boxShadow:"0 4px 12px rgba(249,115,22,.3)" },
  inputArea:  { padding:"8px 10px 10px",display:"flex",gap:6,background:"#fff",borderTop:"1px solid #fed7aa",flexShrink:0 },
  input:      { flex:1,background:"#fef9f5",border:"1.5px solid #e2e8f0",borderRadius:10,color:"#0f172a",padding:"8px 11px",fontSize:12,fontFamily:"inherit",transition:"border-color .2s,box-shadow .2s",minWidth:0 },
  sendBtn:    { width:36,height:36,borderRadius:10,flexShrink:0,background:"linear-gradient(135deg,#f97316,#ea580c)",border:"none",color:"#fff",display:"flex",alignItems:"center",justifyContent:"center",transition:"background .2s,opacity .2s",boxShadow:"0 2px 8px rgba(249,115,22,.35)" },
};

export default Chatbot;