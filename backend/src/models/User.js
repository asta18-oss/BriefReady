const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 200 },
    passwordHash: { type: String, required: true },
    accountType: {
      type: String,
      enum: ['Freelancer', 'Software team', 'Project coordinator', 'Project owner'],
      default: 'Freelancer',
    },
    prefs: {
      calm: { type: Boolean, default: false },
      quiet: { type: Boolean, default: false },
      collapsed: { type: Boolean, default: false },
    },
    isDemo: { type: Boolean, default: false },
    tokenVersion: { type: Number, default: 0 },
  },
  { timestamps: true }
);

module.exports = mongoose.model('User', userSchema);
