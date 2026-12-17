import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { today } from '../domain/dates'
import { canWrite, visibleTo, withoutPatient, type Area } from '../domain/rules'
import { seed } from '../domain/seed'
import type { Clinic, Role } from '../domain/types'
import { loadClinic, saveClinic } from './storage'

export interface Toast {
  id: number
  text: string
  undo?: () => void
}
type Row<A extends Area> = Clinic[A][number]

interface Store {
  role: Role
  setRole: (role: Role) => void
  /** Already limited to what the role may see. */
  data: Clinic
  can: (area: Area) => boolean
  /** Adds the row, or replaces the one with the same id. */
  save: <A extends Area>(area: A, row: Row<A>, message: string) => void
  remove: (area: Area, id: string, message: string) => void
  reset: () => void
  toasts: Toast[]
  dismiss: (id: number) => void
}

const Context = createContext<Store | null>(null)

export function useStore(): Store {
  const store = useContext(Context)
  if (!store) throw new Error('useStore must be used inside StoreProvider')
  return store
}

export const newId = (prefix: string) => `${prefix}_${crypto.randomUUID?.() ?? Math.random().toString(36).slice(2)}`

export function StoreProvider({ children }: { children: ReactNode }) {
  const [clinic, setClinic] = useState<Clinic>(() => loadClinic() ?? seed(today()))
  const [role, setRole] = useState<Role>('doctor')
  const [toasts, setToasts] = useState<Toast[]>([])
  const toastId = useRef(0)
  const warned = useRef(false)

  const notify = useCallback((text: string, undo?: () => void) => {
    const id = ++toastId.current
    setToasts((all) => [...all.slice(-2), { id, text, undo }])
  }, [])
  const dismiss = useCallback((id: number) => setToasts((all) => all.filter((t) => t.id !== id)), [])

  useEffect(() => {
    if (saveClinic(clinic) || warned.current) return
    warned.current = true
    notify('Ce navigateur bloque le stockage : vos modifications seront perdues à la fermeture.')
  }, [clinic, notify])

  const store = useMemo<Store>(() => {
    // Every change goes through here, so permissions hold even if a button is shown by mistake.
    const change = (area: Area, next: Clinic, message: string) => {
      if (!canWrite(role, area)) return notify('Votre rôle ne permet pas cette action.')
      const before = clinic
      setClinic(next)
      notify(message, () => setClinic(before))
    }
    return {
      role,
      setRole,
      data: visibleTo(role, clinic),
      can: (area) => canWrite(role, area),
      save: (area, row, message) => {
        const rows = clinic[area] as Row<typeof area>[]
        const exists = rows.some((r) => r.id === row.id)
        change(area, { ...clinic, [area]: exists ? rows.map((r) => (r.id === row.id ? row : r)) : [...rows, row] }, message)
      },
      remove: (area, id, message) => {
        const rows = clinic[area] as { id: string }[]
        change(area, area === 'patients' ? withoutPatient(clinic, id) : { ...clinic, [area]: rows.filter((r) => r.id !== id) }, message)
      },
      reset: () => {
        const before = clinic
        setClinic(seed(today()))
        notify('Données de démonstration restaurées.', () => setClinic(before))
      },
      toasts,
      dismiss,
    }
  }, [clinic, role, toasts, notify, dismiss])

  return <Context.Provider value={store}>{children}</Context.Provider>
}
