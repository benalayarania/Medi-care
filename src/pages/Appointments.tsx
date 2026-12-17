import { CalendarPlus, ChevronLeft, ChevronRight, Pencil } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { addDays, formatDate, formatDay, formatLongDate, toMinutes, today, toTime, weekStart } from '../domain/dates'
import { OPENING, byDateTime } from '../domain/rules'
import type { Appointment, Status } from '../domain/types'
import { useStore } from '../store/store'
import { DataTable, Empty, PageHead, Segmented, StatusBadge } from '../ui/kit'
import { AppointmentForm } from './forms'

type Dialog = { appointment?: Appointment; defaults?: Partial<Appointment> } | null

export default function Appointments() {
  const { data, can } = useStore()
  const [view, setView] = useState<'week' | 'list'>('week')
  const [dialog, setDialog] = useState<Dialog>(null)
  const editable = can('appointments')
  return (
    <>
      <PageHead title="Rendez-vous">
        <Segmented label="Affichage" options={[['week', 'Semaine'], ['list', 'Liste']]} value={view} onChange={setView} />
        {editable && <button type="button" className="btn primary" onClick={() => setDialog({})}><CalendarPlus aria-hidden />Nouveau rendez-vous</button>}
      </PageHead>
      {view === 'week' ? <Week appointments={data.appointments} editable={editable} open={setDialog} /> : <List editable={editable} open={setDialog} />}
      {dialog && <AppointmentForm {...dialog} onClose={() => setDialog(null)} />}
    </>
  )
}

const HOUR = 84 // pixels: enough for two lines in half an hour
const hours = Array.from({ length: (OPENING.to - OPENING.from) / 60 }, (_, i) => OPENING.from + i * 60)

function Week({ appointments, editable, open }: { appointments: Appointment[]; editable: boolean; open: (d: Dialog) => void }) {
  const { data } = useStore()
  const now = today()
  const [monday, setMonday] = useState(() => weekStart(now))
  const days = Array.from({ length: 6 }, (_, i) => addDays(monday, i))
  // On narrow screens, start on today instead of Monday.
  const scroller = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const day = scroller.current?.querySelector<HTMLElement>('[data-today]')
    if (day) scroller.current!.scrollLeft = day.offsetLeft - 56
  }, [])
  const name = (id: string) => data.patients.find((p) => p.id === id)?.name ?? 'Patient supprimé'
  return (
    <section className="panel week">
      <div className="toolbar">
        <h2 aria-live="polite">{formatDate(days[0])} – {formatDate(days[5])}</h2>
        <div className="week-nav">
          <button type="button" className="icon-btn" onClick={() => setMonday(addDays(monday, -7))} aria-label="Semaine précédente"><ChevronLeft aria-hidden /></button>
          <button type="button" className="btn small" onClick={() => setMonday(weekStart(now))} disabled={monday === weekStart(now)}>Cette semaine</button>
          <button type="button" className="icon-btn" onClick={() => setMonday(addDays(monday, 7))} aria-label="Semaine suivante"><ChevronRight aria-hidden /></button>
        </div>
      </div>
      <div className="week-scroll" ref={scroller} tabIndex={0} role="region" aria-label="Agenda de la semaine">
        <div className="week-grid" style={{ '--hour': `${HOUR}px`, '--hours': hours.length } as React.CSSProperties}>
          <div className="week-hours" aria-hidden="true">{hours.map((h) => <span key={h}>{toTime(h)}</span>)}</div>
          {days.map((day) => (
            <section key={day} className="week-day" data-today={day === now || undefined} aria-label={formatLongDate(day)}>
              <h3>{formatDay(day)}</h3>
              <div className="slots">
                {editable && hours.map((h) => (
                  <button key={h} type="button" className="slot" style={{ top: ((h - OPENING.from) / 60) * HOUR }} tabIndex={-1} aria-label={`Ajouter le ${formatLongDate(day)} à ${toTime(h)}`} onClick={() => open({ defaults: { date: day, time: toTime(h) } })} />
                ))}
                {appointments.filter((a) => a.date === day && a.status !== 'cancelled').sort(byDateTime).map((a) => (
                  <button
                    key={a.id} type="button" className={`event ${a.status}`} data-short={a.duration < 30 || undefined} disabled={!editable} onClick={() => open({ appointment: a })}
                    style={{ top: ((toMinutes(a.time) - OPENING.from) / 60) * HOUR, height: (a.duration / 60) * HOUR - 3 }}
                  >
                    <b>{a.time} {name(a.patientId)}</b><span>{a.reason}</span>
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
      {editable && <p className="hint">Cliquez sur un créneau vide pour planifier, ou sur un rendez-vous pour le modifier.</p>}
    </section>
  )
}

function List({ editable, open }: { editable: boolean; open: (d: Dialog) => void }) {
  const { data, save } = useStore()
  const [status, setStatus] = useState<Status | 'all'>('all')
  const name = (a: Appointment) => data.patients.find((p) => p.id === a.patientId)?.name ?? 'Patient supprimé'
  const rows = status === 'all' ? data.appointments : data.appointments.filter((a) => a.status === status)
  return (
    <DataTable
      key={status} caption="Rendez-vous" rows={rows} searchLabel="Patient ou motif" searchText={(a) => `${name(a)} ${a.reason}`} initialSort={['date', true]}
      empty={<Empty title="Aucun rendez-vous avec ce statut." />}
      filters={<Segmented label="Statut" value={status} onChange={setStatus} options={[['all', 'Tous'], ['planned', 'Prévus'], ['done', 'Terminés'], ['cancelled', 'Annulés']]} />}
      columns={[
        { key: 'date', label: 'Date', sort: (a) => a.date + a.time, render: (a) => `${formatDate(a.date)}, ${a.time}` },
        { key: 'patient', label: 'Patient', sort: name, render: name },
        { key: 'reason', label: 'Motif', sort: (a) => a.reason, render: (a) => a.reason },
        { key: 'duration', label: 'Durée', sort: (a) => a.duration, render: (a) => `${a.duration} min` },
        { key: 'status', label: 'Statut', sort: (a) => a.status, render: (a) => <StatusBadge status={a.status} /> },
      ]}
      actions={editable ? (a) => <>
        {a.status === 'planned' && <button type="button" className="btn small" onClick={() => save('appointments', { ...a, status: 'done' }, 'Rendez-vous terminé.')}>Terminer</button>}
        {a.status === 'planned' && <button type="button" className="btn small" onClick={() => save('appointments', { ...a, status: 'cancelled' }, 'Rendez-vous annulé.')}>Annuler</button>}
        <button type="button" className="icon-btn" onClick={() => open({ appointment: a })} aria-label={`Modifier le rendez-vous de ${name(a)}`}><Pencil aria-hidden /></button>
      </> : undefined}
    />
  )
}
