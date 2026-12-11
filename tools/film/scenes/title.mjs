// The closing card: the game's own title screen. SEL (json): what the heroine wears on it, as the character room keeps it
// (e.g. SEL='{"style":6}' for the Santa outfit in its season); unset, she is as a new player finds her.
const sel = process.env.SEL ? JSON.parse(process.env.SEL) : null;
export default { name: 'title', secs: +(process.env.SECS || 2.6), store: sel ? { sel, selV: 2 } : {},
  async setup(page, api) { await api.wait(2500); },
  async ready(page, api) { await api.skip(20); } };
