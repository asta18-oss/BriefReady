const express = require('express');
const rateLimit = require('express-rate-limit');
const config = require('../config');
const Project = require('../models/Project');
const { requireAuth } = require('../middleware/auth');
const { analyse } = require('../services/analysis');
const { buildBrief, buildChecklist, groupQuestions, projectName } = require('../services/builders');
const { itemOut, projectOut, projectSummary } = require('../services/serializers');
const activity = require('../services/activity');
const { HttpError, asyncHandler, requireId, isObj, str, oneOf, bool } = require('../utils');

const router = express.Router();
router.use(requireAuth);

const STATUSES = ['confirmed', 'unclear', 'missing'];
const PRIORITIES = ['Critical', 'Important', 'Optional'];
const SAMPLES = [
  'Create a simple portfolio website with a contact page.',
  'Build a mobile app for students to log in and check results within 3 weeks.',
];

const analyseLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many analyses. Please wait a few minutes.' },
});

const body = (req) => (isObj(req.body) ? req.body : {});

function cleanRequestText(v) {
  const { minRequestChars: min, requestChars: max } = config.limits;
  if (typeof v !== 'string') throw new HttpError(400, `Paste a request of at least ${min} characters.`, { text: 'Required.' });
  const text = v.trim();
  if (text.length < min) throw new HttpError(400, `Paste a request of at least ${min} characters.`, { text: `At least ${min} characters.` });
  if (text.length > max) throw new HttpError(400, `The request is limited to ${max} characters.`, { text: `At most ${max} characters.` });
  return text;
}

async function load(req) {
  const id = requireId(req.params.id, 'Project');
  const project = await Project.findOne({ _id: id, user: req.user._id });
  if (!project) throw new HttpError(404, 'Project not found.');
  return project;
}

function findItem(project, itemId) {
  requireId(itemId, 'Item');
  const item = project.items.id(itemId);
  if (!item) throw new HttpError(404, 'Item not found.');
  return item;
}

// ---------- Projects: list / create / seed ----------

router.get('/', asyncHandler(async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
  const status = typeof req.query.status === 'string' ? req.query.status : '';
  const sort = ['new', 'old', 'name'].includes(req.query.sort) ? req.query.sort : 'new';

  let list = await Project.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(500);
  if (status) list = list.filter((p) => (p.briefSaved ? 'Brief saved' : 'In review') === status);
  if (q) list = list.filter((p) => (projectName(p) + ' ' + p.text).toLowerCase().includes(q));
  if (sort === 'old') list.reverse();
  if (sort === 'name') list.sort((a, b) => projectName(a).localeCompare(projectName(b)));
  res.json({ projects: list.map(projectSummary) });
}));

router.post('/', analyseLimiter, asyncHandler(async (req, res) => {
  const text = cleanRequestText(body(req).text);
  const result = await analyse(text);
  const project = await Project.create({ user: req.user._id, text, ...result });
  await activity.log(req.user._id, 'Analysis saved');
  res.status(201).json({ project: projectOut(project) });
}));

router.post('/seed', analyseLimiter, asyncHandler(async (req, res) => {
  const have = await Project.find({ user: req.user._id }).select('text').lean();
  const fresh = SAMPLES.filter((t) => !have.some((p) => p.text === t));
  const added = [];
  for (const [n, text] of fresh.entries()) {
    const result = await analyse(text);
    const createdAt = new Date(Date.now() - 86400000 * (n + 1));
    added.push(await Project.create({ user: req.user._id, text, createdAt, ...result }));
  }
  if (added.length) await activity.log(req.user._id, 'Sample projects added');
  res.status(added.length ? 201 : 200).json({ added: added.length, projects: added.map(projectSummary) });
}));

// ---------- One project: read / rename / re-analyse / delete ----------

router.get('/:id', asyncHandler(async (req, res) => {
  res.json({ project: projectOut(await load(req)) });
}));

router.patch('/:id', asyncHandler(async (req, res) => {
  const project = await load(req);
  const b = body(req);
  if (b.name !== undefined) project.customName = b.name === '' || b.name === null ? undefined : str(b.name, 'name', { max: 120 });
  await project.save();
  res.json({ project: projectOut(project) });
}));

// Run the analysis again on the stored (or newly supplied) text. Resets edits, brief and checklist.
router.post('/:id/reanalyse', analyseLimiter, asyncHandler(async (req, res) => {
  const project = await load(req);
  const b = body(req);
  if (b.text !== undefined) project.text = cleanRequestText(b.text);
  const result = await analyse(project.text);
  project.items = result.items;
  project.conflicts = result.conflicts;
  project.engine = result.engine;
  project.briefSaved = false;
  project.brief = [];
  project.checklistSaved = false;
  project.checklist = [];
  await project.save();
  await activity.log(req.user._id, 'Analysis updated');
  res.json({ project: projectOut(project) });
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  const project = await load(req);
  await project.deleteOne();
  await activity.log(req.user._id, 'Project deleted');
  res.json({ ok: true });
}));

// ---------- Requirement items ----------

router.post('/:id/items', asyncHandler(async (req, res) => {
  const project = await load(req);
  const b = body(req);
  if (project.items.length >= 100) throw new HttpError(400, 'A project can hold at most 100 items.');
  const item = {
    title: str(b.title, 'title', { max: 200 }),
    category: str(b.category, 'category', { max: 60, required: false }) || 'Constraints',
    status: oneOf(b.status, 'status', STATUSES),
    description: str(b.description, 'description', { max: 2000, required: false }) || (b.status === 'missing' ? 'To be confirmed' : ''),
  };
  const evidence = str(b.evidence, 'evidence', { max: 1000, required: false });
  if (evidence) item.evidence = evidence;
  const question = str(b.question, 'question', { max: 1000, required: false });
  if (question) {
    item.question = question;
    item.priority = b.priority !== undefined ? oneOf(b.priority, 'priority', PRIORITIES) : 'Important';
  }
  project.items.push(item);
  await project.save();
  res.status(201).json({ item: itemOut(project.items[project.items.length - 1]) });
}));

router.patch('/:id/items/:itemId', asyncHandler(async (req, res) => {
  const project = await load(req);
  const item = findItem(project, req.params.itemId);
  const b = body(req);

  if (b.description !== undefined) item.description = str(b.description, 'description', { max: 2000, required: false }) || '';
  if (b.needsReview !== undefined) item.needsReview = bool(b.needsReview, 'needsReview');
  if (b.addressed !== undefined) item.addressed = bool(b.addressed, 'addressed');
  if (b.priority !== undefined) item.priority = oneOf(b.priority, 'priority', PRIORITIES);
  if (b.decision !== undefined) item.decision = b.decision === null ? undefined : oneOf(b.decision, 'decision', ['Accepted', 'Rejected']);
  if (b.question !== undefined) {
    const q = str(b.question, 'question', { max: 1000, required: false });
    if (q) item.question = q; // an empty edit keeps the existing question
  }
  if (b.title !== undefined) item.title = str(b.title, 'title', { max: 200 });
  if (b.status !== undefined) item.status = oneOf(b.status, 'status', STATUSES);

  await project.save();
  res.json({ item: itemOut(item), needsReview: projectOut(project).needsReview });
}));

router.delete('/:id/items/:itemId', asyncHandler(async (req, res) => {
  const project = await load(req);
  findItem(project, req.params.itemId).deleteOne();
  await project.save();
  res.json({ ok: true });
}));

// ---------- Clarification questions ----------

router.get('/:id/questions', asyncHandler(async (req, res) => {
  const project = await load(req);
  const { groups, openCount, copyText } = groupQuestions(project);
  res.json({
    groups: groups.map((g) => ({ priority: g.priority, questions: g.questions.map(itemOut) })),
    openCount,
    copyText,
  });
}));

// ---------- Project brief ----------

const sectionsOut = (list) => list.map((s) => ({ heading: s.heading, body: s.body }));

router.get('/:id/brief', asyncHandler(async (req, res) => {
  const project = await load(req);
  res.json({
    saved: !!project.briefSaved,
    sections: project.briefSaved ? sectionsOut(project.brief) : buildBrief(project),
  });
}));

router.put('/:id/brief', asyncHandler(async (req, res) => {
  const project = await load(req);
  const raw = body(req).sections;
  if (!Array.isArray(raw) || raw.length > 60) throw new HttpError(400, 'sections must be a list of up to 60 sections.');
  const sections = raw.map((s) => {
    if (!isObj(s)) throw new HttpError(400, 'Each section needs a heading and body.');
    return {
      heading: str(s.heading, 'heading', { max: 200, required: false }) || '',
      body: typeof s.body === 'string' ? s.body.slice(0, 20000) : '',
    };
  });
  const first = !project.briefSaved;
  project.brief = sections;
  project.briefSaved = true;
  await project.save();
  if (first) await activity.log(req.user._id, 'Brief saved');
  res.json({ saved: true, sections: sectionsOut(project.brief) });
}));

// Reset: drop the saved edits and return the freshly generated brief.
router.delete('/:id/brief', asyncHandler(async (req, res) => {
  const project = await load(req);
  project.briefSaved = false;
  project.brief = [];
  await project.save();
  res.json({ saved: false, sections: buildBrief(project) });
}));

// ---------- Deliverables checklist ----------

const checklistOut = (project) => {
  const items = project.checklistSaved
    ? project.checklist.map((c) => ({ id: String(c._id), title: c.title, description: c.description || '', done: !!c.done }))
    : buildChecklist(project);
  const pending = project.items.filter((i) => i.status !== 'confirmed').map((i) => i.title).concat(project.added || []);
  return { saved: !!project.checklistSaved, items, added: [...(project.added || [])], pending };
};

router.get('/:id/checklist', asyncHandler(async (req, res) => {
  res.json(checklistOut(await load(req)));
}));

router.put('/:id/checklist', asyncHandler(async (req, res) => {
  const project = await load(req);
  const raw = body(req).items;
  if (!Array.isArray(raw) || raw.length > 200) throw new HttpError(400, 'items must be a list of up to 200 checklist items.');
  project.checklist = raw.map((c) => {
    if (!isObj(c)) throw new HttpError(400, 'Each checklist item needs a title.');
    return {
      title: str(c.title, 'title', { max: 200 }),
      description: str(c.description, 'description', { max: 2000, required: false }) || '',
      done: c.done === undefined ? false : bool(c.done, 'done'),
    };
  });
  project.checklistSaved = true;
  await project.save();
  res.json(checklistOut(project));
}));

router.delete('/:id/checklist', asyncHandler(async (req, res) => {
  const project = await load(req);
  project.checklistSaved = false;
  project.checklist = [];
  await project.save();
  res.json(checklistOut(project));
}));

// "Pending confirmation" items the user adds by hand.
router.post('/:id/pending', asyncHandler(async (req, res) => {
  const project = await load(req);
  if ((project.added || []).length >= 100) throw new HttpError(400, 'Too many pending items.');
  project.added.push(str(body(req).text, 'text', { max: 300 }));
  await project.save();
  res.status(201).json(checklistOut(project));
}));

router.delete('/:id/pending/:index', asyncHandler(async (req, res) => {
  const project = await load(req);
  const n = Number(req.params.index);
  if (!Number.isInteger(n) || n < 0 || n >= project.added.length) throw new HttpError(404, 'Pending item not found.');
  project.added.splice(n, 1);
  await project.save();
  res.json(checklistOut(project));
}));

module.exports = router;
