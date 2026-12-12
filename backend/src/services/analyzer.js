// Rule-based requirement analysis. No AI needed. Evidence is always copied from the pasted text.
// Status values: confirmed | unclear | missing

const STATED = [
  ['E-commerce website', 'Project Goals', /e-?commerce (website|site|store|app)/i],
  ['Website or app', 'Project Goals', /\b(web ?site|web app|mobile app|portal|app)\b/i],
  ['Mobile support', 'Constraints', /(work|works|usable|responsive)[^.,;]*\b(mobile|phones?)[^.,;]*|mobile[- ](friendly|responsive)/i],
  ['Named pages', 'Pages', /\b(home|about|contact|product|checkout|login) page\b/i],
  ['Payments', 'Integrations', /\b(online payments?|payments?|payment gateway|UPI)\b/i],
  ['User accounts', 'Features', /\b(user login|sign ?up|log ?in|user accounts?)\b/i],
  ['Delivery date', 'Deadlines', /\b(by|before|within|in) (\d+ (days?|weeks?|months?)|\d{1,2} (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\w*)\b/i],
  ['Budget', 'Constraints', /(₹|\$|Rs\.? ?)\s?[\d,]+/i],
];

// [pattern, title, why it is unclear, what decision is needed, question, priority]
const VAGUE = [
  [/\bmodern\b/i, 'Design style', 'No design reference or measure is given.', 'What the design should look like', 'Can you share two or three websites whose design you like?', 'Important'],
  [/\b(as soon as possible|asap|quickly|urgent(ly)?|soon)\b/i, 'Timeline', 'No date or milestone is given.', 'A target date', 'What date do you need the first version by?', 'Critical'],
  [/\b(easy to use|user[- ]friendly|simple|intuitive)\b/i, 'Ease of use', '“Easy” depends on who is using it.', 'Users and key tasks', 'Who will use it, and which tasks must be easy?', 'Important'],
  [/\b(fast|quick loading|high performance)\b/i, 'Speed', 'No loading target is given.', 'A measurable target', 'How quickly should pages load, and on what connection?', 'Important'],
  [/\b(attractive|beautiful|nice|professional|clean|sleek|stunning)\b/i, 'Visual quality', 'This is a matter of taste.', 'Visual references', 'Do you have brand colours, a logo or examples?', 'Optional'],
  [/\b(secure|safe|robust|reliable)\b/i, 'Security and reliability', 'No standard or requirement is named.', 'Concrete security needs', 'Which security needs apply, such as login protection, payment safety or data privacy rules?', 'Important'],
  [/\b(scalable|scale|lots of users|many users|high traffic)\b/i, 'Scale', 'No expected number of users is given.', 'An expected load', 'How many users or orders do you expect at launch and in a year?', 'Important'],
  [/\b(flexible|customi[sz]able|configurable)\b/i, 'Flexibility', 'It is not said what must be changeable.', 'What should be adjustable', 'Which parts should you be able to change yourself?', 'Optional'],
  [/\b(etc\.?|and so on|and more|things like|something like|similar to)\b/i, 'Open-ended scope', 'The list is left open, so scope is not fixed.', 'The full list of items', 'Can you list everything that must be included in the first version?', 'Important'],
  [/\b(cheap|affordable|low[- ]cost|low budget)\b/i, 'Cost expectation', 'No amount is given.', 'A budget range', 'What budget range do you have in mind?', 'Critical'],
  [/\b(latest|cutting[- ]edge|best|state[- ]of[- ]the[- ]art)\b/i, 'Technology expectation', 'No technology or standard is named.', 'Technology preferences or limits', 'Do you have any technology or platform preferences or limits?', 'Optional'],
];

// [title, category, pattern that settles it, question, priority]
const MISSING = [
  ['Target users', 'Users', /\b(customers?|students?|users? (are|include)|audience|clients?|visitors?)\b/i, 'Who is this for?', 'Critical'],
  ['Pages and features', 'Pages', /\b(pages?|features?|cart|search|checkout|login)\b/i, 'Which pages and features must the first version have?', 'Critical'],
  ['Content provider', 'Content', /\b(content|images|photos|text) (will|is|are|provided)\b/i, 'Who will provide the text, images and product details?', 'Important'],
  ['Payment options', 'Integrations', /\b(payments?|UPI|COD)\b/i, 'Do you need online payments? Which methods?', 'Important'],
  ['Responsibilities', 'Responsibilities', /\b(we will|you will|responsible)\b/i, 'Who handles content, hosting and maintenance?', 'Important'],
  ['Acceptance criteria', 'Acceptance Criteria', /\b(acceptance|complete when|done when)\b/i, 'What must work for you to accept the project as complete?', 'Critical'],
];

const CLASH = [
  [/\b(asap|as soon as possible|urgent)/i, /\bno (rush|hurry|deadline)\b/i, 'Urgency and no deadline are both stated.'],
  [/\bonline payments?\b/i, /\b(no|without) (online )?payments?\b/i, 'Payments appear to be both requested and excluded.'],
  [/\bfree\b/i, /(₹|\$|budget)/i, '“Free” and a budget are both mentioned.'],
  [/\b(mobile app|android|ios)\b/i, /\b(no|without|not) (a )?(mobile|app)\b/i, 'A mobile app appears to be both requested and excluded.'],
  [/\b(cheap|low[- ]cost|low budget|affordable)\b/i, /\b(premium|high[- ]end|luxury|enterprise[- ]grade)\b/i, 'A low cost and a premium result are both asked for.'],
  [/\b(simple|minimal|basic|small)\b/i, /\b(complex|advanced|full[- ]featured|many features|everything|all features)\b/i, 'A simple scope and a large scope are both asked for.'],
  [/\b(no login|without login|no accounts?)\b/i, /\b(user login|sign ?up|log ?in|user accounts?|dashboard for users)\b/i, 'Login appears to be both requested and excluded.'],
];

const PRIORITY_ORDER = ['Critical', 'Important', 'Optional'];
const EV_MAX = 200;
const ev = (m) => m[0].slice(0, EV_MAX).trim();

function priorityFor(item) {
  if (item.priority) return item.priority;
  if (item.title === 'Timeline') return 'Critical';
  if (item.title === 'Visual quality') return 'Optional';
  return 'Important';
}

function findDistinct(text, re) {
  const g = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g');
  const seen = new Map();
  for (const m of text.matchAll(g)) {
    const key = m[0].toLowerCase().replace(/[\s,.]/g, '');
    if (!seen.has(key)) seen.set(key, m[0]);
  }
  return [...seen.values()];
}

function analyseRules(text) {
  const items = [];

  // 1. Stated requirements (Confirmed), or Unclear when written with a negative.
  for (const [title, category, re] of STATED) {
    const m = text.match(re);
    if (!m) continue;
    if (title === 'Website or app' && items.some((i) => i.title === 'E-commerce website')) continue;
    const neg = /\b(no|not|without|don['’]?t( need| want)?)\s+(an? |any )?$/i.test(text.slice(0, m.index));
    const quote = ev(m);
    items.push(
      neg
        ? {
            title, category, status: 'unclear', evidence: quote,
            description: 'Mentioned with a negative.',
            reason: 'It may be excluded from scope.',
            decisionNeeded: 'In or out of scope',
            question: `Please confirm: is “${quote}” excluded?`,
            priority: 'Important',
          }
        : { title, category, status: 'confirmed', evidence: quote, description: `The request states “${quote}”.` }
    );
  }

  // 2. Ambiguity detection (Unclear).
  for (const [re, title, reason, decisionNeeded, question, priority] of VAGUE) {
    const m = text.match(re);
    if (!m) continue;
    items.push({
      title,
      category: title === 'Timeline' ? 'Deadlines' : 'Constraints',
      status: 'unclear',
      evidence: ev(m),
      description: `“${ev(m)}” needs a definition.`,
      reason, decisionNeeded, question, priority,
    });
  }

  // 3. Missing information.
  for (const [title, category, re, question, priority] of MISSING) {
    if (re.test(text)) continue;
    items.push({
      title, category, status: 'missing',
      description: 'To be confirmed',
      reason: 'The request doesn’t settle this, and it affects scope.',
      question, priority,
    });
  }

  // 4. Conflict detection.
  const conflicts = CLASH.filter(([a, b]) => a.test(text) && b.test(text)).map(([a, b, reason]) => ({
    a: text.match(a)[0], b: text.match(b)[0], reason,
  }));

  const budgets = findDistinct(text, /(₹|\$|Rs\.? ?)\s?\d[\d,]*(\.\d+)?\s?(k|lakhs?|million)?/i);
  if (budgets.length > 1) {
    conflicts.push({ a: budgets[0], b: budgets[1], reason: 'Two different budget amounts are mentioned.' });
  }
  const spans = findDistinct(text, /\b(?:within|in|by)\s+\d+\s+(?:days?|weeks?|months?)\b/i);
  if (spans.length > 1) {
    conflicts.push({ a: spans[0], b: spans[1], reason: 'Two different delivery times are mentioned.' });
  }

  for (const i of items) if (i.question) i.priority = priorityFor(i);
  return { items, conflicts };
}

module.exports = { analyseRules, priorityFor, PRIORITY_ORDER };
