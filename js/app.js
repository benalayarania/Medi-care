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
      return '<button type="button" data-view="' + v + '"' + (v === current ? ' aria-current="page"' : "") + ">" + VIEW_LABELS[v] + "</button>";
    }).join("");
  }
  el.nav.addEventListener("click", function (ev) {
    var b = ev.target.closest("button[data-view]");
    if (!b) return;
    current = b.dataset.view;
    render();
    el.main.focus();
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
    return "<h1>" + VIEW_LABELS.dashboard + "</h1>" +
      '<div class="cards">' +
      card(role === "patient" ? 1 : state.patients.length, role === "patient" ? "Mon dossier" : "Patients") +
      card(todays.length, "Rendez-vous aujourd'hui") +
      card(upcoming.length, "Rendez-vous à venir") +
      card(money(totals.unpaid), "Montant impayé") +
      "</div>" +
      '<section class="panel"><h2>Rendez-vous du jour</h2>' + apptTable(todays, false) + "</section>";
  }
  function card(num, lbl) { return '<div class="card"><div class="num">' + e(num) + '</div><div class="lbl">' + lbl + "</div></div>"; }

  function viewPatients() {
    var canWrite = perms().write.patients;
    var rows = state.patients.map(function (p) {
      return "<tr><td>" + e(p.name) + "</td><td>" + e(p.birthDate) + "</td><td>" + e(p.phone) + "</td><td>" + e(p.note) + "</td><td>" +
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
