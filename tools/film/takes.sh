#!/bin/bash
# The takes of the four Alpha films (English, Dynamic Mode off, 1920x1080, 30 fps), one after another.
#
#   tools/film/takes.sh                          every take that is not there yet
#   ONLY=open,title tools/film/takes.sh          some of them (names: the first word after `want` below)
#   ONLY=trailer tools/film/takes.sh             one film's takes (trailer, moves, modes, dress)
#   REDO=1 ONLY=nagi tools/film/takes.sh         film a take again
#   HTML=path/to/index.html OUT=some/dir FILMOPT="--w=960 --h=540" tools/film/takes.sh
#
# One browser at a time: software rendering takes 1.5 to 2 s per 1080p picture on two cores, so the whole list is over
# two hours. Each take writes <OUT>/<name>/f00000.jpg ... and sound.wav, and its log next to the folder.
# The long takes are filmed only where the cut uses them (--ranges): film them small first (FILMOPT="--w=640 --h=360
# --every=4", and RANGES=0 for all of it), read the frames off the logs and the contact sheets, then set the ranges here.
# Takes that are cut up are written with the sound effects only (--stem=sfx); the music under a film is one piece from a
# music-only run (--stem=music --audioonly=1), laid in by the plan (plans/*.json).
set -u
cd "$(dirname "$0")/../.."
HTML=${HTML:-dist/index.html}; OUT=${OUT:-tools/film/out/takes}; FILMOPT=${FILMOPT:-}; ONLY=${ONLY:-all}; RANGES=${RANGES:-1}
[ -f "$HTML" ] || { echo "no $HTML: run 'npm run build:min' first"; exit 1; }
mkdir -p "$OUT"
want() { [ "$ONLY" = all ] || [[ ",$ONLY," == *",$1,"* ]] || [[ ",$ONLY," == *",$2,"* ]]; }      # want <take> <film>
rng() { [ "$RANGES" = 1 ] && echo "--ranges=$1"; }
take() { # take <name> <scene> "<film options>" ENV=value ...
  local name=$1 scene=$2 fopt=$3; shift 3
  if [ -f "$OUT/$name/done" ] && [ -z "${REDO:-}" ]; then echo "skip $name (already filmed)"; return; fi
  echo "== $name $(date +%H:%M:%S)"
  # a take that was cut short (the machine stopped) is carried on where it can be (film.mjs --resume), else filmed anew
  if [ -d "$OUT/$name" ] && [ -z "${REDO:-}" ] && ls "$OUT/$name" | grep -q '^f[0-9]*\.jpg$'; then
    env "$@" node tools/film/film.mjs "$HTML" "tools/film/scenes/$scene.mjs" "$OUT/$name" $fopt $FILMOPT --resume=1 > "$OUT/$name.log" 2>&1 \
      && grep -q "^done " "$OUT/$name.log" && touch "$OUT/$name/done"
    [ -f "$OUT/$name/done" ] && { echo "   (carried on)"; tail -1 "$OUT/$name.log"; return; }
    echo "   (could not be carried on: filmed from the start)"
  fi
  rm -rf "$OUT/$name"
  env "$@" node tools/film/film.mjs "$HTML" "tools/film/scenes/$scene.mjs" "$OUT/$name" $fopt $FILMOPT > "$OUT/$name.log" 2>&1 \
    && grep -q "^done " "$OUT/$name.log" && touch "$OUT/$name/done"
  tail -1 "$OUT/$name.log"
}
MUSIC="--stem=music --audioonly=1"; SFX="--stem=sfx"

# ---------------------------------------------------------------- 1. the trailer: title, into a duel, the five knights
# the opening: title, a press, the lobby, the duel select, the arena, the fight until a second after the first cut lands
want open trailer && take s1_open open "$SFX" SEED=1 SECS=24
# ... and the film's music, from a music-only run of the same scene carried on past the take's end: it lies under the whole
# trailer (the plan's bed, from the first picture). KEEP_TITLE keeps the title's piece through the menus, so the music
# changes once, when the duel begins; from STOP_AT (the opening's own length) nothing pulls at the mix any more.
if want open_music trailer; then
  N=$(ls "$OUT/s1_open" 2>/dev/null | grep -c '^f[0-9]*\.jpg$')
  if [ "$N" -gt 0 ]; then take open_music open "$MUSIC" SEED=1 SECS=50 STOP_AT=$N KEEP_TITLE=1
  else echo "open_music: film s1_open first (its length decides where the mix is left alone from)"; fi
fi
# one signature move of each knight
want mikage  trailer && take hl1_mikage  hl "$SFX" KNIGHT=mikage  PHASE=1 MOVE=summon   DIST=8 CENTER=1 SECS=5.4 PRE=3 SEED=7 'BOT={"attack":0,"hold":1}'
want tsubaki trailer && take hl2_tsubaki hl "$SFX" KNIGHT=tsubaki PHASE=1 MOVE=skyBloom DIST=7 SECS=5.2 PRE=6 SEED=37 'BOT={"dist":7,"attack":0,"strafe":0.7,"dodge":0}'
want shizuru trailer && take hl3_shizuru hl "$SFX" KNIGHT=shizuru PHASE=2 MOVE=mirrors  DIST=3 SECS=5.2 PRE=9 SEED=7 'BOT={"dist":2.6,"attack":0}'
want nagi    trailer && take hl4_nagi    hl "$SFX" KNIGHT=nagi    PHASE=2 MOVE=phase    DIST=4 SECS=6.2 PRE=6 SEED=7 'BOT={"dist":4,"attack":0}'
# Astraea, the hardest of them to answer: her last ring (the heroine rolls through it: time slows — she runs in, cuts and
# lets a charged cut go), then the lanes drawn through where she stands (she steps between them and cuts again). The take
# starts 215 frames into the wings (their first two rings are over) and ends 24 frames after the cut that follows the lanes.
want astraea trailer && take hl5_astraea hl "$SFX" KNIGHT=astraya PHASE=2 MOVE=wingWaves THEN=meridian DIST=8 CENTER=1 SECS=10 PRE=215 SEED=7 STOP_HIT=24 \
  'BOT={"hold":1,"attack":0,"home":1}' 'HOLDS=[[44,40]]' \
  'THEN_BOT={"hold":1,"attack":0,"laneMargin":0.6,"laneWarn":1.0,"dodge":0,"walk":0.5}' \
  'THEN_STEPS=[[68,{"dist":2.2,"attack":1,"laneMargin":0.5,"laneWarn":0.6,"dodge":0}]]'
# the closing card, and the title screen alone for the silent loops (up to just before the press)
want title     trailer && take s5_title title "" SECS=2.6 SEED=7
want gif_title trailer && take title    open  "--nosound=1" SEED=1 SECS=1.5

# ---------------------------------------------------------------- 2. the moves: the game's own training, lesson by lesson
# (the lessons' frames are in the log: "lesson n at frame ...  (picture p)" — read them there: a lesson can end a few
# frames later in one run than in another, and from the bullets on the training takes its own time: the gunner walks to
# his place first, a hundred frames more or less. So the first seven lessons are filmed in ranges with room to spare, and
# the last three in one stretch, from a second run.)
want train       moves && take a1_train    train "$SFX $(rng 0-60,160-530,560-740,1040-1180)" SECS=42 SEED=7
want train2      moves && take a2_train    train "$SFX $(rng 0-3,1340-2220)" SECS=74 STOP_AFTER=75 SEED=7
want train_music moves && take train_music train "$MUSIC" SECS=64 SEED=7 MIX_FREEZE=40

# ---------------------------------------------------------------- 3. three ways to play: Story, Endless, 1 vs 1
want story   modes && take m1_story   mode "$SFX" MODE=story SECS=8 SEED=7
# Story, act 1: Shibuya from above, the act's card, the street fight (the game's autopilot), the ultimate
want shibuya modes && take m2_shibuya act  "$SFX $(rng 0-170,360-780)" ACT=1 SECS=26 SEED=7
want shibuya_music modes && take shibuya_music act "$MUSIC" ACT=1 SECS=75 SEED=7 MIX_FREEZE=430
# ... and the first look at the next three wards
want akiba   modes && take m3_akiba   act  "$SFX" ACT=2 SECS=3.6 AUTO=0 SEED=7
want asakusa modes && take m4_asakusa act  "$SFX" ACT=3 SECS=3.6 AUTO=0 SEED=7
want tower   modes && take m5_tower   act  "$SFX" ACT=4 SECS=3.6 AUTO=0 SEED=7
# Endless: from the lobby, then a later ward of the night (the game's testing switch starts the run there)
want endless modes && take m6_endless mode "$SFX $(rng 0-125,262-432)" MODE=endless SECS=14.5 SEED=7 'ENDLESS={"ward":2,"i":3}'
# 1 vs 1: from the lobby, the duel select (the pointer visits three knights), the arena, the first exchanges
want duel    modes && take m7_duel    mode "$SFX $(rng 0-305,325-545)" MODE=duel SECS=18.2 SEED=7

# ---------------------------------------------------------------- 4. the character room (one take, its own sound)
want dress dress && take d1_dress dress "" SEED=7
echo "ALL DONE $(date +%H:%M:%S)"
