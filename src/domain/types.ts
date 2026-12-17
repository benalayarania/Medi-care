export type Role = 'doctor' | 'secretary' | 'patient'
export type Status = 'planned' | 'done' | 'cancelled'

export interface Patient {
  id: string
  name: string
  birthDate: string
  phone: string
  email: string
  allergies: string
  note: string
}

export interface Appointment {
  id: string
  patientId: string
  date: string
  time: string
  /** Minutes. */
  duration: number
  reason: string
  status: Status
}

export interface MedicalRecord {
  id: string
  patientId: string
  date: string
  diagnosis: string
  prescription: string
  note: string
}

export interface InvoiceLine {
  label: string
  quantity: number
  price: number
}

export interface Invoice {
  id: string
  number: string
  patientId: string
  date: string
  lines: InvoiceLine[]
  /** Payment date, or null while unpaid. */
  paidOn: string | null
}

export interface Clinic {
  patients: Patient[]
  appointments: Appointment[]
  records: MedicalRecord[]
  invoices: Invoice[]
}

/** The "patient" demo role sees only this fictitious person's data. */
export const DEMO_PATIENT_ID = 'p_demo1'

export const STATUS_LABEL: Record<Status, string> = { planned: 'Prévu', done: 'Terminé', cancelled: 'Annulé' }
export const ROLE_LABEL: Record<Role, string> = { doctor: 'Médecin', secretary: 'Secrétaire', patient: 'Patient' }
