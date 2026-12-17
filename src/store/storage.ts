/** Reads and writes the browser's local storage. Stored data is checked before use. */

import { isValidDate, isValidTime } from '../domain/dates'
import { nextInvoiceNumber } from '../domain/rules'
import type { Appointment, Clinic, Invoice, InvoiceLine, MedicalRecord, Patient, Status } from '../domain/types'

export const KEY = 'medicare_demo_v2'
const OLD_KEY = 'medicare_demo_v1'

type Raw = Record<string, unknown>
const text = (v: unknown) => (typeof v === 'string' ? v : '')
const list = (v: unknown): Raw[] => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : [])
const OLD_STATUS: Record<string, Status> = { prévu: 'planned', terminé: 'done', annulé: 'cancelled' }
const STATUSES = ['planned', 'done', 'cancelled']

/** Accepts data from this version and from version 1; returns null if it is not usable. Broken rows are dropped. */
export function parseClinic(raw: unknown): Clinic | null {
  if (!raw || typeof raw !== 'object' || !Array.isArray((raw as Raw).patients)) return null
  const data = raw as Raw
  const patients: Patient[] = list(data.patients)
    .map((p) => ({
      id: text(p.id), name: text(p.name).replace(/\s*\(fictif\)$/, ''), birthDate: text(p.birthDate), phone: text(p.phone),
      email: text(p.email), allergies: text(p.allergies), note: text(p.note),
    }))
    .filter((p) => p.id && p.name && isValidDate(p.birthDate))
  const known = new Set(patients.map((p) => p.id))
  const usable = (r: { id: string; patientId: string; date: string }) => r.id !== '' && known.has(r.patientId) && isValidDate(r.date)
  const base = (r: Raw) => ({ id: text(r.id), patientId: text(r.patientId), date: text(r.date) })

  const appointments: Appointment[] = list(data.appointments)
    .map((a) => {
      const status = text(a.status)
      return {
        ...base(a), time: text(a.time), reason: text(a.reason),
        duration: typeof a.duration === 'number' && a.duration > 0 && a.duration <= 240 ? a.duration : 30,
        status: STATUSES.includes(status) ? (status as Status) : (OLD_STATUS[status] ?? 'planned'),
      }
    })
    .filter((a) => usable(a) && isValidTime(a.time))
  const records: MedicalRecord[] = list(data.records)
    .map((r) => ({ ...base(r), diagnosis: text(r.diagnosis), prescription: text(r.prescription), note: text(r.note) }))
    .filter(usable)
  const invoices: Invoice[] = []
  for (const i of list(data.invoices)) {
    const b = base(i)
    const rows = 'lines' in i ? list(i.lines) : [{ label: i.label, quantity: 1, price: Number(i.amount) }]
    const lines = rows
      .map((l): InvoiceLine => ({ label: text(l.label), quantity: Number(l.quantity), price: Number(l.price) }))
      .filter((l) => l.quantity > 0 && l.price > 0 && Number.isFinite(l.quantity * l.price))
    if (!usable(b) || !lines.length) continue
    const paidOn = isValidDate(text(i.paidOn)) ? text(i.paidOn) : i.paid === true ? b.date : null
    invoices.push({ ...b, lines, paidOn, number: text(i.number) || nextInvoiceNumber(invoices, b.date) })
  }
  return { patients, appointments, records, invoices }
}

export function loadClinic(): Clinic | null {
  for (const key of [KEY, OLD_KEY]) {
    try {
      const clinic = parseClinic(JSON.parse(localStorage.getItem(key) ?? 'null'))
      if (clinic) return clinic
    } catch {
      // Damaged or blocked storage: try the next key, then start from the demonstration data.
    }
  }
  return null
}

/** Returns false when the browser refuses, for example in private mode or when storage is full. */
export function saveClinic(clinic: Clinic): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(clinic))
    return true
  } catch {
    return false
  }
}
