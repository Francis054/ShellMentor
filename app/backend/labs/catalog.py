"""What learners can start and run. Metadata only — the sandbox runner owns
argv construction and re-validates everything."""

TEMPLATES = {
    "juice-shop": {
        "title": "OWASP Juice Shop",
        "summary": "A modern, deliberately insecure web shop (Node.js/Angular). Great for recon, "
                   "misconfiguration, injection and broken access control.",
        "targets": [{"name": "juiceshop", "port": 3000}],
        "adapters": ["nmap", "http-probe", "nuclei", "sqlmap"],
    },
    "dvwa": {
        "title": "DVWA",
        "summary": "Damn Vulnerable Web Application (PHP/MySQL). Classic vulnerabilities in a simple app.",
        "targets": [{"name": "dvwa", "port": 80}],
        "adapters": ["nmap", "http-probe", "nuclei"],
    },
    "web-pair": {
        "title": "Juice Shop + DVWA",
        "summary": "Both web targets on one isolated network: practise recon and attacks across two very different apps.",
        "targets": [{"name": "juiceshop", "port": 3000}, {"name": "dvwa", "port": 80}],
        "adapters": [],
    },
    "workbench": {
        "title": "Practice workbench",
        "summary": "Your own Linux terminal with the module's tools and mission files, on an isolated network.",
        "targets": [],
        "adapters": [],
    },
    "devsecops": {
        "title": "Leaky repository (DevSecOps)",
        "summary": "Scan a training Git repository for hard-coded secrets, then fix the pipeline.",
        "targets": [],
        "adapters": ["gitleaks"],
    },
}

ADAPTERS = {
    "nmap": {
        "name": "Port scan (nmap)", "tier": "passive", "phase": "recon",
        "summary": "Find open ports and the services behind them.",
        "explain": "nmap sends TCP connection attempts to each port. Open ports are the doors you can knock on next.",
        "args": [
            {"name": "target", "label": "Target host", "type": "target"},
            {"name": "profile", "label": "Profile", "type": "choice", "default": "quick",
             "options": ["quick", "services", "scripts"]},
        ],
    },
    "http-probe": {
        "name": "HTTP probe (curl)", "tier": "passive", "phase": "recon",
        "summary": "Fetch one page and read its response headers.",
        "explain": "Headers reveal the server stack and which browser protections (CSP, HSTS, X-Frame-Options) are missing.",
        "args": [{"name": "url", "label": "URL", "type": "url"}],
    },
    "nuclei": {
        "name": "Template scan (nuclei)", "tier": "active", "phase": "enumerate",
        "summary": "Check the target against thousands of known misconfiguration and CVE templates.",
        "explain": "nuclei sends crafted requests that match known weaknesses. It is noisy: in a real test you need permission for active scanning.",
        "args": [
            {"name": "url", "label": "Base URL", "type": "url"},
            {"name": "profile", "label": "Profile", "type": "choice", "default": "quick", "options": ["quick", "cves"]},
        ],
    },
    "sqlmap": {
        "name": "SQL injection test (sqlmap)", "tier": "intrusive", "phase": "exploit",
        "summary": "Test one parameter for SQL injection and, if vulnerable, read the database banner.",
        "explain": "sqlmap injects SQL payloads into a parameter. It can change or dump data, so it is intrusive: "
                   "real engagements need explicit written approval before you run it.",
        "args": [
            {"name": "url", "label": "URL with the parameter", "type": "url"},
            {"name": "param", "label": "Parameter", "type": "text", "default": "q"},
            {"name": "level", "label": "Level (1-3)", "type": "choice", "default": "1", "options": ["1", "2", "3"]},
            {"name": "risk", "label": "Risk (1-2)", "type": "choice", "default": "1", "options": ["1", "2"]},
        ],
    },
    "gitleaks": {
        "name": "Secret scan (gitleaks)", "tier": "passive", "phase": "enumerate",
        "summary": "Scan a Git repository's history for passwords, keys and tokens.",
        "explain": "gitleaks matches patterns for hundreds of secret types across every commit, not only the latest files.",
        "args": [{"name": "repo", "label": "Repository", "type": "choice", "default": "leaky-app", "options": ["leaky-app"]}],
    },
}
LAB_MINUTES = 60
