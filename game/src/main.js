// Letter Heist entry point: wires keyboard and mouse input to the state
// rules, re-renders after every move, and runs the one-second clock.

import {
  createGame, startRun, pickLetter, typeLetter, undoPick, clearPicks,
  useHint, submitWord, giveUpVault, nextVault, currentWord, alarmCount,
} from "./state.js";
import { renderApp } from "./render.js";
import { shotState } from "./shots.js";
import {
  toggleMute, isMuted, soundPick, soundUndo, soundStolen,
  soundAlarm, soundHint, soundWin, soundLose,
} from "./audio.js";

const root = document.getElementById("app");
const params = new URLSearchParams(location.search);
const shot = shotState(params.get("shot"));
const state = shot ?? createGame();
state.liveSec = state.liveSec ?? 0;

function draw() {
  renderApp(root, state, isMuted());
}

function afterMove(before) {
  if (state.phase === "end" && before !== "end" && state.startedAt) {
    state.elapsedSec = Math.max(state.elapsedSec, Math.round((Date.now() - state.startedAt) / 1000));
    state.liveSec = state.elapsedSec;
  }
  if (state.phase === "cleared" && before !== "cleared") soundStolen();
  else if (state.phase === "end" && before !== "end") (state.won ? soundWin : soundLose)();
  else if (state.feedbackKind === "bad") soundAlarm();
  draw();
}

function act(action) {
  const before = state.phase;
  if (action === "start") startRun(state, Date.now());
  else if (action === "submit") submitWord(state);
  else if (action === "next") nextVault(state, Date.now());
  else if (action === "undo") { undoPick(state); soundUndo(); }
  else if (action === "clear") clearPicks(state);
  else if (action === "hint") { useHint(state); soundHint(); }
  else if (action === "giveup") giveUpVault(state);
  afterMove(before);
}

root.addEventListener("click", (event) => {
  const pick = event.target.closest("[data-pick]");
  if (pick && !pick.disabled) {
    const before = state.phase;
    pickLetter(state, Number(pick.dataset.pick));
    if (state.feedbackKind !== "bad") soundPick(currentWord(state).length);
    afterMove(before);
    return;
  }
  const button = event.target.closest("[data-act]");
  if (button && !button.disabled) act(button.dataset.act);
});

window.addEventListener("keydown", (event) => {
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  const key = event.key;
  if (key === "Enter") {
    event.preventDefault();
    if (state.phase === "title" || state.phase === "end") act("start");
    else if (state.phase === "cleared") act("next");
    else act("submit");
  } else if (key === "Backspace") {
    event.preventDefault();
    act("undo");
  } else if (key === "Escape") {
    act("clear");
  } else if (/^[a-z]$/i.test(key)) {
    const lower = key.toLowerCase();
    if (lower === "m" && state.phase !== "play") { toggleMute(); draw(); return; }
    if (lower === "r" && state.phase !== "play") { act("start"); return; }
    if (state.phase !== "play") return;
    // In play, H is the hint only when it cannot be a letter pick the player
    // wants: hold Shift+H for the hint, plain h picks the next H.
    if (lower === "h" && event.shiftKey) { act("hint"); return; }
    const before = state.phase;
    const heldBefore = currentWord(state).length;
    typeLetter(state, lower);
    if (currentWord(state).length > heldBefore) soundPick(currentWord(state).length);
    afterMove(before);
  }
});

// Hint and mute shortcuts that never clash with letter picks.
window.addEventListener("keydown", (event) => {
  if (event.key === "F1") { event.preventDefault(); act("hint"); }
});

// One-second clock; frozen in screenshot states.
if (!shot) {
  setInterval(() => {
    if (state.phase === "play" || state.phase === "cleared") {
      state.liveSec = state.startedAt ? Math.floor((Date.now() - state.startedAt) / 1000) : 0;
      if (state.phase === "end") state.elapsedSec = state.liveSec;
      draw();
    }
  }, 1000);
}

draw();
if (shot) {
  requestAnimationFrame(() => requestAnimationFrame(() => { window.__shotReady = true; }));
}

// Referenced so the alarm count helper stays part of the public state API.
export { alarmCount };
