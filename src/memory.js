import { SYSTEM_PROMPT, EXAMPLE } from "./prompt.js";

export const MAX_INPUT = 2000;
export const HISTORY_BUDGET = 2000; // tokens kept for past turns

// Rough estimate (about 4 characters per token in English).
export const estimateTokens = (text) => Math.ceil(text.length / 4);

export function validateInput(raw) {
  const text = String(raw ?? "").trim();
  if (!text) return { ok: false, error: "Type a question first." };
  if (text.length > MAX_INPUT) return { ok: false, error: `Keep it under ${MAX_INPUT} characters.` };
  return { ok: true, text };
}

// Sliding window: walk backwards over whole question/answer pairs until the
// budget is full. O(n) time. Pairs are never split, so roles stay alternating.
export function trimHistory(history, budget = HISTORY_BUDGET) {
  let used = 0;
  let start = history.length;
  for (let i = history.length - 2; i >= 0; i -= 2) {
    used += estimateTokens(history[i].content) + estimateTokens(history[i + 1].content);
    if (used > budget) break;
    start = i;
  }
  return history.slice(start);
}

export function buildMessages(history, question) {
  // Pin the first question so the tutor does not forget the topic.
  const recent = trimHistory(history);
  const dropped = recent.length < history.length;
  const topic = dropped ? `\nThe conversation started with: "${history[0].content.slice(0, 200)}"` : "";
  return [{ role: "system", content: SYSTEM_PROMPT + topic }, ...EXAMPLE, ...recent, { role: "user", content: question }];
}

// Saved data may be missing or damaged, so accept only complete, valid pairs.
export function parseHistory(json) {
  try {
    const data = JSON.parse(json);
    const valid = Array.isArray(data) && data.length % 2 === 0 &&
      data.every((m, i) => m && m.role === (i % 2 ? "assistant" : "user") && typeof m.content === "string");
    return valid ? data : [];
  } catch {
    return [];
  }
}
