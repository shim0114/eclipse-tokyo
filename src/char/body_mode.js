// Dynamic Mode (options). On: every character has her own build and her soft parts follow her motion — the game as it is.
// Off: for footage that has to stay restrained — the soft parts hold still, and every character is drawn with the same
// modest bust and hips whatever her own figures are (those are kept, and come back when the mode is turned on again).
export const BODY_MODE = { dynamic: true, bust: 0.12, hip: 0.32 };
const bodies = new Set();
/** A character whose build follows the mode. */
export function trackBody(h) { if (typeof WeakRef !== 'undefined') bodies.add(new WeakRef(h)); }
export function setDynamic(on) {
  BODY_MODE.dynamic = !!on;
  for (const r of [...bodies]) {
    const h = r.deref();
    if (!h || h.bodyGone) { bodies.delete(r); continue; }
    if (h.bodyAsked) h.setBody(...h.bodyAsked);
  }
}
