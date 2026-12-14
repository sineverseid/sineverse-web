// SINEVERSE — Admin Panel: Keaktifan & Teguran (migrasi 129).
// Admin memantau kehadiran mentor & siswa (online, terakhir login/keluar,
// durasi hari ini/7/30 hari — semua waktu WIB), membuka riwayat sesi per
// orang, dan mengirim teguran (admin_send_warning) dengan konfirmasi.
// Sidebar admin dirender Layout untuk semua rute /admin/* (pola halaman
// admin lain), jadi halaman ini tidak merender sidebar sendiri.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import PageHeader from '../components/PageHeader'
import EmptyState from '../components/EmptyState'
import { PresenceStatus, PresenceTable, WarningList } from '../components/PresenceTable'
import { friendlyError } from '../lib/friendlyError'
import {
  fetchAdminWarnings,
  fetchPresenceOverview,
  fetchPresenceSessions,
  fmtDurasi,
  fmtWib,
  presenceReasonLabel,
  presenceRoleLabel,
  sendAdminWarning,
  type AdminWarning,
  type PresenceOverviewRow,
  type PresenceSession,
} from '../lib/presence'

type RoleFilter = 'semua' | 'mentor' | 'siswa'

const REFRESH_MS = 30_000

export default function AdminPresencePage() {
  const { profile } = useAuth()
  const [rows, setRows] = useState<PresenceOverviewRow[] | null>(null)
  const [warnings, setWarnings] = useState<AdminWarning[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [filter, setFilter] = useState<RoleFilter>('semua')
  const [query, setQuery] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [sessions, setSessions] = useState<PresenceSession[] | null>(null)
  const [sessionsLoading, setSessionsLoading] = useState(false)
  const [sessionsError, setSessionsError] = useState<string | null>(null)
  const [warnTitle, setWarnTitle] = useState('')
  const [warnBody, setWarnBody] = useState('')
  const [sending, setSending] = useState(false)
  const detailRef = useRef<HTMLElement | null>(null)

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
      // Refresh berkala yang gagal tidak mengosongkan tabel yang sudah ada.
      if (first) {
        setError(
          friendlyError(err, 'Gagal memuat data keaktifan.', { context: true }),
        )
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

  const loadSessions = useCallback(async (userId: string) => {
    setSessionsLoading(true)
    setSessionsError(null)
    try {
      setSessions(await fetchPresenceSessions(userId))
    } catch (err) {
      setSessions(null)
      setSessionsError(
        friendlyError(err, 'Gagal memuat riwayat sesi.', { context: true }),
      )
    } finally {
      setSessionsLoading(false)
    }
  }, [])

  // Riwayat sesi orang terpilih ikut disegarkan bersama tabel.
  useEffect(() => {
    if (!selectedId) return
    void loadSessions(selectedId)
    const timer = window.setInterval(() => void loadSessions(selectedId), REFRESH_MS)
    return () => window.clearInterval(timer)
  }, [selectedId, loadSessions])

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

  const selected = useMemo(
    () => (rows ?? []).find((r) => r.id === selectedId) ?? null,
    [rows, selectedId],
  )
  const selectedWarnings = useMemo(
    () => warnings.filter((w) => w.target_id === selectedId),
    [warnings, selectedId],
  )

  function handleSelect(row: PresenceOverviewRow) {
    setSelectedId(row.id)
    setSessions(null)
    setWarnTitle('')
    setWarnBody('')
    setNotice(null)
    // Di layar sempit detail ada di bawah tabel — gulir ke sana.
    window.setTimeout(
      () => detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
      50,
    )
  }

  async function handleSendWarning() {
    if (!selected || sending) return
    const title = warnTitle.trim()
    const body = warnBody.trim()
    if (!title || !body) {
      setNotice('Judul dan isi teguran wajib diisi.')
      return
    }
    if (
      !window.confirm(
        `Kirim teguran "${title}" ke ${selected.nama ?? 'pengguna ini'}? ` +
          'Teguran tercatat di riwayat dan dikirim juga lewat email.',
      )
    ) {
      return
    }
    setSending(true)
    setNotice(null)
    try {
      await sendAdminWarning(selected.id, title, body)
      setWarnTitle('')
      setWarnBody('')
      setNotice(`Teguran terkirim ke ${selected.nama ?? 'pengguna ini'}.`)
      await load(false)
    } catch (err) {
      setNotice(friendlyError(err, 'Gagal mengirim teguran.', { context: true }))
    } finally {
      setSending(false)
    }
  }

  // Penjaga peran di dalam halaman (pola halaman admin lain).
  if (profile?.role !== 'admin') {
    return (
      <div className="page">
        <h1>Keaktifan &amp; Teguran</h1>
        <p className="empty">Halaman ini hanya untuk admin.</p>
      </div>
    )
  }

  return (
    <div className="page">
      <PageHeader
        icon="clock"
        title="Keaktifan & Teguran"
        subtitle="Kehadiran mentor & siswa secara langsung (waktu WIB), riwayat sesi, dan teguran admin. Tabel menyegar otomatis tiap 30 detik."
      />
      {notice && <p className="notice-box">{notice}</p>}
      {loading && <p className="muted">Memuat data keaktifan…</p>}
      {error && <p className="error-box">{error}</p>}

      {!loading && !error && rows !== null && (
        <>
          <div className="presence-summary">
            <span className="presence-chip">
              Mentor online <strong>{counts.onlineMentor}</strong> dari {counts.mentor}
            </span>
            <span className="presence-chip">
              Siswa online <strong>{counts.onlineSiswa}</strong> dari {counts.siswa}
            </span>
          </div>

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
            <PresenceTable rows={filtered} selectedId={selectedId} onSelect={handleSelect} />
          )}
          <p className="muted">
            Klik nama/baris untuk melihat riwayat sesi dan mengirim teguran. Durasi
            adalah total waktu aktif di platform pada rentang tersebut.
          </p>

          {selected && (
            <section ref={detailRef} className="presence-detail" aria-label="Detail keaktifan">
              <div className="dash-section-head">
                <h2>{selected.nama ?? 'Tanpa nama'}</h2>
              </div>
              <p className="presence-detail-meta">
                {presenceRoleLabel(selected.role, selected.jenjang)} ·{' '}
                <PresenceStatus online={selected.online} /> · Terakhir login{' '}
                {fmtWib(selected.terakhir_login)} · Hari ini{' '}
                {fmtDurasi(selected.durasi_hari_ini_detik)} · 7 hari{' '}
                {fmtDurasi(selected.durasi_7_hari_detik)} · 30 hari{' '}
                {fmtDurasi(selected.durasi_30_hari_detik)}
              </p>

              <h3>Riwayat sesi</h3>
              {sessionsLoading && sessions === null && (
                <p className="muted">Memuat riwayat sesi…</p>
              )}
              {sessionsError && <p className="error-box">{sessionsError}</p>}
              {sessions !== null &&
                (sessions.length === 0 ? (
                  <p className="muted">Belum ada sesi tercatat untuk orang ini.</p>
                ) : (
                  <div className="grade-table-wrap presence-table-wrap">
                    <table className="grade-table presence-table">
                      <thead>
                        <tr>
                          <th>Mulai</th>
                          <th>Selesai</th>
                          <th>Terakhir terlihat</th>
                          <th>Durasi</th>
                          <th>Alasan berakhir</th>
                        </tr>
                      </thead>
                      <tbody>
                        {sessions.map((s) => (
                          <tr key={s.id}>
                            <td>{fmtWib(s.mulai)}</td>
                            <td>{s.selesai ? fmtWib(s.selesai) : 'Masih berjalan'}</td>
                            <td>{fmtWib(s.terakhir_terlihat)}</td>
                            <td>{fmtDurasi(s.durasi_detik)}</td>
                            <td>
                              {s.selesai ? presenceReasonLabel(s.alasan) : '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ))}

              <h3>Kirim teguran</h3>
              <div className="form presence-form">
                <label>
                  Judul teguran
                  <input
                    value={warnTitle}
                    onChange={(e) => setWarnTitle(e.target.value)}
                    placeholder="Mis. Jarang aktif membimbing"
                    maxLength={160}
                  />
                </label>
                <label>
                  Isi teguran
                  <textarea
                    value={warnBody}
                    onChange={(e) => setWarnBody(e.target.value)}
                    placeholder="Tulis teguran dengan jelas dan sopan. Teguran ini tercatat dan dikirim ke email yang bersangkutan."
                    rows={5}
                  />
                </label>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={sending || !warnTitle.trim() || !warnBody.trim()}
                  onClick={() => void handleSendWarning()}
                >
                  {sending ? 'Mengirim…' : `Kirim teguran ke ${selected.nama ?? 'pengguna ini'}`}
                </button>
              </div>

              <h3>Riwayat teguran {selected.nama ?? 'orang ini'}</h3>
              <WarningList warnings={selectedWarnings} showTarget={false} />
            </section>
          )}
        </>
      )}
    </div>
  )
}
