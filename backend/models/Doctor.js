const mongoose = require("mongoose");
const DoctorSchema = new mongoose.Schema({
  name:           { type: String, required: true },
  specialty:      { type: String, required: true },
  specialtyIcon:  { type: String },
  qualifications: [{ type: String }],
  experience:     { type: Number, default: 0 },
  // ── Clinic / location info ──────────────────────────────────────────────
  hospital:       { type: String },   // kept for backward compatibility
  clinicName:     { type: String },   // explicit display name, e.g. "Heart Care Institute"
  location:       { type: String },   // area/locality, e.g. "Ramna Road"
  city:           { type: String, required: true },
  lat:            { type: Number },   // for "Find on Google Maps"
  lng:            { type: Number },
  phone:          { type: String },
  consultationFee:{ type: Number, default: 0 },
  discountPercent:{ type: Number, default: 0 },
  rating:         { type: Number, default: 0 },
  totalReviews:   { type: Number, default: 0 },
  availableDays:  [{ type: String }],
  availableTime:  { type: String },
  dailyPatients:  { type: Number, default: 0 },
  services:       [{ type: String }],
  keywords:       [{ type: String }],
  gender:         { type: String, enum: ["Male","Female","Other"], default: "Male" },
  available:      { type: Boolean, default: true },
  imageUrl:       { type: String },
});
DoctorSchema.index({ name:"text", specialty:"text", city:"text", keywords:"text" });
DoctorSchema.index({ specialty: 1 });
DoctorSchema.index({ city: 1 });
DoctorSchema.index({ city: 1, specialty: 1 });
module.exports = mongoose.model("Doctor", DoctorSchema);