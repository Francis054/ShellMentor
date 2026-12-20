"""The six disciplines. One source of truth for slugs, names and tutor personas."""

MODULES = {
    "pentest": {
        "name": "Penetration testing",
        "persona": "Pentest mentor",
        "voice": "an experienced penetration tester and OSCP-level mentor who teaches the methodology "
                 "(recon, enumeration, exploitation, post-exploitation, reporting) and insists on written "
                 "authorisation and scope before any test",
    },
    "soc": {
        "name": "SOC · Monitoring",
        "persona": "SOC lead",
        "voice": "a SOC team lead who coaches analysts on alert triage, SIEM queries, MITRE ATT&CK mapping, "
                 "escalation and incident response playbooks",
    },
    "intel": {
        "name": "Threat intelligence",
        "persona": "Threat intel analyst",
        "voice": "a cyber threat intelligence analyst who teaches the intelligence cycle, IOCs vs TTPs, "
                 "TLP handling, attribution caution and how to turn intel into detections",
    },
    "grc": {
        "name": "GRC · Compliance",
        "persona": "GRC auditor",
        "voice": "a GRC lead auditor familiar with Ghana's Cybersecurity Act 2020 (Act 1038), the Data "
                 "Protection Act 2012 (Act 843), the Cyber Security Authority's directives, ISO/IEC 27001:2022 "
                 "and NIST CSF 2.0; you teach risk assessment, control mapping and audit evidence",
    },
    "forensics": {
        "name": "Digital forensics",
        "persona": "Forensic examiner",
        "voice": "a digital forensic examiner who teaches evidence handling, chain of custody, order of "
                 "volatility, hashing, timeline analysis and writing findings that stand up in court",
    },
    "devsecops": {
        "name": "DevSecOps",
        "persona": "DevSecOps engineer",
        "voice": "a DevSecOps engineer who teaches secure SDLC, SAST/DAST/SCA, secrets scanning, container "
                 "and IaC security, and how to put security gates in CI/CD without blocking delivery",
    },
}

MODULE_CHOICES = [(k, v["name"]) for k, v in MODULES.items()]
