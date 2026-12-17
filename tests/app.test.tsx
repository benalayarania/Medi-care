import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import App from '../src/App'
import { loadClinic } from '../src/store/storage'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 17, 9) })
  localStorage.clear()
  window.location.hash = '/'
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const start = (path = '/') => {
  window.location.hash = path
  render(<App />)
  return userEvent.setup()
}
const asRole = (user: ReturnType<typeof userEvent.setup>, role: string) => user.selectOptions(screen.getByLabelText('Rôle de démonstration'), role)

it('adds a patient after fixing the reported errors, and keeps it', async () => {
  const user = start('/patients')
  await user.click(screen.getByRole('button', { name: 'Nouveau patient' }))
  const dialog = within(screen.getByRole('dialog'))
  await user.click(dialog.getByRole('button', { name: 'Ajouter le patient' }))
  const name = dialog.getByLabelText('Nom complet')
  expect(name).toHaveFocus()
  expect(name).toHaveAccessibleDescription('Indiquez le nom du patient.')
  await user.type(name, 'Zied Test')
  await user.type(dialog.getByLabelText('Date de naissance'), '1990-05-04')
  await user.click(dialog.getByRole('button', { name: 'Ajouter le patient' }))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  await user.type(screen.getByRole('searchbox'), 'zied')
  expect(screen.getByRole('link', { name: 'Zied Test' })).toBeInTheDocument()
  expect(loadClinic()!.patients.some((p) => p.name === 'Zied Test')).toBe(true)
})

it('refuses an overlapping appointment', async () => {
  const user = start('/rendez-vous')
  const taken = loadClinic()!.appointments.find((a) => a.date === '2026-12-17' && a.status === 'planned')!
  await user.click(screen.getByRole('button', { name: 'Nouveau rendez-vous' }))
  const dialog = within(screen.getByRole('dialog'))
  await user.selectOptions(dialog.getByLabelText('Patient'), 'Adam Kallel')
  await user.type(dialog.getByLabelText('Motif'), 'Vaccin')
  const time = dialog.getByLabelText('Heure')
  await user.clear(time)
  await user.type(time, taken.time)
  await user.click(dialog.getByRole('button', { name: 'Planifier' }))
  expect(time).toHaveAccessibleDescription(/chevauche/)
  expect(screen.getByRole('dialog')).toBeInTheDocument()
})

it('deletes a patient after confirmation, and can undo', async () => {
  const user = start('/patients/p_demo2')
  await user.click(screen.getByRole('button', { name: 'Supprimer' }))
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Supprimer' }))
  expect(loadClinic()!.patients.some((p) => p.id === 'p_demo2')).toBe(false)
  await user.click(within(screen.getByRole('status')).getByRole('button', { name: 'Annuler' }))
  const clinic = loadClinic()!
  expect(clinic.patients.some((p) => p.id === 'p_demo2')).toBe(true)
  expect(clinic.appointments.some((a) => a.patientId === 'p_demo2')).toBe(true)
})

it('hides records from the secretary, even by address', async () => {
  const user = start('/dossiers')
  expect(screen.getByRole('table', { name: 'Consultations' })).toBeInTheDocument()
  await asRole(user, 'secretary')
  expect(screen.queryByRole('table', { name: 'Consultations' })).not.toBeInTheDocument()
  expect(screen.getByText(/n’a pas accès à cette page/)).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: /Dossiers/ })).not.toBeInTheDocument()
})

it('gives the patient role a read-only view', async () => {
  const user = start('/facturation')
  await asRole(user, 'patient')
  const table = within(screen.getByRole('table', { name: 'Factures' }))
  expect(table.getAllByText('Salma Trabelsi').length).toBeGreaterThan(0)
  expect(table.queryByText('Karim Jebali')).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Nouvelle facture' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /Marquer/ })).not.toBeInTheDocument()
})

it('sorts, pages and filters invoices', async () => {
  const user = start('/facturation')
  expect(screen.getByText(/Page 1 sur/)).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Page suivante' }))
  expect(screen.getByText(/Page 2 sur/)).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Montant' }))
  expect(screen.getByRole('columnheader', { name: 'Montant' })).toHaveAttribute('aria-sort', 'ascending')
  expect(screen.getByText(/Page 1 sur/)).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Impayées' }))
  expect(screen.queryByText('Payée')).not.toBeInTheDocument()
})

it('creates a multi-line invoice with the right total and number', async () => {
  const user = start('/facturation')
  const before = loadClinic()!.invoices.map((i) => i.number).sort().pop()!
  await user.click(screen.getByRole('button', { name: 'Nouvelle facture' }))
  const dialog = within(screen.getByRole('dialog'))
  await user.selectOptions(dialog.getByLabelText('Patient'), 'Rim Oueslati')
  await user.click(dialog.getByRole('button', { name: 'Ajouter une ligne' }))
  await user.type(dialog.getByLabelText('Libellé, ligne 2'), 'Analyse')
  await user.type(dialog.getByLabelText('Prix en TND, ligne 2'), '12.5')
  expect(dialog.getByText(/Total : 62,5 TND/)).toBeInTheDocument()
  await user.click(dialog.getByRole('button', { name: 'Créer la facture' }))
  const created = loadClinic()!.invoices.at(-1)!
  expect(Number(created.number.slice(5))).toBe(Number(before.slice(5)) + 1)
  expect(created.lines).toHaveLength(2)
})

it('explains an unknown address', () => {
  start('/nulle-part')
  expect(screen.getByRole('heading', { name: 'Page introuvable' })).toBeInTheDocument()
})
