// SINEVERSE — halaman pelajaran siswa SMP (Fase 4 tampilan siswa SMP).
//
// Mengganti alur 11 langkah lama (pretest/posttest/kuesioner) khusus
// untuk siswa SMP di kursus SMP menjadi alur ringkas:
// Tujuan → Materi → Aktivitas → Tugas → Kumpulkan. Teks besar dan
// terbaca di HP. Kunci berurutan per pertemuan Fase 3 tetap
// ditegakkan di LessonDetailPage sebelum tampilan ini dirender;
// mentor/admin tetap memakai alur lama (alat kerja mereka).
// Slot video yang belum ada tampil rapi sebagai "video pendamping
// menyusul" — tanpa tautan karangan.
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { fmtDateOnly } from '../lib/guarded'
import { parseSmpLessonContent } from '../lib/smpStudent'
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

function StepSection({
  step,
  title,
  children,
}: {
  step: number
  title: string
  children: ReactNode
}) {
  return (
    <section className="smp-card smp-lesson-step" aria-label={title}>
      <h2>
        <span className="smp-step-number" aria-hidden="true">
          {step}
        </span>
        {title}
      </h2>
      {children}
    </section>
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
  const sections = parseSmpLessonContent(lesson.content)
  const videoResource = resources.find((r) => r.kind === 'video' && r.url)
  const videoUrl = lesson.video_url || videoResource?.url || null
  const embed = videoUrl ? videoEmbed(videoUrl) : null
  const otherResources = resources.filter(
    (r) => r !== videoResource && r.title !== 'Topik diskusi' && (r.url || r.body),
  )

  let step = 0
  const nextStep = () => {
    step += 1
    return step
  }

  return (
    <div className="page smp-lesson">
      <p className="smp-eyebrow">
        <Link to={`/course/${courseId}`}>{courseTitle}</Link>
        {meetingNumber !== null && totalMeetings > 0
          ? ` · Pertemuan ${meetingNumber} dari ${totalMeetings}`
          : ''}
      </p>
      <h1>{lesson.title}</h1>
      <ol className="smp-lesson-flow" aria-label="Alur pertemuan ini">
        <li>Tujuan</li>
        <li>Materi</li>
        <li>Aktivitas</li>
        <li>Tugas</li>
        <li>Kumpulkan</li>
      </ol>

      {sections.tujuan && (
        <StepSection step={nextStep()} title="Tujuan">
          <Paragraphs text={sections.tujuan} />
        </StepSection>
      )}

      <StepSection step={nextStep()} title="Materi">
        {embed?.embedUrl ? (
          <div className="smp-video-frame">
            <iframe
              src={embed.embedUrl}
              title={`Video pendamping: ${lesson.title}`}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
        ) : videoUrl ? (
          <p className="notice-box">
            <a href={videoUrl} target="_blank" rel="noreferrer">
              Tonton video pendamping pertemuan ini
            </a>
          </p>
        ) : (
          <div className="smp-video-slot" role="note">
            <strong>Video pendamping menyusul</strong>
            <p>
              Video untuk pertemuan ini sedang disiapkan. Kamu tetap bisa belajar dari materi
              di bawah ini — isinya sama pentingnya.
            </p>
          </div>
        )}
        {sections.materi ? (
          <Paragraphs text={sections.materi} />
        ) : (
          <p>Materi pertemuan ini sedang disiapkan mentor moderatormu.</p>
        )}
        {otherResources.length > 0 && (
          <>
            <h3>Materi Tambahan</h3>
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
          </>
        )}
      </StepSection>

      {sections.aktivitas && (
        <StepSection step={nextStep()} title="Aktivitas">
          <Paragraphs text={sections.aktivitas} />
          <p className="muted">
            Kerjakan dengan HP-mu. Minta izin dulu sebelum memfilmkan atau memotret orang
            lain, ya.
          </p>
        </StepSection>
      )}

      <StepSection step={nextStep()} title="Tugas">
        {sections.tugas ? <Paragraphs text={sections.tugas} /> : null}
        {assignments.length === 0 ? (
          <p>Tidak ada tugas yang dikumpulkan pada pertemuan ini.</p>
        ) : (
          <ul className="smp-assignment-list">
            {assignments.map((a) => (
              <li key={a.id}>
                <strong>{a.title}</strong>
                {a.due_date ? (
                  <span className="muted"> · Tenggat {fmtDateOnly(a.due_date)}</span>
                ) : null}
                {a.description?.trim() ? <p>{a.description.trim()}</p> : null}
              </li>
            ))}
          </ul>
        )}
        <p className="muted">
          Tugasmu dibaca dengan rubrik empat tingkat (Perlu Latihan Lagi, Sudah Bisa, Bagus,
          Luar Biasa) — bukan angka yang menekan. Yang penting berani mencoba dan jujur
          menulis prosesmu.
        </p>
      </StepSection>

      <StepSection step={nextStep()} title="Kumpulkan">
        {assignments.length === 0 ? (
          <p>Pertemuan ini selesai dibaca. Lanjut ke pertemuan berikutnya bila sudah terbuka.</p>
        ) : submittedAssignment ? (
          <>
            <p>
              <strong>Tugas pertemuan ini sudah terkumpul. Kerja bagus!</strong>
            </p>
            <p>
              {next
                ? 'Pertemuan berikutnya sudah terbuka untukmu.'
                : 'Ini pertemuan terakhir — film kelompokmu siap dibagikan dan dirayakan di Etalase SMP.'}
            </p>
          </>
        ) : (
          <>
            <p>
              Kumpulkan hasil aktivitas dan tugasmu di halaman tugas. Pertemuan berikutnya
              terbuka setelah tugas ini terkumpul.
            </p>
            <p>
              {assignments.map((a) => (
                <Link key={a.id} to={`/tugas/${a.id}`} className="btn btn-primary">
                  Kumpulkan: {a.title}
                </Link>
              ))}
            </p>
          </>
        )}
        <p className="muted">
          Ada yang ingin ditanyakan? Bertanya dan berdiskusi di{' '}
          <Link to="/komunitas">komunitas pelajar SMP Indonesia</Link> bersama mentor moderator. Komentar
          siswa SMP dibaca mentor moderator dulu sebelum tampil, jadi tunggu sebentar ya.
        </p>
      </StepSection>

      <nav className="smp-lesson-nav" aria-label="Navigasi pertemuan">
        {prev ? (
          <Link to={`/lesson/${prev.id}`} className="btn btn-ghost">
            ← Pertemuan Sebelumnya
          </Link>
        ) : (
          <span />
        )}
        <Link to={`/course/${courseId}`} className="btn btn-ghost">
          Semua Pertemuan
        </Link>
        {next ? (
          <Link to={`/lesson/${next.id}`} className="btn btn-secondary">
            Pertemuan Berikutnya →
          </Link>
        ) : (
          <span />
        )}
      </nav>
    </div>
  )
}
