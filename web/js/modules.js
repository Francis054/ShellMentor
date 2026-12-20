/* Dey Hack GH — module behaviour: the attack console (pentest), the live
 * alert feed (SOC), evidence copy (forensics) and the pipeline (DevSecOps).
 * Sample data only. Text is added with textContent, never innerHTML.
 * Motion stops when the user asks for reduced motion.
 */
document.addEventListener("DOMContentLoaded", function () {
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  var route = "";
  document.addEventListener("dhgh:route", function (e) {
    route = e.detail.route;
    if (route === "pentest") startSession(false);
    if (route === "soc") startFeed();
    else stopFeed();
    if (route === "intel") startWire();
    else stopWire();
  });

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function wait(ms) {
    return new Promise(function (r) { setTimeout(r, reduce.matches ? 0 : ms); });
  }
  function now() {
    var d = new Date();
    return [d.getHours(), d.getMinutes(), d.getSeconds()]
      .map(function (n) { return String(n).padStart(2, "0"); }).join(":");
  }

  /* ================= PENTEST: attack console ================= */
  var term = document.getElementById("term");
  var started = false;
  var runId = 0;

  // each entry: a command typed at the prompt, then its output lines;
  // an output line is a list of [class, text] segments
  var SESSION = [
    { cmd: "nmap -sV -T3 juice-shop.lab", out: [
      [["t-dim", "Starting Nmap 7.95 ( https://nmap.org )"]],
      [["t-dim", "Nmap scan report for juice-shop.lab (10.66.0.12)"]],
      [["", "PORT     STATE SERVICE VERSION"]],
      [["t-ok", "22/tcp   open  ssh     OpenSSH 9.6p1"]],
      [["t-ok", "3000/tcp open  http    Node.js Express framework"]],
      [["t-ai", "▸ AI: one web service on 3000. SSH is out of this test's scope; focus on HTTP."]]
    ]},
    { cmd: "nuclei -u http://juice-shop.lab:3000 -t cves,exposures -silent", out: [
      [["t-crit", "[critical] "], ["", "sqli-error-based  /rest/products/search?q='"]],
      [["t-crit", "[high]     "], ["", "exposed-directory /ftp/"]],
      [["t-dim", "[medium]   "], ["", "jquery-outdated   2.2.4"]],
      [["t-dim", "[info]     "], ["", "x-powered-by      Express"]],
      [["t-ai", "▸ AI: the quote in q= broke the SQL. That is the most valuable lead."]]
    ]},
    { cmd: "curl -s \"http://juice-shop.lab:3000/rest/products/search?q='\" | head -c 160", out: [
      [["t-crit", "{\"error\":{\"message\":\"SQLITE_ERROR: near \\\"'\\\": syntax error\""]],
      [["t-ai", "▸ AI: a raw SQLite error confirms the input reaches the query unescaped."]],
      [["t-ai", "  Next: sqlmap at --risk 1 (read-only). It is intrusive, so it waits for your approval."]]
    ]}
  ];

  function line(segments) {
    var row = el("span");
    segments.forEach(function (s) { row.appendChild(el("span", s[0], s[1])); });
    row.appendChild(document.createTextNode("\n"));
    term.appendChild(row);
    term.scrollTop = term.scrollHeight;
  }
  function prompt() {
    var p = el("span");
    p.appendChild(el("span", "t-prompt", "operator@dey-hack"));
    p.appendChild(el("span", "", ":"));
    p.appendChild(el("span", "t-path", "~/juice-shop"));
    p.appendChild(el("span", "t-prompt", "$ "));
    term.appendChild(p);
  }
  var cursor = el("span", "cursor");
  cursor.setAttribute("aria-hidden", "true");

  async function typeCmd(text, id) {
    prompt();
    var c = el("span", "");
    term.appendChild(c);
    term.appendChild(cursor);
    for (var i = 0; i < text.length; i++) {
      if (id !== runId) return false;
      c.textContent += text[i];
      await wait(28 + Math.random() * 40);
    }
    cursor.remove();
    term.appendChild(document.createTextNode("\n"));
    return true;
  }

  async function startSession(force) {
    if (!term || (started && !force)) return;
    started = true;
    var id = ++runId;
    term.textContent = "";
    line([["t-dim", "Dey Hack GH attack console · engagement: Lab Juice Shop · scope gate ON"]]);
    line([["t-dim", "All commands run in an isolated container on 10.66.0.0/24."]]);
    term.appendChild(document.createTextNode("\n"));
    for (var s = 0; s < SESSION.length; s++) {
      await wait(500);
      if (!(await typeCmd(SESSION[s].cmd, id))) return;
      for (var o = 0; o < SESSION[s].out.length; o++) {
        await wait(220);
        if (id !== runId) return;
        line(SESSION[s].out[o]);
      }
      term.appendChild(document.createTextNode("\n"));
    }
    prompt();
    term.appendChild(cursor);
  }

  var replay = document.getElementById("replay-attack");
  if (replay) replay.addEventListener("click", function () { startSession(true); });

  // the operator can type too; nothing is executed in this prototype
  var form = document.getElementById("term-form");
  if (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var input = document.getElementById("term-cmd");
      var cmd = input.value.trim();
      input.value = "";
      if (!cmd) return;
      runId++; // stop any typing in progress
      cursor.remove();
      if (cmd === "clear") { term.textContent = ""; prompt(); term.appendChild(cursor); return; }
      term.appendChild(document.createTextNode(cmd + "\n"));
      var target = (cmd.match(/(\d{1,3}(?:\.\d{1,3}){3}|[a-z0-9-]+\.[a-z.]{2,})/i) || [])[0];
      if (cmd === "help") {
        line([["t-dim", "Try: whoami · nmap juice-shop.lab · nmap 8.8.8.8 · clear"]]);
      } else if (cmd === "whoami") {
        line([["", "operator (role: pentester, engagement: lab-juice-shop)"]]);
      } else if (target && !/^(juice-shop\.lab|10\.66\.0\.\d{1,3})$/.test(target)) {
        line([["t-crit", "[scope-gate] BLOCKED: " + target + " is not in this engagement's scope."]]);
        line([["t-ai", "▸ AI: only juice-shop.lab and 10.66.0.0/24 are allowed. The attempt is in the audit log."]]);
      } else {
        line([["t-ai", "▸ AI: prototype mode, so nothing was executed. In the real app this command goes through"]]);
        line([["t-ai", "  the scope gate, then runs in the sandbox, and I explain the output here."]]);
      }
      term.appendChild(document.createTextNode("\n"));
      prompt();
      term.appendChild(cursor);
    });
  }

  /* ================= SOC: live alert feed ================= */
  var ALERTS = [
    { title: "Brute force then successful login", sev: "critical", src: "10.66.0.31", mitre: "T1110", name: "Brute Force", score: 91,
      verdict: "Likely true positive", why: "212 failed SSH logins from 10.66.0.31 in 3 minutes, then one success as admin. The pattern matches password spraying." },
    { title: "PowerShell with encoded command", sev: "high", src: "WS-ACCRA-07", mitre: "T1059.001", name: "PowerShell", score: 84,
      verdict: "Likely true positive", why: "powershell.exe -enc started by msedge.exe. Browsers rarely start PowerShell; the decoded script downloads a file." },
    { title: "DNS query to newly registered domain", sev: "medium", src: "WS-KUMASI-02", mitre: "T1071.004", name: "DNS", score: 46,
      verdict: "Needs a human look", why: "The domain is 3 days old, but the request came from a browser with a normal user agent. Could be a new vendor site." },
    { title: "USB storage device mounted", sev: "low", src: "WS-TAMALE-11", mitre: "T1052", name: "Exfiltration over physical medium", score: 12,
      verdict: "Likely benign", why: "Approved device ID on the asset list; no large file copies followed." }
  ];
  var POOL = [
    { title: "Impossible travel: Accra then London in 9 min", sev: "high", src: "m.owusu@", mitre: "T1078", name: "Valid Accounts", score: 77,
      verdict: "Likely true positive", why: "Two sign-ins 4,700 km apart within 9 minutes; the second used a new device and a hosting-provider IP." },
    { title: "Mass file rename with new extension", sev: "critical", src: "FS-ACCRA-01", mitre: "T1486", name: "Data Encrypted for Impact", score: 96,
      verdict: "Ransomware behaviour", why: "3,400 files renamed to .lockd in 40 seconds by one process. Isolate the file server now." },
    { title: "Mobile money API: burst of failed PINs", sev: "medium", src: "api-momo-gw", mitre: "T1110.001", name: "Password Guessing", score: 58,
      verdict: "Needs a human look", why: "600 wrong PINs across 40 wallets from one IP range. Could be credential stuffing against customers." },
    { title: "New admin account created out of hours", sev: "high", src: "DC-01", mitre: "T1136", name: "Create Account", score: 71,
      verdict: "Likely true positive", why: "Account 'svc_backup2' added to Domain Admins at 03:12 by a user who normally works 08:00–17:00." }
  ];
  var BADGE = { critical: "Critical", high: "High", medium: "Medium", low: "Low" };
  var rows = document.getElementById("alert-rows");
  var feedTimer = null, sparkTimer = null, poolIdx = 0;

  function selectAlert(i) {
    var a = ALERTS[i];
    if (!a) return;
    document.querySelectorAll("#alert-rows tr").forEach(function (r) {
      r.classList.toggle("selected", r.getAttribute("data-alert") === String(i));
    });
    document.getElementById("tri-title").textContent = a.title;
    document.getElementById("tri-score").textContent = a.score + "%";
    document.getElementById("tri-verdict").textContent = a.verdict;
    document.getElementById("tri-why").textContent = a.why;
    document.getElementById("tri-mitre").textContent = a.mitre + " · " + a.name;
    document.getElementById("play-note").hidden = true;
  }
  function wireRow(tr) {
    tr.tabIndex = 0;
    tr.addEventListener("click", function () { selectAlert(+tr.getAttribute("data-alert")); });
    tr.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); selectAlert(+tr.getAttribute("data-alert")); }
    });
  }
  if (rows) rows.querySelectorAll("tr").forEach(wireRow);

  function addAlert() {
    var a = POOL[poolIdx++ % POOL.length];
    ALERTS.push(a);
    var tr = el("tr", "is-new");
    tr.setAttribute("data-alert", String(ALERTS.length - 1));
    tr.appendChild(el("td", "mono", now()));
    var sev = el("td"); sev.appendChild(el("span", "badge sev-" + a.sev, BADGE[a.sev])); tr.appendChild(sev);
    var t = el("td"); t.appendChild(el("strong", "", a.title)); tr.appendChild(t);
    tr.appendChild(el("td", "mono", a.src));
    tr.appendChild(el("td", "mono", a.mitre));
    rows.insertBefore(tr, rows.firstChild);
    wireRow(tr);
    while (rows.children.length > 8) rows.lastChild.remove();
    var open = document.getElementById("kpi-open");
    open.textContent = String(+open.textContent + 1);
  }

  var spark = document.getElementById("spark");
  var bars = [];
  if (spark) {
    for (var b = 0; b < 24; b++) {
      var s = el("span");
      s.style.height = (30 + Math.random() * 50) + "%";
      spark.appendChild(s);
      bars.push(s);
    }
  }
  function tick() {
    var first = bars.shift();
    var h = 25 + Math.random() * 60 + (Math.random() < 0.08 ? 15 : 0);
    first.style.height = Math.min(h, 100) + "%";
    first.classList.toggle("hot", h > 80);
    spark.appendChild(first);
    bars.push(first);
    document.getElementById("kpi-eps").textContent =
      Math.round(1100 + h * 4).toLocaleString("en-GB");
  }
  function startFeed() {
    if (feedTimer || reduce.matches || !rows) return;
    feedTimer = setInterval(addAlert, 7000);
    sparkTimer = setInterval(tick, 1000);
  }
  function stopFeed() {
    clearInterval(feedTimer); clearInterval(sparkTimer);
    feedTimer = sparkTimer = null;
  }
  reduce.addEventListener("change", function () {
    if (reduce.matches) { stopFeed(); stopWire(); }
    else if (route === "soc") startFeed();
    else if (route === "intel") startWire();
  });

  document.querySelectorAll("[data-play]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var note = document.getElementById("play-note");
      note.querySelector("p").textContent =
        btn.getAttribute("data-play") + " (demo). Logged to the case with your name and time " + now() + ".";
      note.hidden = false;
    });
  });

  /* ================= THREAT INTEL: search and the wire ================= */
  var q = document.getElementById("ioc-q");
  if (q) {
    q.addEventListener("input", function () {
      var term = q.value.trim().toLowerCase();
      document.querySelectorAll("#ioc-table tbody tr").forEach(function (tr) {
        tr.hidden = term !== "" && tr.textContent.toLowerCase().indexOf(term) === -1;
      });
    });
  }

  var WIRE = [
    { src: "Data Protection Commission", text: "reminder: breach notification duties for data controllers", tlp: "clear" },
    { src: "MISP partner", text: "Ananse BEC adds 2 look-alike domains for a shipping firm", tlp: "amber" },
    { src: "OTX pulse", text: "MoMo PIN-stuffing infrastructure moves to a new hosting range", tlp: "green" },
    { src: "Sector ISAC", text: "RDP affiliate seen testing a new encryptor build", tlp: "red" }
  ];
  var wire = document.getElementById("wire");
  var wireTimer = null, wireIdx = 0;
  function addWire() {
    var w = WIRE[wireIdx++ % WIRE.length];
    var li = el("li", "is-new");
    li.appendChild(el("time", "", now().slice(0, 5)));
    var body = el("div", "wire-body");
    var line1 = el("span");
    line1.appendChild(el("strong", "", w.src));
    line1.appendChild(document.createTextNode(": " + w.text));
    var line2 = el("span");
    line2.appendChild(el("span", "tlp tlp-" + w.tlp, "TLP:" + w.tlp.toUpperCase()));
    body.appendChild(line1);
    body.appendChild(line2);
    li.appendChild(body);
    wire.insertBefore(li, wire.firstChild);
    while (wire.children.length > 6) wire.lastChild.remove();
  }
  function startWire() {
    if (wireTimer || reduce.matches || !wire) return;
    wireTimer = setInterval(addWire, 9000);
  }
  function stopWire() { clearInterval(wireTimer); wireTimer = null; }

  /* ================= FORENSICS: copy IOCs ================= */
  document.querySelectorAll("[data-copy]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var text = btn.getAttribute("data-copy");
      var done = function () {
        btn.textContent = "Copied";
        setTimeout(function () { btn.textContent = "Copy"; }, 1500);
      };
      if (navigator.clipboard) navigator.clipboard.writeText(text).then(done, done);
      else done();
    });
  });

  /* ================= DEVSECOPS: re-run the pipeline ================= */
  var rerun = document.getElementById("rerun-pipeline");
  if (rerun) {
    rerun.addEventListener("click", async function () {
      var stages = document.querySelectorAll("#pipeline li");
      var blocked = document.querySelector('[data-screen="devsecops"] .alert-danger');
      rerun.disabled = true;
      stages.forEach(function (li) {
        li.className = "wait";
        li.querySelector("em").textContent = "Waiting";
      });
      // the re-run is the "after the fix" story: key removed and rotated
      var results = ["Passed", "Passed · 0 high", "Passed · 0 leaks", "Warn · 1 high CVE", "Passed", "Passed · 0 high", "Deployed"];
      for (var i = 0; i < stages.length; i++) {
        stages[i].className = "run";
        stages[i].querySelector("em").textContent = "Running";
        await wait(900);
        stages[i].className = "pass";
        stages[i].querySelector("em").textContent = results[i];
      }
      if (blocked) {
        blocked.className = "alert alert-success";
        blocked.querySelector("p").textContent =
          "Merge allowed. The key was rotated and now loads from the environment; the high CVE is a tracked warning until 2027-01-31.";
      }
      rerun.disabled = false;
    });
  }
});
