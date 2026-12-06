// Screenshot states for Letter Heist (?shot=start|play|cleared|end). Each one
// drives the real state functions into a representative moment — a heist in
// progress, a banked word with its score breakdown, the getaway — so the
// screenshots in screenshots/ are real renders of the game's own code.

import { findRoute, LEVELS } from "./levels.js";
import { createGame, startRun, pickLetter, submitWord, nextVault } from "./state.js";

function stealWord(state, word) {
  for (const at of findRoute(LEVELS[state.levelIndex], word)) pickLetter(state, at);
  submitWord(state);
}

/** Build the state for a ?shot= name, or null for a normal game. */
export function shotState(name) {
  if (!name) return null;
  const state = createGame();
  if (name === "start") {
    state.liveSec = 0;
    return state;
  }
  startRun(state, 0);
  if (name === "play") {
    // Vault 2, mid-steal: CANOE banked, APPLE half picked on a clean route.
    stealWord(state, "canoe");
    nextVault(state, 0);
    const route = findRoute(LEVELS[state.levelIndex], "apple");
    for (const at of route.slice(0, 4)) pickLetter(state, at);
    state.liveSec = 74;
    state.feedback = "Holding APPL — one more letter fences the fruit.";
    state.feedbackKind = "info";
    return state;
  }
  if (name === "cleared") {
    // Vault 6 just banked: THUNDER stolen clean, breakdown on show.
    for (const word of ["canoe", "apple", "rabbit", "orange", "piano"]) {
      stealWord(state, word);
      nextVault(state, 0);
    }
    stealWord(state, "thunder");
    state.liveSec = 263;
    return state;
  }
  if (name === "end") {
    for (const word of ["canoe", "apple", "rabbit", "orange", "piano", "thunder", "cedar", "garnet"]) {
      stealWord(state, word);
      nextVault(state, 342000);
    }
    state.elapsedSec = 342;
    state.liveSec = 342;
    return state;
  }
  return null;
}
