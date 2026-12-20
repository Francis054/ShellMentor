# The practice "workbench": the Linux machine behind every learner's browser
# terminal. It sits on the lab's internal network (no internet), so every tool
# and every mission file is baked in at build time. Build context: app/.
#   docker build -f docker/workbench/Dockerfile -t dhgh-workbench:latest .
# Builds on dhgh-tools (nmap, nuclei + templates, sqlmap, gitleaks, curl).
FROM dhgh-tools:latest
USER root

ARG GOBUSTER_VERSION=3.8.2
ARG LYNIS_VERSION=3.1.7
ARG BANDIT_VERSION=1.9.4

RUN apk add --no-cache \
      bash bash-completion tmux vim nano less jq gawk file binutils xxd sqlite openssl tree git zip unzip \
      coreutils findutils grep sed util-linux bind-tools ncurses procps \
      hydra nikto john \
      sleuthkit exiftool tshark tcpdump mtools dosfstools \
      yara py3-pip \
 && ln -s /usr/bin/nikto.pl /usr/local/bin/nikto

RUN wget -q -O /tmp/gb.tgz "https://github.com/OJ/gobuster/releases/download/v${GOBUSTER_VERSION}/gobuster_Linux_x86_64.tar.gz" \
 && tar -xzf /tmp/gb.tgz -C /usr/local/bin gobuster && rm /tmp/gb.tgz \
 && git clone -q --depth 1 --branch "${LYNIS_VERSION}" https://github.com/CISOfy/lynis /opt/lynis && rm -rf /opt/lynis/.git \
 && printf '#!/bin/sh\ncd /opt/lynis && exec ./lynis "$@"\n' > /usr/local/bin/lynis && chmod +x /usr/local/bin/lynis \
 && pip install --no-cache-dir --break-system-packages "bandit==${BANDIT_VERSION}"

# The learner account. No sudo, no root: the lab network is the boundary.
RUN adduser -D -u 1000 -s /bin/bash learner

# Missions: files/ → /opt/missions/<slug>/, then each build.sh runs once here.
# mission.yaml (answer key) and solution.sh never reach the image.
COPY content/missions /tmp/missions-src
RUN set -e; mkdir -p /opt/missions /opt/wordlists; \
    if [ -d /tmp/missions-src/_shared/wordlists ]; then cp /tmp/missions-src/_shared/wordlists/* /opt/wordlists/; fi; \
    for dir in /tmp/missions-src/*/*/; do \
      [ -f "$dir/mission.yaml" ] || continue; slug=$(basename "$dir"); dest=/opt/missions/$slug; mkdir -p "$dest"; \
      if [ -d "$dir/files" ]; then cp -a "$dir/files/." "$dest/"; fi; \
      if [ -f "$dir/build.sh" ]; then (cd "$dest" && bash "$dir/build.sh"); fi; \
    done; \
    rm -rf /tmp/missions-src; chmod -R a+rX /opt/missions /opt/wordlists

COPY docker/workbench/bashrc /etc/dhgh-bashrc
COPY docker/workbench/tmux.conf /etc/tmux.conf
COPY docker/workbench/start.sh /usr/local/bin/workbench-start
RUN chmod +x /usr/local/bin/workbench-start

ENV TERM=xterm-256color LANG=C.UTF-8
ENV HOME=/home/learner
USER learner
WORKDIR /home/learner
WORKDIR /home/learner
ENTRYPOINT ["/sbin/tini", "--", "/usr/local/bin/workbench-start"]
