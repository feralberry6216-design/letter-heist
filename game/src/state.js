// Letter Heist game state and rules: pure functions over one state object, so
// the renderer only ever draws what these return. A heist is eight vaults;
// in each, the player steals one word hiding in a sentence by picking its
// letters in order, always moving forward through the sentence.

import { LEVELS, sentenceTiles, isAlarm } from "./levels.js";

export const START_HEARTS = 3;
export const HINT_COST = 30;
export const ALARM_COST = 40;
export const MIN_WORD = 4;

export function createGame() {
  return {
    phase: "title", // title | play | cleared | end
    levelIndex: 0,
    selected: [], // letter indexes picked in the current vault, in order
    score: 0,
    hearts: START_HEARTS,
    stolen: [], // words banked, one per cleared vault
    hintsUsed: 0, // hint letters revealed in the current vault
    hintLetters: 0, // how many target letters the hint has shown
    alarmsTripped: 0,
    wrongGuesses: 0,
    startedAt: null,
    elapsedSec: 0,
    feedback: "",
    feedbackKind: "info", // info | good | bad | warn
    lastBreakdown: null,
    won: false,
  };
}

export function currentLevel(state) {
  return LEVELS[state.levelIndex];
}

export function currentTiles(state) {
  return sentenceTiles(currentLevel(state).sentence);
}

export function currentWord(state) {
  const tiles = currentTiles(state);
  return state.selected.map((i) => tiles[i].ch).join("");
}

export function alarmCount(state) {
  const level = currentLevel(state);
  return state.selected.filter((i) => isAlarm(level, i)).length;
}

export function startRun(state, now) {
  const fresh = createGame();
  fresh.phase = "play";
  fresh.startedAt = now;
  fresh.feedback = "Vault 1 is open. Steal a word that fits the clue.";
  Object.assign(state, fresh);
  return state;
}

function setFeedback(state, text, kind = "info") {
  state.feedback = text;
  state.feedbackKind = kind;
}

/** Pick the tile at `letterIndex`. Only forward picks are legal. */
export function pickLetter(state, letterIndex) {
  if (state.phase !== "play") return state;
  const last = state.selected[state.selected.length - 1];
  if (last !== undefined && letterIndex <= last) {
    setFeedback(state, "A heist only moves forward — undo to step back.", "warn");
    return state;
  }
  if (state.selected.length >= 12) {
    setFeedback(state, "That is long enough for one stolen word.", "warn");
    return state;
  }
  state.selected.push(letterIndex);
  const alarms = alarmCount(state);
  if (isAlarm(currentLevel(state), letterIndex)) {
    setFeedback(
      state,
      alarms >= 2
        ? "Two alarm letters! Submitting now trips the alarm and costs a heart."
        : "Alarm letter picked: submitting with it costs 40 points.",
      "warn",
    );
  } else {
    setFeedback(state, `Holding ${currentWord(state)} — keep going or submit.`);
  }
  return state;
}

/** Typing a letter picks its next occurrence ahead of the last pick. */
export function typeLetter(state, ch) {
  if (state.phase !== "play") return state;
  const tiles = currentTiles(state);
  const last = state.selected[state.selected.length - 1] ?? -1;
  const at = tiles.findIndex((tile, i) => i > last && tile.ch === ch.toUpperCase());
  if (at === -1) {
    setFeedback(state, `No ${ch.toUpperCase()} left ahead in this sentence — undo or clear.`, "warn");
    return state;
  }
  return pickLetter(state, at);
}

export function undoPick(state) {
  if (state.phase !== "play" || state.selected.length === 0) return state;
  state.selected.pop();
  setFeedback(state, state.selected.length ? `Holding ${currentWord(state)}.` : "Hands empty. Pick a first letter.");
  return state;
}

export function clearPicks(state) {
  if (state.phase !== "play") return state;
  state.selected = [];
  setFeedback(state, "Hands empty. Pick a first letter.");
  return state;
}

/** Reveal one more letter of the target word, for HINT_COST points. */
export function useHint(state) {
  if (state.phase !== "play") return state;
  const target = currentLevel(state).target;
  if (state.hintLetters >= target.length) {
    setFeedback(state, `The hint already shows the whole word: ${target.toUpperCase()}.`, "warn");
    return state;
  }
  state.hintLetters += 1;
  state.hintsUsed += 1;
  state.score = Math.max(0, state.score - HINT_COST);
  const shown = target.slice(0, state.hintLetters).toUpperCase();
  setFeedback(state, `Hint (-${HINT_COST}): the vault word starts ${shown}${"_".repeat(target.length - state.hintLetters)}`, "info");
  return state;
}

function loseHeart(state, why) {
  state.hearts -= 1;
  state.selected = [];
  if (state.hearts <= 0) {
    state.phase = "end";
    state.won = false;
    setFeedback(state, why, "bad");
  } else {
    setFeedback(state, `${why} ${state.hearts} ${state.hearts === 1 ? "heart" : "hearts"} left.`, "bad");
  }
  return state;
}

/** Score a stolen word: base + length + tightness, minus alarm letters. */
export function scoreWord(state) {
  const word = currentWord(state);
  const span = state.selected[state.selected.length - 1] - state.selected[0] + 1;
  const base = 100;
  const lengthBonus = word.length * 20;
  const tightBonus = Math.max(0, 70 - (span - word.length) * 3);
  const alarmPenalty = alarmCount(state) * ALARM_COST;
  return {
    word,
    span,
    base,
    lengthBonus,
    tightBonus,
    alarmPenalty,
    total: base + lengthBonus + tightBonus - alarmPenalty,
  };
}

/** Submit the held letters as the stolen word for this vault. */
export function submitWord(state) {
  if (state.phase !== "play") return state;
  const word = currentWord(state);
  if (word.length < MIN_WORD) {
    setFeedback(state, `Steal at least ${MIN_WORD} letters — ${word || "nothing"} is too small to fence.`, "warn");
    return state;
  }
  if (alarmCount(state) >= 2) {
    state.alarmsTripped += 1;
    return loseHeart(state, `Alarm tripped on ${word}! The guards take a heart.`);
  }
  const level = currentLevel(state);
  if (!level.accepted.includes(word.toLowerCase())) {
    state.wrongGuesses += 1;
    return loseHeart(state, `${word} does not fit "${level.clue.toLowerCase()}".`);
  }
  const breakdown = scoreWord(state);
  state.lastBreakdown = breakdown;
  state.score += breakdown.total;
  state.stolen.push(word);
  state.phase = "cleared";
  setFeedback(
    state,
    breakdown.alarmPenalty
      ? `${word} stolen, but an alarm letter cost ${breakdown.alarmPenalty}.`
      : `${word} stolen clean — no alarm letters.`,
    "good",
  );
  return state;
}

/** Give up on this vault: lose a heart and move on (or end the run). */
export function giveUpVault(state) {
  if (state.phase !== "play") return state;
  const level = currentLevel(state);
  state.hearts -= 1;
  state.selected = [];
  if (state.hearts <= 0 || state.levelIndex >= LEVELS.length - 1) {
    state.phase = "end";
    state.won = false;
    setFeedback(state, `The vault word was ${level.target.toUpperCase()}. The heist ends here.`, "bad");
    return state;
  }
  state.levelIndex += 1;
  state.hintLetters = 0;
  state.hintsUsed = 0;
  setFeedback(state, `Vault abandoned — it hid ${level.target.toUpperCase()}. Next vault, one heart lighter.`, "bad");
  return state;
}

/** Move from a cleared vault to the next one, or finish the heist. */
export function nextVault(state, now) {
  if (state.phase !== "cleared") return state;
  if (state.levelIndex >= LEVELS.length - 1) {
    state.phase = "end";
    state.won = true;
    if (state.startedAt !== null && now !== undefined) {
      state.elapsedSec = Math.max(0, Math.round((now - state.startedAt) / 1000));
    }
    setFeedback(state, "Every vault emptied. A clean getaway.", "good");
    return state;
  }
  state.levelIndex += 1;
  state.selected = [];
  state.hintLetters = 0;
  state.hintsUsed = 0;
  state.lastBreakdown = null;
  state.phase = "play";
  setFeedback(state, `Vault ${state.levelIndex + 1} is open. Steal a word that fits the clue.`);
  return state;
}

/** Final grade from score, hearts and time, for the end screen. */
export function finalGrade(state) {
  if (!state.won) return "Caught";
  const points = state.score + state.hearts * 60 - Math.min(120, state.elapsedSec);
  if (points >= 1750) return "S — Ghost thief";
  if (points >= 1450) return "A — Master of letters";
  if (points >= 1150) return "B — Smooth operator";
  return "C — Lucky escape";
}

export function formatTime(totalSec) {
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}
