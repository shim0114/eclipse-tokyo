#!/bin/bash
# The takes of the demo film (English, Dynamic Mode off, 1920x1080, 30 fps), one after another.
#
#   tools/film/takes.sh                          every take that is not there yet
#   ONLY=open,title tools/film/takes.sh          some of them (names: the first word after `want` below)
#   REDO=1 ONLY=nagi tools/film/takes.sh         film a take again
#   HTML=path/to/index.html OUT=some/dir FILMOPT="--w=960 --h=540" tools/film/takes.sh
#
# One browser at a time: software rendering takes about 2 s per 1080p picture on two cores, so the whole list is close to
# an hour. Each take writes <OUT>/<name>/f00000.jpg ... and sound.wav, and its log next to the folder.
# The five knights' highlights are written with the sound effects only (--stem=sfx); the music under them is one piece that
# carries on from the opening (open_music), laid in by the plan (plans/demo-en.json).
set -u
cd "$(dirname "$0")/../.."
HTML=${HTML:-dist/index.html}; OUT=${OUT:-tools/film/out/takes}; FILMOPT=${FILMOPT:-}; ONLY=${ONLY:-all}
[ -f "$HTML" ] || { echo "no $HTML: run 'npm run build:min' first"; exit 1; }
mkdir -p "$OUT"
want() { [ "$ONLY" = all ] || [[ ",$ONLY," == *",$1,"* ]]; }
take() { # take <name> <scene> "<film options>" ENV=value ...
  local name=$1 scene=$2 fopt=$3; shift 3
  if [ -f "$OUT/$name/done" ] && [ -z "${REDO:-}" ]; then echo "skip $name (already filmed)"; return; fi
  rm -rf "$OUT/$name"; echo "== $name $(date +%H:%M:%S)"
  env "$@" node tools/film/film.mjs "$HTML" "tools/film/scenes/$scene.mjs" "$OUT/$name" $fopt $FILMOPT > "$OUT/$name.log" 2>&1 \
    && grep -q "^done " "$OUT/$name.log" && touch "$OUT/$name/done"
  tail -1 "$OUT/$name.log"
}
MUSIC="--stem=music --audioonly=1"; SFX="--stem=sfx"

# 1. the opening: title, a press, the lobby, the duel select, the arena, the fight until a second after the first cut lands
want open && take s1_open open "" SEED=1 SECS=24
# ... and its music alone, carried on past the take's end (it goes under the highlights). STOP_AT = the opening's own length.
if want open_music; then
  N=$(ls "$OUT/s1_open" 2>/dev/null | grep -c '^f[0-9]*\.jpg$')
  if [ "$N" -gt 0 ]; then take open_music open "$MUSIC" SEED=1 SECS=34 STOP_AT=$N; echo "   (the opening is $N frames: the plan's first bed offset is $N/30 s)"
  else echo "open_music: film s1_open first (its length decides where the music carries on from)"; fi
fi

# 2. one signature move of each knight
want mikage  && take hl1_mikage  hl "$SFX" KNIGHT=mikage  PHASE=1 MOVE=summon   DIST=8 CENTER=1 SECS=5.4 PRE=3 SEED=7 'BOT={"attack":0,"hold":1}'
want tsubaki && take hl2_tsubaki hl "$SFX" KNIGHT=tsubaki PHASE=1 MOVE=skyBloom DIST=7 SECS=5.2 PRE=6 SEED=37 'BOT={"dist":7,"attack":0,"strafe":0.7,"dodge":0}'
want shizuru && take hl3_shizuru hl "$SFX" KNIGHT=shizuru PHASE=2 MOVE=mirrors  DIST=3 SECS=5.2 PRE=9 SEED=7 'BOT={"dist":2.6,"attack":0}'
want nagi    && take hl4_nagi    hl "$SFX" KNIGHT=nagi    PHASE=2 MOVE=phase    DIST=4 SECS=6.2 PRE=6 SEED=7 'BOT={"dist":4,"attack":0}'
# Astraea: she lays out the lanes, the heroine walks off them, closes in and cuts; the take ends 20 frames after that cut lands
want astraea && take hl5_astraea hl "$SFX" KNIGHT=astraya PHASE=2 MOVE=meridian DIST=6 SECS=6 LEAD=10 SEED=7 STOP_HIT=20 \
  'BOT={"hold":1,"attack":0,"laneMargin":0.6,"laneWarn":1.0,"dodge":0,"walk":0.5}' \
  'STEPS=[[68,{"dist":2.2,"attack":1,"laneMargin":0.5,"laneWarn":0.6,"dodge":0}]]'

# 3. the wardrobe (casual, leather, Santa), its music carried on, and the closing title (the heroine still in the Santa outfit)
want outfit       && take s4_outfit    outfit ""       ORDER=knit,leather,santa GAP=26 FIRST=76 SECS=6.47 SEED=7
want outfit_music && take outfit_music outfit "$MUSIC" ORDER=knit,leather,santa GAP=26 FIRST=76 SECS=10 SEED=7
want title        && take s5_title     title  ""       SECS=2.6 SEED=7
# 4. for the GIFs (plans/gif-en*.json): the title screen alone, with the default look, up to just before the press
want gif_title    && take title        open   "--nosound=1" SEED=1 SECS=1.5
echo "ALL DONE $(date +%H:%M:%S)"
