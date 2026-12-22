// Keuangan Webinar khusus Founder (migrasi 215): harga per webinar,
// rekening tujuan / instruksi pembayaran, dan konfirmasi pembayaran
// peserta. Admin hanya membaca dan membantu operasional non-keuangan.
import { useCallback, useEffect, useState } from 'react'
import {
  formatRupiah,
  formatWebinarDate,
  founderConfirmWebinarPayment,
  founderListWebinarRegistrations,
  founderListWebinars,
  founderSetWebinarPrice,
  founderWebinarSettings,
  type AdminWebinar,
  type WebinarRegistration,
} from '../lib/webinars'

export default function FounderWebinarFinance() {
  const [webinars, setWebinars] = useState<AdminWebinar[]>([])
  const [prices, setPrices] = useState<Record<string, string>>({})
  const [instructions, setInstructions] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [registrations, setRegistrations] = useState<WebinarRegistration[]>([])
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const load = useCallback(async () => {
    const [rows, setting] = await Promise.all([
      founderListWebinars(),
      founderWebinarSettings(),
    ])
    setWebinars(rows)
    setPrices(Object.fromEntries(rows.map((w) => [w.id, String(w.price_idr)])))
    setInstructions(setting)
    setSelectedId((current) =>
      current && rows.some((w) => w.id === current)
        ? current
        : (rows.find((w) => w.waiting > 0)?.id ?? rows[0]?.id ?? null))
  }, [])

  const loadRegistrations = useCallback(async (webinarId: string) => {
    setRegistrations(await founderListWebinarRegistrations(webinarId))
  }, [])

  useEffect(() => {
    load().catch((err) =>
      setError(err instanceof Error ? err.message : 'Keuangan webinar gagal dimuat.'))
  }, [load])

  useEffect(() => {
    if (selectedId) {
      loadRegistrations(selectedId).catch((err) =>
        setError(err instanceof Error ? err.message : 'Peserta gagal dimuat.'))
    } else {
      setRegistrations([])
    }
  }, [selectedId, loadRegistrations])

  async function run(label: string, action: () => Promise<string>) {
    setBusy(label)
    setError('')
    setNotice('')
    try {
      setNotice(await action())
      await load()
      if (selectedId) await loadRegistrations(selectedId)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Tindakan gagal.')
    } finally {
      setBusy('')
    }
  }

  const selected = webinars.find((w) => w.id === selectedId) ?? null
  const waitingTotal = webinars.reduce((sum, w) => sum + w.waiting, 0)

  return (
    <div>
      {error && <p className="error-box">{error}</p>}
      {notice && <p className="notice-box" role="status">{notice}</p>}
      <p className="muted" style={{ marginTop: 0 }}>
        Harga, rekening tujuan, dan konfirmasi pembayaran hanya di sini.
        {waitingTotal > 0
          ? ` Ada ${waitingTotal} pembayaran menunggu konfirmasi.`
          : ' Tidak ada pembayaran yang menunggu.'}
      </p>

      <h3>Rekening Tujuan</h3>
      <form
        className="form"
        onSubmit={(event) => {
          event.preventDefault()
          void run('settings', async () => {
            await founderWebinarSettings(instructions)
            return 'Rekening tujuan tersimpan.'
          })
        }}
      >
        <label>
          Instruksi pembayaran (bank, nomor rekening, atas nama, cara kirim bukti)
          <textarea
            value={instructions}
            onChange={(e) => setInstructions(e.target.value)}
            rows={4}
          />
        </label>
        <button type="submit" className="btn btn-primary" disabled={busy === 'settings'}>
          {busy === 'settings' ? 'Menyimpan…' : 'Simpan Rekening Tujuan'}
        </button>
      </form>

      <h3 style={{ marginTop: '1.5rem' }}>Harga Webinar</h3>
      {webinars.length === 0 && (
        <p className="muted">
          Belum ada webinar. Admin membuat webinarnya dulu, lalu harganya
          diatur di sini.
        </p>
      )}
      <div style={{ display: 'grid', gap: '0.75rem' }}>
        {webinars.map((w) => (
          <article
            key={w.id}
            style={{ border: '1px solid #dfe6ee', borderRadius: 12, padding: '1rem' }}
          >
            <strong>{w.title}</strong>
            <p className="muted" style={{ margin: '0.3rem 0' }}>
              {formatWebinarDate(w.starts_at)} · status {w.status} · harga sekarang{' '}
              {formatRupiah(w.price_idr)}
            </p>
            <p style={{ margin: '0.3rem 0' }}>
              Pendaftar {w.registrants} · menunggu {w.waiting} · terkonfirmasi{' '}
              {w.confirmed} · pendapatan {formatRupiah(w.revenue_idr)}
            </p>
            <form
              className="form"
              onSubmit={(event) => {
                event.preventDefault()
                void run(`price-${w.id}`, async () => {
                  const price = Number(prices[w.id] ?? 0)
                  await founderSetWebinarPrice(w.id, price)
                  return `Harga "${w.title}" menjadi ${formatRupiah(price)}.`
                })
              }}
            >
              <label>
                Harga (Rp, 0 = gratis)
                <input
                  type="number"
                  min={0}
                  step={1000}
                  value={prices[w.id] ?? '0'}
                  onChange={(e) => setPrices({ ...prices, [w.id]: e.target.value })}
                />
              </label>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                <button
                  type="submit"
                  className="btn btn-primary btn-small"
                  disabled={busy !== ''}
                >
                  Simpan Harga
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-small"
                  onClick={() => setSelectedId(w.id)}
                >
                  Lihat Pembayaran
                </button>
              </div>
            </form>
          </article>
        ))}
      </div>

      {selected && (
        <>
          <h3 style={{ marginTop: '1.5rem' }}>Konfirmasi Pembayaran: {selected.title}</h3>
          {registrations.length === 0 && <p className="muted">Belum ada peserta.</p>}
          <div style={{ display: 'grid', gap: '0.75rem' }}>
            {registrations.map((r) => (
              <article
                key={r.id}
                style={{ border: '1px solid #dfe6ee', borderRadius: 12, padding: '1rem' }}
              >
                <strong>{r.name}</strong>
                <p className="muted" style={{ margin: '0.3rem 0' }}>
                  {r.email} · {r.whatsapp} · {formatRupiah(r.amount_idr)}
                </p>
                <p style={{ margin: '0.3rem 0' }}>
                  Pembayaran: <strong>{r.payment_status}</strong>
                  {r.attended ? ' · hadir' : ''}
                  {r.certificate_serial ? ` · sertifikat ${r.certificate_serial}` : ''}
                </p>
                {r.proof_note && <p className="muted">Bukti: {r.proof_note}</p>}
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                  {r.payment_status !== 'terkonfirmasi' && (
                    <button
                      type="button"
                      className="btn btn-primary btn-small"
                      disabled={busy !== ''}
                      onClick={() => void run(r.id, async () => {
                        await founderConfirmWebinarPayment(r.id, true)
                        return `Pembayaran ${r.name} terkonfirmasi, email terkirim. Admin dapat mengirim tautan masuk.`
                      })}
                    >
                      Konfirmasi Bayar
                    </button>
                  )}
                  {r.payment_status === 'menunggu' && (
                    <button
                      type="button"
                      className="btn btn-danger btn-small"
                      disabled={busy !== ''}
                      onClick={() => void run(r.id, async () => {
                        await founderConfirmWebinarPayment(r.id, false)
                        return `Pembayaran ${r.name} ditolak, email terkirim.`
                      })}
                    >
                      Tolak
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
