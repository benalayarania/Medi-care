import { beforeEach, describe, expect, it, vi } from 'vitest'
import { addDays, age, isValidDate, isValidTime, lastMonths, weekStart } from '../src/domain/dates'
import {
  billingTotals, canRead, canWrite, findConflict, firstFreeTime, invoiceTotal, isOverdue, monthlyRevenue, nextInvoiceNumber,
  validateAppointment, validateInvoice, validatePatient, validateRecord, visibleTo, withoutPatient,
} from '../src/domain/rules'
import { seed } from '../src/domain/seed'
import { matches, paginate, sortBy } from '../src/domain/table'
import { DEMO_PATIENT_ID, type Appointment, type Invoice } from '../src/domain/types'
import { KEY, loadClinic, parseClinic, saveClinic } from '../src/store/storage'

const NOW = '2026-12-17' // a Thursday
const appointment = (patch: Partial<Appointment> = {}): Appointment => ({ id: 'a', patientId: 'p', date: NOW, time: '10:00', duration: 30, reason: 'Contrôle', status: 'planned', ...patch })
const invoice = (patch: Partial<Invoice> = {}): Invoice => ({ id: 'i', number: '2026-001', patientId: 'p', date: NOW, paidOn: null, lines: [{ label: 'Consultation', quantity: 1, price: 50 }], ...patch })

describe('dates', () => {
  it('rejects impossible dates and times', () => {
    expect(isValidDate('2024-02-29')).toBe(true)
    for (const bad of ['2026-02-29', '2026-13-01', '17/12/2026', '']) expect(isValidDate(bad)).toBe(false)
    expect(isValidTime('23:59')).toBe(true)
    expect(isValidTime('24:00')).toBe(false)
  })
  it('crosses months, years and clock changes', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2026-03-28', 2)).toBe('2026-03-30')
    expect(weekStart(NOW)).toBe('2026-12-14')
    expect(weekStart('2026-12-20')).toBe('2026-12-14') // Sunday belongs to the week before
    expect(lastMonths('2027-01-31', 3)).toEqual(['2026-11', '2026-12', '2027-01'])
  })
  it('computes age around the birthday', () => {
    expect(age('2000-12-17', NOW)).toBe(26)
    expect(age('2000-12-18', NOW)).toBe(25)
  })
})

describe('permissions', () => {
  const clinic = seed(NOW)
  it('keeps medical records from the secretary', () => {
    expect(canRead('secretary', 'records')).toBe(false)
    expect(canWrite('secretary', 'records')).toBe(false)
    expect(visibleTo('secretary', clinic).records).toEqual([])
    expect(visibleTo('secretary', clinic).patients).toHaveLength(clinic.patients.length)
  })
  it('shows patients only their own data, read-only', () => {
    const mine = visibleTo('patient', clinic)
    for (const rows of [mine.appointments, mine.records, mine.invoices]) {
      expect(rows.length).toBeGreaterThan(0)
      expect(rows.every((r) => r.patientId === DEMO_PATIENT_ID)).toBe(true)
    }
    expect(mine.patients.map((p) => p.id)).toEqual([DEMO_PATIENT_ID])
    expect(canWrite('patient', 'appointments')).toBe(false)
  })
})

describe('validation', () => {
  const patient = { name: 'Test', birthDate: '1990-01-01', phone: '', email: '', allergies: '', note: '' }
  it('checks patients', () => {
    expect(validatePatient(patient, NOW)).toEqual({})
    expect(validatePatient({ ...patient, name: '  ', birthDate: '2027-01-01', phone: 'abc', email: 'x@y' }, NOW)).toMatchObject({ name: expect.any(String), birthDate: expect.stringContaining('futur'), phone: expect.any(String), email: expect.any(String) })
  })
  it('checks opening hours, Sundays and required fields', () => {
    expect(validateAppointment(appointment(), [])).toEqual({})
    expect(validateAppointment(appointment({ date: '2026-12-20' }), []).date).toContain('dimanche')
    expect(validateAppointment(appointment({ time: '07:45' }), []).time).toContain('08:00')
    expect(validateAppointment(appointment({ time: '17:45' }), []).time).toBeDefined()
    expect(validateAppointment(appointment({ time: '17:30' }), [])).toEqual({})
    expect(Object.keys(validateAppointment(appointment({ patientId: '', reason: ' ' }), []))).toEqual(['patientId', 'reason'])
  })
  it('refuses consultations in the future', () => {
    const record = { id: 'r', patientId: 'p', date: NOW, diagnosis: 'x', prescription: '', note: '' }
    expect(validateRecord(record, NOW)).toEqual({})
    expect(validateRecord({ ...record, date: addDays(NOW, 1) }, NOW).date).toBeDefined()
  })
  it('checks every invoice line', () => {
    const line = { label: 'A', quantity: 1, price: 10 }
    expect(validateInvoice(invoice())).toEqual({})
    for (const lines of [[], [{ ...line, label: '' }], [{ ...line, quantity: 1.5 }], [{ ...line, price: 0 }], [line, { ...line, price: NaN }]]) {
      expect(validateInvoice(invoice({ lines })).lines).toBeDefined()
    }
  })
})

describe('scheduling', () => {
  const taken = appointment({ id: 'b', time: '10:00', duration: 45 })
  it.each([['09:45', true], ['10:30', true], ['10:45', false], ['09:30', false]])('at %s, overlap is %s', (time, clash) => {
    expect(Boolean(findConflict(appointment({ time }), [taken]))).toBe(clash)
  })
  it('ignores itself, cancelled appointments and other days', () => {
    expect(findConflict(taken, [taken])).toBeUndefined()
    expect(findConflict(appointment(), [{ ...taken, status: 'cancelled' }])).toBeUndefined()
    expect(findConflict(appointment({ status: 'cancelled' }), [taken])).toBeUndefined()
    expect(findConflict(appointment({ date: addDays(NOW, 1) }), [taken])).toBeUndefined()
  })
  it('finds the first free time, or none when the day is full', () => {
    expect(firstFreeTime(NOW, 30, [appointment({ time: '08:00', duration: 45 })])).toBe('08:45')
    expect(firstFreeTime(NOW, 30, [appointment({ time: '08:00', duration: 600 })])).toBe('')
  })
})

describe('billing', () => {
  it('adds lines without floating-point noise', () => {
    expect(invoiceTotal(invoice({ lines: [{ label: 'A', quantity: 3, price: 0.1 }, { label: 'B', quantity: 2, price: 12.5 }] }))).toBe(25.3)
  })
  it('splits paid and unpaid', () => {
    expect(billingTotals([invoice(), invoice({ paidOn: NOW }), invoice({ paidOn: NOW })])).toEqual({ total: 150, paid: 100, unpaid: 50 })
  })
  it('numbers invoices per year and never reuses a number after a deletion', () => {
    expect(nextInvoiceNumber([], NOW)).toBe('2026-001')
    expect(nextInvoiceNumber([invoice({ number: '2026-007' }), invoice({ number: '2025-090' })], NOW)).toBe('2026-008')
  })
  it('is overdue after 30 days, unless paid', () => {
    expect(isOverdue(invoice({ date: addDays(NOW, -30) }), NOW)).toBe(false)
    expect(isOverdue(invoice({ date: addDays(NOW, -31) }), NOW)).toBe(true)
    expect(isOverdue(invoice({ date: '2026-01-01', paidOn: NOW }), NOW)).toBe(false)
  })
  it('counts revenue in the month of payment', () => {
    expect(monthlyRevenue([invoice({ date: '2026-11-30', paidOn: '2026-12-01' })], NOW, 2)).toEqual([{ month: '2026-11', value: 0 }, { month: '2026-12', value: 50 }])
  })
})

describe('lists', () => {
  it('searches without accents, any word order', () => {
    expect(matches('Leïla Chaabane', 'chaa leila')).toBe(true)
    expect(matches('Leïla Chaabane', 'leila x')).toBe(false)
  })
  it('sorts numbers and French text, without changing the input', () => {
    const rows = ['Zoé', 'élodie', 'Eva']
    expect(sortBy(rows, (r) => r, false)).toEqual(['élodie', 'Eva', 'Zoé'])
    expect(rows[0]).toBe('Zoé')
    expect(sortBy([10, 9, 100], (n) => n, true)).toEqual([100, 10, 9])
  })
  it('stays on an existing page', () => {
    expect(paginate([1, 2, 3], 9, 2)).toEqual({ rows: [3], page: 2, pages: 2 })
    expect(paginate([], 1, 2)).toEqual({ rows: [], page: 1, pages: 1 })
  })
})

describe('demonstration data', () => {
  it.each(['2026-12-17', '2026-12-20', '2027-01-01', '2028-02-29'])('is consistent on %s', (now) => {
    const c = seed(now)
    expect(c).toEqual(seed(now))
    const ids = new Set(c.patients.map((p) => p.id))
    expect(c.appointments.filter((a) => a.date === now).length).toBeGreaterThan(2)
    expect(c.appointments.filter((a) => findConflict(a, c.appointments))).toEqual([])
    expect([...c.appointments, ...c.records, ...c.invoices].every((r) => ids.has(r.patientId))).toBe(true)
    expect(new Set(c.invoices.map((i) => i.number)).size).toBe(c.invoices.length)
    expect(c.invoices.every((i) => !i.paidOn || (i.paidOn >= i.date && i.paidOn <= now))).toBe(true)
    expect(c.records.every((r) => r.date <= now)).toBe(true)
    expect(visibleTo('patient', c).appointments.some((a) => a.status === 'planned' && a.date >= now)).toBe(true)
  })
  it('deletes everything that belongs to a patient', () => {
    const c = withoutPatient(seed(NOW), DEMO_PATIENT_ID)
    expect(JSON.stringify(c)).not.toContain(`"${DEMO_PATIENT_ID}"`)
  })
})

describe('storage', () => {
  beforeEach(() => localStorage.clear())
  it('restores what it saved', () => {
    const c = seed(NOW)
    expect(saveClinic(c)).toBe(true)
    expect(loadClinic()).toEqual(c)
  })
  it('converts data from version 1', () => {
    localStorage.setItem('medicare_demo_v1', JSON.stringify({
      patients: [{ id: 'p1', name: 'Salma Trabelsi (fictif)', birthDate: '1988-04-12', phone: '', note: 'n' }],
      appointments: [{ id: 'a1', patientId: 'p1', date: NOW, time: '09:00', reason: 'r', status: 'terminé' }],
      records: [],
      invoices: [{ id: 'i1', patientId: 'p1', date: NOW, label: 'Consultation', amount: 40, paid: true }],
    }))
    const c = loadClinic()!
    expect(c.patients[0].name).toBe('Salma Trabelsi')
    expect(c.appointments[0]).toMatchObject({ status: 'done', duration: 30 })
    expect(c.invoices[0]).toMatchObject({ number: '2026-001', paidOn: NOW, lines: [{ label: 'Consultation', quantity: 1, price: 40 }] })
  })
  it('survives damaged data and drops broken rows', () => {
    localStorage.setItem(KEY, '{oops')
    expect(loadClinic()).toBeNull()
    for (const bad of [null, 5, [], {}, { patients: 'x' }]) expect(parseClinic(bad)).toBeNull()
    const c = parseClinic({ patients: [null, { id: 'p', name: 'A', birthDate: '2000-01-01' }, { id: 'q', name: 'B', birthDate: 'x' }], appointments: [{ id: 'a', patientId: 'ghost', date: NOW, time: '10:00' }], invoices: [{ id: 'i', patientId: 'p', date: NOW, lines: [{ label: 'x', quantity: 1, price: -5 }] }] })!
    expect(c).toEqual({ patients: [expect.objectContaining({ id: 'p' })], appointments: [], records: [], invoices: [] })
  })
  it('reports a refusal instead of crashing', () => {
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('quota') })
    expect(saveClinic(seed(NOW))).toBe(false)
    spy.mockRestore()
  })
})
