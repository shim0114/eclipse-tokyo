// The closing card: the game's own title screen (the heroine still in the Santa outfit).
import fs from 'fs';
const look = JSON.parse(fs.readFileSync(new URL('../looks/santa.json', import.meta.url), 'utf8'));
export default { name: 'title', secs: +(process.env.SECS || 2.6), store: { look, lookV: 6 },
  async setup(page, api) { await api.wait(2500); },
  async ready(page, api) { await api.skip(20); } };
