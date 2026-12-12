/** Calm, muted deck palette. No neon. */
export const DECK_COLORS = ['#7cc4b4', '#8fb4e3', '#e3a977', '#d99bb5', '#9ccb86', '#e0c36f', '#e48f8a'];
export const AVATAR_COLORS = ['#7cc4b4', '#8fb4e3', '#e3a977', '#d99bb5', '#9ccb86', '#e0c36f', '#e48f8a', '#b9b9c2'];

/** Older versions saved brighter colours. Map them to the calm palette when displaying. */
const LEGACY = {
  '#2dd4bf': DECK_COLORS[0], '#38bdf8': DECK_COLORS[1], '#fb923c': DECK_COLORS[2], '#f472b6': DECK_COLORS[3],
  '#4ade80': DECK_COLORS[4], '#facc15': DECK_COLORS[5], '#f87171': DECK_COLORS[6],
};
export const tone = (c) => LEGACY[String(c).toLowerCase()] ?? c;
export const randomDeckColor = () => DECK_COLORS[Math.floor(Math.random() * DECK_COLORS.length)];
