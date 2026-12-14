// SINEVERSE — Admin Panel: Pengaturan.
// Pengaturan sistem (master prompt §04: System Settings). Menampilkan
// identitas platform, versi aplikasi, dan pengaturan akun.
// Sakelar pendaftaran publik (migrasi 130) diubah lewat RPC admin/Founder.
// Tidak ada fungsi backup data, jadi tidak ada item Backup Data.
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import Icon from '../components/icons'
import type { IconName } from '../components/icons'
import { BRAND } from '../lib/brand'
import PageHeader from '../components/PageHeader'
import RegistrationGateToggle from '../components/RegistrationGateToggle'
import AdminLaunchWaitlistPanel from '../components/AdminLaunchWaitlistPanel'

function SettingsLink({ to, icon, label, sub }: { to: string; icon: IconName; label: string; sub?: string }) {
  return (
    <li>
      <Link to={to} className="profile-menu-item">
        <span className="profile-menu-icon"><Icon name={icon} /></span>
        <span>
          {label}
          {sub && <span className="muted" style={{ display: 'block', fontSize: '0.85rem', fontWeight: 400 }}>{sub}</span>}
        </span>
        <span className="chev"><Icon name="chevronRight" /></span>
      </Link>
    </li>
  )
}

export default function AdminSettingsPage() {
  const { signOut, profile } = useAuth()
  // P73: penjaga peran di dalam halaman (pola yang sama seperti halaman
  // admin lain) — jangan hanya mengandalkan RoleRoute di App.tsx.
  if (profile?.role !== 'admin') {
    return (
      <div className="page">
        <h1>Pengaturan Sistem</h1>
        <p className="empty">Halaman ini hanya untuk admin.</p>
      </div>
    )
  }
  return (
    <div className="page">
      <PageHeader
        icon="settings"
        title="Pengaturan Sistem"
        subtitle="Identitas platform dan tautan pengelolaan."
      />
      <section className="section">
        <div className="dash-section-head"><h2>Pengaturan</h2></div>
        <ul className="profile-menu">
          <li className="profile-menu-item">
            <span className="profile-menu-icon"><Icon name="info" /></span>
            <span>
              Informasi Aplikasi
              <span className="muted" style={{ display: 'block', fontSize: '0.85rem', fontWeight: 400 }}>
                SINEVERSE · Versi {BRAND.version} · admin@sineverse.online
              </span>
            </span>
            {/* LC12: chevron seperti semua baris saudaranya. */}
            <span className="chev"><Icon name="chevronRight" /></span>
          </li>
          <SettingsLink to="/notifikasi/pengaturan" icon="bell" label="Notifikasi" sub="Atur notifikasi aplikasi" />
          <SettingsLink to="/profil" icon="shield" label="Keamanan" sub="Ubah password di Profil" />
          <SettingsLink to="/tentang" icon="info" label="Tentang SINEVERSE" sub="Tentang platform SINEVERSE" />
          <li>
            <button type="button" className="profile-menu-item danger" onClick={() => void signOut()}>
              <span className="profile-menu-icon"><Icon name="logout" /></span>
              Keluar
            </button>
          </li>
        </ul>
      </section>

      <section className="section">
        <div className="dash-section-head"><h2>Pendaftaran</h2></div>
        <RegistrationGateToggle />
        <div className="dash-section-head"><h2>Daftar Tunggu Peluncuran</h2></div>
        <AdminLaunchWaitlistPanel />
      </section>

      <section className="section">
        <div className="dash-section-head"><h2>Catatan Keamanan</h2></div>
        <p
          className="muted"
          title="Hak akses ditegakkan di sisi server, bukan hanya di tampilan. Peran mentor berubah otomatis saat lamaran disetujui. Admin hanya mengubah peran siswa/mentor; mengangkat admin/Founder hanya Founder. Kata sandi pengguna tidak pernah ditampilkan atau disimpan sebagai teks biasa."
          style={{ overflowWrap: 'break-word' }}
        >
          Hak akses ditegakkan di sisi server, bukan hanya di tampilan. Peran mentor berubah
          otomatis saat lamaran disetujui. Admin hanya mengubah peran siswa/mentor;
          mengangkat admin/Founder hanya Founder. Kata sandi pengguna tidak pernah ditampilkan atau disimpan sebagai teks biasa.
        </p>
      </section>
    </div>
  )
}
