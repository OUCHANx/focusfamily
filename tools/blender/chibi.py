# Moved: the character build script lives in .claude/skills/focusfamily-character-production/scripts/build_character.py
# (kept here so older commands keep working). Same arguments.
import os, runpy
runpy.run_path(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", ".claude", "skills", "focusfamily-character-production", "scripts", "build_character.py"), run_name="__main__")
