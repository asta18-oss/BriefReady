const mongoose = require('mongoose');

const itemSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 200 },
  category: { type: String, default: 'Constraints', maxlength: 60 },
  status: { type: String, enum: ['confirmed', 'unclear', 'missing'], required: true },
  evidence: { type: String, maxlength: 1000 },
  description: { type: String, default: '', maxlength: 2000 },
  reason: { type: String, maxlength: 1000 },
  decisionNeeded: { type: String, maxlength: 500 },
  question: { type: String, maxlength: 1000 },
  priority: { type: String, enum: ['Critical', 'Important', 'Optional'] },
  addressed: { type: Boolean, default: false },
  decision: { type: String, enum: ['Accepted', 'Rejected'] },
  needsReview: { type: Boolean, default: false },
});

const sectionSchema = new mongoose.Schema({
  heading: { type: String, default: '', maxlength: 200 },
  body: { type: String, default: '', maxlength: 20000 },
}, { _id: false });

const checklistItemSchema = new mongoose.Schema({
  title: { type: String, required: true, maxlength: 200 },
  description: { type: String, default: '', maxlength: 2000 },
  done: { type: Boolean, default: false },
});

const projectSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    text: { type: String, required: true, maxlength: 5000 },
    customName: { type: String, trim: true, maxlength: 120 },
    engine: { type: String, enum: ['rules', 'ai'], default: 'rules' },
    items: [itemSchema],
    conflicts: [new mongoose.Schema({ a: String, b: String, reason: String }, { _id: false })],
    // Brief and checklist are generated from the items until the user saves their own version.
    briefSaved: { type: Boolean, default: false },
    brief: [sectionSchema],
    checklistSaved: { type: Boolean, default: false },
    checklist: [checklistItemSchema],
    added: [{ type: String, maxlength: 300 }],
  },
  { timestamps: true }
);

projectSchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model('Project', projectSchema);
