#!/usr/bin/env bash
# Reference solution for devsecops-container-config-review. Prints key=answer lines.
set -eu  # no pipefail: `head`/`awk exit` closing a pipe early must not abort
cd chop-express
C=docker-compose.yml

# Service whose image uses the floating "latest" tag: remember the last service name
# (two-space indent) and print it when an image line ends in :latest.
latest=$(awk '/^  [a-z][a-z0-9_-]*:$/ {svc=$1; sub(":","",svc)}
              /^ +image: *[^ ]+:latest *$/ {print svc}' "$C")
echo "latest_service=$latest"

# Dockerfile without a USER instruction runs as root.
for d in */Dockerfile; do
  grep -qE '^USER[[:space:]]' "$d" || root="${d%/Dockerfile}"
done
echo "root_dockerfile=$root"

# ENV variable whose value is a literal key (not a path to a mounted secret).
secret=$(grep -hE '^ENV [A-Z_]*(KEY|SECRET|TOKEN|PASSWORD)[A-Z_]*=' */Dockerfile \
         | grep -v '/run/secrets/' | sed -E 's/^ENV ([A-Z_]+)=.*/\1/')
echo "env_secret_name=$secret"

sock=$(awk '/^  [a-z][a-z0-9_-]*:$/ {svc=$1; sub(":","",svc)}
            /docker\.sock/ {print svc}' "$C" | sort -u)
echo "docker_socket_service=$sock"

# Published ports ("ports:" list entries) not bound to 127.0.0.1 are reachable from the network.
count=$(awk '/^    ports:/ {inp=1; next}
             inp && /^      - / {print; next}
             {inp=0}' "$C" | grep -vc '127\.0\.0\.1')
echo "public_port_count=$count"
