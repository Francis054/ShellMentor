---
slug: devsecops-04-container-iac-security
title: Container and infrastructure-as-code security
minutes: 25
objectives:
  - Harden a Dockerfile using minimal base images, multi-stage builds and a non-root user
  - Scan images and IaC files with trivy
  - Apply basic Kubernetes security settings (securityContext, RBAC, network policies, secrets)
try_it:
  label: Open the DevSecOps workspace
  route: /devsecops
quiz:
  - prompt: Why should containers run as a non-root user?
    choices: ["It makes images smaller", "If the application is compromised, the attacker has fewer privileges inside the container and a harder path to escape to the host", "Root is not allowed by Docker", "It speeds up builds"]
    answer: 1
    explanation: Running as non-root limits what an attacker can do after exploiting the application, and it reduces the impact of container-escape vulnerabilities.
  - prompt: What is the main security benefit of a multi-stage Docker build?
    choices: ["It encrypts the image", "Build tools, source code and caches stay in the builder stage, so the final image contains only what is needed to run", "It allows running as root", "It disables networking"]
    answer: 1
    explanation: A smaller final image has fewer packages, which means fewer vulnerabilities, a smaller attack surface and no compilers for an attacker to abuse.
  - prompt: Which command scans Terraform, Kubernetes YAML and Dockerfiles in a folder for misconfigurations?
    choices: ["trivy config .", "nmap -sV .", "sqlmap -u .", "sha256sum ."]
    answer: 0
    explanation: trivy config (or trivy fs with --scanners misconfig) checks IaC files against built-in policies, for example containers running as root or public storage buckets.
  - prompt: In two or three sentences, explain why Kubernetes Secrets are not automatically "secure" and what you would add.
    rubric: A full answer mentions (1) that Secrets are base64-encoded, not encrypted, by default, and readable by anyone with RBAC access to them, (2) enabling encryption at rest for etcd and tight RBAC, and (3) using an external secrets manager or sealed or external secrets, plus avoiding secrets in Git.
    points: 2
    explanation: By default, Kubernetes Secrets are only base64-encoded in etcd and can be read by anyone whose RBAC allows it. Enable encryption at rest, restrict access with RBAC, and consider an external secrets manager, keeping secret values out of Git.
---
## Containers: small, simple, unprivileged

Containers package an application with its dependencies. They are convenient, but a careless image can ship hundreds of vulnerable packages, run as root and contain secrets. Hardening starts in the **Dockerfile**.

### A risky Dockerfile

```dockerfile
FROM node:latest
COPY . /app
WORKDIR /app
ENV PAYMENT_API_KEY=sk_live_123456
RUN npm install
EXPOSE 3000
CMD ["node", "server.js"]
```

Problems:

- `latest` is unpinned, so builds are not reproducible.
- The base image is full-size, with a large attack surface.
- `COPY .` copies everything, including `.git` and `.env`.
- A secret is baked into an image layer, where anyone who pulls the image can read it.
- Dev dependencies are installed.
- The container runs as root.

### A hardened version

```dockerfile
# build stage
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY src/ ./src/

# runtime stage
FROM node:22-alpine
WORKDIR /app
COPY --from=build --chown=node:node /app /app
USER node
EXPOSE 3000
HEALTHCHECK CMD wget -qO- http://localhost:3000/health || exit 1
CMD ["node", "src/server.js"]
```

Hardening checklist:

- **Minimal base image.** Use alpine, slim or distroless images, and pin a version, ideally by digest, such as `node:22-alpine@sha256:...`.
- **Multi-stage builds.** Leave compilers and caches behind in the build stage.
- **A `.dockerignore` file.** Exclude `.git`, `.env`, `node_modules` and test data.
- **A non-root `USER`.** Use a high, fixed UID on platforms that require it.
- **No secrets in images.** Inject them at runtime from a secrets manager. Use BuildKit `--mount=type=secret` for build-time secrets.
- **Least privilege at runtime:**

```bash
docker run --read-only --cap-drop=ALL --security-opt no-new-privileges -p 3000:3000 myapp:1.4.2
```

Linting tools such as **hadolint** catch many Dockerfile issues automatically.

## Image scanning with trivy

**Trivy** scans container images, file systems, Git repositories and IaC for vulnerabilities, misconfigurations, secrets and licences.

```bash
trivy image --severity HIGH,CRITICAL myapp:1.4.2
trivy image --exit-code 1 --severity CRITICAL --ignore-unfixed myapp:1.4.2   # CI gate
trivy image --format cyclonedx --output sbom.json myapp:1.4.2                # SBOM
```

Example output (shortened):

```text
myapp:1.4.2 (alpine 3.20)
Total: 2 (HIGH: 1, CRITICAL: 1)
LIBRARY     VULNERABILITY   SEVERITY  INSTALLED  FIXED
libcrypto3  CVE-XXXX-YYYY   HIGH      3.3.1-r0   3.3.2-r0
```

Fix by rebuilding on an updated base image or bumping the dependency. Rescan images regularly, because new CVEs are published every day for software you already shipped.

## Infrastructure as code (IaC)

Terraform, CloudFormation, Helm charts and Kubernetes manifests define your infrastructure, so their mistakes are deployed at scale. Scan them before you apply them:

```bash
trivy config ./infra
checkov -d ./infra
```

Common findings include public storage buckets, security groups open to `0.0.0.0/0` on SSH or RDP, unencrypted databases, missing logging, and containers allowed to run privileged. For a Ghanaian bank or health-tech start-up, an open bucket of customer KYC documents is a serious incident and a breach of the security safeguards required by the Data Protection Act 2012 (Act 843).

## Kubernetes basics

Key controls for workloads:

```yaml
apiVersion: apps/v1
kind: Deployment
metadata: { name: payments }
spec:
  replicas: 2
  selector: { matchLabels: { app: payments } }
  template:
    metadata: { labels: { app: payments } }
    spec:
      automountServiceAccountToken: false
      securityContext:
        runAsNonRoot: true
        seccompProfile: { type: RuntimeDefault }
      containers:
        - name: api
          image: registry.example.com.gh/payments:1.4.2
          securityContext:
            allowPrivilegeEscalation: false
            readOnlyRootFilesystem: true
            capabilities: { drop: ["ALL"] }
          resources:
            limits: { cpu: "500m", memory: "256Mi" }
```

Beyond the pod spec:

- **RBAC.** Grant least privilege to users and service accounts. Avoid handing out `cluster-admin`.
- **Pod Security Admission.** Enforce the `restricted` (or at least `baseline`) Pod Security Standard on application namespaces.
- **NetworkPolicies.** Deny traffic by default, then allow only the flows you need. For example, only the payments service may reach the database.
- **Secrets.** Enable encryption at rest, restrict access to them, or use an external secrets manager.
- **Supply chain.** Pull only from trusted registries, scan images in CI and at admission, and consider signing images with Sigstore cosign.
- **Patching.** Keep the control plane and nodes on supported versions.

## Key takeaways

- Small, pinned, non-root images, with no secrets in them.
- Scan images and IaC in CI, and rescan regularly.
- In Kubernetes, start with securityContext, RBAC, network policies and Pod Security Standards.
