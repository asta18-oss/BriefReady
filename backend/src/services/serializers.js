const { projectName, pendingCount } = require('./builders');

const userOut = (u) => ({
  id: String(u._id),
  name: u.name,
  email: u.email,
  accountType: u.accountType,
  prefs: { calm: !!u.prefs?.calm, quiet: !!u.prefs?.quiet, collapsed: !!u.prefs?.collapsed },
  joinedAt: u.createdAt,
  isDemo: !!u.isDemo,
});

const itemOut = (i) => ({
  id: String(i._id),
  title: i.title,
  category: i.category,
  status: i.status,
  evidence: i.evidence || null,
  description: i.description || '',
  reason: i.reason || null,
  decisionNeeded: i.decisionNeeded || null,
  question: i.question || null,
  priority: i.priority || null,
  addressed: !!i.addressed,
  decision: i.decision || null,
  needsReview: !!i.needsReview,
});

const statusOf = (p) => (p.briefSaved ? 'Brief saved' : 'In review');

const projectSummary = (p) => ({
  id: String(p._id),
  name: projectName(p),
  createdAt: p.createdAt,
  updatedAt: p.updatedAt,
  engine: p.engine,
  confirmed: p.items.filter((i) => i.status === 'confirmed').length,
  unclear: p.items.filter((i) => i.status === 'unclear').length,
  missing: p.items.filter((i) => i.status === 'missing').length,
  pending: pendingCount(p),
  briefSaved: !!p.briefSaved,
  status: statusOf(p),
});

const projectOut = (p) => ({
  ...projectSummary(p),
  text: p.text,
  items: p.items.map(itemOut),
  conflicts: (p.conflicts || []).map((c) => ({ a: c.a, b: c.b, reason: c.reason })),
  needsReview: p.items.filter((i) => i.needsReview).length + (p.conflicts || []).length,
});

module.exports = { userOut, itemOut, projectSummary, projectOut, statusOf };
