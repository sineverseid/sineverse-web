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
import {
  fetchCilikDbQuiz, fetchCilikQuizScores, recordCilikQuizScore, submitCilikDbQuiz,
} from '../lib/cilikQuiz'
import type {
  CilikDbQuiz, CilikDbSubmitResult, CilikQuizKind, CilikQuizScore,
} from '../lib/cilikQuiz'
import { useAuth } from '../context/AuthContext'
import {
  addSubmissionFiles,
  fetchSubmissionFiles,
  fetchSubmissions,
  supabase,
  uploadFileToBucket,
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

/** Satu soal siap tampil. Soal DB: answer = -1 (kunci hanya di server),
 *  verdict + penjelasan datang dari hasil submit_cilik_quiz. */
interface QuizItem {
  id?: string
  q: string
  options: string[]
  answer: number
  why: string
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
  foto: 'Foto, boleh banyak',
  video: 'Video',
  foto_atau_video: 'Foto atau video',
  file_atau_tautan: 'File film, atau tautannya di catatan proses',
  teks: 'Jawaban teks di catatan proses',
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
  // Soal dari DB (diisi mentor). undefined = belum dimuat, null = tidak
  // ada soal DB / RPC gagal -> soal bawaan platform yang dipakai.
  const [dbQuiz, setDbQuiz] = useState<Partial<Record<CilikQuizKind, CilikDbQuiz | null>>>({})
  const [dbResult, setDbResult] = useState<Partial<Record<CilikQuizKind, CilikDbSubmitResult | null>>>({})
  const [timeLeft, setTimeLeft] = useState<Record<CilikQuizKind, number | null>>({ awal: null, akhir: null })
  const [forumCount, setForumCount] = useState(0)
  const [mySubs, setMySubs] = useState<Submission[]>([])
  const [subFiles, setSubFiles] = useState<Record<string, SubmissionFile[]>>({})
  const [subFileUrls, setSubFileUrls] = useState<Record<string, string>>({})
  const [uploadFiles, setUploadFiles] = useState<File[]>([])
  const [processNote, setProcessNote] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitNotice, setSubmitNotice] = useState<string | null>(null)
  // Sesudah terkumpul form kirim ulang + instruksi panjang disembunyi-
  // kan (Arif 21 Des 21:52 WIB): layar fokus ke bukti + nilai mentor.
  const [resubmitOpen, setResubmitOpen] = useState(false)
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

  useEffect(() => {
    let alive = true
    void Promise.all([
      fetchCilikDbQuiz(lesson.id, 'awal'),
      fetchCilikDbQuiz(lesson.id, 'akhir'),
    ]).then(([awal, akhir]) => {
      if (alive) setDbQuiz({ awal, akhir })
    }).catch(() => {
      if (alive) setDbQuiz({ awal: null, akhir: null })
    })
    return () => { alive = false }
  }, [lesson.id])

  const markDone = useCallback((key: string) => {
    setDoneSteps((prev) => new Set(prev).add(key))
    void supabase.rpc('mark_lesson_step_done', { p_lesson: lesson.id, p_step: key }).then(() => {})
  }, [lesson.id])

  const hardcodedPretest: CilikQuizQ[] = meetingNumber !== null
    ? [...(CILIK_PRETEST[meetingNumber] ?? []), ...(CILIK_PRETEST_EXTRA[meetingNumber] ?? [])]
    : []
  const hardcodedPosttest: CilikQuizQ[] = meetingNumber !== null
    ? [...(detail?.quiz ?? []), ...(CILIK_POSTTEST_EXTRA[meetingNumber] ?? [])]
    : []
  // DB-first: soal mentor di DB menang; kosong/gagal -> bawaan.
  const toItems = (kind: CilikQuizKind, fallback: CilikQuizQ[]): QuizItem[] => {
    const db = dbQuiz[kind]
    if (db && db.questions.length > 0) {
      return db.questions.map((qq) => ({ id: qq.id, q: qq.q, options: qq.options, answer: -1, why: '' }))
    }
    return fallback.map((qq) => ({ q: qq.q, options: qq.options, answer: qq.answer, why: qq.why }))
  }
  const pretestQs = toItems('awal', hardcodedPretest)
  const posttestQs = toItems('akhir', hardcodedPosttest)

  const videoResource = resources.find(
    (r) => r.kind === 'video' && r.file_path && r.title.startsWith('Video Bahan Ajar'),
  ) ?? null
  const presentasi = resources.find((r) => r.title.startsWith('Presentasi SINEVERSE')) ?? null
  // File PPT presentasi (migrasi 206): preview inline memakai PDF
  // presentasi di atas, tombol unduh mengambil PPT-nya.
  const presentasiPpt = resources.find(
    (r) => r.title.startsWith('Presentasi PPT SINEVERSE'),
  ) ?? null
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

  const scoreOf = (kind: CilikQuizKind, qs: QuizItem[]) =>
    qs.filter((qq, i) => qq.answer >= 0 && quizPick[kind][i] === qq.answer).length

  // Skor cadangan bila submit DB gagal: cocokkan teks soal DB dengan
  // soal bawaan pertemuan ini (seed DB berasal dari soal yang sama).
  const fallbackScoreOf = (kind: CilikQuizKind, qs: QuizItem[]) => {
    const pool = [...hardcodedPretest, ...hardcodedPosttest]
    return qs.filter((qq, i) => {
      const picked = quizPick[kind][i]
      if (picked === undefined) return false
      if (qq.answer >= 0) return picked === qq.answer
      const match = pool.find((h) => h.q === qq.q)
      return match !== undefined && qq.options[picked] === match.options[match.answer]
    }).length
  }

  const recordQuiz = useCallback(async (kind: CilikQuizKind, qs: QuizItem[]) => {
    // Tes hanya 1 kali (Arif 21 Des 21:34 WIB): skor yang sudah ada
    // berarti tes tertutup, tidak dikerjakan lagi.
    if (quizRecorded.has(kind) || quizScores[kind]) return
    setQuizFinished((prev) => new Set(prev).add(kind))
    setQuizConfirm((prev) => { const n = new Set(prev); n.delete(kind); return n })
    setQuizRecorded((prev) => new Set(prev).add(kind))
    setQuizError(null)
    const db = dbQuiz[kind]
    try {
      if (db && db.questions.length > 0) {
        // Soal DB: server menilai, memberi detail benar/salah +
        // penjelasan, dan mencatat bintang.
        const result = await submitCilikDbQuiz(lesson.id, db, quizPick[kind])
        setDbResult((prev) => ({ ...prev, [kind]: result }))
        setQuizScores((prev) => ({
          ...prev,
          [kind]: {
            lesson_id: lesson.id,
            kind,
            best_score: result.score,
            total: result.total,
            attempts: result.attempts ?? (prev[kind]?.attempts ?? 0) + 1,
          },
        }))
      } else {
        const answers: Record<string, string> = {}
        qs.forEach((qq, i) => {
          const picked = quizPick[kind][i]
          if (picked !== undefined && qq.options[picked] !== undefined) {
            answers[qq.id ?? String(i)] = qq.options[picked]
          }
        })
        const detail = qs.map((qq, i) => ({
          id: qq.id ?? null,
          correct: quizPick[kind][i] !== undefined && quizPick[kind][i] === qq.answer,
          correct_answer: qq.options[qq.answer] ?? null,
          explanation: qq.why,
        }))
        const saved = await recordCilikQuizScore(
          lesson.id, kind, scoreOf(kind, qs), qs.length, answers, detail)
        setQuizScores((prev) => ({ ...prev, [kind]: { lesson_id: lesson.id, kind, ...saved } }))
      }
      markDone(kind === 'awal' ? 'pretest' : 'posttest')
    } catch (e) {
      if (db && db.questions.length > 0) {
        // RPC DB gagal: jangan sampai langkah macet — catat skor lewat
        // jalur lama dengan skor cadangan dari soal bawaan.
        try {
          const fallbackScore = fallbackScoreOf(kind, qs)
          // Detail benar/salah dari soal bawaan yang teksnya sama,
          // supaya hasil tetap jelas walau RPC DB gagal.
          const pool = [...hardcodedPretest, ...hardcodedPosttest]
          setDbResult((prev) => ({
            ...prev,
            [kind]: {
              score: fallbackScore,
              total: qs.length,
              bestScore: null,
              attempts: null,
              detail: qs.map((qq, i) => {
                const match = pool.find((h) => h.q === qq.q)
                const picked = quizPick[kind][i]
                return {
                  id: qq.id ?? null,
                  correct: match !== undefined && picked !== undefined
                    ? qq.options[picked] === match.options[match.answer]
                    : null,
                  correctIndex: match ? qq.options.indexOf(match.options[match.answer]) : null,
                  correctAnswer: match ? match.options[match.answer] : null,
                  explanation: match?.why ?? '',
                }
              }),
            },
          }))
          const fbAnswers: Record<string, string> = {}
          qs.forEach((qq, i) => {
            const picked = quizPick[kind][i]
            if (picked !== undefined && qq.options[picked] !== undefined) {
              fbAnswers[qq.id ?? String(i)] = qq.options[picked]
            }
          })
          const fbDetail = qs.map((qq, i) => {
            const match = pool.find((h) => h.q === qq.q)
            const picked = quizPick[kind][i]
            return {
              id: qq.id ?? null,
              correct: match !== undefined && picked !== undefined
                ? qq.options[picked] === match.options[match.answer]
                : false,
              correct_answer: match ? match.options[match.answer] : null,
              explanation: match?.why ?? '',
            }
          })
          const saved = await recordCilikQuizScore(
            lesson.id, kind, fallbackScore, qs.length, fbAnswers, fbDetail,
          )
          setQuizScores((prev) => ({ ...prev, [kind]: { lesson_id: lesson.id, kind, ...saved } }))
          markDone(kind === 'awal' ? 'pretest' : 'posttest')
          return
        } catch { /* jatuh ke pesan gagal di bawah */ }
      }
      const msg = e instanceof Error ? e.message : ''
      if (msg.includes('hanya bisa 1 kali') && user) {
        // Sudah pernah dikerjakan: tes tertutup, tampilkan nilai finalnya.
        try {
          const rows = await fetchCilikQuizScores(user.id)
          const mine = rows.find((r) => r.lesson_id === lesson.id && r.kind === kind)
          if (mine) {
            setQuizScores((prev) => ({ ...prev, [kind]: mine }))
            setQuizError(null)
            markDone(kind === 'awal' ? 'pretest' : 'posttest')
            return
          }
        } catch { /* jatuh ke pesan gagal di bawah */ }
      }
      setQuizRecorded((prev) => { const n = new Set(prev); n.delete(kind); return n })
      setQuizError(msg || 'Skor belum tersimpan. Coba lagi ya.')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lesson.id, quizPick, quizRecorded, quizScores, markDone, dbQuiz, user])

  // Timer: 1 menit per soal. Waktu habis = jawaban terkirim otomatis.
  const timerRef = useRef<Record<CilikQuizKind, number | null>>({ awal: null, akhir: null })
  const timerTotalRef = useRef<Record<CilikQuizKind, number>>({ awal: 0, akhir: 0 })
  useEffect(() => {
    const kind: CilikQuizKind | null = step === 1 ? 'awal' : step === 5 ? 'akhir' : null
    if (!kind || quizFinished.has(kind) || quizScores[kind]) return
    const qs = kind === 'awal' ? pretestQs : posttestQs
    if (qs.length === 0) return
    const answeredYet = Object.keys(quizPick[kind]).length > 0
    if (timerRef.current[kind] === null
      || (!answeredYet && timerTotalRef.current[kind] !== qs.length)) {
      // Soal DB yang baru termuat bisa mengubah jumlah soal: timer
      // mengikuti jumlah terbaru selama belum ada jawaban.
      timerRef.current[kind] = qs.length * 60
      timerTotalRef.current[kind] = qs.length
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
  }, [step, quizFinished, dbQuiz])

  // Hasil, tanda benar/salah, dan penjelasan HANYA tampil setelah siswa
  // memilih Selesai (atau timer habis) — Arif 21 Des 20:33 WIB.
  const renderQuiz = (kind: CilikQuizKind, qs: QuizItem[]) => {
    const saved = quizScores[kind]
    // Sesudah 1 kali pengerjaan tes tertutup: hanya nilai dan
    // pembahasannya yang tampil, juga setelah halaman dimuat ulang
    // (jawaban + detail tersimpan di server, migrasi 203).
    const result = dbResult[kind]
      ?? (saved?.detail && saved.detail.length > 0
        ? {
            score: saved.best_score,
            total: saved.total,
            bestScore: saved.best_score,
            attempts: saved.attempts,
            detail: saved.detail,
          }
        : null)
    const score = result ? result.score : saved ? saved.best_score : scoreOf(kind, qs)
    const total = saved?.total ?? qs.length
    const left = timeLeft[kind]
    const finished = quizFinished.has(kind) || Boolean(saved)
    const recorded = quizRecorded.has(kind) || Boolean(saved)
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
    return (
      <>
        <p className={`cilik-timer${left !== null && left <= 60 && !finished ? ' is-low' : ''}`} aria-live="polite">
          ⏱ {qs.length} soal · {left !== null ? fmtTimer(left) : fmtTimer(qs.length * 60)}
          {finished ? ' · Selesai' : ''}
        </p>
        {!finished && qq && (
          <>
            <p className="cilik-quiz-progress">
              Soal {qi + 1}/{qs.length} · Terjawab {answeredCount}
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
                  <button key={`${opt}-${oi}`} type="button" aria-pressed={quizPick[kind][qi] === oi}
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
                ← Sebelumnya
              </button>
              <button type="button" className="cilik-back-btn" disabled={qi >= qs.length - 1}
                onClick={() => setQuizIndex((prev) => ({ ...prev, [kind]: Math.min(qi + 1, qs.length - 1) }))}>
                Berikutnya →
              </button>
            </div>
            {quizConfirm.has(kind) && emptyCount > 0 && (
              <div className="cilik-quiz-confirm" role="alert">
                <p>Masih ada {emptyCount} soal kosong.</p>
                <div className="cilik-quiz-pager">
                  <button type="button" className="cilik-back-btn"
                    onClick={() => setQuizConfirm((prev) => { const n = new Set(prev); n.delete(kind); return n })}>
                    Kembali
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
          </>
        )}
        {finished && (
          <>
            <div className="cilik-quiz-result">
              <p>Nilai: {score}/{total} benar ⭐</p>
              <p className="cilik-note">Tes sudah selesai dan tertutup.</p>
              {quizError && <p className="cilik-forum-error">{quizError}</p>}
              {!recorded && (
                <button type="button" className="cilik-big-btn" onClick={() => void recordQuiz(kind, qs)}>
                  Simpan Skor
                </button>
              )}
            </div>
            {(result || quizFinished.has(kind)) && qs.map((q, i) => {
              const savedAnswer = saved?.answers?.[q.id ?? String(i)]
              const picked = quizPick[kind][i]
                ?? (savedAnswer !== undefined ? q.options.indexOf(savedAnswer) : undefined)
              // Detail server (soal DB) dicocokkan per id soal, lalu urutan.
              const det = result
                ? result.detail.find((d) => d.id !== null && d.id === q.id) ?? result.detail[i]
                : undefined
              const correctIndex = det
                ? det.correctIndex
                  ?? (det.correctAnswer ? q.options.indexOf(det.correctAnswer) : -1)
                : q.answer
              const isRight = det?.correct ?? (picked !== undefined && picked === correctIndex)
              const why = det?.explanation || q.why
              return (
                <div key={`${q.id ?? q.q}-${i}`} className="cilik-quiz-card">
                  <strong>{i + 1}. {q.q}</strong>
                  <p className={`cilik-quiz-verdict${isRight ? ' is-right' : ' is-wrong'}`}>
                    {isRight ? '✓ Jawabanmu benar' : picked === undefined ? '✗ Belum dijawab' : '✗ Jawabanmu belum tepat'}
                  </p>
                  <div className="cilik-quiz-options">
                    {q.options.map((opt, oi) => (
                      <button key={`${opt}-${oi}`} type="button" disabled
                        className={oi === correctIndex ? 'is-correct' : picked === oi ? 'is-wrong' : ''}>
                        {oi === correctIndex ? '✓ ' : picked === oi ? '✗ ' : ''}{opt}
                      </button>
                    ))}
                  </div>
                  {!isRight && correctIndex >= 0 && q.options[correctIndex] && (
                    <p className="cilik-quiz-why">Jawaban yang benar: <strong>{q.options[correctIndex]}</strong></p>
                  )}
                  {why && <p className="cilik-quiz-why">Penjelasan: {why}</p>}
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
  // Materi mentor (DB) menang atas teks bawaan; istilah visual + detail
  // konsep tetap bawaan platform.
  const mc = lesson.mentor_content ?? null
  const mcText = (v: string | null | undefined) => (v && v.trim() ? v.trim() : null)
  const headline = mcText(mc?.headline) ?? content?.headline ?? lesson.title
  const core = mcText(mc?.core) ?? content?.core ?? sections.tujuan ?? ''
  const mission = mcText(mc?.mission) ?? content?.mission ?? sections.aktivitas
    ?? 'Kerjakan tugas pertemuan ini.'
  const missionNote = mcText(mc?.note) ?? content?.note ?? null
  const goal = mcText(mc?.goal) ?? detail?.goal ?? null
  const forumPrompt = mcText(mc?.forum) ?? detail?.forum ?? null
  const presentasiDone = doneSteps.has('presentasi')
  const modulDone = doneSteps.has('modul')
  const videoDone = !videoResource || doneSteps.has('video') || videoDoneLocal
  const bahanDone = presentasiDone && modulDone && videoDone
  const markPresentasiSeen = useCallback(() => markDone('presentasi'), [markDone])
  const markModulSeen = useCallback(() => markDone('modul'), [markDone])

  const downloadPdf = async (r: LessonResource, key: string, ext = 'pdf') => {
    markDone(key)
    if (!r.url) return
    try {
      const res = await fetch(r.url)
      if (!res.ok) throw new Error('fetch')
      const blob = await res.blob()
      const objectUrl = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = objectUrl
      a.download = `${r.title.replace(/\s+—\s+/g, ' - ')}.${ext}`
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
      setSubmitNotice('Isi catatan proses dulu ya, minimal 10 karakter.')
      return
    }
    if (kind === 'foto' && !uploadFiles.some(isPhoto)) { setSubmitNotice('Unggah fotonya dulu ya.'); return }
    if (kind === 'video' && !uploadFiles.some(isVideo)) { setSubmitNotice('Unggah videonya dulu ya.'); return }
    if (kind === 'foto_atau_video' && !uploadFiles.some((f) => isPhoto(f) || isVideo(f))) { setSubmitNotice('Unggah foto atau videonya dulu ya.'); return }
    if (kind === 'file_atau_tautan' && uploadFiles.length === 0 && !/https?:\/\//i.test(processNote)) {
      setSubmitNotice('Unggah file film atau tulis tautannya ya.'); return
    }
    setSubmitting(true); setSubmitNotice(null)
    try {
      const version = mySubs.length + 1
      const uploaded: { path: string; name: string; size: number; url: string }[] = []
      for (const f of uploadFiles) {
        const safeName = f.name.replace(/[^a-zA-Z0-9._-]+/g, '_')
        const path = `${courseId}/${assignment.id}/${user.id}/v${version}-${Date.now().toString(36)}-${safeName}`
        const { path: finalPath, url } = await uploadFileToBucket('submission-files', path, f)
        uploaded.push({ path: finalPath, name: f.name, size: f.size, url })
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
      setResubmitOpen(false)
      markDone('penugasan')
      await loadSubs()
      setSubmitNotice('Terkumpul! Lanjut ke Forum.')
    } catch (e) {
      setSubmitNotice(e instanceof Error ? e.message : 'Gagal mengumpulkan. Coba lagi ya.')
    } finally { setSubmitting(false) }
  }

  const latestSub = mySubs[0] ?? null
  const latestFiles = latestSub ? (subFiles[latestSub.id] ?? []) : []

  const renderSubmitForm = () => {
    if (!assignment) return <p>Selesai.</p>
    const kind = assignment.evidence_kind ?? 'teks'
    return (
      <div className="cilik-submit-card">
        {submitted ? (
          <>
            <strong>Kirim ulang tugas</strong>
            {assignment.description?.trim() && (
              <details className="cilik-read-more cilik-instruksi">
                <summary>Baca instruksi tugas</summary>
                <Paragraphs text={assignment.description.trim()} />
              </details>
            )}
          </>
        ) : (
          <>
            <strong>{assignment.title}</strong>
            {assignment.description?.trim() && <Paragraphs text={assignment.description.trim()} />}
          </>
        )}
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
        <p className="cilik-safe-note">Hanya mentor yang melihat unggahanmu.</p>
        {submitNotice && <p className="cilik-forum-notice">{submitNotice}</p>}
        <button type="button" className="cilik-big-btn" disabled={submitting}
          onClick={() => void submitMission()}>
          {submitting ? 'Mengunggah…' : submitted ? 'Kirim Ulang' : 'Kumpulkan Tugas'}
        </button>
      </div>
    )
  }

  const RUBRIC_ICON: Record<number, string> = { 1: '🌱', 2: '⭐', 3: '🌟', 4: '🏆' }
  const isImageName = (name: string) => /\.(jpe?g|png|webp|gif|heic|heif|svg)$/i.test(name)

  // Bukti terkumpul + nilai mentor TERTERA JELAS di langkah ini
  // (Arif 21 Des 21:52 WIB): pil Terkumpul, badge hasil rubrik besar,
  // catatan mentor, tanggal dinilai, foto preview thumbnail frame pas
  // (pola .tugas-thumbs halaman tugas), ketuk untuk ukuran penuh.
  const renderProof = () => {
    if (!submitted) return null
    const graded = latestSub !== null && latestSub.score !== null
    const hasil = graded ? (smpRubricLevelLabel(latestSub.score) ?? 'Sudah dinilai') : null
    const images = latestFiles.filter((f) => isImageName(f.file_name) && subFileUrls[f.file_path])
    const others = latestFiles.filter((f) => !(isImageName(f.file_name) && subFileUrls[f.file_path]))
    return (
      <div className="cilik-proof-card">
        <div className="cilik-proof-pills">
          <span className="tugas-pill is-done">✓ Terkumpul</span>
          {latestSub && !graded && (
            <span className="tugas-pill is-waiting">⏳ Menunggu dinilai mentor</span>
          )}
        </div>
        {graded && hasil && (
          <div className="cilik-grade-badge" aria-label={`Nilai mentor: ${hasil}`}>
            <span className="cilik-grade-label">Nilai dari mentor</span>
            <strong>{RUBRIC_ICON[latestSub.score ?? 0] ?? '⭐'} {hasil}</strong>
            {latestSub.graded_at && (
              <span className="cilik-grade-date">Dinilai {fmtDateOnly(latestSub.graded_at)}</span>
            )}
          </div>
        )}
        {latestSub ? (
          <>
            <p className="cilik-proof-meta">
              {assignment ? `${assignment.title} · ` : ''}
              Terkumpul {fmtDateOnly(latestSub.submitted_at)}
            </p>
            {images.length > 0 && (
              <div className="tugas-thumbs">
                {images.map((f) => (
                  <a key={f.id} href={subFileUrls[f.file_path]} target="_blank" rel="noreferrer"
                    className="tugas-thumb" title={f.file_name}>
                    <img src={subFileUrls[f.file_path]} alt={f.file_name} loading="lazy" />
                  </a>
                ))}
              </div>
            )}
            {others.length > 0 && (
              <ul className="tugas-files">
                {others.map((f) => (
                  <li key={f.id}>
                    {subFileUrls[f.file_path]
                      ? <a href={subFileUrls[f.file_path]} target="_blank" rel="noreferrer">📎 {f.file_name}</a>
                      : <>📎 {f.file_name}</>}
                  </li>
                ))}
              </ul>
            )}
            {latestSub.feedback && (
              <div className="tugas-mentor-note">
                <strong>Catatan mentor</strong>
                <p>{latestSub.feedback}</p>
              </div>
            )}
            {latestSub.content && (
              <p className="cilik-proof-note">
                <strong>Catatan prosesmu:</strong> {latestSub.content}
              </p>
            )}
          </>
        ) : (
          <p className="cilik-proof-meta">Sudah diterima mentor.</p>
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

      {step === 1 && (
        <section aria-label="Pretest">
          <h1>Pretest ⭐</h1>
          <p className="cilik-core">Cek pemahaman awalmu. Hanya bisa dikerjakan 1 kali.</p>
          {renderQuiz('awal', pretestQs)}
          <button type="button" className="cilik-big-btn" disabled={!done[0]} onClick={() => goStep(2)}>
            {done[0] ? 'Lanjut Kenali' : 'Selesaikan Pretest'}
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
          {(sections.tujuan || sections.materi || goal) && (
            <details className="cilik-read-more">
              <summary>Baca selengkapnya</summary>
              {detail ? (
                <div className="cilik-detail">
                  <h2>Tujuan pertemuan ini</h2><p>{goal ?? detail.goal}</p>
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
                  {(goal || sections.tujuan) && (
                    <><h2>Tujuan</h2><Paragraphs text={goal ?? sections.tujuan ?? ''} /></>
                  )}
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
                  <p className="cilik-safe-note">Tonton 80% untuk ceklis.</p>
                </>
              ) : (
                <p className="cilik-safe-note">Belum tersedia.</p>
              )}
            </div>
            <div className="cilik-bahan-card">
              <strong>📊 File Presentasi SINEVERSE {presentasiDone ? '✓' : ''}</strong>
              {presentasi?.url ? (
                <>
                  <BahanPreview url={presentasi.url} title={presentasi.title} onSeen={markPresentasiSeen} />
                  <button type="button" className="cilik-back-btn"
                    onClick={() => void (presentasiPpt?.url
                      ? downloadPdf(presentasiPpt, 'presentasi', 'pptx')
                      : downloadPdf(presentasi, 'presentasi'))}>
                    ⬇ Download Presentasi (PPT)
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
            {bahanDone ? 'Lanjut Penugasan' : 'Lihat Presentasi & Modul Dulu'}
          </button>
        </section>
      )}

      {step === 3 && (
        <section aria-label="Penugasan Terstruktur">
          <h1>Penugasan Terstruktur</h1>
          <p className="cilik-core">Kerjakan di rumah, kumpulkan di sini.</p>
          <div className="cilik-mission-card">
            <span className="cilik-mission-num" aria-hidden="true">1</span>
            <div>
              <strong>Misi di rumah</strong>
              <p>{mission}</p>
            </div>
          </div>
          {missionNote && <p className="cilik-note">{missionNote}</p>}
          {sections.aktivitas && content && (
            <details className="cilik-read-more">
              <summary>Baca selengkapnya</summary>
              <Paragraphs text={sections.aktivitas} />
            </details>
          )}
          {renderProof()}
          {submitted ? (
            <>
              {!resubmitOpen && submitNotice && (
                <p className="cilik-forum-notice">{submitNotice}</p>
              )}
              <button type="button" className="cilik-back-btn" aria-expanded={resubmitOpen}
                onClick={() => setResubmitOpen((v) => !v)}>
                {resubmitOpen ? 'Tutup kirim ulang' : 'Kirim ulang tugas'}
              </button>
              {resubmitOpen && renderSubmitForm()}
            </>
          ) : renderSubmitForm()}
          <div className="cilik-rubric" aria-label="Rubrik sederhana">
            <strong>Penilaian mentor:</strong>
            {([1, 2, 3, 4] as const).map((level) => (
              <span key={level}
                className={latestSub?.score === level ? 'is-achieved' : undefined}>
                {level === 1 ? '🌱 Perlu Latihan Lagi' : level === 2 ? '⭐ Sudah Bisa'
                  : level === 3 ? '🌟 Bagus' : '🏆 Luar Biasa'}
                {latestSub?.score === level ? ' ✓' : ''}
              </span>
            ))}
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
          <p className="cilik-core">Tulis 2 tanggapan. Boleh tambah gambar/file.</p>
          {forumPrompt && (
            <CilikForum lessonId={lesson.id} prompt={forumPrompt}
              onMyCountChange={(count) => {
                setForumCount(count)
                if (count >= 2) markDone('forum')
              }} />
          )}
          <button type="button" className="cilik-big-btn" disabled={!(forumCount >= 2 || doneSteps.has('forum'))}
            onClick={() => goStep(5)}>
            {forumCount >= 2 || doneSteps.has('forum') ? 'Lanjut Posttest' : 'Tulis 2 Tanggapan Dulu'}
          </button>
          <button type="button" className="cilik-back-btn" onClick={() => goStep(3)}>← Kembali</button>
        </section>
      )}

      {step === 5 && (
        <section aria-label="Posttest">
          <h1>Posttest ⭐</h1>
          <p className="cilik-core">Langkah terakhir. Hanya bisa dikerjakan 1 kali.</p>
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
