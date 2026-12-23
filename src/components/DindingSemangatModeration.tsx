// Panel moderasi Dinding Semangat untuk Founder dan admin.
// Founder memakainya dari Moderasi & Keamanan; admin dari Moderasi.
// Pesan publik langsung tampil, jadi panel ini menyediakan
// Sembunyikan, Tampilkan Kembali, Tolak, dan Hapus permanen.
import { useCallback, useEffect, useState } from 'react'
import MigrationNotice from './MigrationNotice'
import { fmtDate } from '../lib/guarded'
import {
  deleteDindingSemangat,
  fetchDindingQueue,
  moderateDindingSemangat,
  type DindingQueueRow,
} from '../lib/dindingSemangat'
import { friendlyError } from '../lib/friendlyError'
import { logAudit } from '../lib/supabase'

const STATUS_LABEL: Record<DindingQueueRow['status'], string> = {
  menunggu: 'Menunggu diperiksa',
  tampil: 'Tampil',
  ditolak: 'Ditolak',
  disembunyikan: 'Disembunyikan',
}

export default function DindingSemangatModeration({
  onChanged,
}: {
  onChanged?: () => void | Promise<void>
}) {
  const [rows, setRows] = useState<DindingQueueRow[] | null>(null)
  const [loading, setLoading] = useState(true)
  const [busyKey, setBusyKey] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setRows(await fetchDindingQueue())
      setError(null)
    } catch (err) {
      setError(friendlyError(err, 'Pesan Dinding Semangat gagal dimuat.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  async function refresh() {
    await load()
    await onChanged?.()
  }

  async function handleStatus(
    row: DindingQueueRow,
    status: DindingQueueRow['status'],
  ) {
    const key = `${row.id}-${status}`
    if (busyKey) return
    setBusyKey(key)
    setNotice(null)
    setError(null)
    try {
      await moderateDindingSemangat(row.id, status)
      await logAudit(`dinding_semangat.${status}`, 'dinding_semangat', row.id, {})
      setNotice(
        status === 'tampil'
          ? 'Pesan semangat ditampilkan kembali di landing.'
          : status === 'ditolak'
            ? 'Pesan semangat ditolak.'
            : 'Pesan semangat disembunyikan dari landing.',
      )
      await refresh()
    } catch (err) {
      setError(
        friendlyError(err, 'Gagal memoderasi pesan semangat.', {
          context: true,
        }),
      )
    } finally {
      setBusyKey(null)
    }
  }

  async function handleDelete(row: DindingQueueRow) {
    if (busyKey) return
    const excerpt =
      row.message.length > 90 ? `${row.message.slice(0, 90)}…` : row.message
    if (
      !window.confirm(
        `Hapus permanen pesan dari ${row.display_name}?\n\n“${excerpt}”\n\nPesan yang sudah dihapus tidak bisa dikembalikan.`,
      )
    ) {
      return
    }

    const key = `${row.id}-hapus`
    setBusyKey(key)
    setNotice(null)
    setError(null)
    try {
      const deleted = await deleteDindingSemangat(row.id)
      if (!deleted) {
        setError('Pesan tidak ditemukan. Mungkin sudah dihapus.')
        await refresh()
        return
      }
      await logAudit('dinding_semangat.hapus', 'dinding_semangat', row.id, {})
      setNotice('Pesan semangat dihapus permanen.')
      await refresh()
    } catch (err) {
      setError(
        friendlyError(err, 'Gagal menghapus pesan semangat.', {
          context: true,
        }),
      )
    } finally {
      setBusyKey(null)
    }
  }

  return (
    <>
      <p className="muted">
        Pesan semangat dari pengunjung tanpa akun langsung tampil di landing
        setelah lolos filter. Sembunyikan atau hapus permanen di sini bila
        perlu.
      </p>
      {notice && <p className="notice-box">{notice}</p>}
      {error && <p className="error-box">{error}</p>}
      {loading ? (
        <p className="muted">Memuat pesan Dinding Semangat…</p>
      ) : rows === null ? (
        <MigrationNotice migration="218" />
      ) : rows.length === 0 ? (
        <p className="empty">Belum ada pesan semangat.</p>
      ) : (
        <ul className="discussion-list">
          {rows.map((row) => (
            <li key={row.id} className="discussion-item">
              <p className="discussion-meta">
                {fmtDate(row.created_at)} · {row.display_name} · {row.category}{' '}
                · Status: {STATUS_LABEL[row.status]}
                {row.report_count > 0 ? ` · ${row.report_count} laporan lama` : ''}
              </p>
              <p>“{row.message}”</p>
              <div className="form-actions">
                {row.status === 'tampil' ? (
                  <button
                    type="button"
                    className="btn btn-ghost btn-small"
                    disabled={busyKey !== null}
                    onClick={() => void handleStatus(row, 'disembunyikan')}
                  >
                    {busyKey === `${row.id}-disembunyikan`
                      ? 'Memproses…'
                      : 'Sembunyikan'}
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn-primary btn-small"
                    disabled={busyKey !== null}
                    onClick={() => void handleStatus(row, 'tampil')}
                  >
                    {busyKey === `${row.id}-tampil`
                      ? 'Memproses…'
                      : 'Tampilkan Kembali'}
                  </button>
                )}
                {row.status === 'menunggu' && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-small"
                    disabled={busyKey !== null}
                    onClick={() => void handleStatus(row, 'ditolak')}
                  >
                    {busyKey === `${row.id}-ditolak` ? 'Memproses…' : 'Tolak'}
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-danger btn-small"
                  disabled={busyKey !== null}
                  onClick={() => void handleDelete(row)}
                >
                  {busyKey === `${row.id}-hapus` ? 'Menghapus…' : 'Hapus'}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
