// SINEVERSE — ruang belajar Sineas Cilik (Arif 21 Des 2026).
//
// Urutan langkah berurutan, satu selesai baru lanjut:
// 1 Pretest (5 soal, timer) → 2 Kenali + bahan ajar (Video Bahan
// Ajar inline tidak bisa diunduh, Presentasi preview + unduh, Modul
// unduh) → 3 Penugasan Terstruktur (misi + unggah hasil + bukti
// terkumpul + rubrik, satu tempat seperti Sineas Muda) → 4 Forum
// Diskusi → 5 Posttest (10 soal, timer, paling akhir). Pertemuan berikut terbuka hanya setelah semua langkah
// selesai (server: migrasi 196). Maskot hanya di ruang Cilik ini.
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { fmtDateOnly } from '../lib/guarded'
import { parseSmpLessonContent } from '../lib/smpStudent'
import { cilikMeeting } from '../lib/smpCilikContent'
import { CILIK_DETAIL } from '../lib/smpCilikDetail'
import type { CilikQuizQ } from '../lib/smpCilikDetail'
import { CILIK_PRETEST } from '../lib/smpCilikPretest'
import { CILIK_PRETEST_EXTRA, CILIK_POSTTEST_EXTRA } from '../lib/smpCilikQuestions'
import { fetchCilikQuizScores, recordCilikQuizScore } from '../lib/cilikQuiz'
import type { CilikQuizKind, CilikQuizScore } from '../lib/cilikQuiz'
import { useAuth } from '../context/AuthContext'
import {
  addSubmissionFiles,
  fetchSubmissionFiles,
  fetchSubmissions,
  supabase,
  uploadToBucket,
} from '../lib/supabase'
import { smpRubricLevelLabel } from '../lib/smpBadges'
import CilikTermVisual from './CilikTermVisual'
import CilikForum from './CilikForum'
import VideoAjarPlayer from './VideoAjarPlayer'
import type { Assignment, Lesson, LessonResource, Submission, SubmissionFile } from '../lib/types'

const PdfPreview = lazy(() => import('./PdfPreview'))

// Preview bahan ajar langsung tampil tanpa tombol Lihat (Arif 21 Des
// 20:35 WIB). Tercentang saat kartunya benar-benar terlihat di layar
// siswa (IntersectionObserver), bukan sekadar halaman dibuka.
function BahanPreview({ url, title, onSeen }: { url: string; title: string; onSeen: () => void }) {
  const ref = useRef<HTMLDivElement | null>(null)
  const seenRef = useRef(false)
  useEffect(() => {
    const el = ref.current
    if (!el || seenRef.current) return
    if (typeof IntersectionObserver === 'undefined') {
      seenRef.current = true
      onSeen()
      return
    }
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting) && !seenRef.current) {
        seenRef.current = true
        onSeen()
        io.disconnect()
      }
    }, { threshold: 0.2 })
    io.observe(el)
    return () => io.disconnect()
  }, [onSeen])
  return (
    <div ref={ref}>
      <Suspense fallback={<p className="muted">Memuat preview…</p>}>
        <PdfPreview url={url} title={title} />
      </Suspense>
    </div>
  )
}

function Paragraphs({ text }: { text: string }) {
  return (
    <>
      {text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean)
        .map((p, i) => <p key={i}>{p}</p>)}
    </>
  )
}

export interface SmpLessonViewProps {
  lesson: Lesson
  courseId: string
  courseTitle: string
  meetingNumber: number | null
  totalMeetings: number
  assignments: Assignment[]
  submittedAssignment: boolean
  resources: LessonResource[]
  prev: Lesson | null
  next: Lesson | null
}

const STEP_LABELS = ['Pretest', 'Kenali', 'Penugasan Terstruktur', 'Forum', 'Posttest']
const EVIDENCE_LABEL: Record<string, string> = {
  foto: 'Foto hasil misimu (boleh lebih dari satu, JPG/PNG/WebP, maks. 20 MB per file)',
  video: 'Video hasil misimu (MP4/MOV/WebM, maks. 100 MB)',
  foto_atau_video: 'Foto atau klip video hasil misimu (maks. 20 MB foto / 100 MB video)',
  file_atau_tautan: 'File filmmu, atau tulis tautan filmnya di catatan proses',
  teks: 'Jawaban teks di catatan proses (file boleh ditambah, opsional)',
}
const EVIDENCE_ACCEPT: Record<string, string | undefined> = {
  foto: 'image/*',
  video: 'video/*',
  foto_atau_video: 'image/*,video/*',
  file_atau_tautan: undefined,
  teks: undefined,
}

function fmtTimer(sec: number): string {
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

export default function SmpLessonView({
  lesson, courseId, courseTitle, meetingNumber, totalMeetings,
  assignments, submittedAssignment, resources, prev, next,
}: SmpLessonViewProps) {
  const { user } = useAuth()
  const [step, setStep] = useState(1)
  const [stepTouched, setStepTouched] = useState(false)
  const [doneSteps, setDoneSteps] = useState<Set<string>>(new Set())
  const [quizPick, setQuizPick] = useState<Record<CilikQuizKind, Record<number, number>>>({ awal: {}, akhir: {} })
  const [quizScores, setQuizScores] = useState<Partial<Record<CilikQuizKind, CilikQuizScore>>>({})
  const [quizRecorded, setQuizRecorded] = useState<Set<CilikQuizKind>>(new Set())
  const [quizFinished, setQuizFinished] = useState<Set<CilikQuizKind>>(new Set())
  const [quizIndex, setQuizIndex] = useState<Record<CilikQuizKind, number>>({ awal: 0, akhir: 0 })
  const [quizConfirm, setQuizConfirm] = useState<Set<CilikQuizKind>>(new Set())
  const [quizError, setQuizError] = useState<string | null>(null)
  const [timeLeft, setTimeLeft] = useState<Record<CilikQuizKind, number | null>>({ awal: null, akhir: null })
  const [forumCount, setForumCount] = useState(0)
  const [mySubs, setMySubs] = useState<Submission[]>([])
  const [subFiles, setSubFiles] = useState<Record<string, SubmissionFile[]>>({})
  const [subFileUrls, setSubFileUrls] = useState<Record<string, string>>({})
  const [uploadFiles, setUploadFiles] = useState<File[]>([])
  const [processNote, setProcessNote] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitNotice, setSubmitNotice] = useState<string | null>(null)
  const [videoDoneLocal, setVideoDoneLocal] = useState(false)
  const detail = meetingNumber !== null ? CILIK_DETAIL[meetingNumber] : undefined
  const assignment = assignments[0] ?? null

  const loadSubs = useCallback(async () => {
    if (!user || !assignment) return
    try {
      const all = await fetchSubmissions(user.id)
      const mine = all
        .filter((s) => s.assignment_id === assignment.id && !s.is_draft)
        .sort((a, b) => +new Date(b.submitted_at) - +new Date(a.submitted_at))
      setMySubs(mine)
      if (mine[0]) {
        const files = await fetchSubmissionFiles(mine[0].id).catch(() => [])
        setSubFiles({ [mine[0].id]: files })
        if (files.length > 0) {
          const { data } = await supabase.storage
            .from('submission-files')
            .createSignedUrls(files.map((f) => f.file_path), 3600)
          const map: Record<string, string> = {}
          for (const x of data ?? []) if (x.signedUrl && x.path) map[x.path] = x.signedUrl
          setSubFileUrls(map)
        }
      }
    } catch { /* bukti tampil dari prop submittedAssignment */ }
  }, [user, assignment])

  useEffect(() => {
    let alive = true
    void supabase.from('lesson_step_progress').select('step_key').eq('lesson_id', lesson.id)
      .then(({ data }) => {
        if (alive && data) setDoneSteps(new Set(data.map((r: { step_key: string }) => r.step_key)))
      })
    void loadSubs()
    return () => { alive = false }
  }, [lesson.id, loadSubs])

  useEffect(() => {
    if (!user) return
    let alive = true
    void fetchCilikQuizScores(user.id).then((rows) => {
      if (!alive) return
      const mine: Partial<Record<CilikQuizKind, CilikQuizScore>> = {}
      for (const r of rows) if (r.lesson_id === lesson.id) mine[r.kind] = r
      setQuizScores(mine)
    }).catch(() => {})
    return () => { alive = false }
  }, [user, lesson.id])

  const markDone = useCallback((key: string) => {
    setDoneSteps((prev) => new Set(prev).add(key))
    void supabase.rpc('mark_lesson_step_done', { p_lesson: lesson.id, p_step: key }).then(() => {})
  }, [lesson.id])

  const pretestQs = meetingNumber !== null
    ? [...(CILIK_PRETEST[meetingNumber] ?? []), ...(CILIK_PRETEST_EXTRA[meetingNumber] ?? [])]
    : []
  const posttestQs = meetingNumber !== null
    ? [...(detail?.quiz ?? []), ...(CILIK_POSTTEST_EXTRA[meetingNumber] ?? [])]
    : []

  const videoResource = resources.find(
    (r) => r.kind === 'video' && r.file_path && r.title.startsWith('Video Bahan Ajar'),
  ) ?? null
  const presentasi = resources.find((r) => r.title.startsWith('Presentasi SINEVERSE')) ?? null
  const modul = resources.find((r) => r.title.startsWith('Modul Bahan Ajar')) ?? null

  const submitted = submittedAssignment || mySubs.length > 0
  const done: boolean[] = [
    Boolean(quizScores.awal) || doneSteps.has('pretest'),
    doneSteps.has('kenali'),
    submitted,
    forumCount >= 2 || doneSteps.has('forum'),
    Boolean(quizScores.akhir) || doneSteps.has('posttest'),
  ]
  const allDone = done.every(Boolean)
  const firstOpen = done.findIndex((d) => !d)
  const maxStep = allDone ? 5 : firstOpen + 1

  // Langkah awal = langkah pertama yang belum selesai.
  useEffect(() => {
    if (!stepTouched && quizScores.awal !== undefined) setStep(maxStep)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quizScores.awal, submitted])

  const goStep = (n: number) => {
    if (n > maxStep) return
    setStepTouched(true)
    setStep(n)
  }

  const scoreOf = (kind: CilikQuizKind, qs: CilikQuizQ[]) =>
    qs.filter((qq, i) => quizPick[kind][i] === qq.answer).length

  const recordQuiz = useCallback(async (kind: CilikQuizKind, qs: CilikQuizQ[]) => {
    if (quizRecorded.has(kind)) return
    setQuizFinished((prev) => new Set(prev).add(kind))
    setQuizConfirm((prev) => { const n = new Set(prev); n.delete(kind); return n })
    setQuizRecorded((prev) => new Set(prev).add(kind))
    setQuizError(null)
    try {
      const saved = await recordCilikQuizScore(lesson.id, kind, scoreOf(kind, qs), qs.length)
      setQuizScores((prev) => ({ ...prev, [kind]: { lesson_id: lesson.id, kind, ...saved } }))
      markDone(kind === 'awal' ? 'pretest' : 'posttest')
    } catch (e) {
      setQuizRecorded((prev) => { const n = new Set(prev); n.delete(kind); return n })
      setQuizError(e instanceof Error ? e.message : 'Skor belum tersimpan. Coba lagi ya.')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lesson.id, quizPick, quizRecorded, markDone])

  // Timer: 1 menit per soal. Waktu habis = jawaban terkirim otomatis.
  const timerRef = useRef<Record<CilikQuizKind, number | null>>({ awal: null, akhir: null })
  useEffect(() => {
    const kind: CilikQuizKind | null = step === 1 ? 'awal' : step === 5 ? 'akhir' : null
    if (!kind || quizFinished.has(kind)) return
    const qs = kind === 'awal' ? pretestQs : posttestQs
    if (qs.length === 0) return
    if (timerRef.current[kind] === null) {
      timerRef.current[kind] = qs.length * 60
      setTimeLeft((p) => ({ ...p, [kind]: qs.length * 60 }))
    }
    const iv = window.setInterval(() => {
      const cur = timerRef.current[kind]
      if (cur === null) return
      const nextLeft = cur - 1
      timerRef.current[kind] = nextLeft
      setTimeLeft((p) => ({ ...p, [kind]: Math.max(nextLeft, 0) }))
      if (nextLeft <= 0) {
        window.clearInterval(iv)
        void recordQuiz(kind, qs)
      }
    }, 1000)
    return () => window.clearInterval(iv)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, quizFinished])

  // Hasil, tanda benar/salah, dan penjelasan HANYA tampil setelah siswa
  // memilih Selesai (atau timer habis) — Arif 21 Des 20:33 WIB.
  const renderQuiz = (kind: CilikQuizKind, qs: CilikQuizQ[]) => {
    const score = scoreOf(kind, qs)
    const saved = quizScores[kind]
    const left = timeLeft[kind]
    const finished = quizFinished.has(kind)
    const recorded = quizRecorded.has(kind)
    const answeredCount = qs.filter((_, i) => quizPick[kind][i] !== undefined).length
    const emptyCount = qs.length - answeredCount
    const qi = Math.min(quizIndex[kind], Math.max(qs.length - 1, 0))
    const qq = qs[qi]
    const finish = () => {
      if (emptyCount > 0 && !quizConfirm.has(kind)) {
        setQuizConfirm((prev) => new Set(prev).add(kind))
        return
      }
      void recordQuiz(kind, qs)
    }
    const retry = () => {
      setQuizPick((prev) => ({ ...prev, [kind]: {} }))
      setQuizRecorded((prev) => { const n = new Set(prev); n.delete(kind); return n })
      setQuizFinished((prev) => { const n = new Set(prev); n.delete(kind); return n })
      setQuizConfirm((prev) => { const n = new Set(prev); n.delete(kind); return n })
      setQuizIndex((prev) => ({ ...prev, [kind]: 0 }))
      timerRef.current[kind] = qs.length * 60
      setTimeLeft((p) => ({ ...p, [kind]: qs.length * 60 }))
    }
    return (
      <>
        <p className={`cilik-timer${left !== null && left <= 60 && !finished ? ' is-low' : ''}`} aria-live="polite">
          ⏱ {qs.length} soal · Waktu {left !== null ? fmtTimer(left) : fmtTimer(qs.length * 60)}
          {finished ? ' · Selesai' : ' · Waktu habis, jawaban terkirim otomatis'}
        </p>
        {!finished && qq && (
          <>
            <p className="cilik-quiz-progress">
              Soal {qi + 1} dari {qs.length} · Terjawab {answeredCount} dari {qs.length}.
              Jawaban masih bisa diubah sebelum kamu memilih Selesai.
            </p>
            <div className="cilik-quiz-nav" aria-label="Pindah soal">
              {qs.map((_, i) => (
                <button key={i} type="button" aria-label={`Soal ${i + 1}${quizPick[kind][i] !== undefined ? ' (terjawab)' : ''}`}
                  className={`${i === qi ? 'is-current' : ''}${quizPick[kind][i] !== undefined ? ' is-answered' : ''}`}
                  onClick={() => setQuizIndex((prev) => ({ ...prev, [kind]: i }))}>
                  {i + 1}
                </button>
              ))}
            </div>
            <div className="cilik-quiz-card">
              <strong>{qi + 1}. {qq.q}</strong>
              <div className="cilik-quiz-options">
                {qq.options.map((opt, oi) => (
                  <button key={opt} type="button" aria-pressed={quizPick[kind][qi] === oi}
                    className={quizPick[kind][qi] === oi ? 'is-picked' : ''}
                    onClick={() => setQuizPick((prev) => ({
                      ...prev, [kind]: { ...prev[kind], [qi]: oi },
                    }))}>
                    {opt}
                  </button>
                ))}
              </div>
            </div>
            <div className="cilik-quiz-pager">
              <button type="button" className="cilik-back-btn" disabled={qi === 0}
                onClick={() => setQuizIndex((prev) => ({ ...prev, [kind]: Math.max(qi - 1, 0) }))}>
                ← Soal Sebelumnya
              </button>
              <button type="button" className="cilik-back-btn" disabled={qi >= qs.length - 1}
                onClick={() => setQuizIndex((prev) => ({ ...prev, [kind]: Math.min(qi + 1, qs.length - 1) }))}>
                Soal Berikutnya →
              </button>
            </div>
            {quizConfirm.has(kind) && emptyCount > 0 && (
              <div className="cilik-quiz-confirm" role="alert">
                <p>Masih ada {emptyCount} soal yang belum dijawab. Kalau selesai sekarang, soal kosong dianggap belum tepat.</p>
                <div className="cilik-quiz-pager">
                  <button type="button" className="cilik-back-btn"
                    onClick={() => setQuizConfirm((prev) => { const n = new Set(prev); n.delete(kind); return n })}>
                    Kembali Mengerjakan
                  </button>
                  <button type="button" className="cilik-big-btn" onClick={finish}>
                    Ya, Selesai
                  </button>
                </div>
              </div>
            )}
            <button type="button" className="cilik-big-btn" onClick={finish}>
              Selesai
            </button>
            {saved && (
              <p className="cilik-note">Bintang terbaikmu sebelumnya: {saved.best_score} dari {saved.total} ⭐</p>
            )}
          </>
        )}
        {finished && (
          <>
            <div className="cilik-quiz-result">
              <p>
                Hasilmu: {score} dari {qs.length} benar ⭐
                {saved ? ` Bintang terbaikmu tercatat: ${saved.best_score} dari ${saved.total}.` : ''}
              </p>
              {quizError && <p className="cilik-forum-error">{quizError}</p>}
              {!recorded && (
                <button type="button" className="cilik-big-btn" onClick={() => void recordQuiz(kind, qs)}>
                  Simpan Skor
                </button>
              )}
              <button type="button" className="cilik-back-btn" onClick={retry}>
                Coba Lagi untuk Bintang Lebih Baik
              </button>
            </div>
            {qs.map((q, i) => {
              const picked = quizPick[kind][i]
              const isRight = picked === q.answer
              return (
                <div key={q.q} className="cilik-quiz-card">
                  <strong>{i + 1}. {q.q}</strong>
                  <p className={`cilik-quiz-verdict${isRight ? ' is-right' : ' is-wrong'}`}>
                    {isRight ? '✓ Jawabanmu benar' : picked === undefined ? '✗ Belum dijawab' : '✗ Jawabanmu belum tepat'}
                  </p>
                  <div className="cilik-quiz-options">
                    {q.options.map((opt, oi) => (
                      <button key={opt} type="button" disabled
                        className={oi === q.answer ? 'is-correct' : picked === oi ? 'is-wrong' : ''}>
                        {oi === q.answer ? '✓ ' : picked === oi ? '✗ ' : ''}{opt}
                      </button>
                    ))}
                  </div>
                  {!isRight && <p className="cilik-quiz-why">Jawaban yang benar: <strong>{q.options[q.answer]}</strong></p>}
                  <p className="cilik-quiz-why">Penjelasan: {q.why}</p>
                </div>
              )
            })}
          </>
        )}
      </>
    )
  }

  const sections = parseSmpLessonContent(lesson.content)
  const content = cilikMeeting(meetingNumber)
  const headline = content?.headline ?? lesson.title
  const core = content?.core ?? sections.tujuan ?? ''
  const presentasiDone = doneSteps.has('presentasi')
  const modulDone = doneSteps.has('modul')
  const videoDone = !videoResource || doneSteps.has('video') || videoDoneLocal
  const bahanDone = presentasiDone && modulDone && videoDone
  const markPresentasiSeen = useCallback(() => markDone('presentasi'), [markDone])
  const markModulSeen = useCallback(() => markDone('modul'), [markDone])

  const downloadPdf = async (r: LessonResource, key: string) => {
    markDone(key)
    if (!r.url) return
    try {
      const res = await fetch(r.url)
      if (!res.ok) throw new Error('fetch')
      const blob = await res.blob()
      const objectUrl = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = objectUrl
      a.download = `${r.title}.pdf`
      document.body.appendChild(a); a.click(); a.remove()
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 4000)
    } catch {
      window.open(r.url, '_blank', 'noreferrer')
    }
  }

  const submitMission = async () => {
    if (!user || !assignment || submitting) return
    const kind = assignment.evidence_kind ?? 'teks'
    const isPhoto = (f: File) => f.type.startsWith('image/') || /\.(jpe?g|png|webp|heic|heif)$/i.test(f.name)
    const isVideo = (f: File) => f.type.startsWith('video/') || /\.(mp4|mov|webm|m4v|3gp)$/i.test(f.name)
    if (processNote.trim().length < 10) {
      setSubmitNotice('Catatan proses wajib diisi singkat, minimal 10 karakter. Ceritakan cara kamu membuat hasil misimu.')
      return
    }
    if (kind === 'foto' && !uploadFiles.some(isPhoto)) { setSubmitNotice('Misi ini meminta foto. Unggah file fotonya ya, teks saja belum cukup.'); return }
    if (kind === 'video' && !uploadFiles.some(isVideo)) { setSubmitNotice('Misi ini meminta video. Unggah file videonya ya, teks saja belum cukup.'); return }
    if (kind === 'foto_atau_video' && !uploadFiles.some((f) => isPhoto(f) || isVideo(f))) { setSubmitNotice('Misi ini meminta foto atau klip video. Unggah filenya ya.'); return }
    if (kind === 'file_atau_tautan' && uploadFiles.length === 0 && !/https?:\/\//i.test(processNote)) {
      setSubmitNotice('Unggah file filmmu, atau tulis tautan filmnya di catatan proses.'); return
    }
    const tooBig = uploadFiles.find((f) => f.size > (isVideo(f) ? 100 : 20) * 1024 * 1024)
    if (tooBig) { setSubmitNotice(`File ${tooBig.name} terlalu besar. Foto maks. 20 MB, video maks. 100 MB.`); return }
    setSubmitting(true); setSubmitNotice(null)
    try {
      const version = mySubs.length + 1
      const uploaded: { path: string; name: string; size: number; url: string }[] = []
      for (const f of uploadFiles) {
        const safeName = f.name.replace(/[^a-zA-Z0-9._-]+/g, '_')
        const path = `${courseId}/${assignment.id}/${user.id}/v${version}-${safeName}`
        const url = await uploadToBucket('submission-files', path, f)
        if (!url) throw new Error('File tidak bisa diunggah. Periksa koneksi lalu coba lagi.')
        uploaded.push({ path, name: f.name, size: f.size, url })
      }
      const { data: inserted, error } = await supabase.from('submissions').insert({
        assignment_id: assignment.id,
        user_id: user.id,
        content: processNote.trim(),
        file_url: uploaded[0]?.url ?? null,
        version,
        is_draft: false,
      }).select().single()
      if (error) throw error
      if (uploaded.length > 0 && inserted) {
        await addSubmissionFiles((inserted as { id: string }).id,
          uploaded.map((u) => ({ file_path: u.path, file_name: u.name, file_size: u.size })))
      }
      setUploadFiles([]); setProcessNote('')
      markDone('penugasan')
      await loadSubs()
      setSubmitNotice('Terkumpul! Tugasmu sudah diterima. Lanjut ke Forum ya.')
    } catch (e) {
      setSubmitNotice(e instanceof Error ? e.message : 'Gagal mengumpulkan. Coba lagi ya.')
    } finally { setSubmitting(false) }
  }

  const latestSub = mySubs[0] ?? null
  const latestFiles = latestSub ? (subFiles[latestSub.id] ?? []) : []

  const renderSubmitForm = () => {
    if (!assignment) return <p>Selesai. Lanjut ke langkah berikut.</p>
    const kind = assignment.evidence_kind ?? 'teks'
    return (
      <div className="cilik-submit-card">
        <strong>{assignment.title}</strong>
        {assignment.description?.trim() && <Paragraphs text={assignment.description.trim()} />}
        <p className="cilik-note">Yang kamu kumpulkan: {EVIDENCE_LABEL[kind] ?? EVIDENCE_LABEL.teks}</p>
        <label className="cilik-field">
          Unggah hasil tugasmu
          <input type="file" multiple accept={EVIDENCE_ACCEPT[kind]}
            onChange={(e) => setUploadFiles(Array.from(e.target.files ?? []))} />
        </label>
        {uploadFiles.length > 0 && (
          <ul className="cilik-file-list">
            {uploadFiles.map((f, i) => <li key={`${f.name}-${i}`}>📎 {f.name}</li>)}
          </ul>
        )}
        <label className="cilik-field">
          Catatan proses singkat (wajib)
          <textarea value={processNote} onChange={(e) => setProcessNote(e.target.value)} rows={3}
            placeholder="Ceritakan cara kamu membuat tugas ini…" />
        </label>
        <p className="cilik-safe-note">Unggahanmu hanya dilihat mentor. Tidak tampil untuk umum tanpa izin orang tua/wali.</p>
        {submitNotice && <p className="cilik-forum-notice">{submitNotice}</p>}
        <button type="button" className="cilik-big-btn" disabled={submitting}
          onClick={() => void submitMission()}>
          {submitting ? 'Mengunggah…' : submitted ? 'Kumpulkan Ulang Tugas' : 'Kumpulkan Tugas'}
        </button>
      </div>
    )
  }

  const renderProof = () => {
    if (!submitted) return null
    return (
      <div className="cilik-done-card">
        <strong>✓ Tugas sudah terkumpul</strong>
        {assignment && <p>{assignment.title}</p>}
        {latestSub ? (
          <>
            <p>
              Terkumpul {fmtDateOnly(latestSub.submitted_at)} ·{' '}
              {latestSub.score === null
                ? 'Menunggu dinilai mentor'
                : `Hasil: ${smpRubricLevelLabel(latestSub.score) ?? 'Sudah dinilai'}`}
            </p>
            {latestFiles.length > 0 && (
              <ul className="cilik-file-list">
                {latestFiles.map((f) => (
                  <li key={f.id}>
                    {subFileUrls[f.file_path]
                      ? <a href={subFileUrls[f.file_path]} target="_blank" rel="noreferrer">📎 {f.file_name}</a>
                      : <>📎 {f.file_name}</>}
                  </li>
                ))}
              </ul>
            )}
            {latestSub.content && <p>Catatan prosesmu: {latestSub.content}</p>}
            {latestSub.feedback && <p>Catatan mentor: {latestSub.feedback}</p>}
          </>
        ) : (
          <p>Tugasmu sudah diterima mentor.</p>
        )}
      </div>
    )
  }

  return (
    <div className="page cilik-lesson">
      <div className="cilik-lesson-top">
        <p className="cilik-lesson-eyebrow">
          <Link to={`/course/${courseId}`}>{courseTitle}</Link>
          {meetingNumber !== null && totalMeetings > 0 ? ` · Pertemuan ${meetingNumber} dari ${totalMeetings}` : ''}
        </p>
        <p className="cilik-lesson-stepcount">Langkah {step} dari 5</p>
      </div>
      <div className="cilik-step-bars" role="tablist" aria-label="Langkah pertemuan">
        {STEP_LABELS.map((label, i) => (
          <button key={label} type="button" role="tab" aria-selected={step === i + 1}
            aria-label={`Langkah ${i + 1}: ${label}${i + 1 > maxStep ? ' (terkunci)' : ''}`}
            disabled={i + 1 > maxStep}
            className={`cilik-step-bar${step === i + 1 ? ' is-active' : done[i] ? ' is-done' : ''}`}
            onClick={() => goStep(i + 1)} />
        ))}
      </div>
      <ol className="cilik-checklist" aria-label="Ceklis langkah">
        {STEP_LABELS.map((label, i) => (
          <li key={label}>
            <button type="button" disabled={i + 1 > maxStep}
              className={done[i] ? 'is-done' : i + 1 > maxStep ? 'is-locked' : ''}
              onClick={() => goStep(i + 1)}>
              {done[i] ? '✓' : i + 1 > maxStep ? '🔒' : i + 1} {label}
            </button>
          </li>
        ))}
      </ol>
      <p className="cilik-next-hint">Selesaikan satu langkah dulu, baru langkah berikut terbuka. Posttest paling akhir.</p>

      {step === 1 && (
        <section aria-label="Pretest">
          <h1>Pretest ⭐</h1>
          <p className="cilik-core">Sebelum belajar, cek dulu pemahaman awalmu. 5 soal, ada timer. Salah itu wajar. Hasil dan penjelasannya keluar setelah kamu memilih Selesai. Skor bintangmu masuk penilaian dan tercatat untuk mentor.</p>
          {renderQuiz('awal', pretestQs)}
          <button type="button" className="cilik-big-btn" disabled={!done[0]} onClick={() => goStep(2)}>
            {done[0] ? 'Lanjut Kenali Materi' : 'Selesaikan Pretest Dulu'}
          </button>
        </section>
      )}

      {step === 2 && (
        <section aria-label="Kenali">
          <h1>{headline}</h1>
          {core && <p className="cilik-core">{core}</p>}
          <div className="cilik-guide">
            <img className="cilik-guide-mascot" src="/sineas-cilik/saka-kirana-pandu.svg"
              alt="Saka dan Kirana memandumu" width={548} height={640} />
            <p className="cilik-guide-bubble">
              Halo, Sineas Cilik! Aku Saka, ini Kirana. Yuk kenali{' '}
              {meetingNumber === 1 || meetingNumber === 6 ? 'bahasa gambar film' : 'materi pertemuan ini'}.
            </p>
          </div>
          {content && content.terms.length > 0 && (
            <ul className={`cilik-term-grid cilik-term-grid-${content.terms.length}`}>
              {content.terms.map((t) => (
                <li key={t.term} className="cilik-term-card">
                  <CilikTermVisual visual={t.visual} term={t.term} tone={content.tone} />
                  <strong>{t.term}</strong><span>{t.desc}</span>
                </li>
              ))}
            </ul>
          )}
          {(sections.tujuan || sections.materi) && (
            <details className="cilik-read-more">
              <summary>Baca selengkapnya</summary>
              {detail ? (
                <div className="cilik-detail">
                  <h2>Tujuan pertemuan ini</h2><p>{detail.goal}</p>
                  {detail.concepts.map((konsep) => (
                    <article key={konsep.title} className="cilik-concept">
                      <h3>{konsep.title}</h3>
                      {konsep.visual && (
                        <CilikTermVisual visual={konsep.visual} term={konsep.title} tone={content?.tone ?? 'mint'} />
                      )}
                      <ul>{konsep.points.map((pt) => <li key={pt}>{pt}</li>)}</ul>
                      <p className="cilik-example"><strong>Contoh:</strong> {konsep.example}</p>
                    </article>
                  ))}
                  <h2>Cara mencoba di rumah</h2>
                  <ol className="cilik-try-steps">{detail.trySteps.map((t) => <li key={t}>{t}</li>)}</ol>
                  <h2>Kesalahan yang sering terjadi</h2>
                  <ul>{detail.mistakes.map((m) => <li key={m}>{m}</li>)}</ul>
                </div>
              ) : (
                <>
                  {sections.tujuan && (<><h2>Tujuan</h2><Paragraphs text={sections.tujuan} /></>)}
                  {sections.materi && (<><h2>Materi</h2><Paragraphs text={sections.materi} /></>)}
                </>
              )}
            </details>
          )}

          <h2 className="cilik-bahan-title">Bahan Ajar SINEVERSE</h2>
          <div className="cilik-bahan-list">
            <div className="cilik-bahan-card">
              <strong>🎬 Video Bahan Ajar {videoDone && videoResource ? '✓' : ''}</strong>
              {videoResource?.url ? (
                <>
                  <VideoAjarPlayer resourceId={videoResource.id} src={videoResource.url}
                    title={videoResource.title}
                    durationHint={Number(videoResource.body) || null}
                    onCompleted={() => { setVideoDoneLocal(true); markDone('video') }} />
                  <p className="cilik-safe-note">Tonton sampai 80% supaya langkah ini tercentang. Video tidak bisa diunduh.</p>
                </>
              ) : (
                <p className="cilik-safe-note">Video bahan ajar pertemuan ini belum tersedia. Lanjut ke Presentasi dan Modul ya.</p>
              )}
            </div>
            <div className="cilik-bahan-card">
              <strong>📊 File Presentasi SINEVERSE {presentasiDone ? '✓' : ''}</strong>
              {presentasi?.url ? (
                <>
                  <BahanPreview url={presentasi.url} title={presentasi.title} onSeen={markPresentasiSeen} />
                  <button type="button" className="cilik-back-btn"
                    onClick={() => void downloadPdf(presentasi, 'presentasi')}>
                    ⬇ Download Presentasi
                  </button>
                </>
              ) : <p className="cilik-safe-note">Presentasi belum tersedia.</p>}
            </div>
            <div className="cilik-bahan-card">
              <strong>📘 Modul Bahan Ajar SINEVERSE {modulDone ? '✓' : ''}</strong>
              {modul?.url ? (
                <>
                  <BahanPreview url={modul.url} title={modul.title} onSeen={markModulSeen} />
                  <button type="button" className="cilik-back-btn"
                    onClick={() => void downloadPdf(modul, 'modul')}>
                    ⬇ Download Modul
                  </button>
                </>
              ) : <p className="cilik-safe-note">Modul belum tersedia.</p>}
            </div>
          </div>

          <button type="button" className="cilik-big-btn" disabled={!bahanDone}
            onClick={() => { markDone('kenali'); setStepTouched(true); setStep(3) }}>
            {bahanDone ? 'Aku Paham, Lanjut' : 'Baca Presentasi dan Modul Dulu'}
          </button>
          <p className="cilik-next-hint">Langkah berikutnya: Penugasan Terstruktur.</p>
        </section>
      )}

      {step === 3 && (
        <section aria-label="Penugasan Terstruktur">
          <h1>Penugasan Terstruktur</h1>
          <p className="cilik-core">Kerjakan misinya di rumah, lalu kumpulkan hasilnya di sini. Satu kali unggah saja.</p>
          <div className="cilik-mission-card">
            <span className="cilik-mission-num" aria-hidden="true">1</span>
            <div>
              <strong>Misi di rumah</strong>
              <p>{content?.mission ?? sections.aktivitas ?? 'Kerjakan tugas pertemuan ini.'}</p>
            </div>
          </div>
          {content?.note && <p className="cilik-note">{content.note}</p>}
          {sections.aktivitas && content && (
            <details className="cilik-read-more">
              <summary>Baca selengkapnya</summary>
              <Paragraphs text={sections.aktivitas} />
            </details>
          )}
          <h2 className="cilik-bahan-title">Kumpulkan Tugasmu di Sini</h2>
          {renderProof()}
          {renderSubmitForm()}
          <div className="cilik-rubric" aria-label="Rubrik sederhana">
            <strong>Penilaian mentor:</strong>
            <span>🌱 Perlu Latihan Lagi</span><span>⭐ Sudah Bisa</span>
            <span>🌟 Bagus</span><span>🏆 Luar Biasa</span>
          </div>
          <button type="button" className="cilik-big-btn" disabled={!submitted} onClick={() => goStep(4)}>
            {submitted ? 'Lanjut Forum' : 'Kumpulkan Tugas Dulu'}
          </button>
          <button type="button" className="cilik-back-btn" onClick={() => goStep(2)}>← Kembali</button>
        </section>
      )}

      {step === 4 && (
        <section aria-label="Forum Diskusi">
          <h1>Forum Diskusi 💬</h1>
          <p className="cilik-core">Diskusi dengan teman-temanmu sesuai materi pertemuan ini. Tulis tanggapan, balas tanggapan teman, boleh tambah gambar/file. Dua tanggapan = langkah ini selesai.</p>
          {detail && (
            <CilikForum lessonId={lesson.id} prompt={detail.forum}
              onMyCountChange={(count) => {
                setForumCount(count)
                if (count >= 2) markDone('forum')
              }} />
          )}
          <button type="button" className="cilik-big-btn" disabled={!(forumCount >= 2 || doneSteps.has('forum'))}
            onClick={() => goStep(5)}>
            {forumCount >= 2 || doneSteps.has('forum') ? 'Lanjut Posttest (Langkah Terakhir)' : 'Tulis 2 Tanggapan Dulu'}
          </button>
          <button type="button" className="cilik-back-btn" onClick={() => goStep(3)}>← Kembali</button>
        </section>
      )}

      {step === 5 && (
        <section aria-label="Posttest">
          <h1>Posttest ⭐</h1>
          <p className="cilik-core">Langkah terakhir pertemuan ini. Setelah belajar, cek pemahamanmu. 10 soal, ada timer. Hasil dan penjelasannya keluar setelah kamu memilih Selesai. Skor bintangmu masuk penilaian dan tercatat untuk mentor.</p>
          {renderQuiz('akhir', posttestQs)}
          {quizScores.awal && quizScores.akhir && (
            <p className="cilik-note">
              Pretest {quizScores.awal.best_score}/{quizScores.awal.total}⭐ → Posttest {quizScores.akhir.best_score}/{quizScores.akhir.total}⭐.{' '}
              {quizScores.akhir.best_score / Math.max(quizScores.akhir.total, 1) >
              quizScores.awal.best_score / Math.max(quizScores.awal.total, 1)
                ? 'Naik! Kamu makin paham. Hebat!'
                : 'Terus berlatih ya, kamu sudah berusaha!'}
            </p>
          )}
          {allDone && (
            <div className="cilik-done-card">
              <strong>🎉 Pertemuan ini selesai semua!</strong>
              <p>{next ? 'Pertemuan berikutnya sudah terbuka.' : 'Ini pertemuan terakhir. Film solo pertamamu siap tampil di Etalase SMP.'}</p>
              {next && <Link to={`/lesson/${next.id}`} className="cilik-big-btn">Lanjut Pertemuan Berikutnya →</Link>}
            </div>
          )}
          <button type="button" className="cilik-back-btn" onClick={() => goStep(4)}>← Kembali</button>
        </section>
      )}

      <nav className="smp-lesson-nav" aria-label="Pindah pertemuan">
        {prev ? <Link to={`/lesson/${prev.id}`} className="btn btn-ghost">← Sebelumnya</Link> : <span />}
        <Link to={`/course/${courseId}`} className="btn btn-ghost">Semua Pertemuan</Link>
        {next && allDone
          ? <Link to={`/lesson/${next.id}`} className="btn btn-secondary">Berikutnya →</Link>
          : next ? <span className="btn btn-ghost" aria-disabled="true">🔒 Berikutnya</span> : <span />}
      </nav>
    </div>
  )
}
