// Laporan webinar untuk Founder (migrasi 133): agregat peserta,
// pendapatan, konversi. Keuangan diatur di FounderWebinarFinance (215).
import { useEffect, useState } from 'react'
import {
  formatRupiah,
  formatWebinarDate,
  founderWebinarReport,
  type WebinarReport,
} from '../lib/webinars'

export default function FounderWebinarReport() {
  const [report, setReport] = useState<WebinarReport | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let alive = true
    founderWebinarReport()
      .then((data) => { if (alive) setReport(data) })
      .catch((err) => {
        if (alive) setError(err instanceof Error ? err.message : 'Laporan webinar gagal dimuat.')
      })
    return () => { alive = false }
  }, [])

  if (error) return <p className="error-box">{error}</p>
  if (!report) return <p className="muted">Memuat laporan webinar…</p>

  const t = report.totals
  const conversion = t.registrants > 0
    ? Math.round((t.confirmed / t.registrants) * 100)
    : 0

  const stats: Array<[string, string]> = [
    ['Webinar', String(t.webinars)],
    ['Terbit publik', String(t.published)],
    ['Pendaftar', String(t.registrants)],
    ['Terkonfirmasi', String(t.confirmed)],
    ['Menunggu bayar', String(t.waiting)],
    ['Hadir', String(t.attended)],
    ['Konversi bayar', `${conversion}%`],
    ['Pendapatan', formatRupiah(t.revenue_idr)],
    ['Sertifikat acara', String(t.certificates)],
  ]

  return (
    <div>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
          gap: '0.75rem',
          marginBottom: '1rem',
        }}
      >
        {stats.map(([label, value]) => (
          <div key={label} style={{ border: '1px solid #dfe6ee', borderRadius: 12, padding: '0.9rem' }}>
            <div className="muted" style={{ fontSize: '0.85rem' }}>{label}</div>
            <strong style={{ fontSize: '1.25rem' }}>{value}</strong>
          </div>
        ))}
      </div>
      {report.rows.length === 0 && <p className="muted">Belum ada webinar.</p>}
      <div style={{ display: 'grid', gap: '0.75rem' }}>
        {report.rows.map((row) => (
          <article key={row.id} style={{ border: '1px solid #dfe6ee', borderRadius: 12, padding: '1rem' }}>
            <strong>{row.title}</strong>
            <p className="muted" style={{ margin: '0.3rem 0' }}>
              {formatWebinarDate(row.starts_at)} · {formatRupiah(row.price_idr)} · status {row.status}
              {row.speaker ? ` · ${row.speaker}` : ''}
            </p>
            <p style={{ margin: 0 }}>
              Pendaftar {row.registrants} · terkonfirmasi {row.confirmed} ·
              konversi {row.registrants > 0 ? Math.round((row.confirmed / row.registrants) * 100) : 0}% ·
              hadir {row.attended} · pendapatan {formatRupiah(row.revenue_idr)}
            </p>
          </article>
        ))}
      </div>
      <p className="fd-note">
        Keuangan webinar (harga, rekening tujuan, konfirmasi pembayaran)
        diatur Founder di Menu Founder &gt; Keuangan Webinar. Operasional
        webinar dan peserta dibantu admin di Admin &gt; Webinar.
      </p>
    </div>
  )
}
