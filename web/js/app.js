/* Dey Hack GH — UI behaviour for the static prototype.
 * Hash routing between the five screens, step approvals, the findings
 * filter and retest. All data is sample data; nothing talks to a backend yet.
 */
document.addEventListener("DOMContentLoaded", function () {
  var ROUTES = {
    dashboard: "Dashboard",
    plan: "Objective & plan",
    learn: "Learn",
    findings: "Findings",
    scope: "Scope",
    pentest: "Penetration testing",
    soc: "SOC monitoring",
    intel: "Threat intelligence",
    grc: "GRC & compliance",
    forensics: "Digital forensics",
    devsecops: "DevSecOps"
  };
  var screens = document.querySelectorAll("[data-screen]");
  var navItems = document.querySelectorAll("[data-route]");
  var firstLoad = true;

  /* ---------- routing ---------- */
  function show(route) {
    if (!ROUTES[route]) route = "dashboard";
    screens.forEach(function (s) {
      s.hidden = s.getAttribute("data-screen") !== route;
    });
    navItems.forEach(function (a) {
      var on = a.getAttribute("data-route") === route;
      a.classList.toggle("active", on);
      if (on) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
    document.title = ROUTES[route] + " · Dey Hack GH";
    document.dispatchEvent(new CustomEvent("dhgh:route", { detail: { route: route } }));

    // close the off-canvas sidebar after choosing a destination
    if (document.body.classList.contains("sidebar-open")) {
      var toggle = document.getElementById("sidebar-toggle");
      if (toggle) toggle.click();
    }
    // move focus to the new heading so screen readers announce the change
    if (!firstLoad) {
      var h1 = document.querySelector('[data-screen="' + route + '"] h1');
      if (h1) h1.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
    firstLoad = false;
  }

  function current() {
    return location.hash.replace("#", "") || "dashboard";
  }
  window.addEventListener("hashchange", function () { show(current()); });
  show(current());

  /* ---------- activity log ---------- */
  var activity = document.getElementById("activity");
  function log(who, text) {
    if (!activity) return;
    var now = new Date();
    var hh = String(now.getHours()).padStart(2, "0");
    var mm = String(now.getMinutes()).padStart(2, "0");
    var li = document.createElement("li");
    var time = document.createElement("time");
    time.textContent = hh + ":" + mm;
    var span = document.createElement("span");
    var strong = document.createElement("strong");
    strong.textContent = who;
    span.appendChild(strong);
    span.appendChild(document.createTextNode(" " + text));
    li.appendChild(time);
    li.appendChild(span);
    activity.insertBefore(li, activity.firstChild);
  }

  /* ---------- approvals ---------- */
  var pendingLabel = document.querySelector("[data-pending-count]");
  function updatePending() {
    var n = document.querySelectorAll("[data-approve]").length;
    if (!pendingLabel) return;
    pendingLabel.textContent = n === 0 ? "no steps" : n === 1 ? "one step" : n + " steps";
  }

  document.querySelectorAll("[data-approve]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var step = btn.closest(".plan-step");
      var intrusive = btn.hasAttribute("data-intrusive");
      if (intrusive && !window.confirm(
        "Approve an INTRUSIVE step?\n\nIt runs only against in-scope lab targets. " +
        "Your approval is recorded in the audit log.")) {
        return;
      }
      var status = step.querySelector("[data-status]");
      status.textContent = "Approved · queued";
      status.className = "chip badge-indigo";
      var title = step.querySelector(".step-main strong").textContent;
      btn.remove();
      log("You", "approved step " + step.getAttribute("data-step") + ": " + title);
      updatePending();
    });
  });
  updatePending();

  /* ---------- objective form (demo) ---------- */
  var form = document.getElementById("objective-form");
  if (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var goal = form.objective.value.trim();
      var note = document.getElementById("plan-note");
      note.querySelector("p").textContent = goal
        ? "Demo: in the real app the local model would turn \u201c" + goal +
          "\u201d into a new plan. The plan below is sample data."
        : "Type an objective first.";
      note.hidden = false;
    });
  }

  /* ---------- findings filter ---------- */
  var filterBtns = document.querySelectorAll("[data-filter]");
  filterBtns.forEach(function (btn) {
    btn.addEventListener("click", function () {
      var f = btn.getAttribute("data-filter");
      filterBtns.forEach(function (b) {
        b.setAttribute("aria-pressed", b === btn ? "true" : "false");
      });
      document.querySelectorAll("tr[data-sev]").forEach(function (row) {
        row.hidden = f !== "all" && row.getAttribute("data-sev") !== f;
      });
    });
  });

  /* ---------- retest (Sankofa) ---------- */
  document.querySelectorAll("[data-retest]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var row = btn.closest("tr");
      var status = row.querySelector("[data-status]");
      btn.disabled = true;
      btn.textContent = "Retesting…";
      status.textContent = "Retesting";
      status.className = "chip badge-amber";
      setTimeout(function () {
        status.textContent = "Verified";
        status.className = "chip badge-mint";
        btn.textContent = "Done";
        log("Web agent", "retested \u201c" + row.querySelector("strong").textContent +
          "\u201d: no longer reproducible, marked verified");
      }, 1500);
    });
  });
});
