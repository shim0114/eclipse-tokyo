// Film clock (init script). After __film.start(), the page's time is the film's: timers, animation frames,
// performance.now and CSS animations/transitions all advance only by __film.advance(ms).
(() => {
  const real = { raf: window.requestAnimationFrame.bind(window), caf: window.cancelAnimationFrame.bind(window), st: window.setTimeout.bind(window), ct: window.clearTimeout.bind(window),
    si: window.setInterval.bind(window), ci: window.clearInterval.bind(window), now: performance.now.bind(performance) };
  const F = window.__film = { manual: false, t: 0, t0: 0, rafs: [], timers: new Map(), id: 1e7, anims: new Map(), errors: [] };
  window.requestAnimationFrame = (cb) => { if (!F.manual) return real.raf(cb); const id = ++F.id; F.rafs.push([id, cb]); return id; };
  window.cancelAnimationFrame = (id) => { if (id > 1e7) F.rafs = F.rafs.filter((r) => r[0] !== id); else real.caf(id); };
  const timer = (every) => (cb, ms = 0, ...a) => {
    if (!F.manual || typeof cb !== 'function') return (every ? real.si : real.st)(cb, ms, ...a);
    const id = ++F.id; ms = Math.max(0, +ms || 0); F.timers.set(id, { at: F.t + ms, cb, a, every: every ? Math.max(1, ms) : 0 }); return id;
  };
  window.setTimeout = timer(false); window.setInterval = timer(true);
  window.clearTimeout = (id) => { if (id > 1e7) F.timers.delete(id); else real.ct(id); };
  window.clearInterval = (id) => { if (id > 1e7) F.timers.delete(id); else real.ci(id); };
  performance.now = () => (F.manual ? F.t0 + F.t : real.now());
  // from the start of the film the dice are the film's too: the same seed gives the same take
  F.start = (seed) => { F.t0 = real.now(); F.t = 0; F.manual = true;
    if (seed) { let a = seed >>> 0; Math.random = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; } };
  F.sweep = (ms) => {                                   // CSS animations and transitions follow the film's clock
    let list = []; try { list = document.getAnimations(); } catch (e) { return; }
    const seen = new Set(list);
    for (const an of list) {
      let rec = F.anims.get(an);
      if (!rec) { let base = 0; try { base = +an.currentTime || 0; an.pause(); } catch (e) { continue; } F.anims.set(an, rec = { base, at: F.t }); }
      const want = rec.base + (F.t - rec.at) * (an.playbackRate || 1);
      try { const end = an.effect?.getComputedTiming?.().endTime; if (Number.isFinite(end) && want >= end) { an.finish(); F.anims.delete(an); } else an.currentTime = want; } catch (e) { /* gone */ }
    }
    for (const an of [...F.anims.keys()]) if (!seen.has(an)) F.anims.delete(an);
  };
  F.advance = (ms) => {
    const end = F.t + ms;
    for (let guard = 0; guard < 5000; guard++) {
      let next = null, nid = 0;
      for (const [id, tm] of F.timers) if (tm.at <= end && (!next || tm.at < next.at)) { next = tm; nid = id; }
      if (!next) break;
      F.t = Math.max(F.t, next.at);
      if (next.every) next.at += next.every; else F.timers.delete(nid);
      try { next.cb(...next.a); } catch (e) { F.errors.push(String(e && e.stack || e)); }
    }
    F.t = end;
    const q = F.rafs; F.rafs = [];
    for (const [, cb] of q) { try { cb(F.t0 + F.t); } catch (e) { F.errors.push(String(e && e.stack || e)); } }
    F.sweep(ms);
  };
})();
