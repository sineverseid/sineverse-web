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

const ALLOWED_PREFIXES = [
  '/profil',
  '/kebijakan-perlindungan-anak',
  '/aturan-komunitas-smp',
  '/panduan-orang-tua',
  '/panduan-guru-pendamping',
  '/tentang',
  '/privasi',
  '/syarat',
  '/bantuan',
  '/persetujuan-orang-tua',
]

// Ruang kontak bebas yang tetap tertutup untuk siswa SMP walau
// persetujuan sudah disetujui: chat proyek, pencari kru, direktori
// mentor, jam kantor. Komunitas SMP hanya komunitas sekolah sendiri.
const SMP_BLOCKED_PREFIXES = ['/kru', '/mentors', '/jam-kantor']

export default function SmpConsentGate({ children }: { children: ReactNode }) {
  const { profile } = useAuth()
  const location = useLocation()
  const [state, setState] = useState<AccountConsentState | null>(null)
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
        // Gagal membaca status tidak boleh mengunci siswa selamanya;
        // RLS server tetap menegakkan gerbang sebenarnya.
        if (!cancelled) setState({ state: 'belum_aktif' })
      })
    return () => {
      cancelled = true
    }
  }, [smp, profile])

  if (!smp) return <>{children}</>
  if (state === null) {
    return (
      <div className="page">
        <p className="muted">Memuat status persetujuan orang tua…</p>
      </div>
    )
  }
  if (state.state === 'belum_aktif' || state.state === 'bukan_smp') {
    return <>{children}</>
  }

  const path = location.pathname
  const isProjectChat = /^\/proyek\/[^/]+\/chat$/.test(path)
  if (
    state.state === 'disetujui' &&
    (isProjectChat || SMP_BLOCKED_PREFIXES.some((p) => path.startsWith(p)))
  ) {
    return (
      <div className="page">
        <h1>Ruang ini tertutup untuk siswa SMP</h1>
        <p className="notice-box">
          Untuk keamananmu, siswa SMP tidak memakai chat proyek, pencari kru, direktori
          mentor, atau jam kantor. Berdiskusilah di komunitas sekolahmu bersama guru
          pendamping.
        </p>
        <p>
          <Link to="/komunitas" className="btn btn-primary">
            Ke Komunitas Sekolah
          </Link>{' '}
          <Link to="/aturan-komunitas-smp">Baca Aturan Komunitas Siswa SMP</Link>
        </p>
      </div>
    )
  }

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
      setError('Isi nama, hubungan, dan email orang tua/wali dengan benar.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      const result = await requestParentConsent({
        studentId: profile.id,
        scope: 'akun',
        guardian,
      })
      setNotice(
        result.emailOk
          ? `Tautan persetujuan terkirim ke ${guardian.email.trim()}. Minta orang tua/walimu membukanya.`
          : result.emailError,
      )
      setState(await fetchMyAccountConsent(profile))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Permintaan persetujuan gagal. Coba lagi.')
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
        ? `Tautan persetujuan terkirim ulang ke ${consent.guardian_email}.`
        : result.error,
    )
    setBusy(false)
  }

  return (
    <div className="page">
      <h1>Menunggu Persetujuan Orang Tua/Wali</h1>
      <p>
        Akun siswa SMP di SINEVERSE aktif setelah orang tua/walimu menyetujui lewat tautan
        yang dikirim ke email mereka. Sebelum itu, belajar, komunitas, etalase, dan komentar
        belum bisa dibuka — ini untuk keamananmu.
      </p>
      <p className="notice-box">
        Status saat ini: <strong>{consentStatusLabel(state.state)}</strong>
        {consent ? (
          <>
            {' '}
            · Tautan dikirim ke {consent.guardian_email}
            {consent.email_status === 'gagal'
              ? ' · Email terakhir belum terkirim, coba kirim ulang.'
              : ''}
          </>
        ) : null}
      </p>
      {notice && <p className="notice-box">{notice}</p>}
      {error && <p className="error-box">{error}</p>}

      {consent && state.state === 'menunggu' ? (
        <p>
          <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void handleResend()}>
            Kirim Ulang Tautan ke Email Orang Tua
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
            Nomor HP orang tua/wali (opsional)
            <input
              value={guardian.phone}
              onChange={(e) => setGuardian({ ...guardian, phone: e.target.value })}
              maxLength={30}
            />
          </label>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Mengirim…' : 'Kirim Tautan Persetujuan'}
          </button>
        </form>
      )}
      <p>
        <Link to="/panduan-orang-tua">Panduan Orang Tua</Link> ·{' '}
        <Link to="/kebijakan-perlindungan-anak">Kebijakan Perlindungan Anak</Link> ·{' '}
        <Link to="/profil">Profil Saya</Link>
      </p>
    </div>
  )
}
