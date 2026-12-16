(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.MediLogic = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var STATUSES = ["prévu", "terminé", "annulé"];

  var PERMISSIONS = {
    doctor: {
      views: ["dashboard", "patients", "appointments", "records", "billing"],
      write: { patients: true, appointments: true, records: true, billing: true },
    },
    secretary: {
      views: ["dashboard", "patients", "appointments", "billing"],
      write: { patients: true, appointments: true, records: false, billing: true },
    },
    patient: {
      views: ["dashboard", "appointments", "records", "billing"],
      write: { patients: false, appointments: false, records: false, billing: false },
    },
  };

  function permissionsFor(role) {
    return PERMISSIONS[role] || PERMISSIONS.patient;
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function uid(prefix) {
    return prefix + "_" + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
  }

  function isValidDate(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    var parts = value.split("-").map(Number);
    var d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
    return d.getUTCFullYear() === parts[0] && d.getUTCMonth() === parts[1] - 1 && d.getUTCDate() === parts[2];
  }

  function isValidTime(value) {
    return typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
  }

  function addDays(isoDate, days) {
    var parts = isoDate.split("-").map(Number);
    var d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + days));
    return d.toISOString().slice(0, 10);
  }

  function validatePatient(p) {
    var errors = {};
    if (!p.name || !String(p.name).trim()) errors.name = "Le nom est obligatoire.";
    if (!isValidDate(p.birthDate)) errors.birthDate = "Date de naissance invalide.";
    else if (p.today && p.birthDate > p.today) errors.birthDate = "La date de naissance est dans le futur.";
    if (p.phone && !/^[0-9+\s().-]{6,20}$/.test(p.phone)) errors.phone = "Numéro de téléphone invalide.";
    return errors;
  }

  function validateAppointment(a) {
    var errors = {};
    if (!a.patientId) errors.patientId = "Choisissez un patient.";
    if (!isValidDate(a.date)) errors.date = "Date invalide.";
    if (!isValidTime(a.time)) errors.time = "Heure invalide (HH:MM).";
    if (!a.reason || !String(a.reason).trim()) errors.reason = "Le motif est obligatoire.";
    return errors;
  }

  function validateRecord(r) {
    var errors = {};
    if (!r.patientId) errors.patientId = "Choisissez un patient.";
    if (!isValidDate(r.date)) errors.date = "Date invalide.";
    if (!r.diagnosis || !String(r.diagnosis).trim()) errors.diagnosis = "Le diagnostic est obligatoire.";
    return errors;
  }

  function validateInvoice(i) {
    var errors = {};
    var amount = Number(i.amount);
    if (!i.patientId) errors.patientId = "Choisissez un patient.";
    if (!isValidDate(i.date)) errors.date = "Date invalide.";
    if (!i.label || !String(i.label).trim()) errors.label = "Le libellé est obligatoire.";
    if (!isFinite(amount) || amount <= 0) errors.amount = "Le montant doit être supérieur à 0.";
    return errors;
  }

  function hasConflict(appointments, candidate, ignoreId) {
    return appointments.some(function (a) {
      return (
        a.id !== ignoreId &&
        a.status !== "annulé" &&
        a.date === candidate.date &&
        a.time === candidate.time
      );
    });
  }

  function sortAppointments(appointments) {
    return appointments.slice().sort(function (a, b) {
      return (a.date + a.time).localeCompare(b.date + b.time);
    });
  }

  function appointmentsOn(appointments, date) {
    return sortAppointments(
      appointments.filter(function (a) {
        return a.date === date && a.status !== "annulé";
      })
    );
  }

  function invoiceTotals(invoices) {
    var total = 0;
    var paid = 0;
    invoices.forEach(function (i) {
      var amount = Number(i.amount) || 0;
      total += amount;
      if (i.paid) paid += amount;
    });
    return { total: total, paid: paid, unpaid: total - paid };
  }

  function removePatient(state, patientId) {
    return {
      patients: state.patients.filter(function (p) { return p.id !== patientId; }),
      appointments: state.appointments.filter(function (a) { return a.patientId !== patientId; }),
      records: state.records.filter(function (r) { return r.patientId !== patientId; }),
      invoices: state.invoices.filter(function (i) { return i.patientId !== patientId; }),
    };
  }

  function seed(today) {
    var p1 = "p_demo1";
    var p2 = "p_demo2";
    var p3 = "p_demo3";
    return {
      patients: [
        { id: p1, name: "Salma Trabelsi (fictif)", birthDate: "1988-04-12", phone: "20 000 001", note: "Allergie : pénicilline" },
        { id: p2, name: "Karim Jebali (fictif)", birthDate: "1975-11-03", phone: "20 000 002", note: "" },
        { id: p3, name: "Yasmine Gharbi (fictif)", birthDate: "2001-07-25", phone: "20 000 003", note: "Suivi annuel" },
      ],
      appointments: [
        { id: "a_demo1", patientId: p1, date: today, time: "09:00", reason: "Consultation de contrôle", status: "prévu" },
        { id: "a_demo2", patientId: p2, date: today, time: "10:30", reason: "Douleurs lombaires", status: "prévu" },
        { id: "a_demo3", patientId: p3, date: addDays(today, 1), time: "14:00", reason: "Bilan annuel", status: "prévu" },
      ],
      records: [
        { id: "r_demo1", patientId: p1, date: addDays(today, -30), diagnosis: "Rhinopharyngite", prescription: "Repos, hydratation, paracétamol 1 g si fièvre" },
      ],
      invoices: [
        { id: "i_demo1", patientId: p1, date: addDays(today, -30), label: "Consultation", amount: 40, paid: true },
        { id: "i_demo2", patientId: p2, date: addDays(today, -7), label: "Consultation", amount: 40, paid: false },
      ],
    };
  }

  return {
    STATUSES: STATUSES,
    permissionsFor: permissionsFor,
    escapeHtml: escapeHtml,
    uid: uid,
    isValidDate: isValidDate,
    isValidTime: isValidTime,
    addDays: addDays,
    validatePatient: validatePatient,
    validateAppointment: validateAppointment,
    validateRecord: validateRecord,
    validateInvoice: validateInvoice,
    hasConflict: hasConflict,
    sortAppointments: sortAppointments,
    appointmentsOn: appointmentsOn,
    invoiceTotals: invoiceTotals,
    removePatient: removePatient,
    seed: seed,
  };
});
