// SINEVERSE, Profil: foto (bila ada), data diri, ganti kata sandi.
// Siswa SMP juga melihat badge modul + proyek akhir (Fase 3 kurikulum
// SMP — penilaian kualitatif, bukan nilai persentase).
// Upload foto profil: bucket profile-photos, replace-only (tidak bisa hapus).
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import Icon from '../components/icons'
import type { IconName } from '../components/icons'
import ProfilePhotoUpload from '../components/ProfilePhotoUpload'
import SmpBadgeGrid from '../components/SmpBadgeGrid'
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
  fetchModules,
  fetchSubmissions,
} from '../lib/supabase'

export default function ProfilePage() {
  const { user, profile, changePassword, refreshProfile, signOut } = useAuth()
  const [photoBroken, setPhotoBroken] = useState(false)
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [pwMessage, setPwMessage] = useState<string | null>(null)
  const [pwError, setPwError] = useState<string | null>(null)
  const [pwBusy, setPwBusy] = useState(false)
  const [refreshMessage, setRefreshMessage] = useState<string | null>(null)
  // Badge SMP (Fase 3): null = belum dimuat / bukan siswa SMP.
  const [smpBadgeGroups, setSmpBadgeGroups] = useState<
    { courseTitle: string; badges: SmpBadge[] }[] | null
  >(null)
  const [smpBadgeError, setSmpBadgeError] = useState(false)

  const isSmpStudent = profile?.role === 'siswa' && profile?.jenjang === 'smp'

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
        const submittedIds = new Set(submissions.map((s) => s.assignment_id))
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
              courseTitle: course.title,
              badges: computeSmpBadges(modulesWithLessons, assignments, submittedIds),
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

  async function handleChangePassword(e: FormEvent) {
    e.preventDefault()
    setPwMessage(null)
    setPwError(null)
    if (newPassword.length < 6) {
      setPwError('Kata sandi baru minimal 6 karakter.')
      return
    }
    if (newPassword !== confirmPassword) {
      setPwError('Konfirmasi kata sandi tidak cocok.')
      return
    }
    setPwBusy(true)
    const { error } = await changePassword(newPassword)
    setPwBusy(false)
    if (error) {
      setPwError('Gagal mengubah kata sandi. Coba lagi.')
      return
    }
    setPwMessage('Kata sandi berhasil diubah.')
    setNewPassword('')
    setConfirmPassword('')
  }

  // K20: role kosong ('') lolos dari `??` dan me-render Peran kosong
  // (yang terlihat live pada Mentor Uji) — pakai `||` supaya string
  // kosong/null sama-sama jatuh ke 'siswa'. Label tampil Indonesia.
  const role = profile?.role || 'siswa'
  const ROLE_LABEL: Record<string, string> = { siswa: 'Siswa', mentor: 'Mentor', admin: 'Admin' }
  const roleLabelShort = ROLE_LABEL[role] ?? role
  const roleLabel =
    role === 'admin'
      ? 'Admin SINEVERSE'
      : role === 'mentor'
        ? 'Mentor SINEVERSE'
        : `Siswa${profile?.school ? ` • ${profile.school}` : ''}`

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
          <img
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
        <p className="profile-sub">{roleLabel}</p>
        <ProfilePhotoUpload />
      </div>

      <ul className="profile-menu">
        {role === 'siswa' && (
          <>
            {menuItem('/profil/edit', 'user', 'Data Akun')}
            {menuItem('/growth', 'chart', 'Progress Belajar')}
            {menuItem('/sertifikat', 'certificate', 'Sertifikat Saya')}
            {menuItem('/notifikasi/pengaturan', 'settings', 'Pengaturan')}
            {menuItem('/bantuan', 'info', 'Bantuan & FAQ')}
          </>
        )}
        {role === 'mentor' && (
          <>
            {menuItem('/profil/edit', 'user', 'Informasi Akun')}
            {menuItem('/akademi', 'academy', 'Kursus yang Diampu')}
            {menuItem('/mentor/penilaian', 'grade', 'Riwayat Aktivitas')}
            {menuItem('/sertifikat', 'certificate', 'Sertifikat Saya')}
            {/* P48: mentor juga punya jalan ke Pengaturan Notifikasi (siswa punya). */}
            {menuItem('/notifikasi/pengaturan', 'settings', 'Pengaturan')}
            {menuItem('/bantuan', 'info', 'Bantuan & FAQ')}
          </>
        )}
        {role === 'admin' && (
          <>
            {menuItem('/profil/edit', 'user', 'Informasi Akun')}
            {menuItem('/admin', 'admin', 'Dashboard Admin')}
            {menuItem('/admin/pengaturan', 'settings', 'Pengaturan')}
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
        <section className="section" aria-label="Badge Saya">
          <div className="dash-section-head">
            <h2>Badge Saya</h2>
          </div>
          {smpBadgeError ? (
            <p className="muted">Badge belum bisa dimuat. Coba muat ulang halaman ini.</p>
          ) : smpBadgeGroups === null ? (
            <p className="muted">Memuat badge…</p>
          ) : smpBadgeGroups.length === 0 ? (
            <p className="muted">
              Kamu belum mengambil kursus SMP. Badge modul dan proyek akhir akan tampil di sini
              setelah kamu mulai belajar.
            </p>
          ) : (
            smpBadgeGroups.map((g) => (
              <div key={g.courseTitle}>
                <h3>{g.courseTitle}</h3>
                <SmpBadgeGrid badges={g.badges} />
              </div>
            ))
          )}
        </section>
      )}

      <section className="section">
        <div className="dash-section-head">
          <h2>Data Akun</h2>
        </div>
        <dl className="profile-list">
          <div>
            <dt>Nama</dt>
            <dd>{profile?.name ?? '—'}</dd>
          </div>
          <div>
            <dt>Email</dt>
            <dd>{profile?.email ?? user?.email ?? '—'}</dd>
          </div>
          <div>
            <dt>Peran</dt>
            <dd>{roleLabelShort}</dd>
          </div>
          <div>
            <dt>Sekolah</dt>
            <dd>{profile?.school ?? '—'}</dd>
          </div>
          <div>
            <dt>Kelas</dt>
            <dd>{profile?.kelas ?? '—'}</dd>
          </div>
          <div>
            <dt>Minat</dt>
            <dd>
              {profile?.interests && profile.interests.length > 0
                ? profile.interests.join(', ')
                : '—'}
            </dd>
          </div>
          <div>
            <dt>Tanggal Lahir</dt>
            <dd>
              {profile?.birth_date
                ? (() => {
                    const d = new Date(profile.birth_date)
                    return Number.isNaN(d.getTime())
                      ? profile.birth_date
                      : d.toLocaleDateString('id-ID', { dateStyle: 'long' })
                  })()
                : '—'}
            </dd>
          </div>
          <div>
            <dt>Jenis Kelamin</dt>
            <dd>{profile?.gender ?? '—'}</dd>
          </div>
          <div>
            <dt>Telepon / WA</dt>
            <dd>{profile?.phone ?? '—'}</dd>
          </div>
          <div>
            <dt>Kota</dt>
            <dd>{profile?.city ?? '—'}</dd>
          </div>
          <div>
            <dt>Bio</dt>
            <dd>
              {profile?.bio?.trim() ? (
                profile.bio
              ) : (
                <span className="muted">Belum ada bio.</span>
              )}
            </dd>
          </div>
        </dl>
        {refreshMessage && <p className="notice-box">{refreshMessage}</p>}
        <p className="muted">
          <button
            type="button"
            className="link-button"
            onClick={() => {
              setRefreshMessage(null)
              void refreshProfile().then(() => setRefreshMessage('Profil dimuat ulang.'))
            }}
          >
            Muat ulang profil
          </button>
        </p>
        <p>
          <Link to="/profil/edit" className="btn btn-secondary">
            Edit Profil
          </Link>
        </p>
      </section>

      <section className="section">
        <h2>Ganti Kata Sandi</h2>
        <form className="form" onSubmit={handleChangePassword}>
          <label>
            Kata Sandi Baru
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              autoComplete="new-password"
              minLength={6}
              required
              placeholder="Minimal 6 karakter"
            />
          </label>
          <label>
            Konfirmasi Kata Sandi Baru
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
              minLength={6}
              required
              placeholder="Ulangi kata sandi baru"
            />
          </label>
          {pwError && <p className="error-box">{pwError}</p>}
          {pwMessage && <p className="notice-box">{pwMessage}</p>}
          <button type="submit" className="btn btn-primary" disabled={pwBusy}>
            {pwBusy ? 'Menyimpan…' : 'Ubah Kata Sandi'}
          </button>
        </form>
      </section>
    </div>
  )
}
