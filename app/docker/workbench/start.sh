#!/bin/sh
# Home is a fresh tmpfs: copy this lab's mission files in, then idle. The
# browser terminal attaches with `tmux new -A -s main` through docker exec.
set -e
mkdir -p "$HOME/missions"
if [ -n "$DHGH_MISSION" ] && [ -d "/opt/missions/$DHGH_MISSION" ]; then
  cp -a "/opt/missions/$DHGH_MISSION" "$HOME/missions/"
fi
cp /etc/dhgh-bashrc "$HOME/.bashrc"
printf 'source ~/.bashrc\n' > "$HOME/.bash_profile"
exec sleep infinity
