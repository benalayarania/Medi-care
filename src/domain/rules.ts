/** Permissions, validation, scheduling and billing. Pure functions, no interface code. */

import { addDays, isValidDate, isValidTime, lastMonths, toDate, toMinutes, toTime } from './dates'
import { DEMO_PATIENT_ID, type Appointment, type Clinic, type Invoice, type MedicalRecord, type Patient, type Role } from './types'

/* ------------------------------------------------------------ permissions */
export type Area = keyof Clinic
export const AREAS: Area[] = ['patients', 'appointments', 'records', 'invoices']

const READ: Record<Role, Area[]> = {
  doctor: ['patients', 'appointments', 'records', 'invoices'],
  secretary: ['patients', 'appointments', 'invoices'],
  patient: ['appointments', 'records', 'invoices'],
}
const WRITE: Record<Role, Area[]> = {
  doctor: ['patients', 'appointments', 'records', 'invoices'],
  secretary: ['patients', 'appointments', 'invoices'],
  patient: [],
}
export const canRead = (role: Role, area: Area) => READ[role].includes(area)
export const canWrite = (role: Role, area: Area) => WRITE[role].includes(area)

/** Only what this role may see. Screens receive this, never the full data. */
export function visibleTo(role: Role, clinic: Clinic): Clinic {
  const mine = <T extends { patientId: string }>(rows: T[]) => (role === 'patient' ? rows.filter((r) => r.patientId === DEMO_PATIENT_ID) : rows)
  return {
    patients: role === 'patient' ? clinic.patients.filter((p) => p.id === DEMO_PATIENT_ID) : clinic.patients,
    appointments: mine(clinic.appointments),
    records: canRead(role, 'records') ? mine(clinic.records) : [],
    invoices: mine(clinic.invoices),
  }
}

/* ------------------------------------------------------------- validation */
export type Errors<T> = Partial<Record<keyof T, string>>

export function validatePatient(p: Omit<Patient, 'id'>, now: string): Errors<Patient> {
  const e: Errors<Patient> = {}
  if (!p.name.trim()) e.name = 'Indiquez le nom du patient.'
  if (!isValidDate(p.birthDate)) e.birthDate = 'Indiquez une date de naissance valide.'
  else if (p.birthDate > now) e.birthDate = 'La date de naissance est dans le futur.'
  else if (p.birthDate < addDays(now, -366 * 125)) e.birthDate = 'Vérifiez l’année de naissance.'
  if (p.phone && !/^\+?[\d\s().-]{6,20}$/.test(p.phone)) e.phone = 'Indiquez un numéro valide, par exemple 20 123 456.'
  if (p.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email)) e.email = 'Indiquez un e-mail valide, par exemple nom@exemple.tn.'
  return e
}

export const OPENING = { from: 8 * 60, to: 18 * 60 }
export const DURATIONS = [15, 30, 45, 60]

export function validateAppointment(a: Appointment, others: Appointment[]): Errors<Appointment> {
  const e: Errors<Appointment> = {}
  if (!a.patientId) e.patientId = 'Choisissez un patient.'
  if (!a.reason.trim()) e.reason = 'Indiquez le motif.'
  if (!isValidDate(a.date)) e.date = 'Indiquez une date valide.'
  else if (toDate(a.date).getDay() === 0) e.date = 'Le cabinet est fermé le dimanche.'
  if (!isValidTime(a.time)) e.time = 'Indiquez une heure valide.'
  else if (toMinutes(a.time) < OPENING.from || toMinutes(a.time) + a.duration > OPENING.to) e.time = `Le cabinet est ouvert de ${toTime(OPENING.from)} à ${toTime(OPENING.to)}.`
  if (!e.date && !e.time) {
    const clash = findConflict(a, others)
    if (clash) e.time = `Ce créneau chevauche un rendez-vous de ${clash.time} à ${toTime(toMinutes(clash.time) + clash.duration)}.`
  }
  return e
}

export function validateRecord(r: MedicalRecord, now: string): Errors<MedicalRecord> {
  const e: Errors<MedicalRecord> = {}
  if (!r.patientId) e.patientId = 'Choisissez un patient.'
  if (!isValidDate(r.date)) e.date = 'Indiquez une date valide.'
  else if (r.date > now) e.date = 'Une consultation ne peut pas être dans le futur.'
  if (!r.diagnosis.trim()) e.diagnosis = 'Indiquez le diagnostic.'
  return e
}

export function validateInvoice(i: Invoice): Errors<Invoice> {
  const e: Errors<Invoice> = {}
  if (!i.patientId) e.patientId = 'Choisissez un patient.'
  if (!isValidDate(i.date)) e.date = 'Indiquez une date valide.'
  if (!i.lines.length) e.lines = 'Ajoutez au moins une prestation.'
  else if (i.lines.some((l) => !l.label.trim())) e.lines = 'Donnez un libellé à chaque prestation.'
  else if (i.lines.some((l) => !Number.isInteger(l.quantity) || l.quantity < 1)) e.lines = 'La quantité doit être un nombre entier, au moins 1.'
  else if (i.lines.some((l) => !Number.isFinite(l.price) || l.price <= 0)) e.lines = 'Chaque prix doit être supérieur à 0.'
  return e
}

/* ------------------------------------------------------------- scheduling */
/** Another active appointment that overlaps this one. Back-to-back appointments are fine. */
export function findConflict(a: Appointment, others: Appointment[]): Appointment | undefined {
  if (a.status === 'cancelled') return undefined
  const start = toMinutes(a.time)
  return others.find((o) => {
    if (o.id === a.id || o.status === 'cancelled' || o.date !== a.date) return false
    const from = toMinutes(o.time)
    return start < from + o.duration && from < start + a.duration
  })
}

/** First free time that day, or an empty string when the day is full. */
export function firstFreeTime(date: string, duration: number, appointments: Appointment[]): string {
  for (let t = OPENING.from; t + duration <= OPENING.to; t += 15) {
    const slot = { id: '', patientId: '', date, time: toTime(t), duration, reason: '', status: 'planned' } as const
    if (!findConflict(slot, appointments)) return slot.time
  }
  return ''
}

export const byDateTime = (a: Appointment, b: Appointment) => (a.date + a.time).localeCompare(b.date + b.time)

/* ---------------------------------------------------------------- billing */
const round = (n: number) => Math.round(n * 1000) / 1000
export const invoiceTotal = (i: Invoice) => round(i.lines.reduce((sum, l) => sum + l.quantity * l.price, 0))

export function billingTotals(invoices: Invoice[]) {
  const total = round(invoices.reduce((s, i) => s + invoiceTotal(i), 0))
  const paid = round(invoices.filter((i) => i.paidOn).reduce((s, i) => s + invoiceTotal(i), 0))
  return { total, paid, unpaid: round(total - paid) }
}

/** Next number for the year, such as 2026-014. Numbers are never reused below the highest one. */
export function nextInvoiceNumber(invoices: Invoice[], date: string): string {
  const year = date.slice(0, 4)
  const used = invoices.filter((i) => i.number.startsWith(`${year}-`)).map((i) => Number(i.number.slice(5)) || 0)
  return `${year}-${String(Math.max(0, ...used) + 1).padStart(3, '0')}`
}

export const OVERDUE_DAYS = 30
export const isOverdue = (i: Invoice, now: string) => !i.paidOn && addDays(i.date, OVERDUE_DAYS) < now

/** Money received per month, by payment date. */
export function monthlyRevenue(invoices: Invoice[], now: string, count = 6) {
  return lastMonths(now, count).map((month) => ({
    month,
    value: round(invoices.filter((i) => i.paidOn?.startsWith(month)).reduce((s, i) => s + invoiceTotal(i), 0)),
  }))
}

const money = new Intl.NumberFormat('fr', { minimumFractionDigits: 0, maximumFractionDigits: 3 })
export const formatMoney = (n: number) => `${money.format(n)} TND`

/* --------------------------------------------------------------- patients */
/** Deleting a patient also removes everything attached to them. */
export function withoutPatient(clinic: Clinic, id: string): Clinic {
  const keep = (r: { patientId: string }) => r.patientId !== id
  return {
    patients: clinic.patients.filter((p) => p.id !== id),
    appointments: clinic.appointments.filter(keep),
    records: clinic.records.filter(keep),
    invoices: clinic.invoices.filter(keep),
  }
}
