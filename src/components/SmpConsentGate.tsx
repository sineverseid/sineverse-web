// SINEVERSE — gerbang persetujuan orang tua untuk siswa SMP (Fase 2,
// migrasi 091). Akun SMP menunggu persetujuan: sebelum disetujui,
// siswa hanya bisa membuka halaman status ini, profil, dan halaman
// kebijakan. Belajar, komunitas, etalase, dan komentar menunggu.
// Penegakan sebenarnya di RLS server; gerbang ini penjelasan UI.
// Bila migrasi 091 belum diterapkan (status 'belum_aktif'), gerbang
// tidak menghalangi — perilaku lama persis.
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import {
  consentStatusLabel,
  fetchMyAccountConsent,
  isSmpStudent,
  requestParentConsent,
  sendConsentEmail,
} from '../lib/childSafety'
import type { AccountConsentState, GuardianInput } from '../lib/childSafety'
import { friendlyError } from '../lib/friendlyError'

const ALLOWED_PREFIXES = [
  '/profil',
  '/kebijakan-perlindungan-anak',
  '/aturan-komunitas-smp',
  '/panduan-orang-tua',
  '/panduan-guru-pendamping',
  '/tentang',
  '/privasi',
  '/syarat',
  '/refund',
  '/bantuan',
  '/persetujuan-orang-tua',
]

// Ruang kontak bebas yang tetap tertutup untuk siswa SMP walau
// persetujuan sudah disetujui: direktori mentor dan jam kantor
// (kontak bebas 1-1). Model film solo (audit 19 Des 2026):
// Pencari Kru, proyek kelompok (/proyek, termasuk chat proyek
// /proyek/:id/chat), dan DM tidak ada untuk Sineas Cilik —
// proyek akhir dibuat sendiri di rumah (/proyek-smp).
const SMP_BLOCKED_PREFIXES = ['/mentors', '/jam-kantor', '/kru', '/proyek']

// Menu Sineas Cilik: Beranda, Belajar, Komunitas, Proyek (solo),
// Karya, Gradebook, Profil. Rute di luar menu tetap tertutup untuk
// akses langsung via URL — Sekolah, Pertumbuhan, Mentor, Portofolio,
// Acara, Webinar (termasuk /webinar/:id/daftar), Pustaka, Etalase
// umum, Proyek Akhir, kompetisi, ujian, tenggat, RPS, dan halaman
// perkenalan publik. /nilai TERBUKA (Arif 21 Des 2026): Gradebook
// khusus Sineas Cilik milik siswa itu sendiri (bintang + rubrik +
// badge, tanpa persen/peringkat).
// Detail karya /showcase/:id TETAP terbuka (formulir izin tampil
// ada di sana, dijangkau dari halaman Karya SMP).
const SMP_CLOSED_PREFIXES = [
  ...SMP_BLOCKED_PREFIXES,
  '/sekolah',
  '/growth',
  '/portofolio',
  '/acara',
  '/webinar',
  '/pustaka',
  '/proyek-akhir',
  '/kompetisi',
  '/ujian',
  '/tenggat',
  '/rps',
  // Survei NPS + voting usulan (rating 0-10, lintas jenjang) dan
  // Glosarium Sineas Muda bukan menu Sineas Cilik.
  '/suara-siswa',
  '/glosarium',
]
const SMP_CLOSED_EXACT = [
  '/showcase',
  '/showcase/perkenalan',
  '/akademi/perkenalan',
  '/komunitas/perkenalan',
  '/proyek/perkenalan',
]

function isSmpClosedRoute(path: string): boolean {
  if (SMP_CLOSED_EXACT.includes(path)) return true
  return SMP_CLOSED_PREFIXES.some(
    (prefix) => path === prefix || path.startsWith(`${prefix}/`),
  )
}

export default function SmpConsentGate({ children }: { children: ReactNode }) {
  const { profile } = useAuth()
  const location = useLocation()
  const [state, setState] = useState<AccountConsentState | { state: 'gagal' } | null>(null)
  const [guardian, setGuardian] = useState<GuardianInput>({
    name: '',
    relation: '',
    email: '',
    phone: '',
  })
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const smp = isSmpStudent(profile)

  useEffect(() => {
    let cancelled = false
    if (!smp) {
      setState({ state: 'bukan_smp' })
      return
    }
    fetchMyAccountConsent(profile)
      .then((result) => {
        if (!cancelled) setState(result)
      })
      .catch(() => {
        // Fail-closed (audit 19 Des 2026): status izin yang tidak
        // terbaca TIDAK membuka Belajar/Komunitas. Siswa melihat
        // halaman coba lagi; RLS server menegakkan hal yang sama.
        if (!cancelled) setState({ state: 'gagal' })
      })
    return () => {
      cancelled = true
    }
  }, [smp, profile])

  if (!smp) return <>{children}</>
  if (state === null) {
    return (
      <div className="page">
        <p className="muted">Memuat…</p>
      </div>
    )
  }
  if (state.state === 'bukan_smp') {
    return <>{children}</>
  }

  const path = location.pathname
  if (state.state === 'gagal') {
    if (ALLOWED_PREFIXES.some((p) => path.startsWith(p))) return <>{children}</>
    return (
      <div className="page">
        <h1>Status Izin Belum Terbaca</h1>
        <p className="notice-box">
          Kami belum bisa memeriksa izin orang tua/walimu. Demi keamananmu,
          Belajar dan Komunitas menunggu sampai status izin terbaca.
        </p>
        <p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => window.location.reload()}
          >
            Coba Lagi
          </button>
        </p>
      </div>
    )
  }
  // Rute tertutup Fase 4 berlaku untuk siswa SMP yang persetujuannya
  // aktif, dan juga selama migrasi 091 belum diterapkan (belum_aktif):
  // menu SMP tetap ramping 7, jadi rute di luar menu tidak dibuka
  // hanya karena server belum menegakkannya.
  if (
    (state.state === 'disetujui' || state.state === 'belum_aktif') &&
    isSmpClosedRoute(path)
  ) {
    return (
      <div className="page">
        <h1>Halaman ini tertutup</h1>
        <p className="notice-box">
          Demi keamananmu, pakai menu ini: Beranda, Belajar, Komunitas, Proyek, Karya, Gradebook, Profil. Film akhirmu dibuat sendiri di rumah. Ngobrol di Komunitas, ada mentor yang menjaga.
        </p>
        <p>
          <Link to="/" className="btn btn-primary">
            Ke Beranda
          </Link>{' '}
          <Link to="/akademi" className="btn btn-secondary">
            Belajar
          </Link>{' '}
          <Link to="/karya-smp" className="btn btn-secondary">
            Karya
          </Link>{' '}
          <Link to="/komunitas" className="btn btn-secondary">
            Komunitas
          </Link>
        </p>
        <p>
          <Link to="/aturan-komunitas-smp">Aturan Komunitas</Link>
        </p>
      </div>
    )
  }
  // 'belum_aktif' (tabel persetujuan tidak terbaca) TIDAK membuka
  // akses: perlakukan seperti belum diminta (formulir di bawah).
  if (state.state === 'disetujui') return <>{children}</>
  if (ALLOWED_PREFIXES.some((p) => path.startsWith(p))) return <>{children}</>

  const consent = 'consent' in state ? state.consent : null

  async function handleRequest() {
    if (!profile || busy) return
    if (
      guardian.name.trim().length < 2 ||
      guardian.relation.trim().length < 2 ||
      !guardian.email.includes('@')
    ) {
      setError('Isi nama, hubungan, dan email orang tua/wali.')
      return
    }
    // Anak tidak boleh menyetujui dirinya: email wali tidak boleh
    // sama dengan email akun siswa (server menegakkan hal yang sama).
    if (
      profile.email &&
      guardian.email.trim().toLowerCase() === profile.email.trim().toLowerCase()
    ) {
      setError('Email orang tua/wali harus berbeda dari email akunmu. Minta orang tua/walimu memakai email mereka sendiri.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      const result = await requestParentConsent({
        studentId: profile.id,
        studentEmail: profile.email,
        scope: 'akun',
        guardian,
      })
      setNotice(
        result.emailOk
          ? `Link terkirim ke ${guardian.email.trim()}. Minta orang tua/walimu membukanya.`
          : result.emailError,
      )
      setState(await fetchMyAccountConsent(profile))
    } catch (err) {
      setError(friendlyError(err, 'Gagal kirim. Coba lagi.'))
    } finally {
      setBusy(false)
    }
  }

  async function handleResend() {
    if (!consent || busy) return
    setBusy(true)
    setError(null)
    const result = await sendConsentEmail(consent.id)
    setNotice(
      result.ok
        ? `Link terkirim lagi ke ${consent.guardian_email}.`
        : result.error,
    )
    setBusy(false)
  }

  return (
    <div className="page">
      <h1>Menunggu Izin Orang Tua</h1>
      <p>
        Akunmu aktif setelah orang tua/wali setuju lewat link di email. Sebelum itu, Belajar dan Komunitas belum bisa dibuka. Ini demi keamananmu.
      </p>
      <p className="notice-box">
        Status: <strong>{consentStatusLabel(state.state)}</strong>
        {consent ? (
          <>
            {' '}
            · Link ke {consent.guardian_email}
            {consent.email_status === 'gagal'
              ? ' · Email belum terkirim. Kirim ulang ya.'
              : ''}
          </>
        ) : null}
      </p>
      {notice && <p className="notice-box">{notice}</p>}
      {error && <p className="error-box">{error}</p>}

      {consent && state.state === 'menunggu' ? (
        <p>
          <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void handleResend()}>
            Kirim Ulang Link
          </button>
        </p>
      ) : (
        <form
          className="form"
          onSubmit={(e) => {
            e.preventDefault()
            void handleRequest()
          }}
        >
          <h2>Data Orang Tua/Wali</h2>
          <label>
            Nama orang tua/wali
            <input
              value={guardian.name}
              onChange={(e) => setGuardian({ ...guardian, name: e.target.value })}
              required
              maxLength={120}
            />
          </label>
          <label>
            Hubungan dengan kamu
            <select
              value={guardian.relation}
              onChange={(e) => setGuardian({ ...guardian, relation: e.target.value })}
              required
            >
              <option value="" disabled>
                Pilih hubungan
              </option>
              <option value="Ayah">Ayah</option>
              <option value="Ibu">Ibu</option>
              <option value="Wali">Wali</option>
              <option value="Kakek/Nenek">Kakek/Nenek</option>
              <option value="Lainnya">Lainnya</option>
            </select>
          </label>
          <label>
            Email orang tua/wali
            <input
              type="email"
              value={guardian.email}
              onChange={(e) => setGuardian({ ...guardian, email: e.target.value })}
              required
              maxLength={160}
            />
          </label>
          <label>
            Nomor HP (boleh kosong)
            <input
              value={guardian.phone}
              onChange={(e) => setGuardian({ ...guardian, phone: e.target.value })}
              maxLength={30}
            />
          </label>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Mengirim…' : 'Kirim Link Izin'}
          </button>
        </form>
      )}
      <p>
        <Link to="/panduan-orang-tua">Panduan Orang Tua</Link> ·{' '}
        <Link to="/kebijakan-perlindungan-anak">Perlindungan Anak</Link> ·{' '}
        <Link to="/profil">Profil</Link>
      </p>
    </div>
  )
}
