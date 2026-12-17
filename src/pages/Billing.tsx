import { Eye, Pencil, Printer, ReceiptText } from 'lucide-react'
import { useState } from 'react'
import { formatDate, today } from '../domain/dates'
import { billingTotals, formatMoney, invoiceTotal, isOverdue } from '../domain/rules'
import type { Invoice } from '../domain/types'
import { useStore } from '../store/store'
import { DataTable, Empty, Modal, PageHead, Segmented } from '../ui/kit'
import { InvoiceForm } from './forms'

type Filter = 'all' | 'unpaid' | 'overdue' | 'paid'

const State = ({ invoice }: { invoice: Invoice }) =>
  invoice.paidOn ? <span className="badge done">Payée</span> : isOverdue(invoice, today()) ? <span className="badge late">En retard</span> : <span className="badge warn">Impayée</span>

export default function Billing() {
  const { data, can, save } = useStore()
  const [filter, setFilter] = useState<Filter>('all')
  const [form, setForm] = useState<{ invoice?: Invoice } | null>(null)
  const [viewing, setViewing] = useState<Invoice | null>(null)
  const editable = can('invoices')
  const totals = billingTotals(data.invoices)
  const name = (i: Invoice) => data.patients.find((p) => p.id === i.patientId)?.name ?? 'Patient supprimé'
  const rows = data.invoices.filter((i) => (filter === 'paid' ? i.paidOn : filter === 'unpaid' ? !i.paidOn : filter === 'overdue' ? isOverdue(i, today()) : true))
  const toggle = (i: Invoice) => save('invoices', { ...i, paidOn: i.paidOn ? null : today() }, i.paidOn ? `Facture ${i.number} marquée impayée.` : `Facture ${i.number} marquée payée.`)
  return (
    <>
      <PageHead title="Facturation">
        {editable && <button type="button" className="btn primary" onClick={() => setForm({})}><ReceiptText aria-hidden />Nouvelle facture</button>}
      </PageHead>
      <dl className="stats totals">
        <div className="stat"><dt>Total facturé</dt><dd>{formatMoney(totals.total)}</dd></div>
        <div className="stat"><dt>Encaissé</dt><dd>{formatMoney(totals.paid)}</dd></div>
        <div className="stat"><dt>Impayé</dt><dd>{formatMoney(totals.unpaid)}</dd></div>
      </dl>
      <DataTable
        key={filter} caption="Factures" rows={rows} searchLabel="Numéro, patient, prestation" searchText={(i) => `${i.number} ${name(i)} ${i.lines.map((l) => l.label).join(' ')}`} initialSort={['number', true]}
        empty={<Empty title="Aucune facture dans cette catégorie." />}
        filters={<Segmented label="Filtrer les factures" value={filter} onChange={setFilter} options={[['all', 'Toutes'], ['unpaid', 'Impayées'], ['overdue', 'En retard'], ['paid', 'Payées']]} />}
        columns={[
          { key: 'number', label: 'Numéro', sort: (i) => i.number, render: (i) => i.number },
          { key: 'date', label: 'Date', sort: (i) => i.date, render: (i) => formatDate(i.date) },
          { key: 'patient', label: 'Patient', sort: name, render: name },
          { key: 'total', label: 'Montant', sort: invoiceTotal, render: (i) => formatMoney(invoiceTotal(i)), align: 'end' },
          { key: 'state', label: 'Statut', render: (i) => <State invoice={i} /> },
        ]}
        actions={(i) => <>
          {editable && <button type="button" className="btn small" onClick={() => toggle(i)}>{i.paidOn ? 'Marquer impayée' : 'Marquer payée'}</button>}
          <button type="button" className="icon-btn" onClick={() => setViewing(i)} aria-label={`Voir la facture ${i.number}`}><Eye aria-hidden /></button>
          {editable && <button type="button" className="icon-btn" onClick={() => setForm({ invoice: i })} aria-label={`Modifier la facture ${i.number}`}><Pencil aria-hidden /></button>}
        </>}
      />
      {form && <InvoiceForm {...form} onClose={() => setForm(null)} />}
      {viewing && (
        <Modal title={`Facture ${viewing.number}`} onClose={() => setViewing(null)}>
          <div className="invoice">
            <p>Medi-Care, cabinet fictif<br />Document de démonstration, sans valeur comptable</p>
            <dl className="facts">
              <dt>Patient</dt><dd>{name(viewing)}</dd>
              <dt>Date</dt><dd>{formatDate(viewing.date)}</dd>
              <dt>Statut</dt><dd>{viewing.paidOn ? `Payée le ${formatDate(viewing.paidOn)}` : 'Impayée'}</dd>
            </dl>
            <table>
              <thead><tr><th scope="col">Prestation</th><th scope="col" className="end">Qté</th><th scope="col" className="end">Prix</th><th scope="col" className="end">Total</th></tr></thead>
              <tbody>{viewing.lines.map((l, n) => <tr key={n}><td>{l.label}</td><td className="end">{l.quantity}</td><td className="end">{formatMoney(l.price)}</td><td className="end">{formatMoney(l.quantity * l.price)}</td></tr>)}</tbody>
              <tfoot><tr><th scope="row" colSpan={3}>Total</th><td className="end"><b>{formatMoney(invoiceTotal(viewing))}</b></td></tr></tfoot>
            </table>
          </div>
          <div className="form-actions"><button type="button" className="btn" onClick={() => window.print()}><Printer aria-hidden />Imprimer</button></div>
        </Modal>
      )}
    </>
  )
}
