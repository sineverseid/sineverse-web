// SINEVERSE — ruang belajar Sineas Cilik: halaman pertemuan satu
// langkah satu layar (mockup disetujui Arif 21 Des 2026).
//
// Langkah 1 Kenali: maskot pemandu, kalimat inti, kartu istilah
// bahasa film (Long Shot, Medium Shot, Close Up, Shot Size,
// Framing, Angle). Langkah 2 Coba Sendiri: misi ringkas di rumah.
// Langkah 3 Kumpulkan: tugas + tautan pengumpulan. Materi panjang
// asli tetap ada sebagai "Baca selengkapnya" opsional. Slot video
// hanya tampil bila videonya ada. Maskot hanya di ruang belajar
// Sineas Cilik ini. Kunci berurutan per pertemuan ditegakkan di
// LessonDetailPage sebelum tampilan ini dirender.
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { fmtDateOnly } from '../lib/guarded'
import { parseSmpLessonContent } from '../lib/smpStudent'
import { cilikMeeting } from '../lib/smpCilikContent'
import { CILIK_DETAIL } from '../lib/smpCilikDetail'
import type { CilikQuizQ } from '../lib/smpCilikDetail'
import { CILIK_PRETEST } from '../lib/smpCilikPretest'
import {
  fetchCilikQuizScores,
  recordCilikQuizScore,
} from '../lib/cilikQuiz'
import type { CilikQuizKind, CilikQuizScore } from '../lib/cilikQuiz'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../lib/supabase'
import CilikTermVisual from './CilikTermVisual'
import CilikForum from './CilikForum'
import type { Assignment, Lesson, LessonResource } from '../lib/types'

function videoEmbed(url: string): { kind: 'youtube' | 'vimeo' | 'link'; embedUrl?: string } {
  const yt = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/)
  if (yt) return { kind: 'youtube', embedUrl: `https://www.youtube-nocookie.com/embed/${yt[1]}` }
  const vm = url.match(/vimeo\.com\/(?:video\/)?(\d+)/)
  if (vm) return { kind: 'vimeo', embedUrl: `https://player.vimeo.com/video/${vm[1]}` }
  return { kind: 'link' }
}

function Paragraphs({ text }: { text: string }) {
  return (
    <>
      {text
        .split(/\n\s*\n/)
        .map((p) => p.trim())
        .filter(Boolean)
        .map((p, i) => (
          <p key={i}>{p}</p>
        ))}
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

const STEP_LABELS = ['Pretest', 'Kenali', 'Coba Sendiri', 'Posttest', 'Forum', 'Kumpulkan']
const STEP_KEYS = ['pretest', 'kenali', 'coba', 'posttest', 'forum', 'kumpulkan']

export default function SmpLessonView({
  lesson,
  courseId,
  courseTitle,
  meetingNumber,
  totalMeetings,
  assignments,
  submittedAssignment,
  resources,
  prev,
  next,
}: SmpLessonViewProps) {
  const { user } = useAuth()
  const [step, setStep] = useState(submittedAssignment ? 6 : 1)
  const [doneSteps, setDoneSteps] = useState<Set<string>>(new Set())
  const [quizPick, setQuizPick] = useState<Record<CilikQuizKind, Record<number, number>>>({
    awal: {},
    akhir: {},
  })
  const [quizScores, setQuizScores] = useState<Partial<Record<CilikQuizKind, CilikQuizScore>>>({})
  const [quizRecorded, setQuizRecorded] = useState<Set<CilikQuizKind>>(new Set())
  const [forumCount, setForumCount] = useState(0)
  const detail = meetingNumber !== null ? CILIK_DETAIL[meetingNumber] : undefined
  useEffect(() => {
    let alive = true
    void supabase.from('lesson_step_progress').select('step_key').eq('lesson_id', lesson.id)
      .then(({ data }) => { if (alive && data) setDoneSteps(new Set(data.map((r: {step_key:string}) => r.step_key))) })
    return () => { alive = false }
  }, [lesson.id])
  useEffect(() => {
    if (!user) return
    let alive = true
    void fetchCilikQuizScores(user.id)
      .then((rows) => {
        if (!alive) return
        const mine: Partial<Record<CilikQuizKind, CilikQuizScore>> = {}
        for (const r of rows) if (r.lesson_id === lesson.id) mine[r.kind] = r
        setQuizScores(mine)
      })
      .catch(() => {})
    return () => { alive = false }
  }, [user, lesson.id])
  const markDone = (key: string) => {
    setDoneSteps((prev) => new Set(prev).add(key))
    void supabase.rpc('mark_lesson_step_done', { p_lesson: lesson.id, p_step: key }).then(() => {})
  }
  const goStep = (n: number) => {
    // Kenali/Coba tercentang saat lanjut; Pretest/Posttest dari skor
    // tercatat, Forum dari >=2 tanggapan (sama seperti Muda),
    // Kumpulkan dari tugas terkumpul.
    if (n > step && (step === 2 || step === 3)) markDone(STEP_KEYS[step - 1])
    setStep(n)
  }
  const pretestQs = meetingNumber !== null ? (CILIK_PRETEST[meetingNumber] ?? []) : []
  const posttestQs = detail?.quiz ?? []
  const scoreOf = (kind: CilikQuizKind, qs: CilikQuizQ[]) =>
    qs.filter((qq, i) => quizPick[kind][i] === qq.answer).length
  const allAnswered = (kind: CilikQuizKind, qs: CilikQuizQ[]) =>
    qs.length > 0 && qs.every((_, i) => quizPick[kind][i] !== undefined)

  const recordQuiz = async (kind: CilikQuizKind, qs: CilikQuizQ[]) => {
    if (quizRecorded.has(kind)) return
    setQuizRecorded((prev) => new Set(prev).add(kind))
    try {
      const saved = await recordCilikQuizScore(lesson.id, kind, scoreOf(kind, qs), qs.length)
      setQuizScores((prev) => ({
        ...prev,
        [kind]: { lesson_id: lesson.id, kind, ...saved },
      }))
      markDone(kind === 'awal' ? 'pretest' : 'posttest')
    } catch {
      setQuizRecorded((prev) => { const n = new Set(prev); n.delete(kind); return n })
    }
  }

  const renderQuiz = (kind: CilikQuizKind, qs: CilikQuizQ[]) => {
    const answered = allAnswered(kind, qs)
    const score = scoreOf(kind, qs)
    const saved = quizScores[kind]
    return (
      <>
        {qs.map((qq, qi) => (
          <div key={qq.q} className="cilik-quiz-card">
            <strong>{qi + 1}. {qq.q}</strong>
            <div className="cilik-quiz-options">
              {qq.options.map((opt, oi) => {
                const picked = quizPick[kind][qi] === oi
                const correct = oi === qq.answer
                return (
                  <button key={opt} type="button"
                    className={picked ? (correct ? 'is-correct' : 'is-wrong') : ''}
                    onClick={() => setQuizPick((prev) => ({
                      ...prev,
                      [kind]: { ...prev[kind], [qi]: oi },
                    }))}>
                    {opt}
                  </button>
                )
              })}
            </div>
            {quizPick[kind][qi] !== undefined && (
              <p className="cilik-quiz-why">{quizPick[kind][qi] === qq.answer ? '⭐ Betul! ' : 'Belum tepat. '}{qq.why}</p>
            )}
          </div>
        ))}
        {answered && (
          <div className="cilik-quiz-result">
            <p>
              Skormu: {'⭐'.repeat(score)}{'☆'.repeat(Math.max(qs.length - score, 0))}{' '}
              {score} dari {qs.length} bintang.
              {saved ? ` Bintang terbaikmu tercatat: ${saved.best_score} dari ${saved.total}.` : ''}
            </p>
            {!quizRecorded.has(kind) ? (
              <button type="button" className="cilik-big-btn" onClick={() => void recordQuiz(kind, qs)}>
                Simpan Skor
              </button>
            ) : (
              <button type="button" className="cilik-back-btn" onClick={() => {
                setQuizPick((prev) => ({ ...prev, [kind]: {} }))
                setQuizRecorded((prev) => { const n = new Set(prev); n.delete(kind); return n })
              }}>
                Coba Lagi untuk Bintang Lebih Baik
              </button>
            )}
          </div>
        )}
        {!answered && saved && (
          <p className="cilik-note">
            Bintang terbaikmu sebelumnya: {saved.best_score} dari {saved.total} ⭐
          </p>
        )}
      </>
    )
  }
  const sections = parseSmpLessonContent(lesson.content)
  const content = cilikMeeting(meetingNumber)
  const videoResource = resources.find((r) => r.kind === 'video' && r.url)
  const videoUrl = lesson.video_url || videoResource?.url || null
  const embed = videoUrl ? videoEmbed(videoUrl) : null
  const otherResources = resources.filter(
    (r) => r !== videoResource && r.title !== 'Topik diskusi' && (r.url || r.body),
  )
  const headline = content?.headline ?? lesson.title
  const core = content?.core ?? sections.tujuan ?? ''

  return (
    <div className="page cilik-lesson">
      <div className="cilik-lesson-top">
        <p className="cilik-lesson-eyebrow">
          <Link to={`/course/${courseId}`}>{courseTitle}</Link>
          {meetingNumber !== null && totalMeetings > 0
            ? ` · Pertemuan ${meetingNumber} dari ${totalMeetings}`
            : ''}
        </p>
        <p className="cilik-lesson-stepcount">
          Langkah {step} dari 6
        </p>
      </div>
      <div className="cilik-step-bars" role="tablist" aria-label="Langkah pertemuan">
        {STEP_LABELS.map((label, i) => (
          <button
            key={label}
            type="button"
            role="tab"
            aria-selected={step === i + 1}
            aria-label={`Langkah ${i + 1}: ${label}`}
            className={`cilik-step-bar${step === i + 1 ? ' is-active' : step > i + 1 ? ' is-done' : ''}`}
            onClick={() => goStep(i + 1)}
          />
        ))}
      </div>

      <ol className="cilik-checklist" aria-label="Ceklis langkah">
        {STEP_LABELS.map((label, i) => {
          const done = doneSteps.has(STEP_KEYS[i]) || (i === 4 && forumCount >= 2) || (i === 5 && submittedAssignment)
          return (
            <li key={label}>
              <button type="button" className={done ? 'is-done' : ''} onClick={() => goStep(i + 1)}>
                {done ? '✓' : i + 1} {label}
              </button>
            </li>
          )
        })}
      </ol>

      {step === 1 && (
        <section aria-label="Pretest">
          <h1>Pretest ⭐</h1>
          <p className="cilik-core">Sebelum belajar, cek dulu pemahaman awalmu. Salah itu wajar. Skor bintangmu masuk penilaian dan tercatat untuk mentor.</p>
          {renderQuiz('awal', pretestQs)}
          <button type="button" className="cilik-big-btn" onClick={() => goStep(2)}>
            Lanjut Kenali Materi
          </button>
        </section>
      )}

      {step === 2 && (
        <section aria-label="Kenali">
          <h1>{headline}</h1>
          {core && <p className="cilik-core">{core}</p>}
          <div className="cilik-guide">
            <img
              className="cilik-guide-mascot"
              src="/sineas-cilik/saka-kirana-pandu.svg"
              alt="Saka dan Kirana memandumu"
              width={548}
              height={640}
            />
            <p className="cilik-guide-bubble">
              Halo, Sineas Cilik! Aku Saka, ini Kirana. Yuk kenali{' '}
              {meetingNumber === 1 || meetingNumber === 6
                ? 'bahasa gambar film'
                : 'materi pertemuan ini'}
              .
            </p>
          </div>

          {embed?.embedUrl ? (
            <div className="smp-video-frame">
              <iframe
                src={embed.embedUrl}
                title={`Video: ${lesson.title}`}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          ) : videoUrl ? (
            <p className="notice-box">
              <a href={videoUrl} target="_blank" rel="noreferrer">
                Tonton video
              </a>
            </p>
          ) : null}

          {content && content.terms.length > 0 && (
            <ul className={`cilik-term-grid cilik-term-grid-${content.terms.length}`}>
              {content.terms.map((t) => (
                <li key={t.term} className="cilik-term-card">
                  <CilikTermVisual visual={t.visual} term={t.term} tone={content.tone} />
                  <strong>{t.term}</strong>
                  <span>{t.desc}</span>
                </li>
              ))}
            </ul>
          )}

          {(sections.tujuan || sections.materi || otherResources.length > 0) && (
            <details className="cilik-read-more">
              <summary>Baca selengkapnya</summary>
              {detail ? (
                <div className="cilik-detail">
                  <h2>Tujuan pertemuan ini</h2>
                  <p>{detail.goal}</p>
                  {detail.concepts.map((konsep) => (
                    <article key={konsep.title} className="cilik-concept">
                      <h3>{konsep.title}</h3>
                      {konsep.visual && (
                        <CilikTermVisual visual={konsep.visual} term={konsep.title} tone={content?.tone ?? 'mint'} />
                      )}
                      <ul>
                        {konsep.points.map((pt) => <li key={pt}>{pt}</li>)}
                      </ul>
                      <p className="cilik-example"><strong>Contoh:</strong> {konsep.example}</p>
                    </article>
                  ))}
                  <h2>Cara mencoba di rumah</h2>
                  <ol className="cilik-try-steps">
                    {detail.trySteps.map((t) => <li key={t}>{t}</li>)}
                  </ol>
                  <h2>Kesalahan yang sering terjadi</h2>
                  <ul>
                    {detail.mistakes.map((m) => <li key={m}>{m}</li>)}
                  </ul>
                </div>
              ) : (
                <>
                  {sections.tujuan && (<><h2>Tujuan</h2><Paragraphs text={sections.tujuan} /></>)}
                  {sections.materi && (<><h2>Materi</h2><Paragraphs text={sections.materi} /></>)}
                </>
              )}
              {otherResources.length > 0 && (
                <ul className="smp-resource-list">
                  {otherResources.map((r) => (
                    <li key={r.id}>
                      {r.url ? (
                        <a href={r.url} target="_blank" rel="noreferrer">
                          {r.title}
                        </a>
                      ) : (
                        <strong>{r.title}</strong>
                      )}
                      {r.body?.trim() ? <p>{r.body.trim()}</p> : null}
                    </li>
                  ))}
                </ul>
              )}
            </details>
          )}

          <button type="button" className="cilik-big-btn" onClick={() => goStep(3)}>
            Aku Paham, Lanjut
          </button>
          <p className="cilik-next-hint">Langkah berikutnya: coba sendiri di rumah.</p>
        </section>
      )}

      {step === 3 && (
        <section aria-label="Coba Sendiri">
          <h1>Coba Sendiri</h1>
          <div className="cilik-mission-card">
            <span className="cilik-mission-num" aria-hidden="true">
              1
            </span>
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
          <button type="button" className="cilik-big-btn" onClick={() => goStep(4)}>
            Sudah Coba, Lanjut Posttest
          </button>
          <button type="button" className="cilik-back-btn" onClick={() => setStep(2)}>
            ← Kembali
          </button>
        </section>
      )}

      {step === 4 && (
        <section aria-label="Posttest">
          <h1>Posttest ⭐</h1>
          <p className="cilik-core">Setelah belajar, cek pemahamanmu. Skor bintangmu masuk penilaian dan tercatat untuk mentor.</p>
          {renderQuiz('akhir', posttestQs)}
          {quizScores.awal && quizScores.akhir && (
            <p className="cilik-note">
              Pretest {quizScores.awal.best_score}⭐ → Posttest {quizScores.akhir.best_score}⭐.{' '}
              {quizScores.akhir.best_score > quizScores.awal.best_score
                ? 'Naik! Kamu makin paham. Hebat!'
                : quizScores.akhir.best_score === quizScores.awal.best_score
                  ? 'Tetap kuat. Terus berlatih ya!'
                  : 'Tidak apa-apa, baca lagi materinya lalu coba lagi.'}
            </p>
          )}
          <button type="button" className="cilik-big-btn" onClick={() => goStep(5)}>
            Lanjut Forum
          </button>
          <button type="button" className="cilik-back-btn" onClick={() => setStep(3)}>
            ← Kembali
          </button>
        </section>
      )}

      {step === 5 && (
        <section aria-label="Forum Diskusi">
          <h1>Forum Diskusi 💬</h1>
          <p className="cilik-core">Diskusi dengan teman-temanmu sesuai materi pertemuan ini. Tulis tanggapan dan balas tanggapan teman. Dua tanggapan = langkah ini selesai.</p>
          {detail && (
            <CilikForum
              lessonId={lesson.id}
              prompt={detail.forum}
              onMyCountChange={(count) => {
                setForumCount(count)
                if (count >= 2) markDone('forum')
              }}
            />
          )}
          <button type="button" className="cilik-big-btn" onClick={() => goStep(6)}>
            Lanjut Kumpulkan
          </button>
          <button type="button" className="cilik-back-btn" onClick={() => setStep(4)}>
            ← Kembali
          </button>
        </section>
      )}

      {step === 6 && (
        <section aria-label="Kumpulkan">
          <h1>Kumpulkan</h1>
          {assignments.length === 0 ? (
            <p>Selesai. Lanjut ke pertemuan berikut.</p>
          ) : submittedAssignment ? (
            <div className="cilik-done-card">
              <strong>Tugas sudah terkumpul. Hebat!</strong>
              <p>
                {next
                  ? 'Pertemuan berikut sudah terbuka.'
                  : 'Ini yang terakhir. Film solo pertamamu siap tampil di Etalase SMP.'}
              </p>
            </div>
          ) : (
            <>
              <ul className="cilik-submit-list">
                {assignments.map((a) => (
                  <li key={a.id}>
                    <strong>{a.title}</strong>
                    {a.due_date ? (
                      <span className="muted"> · Batas {fmtDateOnly(a.due_date)}</span>
                    ) : null}
                    {a.description?.trim() ? <p>{a.description.trim()}</p> : null}
                    <Link to={`/tugas/${a.id}`} className="cilik-big-btn">
                      Kumpulkan Tugas
                    </Link>
                  </li>
                ))}
              </ul>
              <div className="cilik-rubric" aria-label="Rubrik sederhana">
                <strong>Penilaian mentor:</strong>
                <span>🌱 Perlu Latihan Lagi</span><span>⭐ Sudah Bisa</span>
                <span>🌟 Bagus</span><span>🏆 Luar Biasa</span>
              </div>
              <p className="cilik-next-hint">Setelah terkumpul, pertemuan berikut terbuka.</p>
            </>
          )}
          <button type="button" className="cilik-back-btn" onClick={() => setStep(5)}>
            ← Kembali
          </button>
        </section>
      )}

      <nav className="smp-lesson-nav" aria-label="Pindah pertemuan">
        {prev ? (
          <Link to={`/lesson/${prev.id}`} className="btn btn-ghost">
            ← Sebelumnya
          </Link>
        ) : (
          <span />
        )}
        <Link to={`/course/${courseId}`} className="btn btn-ghost">
          Semua Pertemuan
        </Link>
        {next ? (
          <Link to={`/lesson/${next.id}`} className="btn btn-secondary">
            Berikutnya →
          </Link>
        ) : (
          <span />
        )}
      </nav>
    </div>
  )
}
