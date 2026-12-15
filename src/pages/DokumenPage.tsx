import { useEffect, useState } from 'react'
import { DOKUMEN16 } from '../lib/dokumen16'
import { supabase } from '../lib/supabase'

// Dokumen internal tinggal di bucket PRIVAT 'dokumen-internal'
// (folder founder/ dan admin/). Halaman ini hanya meminta signed URL
// berumur pendek; RLS storage yang memutuskan siapa boleh membaca apa:
// folder founder hanya role founder, folder admin hanya role admin.
// Isi PDF tidak pernah masuk bundle JavaScript publik.
const BUCKET = 'dokumen-internal'
const SIGNED_SECONDS = 600

export default function DokumenPage({ role }: { role: 'founder' | 'admin' }) {
  const docs = DOKUMEN16[role]
  const [active, setActive] = useState(0)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [pageUrls, setPageUrls] = useState<string[]>([])
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const doc = docs[active]

  useEffect(() => {
    let cancelled = false
    setPreviewUrl(null)
    setPageUrls([])
    setDownloadUrl(null)
    setError(null)
    const path = `${role}/${doc.file}`
    void (async () => {
      const [preview, download] = await Promise.all([
        supabase.storage.from(BUCKET).createSignedUrl(path, SIGNED_SECONDS),
        supabase.storage
          .from(BUCKET)
          .createSignedUrl(path, SIGNED_SECONDS, { download: doc.file }),
      ])
      if (cancelled) return
      if (preview.error || !preview.data?.signedUrl) {
        setError('Dokumen tidak bisa dibuka saat ini. Coba lagi sebentar lagi.')
        return
      }
      setPreviewUrl(preview.data.signedUrl)
      const base = doc.file.replace(/\.pdf$/, '')
      const pages = await Promise.all([1, 2].map((n) =>
        supabase.storage.from(BUCKET).createSignedUrl(`${role}/${base}-p${n}.png`, SIGNED_SECONDS)))
      if (!cancelled) setPageUrls(pages.flatMap((p) => p.data?.signedUrl ? [p.data.signedUrl] : []))
      setDownloadUrl(download.data?.signedUrl ?? preview.data.signedUrl)
    })()
    return () => {
      cancelled = true
    }
  }, [role, doc.file])

  return (
    <div className="page">
      <h1>Dokumen {role === 'founder' ? 'Founder' : 'Admin'}</h1>
      <p className="muted">
        Dokumen resmi SINEVERSE untuk akun {role === 'founder' ? 'Founder' : 'Admin'}.
        Pilih dokumen untuk preview, lalu unduh bila perlu.
      </p>
      <div style={{ display: 'grid', gap: 12 }}>
        {docs.map((d, i) => (
          <button
            key={d.file}
            type="button"
            className={i === active ? 'btn btn-primary' : 'btn'}
            onClick={() => setActive(i)}
            style={{ textAlign: 'left' }}
          >
            {d.no}. {d.title}
          </button>
        ))}
      </div>
      <h2 style={{ marginTop: 24 }}>Preview: {doc.title}</h2>
      {error ? <p className="muted">{error}</p> : null}
      {!error && !previewUrl ? <p className="muted">Memuat dokumen…</p> : null}
      {previewUrl ? (
        <>
          {pageUrls.length ? pageUrls.map((u, i) => (
            <img key={u} src={u} alt={`${doc.title} halaman ${i + 1}`} style={{ width: '100%', border: '1px solid #d7dee8', borderRadius: 12, marginBottom: 12, background: '#fff' }} />
          )) : <p className="muted">Memuat preview…</p>}
          <p style={{ marginTop: 12, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <a className="btn" href={previewUrl} target="_blank" rel="noreferrer">
              Buka penuh
            </a>
            {downloadUrl ? (
              <a className="btn btn-primary" href={downloadUrl}>
                Download {doc.title}
              </a>
            ) : null}
          </p>
        </>
      ) : null}
    </div>
  )
}
