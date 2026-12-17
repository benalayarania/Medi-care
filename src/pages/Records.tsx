import { FilePlus2, Pencil } from 'lucide-react'
import { useState } from 'react'
import { formatDate } from '../domain/dates'
import type { MedicalRecord } from '../domain/types'
import { useStore } from '../store/store'
import { DataTable, Empty, PageHead } from '../ui/kit'
import { RecordForm } from './forms'

export default function Records() {
  const { data, can } = useStore()
  const [dialog, setDialog] = useState<{ record?: MedicalRecord } | null>(null)
  const name = (r: MedicalRecord) => data.patients.find((p) => p.id === r.patientId)?.name ?? 'Patient supprimé'
  return (
    <>
      <PageHead title="Dossiers médicaux" text="Consultations, diagnostics et prescriptions.">
        {can('records') && <button type="button" className="btn primary" onClick={() => setDialog({})}><FilePlus2 aria-hidden />Nouvelle consultation</button>}
      </PageHead>
      <DataTable
        caption="Consultations" rows={data.records} searchLabel="Patient, diagnostic, prescription" initialSort={['date', true]}
        searchText={(r) => `${name(r)} ${r.diagnosis} ${r.prescription} ${r.note}`} empty={<Empty title="Aucune consultation enregistrée." />}
        columns={[
          { key: 'date', label: 'Date', sort: (r) => r.date, render: (r) => formatDate(r.date) },
          { key: 'patient', label: 'Patient', sort: name, render: name },
          { key: 'diagnosis', label: 'Diagnostic', sort: (r) => r.diagnosis, render: (r) => r.diagnosis },
          { key: 'prescription', label: 'Prescription', render: (r) => r.prescription || '–' },
        ]}
        actions={can('records') ? (r) => <button type="button" className="icon-btn" onClick={() => setDialog({ record: r })} aria-label={`Modifier la consultation de ${name(r)} du ${formatDate(r.date)}`}><Pencil aria-hidden /></button> : undefined}
      />
      {dialog && <RecordForm {...dialog} onClose={() => setDialog(null)} />}
    </>
  )
}
