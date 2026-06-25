const express     = require("express");
const router      = express.Router();
const nodemailer  = require("nodemailer");
const Appointment = require("../models/Appointment");
const Doctor      = require("../models/Doctor");

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_APP_PASSWORD },
});

/* ── helpers ──────────────────────────────────────────────────────────────── */
function parseApptDateTime(date, time) {
  if (!date || !time) return null;
  const [year, month, day] = date.split("-").map(Number);
  const m = time.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!m) return null;
  let h = parseInt(m[1]); const min = parseInt(m[2]); const p = m[3].toUpperCase();
  if (p === "PM" && h !== 12) h += 12;
  if (p === "AM" && h === 12) h = 0;
  return new Date(year, month - 1, day, h, min, 0);
}

function computeExpiresAt(date, time) {
  const dt = parseApptDateTime(date, time);
  if (!dt) return null;
  return new Date(dt.getTime() + 2 * 60 * 60 * 1000);
}

function canModify(date, time) {
  const apptDate = parseApptDateTime(date, time);
  if (!apptDate) return false;
  return new Date() <= new Date(apptDate.getTime() - 60 * 60 * 1000);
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

async function sendEmail({ to, subject, html }) {
  await transporter.sendMail({
    from: `"DocFinder AI" <${process.env.GMAIL_USER}>`,
    to, subject, html,
  });
}

/* ── Unified email HTML ───────────────────────────────────────────────────── */
function buildEmailHTML({
  type,
  appointmentId,
  patientName, patientAge, patientGender,
  doctorName, specialty,
  date, time,
  clinicName, mapsUrl,
}) {
  const cfg = {
    confirmed:   { emoji:"✅", title:"Appointment Confirmed!",   accent:"#f97316", grad:"#ea580c", light:"#fff7ed" },
    rescheduled: { emoji:"🔄", title:"Appointment Rescheduled!", accent:"#f97316", grad:"#ea580c", light:"#fff7ed" },
    cancelled:   { emoji:"❌", title:"Appointment Cancelled",    accent:"#ef4444", grad:"#b91c1c", light:"#fef2f2" },
  }[type] || { emoji:"✅", title:"Appointment Update", accent:"#f97316", grad:"#ea580c", light:"#fff7ed" };

  const patientRows = [
    patientName   ? `<tr><td style="padding:7px 0;color:#94a3b8;width:130px">Name</td><td style="font-weight:700;color:#0f172a">${patientName}</td></tr>` : "",
    patientAge    ? `<tr><td style="padding:7px 0;color:#94a3b8">Age</td><td style="font-weight:700;color:#0f172a">${patientAge} years</td></tr>` : "",
    patientGender ? `<tr><td style="padding:7px 0;color:#94a3b8">Gender</td><td style="font-weight:700;color:#0f172a">${patientGender}</td></tr>` : "",
  ].filter(Boolean).join("");

  const mapsButton = mapsUrl ? `
    <table width="100%" cellpadding="0" cellspacing="0" style="margin-top:24px">
      <tr>
        <td align="center">
          <a href="${mapsUrl}"
             style="display:inline-block;background:linear-gradient(135deg,${cfg.accent},${cfg.grad});
                    color:#fff;font-size:13px;font-weight:700;text-decoration:none;
                    padding:13px 32px;border-radius:10px;font-family:'Segoe UI',Arial,sans-serif;
                    letter-spacing:.01em;box-shadow:0 4px 12px ${cfg.accent}44">
            📍 Find Clinic on Google Maps
          </a>
        </td>
      </tr>
      <tr>
        <td align="center" style="padding-top:8px;font-size:11px;color:#94a3b8;font-family:'Segoe UI',Arial,sans-serif">
          Tap above to open directions in Google Maps
        </td>
      </tr>
    </table>` : "";

  const footerNote = type === "cancelled"
    ? "Your appointment has been cancelled. You can book a new appointment anytime through DocFinder AI."
    : "📋 Please arrive 10 minutes early and carry a valid government-issued ID.";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${cfg.title}</title>
</head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:'Segoe UI',Arial,sans-serif">
  <div style="max-width:520px;margin:32px auto;border-radius:16px;overflow:hidden;
              box-shadow:0 4px 32px rgba(0,0,0,.10);border:1px solid #e2e8f0">

    <!-- Header -->
    <div style="background:linear-gradient(135deg,${cfg.accent},${cfg.grad});padding:32px 28px;text-align:center">
      <div style="font-size:44px;line-height:1;margin-bottom:12px">${cfg.emoji}</div>
      <h1 style="margin:0 0 8px;font-size:22px;font-weight:800;color:#fff;letter-spacing:-.01em">${cfg.title}</h1>
      <p style="margin:0;font-size:12px;color:rgba(255,255,255,.8);font-weight:500">
        Booking ID: <strong style="color:#fff">${appointmentId}</strong>
      </p>
    </div>

    <!-- Body -->
    <div style="padding:28px;background:#fff">

      ${patientRows ? `
      <p style="font-size:11px;font-weight:700;color:#94a3b8;text-transform:uppercase;
                letter-spacing:.06em;margin:0 0 12px">Patient Information</p>
      <table style="width:100%;font-size:13px;border-collapse:collapse;margin-bottom:20px">
        ${patientRows}
      </table>
      <hr style="border:none;border-top:1px solid #f1f5f9;margin:0 0 20px">
      ` : ""}

      <p style="font-size:11px;font-weight:700;color:#94a3b8;text-transform:uppercase;
                letter-spacing:.06em;margin:0 0 12px">Appointment Details</p>
      <table style="width:100%;font-size:13px;border-collapse:collapse">
        <tr><td style="padding:7px 0;color:#94a3b8;width:130px">Doctor</td>
            <td style="font-weight:700;color:#0f172a">${doctorName}</td></tr>
        ${specialty  ? `<tr><td style="padding:7px 0;color:#94a3b8">Specialty</td>
            <td style="color:#0f172a">${specialty}</td></tr>` : ""}
        ${clinicName ? `<tr><td style="padding:7px 0;color:#94a3b8">Clinic</td>
            <td style="color:#0f172a">${clinicName}</td></tr>` : ""}
        <tr><td style="padding:7px 0;color:#94a3b8">Date</td>
            <td style="color:#0f172a">${date}</td></tr>
        <tr><td style="padding:7px 0;color:#94a3b8">Time</td>
            <td style="color:#0f172a">${time}</td></tr>
        <tr><td style="padding:7px 0;color:#94a3b8">Status</td>
            <td>
              <span style="background:${cfg.light};color:${cfg.accent};font-size:11px;font-weight:700;
                           padding:3px 10px;border-radius:20px;border:1px solid ${cfg.accent}33">
                ${type.charAt(0).toUpperCase() + type.slice(1)}
              </span>
            </td></tr>
      </table>

      ${mapsButton}
    </div>

    <!-- Footer -->
    <div style="padding:18px 28px;background:#fafafa;border-top:1px solid #f1f5f9">
      <p style="font-size:12px;color:#94a3b8;margin:0;line-height:1.8">
        ${footerNote}<br>
        Sent by <strong style="color:#64748b">DocFinder AI</strong> · Your Trusted Health Partner
      </p>
    </div>

    <!-- Watermark -->
    <div style="text-align:center;padding:12px;background:#f8fafc;
                font-size:10px;color:#cbd5e1;letter-spacing:.03em">
      DocFinder AI · Connecting you to trusted healthcare professionals
    </div>

  </div>
</body>
</html>`;
}

/* ── POST /api/appointments — direct booking with patient details ─────────── */
router.post("/", async (req, res) => {
  const {
    sessionId, patientName, patientAge, patientGender, patientEmail,
    doctorName, specialty, date, time,
  } = req.body;

  if (!doctorName || !date || !time)
    return res.status(400).json({ error: "doctorName, date and time are required." });
  if (!patientEmail || !patientEmail.includes("@"))
    return res.status(400).json({ error: "A valid email is required." });

  try {
    const doctorDoc = await Doctor.findOne({
      name: { $regex: doctorName.trim(), $options: "i" },
    }).lean();

    if (doctorDoc) {
      // Same doctor, same date
      const sameDocSameDate = await Appointment.findOne({
        patientEmail: patientEmail.toLowerCase().trim(),
        doctorId: doctorDoc._id,
        date,
        status: { $ne: "cancelled" },
      }).lean();
      if (sameDocSameDate) {
        return res.status(409).json({
          error: `You already have an appointment with ${doctorDoc.name} on ${date} at ${sameDocSameDate.time}. Only one appointment per doctor per day is allowed.`,
        });
      }

      // Same time, different doctor
      const timeConflict = await Appointment.findOne({
        patientEmail: patientEmail.toLowerCase().trim(),
        date, time,
        doctorId: { $ne: doctorDoc._id },
        status: { $ne: "cancelled" },
      }).lean();
      if (timeConflict) {
        return res.status(409).json({
          error: `You already have an appointment with ${timeConflict.doctorName} on ${date} at ${time}. You can't book two appointments at the same time slot.`,
        });
      }

      // Slot capacity
      const slotCount = await Appointment.countDocuments({
        doctorId: doctorDoc._id, date, time,
        status: { $ne: "cancelled" },
      });
      if (slotCount >= 5) {
        return res.status(409).json({
          error: `The ${time} slot on ${date} with ${doctorDoc.name} is fully booked. Please choose a different time.`,
        });
      }
    }

    const appt = await Appointment.create({
      sessionId:     sessionId || `session_${Date.now()}`,
      patientName:   patientName   || null,
      patientAge:    patientAge    || null,
      patientGender: patientGender || null,
      patientEmail,
      doctorName:    doctorDoc?.name || doctorName,
      doctorId:      doctorDoc?._id  || null,
      specialty:     specialty || doctorDoc?.specialty || null,
      date, time,
      status:    "confirmed",
      expiresAt: computeExpiresAt(date, time),
    });

    const mapsUrl    = buildMapsUrl(doctorDoc);
    const clinicName = doctorDoc?.clinicName || doctorDoc?.hospital || null;

    sendEmail({
      to:      patientEmail,
      subject: `✅ Appointment Confirmed — ${appt.doctorName}`,
      html:    buildEmailHTML({
        type: "confirmed",
        appointmentId: appt._id.toString(),
        patientName, patientAge, patientGender,
        doctorName:  appt.doctorName,
        specialty:   appt.specialty,
        date, time,
        clinicName, mapsUrl,
      }),
    }).catch(e => console.error("Booking email error:", e.message));

    return res.json({
      message:     `✅ Appointment booked! Confirmation sent to ${patientEmail}.`,
      appointment: appt,
    });
  } catch (err) {
    console.error("Booking error:", err.message);
    return res.status(500).json({ error: "Server error while booking." });
  }
});

/* ── GET /api/appointments/by-email/:email ───────────────────────────────── */
router.get("/by-email/:email", async (req, res) => {
  try {
    const now = new Date();
    const appointments = await Appointment.find({
      patientEmail: decodeURIComponent(req.params.email),
      $or: [
        { expiresAt: { $gt: now } },
        { expiresAt: null },
      ],
    })
      .sort({ createdAt: -1 })
      .lean();
    res.json(appointments);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* ── PATCH /api/appointments/:id/reschedule ──────────────────────────────── */
router.patch("/:id/reschedule", async (req, res) => {
  const { date, time } = req.body;
  if (!date || !time) return res.status(400).json({ error: "date and time are required." });

  try {
    const appt = await Appointment.findById(req.params.id);
    if (!appt) return res.status(404).json({ error: "Appointment not found." });
    if (appt.status === "cancelled")
      return res.status(400).json({ error: "This appointment has already been cancelled." });
    if (!canModify(appt.date, appt.time))
      return res.status(400).json({
        error: "Reschedule window closed. You can only reschedule up to 1 hour before your appointment.",
      });

    // Time conflict on new slot
    const timeConflict = await Appointment.findOne({
      patientEmail: appt.patientEmail,
      date, time,
      _id:    { $ne: appt._id },
      status: { $ne: "cancelled" },
    }).lean();
    if (timeConflict) {
      return res.status(409).json({
        error: `You already have an appointment with ${timeConflict.doctorName} on ${date} at ${time}. Please choose a different time slot.`,
      });
    }

    appt.date          = date;
    appt.time          = time;
    appt.status        = "rescheduled";
    appt.rescheduledAt = new Date();
    appt.expiresAt     = computeExpiresAt(date, time);
    await appt.save();

    // Look up doctor for maps link
    const doctorDoc = appt.doctorId
      ? await Doctor.findById(appt.doctorId).lean()
      : await Doctor.findOne({ name: { $regex: appt.doctorName.trim(), $options: "i" } }).lean();

    const mapsUrl    = buildMapsUrl(doctorDoc);
    const clinicName = doctorDoc?.clinicName || doctorDoc?.hospital || null;

    if (appt.patientEmail) {
      sendEmail({
        to:      appt.patientEmail,
        subject: `🔄 Appointment Rescheduled — ${appt.doctorName}`,
        html:    buildEmailHTML({
          type: "rescheduled",
          appointmentId: appt._id.toString(),
          patientName:   appt.patientName,
          patientAge:    appt.patientAge,
          patientGender: appt.patientGender,
          doctorName:    appt.doctorName,
          specialty:     appt.specialty,
          date, time,
          clinicName, mapsUrl,
        }),
      }).catch(e => console.error("Reschedule email error:", e.message));
    }

    return res.json({ message: `✅ Rescheduled to ${date} at ${time}.`, appointment: appt });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* ── PATCH /api/appointments/:id/cancel ─────────────────────────────────── */
router.patch("/:id/cancel", async (req, res) => {
  try {
    const appt = await Appointment.findById(req.params.id);
    if (!appt) return res.status(404).json({ error: "Appointment not found." });
    if (appt.status === "cancelled")
      return res.status(400).json({ error: "Already cancelled." });
    if (!canModify(appt.date, appt.time))
      return res.status(400).json({
        error: "Cancellation window closed. You can only cancel up to 1 hour before your appointment.",
      });

    appt.status      = "cancelled";
    appt.cancelledAt = new Date();
    appt.expiresAt   = new Date(Date.now() + 60 * 60 * 1000);
    await appt.save();

    // Look up doctor for maps link
    const doctorDoc = appt.doctorId
      ? await Doctor.findById(appt.doctorId).lean()
      : await Doctor.findOne({ name: { $regex: appt.doctorName.trim(), $options: "i" } }).lean();

    const mapsUrl    = buildMapsUrl(doctorDoc);
    const clinicName = doctorDoc?.clinicName || doctorDoc?.hospital || null;

    if (appt.patientEmail) {
      sendEmail({
        to:      appt.patientEmail,
        subject: `❌ Appointment Cancelled — ${appt.doctorName}`,
        html:    buildEmailHTML({
          type: "cancelled",
          appointmentId: appt._id.toString(),
          patientName:   appt.patientName,
          patientAge:    appt.patientAge,
          patientGender: appt.patientGender,
          doctorName:    appt.doctorName,
          specialty:     appt.specialty,
          date:          appt.date,
          time:          appt.time,
          clinicName, mapsUrl,
        }),
      }).catch(e => console.error("Cancel email error:", e.message));
    }

    return res.json({ message: "Appointment cancelled.", appointment: appt });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;