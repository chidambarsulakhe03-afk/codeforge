const test = require('node:test');
const assert = require('node:assert/strict');
const { classifyIntent } = require('../src/intent/intentClassifier');
const { routeToAgent } = require('../src/router/agentRouter');
const ollama = require('../src/services/ollamaService');

test('routes obvious requests to specialized agents', () => {
  assert.equal(classifyIntent('Debug this Python traceback').agentType, 'debugger');
  assert.equal(classifyIntent('Explain this recursive function').agentType, 'code_explainer');
  assert.equal(classifyIntent('Find the shortest path in a graph').agentType, 'problem_solver');
  assert.equal(classifyIntent('Write a Java binary search program').agentType, 'code_generator');
});

test('keeps obvious fallback messages general and includes language guidance', async () => {
  assert.equal(classifyIntent('What is a closure?').agentType, 'general');
  const agent = await routeToAgent('Write a sorting function', 'Python');
  assert.equal(agent.agentName, 'Code Generator');
  assert.match(agent.systemPrompt, /Python/);
});

test('uses the Ollama classifier only when rule-based routing is unclear', async () => {
  const originalClassifier = ollama.classifyAmbiguousRequest;
  let classifierCalls = 0;
  ollama.classifyAmbiguousRequest = async () => {
    classifierCalls += 1;
    return 'code_explainer';
  };
  try {
    const unclear = await routeToAgent('What is a closure?');
    const obvious = await routeToAgent('Write a Python function');
    assert.equal(unclear.agentType, 'code_explainer');
    assert.equal(obvious.agentType, 'code_generator');
    assert.equal(classifierCalls, 1);
  } finally {
    ollama.classifyAmbiguousRequest = originalClassifier;
  }
});
