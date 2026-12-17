"use client";

const END_COMMANDS = [
  "end now",
  "stop listening",
  "goodbye buddy",
  "bye buddy",
  "close voice session",
  "go to standby",
  "end conversation",
];

const INTERRUPT_COMMANDS = [
  "stop",
  "wait",
  "listen",
  "hold on",
  "actually",
  "no i meant",
  "no, i meant",
];

const INCOMPLETE_ENDINGS = new Set([
  "and",
  "or",
  "but",
  "because",
  "so",
  "with",
  "to",
  "for",
  "about",
  "if",
  "when",
  "while",
  "then",
  "that",
  "the",
  "a",
  "an",
]);

const TOPIC_SHIFT_MARKERS = [
  "now tell me about",
  "new topic",
  "different question",
  "change the subject",
  "by the way",
  "unrelated",
  "on another note",
];

const FOLLOW_UP_MARKERS = [
  "example",
  "both",
  "it",
  "that",
  "they",
  "them",
  "explain more",
  "why",
  "how about",
  "what about",
  "difference between",
];

export function normalizeText(text) {
  return (text || "")
    .toLowerCase()
    .replace(/[^\w\s?.,']/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function isEndSessionCommand(transcript) {
  const clean = normalizeText(transcript).replace(/[.,!?]+$/g, "").trim();
  if (!clean) return false;
  return END_COMMANDS.some(
    (cmd) => clean === cmd || clean.startsWith(`${cmd} `) || clean.endsWith(` ${cmd}`)
  );
}

export function isInterruptionCommand(transcript) {
  const clean = normalizeText(transcript).replace(/[.,!?]+/g, " ").replace(/\s+/g, " ").trim();
  if (!clean) return false;
  return INTERRUPT_COMMANDS.some(
    (cmd) => clean === cmd || clean.startsWith(`${cmd} `)
  );
}

export function isSegmentLikelyIncomplete(transcript) {
  const clean = normalizeText(transcript);
  if (!clean) return true;
  if (clean.endsWith("...") || clean.endsWith(",")) return true;
  if (clean.endsWith("?")) return false;

  const words = clean.replace(/[.,!?]+$/g, "").split(" ").filter(Boolean);
  if (words.length <= 2 && !isEndSessionCommand(clean)) {
    return true;
  }
  const lastWord = words[words.length - 1];
  return INCOMPLETE_ENDINGS.has(lastWord);
}

export function mergeSpeechSegments(segments) {
  const cleaned = (segments || []).map((s) => (s || "").trim()).filter(Boolean);
  if (cleaned.length === 0) return "";

  // If the latest segment contains an explicit correction, prioritize it
  const latest = cleaned[cleaned.length - 1];
  const lowerLatest = latest.toLowerCase();
  if (
    lowerLatest.startsWith("actually") ||
    lowerLatest.startsWith("no, i meant") ||
    lowerLatest.startsWith("no i meant") ||
    lowerLatest.startsWith("wait,") ||
    lowerLatest.startsWith("sorry,")
  ) {
    return latest;
  }

  return cleaned.join(" ").replace(/\s+/g, " ").trim();
}

export function classifyUtterance(transcript, previousUserText = "") {
  const clean = normalizeText(transcript);
  if (isEndSessionCommand(clean)) {
    return { type: "end_session", topicShift: false };
  }
  if (TOPIC_SHIFT_MARKERS.some((m) => clean.includes(m))) {
    return { type: "new_topic", topicShift: true };
  }
  if (FOLLOW_UP_MARKERS.some((m) => clean.includes(m))) {
    return { type: "follow_up", topicShift: false };
  }

  if (previousUserText) {
    const prevWords = new Set(
      normalizeText(previousUserText)
        .split(" ")
        .filter((w) => w.length > 3)
    );
    const currWords = clean.split(" ").filter((w) => w.length > 3);
    const overlap = currWords.filter((w) => prevWords.has(w)).length;
    if (currWords.length >= 4 && overlap === 0 && clean.startsWith("what is ")) {
      return { type: "new_topic", topicShift: true };
    }
  }

  return { type: "follow_up", topicShift: false };
}
