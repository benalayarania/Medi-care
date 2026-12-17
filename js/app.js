(function () {
  "use strict";
  var L = window.MediLogic;
  var KEY = "medicare_demo_v1";
  var VIEW_LABELS = {
    dashboard: "Tableau de bord",
    patients: "Patients",
    appointments: "Rendez-vous",
    records: "Dossiers médicaux",
    billing: "Facturation",
  };
  // The "patient" demo role is shown the data of this fictitious patient only.
  var PATIENT_SELF = "p_demo1";

  var el = {
    nav: document.getElementById("nav"),
    view: document.getElementById("view"),
    role: document.getElementById("role"),
    reset: document.getElementById("reset"),
    toast: document.getElementById("toast"),
    main: document.getElementById("main"),
  };

  function todayISO() {
    var d = new Date();
    var m = String(d.getMonth() + 1).padStart(2, "0");
    var day = String(d.getDate()).padStart(2, "0");
    return d.getFullYear() + "-" + m + "-" + day;
  }

  var state = load();
  var role = "doctor";
  var current = "dashboard";
  var e = L.escapeHtml;
  var ICON = {
    dashboard: '<path d="M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z"/>',
    patients: '<path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 20c0-4 3.6-6 8-6s8 2 8 6z"/>',
    appointments: '<path d="M7 3v3M17 3v3M4 8h16M5 5h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z"/>',
    records: '<path d="M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h7"/>',
    billing: '<path d="M3 6h18v12H3zM3 10h18M7 15h3"/>'
  };
  function icon(v) { return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + ICON[v] + "</svg>"; }
  var TINTS = ["tint-pink", "tint-lilac", "tint-yellow", "tint-blue"];
  function initials(n) { return String(n).replace(/\(.*\)/, "").trim().split(/\s+/).slice(0, 2).map(function (w) { return w.charAt(0).toUpperCase(); }).join(""); }
  function avatar(name, i) { return '<span class="avatar ' + TINTS[(i || 0) % 4] + '" aria-hidden="true">' + e(initials(name)) + "</span>"; }

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) {
        var s = JSON.parse(raw);
        if (s && Array.isArray(s.patients) && Array.isArray(s.appointments) && Array.isArray(s.records) && Array.isArray(s.invoices)) return s;
      }
    } catch (err) { /* fall through to seed */ }
    return L.seed(todayISO());
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (err) { toast("Stockage local indisponible : les données ne seront pas conservées."); }
  }
  function toast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.add("show");
    clearTimeout(toast.t);
    toast.t = setTimeout(function () { el.toast.classList.remove("show"); }, 2800);
  }

  function perms() { return L.permissionsFor(role); }
  function patientName(id) {
    var p = state.patients.find(function (x) { return x.id === id; });
    return p ? p.name : "(supprimé)";
  }
  // Rows visible to the current role (patients only see their own).
  function scoped(list) {
    if (role !== "patient") return list;
    return list.filter(function (x) { return x.patientId === PATIENT_SELF; });
  }
  function money(n) { return Number(n).toFixed(2) + " TND"; }
  function patientOptions(selected) {
    return '<option value="">— Choisir —</option>' + state.patients.map(function (p) {
      return '<option value="' + e(p.id) + '"' + (p.id === selected ? " selected" : "") + ">" + e(p.name) + "</option>";
    }).join("");
  }
  function field(id, label, control) {
    return '<div class="field"><label for="' + id + '">' + label + "</label>" + control + '<div class="err" id="err-' + id + '" aria-live="polite"></div></div>';
  }
  function showErrors(form, errors) {
    var first = null;
    form.querySelectorAll(".err").forEach(function (n) { n.textContent = ""; });
    Object.keys(errors).forEach(function (k) {
      var n = form.querySelector("#err-" + k);
      var input = form.querySelector("#" + k);
      if (n) n.textContent = errors[k];
      if (input) { input.setAttribute("aria-invalid", "true"); if (!first) first = input; }
    });
    if (first) first.focus();
    return Object.keys(errors).length === 0;
  }
  function formData(form) {
    var o = {};
    new FormData(form).forEach(function (v, k) { o[k] = typeof v === "string" ? v.trim() : v; });
    return o;
  }

  /* ---------- navigation ---------- */
  function renderNav() {
    var views = perms().views;
    if (views.indexOf(current) === -1) current = "dashboard";
    el.nav.innerHTML = views.map(function (v) {
      return '<button type="button" data-view="' + v + '"' + (v === current ? ' aria-current="page"' : "") + ' title="' + VIEW_LABELS[v] + '"><span class="nav-ico">' + icon(v) + '</span><span class="nav-txt">' + VIEW_LABELS[v] + "</span></button>";
    }).join("");
  }
  el.nav.addEventListener("click", function (ev) {
    var b = ev.target.closest("button[data-view]");
    if (!b) return;
    current = b.dataset.view;
    render();
    el.main.focus();
  });
  el.view.addEventListener("click", function (ev) {
    var b = ev.target.closest("[data-goto]");
    if (!b || perms().views.indexOf(b.dataset.goto) === -1) return;
    current = b.dataset.goto; render(); el.main.focus();
  });
  el.role.addEventListener("change", function () { role = el.role.value; render(); });
  el.reset.addEventListener("click", function () {
    if (!confirm("Remplacer toutes les données par les données de démonstration ?")) return;
    state = L.seed(todayISO());
    save(); render(); toast("Données de démonstration restaurées.");
  });

  function render() {
    renderNav();
    var fn = { dashboard: viewDashboard, patients: viewPatients, appointments: viewAppointments, records: viewRecords, billing: viewBilling }[current];
    el.view.innerHTML = fn();
    bind();
  }

  /* ---------- views ---------- */
  function viewDashboard() {
    var today = todayISO();
    var appts = scoped(state.appointments);
    var todays = L.appointmentsOn(appts, today);
    var totals = L.invoiceTotals(scoped(state.invoices));
    var upcoming = L.sortAppointments(appts.filter(function (a) { return a.status === "prévu" && a.date >= today; }));
    var counts = { "prévu": 0, "terminé": 0, "annulé": 0 };
    appts.forEach(function (a) { counts[a.status] = (counts[a.status] || 0) + 1; });
    var total = appts.length;
    var p1 = total ? Math.round(counts["prévu"] / total * 100) : 0;
    var p2 = total ? Math.round(counts["terminé"] / total * 100) : 0;
    var donut = total ? "conic-gradient(#2f4bd8 0 " + p1 + "%, #f4b942 " + p1 + "% " + (p1 + p2) + "%, #d9dff7 " + (p1 + p2) + "% 100%)" : "#e8eaf3";
    var next = upcoming[0];
    return "<h1>" + VIEW_LABELS.dashboard + "</h1>" +
      '<div class="stat-row">' +
      stat("tint-lilac", role === "patient" ? 1 : state.patients.length, role === "patient" ? "Mon dossier" : "Total patients", "patients") +
      stat("tint-yellow", todays.length, "Rendez-vous aujourd'hui", "appointments") +
      stat("tint-pink", upcoming.length, "À venir", "appointments") +
      stat("tint-blue", money(totals.unpaid), "Impayé", "billing") + "</div>" +
      '<div class="dash-grid">' +
      '<section class="panel"><h2>Résumé des rendez-vous</h2><div class="donut-wrap"><div class="donut" style="background:' + donut + '" role="img" aria-label="' + counts["prévu"] + " prévus, " + counts["terminé"] + " terminés, " + counts["annulé"] + ' annulés"><span>' + total + '</span></div>' +
      '<ul class="legend"><li><i style="background:#2f4bd8"></i>Prévus <b>' + counts["prévu"] + '</b></li><li><i style="background:#f4b942"></i>Terminés <b>' + counts["terminé"] + '</b></li><li><i style="background:#d9dff7"></i>Annulés <b>' + counts["annulé"] + "</b></li></ul></div></section>" +
      '<section class="panel"><h2>Aujourd'hui</h2>' + todayList(todays) + "</section>" +
      '<section class="panel next"><h2>Prochain rendez-vous</h2>' + (next ? '<div class="next-body">' + avatar(patientName(next.patientId), 1) + "<div><strong>" + e(patientName(next.patientId)) + "</strong><p>" + e(next.date) + " · " + e(next.time) + "</p><p>" + e(next.reason) + "</p></div></div>" : '<p class="empty">Rien de prévu.</p>') + "</section>" +
      "</div>";
  }
  function stat(tint, num, lbl, view) {
    return '<button type="button" class="stat ' + tint + '" data-goto="' + view + '"><span class="stat-ico">' + icon(view) + '</span><span class="stat-num">' + e(num) + '</span><span class="stat-lbl">' + lbl + "</span></button>";
  }
  function todayList(list) {
    if (!list.length) return '<p class="empty">Aucun rendez-vous aujourd'hui.</p>';
    return '<ul class="today">' + list.map(function (a, i) {
      return "<li>" + avatar(patientName(a.patientId), i) + "<div><strong>" + e(patientName(a.patientId)) + "</strong><span>" + e(a.reason) + '</span></div><span class="time">' + e(a.time) + "</span></li>";
    }).join("") + "</ul>";
  }
  function card(num, lbl) { return '<div class="card"><div class="num">' + e(num) + '</div><div class="lbl">' + lbl + "</div></div>"; }

  function viewPatients() {
    var canWrite = perms().write.patients;
    var rows = state.patients.map(function (p, i) {
      return "<tr><td class=\"who\">" + avatar(p.name, i) + e(p.name) + "</td><td>" + e(p.birthDate) + "</td><td>" + e(p.phone) + "</td><td>" + e(p.note) + "</td><td>" +
        (canWrite ? '<button class="btn btn-sm btn-danger" data-del-patient="' + e(p.id) + '" type="button">Supprimer</button>' : "") + "</td></tr>";
    }).join("");
    return "<h1>" + VIEW_LABELS.patients + "</h1>" +
      (canWrite ? '<section class="panel"><h2>Nouveau patient</h2><form id="f-patient" class="grid" novalidate>' +
        field("name", "Nom complet", '<input id="name" name="name" autocomplete="off">') +
        field("birthDate", "Date de naissance", '<input id="birthDate" name="birthDate" type="date">') +
        field("phone", "Téléphone", '<input id="phone" name="phone" inputmode="tel">') +
        field("note", "Remarque", '<input id="note" name="note">') +
        '<div class="field"><button class="btn" type="submit">Ajouter</button></div></form></section>' : "") +
      '<section class="panel"><div class="table-wrap">' + (state.patients.length
        ? "<table><thead><tr><th>Nom</th><th>Naissance</th><th>Téléphone</th><th>Remarque</th><th></th></tr></thead><tbody>" + rows + "</tbody></table>"
        : '<p class="empty">Aucun patient.</p>') + "</div></section>";
  }

  function apptTable(list, withActions) {
    if (!list.length) return '<p class="empty">Aucun rendez-vous.</p>';
    var canWrite = perms().write.appointments;
    return '<div class="table-wrap"><table><thead><tr><th>Date</th><th>Heure</th><th>Patient</th><th>Motif</th><th>Statut</th>' + (withActions && canWrite ? "<th></th>" : "") + "</tr></thead><tbody>" +
      list.map(function (a) {
        var cls = a.status === "terminé" ? "ok" : a.status === "annulé" ? "bad" : "";
        return "<tr><td>" + e(a.date) + "</td><td>" + e(a.time) + "</td><td>" + e(patientName(a.patientId)) + "</td><td>" + e(a.reason) +
          '</td><td><span class="badge ' + cls + '">' + e(a.status) + "</span></td>" +
          (withActions && canWrite ? '<td><div class="actions">' +
            (a.status === "prévu" ? '<button class="btn btn-sm" data-appt="' + e(a.id) + '" data-status="terminé" type="button">Terminer</button><button class="btn btn-sm btn-ghost" data-appt="' + e(a.id) + '" data-status="annulé" type="button">Annuler</button>' : "") +
            "</div></td>" : "") + "</tr>";
      }).join("") + "</tbody></table></div>";
  }

  function viewAppointments() {
    var canWrite = perms().write.appointments;
    return "<h1>" + VIEW_LABELS.appointments + "</h1>" +
      (canWrite ? '<section class="panel"><h2>Nouveau rendez-vous</h2><form id="f-appt" class="grid" novalidate>' +
        field("patientId", "Patient", '<select id="patientId" name="patientId">' + patientOptions("") + "</select>") +
        field("date", "Date", '<input id="date" name="date" type="date" value="' + todayISO() + '">') +
        field("time", "Heure", '<input id="time" name="time" type="time">') +
        field("reason", "Motif", '<input id="reason" name="reason">') +
        '<div class="field"><button class="btn" type="submit">Planifier</button></div></form></section>' : "") +
      '<section class="panel">' + apptTable(L.sortAppointments(scoped(state.appointments)), true) + "</section>";
  }

  function viewRecords() {
    var canWrite = perms().write.records;
    var list = scoped(state.records).slice().sort(function (a, b) { return b.date.localeCompare(a.date); });
    return "<h1>" + VIEW_LABELS.records + "</h1>" +
      (canWrite ? '<section class="panel"><h2>Nouvelle consultation</h2><form id="f-record" class="grid" novalidate>' +
        field("patientId", "Patient", '<select id="patientId" name="patientId">' + patientOptions("") + "</select>") +
        field("date", "Date", '<input id="date" name="date" type="date" value="' + todayISO() + '">') +
        field("diagnosis", "Diagnostic", '<input id="diagnosis" name="diagnosis">') +
        field("prescription", "Prescription", '<input id="prescription" name="prescription">') +
        '<div class="field"><button class="btn" type="submit">Enregistrer</button></div></form></section>' : "") +
      '<section class="panel">' + (list.length
        ? '<div class="table-wrap"><table><thead><tr><th>Date</th><th>Patient</th><th>Diagnostic</th><th>Prescription</th></tr></thead><tbody>' +
          list.map(function (r) { return "<tr><td>" + e(r.date) + "</td><td>" + e(patientName(r.patientId)) + "</td><td>" + e(r.diagnosis) + "</td><td>" + e(r.prescription) + "</td></tr>"; }).join("") +
          "</tbody></table></div>"
        : '<p class="empty">Aucun dossier.</p>') + "</section>";
  }

  function viewBilling() {
    var canWrite = perms().write.billing;
    var list = scoped(state.invoices).slice().sort(function (a, b) { return b.date.localeCompare(a.date); });
    var t = L.invoiceTotals(list);
    return "<h1>" + VIEW_LABELS.billing + "</h1>" +
      '<div class="cards">' + card(money(t.total), "Total facturé") + card(money(t.paid), "Encaissé") + card(money(t.unpaid), "Impayé") + "</div>" +
      (canWrite ? '<section class="panel"><h2>Nouvelle facture</h2><form id="f-invoice" class="grid" novalidate>' +
        field("patientId", "Patient", '<select id="patientId" name="patientId">' + patientOptions("") + "</select>") +
        field("date", "Date", '<input id="date" name="date" type="date" value="' + todayISO() + '">') +
        field("label", "Libellé", '<input id="label" name="label" value="Consultation">') +
        field("amount", "Montant (TND)", '<input id="amount" name="amount" type="number" min="0" step="0.5" inputmode="decimal">') +
        '<div class="field"><button class="btn" type="submit">Créer</button></div></form></section>' : "") +
      '<section class="panel">' + (list.length
        ? '<div class="table-wrap"><table><thead><tr><th>Date</th><th>Patient</th><th>Libellé</th><th>Montant</th><th>Statut</th>' + (canWrite ? "<th></th>" : "") + "</tr></thead><tbody>" +
          list.map(function (i) {
            return "<tr><td>" + e(i.date) + "</td><td>" + e(patientName(i.patientId)) + "</td><td>" + e(i.label) + "</td><td>" + money(i.amount) +
              '</td><td><span class="badge ' + (i.paid ? "ok" : "bad") + '">' + (i.paid ? "payée" : "impayée") + "</span></td>" +
              (canWrite ? '<td><button class="btn btn-sm btn-ghost" data-toggle-paid="' + e(i.id) + '" type="button">' + (i.paid ? "Marquer impayée" : "Marquer payée") + "</button></td>" : "") + "</tr>";
          }).join("") + "</tbody></table></div>"
        : '<p class="empty">Aucune facture.</p>') + "</section>";
  }

  /* ---------- actions (re-checked against permissions, not just hidden in the UI) ---------- */
  function bind() {
    var fp = document.getElementById("f-patient");
    if (fp) fp.addEventListener("submit", function (ev) {
      ev.preventDefault();
      if (!perms().write.patients) return;
      var d = formData(fp); d.today = todayISO();
      if (!showErrors(fp, L.validatePatient(d))) return;
      state.patients.push({ id: L.uid("p"), name: d.name, birthDate: d.birthDate, phone: d.phone, note: d.note });
      save(); render(); toast("Patient ajouté.");
    });

    var fa = document.getElementById("f-appt");
    if (fa) fa.addEventListener("submit", function (ev) {
      ev.preventDefault();
      if (!perms().write.appointments) return;
      var d = formData(fa);
      var errs = L.validateAppointment(d);
      if (!Object.keys(errs).length && L.hasConflict(state.appointments, d)) errs.time = "Ce créneau est déjà pris.";
      if (!showErrors(fa, errs)) return;
      state.appointments.push({ id: L.uid("a"), patientId: d.patientId, date: d.date, time: d.time, reason: d.reason, status: "prévu" });
      save(); render(); toast("Rendez-vous planifié.");
    });

    var fr = document.getElementById("f-record");
    if (fr) fr.addEventListener("submit", function (ev) {
      ev.preventDefault();
      if (!perms().write.records) return;
      var d = formData(fr);
      if (!showErrors(fr, L.validateRecord(d))) return;
      state.records.push({ id: L.uid("r"), patientId: d.patientId, date: d.date, diagnosis: d.diagnosis, prescription: d.prescription });
      save(); render(); toast("Dossier enregistré.");
    });

    var fi = document.getElementById("f-invoice");
    if (fi) fi.addEventListener("submit", function (ev) {
      ev.preventDefault();
      if (!perms().write.billing) return;
      var d = formData(fi);
      if (!showErrors(fi, L.validateInvoice(d))) return;
      state.invoices.push({ id: L.uid("i"), patientId: d.patientId, date: d.date, label: d.label, amount: Number(d.amount), paid: false });
      save(); render(); toast("Facture créée.");
    });

    el.view.querySelectorAll("[data-del-patient]").forEach(function (b) {
      b.addEventListener("click", function () {
        if (!perms().write.patients) return;
        if (!confirm("Supprimer ce patient et tous ses rendez-vous, dossiers et factures ?")) return;
        state = L.removePatient(state, b.dataset.delPatient);
        save(); render(); toast("Patient supprimé.");
      });
    });
    el.view.querySelectorAll("[data-appt]").forEach(function (b) {
      b.addEventListener("click", function () {
        if (!perms().write.appointments) return;
        var a = state.appointments.find(function (x) { return x.id === b.dataset.appt; });
        if (a && L.STATUSES.indexOf(b.dataset.status) !== -1) { a.status = b.dataset.status; save(); render(); }
      });
    });
    el.view.querySelectorAll("[data-toggle-paid]").forEach(function (b) {
      b.addEventListener("click", function () {
        if (!perms().write.billing) return;
        var i = state.invoices.find(function (x) { return x.id === b.dataset.togglePaid; });
        if (i) { i.paid = !i.paid; save(); render(); }
      });
    });
  }

  render();
})();
