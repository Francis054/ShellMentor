# Lab tools image. Everything a lab step can run is baked in at build time,
# because lab networks are internal (no internet) — nothing is downloaded at run time.
FROM alpine:3.25

ARG NUCLEI_VERSION=3.11.1
ARG GITLEAKS_VERSION=8.30.1
ARG SQLMAP_VERSION=1.10.12
ARG NUCLEI_TEMPLATES_VERSION=10.5.4

RUN apk add --no-cache nmap nmap-scripts curl ca-certificates python3 git unzip tini

RUN wget -q -O /tmp/nuclei.zip "https://github.com/projectdiscovery/nuclei/releases/download/v${NUCLEI_VERSION}/nuclei_${NUCLEI_VERSION}_linux_amd64.zip" \
 && unzip -q /tmp/nuclei.zip nuclei -d /usr/local/bin && rm /tmp/nuclei.zip \
 && wget -q -O /tmp/gl.tgz "https://github.com/gitleaks/gitleaks/releases/download/v${GITLEAKS_VERSION}/gitleaks_${GITLEAKS_VERSION}_linux_x64.tar.gz" \
 && tar -xzf /tmp/gl.tgz -C /usr/local/bin gitleaks && rm /tmp/gl.tgz \
 && git clone -q --depth 1 --branch "${SQLMAP_VERSION}" https://github.com/sqlmapproject/sqlmap /opt/sqlmap \
 && printf '#!/bin/sh\nexec python3 /opt/sqlmap/sqlmap.py "$@"\n' > /usr/local/bin/sqlmap && chmod +x /usr/local/bin/sqlmap

# Nuclei templates, pinned and frozen into the image (lab networks have no internet).
RUN git clone -q --depth 1 --branch "v${NUCLEI_TEMPLATES_VERSION}" https://github.com/projectdiscovery/nuclei-templates /opt/nuclei-templates \
 && rm -rf /opt/nuclei-templates/.git && chmod -R a+rX /opt/nuclei-templates \
 && test -d /opt/nuclei-templates/http

# A small training repository with planted, fake secrets for the DevSecOps lab.
COPY leaky-app/ /samples/leaky-app/
RUN cd /samples/leaky-app && git init -q && git config user.email lab@dhgh.local && git config user.name lab \
 && git add . && git commit -qm "initial commit" && chmod -R a+rX /samples

ENV HOME=/tmp
USER 65534:65534
ENTRYPOINT ["/sbin/tini", "--"]
