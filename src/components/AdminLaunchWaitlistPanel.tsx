// Panel admin daftar tunggu peluncuran: jumlah, daftar, ekspor CSV.
import { useEffect, useState } from 'react'
import { adminListLaunchWaitlist } from '../lib/launchWaitlist'
import type { LaunchWaitlistRow } from '../lib/launchWaitlist'
import { friendlyError } from '../lib/friendlyError'

const LABEL: Record<string, string> = {
  sineas_cilik: 'Sineas Cilik',
  sineas_muda: 'Sineas Muda',
  mentor: 'Mentor Sineas',
}

function csvCell(value: string): string {
  return `"${value.replaceAll('"', '""')}"`
}

export default function AdminLaunchWaitlistPanel() {
  const [rows, setRows] = useState<LaunchWaitlistRow[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    adminListLaunchWaitlist()
      .then((data) => {
        if (!cancelled) setRows(data)
      })
      .catch((err) => {
        if (!cancelled) setError(friendlyError(err, 'Daftar tunggu gagal dimuat.'))
      })
    return () => {
      cancelled = true
    }
  }, [])

  function exportCsv() {
    if (!rows) return
    const lines = [
      'nama,email,minat,tanggal',
      ...rows.map((row) =>
        [row.name, row.email, LABEL[row.interest] ?? row.interest, row.created_at]
          .map(csvCell)
          .join(','),
      ),
    ]
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'daftar-tunggu-sineverse.csv'
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div>
      <p className="muted">
        {rows === null
          ? 'Memuat daftar tunggu…'
          : `${rows.length} orang menunggu peluncuran.`}
      </p>
      {error && <p className="error-box">{error}</p>}
      {rows && rows.length > 0 && (
        <>
          <button type="button" className="btn btn-secondary" onClick={exportCsv}>
            Ekspor CSV
          </button>
          <ul className="launch-waitlist-list">
            {rows.map((row) => (
              <li key={row.id}>
                <strong>{row.name}</strong>
                <span className="muted">
                  {row.email} · {LABEL[row.interest] ?? row.interest} ·{' '}
                  {new Date(row.created_at).toLocaleString('id-ID', {
                    timeZone: 'Asia/Jakarta',
                  })}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
      {rows && rows.length === 0 && (
        <p className="empty">Belum ada yang masuk daftar tunggu.</p>
      )}
    </div>
  )
}
