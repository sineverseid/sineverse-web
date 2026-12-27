// SINEVERSE — Tugas: lihat tugas + rubrik + tenggat, kirim teks dan/atau
// file (bucket submission-files), simpan draft (lokal, per akun + tugas),
// kirim ulang = baris versi baru. Skema 001 tidak punya kolom tenggat /
// rubrik terpisah — deskripsi dipakai sebagai rubrik, dan bila due_date
// (009) belum ada, halaman menyatakan jujur bahwa belum ada tenggat.
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { fmtDate, fmtSize } from '../lib/guarded'
import { fetchEnrollment, fetchSubmissions, supabase, uploadFileToBucket, addSubmissionFiles, fetchRubricForAssignment, fetchSubmissionFiles } from '../lib/supabase'
import { isSmpCourse } from '../lib/jenjang'
import { SMP_RUBRIC_LEVELS, smpRubricLevelLabel } from '../lib/smpBadges'
import type { Assignment, Course, RubricWithCriteria, Submission, SubmissionFile } from '../lib/types'
import { friendlyError } from '../lib/friendlyError'

type AssignmentRow = Assignment & { due_date?: string | null; rubric?: string | null }
type SubmissionRow = Submission & { is_draft?: boolean | null; version?: number | null; is_late?: boolean | null }

export default function AssignmentPage() {
  const { id } = useParams<{ id: string }>()
  const { user, profile } = useAuth()
  // Mode pantau (migrasi 022): admin boleh MEMBUKA tugas untuk memantau,
  // tetapi tidak boleh mengumpulkannya sebagai peserta.
  const isAdmin = profile?.role === 'admin'
  const [assignment, setAssignment] = useState<AssignmentRow | null>(null)
  const [subs, setSubs] = useState<SubmissionRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [content, setContent] = useState('')
  const [files, setFiles] = useState<File[]>([])
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [rubric, setRubric] = useState<RubricWithCriteria | null>(null)
  const [rubricNote, setRubricNote] = useState<string | null>(null)
  const [filesBySubmission, setFilesBySubmission] = useState<Record<string, SubmissionFile[]>>({})
  // Course pemilik tugas — dibutuhkan untuk path upload storage yang
  // sesuai konvensi README (<course-id>/<assignment-id>/<user-id>/...).
  const [courseId, setCourseId] = useState<string | null>(null)
  const [courseTitle, setCourseTitle] = useState<string | null>(null)
  // K3: hanya siswa terdaftar di course pemilik tugas yang boleh submit;
  // mentor course hanya membaca (menilai lewat Antrean Penilaian).
  const [enrolled, setEnrolled] = useState<boolean | null>(null)
  const [isCourseMentor, setIsCourseMentor] = useState(false)
  // Migrasi 152: proyek kecil mingguan Sineas Muda terkunci sampai
  // materi lesson pemilik tugas sudah dibuka (lesson_progress
  // in_progress/completed) — menutup jalan pintas tautan tugas
  // langsung. Syaratnya dibuka, bukan ditandai selesai.
  const [materiOpened, setMateriOpened] = useState<boolean | null>(null)
  // Migrasi 182: praktik akhir terkunci sampai semua tugas mingguan
  // terkumpul + langkah wajib pertemuan terakhir selesai. null =
  // belum dicek (fail-closed untuk siswa).
  const [finalUnlocked, setFinalUnlocked] = useState<boolean | null>(null)
  // Fase 3 SMP: tugas kursus SMP dinilai rubrik empat tingkat, bukan
  // nilai angka/persen. Kolom jenjang belum ada = bukan SMP.
  const [smpAssignment, setSmpAssignment] = useState(false)
  // Signed URL per file lampiran (bucket submission-files privat).
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({})

  const draftKey = user && id ? `sineverse-draft-${user.id}-${id}` : ''

  useEffect(() => {
    if (!id || !user) return
    const assignmentId = id
    const currentUser = user
    let cancelled = false
    async function load() {
      try {
        // Tugas dan daftar submission saya independen (keduanya hanya
        // butuh id) — dimulai paralel; submission baru dipakai setelah
        // tugas dipastikan termuat.
        const subsP = fetchSubmissions(currentUser.id)
        const { data, error: aErr } = await supabase
          .from('assignments')
          .select('*')
          .eq('id', assignmentId)
          .maybeSingle()
        if (aErr) {
          subsP.catch(() => [])
          throw aErr
        }
        if (cancelled) return
        setAssignment(data as AssignmentRow | null)
        if (data && (data as AssignmentRow).kind === 'final_practice') {
          const { data: unlocked, error: rpcError } = await supabase.rpc(
            'final_practice_unlocked',
            { p_user: currentUser.id, p_assignment: assignmentId },
          )
          if (!cancelled) setFinalUnlocked(!rpcError && unlocked === true)
        }
        // Migrasi 152: materi lesson pemilik tugas sudah dibuka?
        // Gagal cek = terkunci (fail-closed); membuka materi lalu
        // kembali ke sini akan mengecek ulang.
        if (data) {
          try {
            const { data: lpRow, error: lpErr } = await supabase
              .from('lesson_progress')
              .select('status')
              .eq('user_id', currentUser.id)
              .eq('lesson_id', (data as AssignmentRow).lesson_id)
              .maybeSingle()
            if (!cancelled) {
              const st = (lpRow as { status?: string } | null)?.status
              setMateriOpened(!lpErr && (st === 'in_progress' || st === 'completed'))
            }
          } catch {
            if (!cancelled) setMateriOpened(false)
          }
        }
        // Tentukan course pemilik tugas (untuk path upload storage).
        // Pakai helper RPC migrasi 014; bila gagal, telusuri lewat
        // lesson -> module -> course.
        let resolvedCourseId: string | null = null
        try {
          const { data: cid, error: cErr } = await supabase.rpc('course_id_for_assignment', { p_assignment_id: assignmentId })
          if (!cErr && typeof cid === 'string' && cid) {
            resolvedCourseId = cid
            if (!cancelled) setCourseId(cid)
          } else {
            const { data: lRow } = await supabase
              .from('lessons')
              .select('module_id, modules(course_id)')
              .eq('id', (data as AssignmentRow).lesson_id)
              .maybeSingle()
            const mid = (lRow as unknown as { modules?: { course_id?: string } } | null)?.modules?.course_id
            if (mid) {
              resolvedCourseId = mid
              if (!cancelled) setCourseId(mid)
            }
          }
        } catch {
          // courseId tetap null; upload file diblokir dengan pesan jujur.
        }
        // K3: cek enrollment + apakah pengguna mentor course ini.
        if (resolvedCourseId) {
          try {
            const [enr, { data: cRow }] = await Promise.all([
              fetchEnrollment(currentUser.id, resolvedCourseId),
              supabase.from('courses').select('mentor_id').eq('id', resolvedCourseId).maybeSingle(),
            ])
            if (!cancelled) {
              setEnrolled(enr !== null)
              setIsCourseMentor((cRow as { mentor_id?: string } | null)?.mentor_id === currentUser.id)
            }
            // Jenjang kursus (migrasi 090): query terpisah supaya kolom
            // yang belum ada tidak menggagalkan cek enrollment di atas.
            try {
              const { data: jRow, error: jErr } = await supabase
                .from('courses')
                .select('jenjang,title')
                .eq('id', resolvedCourseId)
                .maybeSingle()
              if (!cancelled && !jErr && jRow) {
                setCourseTitle((jRow as { title?: string }).title ?? null)
                setSmpAssignment(
                  isSmpCourse({
                    jenjang: (jRow as { jenjang?: Course['jenjang'] }).jenjang,
                  }),
                )
              }
            } catch {
              // Bukan SMP / kolom belum ada: tampilan lama.
            }
          } catch {
            if (!cancelled) setEnrolled(false)
          }
        } else if (!cancelled) {
          setEnrolled(false)
        }
        const all = await subsP
        if (cancelled) return
        const mine = (all as SubmissionRow[])
          .filter((s) => s.assignment_id === assignmentId)
          .sort((a, b) => +new Date(b.submitted_at) - +new Date(a.submitted_at))
        setSubs(mine)
        void loadFilesFor(mine)
        try {
          const r = await fetchRubricForAssignment(assignmentId)
          if (!cancelled) setRubric(r)
        } catch {
          if (!cancelled) setRubricNote('Rubrik terstruktur gagal dimuat, deskripsi di atas tetap bisa dibaca.')
        }
        const saved = draftKey ? localStorage.getItem(draftKey) : null
        if (saved) setContent(saved)
      } catch (err) {
        if (!cancelled) setError(friendlyError(err, 'Gagal memuat tugas.'))
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [id, user, draftKey])

  if (loading) return <div className="page"><p className="muted">Memuat tugas…</p></div>
  if (error) return <div className="page"><p className="error-box">{error}</p></div>
  if (!assignment) return <div className="page"><p className="empty">Tugas tidak ditemukan.</p><Link to="/akademi">Kembali ke Akademi</Link></div>

  const latest = subs.find((s) => !s.is_draft) ?? subs[0]
  // Praktik akhir terkunci untuk siswa yang belum memenuhi gerbang
  // dan belum pernah mengumpulkan; admin/mentor mode pantau dan
  // pengiriman yang sudah ada tetap bisa dibaca.
  const finalLocked =
    assignment.kind === 'final_practice' &&
    !smpAssignment &&
    !isAdmin &&
    !isCourseMentor &&
    enrolled === true &&
    !latest &&
    finalUnlocked !== true
  const nextVersion = subs.reduce((m, s) => Math.max(m, s.version ?? 1), 0) + 1
  const isLate = assignment.due_date ? new Date() > new Date(assignment.due_date) : false

  function handleSaveDraft() {
    if (!draftKey) return
    localStorage.setItem(draftKey, content)
    setNotice('Draf tersimpan di perangkat ini.')
  }

  /** Muat daftar file lampiran tiap submission; gagal muat tidak merusak
   *  halaman, tampilannya jatuh kembali ke tautan file_url tunggal. */
  async function loadFilesFor(list: SubmissionRow[]) {
    const entries = await Promise.all(
      list.map(async (s) => {
        try {
          const rows = await fetchSubmissionFiles(s.id)
          return [s.id, rows] as const
        } catch {
          return [s.id, []] as const
        }
      }),
    )
    setFilesBySubmission(Object.fromEntries(entries))
    // Signed URL per file (bucket submission-files privat): tautan
    // unduhan yang bisa dibuka pemilik / mentor course / admin sesuai
    // policy SELECT. Gagal membuat signed URL = tautan tidak ditampilkan (bucket privat).
    const allFiles = entries.flatMap(([, rows]) => rows)
    const signed = await Promise.all(
      allFiles.map(async (f) => {
        try {
          const { data } = await supabase.storage.from('submission-files').createSignedUrl(f.file_path, 3600)
          return [f.id, data?.signedUrl ?? ''] as const
        } catch {
          return [f.id, ''] as const
        }
      }),
    )
    setSignedUrls(Object.fromEntries(signed.filter(([, u]) => u)))
  }

  /** Daftar semua file lampiran satu submission; bila belum ada baris di
   *  submission_files (pengiriman lama), pakai tautan file_url tunggal. */
  const isImageName = (name: string) => /\.(jpe?g|png|webp|gif|heic|heif|svg)$/i.test(name)

  /** File terkumpul: gambar langsung tampil preview thumbnail rapi
   *  (ketuk untuk membuka ukuran penuh), file lain jadi lampiran. */
  function renderSubmissionFiles(s: SubmissionRow) {
    const rows = filesBySubmission[s.id] ?? []
    if (rows.length > 0) {
      const images = rows.filter((f) => isImageName(f.file_name) && signedUrls[f.id])
      const others = rows.filter((f) => !(isImageName(f.file_name) && signedUrls[f.id]))
      return (
        <>
          {images.length > 0 && (
            <div className="tugas-thumbs">
              {images.map((f) => (
                <a key={f.id} href={signedUrls[f.id]} target="_blank" rel="noreferrer" className="tugas-thumb" title={f.file_name}>
                  <img src={signedUrls[f.id]} alt={f.file_name} loading="lazy" />
                </a>
              ))}
            </div>
          )}
          {others.length > 0 && (
            <ul className="tugas-files">
              {others.map((f) => (
                <li key={f.id}>
                  <a href={signedUrls[f.id]} target="_blank" rel="noreferrer">📎 {f.file_name}</a>
                  {f.file_size !== null ? <span className="muted"> · {fmtSize(f.file_size)}</span> : ''}
                </li>
              ))}
            </ul>
          )}
        </>
      )
    }
    if (s.file_url) {
      return isImageName(s.file_url) ? (
        <div className="tugas-thumbs">
          <a href={s.file_url} target="_blank" rel="noreferrer" className="tugas-thumb">
            <img src={s.file_url} alt="File terkirim" loading="lazy" />
          </a>
        </div>
      ) : (
        <p><a href={s.file_url} target="_blank" rel="noreferrer">📎 Lihat file terkirim</a></p>
      )
    }
    return null
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const currentAssignment = assignment
    // Admin hanya memantau (migrasi 022): RLS juga menolak, ini pesan jelasnya.
    if (isAdmin) {
      setNotice('Kamu masuk sebagai admin (mode pantau). Admin tidak mengumpulkan tugas.')
      return
    }
    // K3: mentor course tidak mengumpulkan tugasnya sendiri; hanya siswa
    // terdaftar di course ini yang boleh submit.
    if (isCourseMentor) {
      setNotice('Kamu mentor kursus ini. Tugas hanya bisa dibaca di sini; nilai pengiriman lewat Antrean Penilaian.')
      return
    }
    if (enrolled !== true) {
      setNotice('Tugas ini hanya bisa dikumpulkan oleh siswa yang terdaftar di kursusnya. Daftar dulu di halaman kursus, lalu kembali ke sini.')
      return
    }
    if (!user || !currentAssignment || (!content.trim() && files.length === 0)) {
      setNotice('Isi jawaban teks atau pilih file untuk dikirim.')
      return
    }
    // Migrasi 150: tugas mingguan Sineas Muda adalah proyek kecil nyata —
    // wajib bukti karya berupa file atau tautan karya, bukan teks saja.
    const isWeeklyProject = (currentAssignment.kind ?? 'weekly') === 'weekly' && !smpAssignment
    // Praktik akhir juga karya nyata: bukti file/tautan + catatan proses
    // wajib, sama seperti proyek kecil mingguan (bukan teks saja).
    const needsEvidence =
      (isWeeklyProject || currentAssignment.kind === 'final_practice') && !smpAssignment
    // Migrasi 152: proyek kecil terkunci sampai materi dibuka.
    if (isWeeklyProject && materiOpened !== true) {
      setNotice('Belajar materinya dulu, lalu proyek kecil ini terbuka.')
      return
    }
    if (needsEvidence && content.trim().length < 10) {
      setNotice('Catatan proses wajib diisi minimal 10 karakter. Ceritakan cara kamu membuat karya ini.')
      return
    }
    if (needsEvidence && files.length === 0 && !/https?:\/\//i.test(content)) {
      setNotice('Belum bisa dikirim. Lampirkan file karya, atau tulis tautan karyamu di catatan proses.')
      return
    }
    // Migrasi 163: tugas Sineas Cilik yang meminta foto/video tidak
    // bisa dikumpulkan teks saja (trigger server menegakkan hal sama).
    if (smpAssignment) {
      const kind = currentAssignment.evidence_kind ?? 'teks'
      const isPhoto = (f: File) =>
        f.type.startsWith('image/') || /\.(jpe?g|png|webp|heic|heif)$/i.test(f.name)
      const isVideo = (f: File) =>
        f.type.startsWith('video/') || /\.(mp4|mov|webm|m4v|3gp)$/i.test(f.name)
      if (kind === 'foto' && !files.some(isPhoto)) {
        setNotice('Tugas ini meminta foto. Lampirkan file fotonya ya, teks saja belum cukup.')
        return
      }
      if (kind === 'video' && !files.some(isVideo)) {
        setNotice('Tugas ini meminta video. Lampirkan file videonya ya, teks saja belum cukup.')
        return
      }
      if (kind === 'foto_atau_video' && !files.some((f) => isPhoto(f) || isVideo(f))) {
        setNotice('Tugas ini meminta foto atau klip video. Lampirkan filenya ya, teks saja belum cukup.')
        return
      }
      if (
        kind === 'file_atau_tautan' &&
        files.length === 0 &&
        !/https?:\/\//i.test(content)
      ) {
        setNotice('Lampirkan file filmmu, atau tulis tautan filmnya di jawaban. Teks saja belum cukup.')
        return
      }
    }
    setBusy(true)
    setNotice(null)
    try {
      // Path upload HARUS mengikuti konvensi README
      // <course-id>/<assignment-id>/<user-id>/... karena policy INSERT
      // submission-files memeriksa segmen path itu (foldername[3] =
      // pemilik, foldername[1] = course untuk mentor). Path lama
      // <user-id>/<assignment-id>/... selalu ditolak policy.
      if (files.length > 0 && !courseId) {
        setNotice('Kursus tugas ini tidak bisa ditentukan, file tidak bisa diunggah. Kirim jawaban teks saja, atau coba lagi.')
        setBusy(false)
        return
      }
      const uploaded: { path: string; name: string; size: number; url: string }[] = []
      for (const f of files) {
        const safeName = f.name.replace(/[^a-zA-Z0-9._-]+/g, '_')
        const path = `${courseId}/${currentAssignment.id}/${user.id}/v${nextVersion}-${Date.now().toString(36)}-${safeName}`
        const { path: finalPath, url } = await uploadFileToBucket('submission-files', path, f)
        uploaded.push({ path: finalPath, name: f.name, size: f.size, url })
      }
      const { data: inserted, error: insErr } = await supabase
        .from('submissions')
        .insert({
          assignment_id: currentAssignment.id,
          user_id: user.id,
          content: content.trim() || null,
          file_url: uploaded[0]?.url ?? null,
          version: nextVersion,
          is_late: isLate,
          is_draft: false,
        })
        .select()
        .single()
      if (insErr) throw insErr
      let filesNote = ''
      if (uploaded.length > 0 && inserted) {
        try {
          await addSubmissionFiles((inserted as { id: string }).id, uploaded.map((u) => ({
            file_path: u.path,
            file_name: u.name,
            file_size: u.size,
          })))
        } catch {
          filesNote = ' Daftar lampiran gagal disimpan, file pertama tetap bisa dibuka dari tautan pengiriman.'
        }
      }
      if (draftKey) localStorage.removeItem(draftKey)
      setContent('')
      setFiles([])
      const all = await fetchSubmissions(user.id)
      const mine = (all as SubmissionRow[])
        .filter((s) => s.assignment_id === assignment.id)
        .sort((a, b) => +new Date(b.submitted_at) - +new Date(a.submitted_at))
      setSubs(mine)
      void loadFilesFor(mine)
      setNotice(
        (isLate
          ? `Terkirim sebagai versi ${nextVersion}, ditandai terlambat (lewat tenggat ${fmtDate(currentAssignment.due_date)}).`
          : `Terkirim sebagai versi ${nextVersion}.`) + filesNote,
      )
    } catch (err) {
      setNotice(friendlyError(err, 'Gagal mengirim tugas.'))
    } finally {
      setBusy(false)
    }
  }

  const hasilLabel = latest
    ? smpAssignment
      ? latest.score === null
        ? 'Menunggu dinilai'
        : (smpRubricLevelLabel(latest.score) ?? 'Sudah dinilai')
      : latest.score === null
        ? 'Menunggu dinilai'
        : `Nilai ${latest.score}/${assignment.max_score}`
    : null
  const deskripsi = assignment.description?.trim() || null
  const rubrikTeks = assignment.rubric?.trim() || null
  const olderSubs = subs.filter((s) => s.id !== latest?.id)

  return (
    <div className="page tugas-page">
      <Link to={`/lesson/${assignment.lesson_id}`} className="back-link">← Kembali ke Pertemuan</Link>
      <h1>{assignment.title}</h1>
      <div className="tugas-pills">
        <span className={`tugas-pill ${latest ? 'is-done' : ''}`}>
          {latest ? '✓ Terkumpul' : 'Belum dikumpulkan'}
        </span>
        {hasilLabel && <span className="tugas-pill is-result">{hasilLabel}</span>}
        {!smpAssignment && <span className="tugas-pill">Nilai maks. {assignment.max_score}</span>}
        {assignment.due_date && (
          <span className={`tugas-pill ${isLate ? 'is-late' : ''}`}>
            Tenggat {fmtDate(assignment.due_date)}{isLate ? ' · lewat' : ''}
          </span>
        )}
      </div>
      {/skenario|naskah/i.test(`${courseTitle ?? ''} ${assignment.title}`) && (
        <p className="notice-box">
          Tugas ini menulis naskah. Tulis langsung di Ruang Naskah — format
          Courier 12 otomatis, ada Asisten Naskah, dan tujuan penugasannya
          sudah terisi untuk tugas ini.{' '}
          <Link
            to={`/ruang-naskah?template=tugas-kursus&assignment=${assignment.id}`}
            className="btn btn-primary btn-small"
          >
            ✎ Tulis di Ruang Naskah
          </Link>
        </p>
      )}
      {(assignment.kind ?? 'weekly') === 'weekly' && !smpAssignment && (
        <p className="notice-box">Kirim file karyamu, atau tulis tautan karyamu di catatan proses.</p>
      )}
      {assignment.kind === 'final_practice' && !smpAssignment && (
        <p className="notice-box">Praktik akhir. Nilai minimal 70 untuk lulus kursus.</p>
      )}
      {finalLocked ? (
        <div className="notice-box">
          <p>Proyek akhir masih terkunci. Selesaikan semua tugas mingguan dan langkah wajib pertemuan terakhir dulu.</p>
          <Link to={`/lesson/${assignment.lesson_id}`} className="btn btn-primary">Ke Pertemuan Terakhir</Link>
        </div>
      ) : (
        <section className="tugas-card">
          <h2>Yang Kamu Kerjakan</h2>
          <div className="lesson-content">
            {deskripsi ?? rubrikTeks ?? 'Belum ada instruksi tertulis untuk tugas ini.'}
          </div>
          {smpAssignment ? (
            <>
              <h3>Penilaian Mentor</h3>
              <div className="tugas-rubric">
                {Object.values(SMP_RUBRIC_LEVELS).map((level) => (
                  <span
                    key={level}
                    className={`tugas-rubric-level ${hasilLabel === level ? 'is-achieved' : ''}`}
                  >
                    {level}
                  </span>
                ))}
              </div>
              {rubrikTeks && rubrikTeks !== deskripsi && (
                <p className="muted tugas-rubric-note">{rubrikTeks}</p>
              )}
            </>
          ) : (
            rubrikTeks && rubrikTeks !== deskripsi && (
              <>
                <h3>Rubrik Penilaian</h3>
                <div className="lesson-content">{rubrikTeks}</div>
              </>
            )
          )}
          {rubric && rubric.criteria.length > 0 && (
            <ul className="tugas-criteria">
              {rubric.criteria.map((c) => (
                <li key={c.id}>
                  <strong>{c.title}</strong>
                  {smpAssignment ? '' : ` (maks. ${c.max_score})`}
                  {c.description ? ` — ${c.description}` : ''}
                </li>
              ))}
            </ul>
          )}
          {rubricNote && <p className="muted">{rubricNote}</p>}
        </section>
      )}

      {latest && (
        <section className="tugas-card">
          <div className="tugas-card-head">
            <h2>Pengirimanmu</h2>
            <span className="muted">Versi {latest.version ?? 1} · {fmtDate(latest.submitted_at)}{latest.is_late ? ' · Terlambat' : ''}</span>
          </div>
          {latest.feedback && (
            <div className="tugas-mentor-note">
              <strong>Catatan mentor</strong>
              <p>{latest.feedback}</p>
            </div>
          )}
          {latest.content && <p className="tugas-answer">{latest.content}</p>}
          {renderSubmissionFiles(latest)}
        </section>
      )}

      {notice && <p className="notice-box">{notice}</p>}

      {isAdmin ? (
        <p className="muted">Mode pantau admin: tugas hanya bisa dibaca.</p>
      ) : isCourseMentor ? (
        <p className="muted">Kamu mentor kursus ini. Nilai pengiriman lewat Antrean Penilaian.</p>
      ) : enrolled !== true ? (
        <p className="notice-box">Daftar dulu di halaman kursus untuk mengumpulkan tugas ini.</p>
      ) : finalLocked ? (
        <p className="notice-box">Formulir terbuka setelah gerbang proyek akhir terpenuhi.</p>
      ) : (assignment.kind ?? 'weekly') === 'weekly' && !smpAssignment && materiOpened !== true ? (
        <div className="notice-box">
          <p>Belajar materinya dulu, lalu tugas ini terbuka.</p>
          <Link to={`/lesson/${assignment.lesson_id}`} className="btn btn-primary">Buka Materi</Link>
        </div>
      ) : (
        <form className="form tugas-card" onSubmit={handleSubmit}>
          <h2>{subs.length > 0 ? 'Kirim Ulang' : 'Kumpulkan Tugas'}</h2>
          <label>
            {((assignment.kind ?? 'weekly') === 'weekly' || assignment.kind === 'final_practice') && !smpAssignment ? 'Catatan proses (wajib)' : 'Jawabanmu'}
            <textarea value={content} onChange={(e) => setContent(e.target.value)} rows={4} placeholder={(assignment.kind ?? 'weekly') === 'weekly' && !smpAssignment ? 'Ceritakan cara kamu membuat karya ini…' : 'Tulis di sini…'} />
          </label>
          <label>
            {((assignment.kind ?? 'weekly') === 'weekly' || assignment.kind === 'final_practice') && !smpAssignment
              ? 'File karya (wajib, kecuali tautan sudah ditulis)'
              : smpAssignment && assignment.evidence_kind === 'foto'
                ? 'Foto hasil tugas (wajib, boleh banyak)'
                : smpAssignment && assignment.evidence_kind === 'video'
                  ? 'Video hasil tugas (wajib)'
                  : smpAssignment && assignment.evidence_kind === 'foto_atau_video'
                    ? 'Foto atau klip video (wajib)'
                    : smpAssignment && assignment.evidence_kind === 'file_atau_tautan'
                      ? 'File film (wajib, kecuali tautan sudah ditulis)'
                      : 'File jawaban (opsional, boleh banyak)'}
            <input
              type="file"
              multiple
              accept={
                smpAssignment && assignment.evidence_kind === 'foto'
                  ? 'image/*'
                  : smpAssignment && assignment.evidence_kind === 'video'
                    ? 'video/*'
                    : smpAssignment && assignment.evidence_kind === 'foto_atau_video'
                      ? 'image/*,video/*'
                      : undefined
              }
              onChange={(e) => setFiles(Array.from(e.target.files ?? []))}
            />
          </label>
          {files.length > 0 && (
            <div className="tugas-thumbs">
              {files.map((f, i) =>
                f.type.startsWith('image/') ? (
                  <span key={`${f.name}-${i}`} className="tugas-thumb" title={f.name}>
                    <img src={URL.createObjectURL(f)} alt={f.name} />
                  </span>
                ) : (
                  <span key={`${f.name}-${i}`} className="tugas-file-chip">📎 {f.name} · {fmtSize(f.size)}</span>
                ),
              )}
            </div>
          )}
          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? 'Mengirim…' : subs.length > 0 ? 'Kirim Ulang' : 'Kumpulkan'}
            </button>
            <button type="button" className="btn btn-ghost" onClick={handleSaveDraft}>Simpan Draf</button>
          </div>
        </form>
      )}

      {olderSubs.length > 0 && (
        <section className="tugas-card">
          <h2>Versi Sebelumnya</h2>
          <ul className="tugas-history">
            {olderSubs.map((s) => (
              <li key={s.id}>
                <span>
                  Versi {s.version ?? 1} · {fmtDate(s.submitted_at)}
                  {s.is_late ? ' · Terlambat' : ''}
                  {' · '}
                  {smpAssignment
                    ? s.score === null ? 'belum dinilai' : (smpRubricLevelLabel(s.score) ?? 'sudah dinilai')
                    : s.score === null ? 'belum dinilai' : `Nilai ${s.score}`}
                </span>
                {s.feedback && <span className="muted">Catatan mentor: {s.feedback}</span>}
                {renderSubmissionFiles(s)}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
