// The eight vaults of Letter Heist. Each vault is one ordinary sentence with a
// word hidden inside it: the letters of a fitting word appear in order, spread
// across the sentence, never as one visible word. `target` is the word the
// hint button reveals letter by letter; `accepted` lists every other word
// (four letters or more) that also fits the clue and hides in the sentence,
// so a clever alternative route always counts. Alarm letters are every
// `alarmStep`-th letter starting at `alarmOffset`; each vault was checked to
// keep at least one clean, alarm-free route to its target word.

export const LEVELS = [
  {
    clue: "A small boat",
    sentence: "Ben rowed out at dawn, his oars creaking softly over calm water.",
    target: "canoe",
    accepted: ["boat", "raft", "canoe", "barge", "dory", "brig"],
    alarmStep: 8,
    alarmOffset: 1,
  },
  {
    clue: "A fruit",
    sentence: "Mina packed bread, cheese and ripe figs for the long train ride north.",
    target: "apple",
    accepted: ["apple", "pear", "peach", "melon", "mango", "date"],
    alarmStep: 8,
    alarmOffset: 0,
  },
  {
    clue: "A farm animal",
    sentence: "The old farmer walked past the barn before sunrise, carrying a bucket of grain.",
    target: "rabbit",
    accepted: ["horse", "duck", "lamb", "pony", "rabbit", "mare", "boar"],
    alarmStep: 7,
    alarmOffset: 2,
  },
  {
    clue: "A colour",
    sentence: "She painted the kitchen door a cheerful shade and hung curtains by the window.",
    target: "orange",
    accepted: ["orange", "pink", "indigo", "teal", "scarlet"],
    alarmStep: 7,
    alarmOffset: 5,
  },
  {
    clue: "A musical instrument",
    sentence: "After supper, June opened the window and listened to rain tapping the roof.",
    target: "piano",
    accepted: ["piano", "harp", "horn", "fiddle"],
    alarmStep: 7,
    alarmOffset: 1,
  },
  {
    clue: "Weather",
    sentence: "We crossed the valley under a pale sky, hoping the road home stayed dry.",
    target: "thunder",
    accepted: ["rain", "storm", "thunder", "wind", "sunshine", "sleet", "heat", "cold"],
    alarmStep: 6,
    alarmOffset: 5,
  },
  {
    clue: "A tree",
    sentence: "Along the river path, fallen leaves covered stones near the wooden bridge, and birds nested above.",
    target: "cedar",
    accepted: ["pine", "cedar", "alder", "rowan", "linden"],
    alarmStep: 6,
    alarmOffset: 0,
  },
  {
    clue: "A gemstone",
    sentence: "Under glass, the old queen's ring sparkled beside coins dug from a riverbank at dusk.",
    target: "garnet",
    accepted: ["opal", "garnet"],
    alarmStep: 6,
    alarmOffset: 0,
  },
];

/** Letters of a sentence as { ch, wordIndex, letterIndex } tiles, in order. */
export function sentenceTiles(sentence) {
  const tiles = [];
  let letterIndex = 0;
  sentence.split(" ").forEach((word, wordIndex) => {
    for (const ch of word) {
      if (/[a-z]/i.test(ch)) {
        tiles.push({ ch: ch.toUpperCase(), wordIndex, letterIndex });
        letterIndex += 1;
      }
    }
  });
  return tiles;
}

/** True when tile `letterIndex` of `level` carries an alarm dot. */
export function isAlarm(level, letterIndex) {
  return letterIndex % level.alarmStep === level.alarmOffset;
}

/** Earliest route spelling `word` through `level`'s sentence, or null. */
export function findRoute(level, word) {
  const tiles = sentenceTiles(level.sentence);
  const route = [];
  let from = 0;
  for (const ch of word.toUpperCase()) {
    const at = tiles.findIndex((tile, i) => i >= from && tile.ch === ch);
    if (at === -1) return null;
    route.push(at);
    from = at + 1;
  }
  return route;
}
