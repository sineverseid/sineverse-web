// Panel KPI sertifikat mentor (migrasi 127).
// Founder: menyetujui/menerbitkan + mencabut dari panel ini.
// Admin: pemantauan baca-saja (tombol terbit/cabut tidak tampil dan
// server menolak RPC-nya). Angka KPI dari server, data nyata.
import { useCallback, useEffect, useState } from 'react'
import { issueMentorCertificate, revokeCertificate } from '../lib/certificates'
import { friendlyError } from '../lib/friendlyError'
import { getMentorKpiPanel, type MentorKpiRow } from '../lib/mentorKpi'

const tgl = (v: string | null | undefined) =>
  v
    ? new Date(`${v.slice(0, 10)}T00:00:00+07:00`).toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'Asia/Jakarta',
      })
    : 'belum ada data'

function Syarat({ lolos, label, detail }: { lolos: boolean; label: string; detail: string }) {
  return (
    <li style={{ margin: '0.2rem 0' }}>
      <strong style={{ color: lolos ? 'var(--film-green, #16865e)' : '#c0392b' }}>
        {lolos ? 'Lolos' : 'Belum'}
      </strong>{' '}
      {label} — <span className="muted">{detail}</span>
    </li>
  )
}

export default function MentorKpiPanel({ mode }: { mode: 'founder' | 'admin' }) {
  const [rows, setRows] = useState<MentorKpiRow[] | null>(null)
  const [canIssue, setCanIssue] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busyKey, setBusyKey] = useState<string | null>(null)
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [revokeKey, setRevokeKey] = useState<string | null>(null)
  const [revokeReason, setRevokeReason] = useState('')

  const load = useCallback(async () => {
    try {
      const panel = await getMentorKpiPanel()
      setRows(panel.rows)
      setCanIssue(panel.can_issue)
      setError(null)
    } catch (err) {
      setError(friendlyError(err, 'Panel KPI mentor gagal dimuat.'))
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  async function handleIssue(row: MentorKpiRow) {
    const key = `${row.mentor_id}:${row.course_id}`
    setBusyKey(key)
    setError(null)
    setNotice(null)
    try {
      const result = await issueMentorCertificate(
        row.mentor_id,
        row.course_id,
        notes[key]?.trim() || null,
      )
      setNotice(
        result.alreadyIssued
          ? `Sertifikat mentor ${row.mentor_name} untuk ${row.course_title} sudah valid: ${result.serial}.`
          : `Sertifikat mentor terbit: ${result.serial} (${row.mentor_name} — ${row.course_title}). Mentor menerima notifikasi.`,
      )
      await load()
    } catch (err) {
      setError(friendlyError(err, 'Gagal menerbitkan sertifikat mentor.'))
    } finally {
      setBusyKey(null)
    }
  }

  async function handleRevoke(row: MentorKpiRow) {
    if (!row.certificate || !revokeReason.trim()) return
    const key = `${row.mentor_id}:${row.course_id}`
    setBusyKey(key)
    setError(null)
    setNotice(null)
    try {
      await revokeCertificate(row.certificate.id, revokeReason.trim())
      setNotice(
        `Sertifikat ${row.certificate.serial} dicabut. Mentor menerima notifikasi beserta alasannya; terbit ulang bisa dilakukan bila KPI masih lolos.`,
      )
      setRevokeKey(null)
      setRevokeReason('')
      await load()
    } catch (err) {
      setError(friendlyError(err, 'Gagal mencabut sertifikat mentor.'))
    } finally {
      setBusyKey(null)
    }
  }

  const eligible = (rows ?? []).filter((r) => r.kpi.eligible && r.certificate?.status !== 'valid')
  const sorted = [...(rows ?? [])].sort((a, b) =>
    a.kpi.eligible === b.kpi.eligible
      ? a.mentor_name.localeCompare(b.mentor_name)
      : a.kpi.eligible
        ? -1
        : 1,
  )

  return (
    <div>
      <p className="muted">
        Sertifikat mentor berbasis KPI nyata per mentor per kursus per periode, diterbitkan{' '}
        <strong>Founder</strong>. Syarat: mengampu ≥3 bulan atau satu angkatan selesai, ≥5 siswa
        aktif dibimbing, ≥90% tugas dinilai maks 3 hari per tugas, rating siswa ≥4/5 bila ada
        rating (belum ada rating ditandai &quot;belum ada data&quot; dan tidak menggagalkan), dan
        tanpa pelanggaran terbukti.
        {mode === 'admin'
          ? ' Admin hanya memantau panel ini — penerbitan dan pencabutan dilakukan Founder.'
          : ''}
      </p>
      {error && <p className="error-box">{error}</p>}
      {notice && <p className="notice-box">{notice}</p>}
      {rows === null && !error && <p className="muted">Memuat KPI mentor…</p>}
      {rows !== null && (
        <>
          <p>
            <strong>Lolos semua syarat &amp; belum bersertifikat valid: {eligible.length}</strong>
            {eligible.length > 0
              ? ` — ${eligible.map((r) => `${r.mentor_name} (${r.course_title})`).join('; ')}`
              : ''}
          </p>
          {sorted.length === 0 && <p className="empty">Belum ada mentor pengampu kursus.</p>}
          {sorted.map((row) => {
            const k = row.kpi
            const key = `${row.mentor_id}:${row.course_id}`
            const cert = row.certificate
            return (
              <div
                key={key}
                style={{
                  border: '1px solid var(--light-grey, #d9dee6)',
                  borderRadius: 10,
                  padding: '0.9rem 1rem',
                  margin: '0.75rem 0',
                }}
              >
                <p style={{ margin: '0 0 0.3rem' }}>
                  <strong>{row.mentor_name}</strong> — {row.course_title}{' '}
                  <span className="muted">
                    ({k.is_main && k.is_co_mentor
                      ? 'mentor utama + pendamping'
                      : k.is_main
                        ? 'mentor utama'
                        : 'mentor pendamping'})
                  </span>{' '}
                  {k.eligible ? (
                    <span className="pill-active">KPI lolos</span>
                  ) : (
                    <span className="chip">KPI belum lolos</span>
                  )}
                </p>
                <ul style={{ margin: '0.3rem 0', paddingLeft: '1.1rem' }}>
                  <Syarat
                    lolos={k.syarat.masa_mengampu}
                    label="Masa mengampu"
                    detail={
                      k.started_at
                        ? `sejak ${tgl(k.started_at)} (${k.months ?? '—'} bulan), ${k.graduates} siswa lulus kursus ini`
                        : `tanggal mulai mengampu belum ada data, ${k.graduates} siswa lulus kursus ini`
                    }
                  />
                  <Syarat
                    lolos={k.syarat.siswa_aktif}
                    label="Siswa aktif dibimbing"
                    detail={`${k.active_students} aktif dari ${k.enrolled_students} terdaftar (minimal 5)`}
                  />
                  <Syarat
                    lolos={k.syarat.tugas_dinilai}
                    label="Tugas dinilai"
                    detail={
                      k.submissions_total > 0
                        ? `${k.submissions_graded}/${k.submissions_total} dinilai (${k.graded_pct ?? '—'}%), ${k.graded_late} lewat 3 hari, ${k.overdue_ungraded} belum dinilai lewat 3 hari${k.graded_unknown_timing > 0 ? `, ${k.graded_unknown_timing} dinilai tanpa data waktu` : ''}`
                        : 'belum ada tugas terkumpul di kursus ini'
                    }
                  />
                  <Syarat
                    lolos={k.syarat.rating}
                    label="Rating siswa"
                    detail={
                      k.rating_no_data
                        ? 'belum ada data rating (tidak menggagalkan, Founder melihat tanda ini)'
                        : `${k.rating_avg}/5 dari ${k.rating_count} rating (minimal 4/5)`
                    }
                  />
                  <Syarat
                    lolos={k.syarat.tanpa_pelanggaran}
                    label="Tanpa pelanggaran terbukti"
                    detail={`${k.violations} pelanggaran terbukti${k.open_reports > 0 ? `, ${k.open_reports} laporan masih terbuka (belum terbukti)` : ''}`}
                  />
                </ul>
                <p className="muted" style={{ margin: '0.3rem 0' }}>
                  Periode mengampu nyata: {tgl(k.period_start)} s.d. {tgl(k.period_end)}
                </p>
                {cert && (
                  <p style={{ margin: '0.3rem 0' }}>
                    Sertifikat: <strong>{cert.serial}</strong> —{' '}
                    {cert.status === 'valid'
                      ? `valid, terbit ${tgl(cert.issued_at)}, periode ${tgl(cert.period_start)} s.d. ${tgl(cert.period_end)}`
                      : `dicabut ${tgl(cert.revoked_at)}${cert.revocation_reason ? ` — alasan: ${cert.revocation_reason}` : ''}`}
                  </p>
                )}
                {mode === 'founder' && canIssue && cert?.status !== 'valid' && (
                  <div style={{ marginTop: '0.5rem' }}>
                    <label>
                      Catatan apresiasi (opsional, tercetak di sertifikat)
                      <input
                        value={notes[key] ?? ''}
                        onChange={(e) => setNotes((prev) => ({ ...prev, [key]: e.target.value }))}
                        maxLength={140}
                        placeholder="Mis. membimbing angkatan pertama sampai lulus"
                        style={{
                          fontFamily: 'inherit',
                          padding: '0.6rem 0.8rem',
                          borderRadius: 8,
                          border: '1px solid var(--light-grey, #d9dee6)',
                          width: '100%',
                          boxSizing: 'border-box',
                        }}
                      />
                    </label>
                    <p style={{ margin: '0.5rem 0 0' }}>
                      <button
                        type="button"
                        className="btn btn-primary"
                        disabled={!k.eligible || busyKey === key}
                        onClick={() => void handleIssue(row)}
                      >
                        {busyKey === key
                          ? 'Menerbitkan…'
                          : k.eligible
                            ? 'Setujui & Terbitkan Sertifikat Mentor'
                            : 'KPI Belum Lolos'}
                      </button>
                    </p>
                  </div>
                )}
                {mode === 'founder' && canIssue && cert?.status === 'valid' && (
                  <div style={{ marginTop: '0.5rem' }}>
                    {revokeKey === key ? (
                      <>
                        <label>
                          Alasan pencabutan (wajib, dikirim ke mentor)
                          <input
                            value={revokeReason}
                            onChange={(e) => setRevokeReason(e.target.value)}
                            style={{
                              fontFamily: 'inherit',
                              padding: '0.6rem 0.8rem',
                              borderRadius: 8,
                              border: '1px solid var(--light-grey, #d9dee6)',
                              width: '100%',
                              boxSizing: 'border-box',
                            }}
                          />
                        </label>
                        <p style={{ margin: '0.5rem 0 0' }}>
                          <button
                            type="button"
                            className="btn btn-primary"
                            disabled={!revokeReason.trim() || busyKey === key}
                            onClick={() => void handleRevoke(row)}
                          >
                            {busyKey === key ? 'Mencabut…' : 'Ya, cabut sertifikat'}
                          </button>{' '}
                          <button
                            type="button"
                            className="btn btn-secondary"
                            onClick={() => setRevokeKey(null)}
                          >
                            Batal
                          </button>
                        </p>
                      </>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => {
                          setRevokeKey(key)
                          setRevokeReason('')
                        }}
                      >
                        Cabut Sertifikat
                      </button>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </>
      )}
    </div>
  )
}
