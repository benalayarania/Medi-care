const test = require("node:test");
const assert = require("node:assert/strict");
const L = require("../js/logic.js");

test("isValidDate accepts real dates and rejects impossible ones", () => {
  assert.equal(L.isValidDate("2024-02-29"), true);
  assert.equal(L.isValidDate("2023-02-29"), false);
  assert.equal(L.isValidDate("2023-13-01"), false);
  assert.equal(L.isValidDate("12/01/2023"), false);
  assert.equal(L.isValidDate(""), false);
});

test("isValidTime", () => {
  assert.equal(L.isValidTime("09:30"), true);
  assert.equal(L.isValidTime("24:00"), false);
  assert.equal(L.isValidTime("9:30"), false);
});

test("addDays crosses month and year boundaries", () => {
  assert.equal(L.addDays("2024-12-31", 1), "2025-01-01");
  assert.equal(L.addDays("2024-03-01", -1), "2024-02-29");
});

test("validatePatient", () => {
  assert.deepEqual(L.validatePatient({ name: "A", birthDate: "1990-01-01", phone: "" }), {});
  const errs = L.validatePatient({ name: " ", birthDate: "nope", phone: "abc" });
  assert.ok(errs.name && errs.birthDate && errs.phone);
  const future = L.validatePatient({ name: "A", birthDate: "2030-01-01", today: "2026-01-01" });
  assert.ok(future.birthDate);
});

test("validateAppointment / Record / Invoice", () => {
  assert.deepEqual(
    L.validateAppointment({ patientId: "p", date: "2026-01-01", time: "10:00", reason: "x" }),
    {}
  );
  assert.ok(L.validateAppointment({ patientId: "", date: "bad", time: "99", reason: "" }).reason);
  assert.deepEqual(L.validateRecord({ patientId: "p", date: "2026-01-01", diagnosis: "d" }), {});
  assert.ok(L.validateRecord({ patientId: "p", date: "2026-01-01", diagnosis: "" }).diagnosis);
  assert.deepEqual(L.validateInvoice({ patientId: "p", date: "2026-01-01", label: "c", amount: "40" }), {});
  assert.ok(L.validateInvoice({ patientId: "p", date: "2026-01-01", label: "c", amount: "0" }).amount);
  assert.ok(L.validateInvoice({ patientId: "p", date: "2026-01-01", label: "c", amount: "abc" }).amount);
});

test("hasConflict ignores cancelled appointments and the edited one", () => {
  const list = [
    { id: "1", date: "2026-01-01", time: "09:00", status: "prévu" },
    { id: "2", date: "2026-01-01", time: "10:00", status: "annulé" },
  ];
  assert.equal(L.hasConflict(list, { date: "2026-01-01", time: "09:00" }), true);
  assert.equal(L.hasConflict(list, { date: "2026-01-01", time: "09:00" }, "1"), false);
  assert.equal(L.hasConflict(list, { date: "2026-01-01", time: "10:00" }), false);
  assert.equal(L.hasConflict(list, { date: "2026-01-02", time: "09:00" }), false);
});

test("appointmentsOn filters by date, hides cancelled, sorts by time", () => {
  const list = [
    { id: "1", date: "2026-01-01", time: "11:00", status: "prévu" },
    { id: "2", date: "2026-01-01", time: "09:00", status: "terminé" },
    { id: "3", date: "2026-01-01", time: "08:00", status: "annulé" },
    { id: "4", date: "2026-01-02", time: "08:00", status: "prévu" },
  ];
  assert.deepEqual(L.appointmentsOn(list, "2026-01-01").map((a) => a.id), ["2", "1"]);
});

test("invoiceTotals", () => {
  const t = L.invoiceTotals([
    { amount: 40, paid: true },
    { amount: "25.5", paid: false },
  ]);
  assert.deepEqual(t, { total: 65.5, paid: 40, unpaid: 25.5 });
  assert.deepEqual(L.invoiceTotals([]), { total: 0, paid: 0, unpaid: 0 });
});

test("removePatient cascades to related data", () => {
  const state = L.seed("2026-01-01");
  const next = L.removePatient(state, "p_demo1");
  assert.equal(next.patients.some((p) => p.id === "p_demo1"), false);
  assert.equal(next.appointments.some((a) => a.patientId === "p_demo1"), false);
  assert.equal(next.records.some((r) => r.patientId === "p_demo1"), false);
  assert.equal(next.invoices.some((i) => i.patientId === "p_demo1"), false);
  assert.equal(next.patients.length, state.patients.length - 1);
});

test("permissions per role", () => {
  assert.equal(L.permissionsFor("doctor").write.records, true);
  assert.equal(L.permissionsFor("secretary").write.records, false);
  assert.equal(L.permissionsFor("secretary").views.includes("records"), false);
  assert.equal(L.permissionsFor("patient").write.billing, false);
  assert.equal(L.permissionsFor("unknown").views.includes("patients"), false);
});

test("escapeHtml neutralises markup", () => {
  assert.equal(L.escapeHtml('<img src=x onerror="a">'), "&lt;img src=x onerror=&quot;a&quot;&gt;");
  assert.equal(L.escapeHtml(null), "");
});
