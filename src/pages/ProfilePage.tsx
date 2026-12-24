// SINEVERSE, Profil: foto (bila ada), data diri, ganti kata sandi.
// Siswa SMP juga melihat badge modul + proyek akhir (Fase 3 kurikulum
// SMP — penilaian kualitatif, bukan nilai persentase).
// Upload foto profil: bucket profile-photos, replace-only (tidak bisa hapus).
import { useEffect, useState } from 'react'
import SignedImg from '../components/SignedImg'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import Icon from '../components/icons'
import type { IconName } from '../components/icons'
import ProfilePhotoUpload from '../components/ProfilePhotoUpload'
import SmpBadgeGrid from '../components/SmpBadgeGrid'
import PortfolioPublicToggle from '../components/PortfolioPublicToggle'
import { useAuth } from '../context/AuthContext'
import PageHeader from '../components/PageHeader'
import { isSmpCourse } from '../lib/jenjang'
import { computeSmpBadges } from '../lib/smpBadges'
import type { SmpBadge } from '../lib/smpBadges'
import {
  fetchAssignmentsForLessons,
  fetchCourseLessons,
  fetchCourses,
  fetchEnrollments,
  fetchLessonProgress,
  fetchModules,
  fetchMyCertificates,
  fetchSubmissions,
} from '../lib/supabase'
import { consentStatusLabel, fetchMyAccountConsent } from '../lib/childSafety'
import { fetchCilikQuizScores } from '../lib/cilikQuiz'
import type { AccountConsentState } from '../lib/childSafety'
import type { Certificate } from '../lib/types'
import { fmtDateOnly } from '../lib/guarded'

export default function ProfilePage() {
  const { user, profile, changePassword, signOut } = useAuth()
  const [photoBroken, setPhotoBroken] = useState(false)
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [pwMessage, setPwMessage] = useState<string | null>(null)
  const [pwError, setPwError] = useState<string | null>(null)
  const [pwBusy, setPwBusy] = useState(false)
  // Badge SMP (Fase 3): null = belum dimuat / bukan siswa SMP.
  const [smpBadgeGroups, setSmpBadgeGroups] = useState<
    { courseId: string; courseTitle: string; badges: SmpBadge[] }[] | null
  >(null)
  const [smpBadgeError, setSmpBadgeError] = useState(false)
  // Fase 4 SMP: status persetujuan orang tua (hanya status — data
  // pribadi orang tua tidak ditampilkan) + sertifikat penyelesaian.
  const [consentState, setConsentState] = useState<AccountConsentState | null>(null)
  const [certificates, setCertificates] = useState<Certificate[] | null>(null)

  const isSmpStudent = profile?.role === 'siswa' && profile?.jenjang === 'smp'
  // Data Akun disesuaikan per peran (20 Des 2026): Sekolah/Kelas hanya
  // siswa; mentor memakai institusi afiliasi + jenjang diampu; admin &
  // founder cukup data operasional. Tanggal lahir/jenis kelamin hanya
  // siswa Sineas Muda.

  useEffect(() => {
    if (!user || !isSmpStudent) return
    let cancelled = false
    async function loadBadges() {
      try {
        const [enrollments, courses, submissions] = await Promise.all([
          fetchEnrollments(user!.id),
          fetchCourses(),
          fetchSubmissions(user!.id),
        ])
        const enrolledIds = new Set(enrollments.map((e) => e.course_id))
        const smpCourses = courses.filter((c) => enrolledIds.has(c.id) && isSmpCourse(c))
        const submittedIds = new Set(
          submissions.filter((s) => !s.is_draft).map((s) => s.assignment_id),
        )
        const quizScores = await fetchCilikQuizScores(user!.id).catch(() => [])
        const progressRows = await fetchLessonProgress(user!.id).catch(() => [])
        const completedIds = new Set(
          progressRows.filter((p) => p.status === 'completed').map((p) => p.lesson_id),
        )
        const posttestDone = new Set(
          quizScores.filter((q) => q.kind === 'akhir').map((q) => q.lesson_id),
        )
        const groups = await Promise.all(
          smpCourses.map(async (course) => {
            const [mods, lessons] = await Promise.all([
              fetchModules(course.id),
              fetchCourseLessons(course.id),
            ])
            const assignments = await fetchAssignmentsForLessons(lessons.map((l) => l.id))
            const modulesWithLessons = mods.map((m) => ({
              ...m,
              lessons: lessons.filter((l) => l.module_id === m.id),
            }))
            return {
              courseId: course.id,
              courseTitle: course.title,
              badges: computeSmpBadges(modulesWithLessons, assignments, submittedIds, posttestDone, completedIds),
            }
          }),
        )
        if (!cancelled) setSmpBadgeGroups(groups)
      } catch {
        // Badge gagal dimuat tidak boleh merusak halaman profil.
        if (!cancelled) setSmpBadgeError(true)
      }
    }
    void loadBadges()
    return () => {
      cancelled = true
    }
  }, [user, isSmpStudent])

  useEffect(() => {
    if (!user || !isSmpStudent) return
    let cancelled = false
    fetchMyAccountConsent(profile)
      .then((result) => {
        if (!cancelled) setConsentState(result)
      })
      .catch(() => {
        if (!cancelled) setConsentState({ state: 'belum_aktif' })
      })
    fetchMyCertificates(user.id)
      .then((rows) => {
        if (!cancelled) setCertificates(rows)
      })
      .catch(() => {
        if (!cancelled) setCertificates([])
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, isSmpStudent])

  async function handleChangePassword(e: FormEvent) {
    e.preventDefault()
    setPwMessage(null)
    setPwError(null)
    if (newPassword.length < 8) {
      setPwError('Password baru minimal 8 karakter.')
      return
    }
    if (newPassword !== confirmPassword) {
      setPwError('Konfirmasi password tidak cocok.')
      return
    }
    setPwBusy(true)
    const { error } = await changePassword(newPassword)
    setPwBusy(false)
    if (error) {
      setPwError('Gagal mengubah password. Coba lagi.')
      return
    }
    setPwMessage('Password berhasil diubah.')
    setNewPassword('')
    setConfirmPassword('')
  }

  // K20: role kosong ('') lolos dari `??` dan me-render Peran kosong
  // (yang terlihat live pada Mentor Uji) — pakai `||` supaya string
  // kosong/null sama-sama jatuh ke 'siswa'. Label tampil Indonesia.
  const role = profile?.role || 'siswa'
  const roleLabel =
    role === 'admin'
      ? 'Admin SINEVERSE'
      : role === 'mentor'
        ? 'Mentor Sineas'
        : role === 'founder'
          ? 'Founder SINEVERSE'
          : `${profile?.jenjang === 'smp' ? 'Sineas Cilik' : 'Sineas Muda'}${profile?.school ? ` • ${profile.school}` : ''}`

  function menuItem(to: string, icon: IconName, label: string) {
    return (
      <li key={to + label}>
        <Link to={to} className="profile-menu-item">
          <span className="profile-menu-icon">
            <Icon name={icon} size={20} />
          </span>
          <span>{label}</span>
          <span className="chev">
            <Icon name="chevronRight" size={20} />
          </span>
        </Link>
      </li>
    )
  }

  return (
    // LC4: kolom profil dipusatkan dengan lebar wajar — sebelumnya kolom
    // 520px menempel kiri dan dua pertiga layar kosong di kanan.
    <div className="page page-narrow" style={{ marginLeft: 'auto', marginRight: 'auto', maxWidth: 760 }}>
      <PageHeader icon="user" title="Profil Saya" />
      <div className="profile-hero">
        {profile?.photo_url && !photoBroken ? (
          <SignedImg
            src={profile.photo_url}
            alt="Foto profil"
            className="profile-avatar-lg"
            onError={() => setPhotoBroken(true)}
          />
        ) : (
          <div
            className="profile-avatar-lg"
            role="img"
            aria-label="Belum ada foto profil"
            style={{ background: '#172438', color: '#F5F7FA' }}
          >
            {(profile?.name ?? '?')
              .trim()
              .split(/\s+/)
              .slice(0, 2)
              .map((w) => w.charAt(0).toUpperCase())
              .join('') || '?'}
          </div>
        )}
        <p className="profile-name">{profile?.name ?? '—'}</p>
        <p className="profile-sub"><span className="profile-role-pill">{roleLabel}</span></p>
        <ProfilePhotoUpload />
      </div>

      <ul className="profile-menu">
        {role === 'siswa' && isSmpStudent && (
          <>
            {menuItem('/profil/edit', 'user', 'Data Akun')}
            {menuItem('/glosarium', 'book', 'Glosarium')}
            {menuItem('/suara-siswa', 'message', 'Suara Siswa & Mentor')}
            {menuItem('/karya-smp', 'showcase', 'Karya Saya')}
            {menuItem('/proyek-smp', 'project', 'Proyek Film Solo')}
            {menuItem('/notifikasi/pengaturan', 'settings', 'Pengaturan Notifikasi')}
            {menuItem('/bantuan', 'info', 'Bantuan & FAQ')}
          </>
        )}
        {role === 'siswa' && !isSmpStudent && (
          <>
            {menuItem('/profil/edit', 'user', 'Data Akun')}
            {menuItem('/glosarium', 'book', 'Glosarium')}
            {menuItem('/suara-siswa', 'message', 'Suara Siswa & Mentor')}
            {menuItem('/growth', 'chart', 'Pertumbuhan')}
            {menuItem('/sertifikat', 'certificate', 'Sertifikat Saya')}
            {menuItem('/notifikasi/pengaturan', 'settings', 'Pengaturan Notifikasi')}
            {menuItem('/bantuan', 'info', 'Bantuan & FAQ')}
          </>
        )}
        {role === 'mentor' && (
          <>
            {menuItem('/profil/edit', 'user', 'Data Akun')}
            {menuItem('/glosarium', 'book', 'Glosarium')}
            {menuItem('/suara-siswa', 'message', 'Suara Siswa & Mentor')}
            {menuItem('/akademi', 'academy', 'Kursus yang Diampu')}
            {menuItem('/mentor/penilaian', 'grade', 'Antrean Penilaian')}
            {menuItem('/sertifikat', 'certificate', 'Sertifikat Saya')}
            {/* P48: mentor juga punya jalan ke Pengaturan Notifikasi (siswa punya). */}
            {menuItem('/notifikasi/pengaturan', 'settings', 'Pengaturan Notifikasi')}
            {menuItem('/bantuan', 'info', 'Bantuan & FAQ')}
          </>
        )}
        {role === 'founder' && (
          <>
            {menuItem('/founder', 'chart', 'Dashboard Founder')}
            {menuItem('/founder/menu', 'admin', 'Menu Founder')}
            {menuItem('/founder/pengumuman', 'announcement', 'Pengumuman')}
            {menuItem('/founder/catatan', 'fileText', 'Catatan Founder')}
            {menuItem('/showcase', 'showcase', 'Etalase')}
            {menuItem('/founder/peralatan', 'settings', 'Kelola Founder')}
            {menuItem('/telegram-notifikasi', 'bell', 'Notifikasi Telegram')}
            {menuItem('/notifikasi', 'bell', 'Notifikasi')}
            {menuItem('/profil/edit', 'user', 'Data Akun')}
            {menuItem('/glosarium', 'book', 'Glosarium')}
          </>
        )}
        {role === 'admin' && (
          <>
            {menuItem('/profil/edit', 'user', 'Data Akun')}
            {menuItem('/glosarium', 'book', 'Glosarium')}
            {menuItem('/admin', 'admin', 'Panel Admin')}
            {menuItem('/admin/pengaturan', 'settings', 'Pengaturan Sistem')}
            {menuItem('/telegram-notifikasi', 'bell', 'Notifikasi Telegram')}
            {menuItem('/sertifikat', 'certificate', 'Sertifikat Saya')}
            {menuItem('/bantuan', 'info', 'Bantuan & FAQ')}
          </>
        )}
        <li>
          <button
            type="button"
            className="profile-menu-item danger"
            onClick={() => void signOut()}
          >
            <span className="profile-menu-icon">
              <Icon name="logout" size={20} />
            </span>
            <span>Keluar</span>
          </button>
        </li>
      </ul>

      {isSmpStudent && (
        <section className="section profile-card" aria-label="Badge Saya">
          <div className="dash-section-head">
            <h2>Badge Saya</h2>
          </div>
          {smpBadgeError ? (
            <p className="muted">Badge gagal dimuat. Muat ulang, ya.</p>
          ) : smpBadgeGroups === null ? (
            <p className="muted">Memuat badge…</p>
          ) : smpBadgeGroups.length === 0 ? (
            <p className="muted">Belum ada kursus.</p>
          ) : (
            smpBadgeGroups.map((g) => (
              <div key={g.courseTitle}>
                <h3>{g.courseTitle}</h3>
                <SmpBadgeGrid badges={g.badges} courseId={g.courseId} />
              </div>
            ))
          )}
        </section>
      )}

      {isSmpStudent && (
        <>
          <section className="section profile-card" aria-label="Sertifikat penyelesaian">
            <div className="profile-card-head">
              <span className="profile-card-icon"><Icon name="certificate" size={22} /></span>
              <h2>Sertifikat</h2>
              <span className={`profile-status-pill ${certificates && certificates.length > 0 ? 'is-ok' : 'is-wait'}`}>
                {certificates === null ? 'Memuat…' : certificates.length > 0 ? `${certificates.length} terbit` : 'Belum terbit'}
              </span>
            </div>
            {certificates !== null && certificates.length === 0 && (
              <p className="profile-card-text">Selesaikan tugas + film solo untuk dapat sertifikat.</p>
            )}
            {certificates !== null && certificates.length > 0 && (
              <ul className="profile-cert-list">
                {certificates.map((c) => (
                  <li key={c.id}>
                    <strong>{c.program_name ?? 'Sertifikat Penyelesaian SINEVERSE'}</strong>
                    <span>Terbit {fmtDateOnly(c.issued_at)} · No. {c.serial}</span>
                  </li>
                ))}
              </ul>
            )}
            <Link to="/sertifikat" className="btn btn-primary profile-card-btn">Sertifikat Saya</Link>
          </section>

          <section className="section profile-card" aria-label="Persetujuan orang tua">
            <div className="profile-card-head">
              <span className="profile-card-icon"><Icon name="shield" size={22} /></span>
              <h2>Persetujuan Orang Tua</h2>
              <span className={`profile-status-pill ${consentState?.state === 'disetujui' ? 'is-ok' : 'is-wait'}`}>
                {consentState === null ? 'Memuat…' : consentState.state === 'disetujui' ? '✓ Disetujui' : consentStatusLabel(consentState.state)}
              </span>
            </div>
            <p className="profile-card-text">Data orang tua dan kontakmu tidak tampil untuk siswa lain.</p>
            <div className="profile-link-row">
              <Link to="/panduan-orang-tua">Panduan Orang Tua</Link>
              <Link to="/kebijakan-perlindungan-anak">Perlindungan Anak</Link>
              <Link to="/aturan-komunitas-smp">Aturan Komunitas</Link>
            </div>
          </section>
        </>
      )}

      <PortfolioPublicToggle />

      <section className="section profile-card">
        <div className="profile-card-head">
          <span className="profile-card-icon"><Icon name="settings" size={22} /></span>
          <h2>Ganti Password</h2>
        </div>
        <form className="form" onSubmit={handleChangePassword}>
          <label>
            Password Baru
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              autoComplete="new-password"
              minLength={6}
              required
              placeholder="Minimal 8 karakter"
            />
          </label>
          <label>
            Konfirmasi Password Baru
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
              minLength={6}
              required
              placeholder="Ulangi password baru"
            />
          </label>
          {pwError && <p className="error-box">{pwError}</p>}
          {pwMessage && <p className="notice-box">{pwMessage}</p>}
          <button type="submit" className="btn btn-primary" disabled={pwBusy}>
            {pwBusy ? 'Menyimpan…' : 'Ubah Password'}
          </button>
        </form>
      </section>
    </div>
  )
}
