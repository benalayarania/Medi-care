/** Fictitious demonstration data, generated around today's date. Always the same for a given day. */

import { addDays, toDate, toTime } from './dates'
import { nextInvoiceNumber } from './rules'
import { DEMO_PATIENT_ID, type Appointment, type Clinic, type Invoice, type MedicalRecord, type Patient } from './types'

const PEOPLE: [name: string, birth: string, allergies?: string, note?: string][] = [
  ['Salma Trabelsi', '1988-04-12', 'Pénicilline'],
  ['Karim Jebali', '1975-11-03', '', 'Suivi lombalgie'],
  ['Yasmine Gharbi', '2001-07-25'],
  ['Hédi Mansour', '1954-02-18', 'Aspirine', 'Hypertension'],
  ['Nour Ayari', '2016-09-30', 'Arachides', 'Accompagnée par sa mère'],
  ['Mehdi Bouzid', '1992-12-08'],
  ['Leïla Chaabane', '1967-05-21', '', 'Diabète de type 2'],
  ['Sami Khelifi', '1983-08-14'],
  ['Amira Ben Romdhane', '1995-03-02'],
  ['Tarek Zouari', '1948-10-27', 'Iode', 'Audition réduite'],
  ['Ines Hamdi', '1990-06-19'],
  ['Walid Sassi', '1979-01-11'],
  ['Mouna Ferjani', '1986-11-24', 'Latex'],
  ['Adam Kallel', '2019-04-05'],
  ['Rim Oueslati', '1998-02-13'],
  ['Fethi Marzouki', '1961-07-07', '', 'Asthme'],
  ['Dorra Gueddiche', '1972-09-16'],
  ['Bilel Haddad', '1989-05-29', 'Sulfamides'],
]
const VISITS: [reason: string, diagnosis: string, prescription: string, price: number][] = [
  ['Consultation de contrôle', 'État général satisfaisant', 'Aucun traitement', 50],
  ['Douleurs lombaires', 'Lombalgie commune', 'Paracétamol 1 g si douleur, activité douce', 50],
  ['Toux et fièvre', 'Infection virale des voies respiratoires', 'Repos, hydratation, paracétamol si fièvre', 50],
  ['Renouvellement d’ordonnance', 'Traitement bien toléré', 'Traitement habituel, 3 mois', 40],
  ['Bilan annuel', 'Bilan sans anomalie', 'Contrôle dans un an', 70],
  ['Maux de tête', 'Céphalées de tension', 'Paracétamol si besoin, limiter les écrans', 50],
  ['Vaccination', 'Rappel effectué', 'Surveillance 15 minutes', 35],
]

/** Small repeatable random generator (mulberry32). */
function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32
  }
}

export function seed(now: string): Clinic {
  const next = random(20)
  const pick = (n: number) => Math.floor(next() * n)
  const patients: Patient[] = PEOPLE.map(([name, birthDate, allergies = '', note = ''], i) => ({
    id: `p_demo${i + 1}`, name, birthDate, allergies, note,
    phone: `20 000 ${String(i + 1).padStart(3, '0')}`, email: `patient${i + 1}@exemple.test`,
  }))
  const appointments: Appointment[] = []
  const records: MedicalRecord[] = []
  const invoices: Invoice[] = []

  let turn = 0
  for (let offset = -170; offset <= 12; offset++) {
    const date = addDays(now, offset)
    const day = toDate(date).getDay()
    if (day === 0 && offset !== 0) continue
    // Busier around today, so the agenda has something to show.
    const count = offset === 0 ? 5 : offset > -8 ? 2 + pick(3) : next() < 0.45 ? 1 : 0
    let start = 8 * 60 + 30 + pick(3) * 30
    const seen = new Set<number>()
    for (let n = 0; n < count; n++) {
      // Patients take turns, at most once a day. The demo patient always has a visit today.
      let patient = offset === 0 && n === 2 ? 0 : (turn++ * 7) % patients.length
      while (seen.has(patient) || (offset === 0 && n !== 2 && patient === 0)) patient = (patient + 1) % patients.length
      seen.add(patient)
      const [reason, diagnosis, prescription, price] = VISITS[pick(VISITS.length)]
      const duration = [15, 30, 30, 45][pick(4)]
      const id = `${offset + 170}_${n}`
      const patientId = patients[patient].id
      const past = offset < 0 || (offset === 0 && n === 0)
      const status = next() < 0.08 && offset !== 0 ? 'cancelled' : past ? 'done' : 'planned'
      appointments.push({ id: `a_${id}`, patientId, date, time: toTime(start), duration, reason, status })
      start += duration + 15 + pick(5) * 15
      if (status !== 'done') continue
      records.push({ id: `r_${id}`, patientId, date, diagnosis, prescription, note: '' })
      const late = next() < (offset > -25 ? 0.45 : 0.06)
      const paidOn = late ? null : [date, addDays(date, pick(6))].filter((d) => d <= now).pop()!
      invoices.push({ id: `i_${id}`, number: nextInvoiceNumber(invoices, date), patientId, date, paidOn, lines: [{ label: reason, quantity: 1, price }] })
    }
  }
  // The patient role always has something to look at.
  if (!appointments.some((a) => a.patientId === DEMO_PATIENT_ID && a.date > now && a.status === 'planned')) {
    const date = [8, 9].map((d) => addDays(now, d)).find((d) => toDate(d).getDay() !== 0)!
    appointments.push({ id: 'a_next', patientId: DEMO_PATIENT_ID, date, time: '17:00', duration: 30, reason: 'Consultation de contrôle', status: 'planned' })
  }
  return { patients, appointments, records, invoices }
}
