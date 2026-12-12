const express = require('express');
const mongoose = require('mongoose');
const Project = require('../models/Project');
const { requireAuth } = require('../middleware/auth');
const { projectSummary } = require('../services/serializers');
const { engineInfo } = require('../services/analysis');
const activity = require('../services/activity');
const { asyncHandler } = require('../utils');

const router = express.Router();

// Public: lets the frontend show which analysis engine is active.
router.get('/health', (req, res) => {
  res.json({ ok: true, engine: engineInfo(), database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected' });
});

router.get('/activity', requireAuth, asyncHandler(async (req, res) => {
  res.json({ activity: await activity.recent(req.user._id, 6) });
}));

router.get('/dashboard', requireAuth, asyncHandler(async (req, res) => {
  const list = await Project.find({ user: req.user._id }).sort({ createdAt: -1 });
  const summaries = list.map(projectSummary);
  res.json({
    stats: {
      totalAnalyses: summaries.length,
      briefsSaved: summaries.filter((s) => s.briefSaved).length,
      pendingClarifications: summaries.reduce((n, s) => n + s.pending, 0),
      savedProjects: summaries.length,
    },
    recent: summaries.slice(0, 3),
    activity: await activity.recent(req.user._id, 6),
  });
}));

module.exports = router;
