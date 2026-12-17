import { ArrowLeft, CalendarPlus, FilePlus2, Pencil, ReceiptText, Trash2, UserPlus } from 'lucide-react'
import { useState } from 'react'
import { age, formatDate, today } from '../domain/dates'
import { billingTotals, byDateTime, canRead, formatMoney, invoiceTotal } from '../domain/rules'
import type { Patient } from '../domain/types'
import { navigate } from '../lib/router'
import { useStore } from '../store/store'
import { Avatar, Confirm, DataTable, Empty, PageHead, StatusBadge } from '../ui/kit'
import { AppointmentForm, InvoiceForm, PatientForm, RecordForm } from './forms'

export function Patients() {
  const { data, can } = useStore()
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<Patient | null>(null)
  const now = today()
  const lastVisit = new Map<string, string>()
  for (const a of data.appointments) if (a.status === 'done' && a.date > (lastVisit.get(a.patientId) ?? '')) lastVisit.set(a.patientId, a.date)
  return (
    <>
      <PageHead title="Patients" text={`${data.patients.length} fiches`}>
        {can('patients') && <button type="button" className="btn primary" onClick={() => setAdding(true)}><UserPlus aria-hidden />Nouveau patient</button>}
      </PageHead>
      <DataTable
        caption="Patients" rows={data.patients} searchLabel="Nom, téléphone, e-mail, allergie" initialSort={['name', false]}
        searchText={(p) => `${p.name} ${p.phone} ${p.email} ${p.allergies} ${p.note}`}
        empty={<Empty title="Aucun patient pour le moment.">{can('patients') && <button type="button" className="btn" onClick={() => setAdding(true)}>Ajouter un patient</button>}</Empty>}
        columns={[
          { key: 'name', label: 'Patient', sort: (p) => p.name, render: (p) => <a className="who" href={`#/patients/${p.id}`}><Avatar name={p.name} />{p.name}</a> },
          { key: 'age', label: 'Âge', sort: (p) => age(p.birthDate, now), render: (p) => `${age(p.birthDate, now)} ans` },
          { key: 'phone', label: 'Téléphone', render: (p) => p.phone || '–' },
          { key: 'allergies', label: 'Allergies', sort: (p) => p.allergies || 'zzz', render: (p) => (p.allergies ? <span className="badge warn">{p.allergies}</span> : '–') },
          { key: 'last', label: 'Dernière visite', sort: (p) => lastVisit.get(p.id) ?? '', render: (p) => (lastVisit.has(p.id) ? formatDate(lastVisit.get(p.id)!) : '–') },
        ]}
        actions={can('patients') ? (p) => <button type="button" className="icon-btn" onClick={() => setEditing(p)} aria-label={`Modifier ${p.name}`}><Pencil aria-hidden /></button> : undefined}
      />
      {adding && <PatientForm onClose={() => setAdding(false)} />}
      {editing && <PatientForm patient={editing} onClose={() => setEditing(null)} />}
    </>
  )
}

type Dialog = 'edit' | 'delete' | 'appointment' | 'record' | 'invoice' | null

export function PatientDetail({ id }: { id: string }) {
  const { data, can, role, remove } = useStore()
  const [dialog, setDialog] = useState<Dialog>(null)
  const close = () => setDialog(null)
  const patient = data.patients.find((p) => p.id === id)
  if (!patient) {
    return <><PageHead title="Patient introuvable" /><section className="panel"><Empty title="Cette fiche n’existe pas ou a été supprimée."><a className="btn" href="#/patients">Retour aux patients</a></Empty></section></>
  }
  const mine = <T extends { patientId: string }>(rows: T[]) => rows.filter((r) => r.patientId === id)
  const appointments = mine(data.appointments).sort((a, b) => byDateTime(b, a))
  const records = mine(data.records).sort((a, b) => b.date.localeCompare(a.date))
  const invoices = mine(data.invoices).sort((a, b) => b.date.localeCompare(a.date))
  const { unpaid } = billingTotals(invoices)
  return (
    <>
      <a className="back" href="#/patients"><ArrowLeft aria-hidden />Patients</a>
      <PageHead title={patient.name} text={`${age(patient.birthDate, today())} ans, né(e) le ${formatDate(patient.birthDate)}`}>
        {can('patients') && <>
          <button type="button" className="btn" onClick={() => setDialog('edit')}><Pencil aria-hidden />Modifier</button>
          <button type="button" className="btn danger-text" onClick={() => setDialog('delete')}><Trash2 aria-hidden />Supprimer</button>
        </>}
      </PageHead>
      {patient.allergies && <p className="alert"><b>Allergies :</b> {patient.allergies}</p>}
      <div className="detail">
        <section className="panel">
          <h2>Coordonnées</h2>
          <dl className="facts">
            <dt>Téléphone</dt><dd>{patient.phone || '–'}</dd>
            <dt>E-mail</dt><dd>{patient.email || '–'}</dd>
            <dt>Remarque</dt><dd>{patient.note || '–'}</dd>
            <dt>Impayé</dt><dd>{formatMoney(unpaid)}</dd>
          </dl>
        </section>
        <section className="panel">
          <div className="panel-head"><h2>Rendez-vous</h2>{can('appointments') && <button type="button" className="btn small" onClick={() => setDialog('appointment')}><CalendarPlus aria-hidden />Planifier</button>}</div>
          {appointments.length ? <ul className="plain-list">{appointments.slice(0, 6).map((a) => <li key={a.id}><div>{a.reason}<small>{formatDate(a.date)}, {a.time}</small></div><StatusBadge status={a.status} /></li>)}</ul> : <Empty title="Aucun rendez-vous." />}
        </section>
        {canRead(role, 'records') && (
          <section className="panel">
            <div className="panel-head"><h2>Consultations</h2>{can('records') && <button type="button" className="btn small" onClick={() => setDialog('record')}><FilePlus2 aria-hidden />Ajouter</button>}</div>
            {records.length ? <ul className="plain-list">{records.slice(0, 6).map((r) => <li key={r.id}><div>{r.diagnosis}<small>{formatDate(r.date)}{r.prescription && ` · ${r.prescription}`}</small></div></li>)}</ul> : <Empty title="Aucune consultation." />}
          </section>
        )}
        <section className="panel">
          <div className="panel-head"><h2>Factures</h2>{can('invoices') && <button type="button" className="btn small" onClick={() => setDialog('invoice')}><ReceiptText aria-hidden />Facturer</button>}</div>
          {invoices.length ? <ul className="plain-list">{invoices.slice(0, 6).map((i) => <li key={i.id}><div>{i.number}<small>{formatDate(i.date)}, {i.paidOn ? 'payée' : 'impayée'}</small></div><b>{formatMoney(invoiceTotal(i))}</b></li>)}</ul> : <Empty title="Aucune facture." />}
        </section>
      </div>
      {dialog === 'edit' && <PatientForm patient={patient} onClose={close} />}
      {dialog === 'appointment' && <AppointmentForm defaults={{ patientId: id }} onClose={close} />}
      {dialog === 'record' && <RecordForm patientId={id} onClose={close} />}
      {dialog === 'invoice' && <InvoiceForm patientId={id} onClose={close} />}
      {dialog === 'delete' && (
        <Confirm
          title={`Supprimer ${patient.name} ?`} action="Supprimer" onClose={close}
          text={`Cela supprime aussi ${appointments.length} rendez-vous, ses consultations et ${invoices.length} ${invoices.length > 1 ? 'factures' : 'facture'}. Vous pourrez annuler pendant quelques secondes.`}
          onConfirm={() => { remove('patients', id, 'Patient supprimé.'); navigate('/patients') }}
        />
      )}
    </>
  )
}
