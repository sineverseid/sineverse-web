// SINEVERSE — halaman Guru Pendamping SMP (Fase 2, migrasi 091).
// Mentor mengajukan diri mendampingi satu sekolah SMP, admin
// memverifikasi. Mentor moderator terverifikasi melihat siswa
// sekolahnya, menyiapkan komunitas tertutup sekolah, dan memoderasi
// antrean komentar + laporan sekolahnya. Mentor moderator TIDAK
// menggantikan persetujuan orang tua/wali.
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
  searchSchools,
} from '../lib/supabase'
import type { RubricWithCriteria, School } from '../lib/types'
import { MENTOR_NAV } from '../lib/workspaceNav'
import {
  consentStatusLabel,
  ensureSmpSchoolCommunity,
  fetchGuardianStudents,
  fetchMyGuardianAssignments,
  fetchOpenReports,
  fetchPendingModeration,
  moderateSmpContent,
  requestGuardianAssignment,
  resolveReport,
} from '../lib/childSafety'
import type {
  GuardianStudent,
  GuardianTeacher,
  PendingModerationItem,
  SmpReport,
} from '../lib/childSafety'
import { targetTypeLabel } from '../lib/moderation'

export default function GuardianTeacherPage() {
  const { user, profile } = useAuth()
  const [assignments, setAssignments] = useState<GuardianTeacher[] | null>(null)
  const [students, setStudents] = useState<Record<string, GuardianStudent[]>>({})
  const [pending, setPending] = useState<PendingModerationItem[] | null>(null)
  const [reports, setReports] = useState<SmpReport[] | null>(null)
  const [schoolQuery, setSchoolQuery] = useState('')
  const [schoolResults, setSchoolResults] = useState<School[]>([])
  const [selectedSchool, setSelectedSchool] = useState<School | null>(null)
  const [note, setNote] = useState('')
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
      const [mine, queue, openReports] = await Promise.all([
        fetchMyGuardianAssignments(user.id),
        fetchPendingModeration(),
        fetchOpenReports(),
      ])
      setAssignments(mine)
      setPending(queue)
      setReports(openReports)
      const approved = (mine ?? []).filter((a) => a.status === 'disetujui')
      const entries = await Promise.all(
        approved.map(async (a) => {
          try {
            return [a.school_id, await fetchGuardianStudents(a.school_id)] as const
          } catch {
            return [a.school_id, []] as const
          }
        }),
      )
      setStudents(Object.fromEntries(entries))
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

  useEffect(() => {
    let cancelled = false
    const q = schoolQuery.trim()
    if (q.length < 2 || selectedSchool) {
      setSchoolResults([])
      return
    }
    const timer = window.setTimeout(() => {
      searchSchools(q, undefined, 'smp')
        .then((rows) => {
          if (!cancelled) setSchoolResults(rows)
        })
        .catch(() => {
          if (!cancelled) setSchoolResults([])
        })
    }, 300)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [schoolQuery, selectedSchool])

  async function handleRequest() {
    if (!user || !selectedSchool || busy) return
    setBusy(true)
    setError(null)
    try {
      await requestGuardianAssignment(user.id, selectedSchool.id, note)
      setNotice(
        `Pengajuan mendampingi ${selectedSchool.name} terkirim. Admin akan memverifikasi.`,
      )
      setSelectedSchool(null)
      setSchoolQuery('')
      setNote('')
      await load()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Pengajuan gagal. Mungkin kamu sudah mengajukan sekolah ini.',
      )
    } finally {
      setBusy(false)
    }
  }

  async function act(fn: () => Promise<string>) {
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      setNotice(await fn())
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Tindakan gagal. Coba lagi.')
    } finally {
      setBusy(false)
    }
  }

  const approved = (assignments ?? []).filter((a) => a.status === 'disetujui')

  return (
    <div className="page">
      <WorkspaceNav entries={MENTOR_NAV} />
      <PageHeader
        icon="school"
        title="Moderator SMP"
        subtitle="Awasi komunitas nasional pelajar SMP: pra-moderasi komentar dan laporan. Persetujuan orang tua/wali tetap wajib dan tidak digantikan moderator."
      />
      {notice && <p className="notice-box">{notice}</p>}
      {error && <p className="error-box">{error}</p>}
      {loading ? (
        <p className="muted">Memuat…</p>
      ) : assignments === null ? (
        <p className="notice-box">
          Fitur mentor moderator belum aktif. Coba lagi nanti — bila terus muncul, hubungi admin.
        </p>
      ) : (
        <>
          <section className="section">
            <h2>Sekolah Asal Siswa (opsional)</h2>
            {assignments.length === 0 ? (
              <p className="empty">Belum ada pengajuan. Ajukan sekolah SMP yang kamu dampingi di bawah.</p>
            ) : (
              <ul className="discussion-list">
                {assignments.map((a) => (
                  <li key={a.id} className="discussion-item">
                    <p className="discussion-meta">
                      {a.school_name} · {a.status}
                      {a.verified_at ? ` · terverifikasi ${fmtDate(a.verified_at)}` : ''}
                    </p>
                    {a.status === 'disetujui' && (
                      <>
                        <p>
                          Siswa SMP: {(students[a.school_id] ?? []).length} ·{' '}
                          {(students[a.school_id] ?? [])
                            .map(
                              (s) =>
                                `${s.student_name ?? 'Siswa'} (${s.kelas ?? '—'}, ${consentStatusLabel(s.consent_status)})`,
                            )
                            .join('; ') || 'belum ada siswa terdaftar'}
                        </p>
                        <p>
                          <button
                            type="button"
                            className="btn btn-ghost btn-small"
                            disabled={busy}
                            onClick={() =>
                              void act(async () => {
                                const communityId = await ensureSmpSchoolCommunity(a.school_id)
                                void communityId
                                return `Komunitas ${a.school_name} siap. Buka dari menu Komunitas.`
                              })
                            }
                          >
                            Siapkan Komunitas Pelajar SMP
                          </button>{' '}
                          <Link to="/komunitas">Buka Komunitas</Link>
                        </p>
                      </>
                    )}
                  </li>
                ))}
              </ul>
            )}

            {profile?.role === 'mentor' && (
              <form
                className="form"
                onSubmit={(e) => {
                  e.preventDefault()
                  void handleRequest()
                }}
              >
                <h3>Ajukan Sekolah Dampingan</h3>
                <label>
                  Cari Sekolah SMP
                  <input
                    value={schoolQuery}
                    onChange={(e) => {
                      setSchoolQuery(e.target.value)
                      setSelectedSchool(null)
                    }}
                    placeholder="Ketik nama sekolah SMP…"
                    maxLength={120}
                  />
                  <span className="muted" style={{ fontWeight: 400 }}>
                    {selectedSchool
                      ? `Terpilih: ${selectedSchool.name}`
                      : 'Hanya sekolah berjenjang SMP yang tampil.'}
                  </span>
                </label>
                {schoolResults.length > 0 && (
                  <ul className="school-results">
                    {schoolResults.map((s) => (
                      <li key={s.id}>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedSchool(s)
                            setSchoolQuery(s.name)
                            setSchoolResults([])
                          }}
                        >
                          {s.name}
                          {s.npsn ? ` — NPSN ${s.npsn}` : ''}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                <label>
                  Catatan untuk Admin (opsional)
                  <textarea
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    rows={2}
                    maxLength={500}
                    placeholder="Mis. Guru ekskul multimedia di sekolah ini."
                  />
                </label>
                <button type="submit" className="btn btn-primary" disabled={busy || !selectedSchool}>
                  Ajukan Sekolah Dampingan
                </button>
              </form>
            )}
          </section>

          {approved.length > 0 && (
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
            </>
          )}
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
                Rubrik proyek akhir belum tersedia di server — kursus SMP dan rubriknya masuk
                lewat migrasi 092 yang belum diterapkan.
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
