# Eclipse Tokyo — notes for Claude

A 3D sword-action browser game in one HTML file (three.js r128). Everything is generated in code: there are no asset
files, and none should be added.

## Commands

```sh
npm run build            # dist/index.html (readable)
npm run build:min        # dist/index.html (minified: the file that gets published)
npm run pages            # minified build, copied to docs/index.html (GitHub Pages)
npm run check:combat     # combat regression test
npm run i18n             # rebuild src/core/i18n_data.js; lists on-screen texts with no translation yet
```

The check and film tools need the dev dependencies (`npm install`, `npx playwright install chromium`).

## Rules of this project

- **Original designs only.** References are for atmosphere. Never copy an existing character, costume, logo, stage or
  piece of music.
- **The characters are adults; outfits stay tasteful.** Dynamic Mode off must keep working for every character
  (`src/char/body_mode.js`).
- **Colour has meaning in a fight:** white glint = can be parried; red = cannot be blocked. Do not use either colour for
  anything else during combat.
- **Mikage is the legacy knight and stays as she is** (`src/char/mikage_original/`, her fight, her look). Stage her
  differently for a film if needed, but do not change her in the game.
- **Game strings stay Japanese in the source.** Translation happens at the page (`src/core/i18n.js`). Any new on-screen
  text needs a line in `tools/i18n/translations.tsv`.
- **No personal data** in the repository: no names, e-mail addresses, tokens or machine paths.

## How work is checked and reported

- Check a change with the tools in `tools/checks/` on the built page, not by reading the code alone.
- These checks are software-rendered stills and numbers. Say what was checked and what was not: nobody has watched the
  motion or heard the sound unless a person did.
- Publish only the file that was tested (`cmp` the tested build against the one that goes out).
- Every change gets a section in `notes/SESSION_CHANGES_ALPHA.md` (Japanese: what changed and why, the files, and per
  edition "what was checked" and "what was not seen"). `notes/SESSION_CHANGES_V12.md` is the Beta's log, kept as it is.

## Skills

- `.claude/skills/headless-checks` — the probes, and the traps of driving this page headless
- `.claude/skills/add-translations` — adding or changing on-screen text in the five languages
- `.claude/skills/film-demo-video` — filming the game into a video with sound
- `.claude/skills/release-edition` — build, test, change log, publish
