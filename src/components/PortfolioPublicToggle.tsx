// Sakelar tampil/sembunyi portofolio publik siswa (migrasi 221).
// Default sembunyi; siswa sendiri yang memilih tampil. Sineas Cilik:
// nama depan saja, tanpa sekolah/foto, dan hanya setelah persetujuan
// orang tua disetujui (ditegakkan server di set_my_portfolio_public).
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'

export default function PortfolioPublicToggle() {
  const { user, profile } = useAuth()
  const [isPublic, setIsPublic] = useState<boolean | null>(null)
  const [slug, setSlug] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    if (!user) return
    let cancelled = false
    void supabase
      .from('profiles')
      .select('portfolio_public,portfolio_slug')
      .eq('id', user.id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (cancelled) return
        if (error || !data) {
          setIsPublic(false)
          return
        }
        const row = data as { portfolio_public: boolean | null; portfolio_slug: string | null }
        setIsPublic(row.portfolio_public === true)
        setSlug(row.portfolio_slug)
      })
    return () => {
      cancelled = true
    }
  }, [user])

  if (!user || profile?.role !== 'siswa') return null
  const isSmp = profile?.jenjang === 'smp'

  async function toggle(next: boolean) {
    setBusy(true)
    setMsg(null)
    setErr(null)
    const { data, error } = await supabase.rpc('set_my_portfolio_public', { p_public: next })
    setBusy(false)
    if (error) {
      setErr(error.message || 'Gagal menyimpan. Coba lagi.')
      return
    }
    const row = data as { portfolio_public: boolean; portfolio_slug: string }
    setIsPublic(row.portfolio_public)
    setSlug(row.portfolio_slug)
    setMsg(next ? 'Portofolio publik tampil.' : 'Portofolio publik disembunyikan.')
  }

  const publicUrl = slug ? `${window.location.origin}${window.location.pathname}#/portofolio/${slug}` : null

  return (
    <section className="section profile-card" aria-label="Portofolio publik">
      <div className="profile-card-head">
        <h2>Portofolio Publik</h2>
        <span className={`profile-status-pill ${isPublic ? 'is-ok' : 'is-wait'}`}>
          {isPublic === null ? 'Memuat…' : isPublic ? 'Tampil' : 'Sembunyi'}
        </span>
      </div>
      <p className="profile-card-text">
        {isSmp
          ? 'Halaman karya, sertifikat, dan badge dengan nama depan saja, tanpa sekolah dan foto. Tampil hanya setelah persetujuan orang tua disetujui.'
          : 'Halaman karya, sertifikat QR, dan pencapaianmu yang bisa dibagikan. Kamu bisa menyembunyikannya kapan saja.'}
      </p>
      {err && <p className="error-box">{err}</p>}
      {msg && <p className="notice-box">{msg}</p>}
      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.75rem' }}>
        <button
          type="button"
          className="btn btn-primary"
          disabled={busy || isPublic === null}
          onClick={() => void toggle(!isPublic)}
        >
          {busy ? 'Menyimpan…' : isPublic ? 'Sembunyikan Portofolio' : 'Tampilkan Portofolio'}
        </button>
        {isPublic && slug && (
          <>
            <Link to={`/portofolio/${slug}`} className="btn btn-ghost">Lihat Portofolio Saya</Link>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                if (publicUrl) void navigator.clipboard?.writeText(publicUrl)
                setMsg('Tautan portofolio disalin.')
              }}
            >
              Salin Tautan
            </button>
          </>
        )}
      </div>
      {isPublic && publicUrl && (
        <p className="muted" style={{ marginTop: '0.5rem', fontSize: '0.85rem', wordBreak: 'break-all' }}>{publicUrl}</p>
      )}
    </section>
  )
}
