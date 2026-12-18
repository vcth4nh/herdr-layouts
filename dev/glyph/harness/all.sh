#!/bin/sh
# all.sh: `herdr-app check` on every part, in each state the env hooks of check.sh can
# pretend. One line each: the tag and how the check ended. Trees land in .local/harness/out/TAG.txt.
# First argument of one(): the hooks for that run ("-" for none). They go through `env`:
# written before a shell function's name, a variable may not reach the commands inside it.
S=$(cd "$(dirname "$0")/.." && pwd)
one() {
  e=$1; shift
  [ "$e" = "-" ] && e="GLYPH_PLAIN=1"
  printf '%-18s ' "$4"
  env $e sh "$S/harness/check.sh" "$@" 2>&1 | tail -1 | cut -c1-400
}
one "PING=1" rail p3 256 rail sp2
one "PING=1" rail p3 160 rail-compact sp2
one - rail p3 256 rail-asking sp2
one "PING=alpha:x,bravo:95,charlie:x" rail p3 256 rail-lost sp2
one "FOLD=alpha,local PING=1" rail p3 256 rail-fold sp2
one "FOLD=alpha PING=1" rail p3 160 rail-fold-compact alpha/sp4
one "TUCK=sp1,alpha/sp4,bravo/sp7 PING=1" rail p3 256 rail-tuck sp2
one "LIFT=space:alpha/sp5:alpha/sp4 PING=1" rail p3 256 rail-lift sp2
one "LIFT=machine:bravo:alpha PING=1" rail p3 256 rail-lift-machine sp2
one "LIFT=space:sp1:sp3" rail p3 160 rail-lift-compact sp2
one "LIFT=tab:tb5:tb3" rail p3 256 rail-lift-tab sp2
one "LIFT=tab:alpha/tb8:alpha/tb11" rail p3 160 rail-lift-tab-compact sp2
one "TUCK=sp2,alpha/sp4,bravo/sp7 PING=1" rail p3 160 rail-tuck-compact sp2
one - bar p3 256 bar sp2
one "PLATFORM=linux PING=1" rail p3 256 rail-linux sp2
one "PLATFORM=linux" bar p3 256 bar-linux sp2
one "PLATFORM=windows" goto p3 256 goto-windows sp2
one "ARMED=tb3" bar p3 256 bar-armed sp2
one - bar p9 256 bar-crowd alpha/sp4
one "ARMED=alpha/tb9" bar p9 256 bar-crowd-armed alpha/sp4
one - pane p3 256 pane sp2
one "HOVER=1" pane p3 256 pane-hover sp2
one "HOVER=1 SURE=1" pane p3 256 pane-sure sp2
one - menu alpha/tb8 256 menu alpha/sp4
one "SURE=1" menu alpha/tb8 256 menu-sure alpha/sp4
one - menu tb4 256 menu-shell sp2
one - blank p-page 256 blank sp9
one - bar p-page 256 bar-blank sp9
one "PING=1" rail p-page 256 rail-blank sp9
one - pane p-page 256 pane-blank sp9
one - bar p3 256 bar-standby bravo/sp7
one "PING=1" rail p3 256 rail-standby bravo/sp7
one - goto p3 256 goto sp2
one "FIND=codex" goto p3 256 goto-find sp2
one "SURE=1" goto p3 256 goto-sure alpha/sp4
one "FIND=zzz" goto p3 256 goto-none sp2
one - wants blocked 256 wants sp2
one - wants done 256 wants-done sp2
one - history p3 256 history sp2
one "FIND=alpha" history p3 256 history-find sp2
one "FIND=zzz" history p3 256 history-none sp2
one "PAST=none" history p3 256 history-empty sp2
one "PLATFORM=linux" history p3 256 history-linux sp2
one - transfer p3 256 transfer-reading sp2
one "LISTED=1" transfer p3 256 transfer sp2
one "LISTED=1 COPIES=1 PICK=0:stock-2026-11.parquet,suppliers.csv,README.md,fixtures" transfer p3 256 transfer-picked sp2
one "LISTED=1 COPIES=1 SURE=1 PICK=0:stock-2026-11.parquet,suppliers.csv,README.md,fixtures" transfer p3 256 transfer-sure sp2
one "LISTED=1 PICK=0:stock-2026-11.parquet,suppliers.csv,fixtures CARRY=560,250" transfer p3 256 transfer-carry sp2
one "LISTED=1 PICK=0:stock-2026-11.parquet,suppliers.csv,fixtures CARRY=600,245:src" transfer p3 256 transfer-carry-into sp2
one "LISTED=1 OUTSIDE=1:config" transfer p3 256 transfer-outside sp2
one "LISTED=1 FIND=0:sc" transfer p3 256 transfer-find sp2
one "LISTED=1 ADDRESS=1" transfer p3 256 transfer-address sp2
one "LISTED=1 ADDRESS=1:bad" transfer p3 256 transfer-address-bad sp2
one "LISTED=1 BIG=1" transfer p3 256 transfer-big sp2
one "LISTED=1 BIG=0,1 FIND=1:scan" transfer p3 256 transfer-cut sp2
one "PLATFORM=windows LISTED=1" transfer p3 256 transfer-windows sp2
one "LISTED=1 COPIES=direct DIRECT=1" transfer p3 256 transfer-direct-idle alpha/sp4
one "LISTED=1 COPIES=direct DIRECT=1 PICK=0:Makefile,logs" transfer p3 256 transfer-direct alpha/sp4
one "LISTED=1 COPIES=direct DIRECT=typed PICK=0:Makefile,logs" transfer p3 256 transfer-direct-typed alpha/sp4
one "LISTED=1 PICK=0:import.py MENU=0:import.py" transfer p3 256 transfer-menu sp2
one "LISTED=1 PICK=0:import.py,README.md,fixtures MENU=0:import.py,README.md,fixtures" transfer p3 256 transfer-menu-many sp2
one "LISTED=1 MENU=1:." transfer p3 256 transfer-menu-top sp2
one "LISTED=1 NAMING=0:file" transfer p3 256 transfer-new sp2
one "LISTED=1 NAMING=1:rename:Makefile" transfer p3 256 transfer-rename sp2
one "LISTED=1 NAMING=0:folder:bad" transfer p3 256 transfer-name-bad sp2
one "LISTED=1 BUSY=0:suppliers.csv" transfer p3 256 transfer-busy sp2
one "COPIES=1" bar p3 256 bar-copies sp2
one "PING=1" rail p3 256 rail-winhome golf/sp10
one "PLATFORM=linux PING=1" rail p3 160 rail-compact-linux sp2
one "PLATFORM=linux" bar p3 256 bar-winhome golf/sp10
one - pane p22 256 pane-winhome golf/sp10
one "PLATFORM=linux" goto p3 256 goto-winhome golf/sp10
one - history p3 256 history-winhome golf/sp10
one "SURE=1 PLATFORM=linux" menu alpha/tb8 256 menu-sure-linux alpha/sp4
one "ROOM=700 PLATFORM=linux" bar p9 256 bar-room-700 alpha/sp4
one "ROOM=440 PLATFORM=linux" bar p9 256 bar-room-440 alpha/sp4
one "ROOM=380 PLATFORM=linux" bar p9 256 bar-room-380 alpha/sp4
one - files p3 256 files-start sp2
one "LISTED=1 OPEN=tests,tests/fixtures,src" files p3 256 files sp2
one "LISTED=1 OPEN=tests,src FIND=im" files p3 256 files-find sp2
one "LISTED=1 FIND=zzz" files p3 256 files-find-none sp2
one "LISTED=1 ADDRESS=1" files p3 256 files-address sp2
one "LISTED=1 ADDRESS=bad" files p3 256 files-address-bad sp2
one "LISTED=1 OPEN=tests,src SHOW=import.py" files p3 256 files-show sp2
one "LISTED=1 SHOW=stock-2026-11.parquet" files p3 256 files-binary sp2
one "LISTED=1 SHOW=import.py WIDE=1" files p3 256 files-wide sp2
one "LISTED=1 TOP=/Users/me/archive" files p3 256 files-cut sp2
one "LISTED=1 TOP=/Users/me/nowhere" files p3 256 files-error sp2
one "LISTED=1 OPEN=tests,src OUTSIDE=tests" files p3 256 files-outside sp2
one "LISTED=1 OUTSIDE=." files p3 256 files-outside-tree sp2
one "PLATFORM=windows LISTED=1 OPEN=src" files p3 256 files-windows sp2
one "LISTED=1 OPEN=tests,src MENU=import.py" files p3 256 files-menu sp2
one "LISTED=1 OPEN=tests PICK=tests,tests/test_import.py,README.md MENU=tests,tests/test_import.py,README.md" files p3 256 files-menu-many sp2
one "LISTED=1 OPEN=tests NAMING=file:tests" files p3 256 files-new sp2
one "LISTED=1 OPEN=tests NAMING=rename:tests/test_import.py" files p3 256 files-rename sp2
one "LISTED=1 OPEN=tests NAMING=folder:.:bad" files p3 256 files-name-bad sp2
one "LISTED=1 OPEN=tests BUSY=tests/test_import.py" files p3 256 files-busy sp2
one "LISTED=1 OPEN=tests SHOW=import.py PICK=tests/fixtures,tests/test_import.py,import.py,.env" files p3 256 files-picked sp2
one "LISTED=1 OPEN=tests PICK=tests/test_import.py,import.py,README.md CARRY=import.py" files p3 256 files-carry sp2
one "LISTED=1 OPEN=tests FIND=im PICK=import.py,src/importer.py,README.md" files p3 256 files-find-picked sp2
one "LISTED=1 OPEN=build" files p3 256 files-far alpha/sp4
one "LISTED=1 OPEN=build PICK=build,README.md,suppliers.csv" files p3 256 files-far-picked alpha/sp4
one "LISTED=1 OPEN=build SHOW=README.md GETTING=1" files p3 256 files-far-getting alpha/sp4
one "LISTED=1 OPEN=build PICK=README.md,suppliers.csv CARRY=README.md" files p3 256 files-far-carry alpha/sp4
one "LISTED=1 OPEN=build PICK=README.md,suppliers.csv CARRY=README.md OVER=1" files p3 256 files-far-over alpha/sp4
one "SUBJECT=file" filemenu p3 256 filemenu-file sp2
one "SUBJECT=dir" filemenu p3 256 filemenu-dir sp2
one "SUBJECT=top" filemenu p3 256 filemenu-top sp2
one "SUBJECT=file SURE=1 HOW=trash" filemenu p3 256 filemenu-trash sp2
one "SUBJECT=dir SURE=1 HOW=gone" filemenu p3 256 filemenu-gone sp2
one "SUBJECT=file SURE=1 HOW=unlink" filemenu p3 256 filemenu-link sp2
one "SUBJECT=file SURE=1 HOW=wait" filemenu p3 256 filemenu-wait sp2
one "PLATFORM=windows SUBJECT=file SURE=1 HOW=recycle" filemenu p3 256 filemenu-windows sp2
one "SUBJECT=row" filemenu p3 256 filemenu-row sp2
one "SUBJECT=many" filemenu p3 256 filemenu-many sp2
one "SUBJECT=many SURE=1 HOW=trash" filemenu p3 256 filemenu-many-trash sp2
one "SUBJECT=many SURE=1 HOW=unlink" filemenu p3 256 filemenu-many-link sp2
one "SUBJECT=many SURE=1 HOW=gone" filemenu p3 256 filemenu-many-gone sp2
one "SUBJECT=many SURE=1 HOW=wait" filemenu p3 256 filemenu-many-wait sp2
one "SUBJECT=file ON=alpha" filemenu p3 256 filemenu-far sp2
one "SUBJECT=many ON=alpha" filemenu p3 256 filemenu-far-many sp2
one "AWAKE=on HELD=1" bar p3 256 bar-awake-on sp2
one "AWAKE=agent HELD=1" bar p3 256 bar-awake-agent sp2
one "AWAKE=agent" bar p3 256 bar-awake-idle sp2
one "AWAKE=on FAILED=1" bar p3 256 bar-awake-failed sp2
one "AWAKE=agent HELD=1" awake p3 256 awake sp2
one "AWAKE=agent" awake p3 256 awake-idle sp2
one "AWAKE=on HELD=1" awake p3 256 awake-on sp2
one - awake p3 256 awake-off sp2
one "AWAKE=on FAILED=1" awake p3 256 awake-failed sp2
one "PLATFORM=linux AWAKE=agent HELD=1" awake p3 256 awake-linux sp2
one "USAGE=1" bar p3 256 bar-usage sp2
one "USAGE=agy" bar p3 256 bar-usage-agy sp2
one "USAGE=low" bar p3 256 bar-usage-low sp2
one "USAGE=full" bar p3 256 bar-usage-full sp2
one "USAGE=two" bar p3 256 bar-usage-two sp2
one "USAGE=1 ROOM=300" bar p3 256 bar-usage-small sp2
one "USAGE=capped" bar p3 256 bar-usage-capped sp2
one "USAGE=capped USAGE_TIME=utc" bar p3 256 bar-usage-utc sp2
one "USAGE=1" usage p3 256 usage sp2
one "USAGE=agy" usage p3 256 usage-agy sp2
one "USAGE=agy USAGE_TIME=utc" usage p3 256 usage-agy-utc sp2
one "USAGE=low" usage p3 256 usage-low sp2
one "USAGE=full" usage p3 256 usage-full sp2
one "USAGE=two" usage p3 256 usage-two sp2
one "USAGE=two VIEW=all" usage p3 256 usage-two-all sp2
one "USAGE=two VIEW=all SWAP=1" usage p3 256 usage-two-swap sp2
one "USAGE=two" usage p3 256 usage-two-bravo bravo/sp7
one "USAGE=two" usage p3 256 usage-two-away foxtrot/sp8
one "USAGE=two VIEW=here" usage p3 256 usage-two-bare foxtrot/sp8
one "USAGE=two" bar p3 256 bar-usage-bravo bravo/sp7
one "USAGE=two" bar p3 256 bar-usage-away foxtrot/sp8
one "USAGE=1" bar p9 256 bar-usage-dot alpha/sp4
one "USAGE=none" usage p3 256 usage-none sp2
one "USAGE=capped" usage p3 256 usage-capped sp2
one "USAGE=capped USAGE_TIME=local" usage p3 256 usage-local sp2
one "USAGE=capped USAGE_TIME=utc" usage p3 256 usage-utc sp2
