// Letter Heist rendering: builds the whole page as HTML from the game state.
// The how-to-play panel is always on screen beside the sentence, so the rules,
// the controls and the twist (words hide inside sentences; alarm letters make
// some routes costly) are visible in every screenshot of the game.

import { LEVELS, sentenceTiles, isAlarm } from "./levels.js";
import {
  currentLevel, currentWord, alarmCount, finalGrade, formatTime,
  HINT_COST, ALARM_COST, MIN_WORD,
} from "./state.js";

function esc(text) {
  return text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
}

function heartsHtml(hearts) {
  return `<span class="hearts">${"♥".repeat(Math.max(0, hearts))}${"♡".repeat(Math.max(0, 3 - hearts))}</span>`;
}

function headerHtml(state, muted) {
  const time = state.phase === "end" ? state.elapsedSec : state.liveSec ?? 0;
  return `<header class="bar">
    <div class="logo">LETTER HEIST<small>steal words hiding in sentences</small></div>
    <div class="hud">
      <div class="stat"><b>${state.score}</b><span>score</span></div>
      <div class="stat"><b>${Math.min(state.levelIndex + 1, LEVELS.length)} / ${LEVELS.length}</b><span>vault</span></div>
      <div class="stat"><b>${heartsHtml(state.hearts)}</b><span>hearts</span></div>
      <div class="stat"><b>${formatTime(time)}</b><span>time</span></div>
      <div class="stat"><b>${muted ? "off" : "on"}</b><span>sound (M)</span></div>
    </div>
  </header>`;
}

function sentenceHtml(state) {
  const level = currentLevel(state);
  const tiles = sentenceTiles(level.sentence);
  const last = state.selected[state.selected.length - 1] ?? -1;
  const words = level.sentence.split(" ");
  let html = "";
  words.forEach((word, wordIndex) => {
    html += `<span class="word">`;
    for (const ch of word) {
      if (!/[a-z]/i.test(ch)) {
        html += `<span class="punct">${esc(ch)}</span>`;
        continue;
      }
      const tile = tiles.find((t) => t.wordIndex === wordIndex && t.ch === ch.toUpperCase() && !t.used);
      tile.used = true;
      const i = tile.letterIndex;
      const picked = state.selected.includes(i);
      const passed = !picked && i < last;
      const alarm = isAlarm(level, i);
      const cls = ["tile", picked ? "picked" : "", picked && alarm ? "alarm" : "", passed ? "passed" : ""].join(" ");
      const disabled = state.phase !== "play" || i <= last ? "disabled" : "";
      const label = alarm ? `${tile.ch}, alarm letter` : tile.ch;
      html += `<button class="${cls}" data-pick="${i}" ${disabled} aria-label="${label}">${tile.ch}${alarm ? '<i class="dot"></i>' : ""}</button>`;
    }
    html += `</span>`;
  });
  return `<div class="sentence" aria-label="Sentence with a hidden word">${html}</div>`;
}

function trayHtml(state) {
  const level = currentLevel(state);
  const tiles = sentenceTiles(level.sentence);
  const held = state.selected.length
    ? state.selected
        .map((i) => (isAlarm(level, i) ? `<span class="alarm-letter">${tiles[i].ch}</span>` : tiles[i].ch))
        .join("")
    : `<span class="empty">pick letters in order…</span>`;
  const alarms = alarmCount(state);
  const note = alarms === 0
    ? "clean route so far"
    : alarms === 1
      ? `1 alarm letter: -${ALARM_COST} if you submit`
      : "2 alarm letters: submitting trips the alarm!";
  return `<div class="tray">
    <span class="label">You are<br>holding</span>
    <span class="held">${held}</span>
    <span class="alarm-note">${note}</span>
  </div>`;
}

function breakdownHtml(state) {
  const b = state.lastBreakdown;
  if (state.phase !== "cleared" || !b) return "";
  const parts = [
    `base ${b.base}`,
    `${b.word.length} letters +${b.lengthBonus}`,
    `tight route (span ${b.span}) +${b.tightBonus}`,
  ];
  if (b.alarmPenalty) parts.push(`alarm letter -${b.alarmPenalty}`);
  return `<div class="breakdown"><b>${esc(b.word)} banked: +${b.total}</b><br>${parts.join(" · ")}</div>`;
}

function buttonsHtml(state) {
  if (state.phase === "cleared") {
    const last = state.levelIndex >= LEVELS.length - 1;
    return `<div class="buttons">
      <button class="action primary" data-act="next">${last ? "Make the getaway (Enter)" : "Next vault (Enter)"}</button>
    </div>`;
  }
  const word = currentWord(state);
  return `<div class="buttons">
    <button class="action primary" data-act="submit" ${word.length < MIN_WORD ? "disabled" : ""}>Steal ${word || "the word"} (Enter)</button>
    <button class="action" data-act="undo" ${state.selected.length ? "" : "disabled"}>Undo (Backspace)</button>
    <button class="action" data-act="clear" ${state.selected.length ? "" : "disabled"}>Clear (Esc)</button>
    <button class="action" data-act="hint">Hint -${HINT_COST} (Shift+H)</button>
    <button class="action danger" data-act="giveup">Give up vault</button>
  </div>`;
}

function boardHtml(state) {
  const level = currentLevel(state);
  const lengths = level.accepted.map((w) => w.length);
  const range = `${Math.min(...lengths)}–${Math.max(...lengths)} letters`;
  const progress = LEVELS.map((_, i) =>
    `<i class="${i < state.stolen.length ? "done" : i === state.levelIndex ? "now" : ""}"></i>`).join("");
  return `<section class="panel">
    <div class="clue">
      <span class="vault">Vault ${state.levelIndex + 1} of ${LEVELS.length}</span>
      <h1>Steal: ${esc(level.clue.toLowerCase())}</h1>
      <span class="len">${range} · hidden in this sentence</span>
    </div>
    <div class="progress">${progress}</div>
    ${sentenceHtml(state)}
    ${trayHtml(state)}
    <div class="feedback ${state.feedbackKind}" aria-live="polite">${esc(state.feedback)}</div>
    ${breakdownHtml(state)}
    ${buttonsHtml(state)}
  </section>`;
}

function sidebarHtml(state) {
  const stolen = state.stolen.length
    ? state.stolen.map((w) => `<span>${esc(w)}</span>`).join("")
    : `<span class="none">nothing banked yet</span>`;
  return `<aside class="panel">
    <h2>How to play</h2>
    <p><span class="twist">The twist:</span> every vault is an ordinary sentence with a
    word hiding inside it. Its letters appear <b>in order</b>, spread across the
    sentence — steal the word by picking those letters, always moving forward.</p>
    <ul>
      <li>Click letters, or <b>type</b> them: typing grabs the next match ahead.</li>
      <li>Letters with a <b style="color:#ff8a7a">red dot</b> are alarm letters:
      one costs ${ALARM_COST} points, two trip the alarm and cost a heart.
      A clean route always exists — route around them.</li>
      <li>A wrong word costs a heart. You have three hearts for eight vaults.</li>
      <li>Longer words and tighter routes (letters close together) pay more.</li>
      <li>Any word fitting the clue counts, not just the vault's own word.</li>
    </ul>
    <h2>Banked loot</h2>
    <div class="stolen">${stolen}</div>
    <p class="keys"><b>Enter</b> steal / next · <b>Backspace</b> undo · <b>Esc</b> clear ·
    <b>Shift+H</b> hint (-${HINT_COST}) · typing a letter picks its next match</p>
  </aside>`;
}

function titleHtml() {
  return `<div class="overlay"><div class="card">
    <h1>LETTER HEIST</h1>
    <div class="tag">Eight vaults. Eight sentences. Eight words hiding in plain sight.</div>
    <p>Each vault shows an ordinary sentence and a clue. A word fitting the clue is
    hidden inside the sentence, its letters in order but scattered. Pick the letters
    — click them, or just type the word — always moving forward, then steal it.</p>
    <div class="example">Clue: <b>a small boat</b><br>
    “…his oars <b>c</b>re<b>a</b>ki<b>n</b>g s<b>o</b>ftly ov<b>e</b>r…” → <b>CANOE</b></div>
    <p>Beware the red-dotted alarm letters: one costs points, two cost a heart.
    A wrong word costs a heart too, and you only have three. Longer words and
    tighter routes pay more. Empty all eight vaults to make the getaway.</p>
    <button class="action primary" data-act="start">Start the heist (Enter)</button>
  </div></div>`;
}

function endHtml(state) {
  const loot = state.stolen.length ? state.stolen.join(" · ") : "nothing";
  const head = state.won ? "CLEAN GETAWAY!" : "CAUGHT!";
  const sub = state.won
    ? "All eight vaults emptied, every word fenced."
    : `The heist ends at vault ${state.levelIndex + 1} of ${LEVELS.length}.`;
  return `<div class="overlay"><div class="card">
    <h1>${head}</h1>
    <div class="tag">${sub}</div>
    <div class="grade">${esc(finalGrade(state))}</div>
    <p class="final">Final score <b>${state.score}</b> · hearts left ${state.hearts} ·
    time ${formatTime(state.elapsedSec)}<br>
    Words stolen: <b>${esc(loot)}</b><br>
    Wrong guesses ${state.wrongGuesses} · alarms tripped ${state.alarmsTripped}</p>
    <button class="action primary" data-act="start">Play again (Enter)</button>
  </div></div>`;
}

/** Render the full page for `state` into the #app element. */
export function renderApp(root, state, muted) {
  root.innerHTML = `
    ${headerHtml(state, muted)}
    <main class="layout">${boardHtml(state)}${sidebarHtml(state)}</main>
    ${state.phase === "title" ? titleHtml() : ""}
    ${state.phase === "end" ? endHtml(state) : ""}`;
}
