#!/bin/bash
# The takes of the four Astra 6.3 films (English, Dynamic Mode off, 1920x1080, 30 fps), one after another.
#
#   tools/film/takes.sh                          every take that is not there yet
#   ONLY=clash,title tools/film/takes.sh         some of them (names: the first word after `want` below)
#   ONLY=main tools/film/takes.sh                one film's takes (main, moves, modes, dress)
#   REDO=1 ONLY=clash tools/film/takes.sh        film a take again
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
# (the ultimate plays a printed soundtrack of its own, score and effects, while the game fades everything else out. A take
#  with $SFX carries that soundtrack whole; a music-only run leaves it out and keeps the stage's music going (film.mjs), and
#  the plan tells the music to step aside where the pictures show an ultimate: "aside")
MUSIC="--stem=music --audioonly=1"; SFX="--stem=sfx"

# ---------------------------------------------------------------- 1. the main film: the ultimate, a duel, two street fights
# the opening (after a player's own recording of this fight): the ultimate — the eclipse cut-in and its three cuts — then
# Mikage in her second form: two cuts parried and the riposte, two more out of the shadow, her red blow rolled through late
# (月影), the dash cut, her stance broken. The knight is held between the beats (scenes/clash.mjs); the take stops itself
# 70 frames after her stance breaks. The first blow is due 0.75 s into its string: for 0.8 s after the ultimate nothing can
# touch the heroine, and a blow that arrives in that time is neither parried nor felt.
CLASH_BEATS='["ult",{"str":[["a1",0.75],["a4",0.6]],"poise":220},{"str":[["a2",0.5,"tp"],["a1",0.8,"tp"],["red",0.8]],"poise":96,"gap":4}]'
CLASH_BOT='{"dist":2.4,"attack":1,"react":0.10,"late":0.17,"skill":1,"chase":1,"answer":1}'
want clash main && take v1_clash clash "$SFX" KNIGHT=mikage PHASE=1 SECS=20 LEAD=8 STOP_BREAK=70 SEED=7 "BEATS=$CLASH_BEATS" "BOT=$CLASH_BOT"
# ... and the film's music, from a music-only run of the same scene carried on past the take's end: it lies under the duel
# and both street fights (the plan's bed). From STOP_AT (the take's own length) nothing pulls at the mix any more.
if want clash_music main; then
  N=$(ls "$OUT/v1_clash" 2>/dev/null | grep -c '^f[0-9]*\.jpg$')
  if [ "$N" -gt 0 ]; then take clash_music clash "$MUSIC" KNIGHT=mikage PHASE=1 SECS=40 LEAD=8 STOP_AT=$N SEED=7 "BEATS=$CLASH_BEATS" "BOT=$CLASH_BOT"
  else echo "clash_music: film v1_clash first (its length decides where the mix is left alone from)"; fi
fi
# two street fights from the story, fought by the scripted hand of scenes/street.mjs — the dash cut through the line, a
# roll begun late (月影), parries and the riposte: the first wave of Shibuya, the second of Akihabara (its marksmen).
# In Shibuya she is told to show a roll ("show"): whether a run brings her a blow to answer is otherwise left to chance,
# and a take at full size does not play out as its small preview did.
want run_shibuya main && take v2_shibuya street "$SFX" ACT=1 FROM=w0 SECS=9 SEED=7 'HAND={"show":["roll"]}'
want run_akiba   main && take v3_akiba   street "$SFX" ACT=2 FROM=w1 SECS=9.2 SEED=7 'HAND={"roll":2}'
# the closing card, and the title screen alone
want title main && take s5_title title "" SECS=2.6 SEED=7

# ---------------------------------------------------------------- 2. the moves: the game's own training, lesson by lesson
# (the lessons' frames are in the log: "lesson n at frame ...  (picture p)" — read them there: a lesson can end a few
# frames later in one run than in another, and from the bullets on the training takes its own time: the gunner walks to
# his place first, a hundred frames more or less. So the first seven lessons are filmed in ranges with room to spare, and
# the last three in one stretch, from a second run.)
want train       moves && take a1_train    train "$SFX $(rng 0-60,160-480,540-760,1020-1200)" SECS=42 SEED=7
want train2      moves && take a2_train    train "$SFX $(rng 0-3,1300-2220)" SECS=74 STOP_AFTER=75 SEED=7
want train_music moves && take train_music train "$MUSIC" SECS=64 SEED=7 MIX_FREEZE=40

# ---------------------------------------------------------------- 3. four ways to play: Story, Lunar Tide, Endless, 1 vs 1
want story   modes && take m1_story   mode "$SFX" MODE=story SECS=8 SEED=7
# Story, act 1: Shibuya from above, the act's card, the street fight (the game's autopilot)
want shibuya modes && take m2_shibuya act  "$SFX $(rng 0-175,370-610)" ACT=1 SECS=20.4 SEED=7
want shibuya_music modes && take shibuya_music act "$MUSIC" ACT=1 SECS=75 SEED=7 MIX_FREEZE=430
# ... and the first look at two more wards (Akihabara is in the main film)
want asakusa modes && take m4_asakusa act  "$SFX" ACT=3 SECS=3.6 AUTO=0 SEED=7
want tower   modes && take m5_tower   act  "$SFX" ACT=4 SECS=3.6 AUTO=0 SEED=7
# Lunar Tide: from the lobby onto Tokyo Bay; the autopilot lets the ultimate go on the first wave. When it does is the
# autopilot's own throw of the dice, so the take is filmed whole and its ranges are read off afterwards. The modes film
# uses it up to the last picture before the ultimate (the ultimate itself made that film drag); the rest of the take is
# kept because its sound is the reference for util/heard.py
want moon    modes && take m0_moon    mode "$SFX" MODE=moon SECS=11.5 SEED=7
# Endless: from the lobby, then a later ward of the night (the game's testing switch starts the run there)
want endless modes && take m6_endless mode "$SFX $(rng 0-128,262-432)" MODE=endless SECS=14.5 SEED=7 'ENDLESS={"ward":2,"i":3}'
# 1 vs 1: from the lobby, the duel select (the pointer visits three knights), the arena, the first exchanges
want duel    modes && take m7_duel    mode "$SFX $(rng 0-305,325-545)" MODE=duel SECS=18.2 SEED=7

# ---------------------------------------------------------------- 4. the character room (one take, its own sound)
# what the pointer does, in order: the Astra wardrobe (eleven outfits, one of them the season's), both haircuts, hair,
# eyes, the blade's light, the suit's colour, a turn each way, a touch
DRESS_STEPS='["style:13","style:7","style:8","hair:ginfuji","cut:kiri","#cu-view","eye:kogane","eye:oddD","#cu-view","style:5","blade:shinku","turn:1","style:4","turn:-1","hair:aka","style:12","suit:shiro","touch:head","suit:enji","style:9","style:3","style:11","style:6","#cu-done"]'
want dress dress && take d1_dress dress "" SEED=7 "STEPS=$DRESS_STEPS"
# ... and the room once more for its effects alone, without pictures (the pointer's presses fall on the same frames in every
# run): the main film ends on pictures of d1_dress, laid on the main film's own music
want dress_sfx main && take dress_sfx dress "$SFX --audioonly=1" SEED=7 "STEPS=$DRESS_STEPS"
echo "ALL DONE $(date +%H:%M:%S)"
