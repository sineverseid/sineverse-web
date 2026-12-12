// SINEVERSE — Beranda siswa SMP (Fase 4 tampilan siswa SMP).
//
// Sapaan menyemangati bahasa sederhana, kartu lanjutkan pertemuan
// berikutnya, progres modul/badge ringkas, kartu proyek kelompok,
// dan pengumuman (platform + kursus SMP yang diambil). Tanpa
// statistik menekan, tanpa persentase, tanpa peringkat/perbandingan
// antar siswa. Data dari lib/smpStudent (kunci berurutan Fase 3).
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Icon from './icons'
import type { IconName } from './icons'
import { fmtDateOnly } from '../lib/guarded'
import { fetchSmpAnnouncements, loadSmpHomeData } from '../lib/smpStudent'
import type { SmpCourseProgress, SmpHomeData } from '../lib/smpStudent'
import type { Announcement, Profile } from '../lib/types'

const QUICK_MENU: { to: string; label: string; hint: string; icon: IconName }[] = [
  { to: '/akademi', label: 'Belajar', hint: 'Pertemuan dan materi kursusmu', icon: 'academy' },
  { to: '/proyek-smp', label: 'Proyek', hint: 'Film kelompok dan jurnal proses', icon: 'project' },
  { to: '/karya-smp', label: 'Karya', hint: 'Karyamu dan Etalase SMP', icon: 'showcase' },
  { to: '/komunitas', label: 'Komunitas', hint: 'Berkenalan dengan pelajar SMP seluruh Indonesia', icon: 'community' },
]

function firstName(name: string | null | undefined): string {
  const clean = (name ?? '').trim()
  return clean ? clean.split(/\s+/)[0] : 'Pembuat Film Muda'
}

function ContinueCard({ progress }: { progress: SmpCourseProgress }) {
  const { course, nextLesson, lessonStates, submittedLessonCount } = progress
  const total = lessonStates.length
  const barWidth = total > 0 ? Math.round((submittedLessonCount / total) * 100) : 0
  return (
    <section className="smp-card smp-continue" aria-label={`Lanjutkan belajar ${course.title}`}>
      <p className="smp-eyebrow">Lanjutkan Belajar</p>
      <h2>{course.title}</h2>
      {nextLesson ? (
        <>
          <p className="smp-continue-next">
            Pertemuan {nextLesson.meetingNumber} dari {total} · {nextLesson.module.title}
          </p>
          <p className="smp-continue-title">{nextLesson.lesson.title}</p>
          <p>
            <Link to={`/lesson/${nextLesson.lesson.id}`} className="btn btn-primary">
              Lanjut ke Pertemuan {nextLesson.meetingNumber}
            </Link>{' '}
            <Link to={`/course/${course.id}`} className="btn btn-ghost">
              Lihat Semua Pertemuan
            </Link>
          </p>
        </>
      ) : (
        <>
          <p className="smp-continue-title">Semua tugas pertemuan sudah terkumpul. Hebat!</p>
          <p>
            <Link to="/karya-smp" className="btn btn-primary">
              Lihat Karyaku
            </Link>{' '}
            <Link to={`/course/${course.id}`} className="btn btn-ghost">
              Buka Kursus
            </Link>
          </p>
        </>
      )}
      <div
        className="smp-progress-bar"
        role="img"
        aria-label={`${submittedLessonCount} dari ${total} pertemuan tuntas`}
      >
        <span style={{ width: `${barWidth}%` }} />
      </div>
      <p className="muted">
        {submittedLessonCount} dari {total} pertemuan tuntas. Satu pertemuan setiap minggu,
        tidak perlu terburu-buru.
      </p>
    </section>
  )
}

function ProjectCard({ progress }: { progress: SmpCourseProgress }) {
  const module5 = progress.lessonStates.filter((s) => s.module.order_index === 5)
  const done = module5.filter((s) => s.submitted).length
  const started = module5.some((s) => !s.locked)
  return (
    <section className="smp-card" aria-label="Proyek film kelompok">
      <p className="smp-eyebrow">Proyek Kelompok</p>
      <h2>Film Pendek Kelompokmu</h2>
      {module5.length === 0 ? (
        <p>
          Di akhir kursus, kamu dan kelompokmu (4–6 pelajar) membuat film pendek 1–3 menit
          hanya dengan HP, lalu membagikannya di Etalase SMP dengan izin orang tua/wali.
        </p>
      ) : done >= module5.length ? (
        <p>Film kelompok dan jurnal proses sudah terkumpul. Rayakan karyamu di Etalase SMP!</p>
      ) : started ? (
        <p>
          Tahapan produksi sedang berjalan: {done} dari {module5.length} tahap Modul 5
          terkumpul. Cek anggota kelompok, jurnal proses, dan tenggatnya di halaman Proyek.
        </p>
      ) : (
        <p>
          Proyek film kelompok dimulai di Modul 5 (Pertemuan 10–12): merencanakan, syuting,
          lalu berbagi karya di Etalase SMP. Selesaikan modul sebelumnya dulu, ya.
        </p>
      )}
      <p>
        <Link to="/proyek-smp" className="btn btn-secondary">
          Buka Halaman Proyek
        </Link>
      </p>
    </section>
  )
}

export default function SmpHome({
  userId,
  profile,
}: {
  userId: string
  profile: Profile | null
}) {
  const [data, setData] = useState<SmpHomeData | null>(null)
  const [announcements, setAnnouncements] = useState<Announcement[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const home = await loadSmpHomeData(userId)
        if (cancelled) return
        setData(home)
        const courseIds = home.progress.map((p) => p.course.id)
        const ann = await fetchSmpAnnouncements(courseIds).catch(
          () => [] as Announcement[],
        )
        if (!cancelled) setAnnouncements(ann)
      } catch {
        if (!cancelled) {
          setError('Data beranda belum bisa dimuat. Coba muat ulang halaman ini.')
        }
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [userId])

  const primary = data?.progress[0] ?? null
  const earnedBadges = primary?.badges.filter((b) => b.earned) ?? []
  const nextBadge = primary?.badges.find((b) => !b.earned) ?? null

  return (
    <div className="smp-home">
      <section className="smp-hero" aria-label="Sapaan">
        <p className="smp-eyebrow">Jalur SMP · SINEVERSE</p>
        <h1>Halo, {firstName(profile?.name)}!</h1>
        <p className="smp-hero-text">
          Siap membuat film pertamamu? Di sini kamu belajar bercerita dengan gambar, hanya
          dengan HP, bersama teman dari seluruh Indonesia. Pelan-pelan saja — setiap
          pertemuan membawamu selangkah lebih dekat ke film pertamamu.
        </p>
        {(profile?.school || profile?.kelas) && (
          <p className="smp-hero-meta">
            {[profile?.school, profile?.kelas ? `Kelas ${profile.kelas}` : null]
              .filter(Boolean)
              .join(' · ')}
          </p>
        )}
      </section>

      {error && <p className="error-box">{error}</p>}

      {announcements.length > 0 && (
        <section className="smp-card" aria-label="Pengumuman">
          <p className="smp-eyebrow">Pengumuman</p>
          <ul className="smp-announcement-list">
            {announcements.map((a) => (
              <li key={a.id}>
                <strong>{a.title}</strong>
                <span className="muted"> · {fmtDateOnly(a.created_at)}</span>
                {a.body?.trim() ? <p>{a.body.trim()}</p> : null}
              </li>
            ))}
          </ul>
        </section>
      )}

      {data === null && !error ? (
        <p className="muted">Memuat berandamu…</p>
      ) : primary ? (
        <>
          <ContinueCard progress={primary} />
          <div className="smp-home-grid">
            <section className="smp-card" aria-label="Badge kamu">
              <p className="smp-eyebrow">Badge Kamu</p>
              {earnedBadges.length > 0 ? (
                <ul className="smp-badge-chips">
                  {earnedBadges.map((b) => (
                    <li key={b.id}>
                      <span aria-hidden="true">✓</span> {b.label}
                    </li>
                  ))}
                </ul>
              ) : (
                <p>Badge pertamamu menunggu di akhir Modul 1. Kamu pasti bisa!</p>
              )}
              {nextBadge && (
                <p className="muted">
                  Berikutnya: <strong>{nextBadge.label}</strong> — {nextBadge.progressText}.
                </p>
              )}
              <p>
                <Link to="/profil">Lihat semua badge di Profil</Link>
              </p>
            </section>
            <ProjectCard progress={primary} />
          </div>
          {data && data.progress.length > 1
            ? data.progress.slice(1).map((p) => (
                <ContinueCard key={p.course.id} progress={p} />
              ))
            : null}
        </>
      ) : data && data.availableCourses.length > 0 ? (
        <section className="smp-card smp-continue" aria-label="Mulai kursus SMP">
          <p className="smp-eyebrow">Mulai Belajar</p>
          <h2>{data.availableCourses[0].title}</h2>
          <p>
            Kursus pertamamu sudah siap: 12 pertemuan, dari mengenal film sampai berbagi karya
            di Etalase SMP bersama kelompokmu.
          </p>
          <p>
            <Link to={`/course/${data.availableCourses[0].id}`} className="btn btn-primary">
              Lihat Kursus dan Mulai
            </Link>
          </p>
        </section>
      ) : (
        <section className="smp-card" aria-label="Kursus SMP disiapkan">
          <p className="smp-eyebrow">Mulai Belajar</p>
          <h2>Kursus SMP sedang disiapkan</h2>
          <p>
            Kursus untuk jenjang SMP belum dibuka. Kamu akan diberi tahu begitu kursusnya siap
            — sambil menunggu, kenalan dulu dengan komunitas pelajar SMP Indonesia.
          </p>
          <p>
            <Link to="/komunitas" className="btn btn-secondary">
              Ke Komunitas Pelajar SMP
            </Link>
          </p>
        </section>
      )}

      <nav className="smp-quick-menu" aria-label="Menu cepat siswa SMP">
        {QUICK_MENU.map((item) => (
          <Link key={item.to} to={item.to} className="smp-quick-item">
            <span className="smp-quick-icon" aria-hidden="true">
              <Icon name={item.icon} size={24} />
            </span>
            <strong>{item.label}</strong>
            <span>{item.hint}</span>
          </Link>
        ))}
      </nav>

      <p className="muted smp-home-safety">
        Ingat selalu: minta izin sebelum memfilmkan orang lain, dan jangan membagikan data
        pribadi di komentar. Baca{' '}
        <Link to="/aturan-komunitas-smp">Aturan Komunitas Siswa SMP</Link>.
      </p>
    </div>
  )
}
