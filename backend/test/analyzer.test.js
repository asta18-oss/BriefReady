const test = require('node:test');
const assert = require('node:assert/strict');
const { analyseRules } = require('../src/services/analyzer');
const { buildBrief, buildChecklist, groupQuestions, pendingCount, projectName } = require('../src/services/builders');
const { normalise } = require('../src/services/ai');

const SAMPLE = 'Build a modern e-commerce website as soon as possible. It should be easy to use and work on mobile devices.';
const titles = (r, status) => r.items.filter((i) => i.status === status).map((i) => i.title);

test('sample request is classified into Confirmed / Unclear / Missing', () => {
  const r = analyseRules(SAMPLE);
  assert.deepEqual(titles(r, 'confirmed'), ['E-commerce website', 'Mobile support']);
  assert.deepEqual(titles(r, 'unclear'), ['Design style', 'Timeline', 'Ease of use']);
  assert.ok(titles(r, 'missing').includes('Target users'));
  assert.ok(titles(r, 'missing').includes('Acceptance criteria'));
});

test('evidence is always copied verbatim from the request', () => {
  const r = analyseRules(SAMPLE);
  for (const i of r.items.filter((x) => x.evidence)) assert.ok(SAMPLE.includes(i.evidence), i.evidence);
});

test('ambiguity detection attaches a question and priority', () => {
  const r = analyseRules(SAMPLE);
  const t = r.items.find((i) => i.title === 'Timeline');
  assert.equal(t.priority, 'Critical');
  assert.match(t.question, /first version/);
  assert.equal(r.items.find((i) => i.title === 'Design style').evidence.toLowerCase(), 'modern');
});

test('conflict detection', () => {
  const r = analyseRules('We need online payments. No online payments please. It is urgent but there is no rush.');
  const reasons = r.conflicts.map((c) => c.reason);
  assert.ok(reasons.some((x) => /Payments/.test(x)));
  assert.ok(reasons.some((x) => /Urgency/.test(x)));
});

test('two different budgets or deadlines are flagged', () => {
  const r = analyseRules('Budget is $500 for the site, maybe $2,000 later. Deliver within 2 weeks, or within 3 months.');
  const reasons = r.conflicts.map((c) => c.reason);
  assert.ok(reasons.includes('Two different budget amounts are mentioned.'));
  assert.ok(reasons.includes('Two different delivery times are mentioned.'));
});

test('negated mention becomes Unclear, not Confirmed', () => {
  const r = analyseRules('Build a portfolio website with no payments.');
  assert.ok(titles(r, 'unclear').includes('Payments'));
  assert.ok(!titles(r, 'confirmed').includes('Payments'));
});

test('a clear request has no false conflicts', () => {
  assert.equal(analyseRules(SAMPLE).conflicts.length, 0);
});

test('brief, checklist and questions are built from the analysis', () => {
  const r = analyseRules(SAMPLE);
  const p = { text: SAMPLE, ...r };
  const brief = buildBrief(p);
  assert.equal(brief.length, 12);
  assert.equal(brief[0].heading, 'Project title');
  assert.match(brief[0].body, /e-commerce website/i);
  assert.match(brief[11].body, /To be confirmed/);
  assert.deepEqual(buildChecklist(p).map((c) => c.title), ['E-commerce website']);
  const q = groupQuestions(p);
  assert.deepEqual(q.groups.map((g) => g.priority), ['Critical', 'Important', 'Optional']);
  assert.ok(q.copyText.startsWith('Hello, before we start'));
  assert.equal(q.openCount, pendingCount(p));
});

test('rejected and addressed questions drop out of the open count', () => {
  const p = { text: SAMPLE, ...analyseRules(SAMPLE) };
  const before = pendingCount(p);
  p.items.find((i) => i.question).decision = 'Rejected';
  p.items.filter((i) => i.question)[1].addressed = true;
  assert.equal(pendingCount(p), before - 2);
});

test('project name uses the goal phrase, else the start of the text', () => {
  assert.match(projectName({ text: SAMPLE, ...analyseRules(SAMPLE) }), /e-commerce website/i);
  assert.equal(projectName({ text: 'x'.repeat(80), items: [] }).length, 40);
});

test('AI output is validated against the original text', () => {
  const text = 'We want a modern shop by June.';
  const out = normalise({
    items: [
      { title: 'Shop', category: 'Project Goals', status: 'confirmed', evidence: 'a modern shop', description: 'd' },
      { title: 'Invented', category: 'Features', status: 'confirmed', evidence: 'loyalty points', description: 'd' },
      { title: 'Style', category: 'Constraints', status: 'unclear', evidence: 'MODERN', question: 'Which style?', priority: 'High' },
      { title: 'Users', category: 'Users', status: 'missing', question: 'Who is it for?' },
    ],
    conflicts: [{ a: 'modern', b: 'not in text', reason: 'x' }],
  }, text);
  assert.deepEqual(out.items.map((i) => i.title), ['Shop', 'Style', 'Users']); // invented confirmed item dropped
  assert.equal(out.items[1].evidence, 'modern'); // re-copied from the text
  assert.equal(out.items[1].priority, 'Important'); // invalid priority corrected
  assert.equal(out.conflicts.length, 0); // quotes not in the text are dropped
  assert.equal(normalise({ nope: 1 }, text), null);
});

test('very long unpunctuated spans keep evidence short and valid for storage', () => {
  const text = 'It must work ' + 'really smoothly and '.repeat(100) + 'on mobile phones';
  const r = analyseRules(text);
  for (const i of r.items) {
    assert.ok((i.evidence || '').length <= 200);
    assert.ok((i.description || '').length <= 2000);
    if (i.evidence) assert.ok(text.includes(i.evidence));
  }
});
