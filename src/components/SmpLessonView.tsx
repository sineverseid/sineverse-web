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
import { supabase } from '../lib/supabase'
import CilikTermVisual from './CilikTermVisual'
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

const STEP_LABELS = ['Kenali', 'Coba Sendiri', 'Kuis Seru', 'Kumpulkan']
const STEP_KEYS = ['kenali', 'coba', 'kuis', 'kumpulkan']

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
  const [step, setStep] = useState(submittedAssignment ? 4 : 1)
  const [doneSteps, setDoneSteps] = useState<Set<string>>(new Set())
  const [quizPick, setQuizPick] = useState<Record<number, number>>({})
  const detail = meetingNumber !== null ? CILIK_DETAIL[meetingNumber] : undefined
  useEffect(() => {
    let alive = true
    void supabase.from('lesson_step_progress').select('step_key').eq('lesson_id', lesson.id)
      .then(({ data }) => { if (alive && data) setDoneSteps(new Set(data.map((r: {step_key:string}) => r.step_key))) })
    return () => { alive = false }
  }, [lesson.id])
  const markDone = (key: string) => {
    setDoneSteps((prev) => new Set(prev).add(key))
    void supabase.rpc('mark_lesson_step_done', { p_lesson: lesson.id, p_step: key }).then(() => {})
  }
  const goStep = (n: number) => { if (n > step) markDone(STEP_KEYS[step - 1]); setStep(n) }
  const quizScore = detail ? detail.quiz.filter((qq, i) => quizPick[i] === qq.answer).length : 0
  const quizAllAnswered = detail ? detail.quiz.every((_, i) => quizPick[i] !== undefined) : false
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
          Langkah {step} dari 4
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
          const done = doneSteps.has(STEP_KEYS[i]) || (i === 3 && submittedAssignment)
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

          <button type="button" className="cilik-big-btn" onClick={() => goStep(2)}>
            Aku Paham, Lanjut
          </button>
          <p className="cilik-next-hint">Langkah berikutnya: coba sendiri di rumah.</p>
        </section>
      )}

      {step === 2 && (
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
          <button type="button" className="cilik-big-btn" onClick={() => goStep(3)}>
            Sudah Coba, Lanjut Kuis
          </button>
          <button type="button" className="cilik-back-btn" onClick={() => setStep(1)}>
            ← Kembali
          </button>
        </section>
      )}

      {step === 3 && (
        <section aria-label="Kuis Seru">
          <h1>Kuis Seru ⭐</h1>
          <p className="cilik-core">Jawab santai saja. Tidak ada nilai angka, yang penting kamu paham.</p>
          {detail?.quiz.map((qq, qi) => (
            <div key={qq.q} className="cilik-quiz-card">
              <strong>{qi + 1}. {qq.q}</strong>
              <div className="cilik-quiz-options">
                {qq.options.map((opt, oi) => {
                  const picked = quizPick[qi] === oi
                  const correct = oi === qq.answer
                  return (
                    <button key={opt} type="button"
                      className={picked ? (correct ? 'is-correct' : 'is-wrong') : ''}
                      onClick={() => setQuizPick((prev) => ({ ...prev, [qi]: oi }))}>
                      {opt}
                    </button>
                  )
                })}
              </div>
              {quizPick[qi] !== undefined && (
                <p className="cilik-quiz-why">{quizPick[qi] === qq.answer ? '⭐ Betul! ' : 'Belum tepat. '}{qq.why}</p>
              )}
            </div>
          ))}
          {quizAllAnswered && (
            <p className="cilik-note">Kamu dapat {'⭐'.repeat(Math.max(quizScore, 1))} dari {detail?.quiz.length} bintang. Hebat!</p>
          )}
          <button type="button" className="cilik-big-btn" onClick={() => goStep(4)}>
            Lanjut Kumpulkan
          </button>
          <button type="button" className="cilik-back-btn" onClick={() => setStep(2)}>
            ← Kembali
          </button>
        </section>
      )}

      {step === 4 && (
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
          {detail && (
            <div className="cilik-forum-card">
              <strong>💬 Forum Diskusi</strong>
              <p>{detail.forum}</p>
              <Link to="/komunitas" className="cilik-forum-link">Tulis di komunitas pelajar SMP →</Link>
              <span className="muted">Mentor membaca dulu sebelum tampil.</span>
            </div>
          )}
          <p className="muted">
            Mau bertanya? Tulis di <Link to="/komunitas">komunitas pelajar SMP Indonesia</Link>.
            Mentor membaca dulu sebelum tampil.
          </p>
          <button type="button" className="cilik-back-btn" onClick={() => goStep(2)}>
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
