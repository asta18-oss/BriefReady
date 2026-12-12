// Optional AI analysis. Only used when ANTHROPIC_API_KEY or OPENAI_API_KEY is set.
// Any failure returns null so the caller falls back to the rule-based engine.
const config = require('../config');

const STATUSES = new Set(['confirmed', 'unclear', 'missing']);
const PRIORITIES = new Set(['Critical', 'Important', 'Optional']);
const CATEGORIES = ['Project Goals', 'Users', 'Pages', 'Features', 'Content', 'Integrations', 'Responsibilities', 'Constraints', 'Deadlines', 'Acceptance Criteria'];

const SYSTEM = `You analyse a client's project request for a developer. Reply with JSON only, no prose.
Schema: {"items":[{"title":str,"category":str,"status":"confirmed|unclear|missing","evidence":str,"description":str,"reason":str,"decisionNeeded":str,"question":str,"priority":"Critical|Important|Optional"}],"conflicts":[{"a":str,"b":str,"reason":str}]}
Rules:
- "confirmed": the request clearly states it. "evidence" MUST be an exact quote copied from the request.
- "unclear": the request mentions it vaguely (for example "modern", "ASAP", "easy to use"). "evidence" is the exact vague phrase. Give "reason", "decisionNeeded" and a "question".
- "missing": important information the request does not give. Leave "evidence" empty. Give a "question".
- Never invent facts. Use only these categories: ${CATEGORIES.join(', ')}.
- "conflicts": pairs of exact quotes (a, b) that contradict each other. Empty array if none.
- Questions are short and polite. Priority reflects how much the answer changes scope or cost.`;

const clip = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : '');

function normalise(raw, text) {
  if (!raw || !Array.isArray(raw.items)) return null;
  const lower = text.toLowerCase();
  const items = [];
  for (const r of raw.items.slice(0, 40)) {
    const status = String(r.status || '').toLowerCase();
    const title = clip(r.title, 120);
    if (!STATUSES.has(status) || !title) continue;
    let evidence = clip(r.evidence, 300);
    if (evidence) {
      const at = lower.indexOf(evidence.toLowerCase());
      evidence = at >= 0 ? text.slice(at, at + evidence.length) : '';
    }
    if (status === 'confirmed' && !evidence) continue; // a confirmed item must quote the request
    const item = {
      title,
      category: CATEGORIES.includes(r.category) ? r.category : 'Constraints',
      status,
      description: clip(r.description, 1000) || (status === 'missing' ? 'To be confirmed' : `“${evidence}”`),
    };
    if (evidence) item.evidence = evidence;
    if (status !== 'confirmed') {
      item.reason = clip(r.reason, 500);
      item.decisionNeeded = clip(r.decisionNeeded, 300);
      item.question = clip(r.question, 500);
      item.priority = PRIORITIES.has(r.priority) ? r.priority : 'Important';
      if (!item.question) continue;
    }
    items.push(item);
  }
  if (!items.length) return null;
  const conflicts = (Array.isArray(raw.conflicts) ? raw.conflicts : [])
    .map((c) => ({ a: clip(c.a, 300), b: clip(c.b, 300), reason: clip(c.reason, 500) }))
    .filter((c) => c.a && c.b && c.reason && lower.includes(c.a.toLowerCase()) && lower.includes(c.b.toLowerCase()))
    .slice(0, 10);
  return { items, conflicts };
}

function parseJson(s) {
  try { return JSON.parse(s); } catch { /* try to find the object */ }
  const a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a >= 0 && b > a) { try { return JSON.parse(s.slice(a, b + 1)); } catch { /* ignore */ } }
  return null;
}

async function callAnthropic(text) {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': config.ai.anthropicKey, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({
      model: config.ai.model || 'claude-sonnet-4-5',
      max_tokens: 4000,
      system: SYSTEM,
      messages: [{ role: 'user', content: `Client request:\n"""\n${text}\n"""` }],
    }),
    signal: AbortSignal.timeout(45000),
  });
  if (!res.ok) throw new Error(`Anthropic API ${res.status}`);
  const j = await res.json();
  return (j.content || []).map((c) => c.text || '').join('');
}

async function callOpenAI(text) {
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${config.ai.openaiKey}` },
    body: JSON.stringify({
      model: config.ai.model || 'gpt-4o-mini',
      response_format: { type: 'json_object' },
      messages: [{ role: 'system', content: SYSTEM }, { role: 'user', content: `Client request:\n"""\n${text}\n"""` }],
    }),
    signal: AbortSignal.timeout(45000),
  });
  if (!res.ok) throw new Error(`OpenAI API ${res.status}`);
  const j = await res.json();
  return j.choices?.[0]?.message?.content || '';
}

const enabled = () => config.ai.provider === 'anthropic' || config.ai.provider === 'openai';

async function analyseWithAI(text) {
  if (!enabled()) return null;
  try {
    const out = config.ai.provider === 'anthropic' ? await callAnthropic(text) : await callOpenAI(text);
    return normalise(parseJson(out), text);
  } catch (err) {
    console.warn('[ai] falling back to rules:', err.message);
    return null;
  }
}

module.exports = { analyseWithAI, aiEnabled: enabled, normalise };
