// backend/routes/doctors.js
const express = require("express");
const router  = express.Router();
const Doctor  = require("../models/Doctor");

/* GET /api/doctors?specialty=Cardiology&name=sharma&city=Mumbai */
router.get("/", async (req, res) => {
  try {
    const { specialty, name, city, available } = req.query;
    const query = {};

    if (specialty) query.specialty = { $regex: specialty.trim(), $options: "i" };
    if (name)      query.name      = { $regex: name.trim(),      $options: "i" };
    if (city)      query.city      = { $regex: city.trim(),      $options: "i" };
    if (available === "true") query.available = true;

    const doctors = await Doctor.find(query)
      .sort({ rating: -1, experience: -1 })
      .lean();

    res.json(doctors);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* GET /api/doctors/:id */
router.get("/:id", async (req, res) => {
  try {
    const doc = await Doctor.findById(req.params.id).lean();
    if (!doc) return res.status(404).json({ error: "Doctor not found" });
    res.json(doc);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;