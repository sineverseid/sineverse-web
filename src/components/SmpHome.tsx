// SINEVERSE — Beranda siswa SMP.
//
// Struktur/layout SAMA dengan SiswaHome SMA/SMK (keputusan Founder
// 13 Des 2026: "buat sama hanya style atau gambar nya yg sesuaikan"):
// hero foto sapaan, jalan pintas 8 ubin, kartu ring progres, Kursus
// Aktif, Komunitas, banner pengumuman, Rekomendasi Untukmu, Umpan
// balik Terbaru, Tugas & Tenggat, Proyekku & Rekrutmen Kru, Acara
// Mendatang. Yang disesuaikan hanya gambar (sampul kursus SMP),
// teks bahasa anak, dan aturan SMP: tanpa persentase, tanpa nilai,
// tanpa peringkat — kemajuan "x dari 12 pertemuan tuntas" + badge.
// Data dari lib/smpStudent (kunci berurutan Fase 3).
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Icon from './icons'
import type { IconName } from './icons'
import { fmtDate, fmtDateOnly } from '../lib/guarded'
import { fetchSmpAnnouncements, loadSmpHomeData } from '../lib/smpStudent'
import type { SmpCourseProgress, SmpHomeData } from '../lib/smpStudent'
import type { Announcement, Profile } from '../lib/types'
import type { SmpBadge } from '../lib/smpBadges'
import {
  badgeNoteAuthorLabel,
  fetchBadgeNoteAuthors,
  fetchMySmpBadgeMentorNotes,
  syncSmpBadgeAwards,
  type SmpBadgeAward,
  type SmpBadgeMentorNote,
} from '../lib/smpBadgeAwards'
import SmpBadgeDetail from './SmpBadgeDetail'
import { getDailyQuote } from '../lib/founder'

const QUICK_TILES: { to: string; label: string; icon: IconName }[] = [
  { to: '/akademi', label: 'Belajar', icon: 'academy' },
  { to: '/komunitas', label: 'Komunitas', icon: 'community' },
  { to: '/proyek-smp', label: 'Proyek', icon: 'project' },
  { to: '/karya-smp', label: 'Karya', icon: 'showcase' },
  { to: '/kru', label: 'Pencari Kru', icon: 'crew' },
  { to: '/pengumuman', label: 'Pengumuman', icon: 'announcement' },
  { to: '/profil', label: 'Badge', icon: 'chart' },
  { to: '/profil', label: 'Profil', icon: 'user' },
]

function firstName(name: string | null | undefined): string {
  const clean = (name ?? '').trim()
  return clean ? clean.split(/\s+/)[0] : 'Pembuat Film Muda'
}


/** Quote harian dari Founder (founder_content daily_quote).
    Sembunyi bila belum diisi Founder. */
function DailyQuoteCard() {
  const [quote, setQuote] = useState<{ text: string; author: string } | null>(null)
  useEffect(() => {
    let alive = true
    getDailyQuote()
      .then((v: unknown) => {
        if (!alive || !v || typeof v !== 'object') return
        const rec = v as Record<string, unknown>
        const text = typeof rec.text === 'string' ? rec.text.trim() : ''
        if (text) {
          setQuote({ text, author: typeof rec.author === 'string' ? rec.author.trim() : '' })
        }
      })
      .catch(() => undefined)
    return () => { alive = false }
  }, [])
  if (!quote) return null
  return (
    <figure
      style={{
        margin: '0 0 1rem', padding: '1rem 1.15rem', borderRadius: 16,
        background: 'linear-gradient(120deg, #172438 55%, #14532d 130%)', color: '#fff',
      }}
      aria-label="Quote harian dari Founder"
    >
      <figcaption style={{
        fontSize: '.68rem', fontWeight: 800, letterSpacing: '.16em',
        color: '#A3E6C4', marginBottom: '.4rem',
      }}>
        QUOTE HARIAN
      </figcaption>
      <blockquote style={{ margin: 0, fontSize: '1.05rem', lineHeight: 1.55, fontWeight: 700 }}>
        “{quote.text}”
      </blockquote>
      {quote.author ? (
        <p style={{ margin: '.45rem 0 0', color: '#c9d6e4', fontSize: '.88rem' }}>— {quote.author}</p>
      ) : null}
    </figure>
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
  const [selectedBadge, setSelectedBadge] = useState<SmpBadge | null>(null)
  const [badgeAwards, setBadgeAwards] = useState<SmpBadgeAward[]>([])
  const [badgeNotes, setBadgeNotes] = useState<SmpBadgeMentorNote[]>([])
  const [noteAuthors, setNoteAuthors] = useState<Map<string, { name: string; role: string }>>(new Map())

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

  const primaryCourseId = data?.progress[0]?.course.id ?? null
  useEffect(() => {
    if (!primaryCourseId) return
    let cancelled = false
    Promise.all([
      syncSmpBadgeAwards(primaryCourseId),
      fetchMySmpBadgeMentorNotes(primaryCourseId).catch(
        () => [] as SmpBadgeMentorNote[],
      ),
    ])
      .then(([awardRows, noteRows]) => {
        if (cancelled) return
        setBadgeAwards(awardRows)
        setBadgeNotes(noteRows)
        fetchBadgeNoteAuthors(noteRows.map((n) => n.mentor_id))
          .then((authors) => { if (!cancelled) setNoteAuthors(authors) })
          .catch(() => undefined)
      })
      .catch(() => {
        // Detail badge tetap tampil tanpa tanggal/catatan mentor.
      })
    return () => {
      cancelled = true
    }
  }, [primaryCourseId])

  const primary: SmpCourseProgress | null = data?.progress[0] ?? null
  const available = data?.availableCourses[0] ?? null
  const heroCourse = primary?.course ?? available
  const total = primary?.lessonStates.length ?? 0
  const done = primary?.submittedLessonCount ?? 0
  const nextLesson = primary?.nextLesson ?? null
  const earnedBadges = primary?.badges.filter((b) => b.earned) ?? []
  const nextBadge = primary?.badges.find((b) => !b.earned) ?? null

  const schoolParts: string[] = []
  if (profile?.school) schoolParts.push(profile.school)
  if (profile?.kelas) schoolParts.push(`Kelas ${profile.kelas}`)
  const heroSub =
    schoolParts.length > 0
      ? `${schoolParts.join(' • ')}. Siap membuat film pertamamu hari ini?`
      : 'Siap membuat film pertamamu? Belajar bercerita dengan gambar, hanya dengan HP, bersama teman dari seluruh Indonesia.'

  const latestAnnouncement = announcements[0] ?? null
  const latestExcerpt =
    latestAnnouncement?.body && latestAnnouncement.body.length > 120
      ? `${latestAnnouncement.body.slice(0, 120).trimEnd()}…`
      : (latestAnnouncement?.body ?? '')

  // Umpan balik mentor (kualitatif, tanpa nilai) dari pengumpulan tugas.
  const assignmentTitle = new Map(
    (primary?.assignments ?? []).map((a) => [a.id, a.title]),
  )
  const feedback = (primary?.submissions ?? [])
    .filter((s) => s.feedback)
    .sort((a, b) =>
      (b.graded_at ?? b.submitted_at).localeCompare(a.graded_at ?? a.submitted_at),
    )
    .slice(0, 3)

  // Tugas yang belum dikumpulkan, tenggat terdekat dulu.
  const submittedIds = primary?.submittedIds ?? new Set<string>()
  const tasks = (primary?.assignments ?? [])
    .filter((a) => !submittedIds.has(a.id))
    .sort((a, b) => (a.due_date ?? '9999').localeCompare(b.due_date ?? '9999'))
    .slice(0, 5)
  const lessonOfAssignment = new Map<string, number>()
  for (const s of primary?.lessonStates ?? []) {
    for (const a of s.assignments) lessonOfAssignment.set(a.id, s.meetingNumber)
  }

  const module5 = primary?.lessonStates.filter((s) => s.module.order_index === 5) ?? []
  const module5Done = module5.filter((s) => s.submitted).length
  const module5Started = module5.some((s) => !s.locked)

  const RING_CIRC = 2 * Math.PI * 42
  const ringFraction = total > 0 ? done / total : 0
  const barWidth = total > 0 ? Math.round((done / total) * 100) : 0

  return (
    <>
      <section className="dash-hero">
        <img
          src={heroCourse?.cover_url ?? './home-hero-cinematic.webp'}
          alt="Sineas Cilik membuat film dengan HP"
          className="dash-hero-photo"
        />
        <div className="dash-hero-shade" aria-hidden="true" />
        <div className="dash-hero-accent" aria-hidden="true" />
        <div className="dash-hero-content">
          <h1>Halo, Sineas Cilik {firstName(profile?.name)}!</h1>
          <p>{heroSub}</p>
          <div className="dash-hero-actions">
            <Link
              to={nextLesson ? `/lesson/${nextLesson.lesson.id}` : '/akademi'}
              className="btn-mint"
            >
              Lanjut Belajar →
            </Link>
            <Link to="/kru" className="btn btn-outline-light">
              Cari Proyek &amp; Kru
            </Link>
          </div>
          {!primary && available && (
            <p className="hero-note">
              Kursus pertamamu sudah siap dan gratis.{' '}
              <Link to={`/course/${available.id}`}>Mulai {available.title}</Link>
            </p>
          )}
        </div>
      </section>

      <DailyQuoteCard />

      <nav className="quick-grid" aria-label="Jalan pintas">
        {QUICK_TILES.map((t) => (
          <Link key={t.label} to={t.to} className="quick-tile">
            <Icon name={t.icon} size={24} />
            {t.label}
          </Link>
        ))}
      </nav>

      {error && <p className="error-box">{error}</p>}

      {data === null && !error ? (
        <p className="muted">Memuat berandamu…</p>
      ) : (
        <>
          {primary && (
            <section className="ring-card" aria-label="Progres belajar">
              <div className="ring-wrap">
                <svg className="ring-svg" viewBox="0 0 96 96" aria-hidden="true">
                  <circle className="ring-bg" cx="48" cy="48" r="42" />
                  <circle
                    className="ring-fg"
                    cx="48"
                    cy="48"
                    r="42"
                    strokeDasharray={RING_CIRC}
                    strokeDashoffset={RING_CIRC * (1 - ringFraction)}
                  />
                </svg>
                <span className="ring-num">
                  {done}/{total}
                </span>
              </div>
              <div className="ring-body">
                <h3>Progres Belajar</h3>
                <p>
                  {done} dari {total} pertemuan tuntas. Satu pertemuan setiap minggu,
                  tidak perlu terburu-buru.
                </p>
                <div
                  className="progress-track"
                  role="img"
                  aria-label={`${done} dari ${total} pertemuan tuntas`}
                >
                  <div className="progress-fill" style={{ width: `${barWidth}%` }} />
                </div>
              </div>
              <span className="ring-action">
                <Link to="/akademi" className="btn btn-ghost btn-small">
                  Lihat Belajar →
                </Link>
              </span>
            </section>
          )}

          <section className="section">
            <div className="dash-section-head">
              <h2>Kursus Aktif</h2>
              <Link to="/akademi" className="dash-more">
                Lihat Semua →
              </Link>
            </div>
            {primary ? (
              <div style={{ display: 'grid', gap: '0.75rem' }}>
                <Link to={`/course/${primary.course.id}`} className="dash-course">
                  <div className="dash-course-cover">
                    {primary.course.cover_url ? (
                      <img src={primary.course.cover_url} alt="" />
                    ) : (
                      <Icon name="film" size={32} />
                    )}
                    <span className="dash-course-status">
                      {done >= total && total > 0 ? 'Selesai' : 'Aktif'}
                    </span>
                  </div>
                  <div className="dash-course-body">
                    <h3>{primary.course.title}</h3>
                    <p className="dash-course-meta">
                      {done} dari {total} pertemuan tuntas
                      {nextLesson
                        ? ` · Berikutnya Pertemuan ${nextLesson.meetingNumber}: ${nextLesson.lesson.title}`
                        : ''}
                    </p>
                    <div
                      className="progress-track"
                      role="img"
                      aria-label={`${done} dari ${total} pertemuan tuntas`}
                    >
                      <div className="progress-fill" style={{ width: `${barWidth}%` }} />
                    </div>
                  </div>
                  <span className="dash-course-play">
                    <Icon name="play" size={20} />
                  </span>
                </Link>
              </div>
            ) : available ? (
              <div className="empty-card">
                <h3>{available.title}</h3>
                <p>
                  Kursus pertamamu sudah siap: 12 pertemuan, dari mengenal film sampai
                  berbagi karya di Etalase SMP bersama kelompokmu.
                </p>
                <p>
                  <Link to={`/course/${available.id}`} className="btn btn-primary">
                    Lihat Kursus dan Mulai
                  </Link>
                </p>
              </div>
            ) : (
              <div className="empty-card">
                <h3>Kursus SMP belum tampil di sini</h3>
                <p>
                  Buka menu Belajar untuk melihat kursus SMP yang tersedia. Bila kursus
                  tetap tidak tampil, pastikan persetujuan orang tua/wali sudah selesai.
                </p>
                <p>
                  <Link to="/akademi" className="btn btn-primary">
                    Buka Menu Belajar
                  </Link>
                </p>
              </div>
            )}
          </section>

          <section className="section">
            <div className="dash-section-head">
              <h2>Komunitas Siswa</h2>
            </div>
            <p>
              Ruang Sineas Cilik Indonesia: berkenalan dan belajar bersama Sineas Cilik dari SMP
              dari seluruh Indonesia. Semua postingan diperiksa moderator dulu, dan
              tidak ada pesan pribadi — aman untuk semua.
            </p>
            <p>
              <Link to="/komunitas" className="btn btn-primary">
                Buka Komunitas Siswa
              </Link>
            </p>
          </section>

          {latestAnnouncement && (
            <Link to="/pengumuman" className="announce-banner">
              <span className="announce-icon">
                <Icon name="announcement" size={24} />
              </span>
              <span className="announce-body">
                <strong>{latestAnnouncement.title}</strong>
                {latestExcerpt && <span>{latestExcerpt}</span>}
              </span>
              <span className="announce-chevron">
                <Icon name="chevronRight" size={20} />
              </span>
            </Link>
          )}

          <section className="section">
            <div className="dash-section-head">
              <h2>Rekomendasi Untukmu</h2>
              <Link to="/akademi" className="dash-more">
                Lihat Semua →
              </Link>
            </div>
            <div style={{ display: 'grid', gap: '0.75rem' }}>
              {nextLesson && primary && (
                <Link to={`/lesson/${nextLesson.lesson.id}`} className="dash-course">
                  <div className="dash-course-cover">
                    {primary.course.cover_url ? (
                      <img src={primary.course.cover_url} alt="" loading="lazy" />
                    ) : (
                      <Icon name="film" size={32} />
                    )}
                  </div>
                  <div className="dash-course-body">
                    <h3>{nextLesson.lesson.title}</h3>
                    <p className="dash-course-meta">
                      Pertemuan {nextLesson.meetingNumber} dari {total} ·{' '}
                      {nextLesson.module.title}
                    </p>
                    <p className="dash-course-meta">
                      Pertemuan berikutnya untukmu — lanjutkan selangkah lagi.
                    </p>
                  </div>
                  <span className="dash-course-play">
                    <Icon name="play" size={20} />
                  </span>
                </Link>
              )}
              {nextBadge && (
                <button
                  type="button"
                  className="dash-course smp-next-badge-btn"
                  onClick={() => setSelectedBadge(nextBadge)}
                  aria-label={`Lihat detail badge ${nextBadge.label}`}
                >
                  <div className="dash-course-cover">
                    <Icon name="chart" size={32} />
                  </div>
                  <div className="dash-course-body">
                    <h3>Badge {nextBadge.label}</h3>
                    <p className="dash-course-meta">Badge berikutnya</p>
                    <p className="dash-course-meta">{nextBadge.progressText}</p>
                  </div>
                  <span className="dash-course-play">
                    <Icon name="chevronRight" size={20} />
                  </span>
                </button>
              )}
              {earnedBadges.length > 0 && (
                <div className="smp-earned-badges">
                  <p className="muted">Badge yang sudah kamu dapat. Hebat!</p>
                  <ul className="smp-badge-chips">
                    {earnedBadges.map((b) => (
                      <li key={b.id}>
                        <button
                          type="button"
                          className="smp-badge-chip-btn"
                          onClick={() => setSelectedBadge(b)}
                          aria-label={`Lihat detail badge ${b.label}`}
                        >
                          {b.image && (
                            <img className="smp-badge-chip-img" src={b.image} alt="" aria-hidden="true" />
                          )}
                          {b.label}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {!nextLesson && !nextBadge && (
                <p className="empty">
                  Semua pertemuan dan badge sudah tuntas. Rayakan karyamu di{' '}
                  <Link to="/karya-smp">Etalase SMP</Link>!
                </p>
              )}
            </div>
          </section>

          <section className="section">
            <h2>Umpan balik Terbaru</h2>
            {feedback.length === 0 ? (
              <div className="empty-card">
                <h3>Belum ada umpan balik</h3>
                <p>
                  Kata penyemangat dan masukan dari mentor akan muncul di sini setelah
                  tugasmu dibaca mentor.
                </p>
              </div>
            ) : (
              <ul className="discussion-list">
                {feedback.map((s) => (
                  <li key={s.id} className="discussion-item">
                    <p className="discussion-meta">
                      {assignmentTitle.get(s.assignment_id) ?? 'Tugas'} ·{' '}
                      {fmtDate(s.graded_at ?? s.submitted_at)}
                    </p>
                    <p>{s.feedback}</p>
                    <p>
                      <Link to={`/tugas/${s.assignment_id}`}>Lihat tugas →</Link>
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="section">
            <h2>Tugas &amp; Tenggat</h2>
            {tasks.length === 0 ? (
              <div className="empty-card">
                <h3>Tidak ada tugas menunggu</h3>
                <p>Tugas pertemuan berikutnya akan tampil di sini.</p>
              </div>
            ) : (
              <ul className="discussion-list">
                {tasks.map((a) => (
                  <li key={a.id} className="discussion-item">
                    <p className="discussion-meta">
                      {lessonOfAssignment.get(a.id)
                        ? `Pertemuan ${lessonOfAssignment.get(a.id)} · `
                        : ''}
                      {a.due_date
                        ? `Tenggat ${fmtDateOnly(a.due_date)}`
                        : 'Tanpa tenggat, kerjakan pelan-pelan'}
                    </p>
                    <h3>{a.title}</h3>
                    {a.description && <p>{a.description}</p>}
                    <p>
                      <Link to={`/tugas/${a.id}`}>Kerjakan tugas →</Link>
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="section">
            <h2>Proyekku &amp; Rekrutmen Kru</h2>
            <ul className="discussion-list">
              <li className="discussion-item">
                <p className="discussion-meta">Proyek kelompok</p>
                <h3>Film Pendek Kelompokmu</h3>
                <p>
                  {module5.length === 0
                    ? 'Di akhir kursus, kamu dan kelompokmu (4–6 pelajar) membuat film pendek 1–3 menit hanya dengan HP, lalu membagikannya di Etalase SMP dengan izin orang tua/wali.'
                    : module5Done >= module5.length
                      ? 'Film kelompok dan jurnal proses sudah terkumpul. Rayakan karyamu di Etalase SMP!'
                      : module5Started
                        ? `Tahapan produksi sedang berjalan: ${module5Done} dari ${module5.length} tahap Modul 5 terkumpul. Cek anggota kelompok, jurnal proses, dan tenggatnya di halaman Proyek.`
                        : 'Proyek film kelompok dimulai di Modul 5 (Pertemuan 10–12): merencanakan, syuting, lalu berbagi karya di Etalase SMP. Selesaikan modul sebelumnya dulu, ya.'}
                </p>
                <p>
                  <Link to="/proyek-smp">Lihat Proyek →</Link>
                </p>
              </li>
              <li className="discussion-item">
                <p className="discussion-meta">Sedang mencari kru</p>
                <h3>Cari teman kelompokmu</h3>
                <p>
                  Kenalan dengan pelajar SMP lain yang juga sedang menyiapkan film
                  kelompoknya.
                </p>
                <p>
                  <Link to="/kru">Lihat Pencari Kru →</Link>
                </p>
              </li>
            </ul>
          </section>

          <section className="section">
            <div className="dash-section-head">
              <h2>Acara Mendatang</h2>
            </div>
            <p className="empty">
              Belum ada acara khusus SMP. Festival dan acara SMP akan tampil di sini
              begitu dibuka.
            </p>
          </section>

          <p className="muted smp-home-safety">
            Ingat selalu: minta izin sebelum memfilmkan orang lain, dan jangan
            membagikan data pribadi di komentar. Baca{' '}
            <Link to="/aturan-komunitas-smp">Aturan Komunitas Sineas Cilik</Link>.
          </p>
        </>
      )}
      {selectedBadge && (
        <SmpBadgeDetail
          data={{
            badge: selectedBadge,
            earnedAt: selectedBadge.key
              ? (badgeAwards.find((a) => a.badge_key === selectedBadge.key)
                  ?.earned_at ?? null)
              : null,
            mentorNote: selectedBadge.key
              ? (badgeNotes.find((n) => n.badge_key === selectedBadge.key)
                  ?.note ?? null)
              : null,
            mentorNoteAuthor: selectedBadge.key
              ? badgeNoteAuthorLabel(
                  noteAuthors.get(
                    badgeNotes.find((n) => n.badge_key === selectedBadge.key)?.mentor_id ?? '',
                  ),
                )
              : null,
          }}
          onClose={() => setSelectedBadge(null)}
        />
      )}
    </>
  )
}
