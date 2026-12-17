import assert from "node:assert/strict";
import {
  classifyUtterance,
  isEndSessionCommand,
  isInterruptionCommand,
  isSegmentLikelyIncomplete,
  mergeSpeechSegments,
} from "../services/voiceSegmentation.js";

// 1. End-session commands vs normal speech
assert.equal(isEndSessionCommand("End now."), true);
assert.equal(isEndSessionCommand("Stop listening"), true);
assert.equal(isEndSessionCommand("Goodbye Buddy"), true);
assert.equal(isEndSessionCommand("Close voice session"), true);
assert.equal(isEndSessionCommand("Go to standby"), true);
assert.equal(isEndSessionCommand("Explain the end of the industrial revolution"), false);

// 2. Interruption commands
assert.equal(isInterruptionCommand("Stop."), true);
assert.equal(isInterruptionCommand("Wait."), true);
assert.equal(isInterruptionCommand("Actually, first explain deep learning."), true);
assert.equal(isInterruptionCommand("Tell me about Python"), false);

// 3. Speech segment completeness & merging
assert.equal(isSegmentLikelyIncomplete("Explain Python..."), true);
assert.equal(isSegmentLikelyIncomplete("What is artificial intelligence?"), false);
assert.equal(
  mergeSpeechSegments(["Explain Python...", "and tell me why it is popular."]),
  "Explain Python... and tell me why it is popular."
);
assert.equal(
  mergeSpeechSegments(["Explain neural networks and", "Actually, first explain deep learning."]),
  "Actually, first explain deep learning."
);

// 4. Follow-up vs separate topic classification
assert.equal(
  classifyUtterance("Can you give me an example?", "What is machine learning?").topicShift,
  false
);
assert.equal(
  classifyUtterance("Now tell me about the weather in Chennai.", "What is machine learning?").topicShift,
  true
);

console.log("voiceSegmentation.test.mjs: ALL TESTS PASSED");
