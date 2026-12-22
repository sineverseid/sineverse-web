// SINEVERSE — Admin Panel: Pengguna.
// Manajemen pengguna (master prompt §04: User Management). Admin melihat
// semua profil, bisa memfilter per role dan mencari nama/email, dan
// mengubah peran pengguna dari tabel (K18). Setiap perubahan peran
// dicatat lewat logAudit; admin tidak bisa mengubah perannya sendiri.
// Admin hanya MENGHAPUS pengguna siswa dari tabel (tombol Hapus di
// kolom Aksi) — baris profiles terhapus dan semua data terkait ikut
// terhapus lewat FK ON DELETE CASCADE. Menghapus mentor/admin/Founder
// dan mengangkat/menurunkan admin/Founder hanya Founder (migrasi 128);
// admin mengelola siswa <-> mentor, jenjang, dan pendaftaran.
// Penghapusan dicatat lewat logAudit
// ('user.deleted'). Catatan: akun login di Auth (auth.users) TIDAK ikut
// terhapus dari sini — lihat DEPLOY.md hapus-pengguna-2026-12-10.
// Peran mentor juga tetap berubah otomatis lewat trigger database saat
// lamaran mentor disetujui (lihat Admin Panel). Perubahan peran lewat
// sini memakai jalur update profiles yang sama, dijaga trigger
// enforce_role_change_admin_only (migrasi 008) — hanya admin yang bisa.
import { useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { logAudit, supabase } from '../lib/supabase'
import { isMissingColumnError } from '../lib/guarded'
import { jenjangLabel, JENJANG_OPTIONS } from '../lib/jenjang'
import type { Jenjang, Profile, Role } from '../lib/types'
import PageHeader from '../components/PageHeader'
import EmptyState from '../components/EmptyState'
import { friendlyError } from '../lib/friendlyError'

const ROLE_LABEL: Record<Role, string> = { siswa: 'Sineas', mentor: 'Mentor Sineas', admin: 'Admin', founder: 'Founder' }

// P65: paginasi server seperti direktori sekolah admin (20 per halaman).
const PAGE_SIZE = 20

export default function AdminUsersPage() {
  const { user, profile } = useAuth()
  const [profiles, setProfiles] = useState<Profile[] | null>(null)
  const [filter, setFilter] = useState<'semua' | Role>('semua')
  // Fase 1 jenjang (migrasi 090): filter jenjang siswa + kolom jenjang.
  // jenjangReady=false bila kolomnya belum ada di server (migrasi belum
  // diterapkan) — halaman tetap jalan seperti sebelum Fase 1.
  const [jenjangFilter, setJenjangFilter] = useState<'semua' | Jenjang | 'belum'>('semua')
  const [jenjangReady, setJenjangReady] = useState(true)
  const [query, setQuery] = useState('')
  const [queryDebounced, setQueryDebounced] = useState('')
  const [page, setPage] = useState(0)
  const [total, setTotal] = useState(0)
  const [roleCounts, setRoleCounts] = useState({ siswa: 0, mentor: 0, admin: 0, founder: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  async function handleRoleChange(p: Profile, nextRole: Role) {
    if (!user || p.id === user.id || nextRole === p.role || busyId) return
    if (
      !window.confirm(
        `Ubah peran ${p.name ?? p.email ?? ''} dari ${ROLE_LABEL[p.role]} menjadi ${ROLE_LABEL[nextRole]}? Perubahan ini tercatat di log audit.`,
      )
    )
      return
    setBusyId(p.id)
    const prevRole = p.role
    const { error: updErr } = await supabase.from('profiles').update({ role: nextRole }).eq('id', p.id)
    if (updErr) {
      setNotice(friendlyError(updErr, 'Gagal mengubah peran.', { context: true }))
      setBusyId(null)
      return
    }
    // Audit log best-effort (logAudit tidak pernah melempar).
    await logAudit('user.role_changed', 'profiles', p.id, { user_id: p.id, from: prevRole, to: nextRole })
    setProfiles((prev) => (prev ?? []).map((row) => (row.id === p.id ? { ...row, role: nextRole } : row)))
    setNotice(`Peran ${p.name ?? p.email ?? ''} diubah menjadi ${ROLE_LABEL[nextRole]}.`)
    setBusyId(null)
  }

  async function handleJenjangChange(p: Profile, next: Jenjang | null) {
    if (!user || busyId || (p.jenjang ?? null) === next) return
    setBusyId(p.id)
    const { error: updErr } = await supabase
      .from('profiles')
      .update({ jenjang: next })
      .eq('id', p.id)
    if (updErr) {
      setNotice(
        isMissingColumnError(updErr)
          ? 'Penanda jenjang belum aktif di server (migrasi 090 belum diterapkan).'
          : friendlyError(updErr, 'Gagal mengubah jenjang.', { context: true }),
      )
      setBusyId(null)
      return
    }
    await logAudit('user.jenjang_changed', 'profiles', p.id, {
      user_id: p.id,
      from: p.jenjang ?? null,
      to: next,
    })
    setProfiles((prev) =>
      (prev ?? []).map((row) => (row.id === p.id ? { ...row, jenjang: next } : row)),
    )
    setNotice(
      `Jenjang ${p.name ?? p.email ?? ''} diubah menjadi ${next ? jenjangLabel(next) : 'belum ditandai'}.`,
    )
    setBusyId(null)
  }

  async function handleJenjangDiampuToggle(p: Profile, jenjang: Jenjang, checked: boolean) {
    if (!user || busyId) return
    const current = p.jenjang_diampu ?? []
    const next = checked
      ? [...current, jenjang]
      : current.filter((v) => v !== jenjang)
    setBusyId(p.id)
    const { error: updErr } = await supabase
      .from('profiles')
      .update({ jenjang_diampu: next.length > 0 ? next : null })
      .eq('id', p.id)
    if (updErr) {
      setNotice(
        isMissingColumnError(updErr)
          ? 'Penanda jenjang belum aktif di server (migrasi 090 belum diterapkan).'
          : friendlyError(updErr, 'Gagal mengubah jenjang yang diampu.', { context: true }),
      )
      setBusyId(null)
      return
    }
    await logAudit('user.jenjang_diampu_changed', 'profiles', p.id, {
      user_id: p.id,
      from: current,
      to: next,
    })
    setProfiles((prev) =>
      (prev ?? []).map((row) =>
        row.id === p.id ? { ...row, jenjang_diampu: next.length > 0 ? next : null } : row,
      ),
    )
    setBusyId(null)
  }

  async function handleDeleteUser(p: Profile) {
    // Pengaman: admin hanya menghapus siswa (mentor/admin/Founder urusan Founder).
    if (!user || p.id === user.id || p.role !== 'siswa' || busyId) return
    if (
      !window.confirm(
        `Hapus pengguna ${p.name ?? p.email ?? ''} (${p.email ?? 'tanpa email'}) secara permanen? Pendaftaran kursus, tugas, dan semua data terkait pengguna ini ikut terhapus dan tidak bisa dibatalkan.`,
      )
    )
      return
    setBusyId(p.id)
    const { error: delErr } = await supabase.from('profiles').delete().eq('id', p.id)
    if (delErr) {
      setNotice(friendlyError(delErr, 'Gagal menghapus pengguna.', { context: true }))
      setBusyId(null)
      return
    }
    // Audit log best-effort (logAudit tidak pernah melempar).
    await logAudit('user.deleted', 'profiles', p.id, { user_id: p.id, email: p.email ?? null, role: p.role })
    setProfiles((prev) => (prev ?? []).filter((row) => row.id !== p.id))
    setTotal((prev) => Math.max(0, prev - 1))
    setRoleCounts((prev) => {
      const next = { ...prev }
      next[p.role] = Math.max(0, next[p.role] - 1)
      return next
    })
    setNotice(`Pengguna ${p.name ?? p.email ?? ''} berhasil dihapus.`)
    setBusyId(null)
  }

  // Debounce pencarian seperti direktori sekolah (300 ms).
  useEffect(() => {
    const t = setTimeout(() => setQueryDebounced(query), 300)
    return () => clearTimeout(t)
  }, [query])

  useEffect(() => {
    if (!user) return
    let cancelled = false
    async function load() {
      try {
        // Filter + pencarian dikerjakan server, lalu dipaginasi (.range)
        // seperti direktori sekolah — bukan lagi memuat semua profil.
        // Kolom jenjang (migrasi 090) ikut diminta; sebelum migrasinya
        // diterapkan query diulang tanpa kolom itu (halaman tetap jalan,
        // filter/kolom jenjang disembunyikan dengan pemberitahuan).
        const buildListQuery = (withJenjang: boolean) => {
          let listQuery = supabase
            .from('profiles')
            .select(
              withJenjang
                ? 'id,email,name,username,role,photo_url,phone,city,school,kelas,jenjang,jenjang_diampu,created_at'
                : 'id,email,name,username,role,photo_url,phone,city,school,kelas,created_at',
              { count: 'exact' },
            )
          if (filter !== 'semua') listQuery = listQuery.eq('role', filter)
          if (withJenjang && jenjangFilter !== 'semua') {
            listQuery =
              jenjangFilter === 'belum'
                ? listQuery.is('jenjang', null)
                : listQuery.eq('jenjang', jenjangFilter)
          }
          const q = queryDebounced.trim()
          if (q.length > 0) {
            const safe = q.replace(/[%(),]/g, '')
            listQuery = listQuery.or(
              `name.ilike.%${safe}%,username.ilike.%${safe}%,email.ilike.%${safe}%,city.ilike.%${safe}%`,
            )
          }
          return listQuery
            .order('created_at', { ascending: false })
            .range(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE - 1)
        }
        const [firstPageRes, countRes] = await Promise.all([
          buildListQuery(true),
          // Jumlah per peran untuk pill (tidak terpengaruh filter/pencarian).
          Promise.all(
            (['siswa', 'mentor', 'admin', 'founder'] as Role[]).map(async (r) => {
              const { count } = await supabase
                .from('profiles')
                .select('id', { count: 'exact', head: true })
                .eq('role', r)
              return [r, count ?? 0] as const
            }),
          ),
        ])
        let pageRes = firstPageRes
        if (pageRes.error && isMissingColumnError(pageRes.error)) {
          if (!cancelled) setJenjangReady(false)
          pageRes = await buildListQuery(false)
        } else if (!pageRes.error && !cancelled) {
          setJenjangReady(true)
        }
        if (pageRes.error) throw pageRes.error
        if (!cancelled) {
          setProfiles((pageRes.data ?? []) as unknown as Profile[])
          setTotal(pageRes.count ?? 0)
          setRoleCounts({
            siswa: countRes.find(([r]) => r === 'siswa')?.[1] ?? 0,
            mentor: countRes.find(([r]) => r === 'mentor')?.[1] ?? 0,
            admin: countRes.find(([r]) => r === 'admin')?.[1] ?? 0,
            founder: countRes.find(([r]) => r === 'founder')?.[1] ?? 0,
          })
        }
      } catch (err) {
        if (!cancelled) setError(friendlyError(err, 'Gagal memuat pengguna.'))
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [user, filter, jenjangFilter, queryDebounced, page])

  // Halaman ini sudah difilter di server (peran + pencarian).
  const filtered = profiles ?? []

  const counts = {
    semua: roleCounts.siswa + roleCounts.mentor + roleCounts.admin + roleCounts.founder,
    siswa: roleCounts.siswa,
    mentor: roleCounts.mentor,
    admin: roleCounts.admin,
  }

  // P73: penjaga peran di dalam halaman (pola yang sama seperti halaman
  // admin lain) — jangan hanya mengandalkan RoleRoute di App.tsx.
  if (profile?.role !== 'admin') {
    return (
      <div className="page">
        <h1>Pengguna</h1>
        <p className="empty">Halaman ini hanya untuk admin.</p>
      </div>
    )
  }

  return (
    <div className="page">
      <PageHeader
        icon="community"
        title="Pengguna"
        subtitle="Semua akun terdaftar. Perubahan peran dan penghapusan tercatat di log audit."
      />
      {notice && <p className="notice-box">{notice}</p>}
      <p className="muted">Admin mengelola peran siswa ↔ mentor dan jenjang. Mengangkat/menurunkan admin &amp; Founder, serta menghapus mentor/admin/Founder, hanya Founder. Peran mentor juga berubah otomatis saat lamaran disetujui.</p>
      {loading && <p className="muted">Memuat pengguna…</p>}
      {error && <p className="error-box">{error}</p>}
      {!loading && !error && profiles !== null && (
        <>
          <div className="dash-section-head"><h2>Daftar Pengguna</h2></div>
          <div className="pill-tabs" role="tablist" aria-label="Filter pengguna per peran">
            <button type="button" className={filter === 'semua' ? 'pill-tab active' : 'pill-tab'} onClick={() => { setFilter('semua'); setPage(0) }}>Semua ({counts.semua})</button>
            <button type="button" className={filter === 'siswa' ? 'pill-tab active' : 'pill-tab'} onClick={() => { setFilter('siswa'); setPage(0) }}>Siswa ({counts.siswa})</button>
            <button type="button" className={filter === 'mentor' ? 'pill-tab active' : 'pill-tab'} onClick={() => { setFilter('mentor'); setPage(0) }}>Mentor ({counts.mentor})</button>
            <button type="button" className={filter === 'admin' ? 'pill-tab active' : 'pill-tab'} onClick={() => { setFilter('admin'); setPage(0) }}>Admin ({counts.admin})</button>
          </div>
          {jenjangReady ? (
            <div className="pill-tabs" role="group" aria-label="Filter pengguna per jenjang siswa">
              <button type="button" className={jenjangFilter === 'semua' ? 'pill-tab active' : 'pill-tab'} onClick={() => { setJenjangFilter('semua'); setPage(0) }}>Semua Jenjang</button>
              {JENJANG_OPTIONS.map((o) => (
                <button key={o.value} type="button" className={jenjangFilter === o.value ? 'pill-tab active' : 'pill-tab'} onClick={() => { setJenjangFilter(o.value); setPage(0) }}>{o.label}</button>
              ))}
              <button type="button" className={jenjangFilter === 'belum' ? 'pill-tab active' : 'pill-tab'} onClick={() => { setJenjangFilter('belum'); setPage(0) }}>Belum Ditandai</button>
            </div>
          ) : (
            <p className="notice-box">Penanda jenjang belum aktif di server (migrasi 090 belum diterapkan) — filter dan kolom jenjang akan muncul setelah migrasi dijalankan.</p>
          )}
          <p className="muted">Pilih peran baru di kolom Peran untuk siswa/mentor (konfirmasi dulu). Baris Founder, admin, dan akunmu sendiri terkunci. Tombol Hapus hanya untuk siswa — penghapusan bersifat permanen dan data terkait ikut terhapus.</p>
          <div className="form" style={{ marginBottom: '1rem' }}>
            <label>
              Cari nama / username / email / kota
              <input
                value={query}
                onChange={(e) => { setQuery(e.target.value); setPage(0) }}
                placeholder="Mis. Nadia, nadia-01, contoh@email.com, Tangerang"
              />
            </label>
          </div>
          <p className="muted">
            {total === 0
              ? 'Tidak ada pengguna yang cocok.'
              : `Menampilkan ${page * PAGE_SIZE + 1}–${Math.min(total, (page + 1) * PAGE_SIZE)} dari ${total.toLocaleString('id-ID')} pengguna`}
          </p>
          {filtered.length === 0 ? (
            <EmptyState message="Tidak ada pengguna yang cocok dengan filter ini. Coba ubah filter atau kata pencarian." />
          ) : (
            <div className="grade-table-wrap users-table-wrap">
              <table className="grade-table users-table">
                {/* Lebar kolom proporsional (total 100%) + table-layout
                    fixed di index.css: semua kolom terlihat di desktop,
                    scroll horizontal hanya di dalam kontainer di layar
                    sempit, kolom Aksi sticky di kanan. */}
                <colgroup>
                  <col style={{ width: '13%' }} />
                  <col style={{ width: '9%' }} />
                  <col style={{ width: '16%' }} />
                  <col style={{ width: '11%' }} />
                  <col style={{ width: '13%' }} />
                  <col style={{ width: '8%' }} />
                  <col style={{ width: '13%' }} />
                  <col style={{ width: '9%' }} />
                  <col style={{ width: '8%' }} />
                </colgroup>
                <thead>
                  <tr>
                    <th>Nama</th>
                    <th>Username</th>
                    <th>Email</th>
                    <th>Peran</th>
                    <th>Jenjang</th>
                    <th>Kota</th>
                    <th>Sekolah / Kelas</th>
                    <th>Terdaftar</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((p) => (
                    <tr key={p.id}>
                      <td className="users-cell-ellipsis" title={p.name ?? undefined}>{p.name ?? '—'}</td>
                      <td className="users-cell-ellipsis" title={p.username ?? undefined}>{p.username ?? '—'}</td>
                      <td className="users-cell-ellipsis" title={p.email ?? undefined}>{p.email ?? '—'}</td>
                      <td>
                        {p.id === user?.id ? (
                          <span className="chip">{ROLE_LABEL[p.role]} (kamu)</span>
                        ) : p.role === 'founder' || p.role === 'admin' ? (
                          <span className="chip" title="Peran ini hanya diubah Founder">{ROLE_LABEL[p.role]} 🔒</span>
                        ) : (
                          <select
                            value={p.role}
                            disabled={busyId === p.id}
                            onChange={(e) => void handleRoleChange(p, e.target.value as Role)}
                            aria-label={`Ubah peran ${p.name ?? p.email ?? ''}`}
                            style={{ fontFamily: 'inherit', padding: '0.5rem 0.7rem', borderRadius: 8, border: '1px solid var(--light-grey)' }}
                          >
                            <option value="siswa">Siswa</option>
                            <option value="mentor">Mentor</option>
                          </select>
                        )}
                      </td>
                      <td>
                        {!jenjangReady || p.role === 'admin' || p.role === 'founder' ? (
                          <span className="muted">—</span>
                        ) : p.role === 'siswa' ? (
                          <select
                            value={p.jenjang ?? ''}
                            disabled={busyId === p.id}
                            onChange={(e) =>
                              void handleJenjangChange(
                                p,
                                e.target.value === '' ? null : (e.target.value as Jenjang),
                              )
                            }
                            aria-label={`Ubah jenjang ${p.name ?? p.email ?? ''}`}
                            style={{ fontFamily: 'inherit', padding: '0.5rem 0.7rem', borderRadius: 8, border: '1px solid var(--light-grey)' }}
                          >
                            <option value="">Belum ditandai</option>
                            {JENJANG_OPTIONS.map((o) => (
                              <option key={o.value} value={o.value}>{o.label}</option>
                            ))}
                          </select>
                        ) : (
                          <span
                            title="Jenjang yang diampu mentor (penanda; alur pengajuan mengampu tidak berubah)"
                            style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}
                          >
                            {JENJANG_OPTIONS.map((o) => (
                              <label
                                key={o.value}
                                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
                              >
                                <input
                                  type="checkbox"
                                  checked={(p.jenjang_diampu ?? []).includes(o.value)}
                                  disabled={busyId === p.id}
                                  onChange={(e) =>
                                    void handleJenjangDiampuToggle(p, o.value, e.target.checked)
                                  }
                                  aria-label={`Jenjang ${o.label} yang diampu ${p.name ?? p.email ?? ''}`}
                                />
                                {o.label}
                              </label>
                            ))}
                          </span>
                        )}
                      </td>
                      <td>{p.city ?? '—'}</td>
                      <td
                        className="users-cell-ellipsis"
                        title={p.school ? `${p.school}${p.kelas ? ` · ${p.kelas}` : ''}` : undefined}
                      >
                        {p.school ?? '—'}
                        {p.kelas ? ` · ${p.kelas}` : ''}
                      </td>
                      <td className="users-cell-ellipsis">
                        {new Date(p.created_at).toLocaleDateString('id-ID', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </td>
                      <td>
                        {p.id === user?.id || p.role !== 'siswa' ? (
                          <span className="muted" title={p.role === 'siswa' ? undefined : 'Hanya Founder yang menghapus mentor/admin/Founder'}>—</span>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-ghost btn-small"
                            disabled={busyId === p.id}
                            onClick={() => void handleDeleteUser(p)}
                            aria-label={`Hapus pengguna ${p.name ?? p.email ?? ''}`}
                          >
                            Hapus
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {filtered.length > 0 && (
            <div className="form-actions">
              <button type="button" className="btn btn-ghost btn-small" disabled={page === 0 || loading} onClick={() => setPage((p) => Math.max(0, p - 1))}>← Sebelumnya</button>
              <span className="muted">Halaman {page + 1} dari {Math.max(1, Math.ceil(total / PAGE_SIZE))}</span>
              <button type="button" className="btn btn-ghost btn-small" disabled={(page + 1) * PAGE_SIZE >= total || loading} onClick={() => setPage((p) => p + 1)}>Berikutnya →</button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
