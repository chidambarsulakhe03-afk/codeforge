const { classifyIntent } = require('../intent/intentClassifier');
const { agentNames, agentPrompts } = require('../agents/agentPrompts');
const aiService = require('../services/aiService');

async function routeToAgent(message, language) {
  const { agentType } = classifyIntent(message);
  let selectedAgent = agentType;
  if (selectedAgent === 'general') {
    try {
      selectedAgent = await aiService.classifyAmbiguousRequest(message);
    } catch (error) {
      console.warn('Ambiguous intent classification fell back to the general assistant:', error.message);
    }
  }
  const languageInstruction = language && language !== 'Auto'
    ? `\nThe user's selected programming language is ${language}. Use it for code unless the request explicitly asks for another language.`
    : '';
  return {
    agentType: selectedAgent,
    agentName: agentNames[selectedAgent],
    systemPrompt: `${agentPrompts[selectedAgent]}${languageInstruction}`,
  };
}

module.exports = { routeToAgent };
