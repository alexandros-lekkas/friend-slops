#!/bin/bash
# slot.sh heavy|browser command…: waits for a free slot on this machine, then runs the command (at most 20 minutes).
kind=$1; shift
cores=$(nproc)
case $kind in
  heavy) n=$((cores / 6)) ;;
  browser) n=$((cores / 5)) ;;
  *) echo "slot.sh heavy|browser command…"; exit 2 ;;
esac
dir=$HOME/.cache/friend-slops-swarm/slots; mkdir -p "$dir"
while :; do
  for i in $(seq "$n"); do
    exec 9>"$dir/$kind-$i"
    if flock -n 9; then timeout 20m nice -n 5 "$@" 9>&-; exit $?; fi
  done
  sleep 2
done
