const mongoose = require("mongoose");

const AppointmentSchema = new mongoose.Schema(
  {
    sessionId:     { type: String },
    patientName:   { type: String, default: null },
    patientAge:    { type: Number, default: null },
    patientGender: { type: String, default: null },
    patientEmail:  { type: String, required: true, lowercase: true, trim: true },
    doctorName:    { type: String, required: true },
    doctorId:      { type: mongoose.Schema.Types.ObjectId, ref: "Doctor", default: null },
    specialty:     { type: String, default: null },
    date:          { type: String, required: true },   // "YYYY-MM-DD"
    time:          { type: String, required: true },   // "9:30 AM"
    status: {
      type:    String,
      enum:    ["confirmed", "rescheduled", "cancelled"],
      default: "confirmed",
    },
    rescheduledAt: { type: Date, default: null },
    cancelledAt:   { type: Date, default: null },

    // ── Auto-delete: set to appointment datetime + 2 hours ────────────────
    // MongoDB TTL index watches this field and removes the document once
    // the datetime passes (expireAfterSeconds: 0 means "at that exact moment")
    expiresAt: { type: Date, default: null },
  },
  { timestamps: true }
);

// TTL index — MongoDB removes the document automatically when expiresAt is reached
AppointmentSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model("Appointment", AppointmentSchema);