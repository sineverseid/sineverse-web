// Form daftar tunggu peluncuran di halaman pendaftaran tertutup.
import { useState } from 'react'
import type { FormEvent } from 'react'
import { joinLaunchWaitlist } from '../lib/launchWaitlist'
import type { LaunchInterest } from '../lib/launchWaitlist'
import { friendlyError } from '../lib/friendlyError'
import { REFERRAL_SOURCES } from '../lib/automation'

export default function LaunchWaitlistForm() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [interest, setInterest] = useState<LaunchInterest>('sineas_muda')
  const [consent, setConsent] = useState(false)
  const [referralSource, setReferralSource] = useState('')
  const [website, setWebsite] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    if (!consent) {
      setError('Centang persetujuan untuk dihubungi dulu ya.')
      return
    }
    setBusy(true)
    try {
      const result = await joinLaunchWaitlist({
        name,
        email,
        interest,
        consent,
        website,
        referralSource,
      })
      setDone(
        result.already
          ? 'Email ini sudah ada di daftar tunggu. Tenang, kamu tetap akan kami kabari saat pendaftaran dibuka.'
          : 'Berhasil. Kamu sudah masuk daftar tunggu, email konfirmasi sedang kami kirim. Sampai jumpa di adegan pertama.',
      )
    } catch (err) {
      setError(friendlyError(err, 'Daftar tunggu gagal disimpan. Coba lagi sebentar lagi.'))
    } finally {
      setBusy(false)
    }
  }

  if (done) {
    return <p className="notice-box">{done}</p>
  }

  return (
    <form className="launch-waitlist-form" onSubmit={handleSubmit}>
      <h3>Jadilah yang pertama tahu</h3>
      <p className="muted">
        Tinggalkan emailmu, kami kabari begitu pintu SINEVERSE dibuka. Form ini
        untuk orang tua/wali, pelajar SMA/SMK, dan calon mentor. Mohon jangan
        mengisi data anak.
      </p>
      <label>
        Nama
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoComplete="name"
          required
          minLength={2}
          maxLength={100}
          placeholder="Nama kamu"
        />
      </label>
      <label>
        Email
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
          required
          placeholder="nama@email.com"
        />
      </label>
      <label>
        Saya menunggu sebagai
        <select
          value={interest}
          onChange={(e) => setInterest(e.target.value as LaunchInterest)}
        >
          <option value="sineas_cilik">Orang tua/wali Sineas Cilik (SMP)</option>
          <option value="sineas_muda">Sineas Muda (SMA/SMK)</option>
          <option value="mentor">Mentor Sineas</option>
        </select>
      </label>
      <label>
        Tahu SINEVERSE dari mana? (opsional)
        <select value={referralSource} onChange={(e) => setReferralSource(e.target.value)}>
          <option value="">Pilih sumber</option>
          {REFERRAL_SOURCES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </label>
      <label className="launch-waitlist-consent">
        <input
          type="checkbox"
          checked={consent}
          onChange={(e) => setConsent(e.target.checked)}
        />
        <span>Saya setuju dihubungi lewat email tentang peluncuran SINEVERSE.</span>
      </label>
      <input
        type="text"
        value={website}
        onChange={(e) => setWebsite(e.target.value)}
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        style={{ display: 'none' }}
      />
      {error && <p className="error-box">{error}</p>}
      <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
        {busy ? 'Menyimpan…' : 'Kabari Saya Saat Meluncur'}
      </button>
    </form>
  )
}
