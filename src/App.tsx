import { CalendarDays, ClipboardList, LayoutDashboard, ReceiptText, RotateCcw, Stethoscope, Users } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { canRead, type Area } from './domain/rules'
import { ROLE_LABEL, type Role } from './domain/types'
import { usePath } from './lib/router'
import Appointments from './pages/Appointments'
import Billing from './pages/Billing'
import Dashboard from './pages/Dashboard'
import { PatientDetail, Patients } from './pages/Patients'
import Records from './pages/Records'
import { StoreProvider, useStore } from './store/store'
import { Confirm, Empty, PageHead, Toasts } from './ui/kit'

interface Page { path: string; label: string; short: string; icon: ReactNode; area?: Area; element: ReactNode }
const PAGES: Page[] = [
  { path: '/', label: 'Tableau de bord', short: 'Accueil', icon: <LayoutDashboard aria-hidden />, element: <Dashboard /> },
  { path: '/patients', label: 'Patients', short: 'Patients', icon: <Users aria-hidden />, area: 'patients', element: <Patients /> },
  { path: '/rendez-vous', label: 'Rendez-vous', short: 'Agenda', icon: <CalendarDays aria-hidden />, area: 'appointments', element: <Appointments /> },
  { path: '/dossiers', label: 'Dossiers médicaux', short: 'Dossiers', icon: <ClipboardList aria-hidden />, area: 'records', element: <Records /> },
  { path: '/facturation', label: 'Facturation', short: 'Factures', icon: <ReceiptText aria-hidden />, area: 'invoices', element: <Billing /> },
]

function Shell() {
  const path = usePath()
  const { role, setRole, reset } = useStore()
  const [asking, setAsking] = useState(false)
  const main = useRef<HTMLElement>(null)
  const first = useRef(true)
  const root = `/${path.split('/')[1]}`
  const page = PAGES.find((p) => p.path === root)
  const allowed = page && (!page.area || canRead(role, page.area))
  const id = path.split('/')[2]

  useEffect(() => {
    document.title = `${page?.label ?? 'Page introuvable'} | Medi-Care`
    if (first.current) { first.current = false; return }
    main.current?.focus()
    window.scrollTo(0, 0)
  }, [path, page])

  return (
    <div className="app">
      <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); main.current?.focus() }}>Aller au contenu</a>
      <aside className="sidebar">
        <a className="logo" href="#/"><Stethoscope aria-hidden /><span>Medi-Care</span></a>
        <nav aria-label="Navigation principale">
          {PAGES.filter((p) => !p.area || canRead(role, p.area)).map((p) => (
            <a key={p.path} href={`#${p.path}`} aria-current={p.path === root ? 'page' : undefined}>{p.icon}<span className="long">{p.label}</span><span className="short">{p.short}</span></a>
          ))}
        </nav>
        <div className="side-foot">
          <label>Rôle de démonstration
            <select value={role} onChange={(e) => setRole(e.target.value as Role)}>
              {Object.entries(ROLE_LABEL).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <button type="button" className="reset" onClick={() => setAsking(true)} aria-label="Réinitialiser les données"><RotateCcw aria-hidden /><span>Réinitialiser les données</span></button>
        </div>
      </aside>
      <main ref={main} id="main" tabIndex={-1}>
        <p className="demo-note">Démonstration : patients fictifs, données gardées dans ce navigateur. N’y saisissez pas de vraies données de santé.</p>
        {!page ? <><PageHead title="Page introuvable" /><section className="panel"><Empty title="Cette page n’existe pas."><a className="btn" href="#/">Retour au tableau de bord</a></Empty></section></>
          : !allowed ? <><PageHead title={page.label} /><section className="panel"><Empty title={`Le rôle ${ROLE_LABEL[role]} n’a pas accès à cette page.`}><a className="btn" href="#/">Retour au tableau de bord</a></Empty></section></>
          : root === '/patients' && id ? <PatientDetail key={id} id={decodeURIComponent(id)} /> : page.element}
      </main>
      <Toasts />
      {asking && <Confirm title="Réinitialiser les données ?" text="Vos modifications seront remplacées par les données de démonstration." action="Réinitialiser" onConfirm={reset} onClose={() => setAsking(false)} />}
    </div>
  )
}

export default function App() {
  return <StoreProvider><Shell /></StoreProvider>
}
