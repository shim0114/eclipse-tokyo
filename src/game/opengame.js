import { og } from '@opengamehq/sdk';

// Standalone builds own their input, volume and fullscreen controls. An
// embedded game must also respect its host, even before Web Audio first runs.
export function connectOpenGame(G) {
  const embedded = window.parent !== window && location.protocol !== 'file:';
  let paused = false, muted = false;
  const syncAudio = () => G.audio?.setHostMuted(paused || muted);

  if (embedded) {
    og.onPause(value => {
      paused = value;
      G.input?.flush();
      if (value) G.player?.clearInputs();
      syncAudio();
    });
    og.audio.onHostMute(value => {
      muted = value;
      syncAudio();
    });
    og.init().then(() => {
      muted = og.audio.muted;
      syncAudio();
    }).catch(() => {});
  }

  return {
    get paused() { return paused; },
    embedded,
    syncAudio,
    ready() { if (embedded) og.ready(); },
    fullscreen() { return og.fullscreen.request(); },
  };
}
