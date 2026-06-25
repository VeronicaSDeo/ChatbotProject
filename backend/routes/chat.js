const express     = require("express");
const router      = express.Router();
const axios       = require("axios");
const nodemailer  = require("nodemailer");
const Doctor      = require("../models/Doctor");
const Appointment = require("../models/Appointment");

const N8N_WEBHOOK = process.env.N8N_WEBHOOK_URL;

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_APP_PASSWORD },
});

// ── Valid slots ───────────────────────────────────────────────────────────────
const VALID_SLOTS = new Set([
  "9:00 AM","9:30 AM","10:00 AM","10:30 AM","11:00 AM","11:30 AM",
  "5:00 PM","5:30 PM","6:00 PM","6:30 PM",
]);

const SLOT_CAPACITY = 5;

function parseSlotToMinutes(timeStr) {
  const m = timeStr.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!m) return null;
  let hours = parseInt(m[1], 10);
  const minutes = parseInt(m[2], 10);
  const period = m[3].toUpperCase();
  if (period === "PM" && hours !== 12) hours += 12;
  if (period === "AM" && hours === 12) hours = 0;
  return hours * 60 + minutes;
}

function validateSlot(dateStr, timeStr, todayDate, nowMinutes) {
  if (!dateStr || !timeStr) {
    return { valid: false, reason: "Please select a date and time using the calendar picker." };
  }

  const toDateNum = (s) => {
    const [y, m, d] = s.split("-").map(Number);
    return y * 10000 + m * 100 + d;
  };

  const todayStr = todayDate || new Date().toISOString().split("T")[0];
  const todayNum = toDateNum(todayStr);
  const reqNum   = toDateNum(dateStr);

  const [ty, tm, td] = todayStr.split("-").map(Number);
  const maxD = new Date(ty, tm - 1, td + 2);
  const maxStr2 = `${maxD.getFullYear()}-${String(maxD.getMonth()+1).padStart(2,"0")}-${String(maxD.getDate()).padStart(2,"0")}`;
  const maxNum = toDateNum(maxStr2);

  if (isNaN(reqNum)) {
    return { valid: false, reason: "I couldn't understand that date. Please use the calendar picker." };
  }
  if (reqNum < todayNum) {
    return { valid: false, reason: "That date is in the past. Please pick from the calendar." };
  }
  if (reqNum > maxNum) {
    return { valid: false, reason: `Appointments can only be booked up to 2 days ahead. Latest available date: ${maxStr2}.` };
  }
  if (!VALID_SLOTS.has(timeStr)) {
    return {
      valid: false,
      reason: `"${timeStr}" is not an available slot. Please choose from morning (9:00–11:30 AM) or evening (5:00–6:30 PM) using the time picker.`,
    };
  }

  if (reqNum === todayNum && typeof nowMinutes === "number") {
    const slotMinutes = parseSlotToMinutes(timeStr);
    if (slotMinutes !== null && slotMinutes <= nowMinutes) {
      return {
        valid: false,
        reason: `${timeStr} today has already passed. Please choose a later slot today or another date.`,
      };
    }
  }

  return { valid: true };
}

async function askGemini(payload) {
  const res = await axios.post(N8N_WEBHOOK, payload, { timeout: 25000 });
  return res.data.output || res.data;
}

function buildMapsUrl(doctorDoc) {
  if (!doctorDoc) return null;
  if (typeof doctorDoc.lat === "number" && typeof doctorDoc.lng === "number") {
    return `https://www.google.com/maps/search/?api=1&query=${doctorDoc.lat},${doctorDoc.lng}`;
  }
  const name = doctorDoc.clinicName || doctorDoc.hospital;
  if (!name) return null;
  const queryStr = [name, doctorDoc.location, doctorDoc.city].filter(Boolean).join(" ");
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(queryStr)}`;
}

function decorateDoctor(doctorDoc) {
  return {
    ...doctorDoc,
    clinicName: doctorDoc.clinicName || doctorDoc.hospital || null,
    mapsUrl: buildMapsUrl(doctorDoc),
  };
}

async function findDoctorsBySpecialty(specialty, city) {
  const specialtyMap = {
    "general physician":"General Physician","cardiologist":"Cardiologist",
    "cardiology":"Cardiologist","dermatologist":"Dermatologist",
    "dermatology":"Dermatologist","orthopedic":"Orthopedic",
    "orthopedics":"Orthopedic","pediatrician":"Pediatrician",
    "pediatrics":"Pediatrician","psychiatrist":"Psychiatrist",
    "psychiatry":"Psychiatrist","gastroenterologist":"Gastroenterologist",
    "gastroenterology":"Gastroenterologist","ophthalmologist":"Ophthalmologist",
    "ophthalmology":"Ophthalmologist",
  };
  const normalized = specialtyMap[specialty.toLowerCase()] || specialty;

  const query = {
    specialty: { $regex: normalized.trim(), $options: "i" },
    available: true,
  };
  if (city) {
    query.city = { $regex: `^${city.trim()}$`, $options: "i" };
  }

  const doctors = await Doctor.find(query)
    .sort({ rating:-1, experience:-1 })
    .limit(5)
    .lean();

  return doctors.map(decorateDoctor);
}

async function getAvailableCities() {
  const cities = await Doctor.distinct("city", { available: true });
  return cities.filter(Boolean).sort();
}

async function resolveDoctor(doctorName) {
  if (!doctorName) return null;
  return Doctor.findOne({ name: { $regex: doctorName.trim(), $options: "i" } }).lean();
}

async function checkSlotCapacity(doctorId, date, time) {
  const booked = await Appointment.countDocuments({
    doctorId, date, time,
    status: { $ne: "cancelled" },
  });
  return {
    isFull:    booked >= SLOT_CAPACITY,
    booked,
    remaining: Math.max(0, SLOT_CAPACITY - booked),
  };
}

async function checkDuplicateBooking(patientEmail, doctorId, date) {
  return Appointment.findOne({
    patientEmail: patientEmail.toLowerCase().trim(),
    doctorId,
    date,
    status: { $ne: "cancelled" },
  }).lean();
}

async function checkPatientTimeConflict(patientEmail, date, time, excludeDoctorId = null) {
  const query = {
    patientEmail: patientEmail.toLowerCase().trim(),
    date,
    time,
    status: { $ne: "cancelled" },
  };
  if (excludeDoctorId) {
    query.doctorId = { $ne: excludeDoctorId };
  }
  return Appointment.findOne(query).lean();
}

async function sendConfirmationEmail({ to, doctorName, specialty, date, time, appointmentId, clinicName, mapsUrl }) {
  await transporter.sendMail({
    from:    `"DocFinder AI" <${process.env.GMAIL_USER}>`,
    to,
    subject: `✅ Appointment Confirmed — ${doctorName}`,
    html: buildAppointmentEmailHTML({
      type: "confirmed",
      appointmentId, doctorName, specialty, date, time, clinicName, mapsUrl,
    }),
  });
}

// ── Unified email HTML builder ────────────────────────────────────────────────
function buildAppointmentEmailHTML({
  type,
  appointmentId,
  patientName, patientAge, patientGender,
  doctorName, specialty,
  date, time,
  clinicName, mapsUrl,
}) {
  const config = {
    confirmed:   { emoji: "✅", title: "Appointment Confirmed!",   accent: "#f97316", light: "#fff7ed" },
    rescheduled: { emoji: "🔄", title: "Appointment Rescheduled!", accent: "#f97316", light: "#fff7ed" },
    cancelled:   { emoji: "❌", title: "Appointment Cancelled",    accent: "#ef4444", light: "#fef2f2" },
  }[type] || { emoji: "✅", title: "Appointment Update", accent: "#f97316", light: "#fff7ed" };

  const patientRows = [
    patientName   ? `<tr><td style="padding:6px 0;color:#94a3b8;width:130px">Name</td><td style="font-weight:600;color:#0f172a">${patientName}</td></tr>` : "",
    patientAge    ? `<tr><td style="padding:6px 0;color:#94a3b8">Age</td><td style="font-weight:600;color:#0f172a">${patientAge} years</td></tr>` : "",
    patientGender ? `<tr><td style="padding:6px 0;color:#94a3b8">Gender</td><td style="font-weight:600;color:#0f172a">${patientGender}</td></tr>` : "",
  ].join("");

  const mapsButton = mapsUrl ? `
    <table width="100%" cellpadding="0" cellspacing="0" style="margin-top:20px">
      <tr>
        <td align="center">
          <a href="${mapsUrl}"
             style="display:inline-block;background:${config.accent};color:#fff;font-size:13px;font-weight:700;
                    text-decoration:none;padding:12px 28px;border-radius:10px;
                    font-family:sans-serif;letter-spacing:.01em">
            📍 Find Clinic on Google Maps
          </a>
        </td>
      </tr>
      <tr>
        <td align="center" style="padding-top:8px;font-size:11px;color:#94a3b8;font-family:sans-serif">
          Tap the button above to get directions
        </td>
      </tr>
    </table>` : "";

  return `
  <!DOCTYPE html>
  <html lang="en">
  <head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
  <body style="margin:0;padding:0;background:#f8fafc">
  <div style="font-family:'Segoe UI',Arial,sans-serif;max-width:520px;margin:32px auto;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;box-shadow:0 4px 24px rgba(0,0,0,.08)">

    <!-- Header -->
    <div style="background:linear-gradient(135deg,${config.accent},${type==="cancelled"?"#b91c1c":"#ea580c"});padding:32px 28px;color:#fff;text-align:center">
      <div style="font-size:40px;margin-bottom:10px;line-height:1">${config.emoji}</div>
      <h1 style="margin:0 0 6px;font-size:22px;font-weight:800;letter-spacing:-.01em">${config.title}</h1>
      <p style="margin:0;font-size:12px;opacity:.85;font-weight:500">Booking ID: <strong>${appointmentId}</strong></p>
    </div>

    <!-- Body -->
    <div style="padding:28px;background:#fff">

      ${patientRows ? `
      <p style="font-size:11px;font-weight:700;color:#94a3b8;text-transform:uppercase;letter-spacing:.06em;margin:0 0 10px">Patient</p>
      <table style="width:100%;font-size:13px;border-collapse:collapse;margin-bottom:20px">${patientRows}</table>
      <hr style="border:none;border-top:1px solid #f1f5f9;margin:0 0 20px"/>
      ` : ""}

      <p style="font-size:11px;font-weight:700;color:#94a3b8;text-transform:uppercase;letter-spacing:.06em;margin:0 0 10px">Appointment Details</p>
      <table style="width:100%;font-size:13px;border-collapse:collapse">
        <tr><td style="padding:7px 0;color:#94a3b8;width:130px">Doctor</td>   <td style="font-weight:700;color:#0f172a">${doctorName}</td></tr>
        ${specialty  ? `<tr><td style="padding:7px 0;color:#94a3b8">Specialty</td><td style="color:#0f172a">${specialty}</td></tr>` : ""}
        ${clinicName ? `<tr><td style="padding:7px 0;color:#94a3b8">Clinic</td>    <td style="color:#0f172a">${clinicName}</td></tr>` : ""}
        <tr><td style="padding:7px 0;color:#94a3b8">Date</td>     <td style="color:#0f172a">${date}</td></tr>
        <tr><td style="padding:7px 0;color:#94a3b8">Time</td>     <td style="color:#0f172a">${time}</td></tr>
        <tr>
          <td style="padding:7px 0;color:#94a3b8">Status</td>
          <td>
            <span style="background:${config.light};color:${config.accent};font-size:11px;font-weight:700;
                         padding:3px 10px;border-radius:20px;border:1px solid ${config.accent}33">
              ${type.charAt(0).toUpperCase() + type.slice(1)}
            </span>
          </td>
        </tr>
      </table>

      ${mapsButton}
    </div>

    <!-- Footer -->
    <div style="padding:16px 28px;background:#fafafa;border-top:1px solid #f1f5f9">
      <p style="font-size:12px;color:#94a3b8;margin:0;line-height:1.7">
        ${type !== "cancelled"
          ? "📋 Please arrive 10 minutes early and carry a valid government-issued ID."
          : "Your appointment has been cancelled. Book a new appointment anytime through DocFinder AI."}
        <br>Sent by <strong>DocFinder AI</strong> · Your Trusted Health Partner
      </p>
    </div>

    <!-- Watermark -->
    <div style="text-align:center;padding:12px;background:#f8fafc;font-size:10px;color:#cbd5e1">
      DocFinder AI · Connecting you to trusted healthcare professionals
    </div>

  </div>
  </body>
  </html>`;
}

// ── GET /api/chat/cities ──────────────────────────────────────────────────────
router.get("/cities", async (_req, res) => {
  try {
    const cities = await getAvailableCities();
    res.json({ cities });
  } catch (err) {
    res.status(500).json({ cities: [], error: err.message });
  }
});

// ── POST /api/chat ────────────────────────────────────────────────────────────
router.post("/", async (req, res) => {
  const {
    message        = "",
    history        = [],
    sessionId      = `session_${Date.now()}`,
    lastSpecialty  = null,
    lastDoctorName = null,
    lastDate       = null,
    lastTime       = null,
    lastCity       = null,
    patientEmail   = null,
    todayDate      = new Date().toISOString().split("T")[0],
    nowMinutes     = null,
    fetchDoctors   = false,
    // ── appointment counts forwarded from frontend ────────────────────────
    apptTotalCount,
    apptManageableCount,
    apptLockedCount,
    apptCancelledCount,
  } = req.body;

  if (!message.trim()) return res.status(400).json({ message: "message is required" });

  try {

    // ── SHORT-CIRCUIT: frontend already knows specialty + city, just fetch doctors
    if (fetchDoctors && lastSpecialty && lastCity) {
      const doctors = await findDoctorsBySpecialty(lastSpecialty, lastCity);
      return res.json({
        message: doctors.length
          ? `Here are the top ${lastSpecialty} doctors in ${lastCity}:`
          : `I couldn't find any ${lastSpecialty} doctors in ${lastCity} right now. Try a nearby city?`,
        doctors,
        specialty: lastSpecialty,
        city:      lastCity,
        history:   buildHistory(history, message, ""),
      });
    }

    // Build the n8n payload
    const geminiPayload = {
      message, history, sessionId,
      lastSpecialty, lastDoctorName, lastDate, lastTime, lastCity, patientEmail,
      todayDate,
    };

    // Only attach count fields when they are genuinely present in req.body
    if ("apptTotalCount" in req.body) {
      geminiPayload.apptTotalCount      = apptTotalCount;
      geminiPayload.apptManageableCount = apptManageableCount;
      geminiPayload.apptLockedCount     = apptLockedCount;
      geminiPayload.apptCancelledCount  = apptCancelledCount;
    }

    const aiData = await askGemini(geminiPayload);

    const intent      = (aiData.intent || "OTHER").toUpperCase().trim();
    const aiMessage   = aiData.message || "";
    const specialty   = aiData.specialty   || lastSpecialty  || null;
    const doctorName  = aiData.doctorName  || lastDoctorName || null;
    const date        = aiData.date        || lastDate       || null;
    const time        = aiData.time        || lastTime       || null;
    const city        = aiData.city        || lastCity       || null;
    const emailChoice = aiData.emailChoice || null;

    // ── OTHER — greetings, chitchat, off-topic, health tips ──────────────
    // Must short-circuit HERE before any booking logic runs, regardless of
    // what lastSpecialty / lastCity / lastDate / lastTime are set to.
    // This prevents "hi" from triggering EMAIL/CONFIRM/DATE/CITY blocks.
    if (intent === "OTHER") {
      return res.json({
        message:   aiMessage || "Hi there! I'm DocFinder AI — I'm here to help you find the right doctor and book appointments. What health concern can I help you with today?",
        specialty, doctorName, date, time, city, patientEmail,
        history: buildHistory(history, message, aiMessage),
      });
    }

    // ── APPOINTMENT_STATUS — counts already computed by frontend ──────────
    if (intent === "APPOINTMENT_STATUS") {
      return res.json({
        message:   aiMessage || "Let me pull up your appointments!",
        specialty, doctorName, date, time, city, patientEmail,
        history: buildHistory(history, message, aiMessage),
      });
    }

    // ── SYMPTOM — specialty identified but no city yet ────────────────────
    if (intent === "SYMPTOM" && specialty && !city) {
      const cities = await getAvailableCities();
      return res.json({
        message:        aiMessage || `Based on your symptoms, I recommend seeing a ${specialty}. Which city are you in?`,
        specialty,
        showCityPicker: true,
        cities,
        history: buildHistory(history, message, aiMessage),
      });
    }

    // ── SYMPTOM / DOCTORS — specialty + city both known ───────────────────
    if ((intent === "SYMPTOM" || intent === "DOCTORS") && specialty && city) {
      const doctors = await findDoctorsBySpecialty(specialty, city);
      return res.json({
        message: doctors.length
          ? (aiMessage || `Here are the top ${specialty} doctors in ${city}:`)
          : `I couldn't find any ${specialty} doctors in ${city} right now. Try a nearby city?`,
        doctors, specialty, city,
        history: buildHistory(history, message, aiMessage),
      });
    }

    // ── CITY — user replied with a city name ──────────────────────────────
    // Only CITY intent triggers doctor lookup — never OTHER (greetings etc.)
    if (intent === "CITY" && city && specialty) {
      const doctors = await findDoctorsBySpecialty(specialty, city);
      return res.json({
        message: doctors.length
          ? `Here are the top ${specialty} doctors in ${city}:`
          : `I couldn't find any ${specialty} doctors in ${city} right now. Try a nearby city?`,
        doctors, specialty, city,
        history: buildHistory(history, message, aiMessage),
      });
    }

    // ── DATE — validate slot + all conflict checks ────────────────────────
    if (intent === "DATE" && date && time) {

      const check = validateSlot(date, time, todayDate, nowMinutes);
      if (!check.valid) {
        return res.json({
          message: check.reason,
          specialty, doctorName,
          date: null, time: null,
          showPicker: true,
          history: buildHistory(history, message, check.reason),
        });
      }

      if (doctorName) {
        const doctorDoc = await resolveDoctor(doctorName);
        if (doctorDoc) {

          const capacity = await checkSlotCapacity(doctorDoc._id, date, time);
          if (capacity.isFull) {
            const msg = `⚠️ The ${time} slot on ${date} with ${doctorDoc.name} is fully booked (${SLOT_CAPACITY}/${SLOT_CAPACITY} patients). Please choose a different time slot.`;
            return res.json({
              message: msg, specialty, doctorName,
              date: null, time: null, showPicker: true,
              history: buildHistory(history, message, msg),
            });
          }

          if (patientEmail) {
            const duplicate = await checkDuplicateBooking(patientEmail, doctorDoc._id, date);
            if (duplicate) {
              const msg = `⚠️ You already have an appointment with ${doctorDoc.name} on ${date} at ${duplicate.time}. Only one appointment per doctor per day is allowed. Would you like to book with a different doctor?`;
              return res.json({
                message: msg, specialty,
                doctorName: null, date: null, time: null,
                history: buildHistory(history, message, msg),
              });
            }

            const timeConflict = await checkPatientTimeConflict(patientEmail, date, time, doctorDoc._id);
            if (timeConflict) {
              const msg = `⚠️ You already have an appointment with ${timeConflict.doctorName} on ${date} at ${time}. You can't book two appointments at the same time. Please choose a different time slot.`;
              return res.json({
                message: msg, specialty, doctorName,
                date: null, time: null, showPicker: true,
                history: buildHistory(history, message, msg),
              });
            }
          }
        }
      }

      const emailPromptMsg = patientEmail
        ? `Got it — ${doctorName || "the doctor"} on ${date} at ${time}. Should I send the confirmation to ${patientEmail} or a different email?`
        : `Got it — ${doctorName || "the doctor"} on ${date} at ${time}. What email should I send the confirmation to?`;

      return res.json({
        message: emailPromptMsg,
        specialty, doctorName, date, time, city,
        emailPrompt: true, patientEmail,
        history: buildHistory(history, message, emailPromptMsg),
      });
    }

    // ── Shared booking logic ──────────────────────────────────────────────
    async function bookAndRespond(finalEmail) {

      const check = validateSlot(date, time, todayDate, nowMinutes);
      if (!check.valid) {
        return {
          message: check.reason,
          specialty, doctorName,
          date: null, time: null,
          showPicker: true,
          history: buildHistory(history, message, check.reason),
        };
      }

      const doctorDoc = await resolveDoctor(doctorName);
      if (!doctorDoc) {
        return {
          message: `I couldn't find a doctor named "${doctorName}". Could you pick one from the list again?`,
          specialty,
          history: buildHistory(history, message, ""),
        };
      }

      const capacity = await checkSlotCapacity(doctorDoc._id, date, time);
      if (capacity.isFull) {
        const msg = `⚠️ The ${time} slot on ${date} with ${doctorDoc.name} just filled up. Please choose a different time slot.`;
        return {
          message: msg, specialty, doctorName,
          date: null, time: null, showPicker: true,
          history: buildHistory(history, message, msg),
        };
      }

      const duplicate = await checkDuplicateBooking(finalEmail, doctorDoc._id, date);
      if (duplicate) {
        const msg = `⚠️ You already have an appointment with ${doctorDoc.name} on ${date} at ${duplicate.time}. Only one appointment per doctor per day is allowed.`;
        return {
          message: msg, specialty,
          doctorName: null, date: null, time: null,
          history: buildHistory(history, message, msg),
        };
      }

      const timeConflict = await checkPatientTimeConflict(finalEmail, date, time, doctorDoc._id);
      if (timeConflict) {
        const msg = `⚠️ You already have an appointment with ${timeConflict.doctorName} at ${time} on ${date}. You can't have two appointments at the same time. Please pick a different slot.`;
        return {
          message: msg, specialty, doctorName,
          date: null, time: null, showPicker: true,
          history: buildHistory(history, message, msg),
        };
      }

      const appt = await Appointment.create({
        sessionId,
        patientEmail: finalEmail.toLowerCase().trim(),
        doctorName: doctorDoc.name, doctorId: doctorDoc._id,
        specialty:  specialty || doctorDoc.specialty,
        date, time,
      });

      const mapsUrl    = buildMapsUrl(doctorDoc);
      const clinicName = doctorDoc.clinicName || doctorDoc.hospital;

      sendConfirmationEmail({
        to: finalEmail, doctorName: doctorDoc.name,
        specialty: appt.specialty, date, time,
        appointmentId: appt._id.toString(),
        clinicName, mapsUrl,
      }).catch(e => console.error("Email error:", e.message));

      return {
        message:       `✅ Appointment booked! Confirmation sent to ${finalEmail}.`,
        appointmentId: appt._id.toString(),
        doctorName:    doctorDoc.name,
        specialty:     appt.specialty,
        clinicName, mapsUrl,
        date, time, patientEmail: finalEmail,
        history: buildHistory(history, message, "Appointment confirmed."),
      };
    }

    // ── EMAIL intent ──────────────────────────────────────────────────────
    if (intent === "EMAIL" || (emailChoice && emailChoice.includes("@"))) {
      const finalEmail = emailChoice?.includes("@") ? emailChoice : patientEmail;
      if (!finalEmail || !doctorName || !date || !time) {
        return res.json({
          message: "I'm missing some details. Could you confirm the doctor, date, time, and email?",
          specialty, doctorName, date, time, city,
          history: buildHistory(history, message, ""),
        });
      }
      return res.json(await bookAndRespond(finalEmail));
    }

    // ── CONFIRM intent ────────────────────────────────────────────────────
    if (intent === "CONFIRM" && patientEmail) {
      if (!doctorName || !date || !time) {
        return res.json({
          message: "I'm missing some details. Could you confirm the doctor, date, and time again?",
          specialty, doctorName, date, time, city,
          history: buildHistory(history, message, ""),
        });
      }
      return res.json(await bookAndRespond(patientEmail));
    }

    // ── Fallback ──────────────────────────────────────────────────────────
    return res.json({
      message:   aiMessage || "Could you tell me more about your symptoms?",
      specialty, doctorName, date, time, city, patientEmail,
      history: buildHistory(history, message, aiMessage),
    });

  } catch (err) {
    console.error("Chat route error:", err.message);
    return res.status(502).json({
      message: "⚠️ Couldn't reach the AI agent. Please make sure n8n is running.",
      doctors: [],
    });
  }
});

function buildHistory(prev, userMsg, assistantMsg) {
  return [
    ...prev,
    { role: "user",      content: userMsg },
    { role: "assistant", content: assistantMsg },
  ];
}

module.exports = router;