const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
  name:         { type: String, required: true },
  email:        { type: String, required: true, unique: true },
  password:     { type: String, default: null },      // null for Google users
  googleId:     { type: String, default: null },
  avatar:       { type: String, default: null },
  createdAt:    { type: Date, default: Date.now },
});

module.exports = mongoose.model("User", userSchema);