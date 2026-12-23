#!/bin/sh
# Rebuilds the 3D files of the app: Blender script -> tools/build/<name>.glb (plain, for Blender) -> tools/pack-glb.mjs -> assets/ (small, for the app).
#   tools/build-assets.sh                     everything (about 8 minutes)
#   tools/build-assets.sh props kit           only these: chibi plaza buildings library kaykit props kit town chars
#   PICTURES=1 tools/build-assets.sh plaza    also a preview picture per script in tools/shots/build/ (Cycles, no graphics card needed)
#   PACK_ONLY=1 tools/build-assets.sh         no Blender: pack what is in tools/build and tools/models again
# kaykit and library have no script source in this repository; their plain files are kept in tools/models/ and get their soft shade here (KAYKIT=<folder with the KayKit packs> rebuilds kaykit).
set -e
cd "$(dirname "$0")/.."
ALL="chibi plaza buildings library kaykit props kit town chars"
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
  has chibi && run chibi $D/chibi.py $B/chibi.glb
  has plaza && run plaza $D/plaza.py $B/plaza.glb assets/plaza.json
  has buildings && run buildings $D/buildings.py $B/buildings.glb
  has props && run props $D/props.py $B/props.glb
  { has kit || has town; } && run kit $D/town.py $B/kit.glb $B/town.glb
  has chars && run chars $D/chars.py $B/chars.glb
  if has kaykit && [ -n "$KAYKIT" ]; then run kaykit $D/kaykit.py "$KAYKIT" tools/models/kaykit.glb; fi
  has kaykit && $R $D/shade.py tools/models/kaykit.glb $B/kaykit.glb .5 > $B/kaykit.log 2>&1 && echo "shaded kaykit"
  has library && $R $D/shade.py tools/models/library.glb $B/library.glb 1.6 .7 > $B/library.log 2>&1 && echo "shaded library"
fi
node tools/pack-glb.mjs $N
node tools/budget.mjs files
