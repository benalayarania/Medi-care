import { ArrowRight, CalendarPlus, Check } from 'lucide-react'
import { useState } from 'react'
import { formatDate, formatLongDate, formatMonth, today } from '../domain/dates'
import { billingTotals, byDateTime, formatMoney, invoiceTotal, isOverdue, monthlyRevenue } from '../domain/rules'
import type { Appointment, Patient } from '../domain/types'
import { useStore } from '../store/store'
import { Avatar, Columns, Empty, PageHead, StatusBadge } from '../ui/kit'
import { AppointmentForm } from './forms'

export default function Dashboard() {
  return useStore().role === 'patient' ? <PatientHome /> : <ClinicHome />
}

const nameOf = (patients: Patient[], id: string) => patients.find((p) => p.id === id)?.name ?? 'Patient supprimé'

function Stat({ label, value, note, href }: { label: string; value: string | number; note: string; href: string }) {
  return (
    <a className="stat" href={href}>
      <span>{label}</span>
      <strong>{value}</strong>
      <small>{note}</small>
    </a>
  )
}

function ClinicHome() {
  const { data, save } = useStore()
  const [adding, setAdding] = useState(false)
  const now = today()
  const active = data.appointments.filter((a) => a.status !== 'cancelled').sort(byDateTime)
  const todays = active.filter((a) => a.date === now)
  const left = todays.filter((a) => a.status === 'planned')
  const revenue = monthlyRevenue(data.invoices, now)
  const [previous, current] = revenue.slice(-2)
  const { unpaid } = billingTotals(data.invoices)
  const overdue = data.invoices.filter((i) => isOverdue(i, now)).sort((a, b) => a.date.localeCompare(b.date))
  const upcoming = active.filter((a) => a.date > now && a.status === 'planned')
  const finish = (a: Appointment) => save('appointments', { ...a, status: 'done' }, 'Rendez-vous terminé.')

  return (
    <>
      <PageHead title="Tableau de bord" text={formatLongDate(now)}>
        <button type="button" className="btn primary" onClick={() => setAdding(true)}><CalendarPlus aria-hidden />Nouveau rendez-vous</button>
      </PageHead>
      <div className="stats">
        <Stat label="Rendez-vous aujourd’hui" value={todays.length} note={left.length ? `${left.length} à venir` : 'Journée terminée'} href="#/rendez-vous" />
        <Stat label="Patients" value={data.patients.length} note={`${upcoming.length} rendez-vous à venir`} href="#/patients" />
        <Stat label="Encaissé ce mois" value={formatMoney(current.value)} note={`${formatMoney(previous.value)} le mois dernier`} href="#/facturation" />
        <Stat label="Impayé" value={formatMoney(unpaid)} note={overdue.length ? `${overdue.length} ${overdue.length > 1 ? 'factures' : 'facture'} de plus de 30 jours` : 'Aucun retard'} href="#/facturation" />
      </div>
      <div className="dash">
        <section className="panel agenda-today">
          <h2>Aujourd’hui</h2>
          {todays.length ? (
            <ol className="day-list">
              {todays.map((a) => (
                <li key={a.id} data-next={a === left[0] || undefined}>
                  <time>{a.time}</time>
                  <div><a href={`#/patients/${a.patientId}`}>{nameOf(data.patients, a.patientId)}</a><small>{a.reason}, {a.duration} min</small></div>
                  {a.status === 'planned'
                    ? <button type="button" className="btn small" onClick={() => finish(a)} aria-label={`Terminer le rendez-vous de ${nameOf(data.patients, a.patientId)}`}><Check aria-hidden />Terminer</button>
                    : <StatusBadge status={a.status} />}
                </li>
              ))}
            </ol>
          ) : <Empty title="Aucun rendez-vous aujourd’hui." />}
        </section>
        <section className="panel">
          <h2>Encaissements par mois</h2>
          <Columns title="Encaissements par mois" data={revenue.map((r) => ({ label: formatMonth(r.month), value: r.value }))} format={formatMoney} />
        </section>
        <section className="panel">
          <h2>Prochains jours</h2>
          {upcoming.length ? (
            <ul className="plain-list">
              {upcoming.slice(0, 5).map((a) => (
                <li key={a.id}><Avatar name={nameOf(data.patients, a.patientId)} /><div><a href={`#/patients/${a.patientId}`}>{nameOf(data.patients, a.patientId)}</a><small>{a.reason}</small></div><span>{formatDate(a.date)}, {a.time}</span></li>
              ))}
            </ul>
          ) : <Empty title="Rien de prévu pour le moment." />}
        </section>
        <section className="panel">
          <h2>Factures en retard</h2>
          {overdue.length ? (
            <ul className="plain-list">
              {overdue.slice(0, 5).map((i) => (
                <li key={i.id}><div><a href={`#/patients/${i.patientId}`}>{nameOf(data.patients, i.patientId)}</a><small>Facture {i.number}, {formatDate(i.date)}</small></div><b>{formatMoney(invoiceTotal(i))}</b></li>
              ))}
            </ul>
          ) : <Empty title="Aucune facture de plus de 30 jours." />}
          {overdue.length > 0 && <a className="more" href="#/facturation">Voir la facturation<ArrowRight aria-hidden /></a>}
        </section>
      </div>
      {adding && <AppointmentForm onClose={() => setAdding(false)} />}
    </>
  )
}

function PatientHome() {
  const { data } = useStore()
  const now = today()
  const me = data.patients[0]
  if (!me) return <><PageHead title="Mon espace" /><section className="panel"><Empty title="La fiche de démonstration du patient a été supprimée. Réinitialisez les données pour la retrouver." /></section></>
  const next = data.appointments.filter((a) => a.status === 'planned' && a.date >= now).sort(byDateTime)
  const last = [...data.records].sort((a, b) => b.date.localeCompare(a.date))[0]
  const unpaid = data.invoices.filter((i) => !i.paidOn)
  return (
    <>
      <PageHead title={`Bonjour ${me.name.split(' ')[0]}`} text="Vos rendez-vous, consultations et factures." />
      <div className="dash">
        <section className="panel">
          <h2>Prochain rendez-vous</h2>
          {next[0] ? <p className="big-line"><strong>{formatLongDate(next[0].date)}, {next[0].time}</strong><span>{next[0].reason}, {next[0].duration} minutes</span></p> : <Empty title="Aucun rendez-vous prévu." />}
        </section>
        <section className="panel">
          <h2>Dernière consultation</h2>
          {last ? <p className="big-line"><strong>{last.diagnosis}</strong><span>{formatDate(last.date)}</span><span>{last.prescription}</span></p> : <Empty title="Aucune consultation enregistrée." />}
        </section>
        <section className="panel">
          <h2>À régler</h2>
          <p className="big-line"><strong>{formatMoney(billingTotals(unpaid).total)}</strong><span>{unpaid.length ? `${unpaid.length} ${unpaid.length > 1 ? 'factures' : 'facture'}, à régler au cabinet` : 'Toutes vos factures sont réglées.'}</span></p>
        </section>
      </div>
    </>
  )
}
