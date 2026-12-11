---
name: release-edition
description: Release a new edition of Eclipse Tokyo - write the change log, build the minified page, test that exact file, update docs/index.html, commit, and republish the public page. Use when a change is finished and should reach players.
---

# Releasing an edition

An "edition" (第N版; the Alpha's are named a1, a2, …) is one published build. The rule that matters: **the file that goes out is the file that was
tested**, byte for byte.

## Steps

1. **Change log.** Add to `notes/SESSION_CHANGES_ALPHA.md` (Japanese, like the rest of the file; the Beta's log,
   `SESSION_CHANGES_V12.md`, is kept as it is):
   - one numbered section per change: what the player sees, why, and the files touched;
   - a section `第N版で確認したこと`: each check that was run and its result, then `見ていないもの` — what nobody looked at
     (motion as it plays, sound, real devices, native readers).
2. **Text changed?** `npm run i18n` and give every new text a line (see the add-translations skill).
3. **Build the file that will be published:**
   ```sh
   npm run build:min                       # dist/index.html, about 3.2 MB
   mkdir -p out && cp dist/index.html out/edN.html
   ```
4. **Test that file** (`out/edN.html`), not the readable build:
   - `npm run check:combat` must pass;
   - an automatic duel for every knight the change could touch, through all three forms, with no `ERRORS`:
     `node tools/checks/soak.mjs out/edN.html <knight> mixed --secs=150`;
   - stills or measurements for whatever the change is about (see the headless-checks skill);
   - if any text changed: `node tools/checks/lang_shots.mjs out/edN.html out/edN en` reports no missing wording.
5. **Same bytes.** If anything was rebuilt after testing, test again. Then:
   ```sh
   npm run pages                           # minified build, copied to docs/index.html
   cmp out/edN.html docs/index.html        # must print nothing
   ```
6. **Commit** source, change log and `docs/index.html` together. Message: `Nth edition: <what changed, in a line>`.
7. **Publish.**
   - *GitHub Pages:* push. Pages serves `docs/index.html`.
   - *The claude.ai page* (<https://claude.ai/artifact/StXe8pLTTrnpY9w539RQvL>, titled 月蝕トーキョー Alpha, shared publicly):
     with the artifact tools, find it in the list by its title, read its live version, and publish `dist/index.html` as
     `index.html` on top of that version, stating that it is already public and giving its current title. Label the
     version `第N版：<what changed>`. The publish result warns that the page offers a download link the viewer cannot
     use; that warning has been there since early editions and is expected. Do not change who can see the page, and do
     not publish to it without the owner asking for a release. The Beta has a page of its own
     (<https://claude.ai/artifact/CyjqtkvLjsEodbUcUfVP6B>, titled 月蝕トーキョー): it stays as it is — never publish the
     Alpha over it.
8. **Report** in the owner's language, result first: the edition number, what changed for the player, what was checked
   and what was not.

## Things that have gone wrong before

- Testing the readable build and publishing the minified one. They are different programs as far as bugs are concerned.
- A stray `}` in a style sheet silently dropped the rule after it; `build.mjs` now refuses unbalanced braces — do not
  work around that error, fix the sheet.
- The build once escaped every non-ASCII character and doubled the size of the translations; `charset: 'utf8'` in
  `build.mjs` keeps them as they are. Watch the size the build prints (readable ≈ 4.4 MB, minified ≈ 3.2 MB).
- Publishing over a stale version: always read the live version first; if the publish is refused as conflicting,
  read again and retry from the current state.
- A headless page is English by default (the browser's language). A test meant for Japanese must set the language
  (`GLANG=ja` for `soak.mjs`).
