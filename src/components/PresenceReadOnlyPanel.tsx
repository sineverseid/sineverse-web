// SINEVERSE — panel keaktifan BACA SAJA untuk Founder (menu Mentor &
// Kualitas). Ringkasan online mentor/siswa, daftar keaktifan, dan
// riwayat teguran admin. Sengaja TANPA form teguran: mengirim teguran
// adalah tugas admin (halaman /admin/keaktifan).
import { useCallback, useEffect, useMemo, useState } from 'react'
import EmptyState from './EmptyState'
import { PresenceTable, WarningList } from './PresenceTable'
import { friendlyError } from '../lib/friendlyError'
import {
  fetchAdminWarnings,
  fetchPresenceOverview,
  type AdminWarning,
  type PresenceOverviewRow,
} from '../lib/presence'

type RoleFilter = 'semua' | 'mentor' | 'siswa'

const REFRESH_MS = 30_000

export default function PresenceReadOnlyPanel() {
  const [rows, setRows] = useState<PresenceOverviewRow[] | null>(null)
  const [warnings, setWarnings] = useState<AdminWarning[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState<RoleFilter>('semua')
  const [query, setQuery] = useState('')

  const load = useCallback(async (first: boolean) => {
    try {
      const [overview, warns] = await Promise.all([
        fetchPresenceOverview(),
        fetchAdminWarnings(),
      ])
      setRows(overview)
      setWarnings(warns)
      setError(null)
    } catch (err) {
      if (first) {
        setError(friendlyError(err, 'Gagal memuat data keaktifan.', { context: true }))
      }
    } finally {
      if (first) setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load(true)
    const timer = window.setInterval(() => void load(false), REFRESH_MS)
    return () => window.clearInterval(timer)
  }, [load])

  const counts = useMemo(() => {
    const all = rows ?? []
    return {
      semua: all.length,
      mentor: all.filter((r) => r.role === 'mentor').length,
      siswa: all.filter((r) => r.role === 'siswa').length,
      onlineMentor: all.filter((r) => r.role === 'mentor' && r.online).length,
      onlineSiswa: all.filter((r) => r.role === 'siswa' && r.online).length,
    }
  }, [rows])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (rows ?? [])
      .filter((r) => filter === 'semua' || r.role === filter)
      .filter((r) => !q || (r.nama ?? '').toLowerCase().includes(q))
      .sort((a, b) => {
        if (a.online !== b.online) return a.online ? -1 : 1
        return (a.nama ?? '').localeCompare(b.nama ?? '', 'id-ID')
      })
  }, [rows, filter, query])

  if (loading) return <p className="muted">Memuat data keaktifan…</p>
  if (error) return <p className="error-box">{error}</p>
  if (rows === null) return null

  return (
    <>
      <div className="presence-summary">
        <span className="presence-chip">
          Mentor online <strong>{counts.onlineMentor}</strong> dari {counts.mentor}
        </span>
        <span className="presence-chip">
          Siswa online <strong>{counts.onlineSiswa}</strong> dari {counts.siswa}
        </span>
        <span className="presence-chip">
          Teguran admin <strong>{warnings.length}</strong>
        </span>
      </div>
      <p className="muted">
        Baca saja — waktu WIB, menyegar otomatis tiap 30 detik. Mengirim teguran
        dilakukan admin di halaman Keaktifan &amp; Teguran.
      </p>

      <div className="pill-tabs" role="tablist" aria-label="Filter keaktifan per peran">
        <button
          type="button"
          className={filter === 'semua' ? 'pill-tab active' : 'pill-tab'}
          onClick={() => setFilter('semua')}
        >
          Semua ({counts.semua})
        </button>
        <button
          type="button"
          className={filter === 'mentor' ? 'pill-tab active' : 'pill-tab'}
          onClick={() => setFilter('mentor')}
        >
          Mentor ({counts.mentor})
        </button>
        <button
          type="button"
          className={filter === 'siswa' ? 'pill-tab active' : 'pill-tab'}
          onClick={() => setFilter('siswa')}
        >
          Siswa ({counts.siswa})
        </button>
      </div>

      <div className="form" style={{ marginBottom: '1rem' }}>
        <label>
          Cari nama
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Mis. Nadia"
          />
        </label>
      </div>

      {filtered.length === 0 ? (
        <EmptyState message="Tidak ada mentor/siswa yang cocok dengan filter ini." />
      ) : (
        <PresenceTable rows={filtered} />
      )}

      <h3 className="presence-subhead">Riwayat teguran admin</h3>
      <WarningList warnings={warnings} />
    </>
  )
}
