---
slug: grc-02-ghana-legal-landscape
title: "Ghana's legal landscape: Acts 1038, 843 and 772"
minutes: 20
objectives:
  - Summarise the purpose of the Cybersecurity Act 2020 (Act 1038) and the role of the Cyber Security Authority
  - Explain critical information infrastructure and the licensing and accreditation regime
  - Summarise the Data Protection Act 2012 (Act 843), its principles and data subject rights
  - Describe the role of the Electronic Transactions Act 2008 (Act 772)
quiz:
  - prompt: Which body was established by the Cybersecurity Act 2020 (Act 1038)?
    choices: ["The Data Protection Commission", "The Cyber Security Authority", "The National Communications Authority", "The Bank of Ghana"]
    answer: 1
    explanation: Act 1038 established the Cyber Security Authority (CSA) to regulate cybersecurity activities in Ghana. The Data Protection Commission was established under Act 843.
  - prompt: Under the Data Protection Act 2012 (Act 843), what must organisations that process personal data generally do with the Data Protection Commission?
    choices: ["Nothing", "Register as data controllers", "Send all customer data to the Commission", "Obtain a cybersecurity licence"]
    answer: 1
    explanation: Act 843 requires data controllers to register with the Data Protection Commission. Licensing of cybersecurity service providers comes under Act 1038, which is a separate regime.
  - prompt: A Kumasi start-up offers penetration testing services to banks. Which law is most directly relevant to its need for a licence?
    choices: ["Act 772 only", "Act 1038", "Act 843 only", "None, licensing is not required in Ghana"]
    answer: 1
    explanation: Act 1038 introduced licensing of cybersecurity service providers and accreditation of cybersecurity establishments and professionals, administered by the CSA. Check the CSA's current requirements.
  - prompt: In two or three sentences, explain how a MoMo fintech in Accra could be affected by both Act 1038 and Act 843 after a data breach.
    rubric: A full answer mentions (1) Act 843 because personal data of customers (names, phone numbers, transactions) was affected, so data protection principles and the Data Protection Commission are relevant, (2) Act 1038 incident reporting if the fintech operates or forms part of designated critical information infrastructure (for example in the financial sector), and (3) checking the current text and regulator guidance, possibly alongside Bank of Ghana requirements.
    points: 2
    explanation: Customer phone numbers and transaction data are personal data, so Act 843 obligations and the Data Protection Commission are relevant. If the fintech's systems are designated critical information infrastructure, Act 1038 reporting duties to the CSA may also apply, alongside any Bank of Ghana requirements. The team should check the current texts.
---
## Why the law matters to security professionals

Laws define what organisations **must** do and what you as a professional **may** do. You do not need to be a lawyer, but you must know the main Acts well enough to spot when they apply and to ask legal counsel the right questions.

**Important:** laws are amended, and regulators issue directives, regulations and guidelines over time. This lesson gives an accurate *overview*. Where specifics matter (deadlines, fees, penalties, exact definitions), **check the current text of the Act** and the regulator's official publications.

## Cybersecurity Act 2020 (Act 1038)

Act 1038 is Ghana's main cybersecurity law. Its key features:

- **The Cyber Security Authority (CSA).** It establishes the CSA to regulate cybersecurity activities, promote cybersecurity development, and work with other bodies on incidents and awareness. The CSA hosts the national Computer Emergency Response Team (CERT-GH), and the Act provides for sectoral CERTs.
- **Critical information infrastructure (CII).** It provides for designating computer systems and networks as CII when their disruption would seriously affect national security, the economy, public health or safety, or essential services. Owners of designated CII have obligations, including **reporting cybersecurity incidents** to the Authority and complying with directives and audits.
- **Licensing and accreditation.** It requires **cybersecurity service providers** (for example firms that offer penetration testing, managed security or digital forensics) to be licensed. It also provides for **accreditation of cybersecurity establishments and professionals**. If you plan to offer such services, check the CSA's current licensing and accreditation framework.
- **Child online protection** and provisions on certain cyber offences, such as online sexual abuse material and cyberstalking.

In practice: know whether your organisation runs CII, know the incident reporting route, and hold any required licence or accreditation before taking on commercial work.

## Data Protection Act 2012 (Act 843)

Act 843 governs how personal data is processed in Ghana.

- **The Data Protection Commission (DPC)** is established to oversee and enforce the Act.
- **Registration.** Data controllers (organisations that decide why and how personal data is processed) must **register with the DPC** and renew periodically. Clinics, schools, SMEs with customer databases and MoMo merchant platforms all process personal data.
- **Data protection principles.** The Act sets out principles including:
  1. accountability;
  2. lawfulness of processing;
  3. specification of purpose;
  4. compatibility of further processing with the purpose of collection;
  5. quality of information;
  6. openness;
  7. data security safeguards;
  8. data subject participation.
- **Security safeguards** in particular require appropriate technical and organisational measures to prevent loss, damage and unauthorised access. This is where security teams come in.
- **Data subject rights** include the right to be informed, to access personal data held about you, to request correction or deletion of inaccurate data, and to object to certain processing, such as direct marketing.
- **Special personal data**, such as health information, receives stronger protection. Clinics and hospitals must be especially careful.
- The Act also addresses **transfers outside Ghana** and breach handling. Check the current text and DPC guidance.

## Electronic Transactions Act 2008 (Act 772)

Act 772 provides the legal foundation for electronic commerce and communications in Ghana:

- **Legal recognition** of electronic records, electronic signatures and electronic contracts, so that a contract formed online can be valid.
- Rules on **electronic signatures** and certification service providers.
- **Consumer protection** for online transactions.
- Provisions on the liability of service providers, the protection of certain critical databases, and offences involving computers and electronic records, such as unauthorised access and interception.

Some areas now overlap with later laws such as Act 1038, so check the current consolidated position.

## Putting it together

- **A clinic breach:** Act 843 (health data, safeguards, DPC), plus Act 1038 if the clinic is designated CII.
- **A pentest firm:** Act 1038 (licensing). Unauthorised testing may be an offence under Acts 1038 and 772.
- **An e-commerce SME:** Act 772 (e-contracts, consumer protection) and Act 843 (customer data).

Sector regulators, such as the Bank of Ghana and the National Communications Authority, add their own directives. Keep a **legal and regulatory register** listing each obligation, its source, its owner and how compliance is evidenced.
