#!/bin/sh
# all.sh: `herdr-app check` on the popup in each state the env hooks of check.sh can pretend.
# One line each: the tag and how the check ended. Trees land in .local/harness/out/TAG.txt.
# First argument of one(): the hooks for that run ("-" for none). They go through `env`:
# written before a shell function's name, a variable may not reach the commands inside it.
S=$(cd "$(dirname "$0")/.." && pwd)
one() {
  e=$1; shift
  [ "$e" = "-" ] && e="CSWAP_PLAIN=1"
  printf '%-18s ' "$1"
  env $e sh "$S/harness/check.sh" "$@" 2>&1 | tail -1 | cut -c1-400
}
# The view of one machine: this computer, a machine with a login that no longer works, one
# read alone, whose numbers are in part kept from an earlier read, one without cswap, and each
# way of having nothing to list. Then a switch under way, Herdr listing this computer only, and more
# accounts than fit.
one - here
one "USAGE_TIME=local" here-local-time
one - here-alpha alpha
one "READ=bravo" here-bravo bravo
one - here-none charlie
one "READ=none" here-reading
one "FAILED=local" here-failed
one "EMPTY=local" here-empty
one "SWITCH=local:2" here-switching
one "ALONE=1" here-alone
one "MANY=1" here-many
# The view of every machine: read, a switch under way on alpha, only this computer read so
# far, a machine that never answered, and seen from a project on alpha.
one "VIEW=all" all
one "VIEW=all USAGE_TIME=utc" all-utc-time
one "VIEW=all SWITCH=alpha:3" all-switching
one "VIEW=all READ=local" all-reading
one "VIEW=all FAILED=bravo" all-failed
one "VIEW=all" all-alpha alpha
