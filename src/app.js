import { buildMessages, validateInput, parseHistory } from "./memory.js";

const $ = (id) => document.getElementById(id);
const KEY = "margin-history";
let engine = null;
let busy = false;
let history = [];
try { history = parseHistory(localStorage.getItem(KEY)); } catch { /* storage blocked */ }

const save = () => { try { localStorage.setItem(KEY, JSON.stringify(history)); } catch { /* keep in memory */ } };
const setStatus = (text) => { $("status").textContent = text; };

// textContent (never innerHTML) stops typed or generated HTML from running.
function addMessage(role, text) {
  const el = document.createElement("div");
  el.className = `msg ${role}`;
  el.textContent = text;
  $("chat").append(el);
  el.scrollIntoView({ block: "nearest" });
  return el;
}
const render = () => { $("chat").replaceChildren(); history.forEach((m) => addMessage(m.role, m.content)); };

function setBusy(value) {
  busy = value;
  $("send").disabled = value || !engine;
  $("load").disabled = $("clear").disabled = value;
}

async function loadModel() {
  if (!navigator.gpu) return setStatus("This browser lacks WebGPU. Try a recent Chrome or Edge on a computer.");
  setBusy(true);
  try {
    const { CreateMLCEngine } = await import("https://esm.run/@mlc-ai/web-llm@0.2.79");
    engine = await CreateMLCEngine($("model").value, { initProgressCallback: (p) => setStatus(p.text) });
    setStatus("Tutor ready. Ask your question.");
  } catch (err) {
    engine = null;
    setStatus(`Could not load: ${err.message}. Try the compatible model.`);
  }
  setBusy(false);
}

async function ask(event) {
  event.preventDefault();
  if (busy || !engine) return;
  const input = validateInput($("input").value);
  if (!input.ok) return setStatus(input.error);
  setBusy(true);
  setStatus("Thinking...");
  addMessage("user", input.text);
  const bubble = addMessage("assistant", "");
  try {
    const stream = await engine.chat.completions.create({
      messages: buildMessages(history, input.text), temperature: 0.4, max_tokens: 700, stream: true,
    });
    let answer = "";
    for await (const chunk of stream) bubble.textContent = answer += chunk.choices[0]?.delta?.content ?? "";
    history.push({ role: "user", content: input.text }, { role: "assistant", content: answer });
    save();
    $("input").value = "";
    setStatus("Ask a follow-up, or answer the tutor's question.");
  } catch (err) {
    render();
    setStatus(`That did not work: ${err.message}. Your question is still in the box.`);
  }
  setBusy(false);
}

$("load").onclick = loadModel;
$("clear").onclick = () => { history = []; save(); render(); };
$("form").onsubmit = ask;
$("input").onkeydown = (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); $("form").requestSubmit(); } };
render();
