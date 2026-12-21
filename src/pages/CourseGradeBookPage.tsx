// SINEVERSE — Grade Book per course (D25, pola Mentari, migrasi 088).
//
// ATM dari screenshot Mentari "Grade Book" (referensi-20261128-08):
// tab COURSE | Participant | Grade Book, tombol DOWNLOAD EXCEL, lalu SATU
// kartu per peserta — nama HURUF BESAR + tabel per jenis aktivitas dengan
// sel "x/21" + pil "Score: 84.76". Yang diubah agar pas dengan SINEVERSE:
// tombol + pil hijau (bukan biru Mentari); tanpa kolom NIM (keputusan Arif
// 28 Nov 2026 — peserta tetap Provinsi/Sekolah, tanpa NIS); kolom = 7
// aktivitas pilot (Pretest, Posttest, Penugasan, Forum Diskusi,
// Materi) + Nilai Akhir berbobot; LINK VCON TIDAK punya kolom nilai karena
// kehadirannya tidak tercatat di database (LAPORAN §7.3) — hanya catatan
// kaki + jumlah kelas live terjadwal.
//
// Data ASLI dari RPC get_course_gradebook (migrasi 088): mentor/admin
// melihat semua peserta, siswa hanya barisnya sendiri (dibatasi di RPC).
// Nilai Akhir + status lulus dari server (migrasi 162: final_grade,
// eligible_grade, certificate_serial per peserta). Klien tidak
// menghitung lulus; "Lulus" hanya bila sertifikat valid sudah terbit.
// Komponen klien hanya untuk daftar yang belum dinilai.
// "—" = belum ada nilai, bukan 0.
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { GRADEBOOK_WEIGHTS, PASSING_GRADE } from '../lib/brand'
import {
  buildGradeComponents,
  missingGradeComponents,
  serverGradeVerdict,
} from '../lib/grading'
import { fetchCourse, fetchCourseGradebook, fetchProfileNames, supabase } from '../lib/supabase'
import { isSmpCourse } from '../lib/jenjang'
import CilikGradebook from '../components/CilikGradebook'
import { downloadXlsx, type XlsxCell } from '../lib/xlsx'
import type {
  Course,
  CourseGradeBook,
  GradeBookParticipant,
} from '../lib/types'
import PageHeader from '../components/PageHeader'
import Icon from '../components/icons'
import { friendlyError } from '../lib/friendlyError'

function finalFor(p: GradeBookParticipant) {
  const hasAnyGrade =
    p.pretest.avg !== null ||
    p.posttest.avg !== null ||
    p.tugas.avg_weekly !== null ||
    p.tugas.avg_final !== null ||
    p.forum.discussion_score !== null
  const components = buildGradeComponents(
    {
      pretest: p.pretest.avg,
      posttest: p.posttest.avg,
      weeklyAssignments: p.tugas.avg_weekly,
      finalPractice: p.tugas.avg_final,
      discussion: p.forum.discussion_score,
    },
    GRADEBOOK_WEIGHTS,
    PASSING_GRADE,
  )
  // Migrasi 162: nilai akhir + status lulus dari server, bukan hitungan
  // klien. Komponen di atas hanya untuk daftar yang belum dinilai.
  const verdict = serverGradeVerdict(
    {
      finalGrade: p.final_grade ?? null,
      eligibleGrade: p.eligible_grade ?? null,
      certificateSerial: p.certificate_serial ?? null,
      finalPracticeMin: p.final_practice_min ?? null,
    },
    PASSING_GRADE,
  )
  return {
    hasAnyGrade,
    components,
    missing: missingGradeComponents(components),
    verdict,
    serverFinal: p.final_grade ?? null,
  }
}

function scorePill(avg: number | null, label: string) {
  if (avg === null) return <span className="muted">—</span>
  return (
    <span className="badge-outline-pass">
      {label}: {avg.toFixed(1)}
    </span>
  )
}

function countCell(done: number, total: number) {
  return (
    <strong>
      {done}/{total}
    </strong>
  )
}

function identityLine(p: GradeBookParticipant) {
  const parts = [p.province, p.regency, p.school].filter(
    (x): x is string => x !== null && x.trim() !== '',
  )
  return parts.length > 0 ? parts.join(' · ') : '—'
}

function slugify(title: string) {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
}

export default function CourseGradeBookPage() {
  const { id: courseId } = useParams<{ id: string }>()
  const { user } = useAuth()
  const [course, setCourse] = useState<Course | null>(null)
  const [book, setBook] = useState<CourseGradeBook | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  // Gradebook Sineas Cilik: daftar siswa kursus SMP untuk mentor/admin.
  const [smpStudents, setSmpStudents] = useState<{ id: string; name: string }[] | null>(null)

  useEffect(() => {
    if (!user || !courseId) return
    const currentCourseId = courseId
    const currentUserId = user.id
    let cancelled = false
    async function load() {
      try {
        const c = await fetchCourse(currentCourseId)
        if (cancelled) return
        setCourse(c)
        if (c && isSmpCourse(c)) {
          // Sineas Cilik: gradebook bintang + rubrik per siswa.
          // Siswa hanya melihat dirinya; mentor/admin semua peserta
          // (RLS enrollments yang membatasi).
          const { data: enr, error: enrErr } = await supabase
            .from('enrollments')
            .select('user_id')
            .eq('course_id', c.id)
          if (enrErr) throw enrErr
          let ids = [...new Set(((enr ?? []) as { user_id: string }[]).map((e) => e.user_id))]
          if (ids.length === 0) ids = [currentUserId]
          const names = await fetchProfileNames(ids).catch(() => new Map<string, string>())
          if (cancelled) return
          setSmpStudents(
            ids.map((id) => ({ id, name: names.get(id) ?? 'Siswa Sineas Cilik' })),
          )
          return
        }
        const b = await fetchCourseGradebook(currentCourseId)
        if (cancelled) return
        setBook(b)
      } catch (err) {
        if (!cancelled)
          setError(friendlyError(err, 'Gagal memuat Gradebook.'))
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [user, courseId])

  if (loading) {
    return (
      <div className="page">
        <p className="muted">Memuat Gradebook…</p>
      </div>
    )
  }

  if (course && isSmpCourse(course) && smpStudents) {
    return (
      <div className="page">
        <PageHeader
          icon="grade"
          title={`Gradebook — ${course.title}`}
          subtitle="Bintang, rubrik, dan badge tiap pertemuan."
        />
        <div className="pill-tabs">
          <Link className="pill-tab" to={`/course/${course.id}`}>
            Kursus
          </Link>
          <span className="pill-tab active">Gradebook</span>
        </div>
        {smpStudents.length === 0 ? (
          <p className="empty">Belum ada peserta.</p>
        ) : smpStudents.length === 1 ? (
          <CilikGradebook
            course={course}
            studentId={smpStudents[0].id}
            studentName={smpStudents[0].id === user?.id ? null : smpStudents[0].name}
          />
        ) : (
          smpStudents.map((st, i) => (
            <details key={st.id} open={i === 0} style={{ marginBottom: '1rem' }}>
              <summary style={{ fontWeight: 800, cursor: 'pointer', padding: '0.6rem 0' }}>
                {st.name}
              </summary>
              <CilikGradebook course={course} studentId={st.id} studentName={st.name} />
            </details>
          ))
        )}
      </div>
    )
  }

  if (error || !book || !course) {
    return (
      <div className="page">
        <p className="error-box">{error ?? 'Gradebook tidak ditemukan.'}</p>
        <p>
          <Link to="/akademi">Kembali ke Akademi</Link>
        </p>
      </div>
    )
  }

  const today = new Date().toISOString().slice(0, 10)
  const downloadExcel = () => {
    const rows: XlsxCell[][] = [
      [
        'Nama',
        'Provinsi',
        'Kab/Kota',
        'Asal Sekolah',
        'Pretest',
        'Skor Pretest',
        'Posttest',
        'Skor Posttest',
        'Penugasan',
        'Skor Tugas Mingguan',
        'Skor Tugas Akhir',
        'Forum Diskusi',
        'Postingan Forum',
        'Skor Diskusi',
        'Materi',
        'Nilai Akhir',
        'Status',
      ],
      ...book.participants.map((p) => {
        const { hasAnyGrade, missing, verdict, serverFinal } = finalFor(p)
        return [
          p.name ?? '—',
          p.province ?? '—',
          p.regency ?? '—',
          p.school ?? '—',
          `${p.pretest.done}/${p.pretest.total}`,
          p.pretest.avg,
          `${p.posttest.done}/${p.posttest.total}`,
          p.posttest.avg,
          `${p.tugas.done}/${p.tugas.total}`,
          p.tugas.avg_weekly,
          p.tugas.avg_final,
          `${p.forum.done}/${p.forum.total}`,
          p.forum.posts,
          p.forum.discussion_score,
          `${p.materi.done}/${p.materi.total}`,
          serverFinal,
          !hasAnyGrade
            ? 'Belum ada nilai'
            : verdict.label === 'Belum lengkap'
              ? missing.length > 0
                ? `Belum lengkap (belum dinilai: ${missing.join(', ')})`
                : 'Belum lengkap (ada komponen belum dinilai)'
              : verdict.detail
                ? `${verdict.label} — ${verdict.detail}`
                : verdict.label,
        ] as XlsxCell[]
      }),
    ]
    downloadXlsx(`grade-book-${slugify(book.course_title)}-${today}.xlsx`, 'Gradebook', rows)
  }

  return (
    <div className="page">
      <PageHeader
        icon="grade"
        title={`Gradebook — ${book.course_title}`}
        subtitle={
          book.viewer_scope === 'all'
            ? `${book.participants.length} peserta · ${book.lessons_total} pertemuan.`
            : `Nilaimu saja · ${book.lessons_total} pertemuan.`
        }
      />

      {/* Tab ala Mentari: COURSE | Grade Book (aktif). */}
      <div
        style={{
          display: 'flex',
          gap: '0.75rem',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: '1rem',
        }}
      >
        <div className="pill-tabs" style={{ marginBottom: 0 }}>
          <Link className="pill-tab" to={`/course/${book.course_id}`}>
            Kursus
          </Link>
          <span className="pill-tab active">Gradebook</span>
        </div>
        <button type="button" className="btn btn-primary" onClick={downloadExcel}>
          <Icon name="download" size={18} /> Download Excel
        </button>
      </div>

      {book.participants.length === 0 ? (
        <p className="empty">Belum ada peserta.</p>
      ) : (
        book.participants.map((p) => {
          const { hasAnyGrade, missing, verdict, serverFinal } = finalFor(p)
          return (
            <section key={p.user_id} className="activity-card" aria-label={p.name ?? 'Peserta'}>
              <p
                style={{
                  margin: '0 0 0.25rem',
                  fontSize: '1.15rem',
                  fontWeight: 800,
                  textTransform: 'uppercase',
                }}
              >
                {p.name ?? '—'}
              </p>
              <p className="muted" style={{ margin: '0 0 0.75rem' }}>
                {identityLine(p)}
              </p>
              <div className="grade-table-wrap">
                <table className="grade-table">
                  <thead>
                    <tr>
                      <th style={{ whiteSpace: 'nowrap' }}>Pretest</th>
                      <th style={{ whiteSpace: 'nowrap' }}>Posttest</th>
                      <th style={{ whiteSpace: 'nowrap' }}>Tugas</th>
                      <th style={{ whiteSpace: 'nowrap' }}>Diskusi</th>
                      <th style={{ whiteSpace: 'nowrap' }}>Materi</th>
                      <th style={{ whiteSpace: 'nowrap' }}>Nilai Akhir</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>
                        {countCell(p.pretest.done, p.pretest.total)}
                        <br />
                        {scorePill(p.pretest.avg, 'Score')}
                      </td>
                      <td>
                        {countCell(p.posttest.done, p.posttest.total)}
                        <br />
                        {scorePill(p.posttest.avg, 'Score')}
                      </td>
                      <td>
                        {countCell(p.tugas.done, p.tugas.total)}
                        <br />
                        {scorePill(
                          p.tugas.avg_weekly ?? p.tugas.avg_final,
                          'Score',
                        )}
                      </td>
                      <td>
                        {countCell(p.forum.done, p.forum.total)}
                        <br />
                        <span className="muted" style={{ fontSize: '0.85rem' }}>
                          {p.forum.posts} postingan
                        </span>
                        <br />
                        {scorePill(p.forum.discussion_score, 'Score')}
                      </td>
                      <td>{countCell(p.materi.done, p.materi.total)}</td>
                      <td>
                        {!hasAnyGrade ? (
                          <span className="muted">—</span>
                        ) : serverFinal === null ? (
                          <span className="muted">
                            Belum lengkap
                            <br />
                            <small>
                              {missing.length > 0
                                ? `Belum dinilai: ${missing.join(', ')}`
                                : 'Ada komponen belum dinilai'}
                            </small>
                          </span>
                        ) : (
                          <>
                            <strong>{serverFinal.toFixed(1)}</strong>{' '}
                            <span
                              className={verdict.passed ? 'badge-pass' : 'badge-fail'}
                            >
                              {verdict.label}
                            </span>
                            {verdict.detail && (
                              <>
                                <br />
                                <small className="muted">{verdict.detail}</small>
                              </>
                            )}
                          </>
                        )}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>
          )
        })
      )}

      <p className="muted">
        x/y = selesai / total aktivitas. &ldquo;—&rdquo; = belum dinilai, bukan 0.
      </p>
      <p className="muted">
        {book.vcon_scheduled > 0
          ? `${book.vcon_scheduled} kelas daring terjadwal di kursus ini. `
          : ''}
        Tautan kelas daring tidak ditampilkan; kehadiran tidak tercatat.
      </p>
      <p className="muted">
        Nilai akhir dihitung server dan tampil setelah semua komponen dinilai.
        Lulus tampil setelah sertifikat terbit (lengkap, nilai akhir &ge; {PASSING_GRADE},
        praktik akhir ≥ 70).
      </p>
    </div>
  )
}
