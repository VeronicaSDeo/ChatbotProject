const BASE = `${import.meta.env.VITE_API_URL || "http://localhost:5000"}/api`;

export async function sendChat(message, history = [], ctx = {}) {
  const now = new Date();
  const localDateStr = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,"0")}-${String(now.getDate()).padStart(2,"0")}`;
  const res = await fetch(`${BASE}/chat`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      message, history,
      sessionId:            ctx.sessionId            || `session_${Date.now()}`,
      lastSpecialty:        ctx.lastSpecialty         || null,
      lastDoctorName:       ctx.lastDoctorName        || null,
      lastDate:             ctx.lastDate              || null,
      lastTime:             ctx.lastTime              || null,
      lastCity:             ctx.lastCity              || null,
      patientEmail:         ctx.patientEmail          || null,
      todayDate:            localDateStr,
      nowMinutes:           now.getHours() * 60 + now.getMinutes(),
      // ── fetchDoctors flag: tells backend to skip AI and query DB directly ──
      fetchDoctors:         ctx.fetchDoctors          || false,
      // ── appointment counts for APPOINTMENT_STATUS intent ──────────────────
      ...(ctx.apptTotalCount      !== undefined && { apptTotalCount:      ctx.apptTotalCount      }),
      ...(ctx.apptManageableCount !== undefined && { apptManageableCount: ctx.apptManageableCount }),
      ...(ctx.apptLockedCount     !== undefined && { apptLockedCount:     ctx.apptLockedCount     }),
      ...(ctx.apptCancelledCount  !== undefined && { apptCancelledCount:  ctx.apptCancelledCount  }),
    }),
  });
  if (!res.ok) throw new Error("Chat request failed");
  return res.json();
}

export async function fetchDoctors(params = {}) {
  const query = new URLSearchParams();
  if (params.specialty) query.append("specialty", params.specialty);
  if (params.search)    query.append("search",    params.search);
  if (params.name)      query.append("name",      params.name);
  const res = await fetch(`${BASE}/doctors?${query}`);
  if (!res.ok) throw new Error("Failed to fetch doctors");
  return res.json();
}

export async function bookAppointment(details) {
  const res = await fetch(`${BASE}/appointments`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(details),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Booking failed");
  return data;
}

export async function fetchAppointments(email) {
  const res = await fetch(`${BASE}/appointments/by-email/${encodeURIComponent(email)}`, {
    credentials: "include",
  });
  if (!res.ok) throw new Error("Failed to fetch appointments");
  return res.json();
}

export async function rescheduleAppointment(appointmentId, date, time) {
  const res = await fetch(`${BASE}/appointments/${appointmentId}/reschedule`, {
    method: "PATCH",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ date, time }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Reschedule failed");
  return data;
}

export async function cancelAppointment(appointmentId) {
  const res = await fetch(`${BASE}/appointments/${appointmentId}/cancel`, {
    method: "PATCH",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Cancellation failed");
  return data;
}