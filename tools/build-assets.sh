#!/bin/sh
# Rebuilds the 3D files of the app: Blender script -> tools/build/<name>.glb (plain, for Blender) -> tools/pack-glb.mjs -> assets/ (small, for the app).
#   tools/build-assets.sh                     everything (about 8 minutes)
#   tools/build-assets.sh props kit           only these: houses folk plaza home library kaykit props kit town (folk = the people)
#   PICTURES=1 tools/build-assets.sh plaza    also a preview picture per script in tools/shots/build/ (Cycles, no graphics card needed)
#   PACK_ONLY=1 tools/build-assets.sh         no Blender: pack what is in tools/build and tools/models again
# kaykit has no script source in this repository; its plain file is kept in tools/models/ and gets its soft shade here (KAYKIT=<folder with the KayKit packs> rebuilds it).
set -e
cd "$(dirname "$0")/.."
ALL="houses folk plaza home library kaykit props kit town"
N=${*:-$ALL}; B=tools/build; R="sh tools/blender/run.sh"; D=tools/blender
mkdir -p $B
has() { case " $N " in *" $1 "*) return 0;; esac; return 1; }
pic() { if [ -n "$PICTURES" ]; then mkdir -p tools/shots/build; echo "tools/shots/build/$1.png"; fi; }
run() { # name, script, arguments: keeps the log, shows it only when the script failed
  n=$1; shift; t=$(date +%s)
  if $R "$@" $(pic $n) > $B/$n.log 2>&1; then echo "built $n in $(($(date +%s) - t)) s"; else echo "FAILED $n:"; tail -20 $B/$n.log; exit 1; fi
}
for n in $N; do case " $ALL " in *" $n "*) ;; *) echo "unknown: $n (known: $ALL)"; exit 1;; esac; done
if [ -z "$PACK_ONLY" ]; then
  if has houses; then
    # the houses of the town: one script each in tools/blender/town/houses/, one small file for all of them
    mkdir -p $D/town/out
    for h in cafe bloom school green light station wa roof night obs; do
      if [ -f $D/town/houses/$h.py ]; then run $h $D/town/houses/$h.py; else echo "no script yet: $h"; fi
    done
  fi
  if has folk; then
    # the people: finished forms in tools/models/folk/, one script for each other part in tools/blender/folk/
    t=$(date +%s); if PACK=0 sh $D/folk/build.sh > $B/folk.log 2>&1; then echo "built the people in $(($(date +%s) - t)) s"; else echo "FAILED people:"; tail -20 $B/folk.log; exit 1; fi
  fi
  has plaza && run plaza $D/town/houses/plaza.py && cp $D/town/out/plaza.json assets/plaza.json
  has home && run home $D/town/houses/home.py
  has library && run library $D/library.py $B/library.glb
  has props && run props $D/props.py $B/props.glb
  { has kit || has town; } && run kit $D/town.py $B/kit.glb $B/town.glb
  if has kaykit && [ -n "$KAYKIT" ]; then run kaykit $D/kaykit.py "$KAYKIT" tools/models/kaykit.glb; fi
  has kaykit && $R $D/shade.py tools/models/kaykit.glb $B/kaykit.glb .5 > $B/kaykit.log 2>&1 && echo "shaded kaykit"
fi
# the people have their own packer
P=; for n in $N; do [ $n = folk ] || P="$P $n"; done
if has folk; then node tools/pack-folk.mjs $B/folk > $B/pack-folk.log 2>&1 || { tail -20 $B/pack-folk.log; exit 1; }; grep -e '!!' -e 'folk.glb' $B/pack-folk.log; fi
[ -z "$P" ] || node tools/pack-glb.mjs $P
node tools/budget.mjs files
