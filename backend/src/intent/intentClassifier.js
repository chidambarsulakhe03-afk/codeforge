const patterns = [
  {
    type: 'debugger',
    pattern: /\b(debug|bug|fix|error|exception|traceback|stack trace|not working|wrong output|fails?|failing|why (?:does|is|am|are) .{0,80}(?:error|fail|undefined|null|crash))\b/i,
  },
  {
    type: 'code_explainer',
    pattern: /\b(explain|walk me through|what does .{0,80} do|understand|describe this code|line[- ]by[- ]line)\b/i,
  },
  {
    type: 'problem_solver',
    pattern: /\b(solve|algorithm|time complexity|space complexity|leetcode|data structure|shortest path|binary search problem|dynamic programming|two sum|competitive programming)\b/i,
  },
  {
    type: 'code_generator',
    pattern: /\b(write|generate|create|implement|build|code|function|program|script|snippet)\b/i,
  },
];

function classifyIntent(message) {
  const text = message.trim();
  for (const item of patterns) {
    if (item.pattern.test(text)) return { agentType: item.type, confidence: 'rule' };
  }
  return { agentType: 'general', confidence: 'fallback' };
}

module.exports = { classifyIntent };
