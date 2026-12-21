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
import { isSmpCourse, jenjangLabel, jenjangListLabel } from '../lib/jenjang'
import { computeSmpBadges } from '../lib/smpBadges'
import type { SmpBadge } from '../lib/smpBadges'
import {
  fetchAssignmentsForLessons,
  fetchCourseLessons,
  fetchCourses,
  fetchEnrollments,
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
              badges: computeSmpBadges(modulesWithLessons, assignments, submittedIds, posttestDone),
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
  const ROLE_LABEL: Record<string, string> = { siswa: profile?.jenjang === 'smp' ? 'Sineas Cilik' : 'Sineas Muda', mentor: 'Mentor Sineas', admin: 'Admin', founder: 'Founder' }
  const roleLabelShort = ROLE_LABEL[role] ?? role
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
        {role === 'siswa' && isSmpStudent && (
          <>
            {menuItem('/profil/edit', 'user', 'Data Akun')}
            {menuItem('/glosarium', 'book', 'Glosarium')}
            {menuItem('/suara-siswa', 'message', 'Suara Siswa & Mentor')}
            {menuItem('/karya-smp', 'showcase', 'Karya Saya')}
            {menuItem('/proyek-smp', 'project', 'Proyek Film Solo')}
            {menuItem('/sertifikat', 'certificate', 'Sertifikat Saya')}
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
        <section className="section" aria-label="Badge Saya">
          <div className="dash-section-head">
            <h2>Badge Saya</h2>
          </div>
          {smpBadgeError ? (
            <p className="muted">Badge gagal dimuat. Muat ulang, ya.</p>
          ) : smpBadgeGroups === null ? (
            <p className="muted">Memuat badge…</p>
          ) : smpBadgeGroups.length === 0 ? (
            <p className="muted">
              Belum ada kursus. Badge tampil di sini setelah kamu mulai.
            </p>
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
          <section className="section" aria-label="Sertifikat penyelesaian">
            <div className="dash-section-head">
              <h2>Sertifikat Penyelesaian</h2>
            </div>
            {certificates === null ? (
              <p className="muted">Memuat sertifikat…</p>
            ) : certificates.length === 0 ? (
              <p className="muted">
                Selesaikan semua tugas + film solo untuk dapat sertifikat. Semangat!
              </p>
            ) : (
              <ul className="smp-certificate-list">
                {certificates.map((c) => (
                  <li key={c.id}>
                    <strong>{c.program_name ?? 'Sertifikat Penyelesaian SINEVERSE'}</strong>
                    <span className="muted">
                      {' '}
                      · Terbit {fmtDateOnly(c.issued_at)} · Nomor {c.serial}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <p>
              <Link to="/sertifikat">Buka halaman Sertifikat Saya</Link>
            </p>
          </section>

          <section className="section" aria-label="Persetujuan orang tua">
            <div className="dash-section-head">
              <h2>Persetujuan Orang Tua/Wali</h2>
            </div>
            {consentState === null ? (
              <p className="muted">Memuat status persetujuan…</p>
            ) : consentState.state === 'belum_aktif' ? (
              <p>
                Sistem izin orang tua/wali sedang disiapkan.
              </p>
            ) : (
              <p>
                Status persetujuan akunmu:{' '}
                <strong>{consentStatusLabel(consentState.state)}</strong>. Izin ini membuat akunmu aktif dan aman.
              </p>
            )}
            <p className="muted">
              Data orang tua/wali dan kontakmu tidak tampil untuk siswa lain.
            </p>
            <p>
              <Link to="/panduan-orang-tua">Panduan Orang Tua</Link> ·{' '}
              <Link to="/kebijakan-perlindungan-anak">Kebijakan Perlindungan Anak</Link> ·{' '}
              <Link to="/aturan-komunitas-smp">Aturan Komunitas Siswa SMP</Link>
            </p>
          </section>
        </>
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
          {role === 'siswa' && (
            <div>
              <dt>Jenjang</dt>
              <dd>{jenjangLabel(profile?.jenjang)}</dd>
            </div>
          )}
          {role === 'mentor' && (
            <div>
              <dt>Jenjang yang Diampu</dt>
              <dd>{jenjangListLabel(profile?.jenjang_diampu)}</dd>
            </div>
          )}
          {(role === 'siswa' || role === 'mentor') && (
            <div>
              <dt>{role === 'mentor' ? 'Sekolah / Institusi Afiliasi' : 'Sekolah'}</dt>
              <dd>{profile?.school ?? '—'}</dd>
            </div>
          )}
          {role === 'siswa' && (
            <div>
              <dt>Kelas</dt>
              <dd>{profile?.kelas ?? '—'}</dd>
            </div>
          )}
          {(role === 'siswa' || role === 'mentor') && (
            <div>
              <dt>{role === 'mentor' ? 'Bidang Keahlian & Minat' : 'Minat'}</dt>
              <dd>
                {profile?.interests && profile.interests.length > 0
                  ? profile.interests.join(', ')
                  : '—'}
              </dd>
            </div>
          )}
          {/* Data pribadi anak (tanggal lahir, jenis kelamin, telepon)
              tidak ditampilkan di profil siswa SMP. */}
          {role === 'siswa' && !isSmpStudent && (
          <>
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
          </>
          )}
          {!isSmpStudent && (
          <div>
            <dt>Telepon / WA</dt>
            <dd>{profile?.phone ?? '—'}</dd>
          </div>
          )}
          {!isSmpStudent && (
          <div>
            <dt>Kota</dt>
            <dd>{profile?.city ?? '—'}</dd>
          </div>
          )}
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
        <h2>Ganti Password</h2>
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
