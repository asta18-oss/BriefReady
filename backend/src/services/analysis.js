// Single entry point: AI when configured and working, otherwise rules.
const { analyseRules } = require('./analyzer');
const { analyseWithAI, aiEnabled } = require('./ai');

async function analyse(text) {
  const ai = await analyseWithAI(text);
  if (ai) return { ...ai, engine: 'ai' };
  return { ...analyseRules(text), engine: 'rules' };
}

const engineInfo = () => (aiEnabled() ? 'ai' : 'rules');

module.exports = { analyse, engineInfo };
