import { Plus, Trash2 } from 'lucide-react'
import { today } from '../domain/dates'
import { DURATIONS, firstFreeTime, formatMoney, invoiceTotal, nextInvoiceNumber, validateAppointment, validateInvoice, validatePatient, validateRecord } from '../domain/rules'
import { sortBy } from '../domain/table'
import type { Appointment, Invoice, InvoiceLine, MedicalRecord, Patient } from '../domain/types'
import { useForm } from '../lib/useForm'
import { newId, useStore } from '../store/store'
import { Field, Modal } from '../ui/kit'

function PatientOptions() {
  const { data } = useStore()
  return (
    <>
      <option value="">Choisir un patient</option>
      {sortBy(data.patients, (p) => p.name, false).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
    </>
  )
}

function Actions({ onClose, label }: { onClose: () => void; label: string }) {
  return (
    <div className="form-actions">
      <button type="button" className="btn" onClick={onClose}>Annuler</button>
      <button type="submit" className="btn primary">{label}</button>
    </div>
  )
}

export function PatientForm({ patient, onClose }: { patient?: Patient; onClose: () => void }) {
  const { save } = useStore()
  const initial: Patient = patient ?? { id: newId('p'), name: '', birthDate: '', phone: '', email: '', allergies: '', note: '' }
  const { bind, errors, formProps } = useForm(initial, (p) => validatePatient(p, today()), (p) => {
    save('patients', { ...p, name: p.name.trim() }, patient ? 'Fiche du patient modifiée.' : 'Patient ajouté.')
    onClose()
  })
  return (
    <Modal title={patient ? 'Modifier le patient' : 'Nouveau patient'} onClose={onClose}>
      <form {...formProps} className="form">
        <Field label="Nom complet" error={errors.name} wide>{(p) => <input {...p} {...bind('name')} maxLength={80} autoFocus />}</Field>
        <Field label="Date de naissance" error={errors.birthDate}>{(p) => <input {...p} {...bind('birthDate')} type="date" max={today()} />}</Field>
        <Field label="Téléphone (facultatif)" error={errors.phone}>{(p) => <input {...p} {...bind('phone')} type="tel" maxLength={20} />}</Field>
        <Field label="E-mail (facultatif)" error={errors.email} wide>{(p) => <input {...p} {...bind('email')} type="email" maxLength={120} />}</Field>
        <Field label="Allergies (facultatif)" wide>{(p) => <input {...p} {...bind('allergies')} maxLength={160} />}</Field>
        <Field label="Remarque (facultatif)" wide>{(p) => <textarea {...p} {...bind('note')} rows={2} maxLength={400} />}</Field>
        <Actions onClose={onClose} label={patient ? 'Enregistrer' : 'Ajouter le patient'} />
      </form>
    </Modal>
  )
}

export function AppointmentForm({ appointment, defaults, onClose }: { appointment?: Appointment; defaults?: Partial<Appointment>; onClose: () => void }) {
  const { save, data } = useStore()
  const date = defaults?.date ?? today()
  const initial: Appointment = appointment ?? {
    id: newId('a'), patientId: '', duration: 30, reason: '', status: 'planned', ...defaults, date,
    time: defaults?.time ?? firstFreeTime(date, 30, data.appointments),
  }
  const { bind, errors, formProps, values } = useForm(initial, (a) => validateAppointment(a, data.appointments), (a) => {
    save('appointments', { ...a, reason: a.reason.trim() }, appointment ? 'Rendez-vous modifié.' : 'Rendez-vous planifié.')
    onClose()
  })
  const free = firstFreeTime(values.date, values.duration, data.appointments.filter((a) => a.id !== values.id))
  return (
    <Modal title={appointment ? 'Modifier le rendez-vous' : 'Nouveau rendez-vous'} onClose={onClose}>
      <form {...formProps} className="form">
        <Field label="Patient" error={errors.patientId} wide>{(p) => <select {...p} {...bind('patientId')}><PatientOptions /></select>}</Field>
        <Field label="Motif" error={errors.reason} wide>{(p) => <input {...p} {...bind('reason')} maxLength={120} />}</Field>
        <Field label="Date" error={errors.date}>{(p) => <input {...p} {...bind('date')} type="date" />}</Field>
        <Field label="Heure" error={errors.time} hint={free ? `Premier créneau libre : ${free}` : 'Aucun créneau libre ce jour-là.'}>{(p) => <input {...p} {...bind('time')} type="time" step={300} />}</Field>
        <Field label="Durée">{(p) => <select {...p} {...bind('duration')}>{[...new Set([...DURATIONS, values.duration])].map((d) => <option key={d} value={d}>{d} minutes</option>)}</select>}</Field>
        <Field label="Statut">{(p) => <select {...p} {...bind('status')}><option value="planned">Prévu</option><option value="done">Terminé</option><option value="cancelled">Annulé</option></select>}</Field>
        <Actions onClose={onClose} label={appointment ? 'Enregistrer' : 'Planifier'} />
      </form>
    </Modal>
  )
}

export function RecordForm({ record, patientId = '', onClose }: { record?: MedicalRecord; patientId?: string; onClose: () => void }) {
  const { save, data } = useStore()
  const initial: MedicalRecord = record ?? { id: newId('r'), patientId, date: today(), diagnosis: '', prescription: '', note: '' }
  const { bind, errors, formProps, values } = useForm(initial, (r) => validateRecord(r, today()), (r) => {
    save('records', r, record ? 'Consultation modifiée.' : 'Consultation enregistrée.')
    onClose()
  })
  const allergies = data.patients.find((p) => p.id === values.patientId)?.allergies
  return (
    <Modal title={record ? 'Modifier la consultation' : 'Nouvelle consultation'} onClose={onClose}>
      <form {...formProps} className="form">
        <Field label="Patient" error={errors.patientId}>{(p) => <select {...p} {...bind('patientId')}><PatientOptions /></select>}</Field>
        <Field label="Date" error={errors.date}>{(p) => <input {...p} {...bind('date')} type="date" max={today()} />}</Field>
        {allergies && <p className="alert wide" role="status"><b>Allergies :</b> {allergies}</p>}
        <Field label="Diagnostic" error={errors.diagnosis} wide>{(p) => <input {...p} {...bind('diagnosis')} maxLength={200} />}</Field>
        <Field label="Prescription (facultatif)" wide>{(p) => <textarea {...p} {...bind('prescription')} rows={3} maxLength={800} />}</Field>
        <Field label="Observations (facultatif)" wide>{(p) => <textarea {...p} {...bind('note')} rows={3} maxLength={1500} />}</Field>
        <Actions onClose={onClose} label="Enregistrer" />
      </form>
    </Modal>
  )
}

export function InvoiceForm({ invoice, patientId = '', onClose }: { invoice?: Invoice; patientId?: string; onClose: () => void }) {
  const { save, data } = useStore()
  const initial: Invoice = invoice ?? { id: newId('i'), number: '', patientId, date: today(), paidOn: null, lines: [{ label: 'Consultation', quantity: 1, price: 50 }] }
  const { bind, errors, formProps, values, set } = useForm(initial, validateInvoice, (i) => {
    save('invoices', { ...i, number: i.number || nextInvoiceNumber(data.invoices, i.date) }, invoice ? 'Facture modifiée.' : 'Facture créée.')
    onClose()
  })
  const setLine = (index: number, patch: Partial<InvoiceLine>) => set({ lines: values.lines.map((l, i) => (i === index ? { ...l, ...patch } : l)) })
  const total = invoiceTotal(values)
  return (
    <Modal title={invoice ? `Modifier la facture ${invoice.number}` : 'Nouvelle facture'} onClose={onClose}>
      <form {...formProps} className="form">
        <Field label="Patient" error={errors.patientId}>{(p) => <select {...p} {...bind('patientId')}><PatientOptions /></select>}</Field>
        <Field label="Date" error={errors.date}>{(p) => <input {...p} {...bind('date')} type="date" />}</Field>
        <fieldset className="lines wide" aria-describedby={errors.lines ? 'lines-error' : undefined}>
          <legend>Prestations</legend>
          {values.lines.map((line, i) => (
            <div className="line" key={i}>
              <input name={`lines.${i}`} aria-label={`Libellé, ligne ${i + 1}`} value={line.label} maxLength={100} onChange={(e) => setLine(i, { label: e.target.value })} />
              <input type="number" min={1} step={1} aria-label={`Quantité, ligne ${i + 1}`} value={line.quantity || ''} onChange={(e) => setLine(i, { quantity: Number(e.target.value) })} />
              <input type="number" min={0} step="any" inputMode="decimal" aria-label={`Prix en TND, ligne ${i + 1}`} value={line.price || ''} onChange={(e) => setLine(i, { price: Number(e.target.value) })} />
              <button type="button" className="icon-btn" disabled={values.lines.length === 1} onClick={() => set({ lines: values.lines.filter((_, n) => n !== i) })} aria-label={`Supprimer la ligne ${i + 1}`}><Trash2 aria-hidden /></button>
            </div>
          ))}
          {errors.lines && <p id="lines-error" className="error">{errors.lines}</p>}
          <div className="lines-foot">
            <button type="button" className="btn small" onClick={() => set({ lines: [...values.lines, { label: '', quantity: 1, price: 0 }] })}><Plus aria-hidden />Ajouter une ligne</button>
            <strong>Total : {formatMoney(Number.isFinite(total) ? total : 0)}</strong>
          </div>
        </fieldset>
        <Actions onClose={onClose} label={invoice ? 'Enregistrer' : 'Créer la facture'} />
      </form>
    </Modal>
  )
}
