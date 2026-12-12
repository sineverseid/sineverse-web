// SINEVERSE — halaman publik persetujuan orang tua/wali (Fase 2 SMP,
// migrasi 091). Dibuka dari tautan email unik, tanpa login. Orang tua
// membaca ringkasan sederhana lalu menyetujui / menolak; tautan yang
// sama bisa dipakai menarik persetujuan yang sudah diberikan.
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  consentStatusLabel,
  decideParentConsent,
  fetchConsentByToken,
  revokeParentConsentByToken,
} from '../lib/childSafety'
import type { ConsentByToken } from '../lib/childSafety'
import { friendlyError } from '../lib/friendlyError'

export default function ParentConsentPage() {
  const { token } = useParams<{ token: string }>()
  const [consent, setConsent] = useState<ConsentByToken | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [agreed, setAgreed] = useState(false)

  useEffect(() => {
    let cancelled = false
    async function load() {
      if (!token) {
        setLoading(false)
        return
      }
      try {
        const row = await fetchConsentByToken(token)
        if (!cancelled) setConsent(row)
      } catch {
        if (!cancelled) setError('Persetujuan gagal dimuat. Coba muat ulang halaman ini.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [token])

  async function decide(decision: 'disetujui' | 'ditolak') {
    if (!token || busy) return
    if (decision === 'disetujui' && !agreed) {
      setError('Centang pernyataan persetujuan dulu sebelum menyetujui.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      const status = await decideParentConsent(token, decision)
      setConsent((prev) => (prev ? { ...prev, status: status as ConsentByToken['status'] } : prev))
      setNotice(
        decision === 'disetujui'
          ? 'Terima kasih. Persetujuan Anda sudah tercatat.'
          : 'Permintaan ditolak dan sudah tercatat. Akun/karya tidak akan diaktifkan.',
      )
    } catch (err) {
      setError(friendlyError(err, 'Keputusan gagal disimpan. Coba lagi.'))
    } finally {
      setBusy(false)
    }
  }

  async function revoke() {
    if (!token || busy) return
    if (!window.confirm('Tarik persetujuan ini? Akses anak akan dihentikan.')) return
    setBusy(true)
    setError(null)
    try {
      await revokeParentConsentByToken(token)
      setConsent((prev) => (prev ? { ...prev, status: 'dicabut' } : prev))
      setNotice('Persetujuan sudah ditarik. Akses terkait dihentikan.')
    } catch (err) {
      setError(friendlyError(err, 'Penarikan gagal. Coba lagi.'))
    } finally {
      setBusy(false)
    }
  }

  if (loading) {
    return (
      <div className="page">
        <p className="muted">Memuat persetujuan…</p>
      </div>
    )
  }

  if (!consent) {
    return (
      <div className="page">
        <h1>Persetujuan Orang Tua/Wali</h1>
        <p className="error-box">
          Link persetujuan tidak ditemukan atau sudah kedaluwarsa. Minta link baru lewat
          anak Anda atau pengelola SINEVERSE.
        </p>
        <p>
          <Link to="/panduan-orang-tua">Baca Panduan Orang Tua</Link>
        </p>
      </div>
    )
  }

  const isAccount = consent.scope === 'akun'
  const studentName = consent.student_name || 'Anak Anda'

  return (
    <div className="page">
      <h1>
        {isAccount
          ? 'Persetujuan Akun Pelajar SMP'
          : 'Persetujuan Penayangan Publik Karya'}
      </h1>
      <p className="muted">
        Untuk {consent.guardian_name} · Status: {consentStatusLabel(consent.status)}
      </p>

      {notice && <p className="notice-box">{notice}</p>}
      {error && <p className="error-box">{error}</p>}

      <section className="section">
        <h2>Apa yang diminta?</h2>
        {isAccount ? (
          <>
            <p>
              <strong>{studentName}</strong>
              {consent.school_name ? ` dari ${consent.school_name}` : ''} mendaftar sebagai
              pelajar SMP di SINEVERSE, platform belajar film. Akunnya{' '}
              <strong>belum aktif</strong> sebelum Anda menyetujui.
            </p>
            <ul>
              <li>Ruang khusus SMP, terpisah dari SMA/SMK. Komunitasnya nasional: anak berkenalan dengan pelajar SMP se-Indonesia.</li>
              <li>Tidak ada DM 1-1. Semua obrolan terbuka di ruang termoderasi.</li>
              <li>Postingan dan komentar anak diperiksa moderator sebelum tampil.</li>
              <li>Karya anak tidak tampil publik tanpa izin terpisah dari Anda.</li>
              <li>Data yang dipakai hanya data akun belajar; SINEVERSE tidak meminta NIK, KTP, atau alamat rumah.</li>
            </ul>
          </>
        ) : (
          <>
            <p>
              Karya <strong>{consent.film_title || 'film pelajar'}</strong> milik{' '}
              <strong>{studentName}</strong> diminta untuk ditayangkan di etalase publik
              SINEVERSE, yang bisa dilihat pengunjung umum.
            </p>
            <ul>
              <li>Izin ini hanya untuk karya tersebut, bukan semua karya anak.</li>
              <li>Pelajar menyatakan semua anak yang muncul/terdengar di karya sudah berizin.</li>
              <li>Anda bisa menarik izin ini kapan pun lewat link yang sama.</li>
            </ul>
          </>
        )}
        <p>
          Baca selengkapnya:{' '}
          <Link to="/kebijakan-perlindungan-anak">Kebijakan Perlindungan Anak</Link> ·{' '}
          <Link to="/panduan-orang-tua">Panduan Orang Tua</Link>
        </p>
      </section>

      {consent.status === 'menunggu' && (
        <section className="section">
          <label className="checkbox-item">
            <input
              type="checkbox"
              checked={agreed}
              onChange={(e) => setAgreed(e.target.checked)}
            />
            <span>
              Saya adalah orang tua/wali {studentName} dan saya memahami ringkasan di atas
              (versi kebijakan {consent.policy_version}).
            </span>
          </label>
          <p style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-primary"
              disabled={busy}
              onClick={() => void decide('disetujui')}
            >
              Saya Setuju
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              disabled={busy}
              onClick={() => void decide('ditolak')}
            >
              Saya Tolak
            </button>
          </p>
          <p className="muted">
            Bila Anda tidak merasa mendaftarkan anak, pilih “Saya Tolak” atau abaikan link
            ini. Jangan teruskan link ini ke orang lain.
          </p>
        </section>
      )}

      {consent.status === 'disetujui' && (
        <section className="section">
          <p className="notice-box">Persetujuan ini sedang berlaku.</p>
          <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => void revoke()}>
            Tarik Persetujuan
          </button>
        </section>
      )}

      {(consent.status === 'ditolak' || consent.status === 'dicabut') && (
        <p className="notice-box">
          Persetujuan ini tidak berlaku. Bila ingin mengaktifkan lagi, pelajar perlu meminta
          link persetujuan baru.
        </p>
      )}
    </div>
  )
}
