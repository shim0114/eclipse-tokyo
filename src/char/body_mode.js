// The OpenGame release uses the same fixed proportions throughout.
export const BODY_MODE = Object.freeze({ dynamic: false, bust: 0.12, hip: 0.32 });

// Preserve the character registration hook for code shared with the main edition.
// With fixed proportions there are no live body settings to propagate.
export function trackBody() {}
