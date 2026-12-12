// Builds the project brief, deliverables checklist and grouped clarification questions
// from a project's analysed items. Pure functions: no database access.
const { priorityFor, PRIORITY_ORDER } = require('./analyzer');

const NOT_DELIVERABLE = ['Deadlines', 'Constraints'];

function projectName(p) {
  if (p.customName) return p.customName;
  const goal = (p.items || []).find((i) => i.category === 'Project Goals' && i.evidence);
  return (goal && goal.evidence) || String(p.text || '').slice(0, 40);
}

function buildBrief(p) {
  const items = p.items || [];
  const conflicts = p.conflicts || [];
  const pick = (cats) => {
    const l = items.filter((i) => cats.includes(i.category));
    const out = l.filter((i) => i.status === 'confirmed').map((i) => '• ' + i.description)
      .concat(l.filter((i) => i.status === 'unclear').map((i) => `• To be confirmed (unclear: “${i.evidence || i.title}”)`));
    return out.join('\n') || 'To be confirmed';
  };
  const confirmed = items.filter((i) => i.status === 'confirmed');
  const goal = confirmed.find((i) => i.category === 'Project Goals');
  const list = (arr) => arr.join('\n');
  return [
    ['Project title', goal ? goal.evidence : 'To be confirmed'],
    ['Project overview', 'Original request: “' + p.text + '”'],
    ['Project objectives', pick(['Project Goals'])],
    ['Target users', pick(['Users'])],
    ['Confirmed requirements', list(confirmed.map((i) => '• ' + i.description)) || 'To be confirmed'],
    ['Pages and features', pick(['Pages', 'Features'])],
    ['Confirmed deliverables', list(confirmed.filter((i) => !NOT_DELIVERABLE.includes(i.category)).map((i) => '• ' + i.title)) || 'To be confirmed'],
    ['Responsibilities', pick(['Responsibilities'])],
    ['Constraints', pick(['Constraints'])],
    ['Deadlines', pick(['Deadlines'])],
    ['Pending decisions',
      list(items.filter((i) => i.status !== 'confirmed').map((i) => '• ' + i.title).concat(conflicts.map((c) => '• Conflict: ' + c.reason)))
        || 'None found by the analysis. Please review.'],
    ['Acceptance criteria', pick(['Acceptance Criteria'])],
  ].map(([heading, body]) => ({ heading, body }));
}

function buildChecklist(p) {
  return (p.items || [])
    .filter((i) => i.status === 'confirmed' && !NOT_DELIVERABLE.includes(i.category))
    .map((i) => ({ title: i.title, description: i.description, done: false }));
}

function groupQuestions(p) {
  const asked = (p.items || []).filter((i) => i.question && i.decision !== 'Rejected');
  const groups = PRIORITY_ORDER.map((priority) => ({
    priority,
    questions: asked.filter((i) => priorityFor(i) === priority),
  }));
  const open = asked
    .filter((i) => !i.addressed)
    .sort((a, b) => PRIORITY_ORDER.indexOf(priorityFor(a)) - PRIORITY_ORDER.indexOf(priorityFor(b)));
  const copyText = open.length
    ? 'Hello, before we start, could you help me with these questions?\n\n'
      + open.map((i, n) => `${n + 1}. ${i.question}`).join('\n') + '\n\nThank you.'
    : '';
  return { groups, openCount: open.length, copyText };
}

function pendingCount(p) {
  return (p.items || []).filter((i) => i.question && !i.addressed && i.decision !== 'Rejected').length;
}

module.exports = { buildBrief, buildChecklist, groupQuestions, pendingCount, projectName };
