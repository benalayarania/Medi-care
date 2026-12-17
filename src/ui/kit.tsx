/** Small building blocks shared by every screen. */

import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Search, X } from 'lucide-react'
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { matches, paginate, sortBy, type SortValue } from '../domain/table'
import { STATUS_LABEL, type Status } from '../domain/types'
import { useStore, type Toast } from '../store/store'

/* ------------------------------------------------------------------ form field */
interface ControlProps {
  id: string
  'aria-invalid'?: true
  'aria-describedby'?: string
}
export function Field({ label, error, hint, wide, children }: { label: string; error?: string; hint?: string; wide?: boolean; children: (props: ControlProps) => ReactNode }) {
  const id = useId()
  const note = error ?? hint
  return (
    <div className={`field${wide ? ' wide' : ''}`}>
      <label htmlFor={id}>{label}</label>
      {children({ id, 'aria-invalid': error ? true : undefined, 'aria-describedby': note ? `${id}-note` : undefined })}
      {note && <p id={`${id}-note`} className={error ? 'error' : 'hint'}>{note}</p>}
    </div>
  )
}

/* ---------------------------------------------------------------------- dialog */
export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const id = useId()
  // Layout effect: the dialog closes before it leaves the page, so the browser gives focus back.
  useLayoutEffect(() => {
    const d = dialog.current!
    d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog ref={dialog} className="modal" aria-labelledby={id} onCancel={(e) => { e.preventDefault(); onClose() }}>
      <header>
        <h2 id={id}>{title}</h2>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Fermer"><X aria-hidden /></button>
      </header>
      {children}
    </dialog>
  )
}

export function Confirm({ title, text, action, onConfirm, onClose }: { title: string; text: string; action: string; onConfirm: () => void; onClose: () => void }) {
  return (
    <Modal title={title} onClose={onClose}>
      <p>{text}</p>
      <div className="form-actions">
        <button type="button" className="btn" onClick={onClose} autoFocus>Garder</button>
        <button type="button" className="btn danger" onClick={() => { onConfirm(); onClose() }}>{action}</button>
      </div>
    </Modal>
  )
}

/* ---------------------------------------------------------------------- toasts */
export function Toasts() {
  const { toasts, dismiss } = useStore()
  return (
    <div className="toasts" role="status" aria-live="polite">
      {toasts.map((t) => <ToastItem key={t.id} toast={t} onDone={() => dismiss(t.id)} />)}
    </div>
  )
}
function ToastItem({ toast, onDone }: { toast: Toast; onDone: () => void }) {
  const [held, setHeld] = useState(false)
  const done = useRef(onDone)
  done.current = onDone
  useEffect(() => {
    if (held) return
    const timer = setTimeout(() => done.current(), toast.undo ? 7000 : 5000)
    return () => clearTimeout(timer)
  }, [held, toast.undo])
  return (
    <div className="toast" onMouseEnter={() => setHeld(true)} onMouseLeave={() => setHeld(false)} onFocus={() => setHeld(true)} onBlur={() => setHeld(false)}>
      <span>{toast.text}</span>
      {toast.undo && <button type="button" onClick={() => { toast.undo!(); onDone() }}>Annuler</button>}
      <button type="button" className="icon-btn" onClick={onDone} aria-label="Fermer le message"><X aria-hidden /></button>
    </div>
  )
}

/* ----------------------------------------------------------------- small pieces */
export const StatusBadge = ({ status }: { status: Status }) => <span className={`badge ${status}`}>{STATUS_LABEL[status]}</span>

export function Avatar({ name }: { name: string }) {
  const letters = name.split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('')
  return <span className="avatar" aria-hidden="true">{letters}</span>
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="empty"><p>{title}</p>{children}</div>
}

export function PageHead({ title, text, children }: { title: string; text?: string; children?: ReactNode }) {
  return (
    <header className="page-head">
      <div><h1>{title}</h1>{text && <p>{text}</p>}</div>
      {children && <div className="head-actions">{children}</div>}
    </header>
  )
}

/* ------------------------------------------------------------------- data table */
export interface Column<T> {
  key: string
  label: string
  render: (row: T) => ReactNode
  /** Makes the column sortable. */
  sort?: (row: T) => SortValue
  align?: 'end'
}
interface TableProps<T> {
  caption: string
  rows: T[]
  columns: Column<T>[]
  searchText: (row: T) => string
  searchLabel: string
  initialSort: [key: string, descending: boolean]
  empty: ReactNode
  filters?: ReactNode
  actions?: (row: T) => ReactNode
  pageSize?: number
}

export function DataTable<T extends { id: string }>({ caption, rows, columns, searchText, searchLabel, initialSort, empty, filters, actions, pageSize = 10 }: TableProps<T>) {
  const [query, setQuery] = useState('')
  const [[sortKey, descending], setSort] = useState(initialSort)
  const [wanted, setPage] = useState(1)
  const searchId = useId()

  const found = query.trim() ? rows.filter((r) => matches(searchText(r), query)) : rows
  const value = columns.find((c) => c.key === sortKey)?.sort
  const sorted = value ? sortBy(found, value, descending) : found
  const { rows: shown, page, pages } = paginate(sorted, wanted, pageSize)

  return (
    <section className="panel table-panel">
      <div className="toolbar">
        <div className="search">
          <label htmlFor={searchId} className="sr-only">{searchLabel}</label>
          <Search aria-hidden />
          <input id={searchId} type="search" placeholder={searchLabel} value={query} onChange={(e) => { setQuery(e.target.value); setPage(1) }} />
        </div>
        {filters}
      </div>
      {shown.length === 0 ? (
        query.trim() ? <Empty title={`Aucun résultat pour « ${query.trim()} ».`}><button type="button" className="btn" onClick={() => setQuery('')}>Effacer la recherche</button></Empty> : empty
      ) : (
        <table>
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr>
              {columns.map((c) => (
                <th key={c.key} scope="col" className={c.align} aria-sort={c.sort && c.key === sortKey ? (descending ? 'descending' : 'ascending') : undefined}>
                  {c.sort ? (
                    <button type="button" onClick={() => { setSort([c.key, c.key === sortKey && !descending]); setPage(1) }}>
                      {c.label}{c.key === sortKey && (descending ? <ArrowDown aria-hidden /> : <ArrowUp aria-hidden />)}
                    </button>
                  ) : c.label}
                </th>
              ))}
              {actions && <th scope="col"><span className="sr-only">Actions</span></th>}
            </tr>
          </thead>
          <tbody>
            {shown.map((row) => (
              <tr key={row.id}>
                {columns.map((c) => <td key={c.key} data-label={c.label} className={c.align}>{c.render(row)}</td>)}
                {actions && <td className="row-actions">{actions(row)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <footer className="pager">
        <p aria-live="polite">{found.length} {found.length > 1 ? 'résultats' : 'résultat'}</p>
        {pages > 1 && (
          <nav aria-label={`Pages : ${caption}`}>
            <button type="button" className="icon-btn" disabled={page === 1} onClick={() => setPage(page - 1)} aria-label="Page précédente"><ChevronLeft aria-hidden /></button>
            <span>Page {page} sur {pages}</span>
            <button type="button" className="icon-btn" disabled={page === pages} onClick={() => setPage(page + 1)} aria-label="Page suivante"><ChevronRight aria-hidden /></button>
          </nav>
        )}
      </footer>
    </section>
  )
}

export function Segmented<T extends string>({ label, options, value, onChange }: { label: string; options: [T, string][]; value: T; onChange: (value: T) => void }) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map(([v, text]) => <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)}>{text}</button>)}
    </div>
  )
}

/* ----------------------------------------------------------------------- chart */
/** One series of columns. Values appear on hover and focus, and in a table for everyone. */
export function Columns({ title, data, format }: { title: string; data: { label: string; value: number }[]; format: (n: number) => string }) {
  const [active, setActive] = useState<number | null>(null)
  const raw = Math.max(...data.map((d) => d.value), 1)
  const step = [1, 2, 2.5, 5, 10].map((m) => m * 10 ** Math.floor(Math.log10(raw / 2))).find((s) => s * 2 >= raw)!
  const top = step * 2
  return (
    <figure className="chart">
      <div className="plot" onMouseLeave={() => setActive(null)}>
        {[2, 1, 0].map((n) => <div key={n} className="grid-line" style={{ bottom: `${n * 50}%` }}><span>{(n * step).toLocaleString('fr')}</span></div>)}
        <ul>
          {data.map((d, i) => (
            <li key={d.label} tabIndex={0} aria-label={`${d.label} : ${format(d.value)}`} onMouseEnter={() => setActive(i)} onFocus={() => setActive(i)} onBlur={() => setActive(null)}>
              <span className="bar" style={{ height: `${(d.value / top) * 100}%` }} />
              {active === i && <span className="tip" style={{ bottom: `calc(${(d.value / top) * 100}% + 8px)` }}><b>{format(d.value)}</b>{d.label}</span>}
              <span className="x">{d.label}</span>
            </li>
          ))}
        </ul>
      </div>
      <details>
        <summary>Voir les chiffres</summary>
        <table><caption className="sr-only">{title}</caption><tbody>{data.map((d) => <tr key={d.label}><th scope="row">{d.label}</th><td className="end">{format(d.value)}</td></tr>)}</tbody></table>
      </details>
    </figure>
  )
}
