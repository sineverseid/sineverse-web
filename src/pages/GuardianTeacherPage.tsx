// SINEVERSE — halaman Moderator SMP (model terbuka nasional).
// Mentor moderator memoderasi antrean pra-moderasi + laporan komunitas
// nasional pelajar SMP. Model sekolah dampingan sudah dicabut dari UI
// (keputusan Founder 12 Des 2026); tabel guardian_teachers tetap di DB
// sebagai kompatibilitas. Moderator TIDAK menggantikan persetujuan
// orang tua/wali.
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import PageHeader from '../components/PageHeader'
import WorkspaceNav from '../components/WorkspaceNav'
import { useAuth } from '../context/AuthContext'
import { fmtDate } from '../lib/guarded'
import { isSmpCourse } from '../lib/jenjang'
import { SMP_RUBRIC_LEVELS } from '../lib/smpBadges'
import {
  fetchAssignmentsForLessons,
  fetchCourseLessons,
  fetchCourses,
  fetchRubricForAssignment,
} from '../lib/supabase'
import type { RubricWithCriteria } from '../lib/types'
import { MENTOR_NAV } from '../lib/workspaceNav'
import {
  fetchOpenReports,
  fetchPendingModeration,
  moderateSmpContent,
  resolveReport,
} from '../lib/childSafety'
import type { PendingModerationItem, SmpReport } from '../lib/childSafety'
import { targetTypeLabel } from '../lib/moderation'
import { friendlyError } from '../lib/friendlyError'

export default function GuardianTeacherPage() {
  const { user, profile } = useAuth()
  const canModerateSmp =
    profile?.role === 'admin' ||
    (profile?.role === 'mentor' && (profile.jenjang_diampu ?? []).includes('smp'))
  const [pending, setPending] = useState<PendingModerationItem[] | null>(null)
  const [reports, setReports] = useState<SmpReport[] | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  // Rubrik proyek akhir SMP (Fase 3): mentor moderator membaca rubrik
  // yang sama dengan yang dilihat siswa. null = belum dimuat;
  // { rubric: null } = kursus/rubrik belum tersedia di server.
  const [smpRubric, setSmpRubric] = useState<{
    courseTitle: string
    assignmentTitle: string
    rubric: RubricWithCriteria | null
  } | null>(null)

  const load = useCallback(async () => {
    if (!user) return
    setLoading(true)
    try {
      const [queue, openReports] = await Promise.all([
        fetchPendingModeration(),
        fetchOpenReports(),
      ])
      setPending(queue)
      setReports(openReports)
    } catch {
      setError('Data mentor moderator gagal dimuat. Coba muat ulang halaman ini.')
    } finally {
      setLoading(false)
    }
  }, [user])

  useEffect(() => {
    void load()
  }, [load])

  // Rubrik proyek akhir kursus SMP dimuat terpisah: kegagalannya (mis.
  // migrasi 092 belum diterapkan) hanya mengosongkan bagian rubrik.
  useEffect(() => {
    let cancelled = false
    async function loadRubric() {
      try {
        const courses = await fetchCourses()
        const smp = courses.find((c) => isSmpCourse(c))
        if (!smp) {
          if (!cancelled) setSmpRubric({ courseTitle: '', assignmentTitle: '', rubric: null })
          return
        }
        const lessons = await fetchCourseLessons(smp.id)
        const assignments = await fetchAssignmentsForLessons(lessons.map((l) => l.id))
        const final = assignments.find((a) => a.kind === 'final_practice')
        const rubric = final ? await fetchRubricForAssignment(final.id) : null
        if (!cancelled) {
          setSmpRubric({
            courseTitle: smp.title,
            assignmentTitle: final?.title ?? '',
            rubric,
          })
        }
      } catch {
        if (!cancelled) setSmpRubric({ courseTitle: '', assignmentTitle: '', rubric: null })
      }
    }
    void loadRubric()
    return () => {
      cancelled = true
    }
  }, [])

  async function act(fn: () => Promise<string>) {
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      setNotice(await fn())
      await load()
    } catch (err) {
      setError(friendlyError(err, 'Tindakan gagal. Coba lagi.'))
    } finally {
      setBusy(false)
    }
  }


  if (profile && !canModerateSmp) {
    return (
      <div className="page">
        <WorkspaceNav entries={MENTOR_NAV} />
        <h1>Akses terbatas</h1>
        <p className="empty">
          Moderasi SMP hanya untuk admin dan mentor yang mengampu kursus SMP.
        </p>
        <p>
          <Link to="/mentor" className="btn btn-primary">Kembali ke Ruang Kerja Mentor</Link>
        </p>
      </div>
    )
  }

  return (
    <div className="page">
      <WorkspaceNav entries={MENTOR_NAV} />
      <PageHeader
        icon="school"
        title="Moderator SMP"
        subtitle="Pra-moderasi komentar dan laporan komunitas nasional pelajar SMP. Persetujuan orang tua/wali tetap wajib."
      />
      {notice && <p className="notice-box">{notice}</p>}
      {error && <p className="error-box">{error}</p>}
      {loading ? (
        <p className="muted">Memuat…</p>
      ) : pending === null && reports === null ? (
        <p className="notice-box">
          Fitur mentor moderator belum aktif. Coba lagi nanti — bila terus muncul, hubungi admin.
        </p>
      ) : (
        <>
              <section className="section">
                <h2>Antrean Pra-Moderasi Komentar ({pending?.length ?? 0})</h2>
                {(pending ?? []).length === 0 ? (
                  <p className="empty">Tidak ada komentar menunggu moderasi.</p>
                ) : (
                  <ul className="discussion-list">
                    {(pending ?? []).map((item) => (
                      <li key={`${item.targetType}-${item.id}`} className="discussion-item">
                        <p className="discussion-meta">
                          {item.authorName} · {item.context} · {fmtDate(item.createdAt)}
                        </p>
                        <p>{item.body}</p>
                        <p style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            className="btn btn-primary btn-small"
                            disabled={busy}
                            onClick={() =>
                              void act(async () => {
                                await moderateSmpContent(item.targetType, item.id, 'setujui')
                                return 'Komentar disetujui dan tampil.'
                              })
                            }
                          >
                            Setujui
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-small"
                            disabled={busy}
                            onClick={() =>
                              void act(async () => {
                                await moderateSmpContent(item.targetType, item.id, 'tolak')
                                return 'Komentar ditolak dan disembunyikan.'
                              })
                            }
                          >
                            Tolak
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-small"
                            disabled={busy}
                            onClick={() => {
                              if (!window.confirm('Hapus konten ini permanen?')) return
                              void act(async () => {
                                await moderateSmpContent(item.targetType, item.id, 'hapus')
                                return 'Konten dihapus.'
                              })
                            }}
                          >
                            Hapus
                          </button>
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="section">
                <h2>Laporan Terbuka ({reports?.length ?? 0})</h2>
                {(reports ?? []).length === 0 ? (
                  <p className="empty">Tidak ada laporan terbuka.</p>
                ) : (
                  <ul className="discussion-list">
                    {(reports ?? []).map((r) => (
                      <li key={r.id} className="discussion-item">
                        <p className="discussion-meta">
                          {targetTypeLabel(r.target_type)} · dilaporkan {r.reporter_name} ·{' '}
                          {fmtDate(r.created_at)}
                        </p>
                        <p>{r.reason || 'Tanpa alasan tertulis.'}</p>
                        <p style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                          {r.target_id &&
                            ['community_post', 'community_reply', 'discussion', 'film'].includes(
                              r.target_type,
                            ) && (
                              <button
                                type="button"
                                className="btn btn-ghost btn-small"
                                disabled={busy}
                                onClick={() =>
                                  void act(async () => {
                                    await moderateSmpContent(
                                      r.target_type,
                                      r.target_id as string,
                                      r.target_type === 'discussion' ? 'tolak' : 'sembunyikan',
                                      r.reason ?? undefined,
                                    )
                                    if (user) await resolveReport(r.id, 'resolved', user.id)
                                    return 'Konten disembunyikan/ditolak dan laporan diselesaikan.'
                                  })
                                }
                              >
                                Sembunyikan Konten + Selesaikan
                              </button>
                            )}
                          {user && (
                            <button
                              type="button"
                              className="btn btn-ghost btn-small"
                              disabled={busy}
                              onClick={() =>
                                void act(async () => {
                                  await resolveReport(r.id, 'dismissed', user.id)
                                  return 'Laporan diabaikan.'
                                })
                              }
                            >
                              Abaikan
                            </button>
                          )}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
          <section className="section">
            <h2>Rubrik Proyek Akhir SMP</h2>
            <p>
              Penilaian SMP bersifat kualitatif dengan rubrik empat tingkat:{' '}
              {Object.values(SMP_RUBRIC_LEVELS).join(' · ')}. Tidak ada nilai persentase.
              Siswa membaca rubrik yang sama sejak awal kursus.
            </p>
            {smpRubric === null ? (
              <p className="muted">Memuat rubrik…</p>
            ) : smpRubric.rubric === null ? (
              <p className="muted">
                Rubrik proyek akhir belum tersedia. Hubungi admin bila perlu.
              </p>
            ) : (
              <>
                <p className="muted">
                  {smpRubric.courseTitle} · {smpRubric.assignmentTitle}
                </p>
                <h3>{smpRubric.rubric.rubric.title}</h3>
                <ul>
                  {smpRubric.rubric.criteria.map((c) => (
                    <li key={c.id}>
                      <strong>{c.title}</strong>
                      {c.description ? `: ${c.description}` : ''}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>

          <p>
            <Link to="/panduan-guru-pendamping">Panduan Moderator/Mentor</Link> ·{' '}
            <Link to="/kebijakan-perlindungan-anak">Kebijakan Perlindungan Anak</Link>
          </p>
        </>
      )}
    </div>
  )
}
