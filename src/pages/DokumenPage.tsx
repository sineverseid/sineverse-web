import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

// Preview PDF upload mandiri dirender pdf.js di browser (lazy chunk,
// hanya dimuat saat preview PDF dibuka). Dokumen statis tetap memakai
// preview gambar halaman yang sudah ada.
const PdfPreview = lazy(() => import('../components/PdfPreview'))

// Dokumen internal tinggal di bucket PRIVAT 'dokumen-internal'
// (folder founder/ dan admin/). Halaman ini hanya meminta signed URL
// berumur pendek; RLS storage yang memutuskan siapa boleh membaca apa:
// folder founder hanya role founder, folder admin hanya role admin.
// Isi PDF tidak pernah masuk bundle JavaScript publik.
//
// Upload mandiri (Founder saja): file diunggah plain INSERT ke
// founder/upload-<timestamp>-<slug>.<ext> (tanpa upsert; UPDATE
// storage.objects gagal untuk authenticated). Judul disimpan di
// nama file sesudah penanda 'upload-' dan daftar digabung dari
// storage list, jadi tidak perlu tabel baru.
const BUCKET = 'dokumen-internal'
const SIGNED_SECONDS = 600

type DocEntry = { no: string; title: string; file: string }

function slugify(text: string) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'dokumen'
}

function titleFromUpload(file: string) {
  const base = file.replace(/\.[^.]+$/, '').replace(/^upload-\d+-/, '')
  return base.split('-').filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join(' ') || file
}

export default function DokumenPage({ role }: { role: 'founder' | 'admin' }) {
  const [docs, setDocs] = useState<DocEntry[]>([])
  const [active, setActive] = useState(0)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [pageUrls, setPageUrls] = useState<string[]>([])
  const [previewKind, setPreviewKind] = useState<'image' | 'static' | 'pdf' | null>(null)
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [uploadTitle, setUploadTitle] = useState('')
  const [uploadFile, setUploadFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)
  const [uploadMsg, setUploadMsg] = useState<string | null>(null)
  const [listError, setListError] = useState<string | null>(null)
  const [listLoaded, setListLoaded] = useState(false)
  const doc = docs[Math.min(active, docs.length - 1)] ?? { no: '01', title: 'Memuat…', file: '' }

  // P5 (migrasi 149): daftar dibaca dari metadata internal_documents +
  // isi storage — dokumen baru cukup unggah, tanpa deploy.
  const refreshUploads = useCallback(async () => {
    const [{ data: meta, error: metaError }, { data: files, error: filesError }] = await Promise.all([
      supabase.from('internal_documents')
        .select('title, file_name, sort_order, created_at')
        .eq('scope', role)
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: true }),
      supabase.storage.from(BUCKET)
        .list(role, { limit: 200, sortBy: { column: 'created_at', order: 'asc' } }),
    ])
    const byFile = new Map<string, DocEntry>()
    for (const m of meta ?? []) {
      byFile.set(m.file_name, { no: '', title: m.title, file: m.file_name })
    }
    for (const f of files ?? []) {
      if (/-p[12]\.png$/.test(f.name) || byFile.has(f.name)) continue
      byFile.set(f.name, { no: '', title: titleFromUpload(f.name), file: f.name })
    }
    const list = [...byFile.values()].map((d, i) => ({
      ...d, no: String(i + 1).padStart(2, '0'),
    }))
    setDocs(list)
    setListLoaded(true)
    // Gagal baca (mis. izin storage) jangan tampil sebagai "Memuat…" abadi.
    setListError(metaError && filesError
      ? 'Daftar dokumen gagal dimuat. Periksa izin akses dokumen, lalu muat ulang halaman.'
      : null)
  }, [role])

  useEffect(() => { void refreshUploads() }, [refreshUploads])

  useEffect(() => {
    let cancelled = false
    setPreviewUrl(null)
    setPageUrls([])
    setPreviewKind(null)
    setDownloadUrl(null)
    setError(null)
    if (!doc.file) return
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
      if (/\.(png|jpe?g|webp)$/i.test(doc.file)) {
        setPageUrls([preview.data.signedUrl])
        setPreviewKind('image')
      } else if (doc.file.startsWith('upload-')) {
        // PDF upload mandiri tidak punya gambar halaman statis:
        // render langsung dengan pdf.js dari signed URL.
        setPreviewKind('pdf')
      } else {
        const base = doc.file.replace(/\.pdf$/, '')
        const pages = await Promise.all([1, 2].map((n) =>
          supabase.storage.from(BUCKET).createSignedUrl(`${role}/${base}-p${n}.png`, SIGNED_SECONDS)))
        if (!cancelled) {
          const urls = pages.flatMap((p) => p.data?.signedUrl ? [p.data.signedUrl] : [])
          setPageUrls(urls)
          // Dokumen statis tanpa gambar halaman pun tetap bisa preview.
          setPreviewKind(urls.length ? 'static' : 'pdf')
        }
      }
      setDownloadUrl(download.data?.signedUrl ?? preview.data.signedUrl)
    })()
    return () => {
      cancelled = true
    }
  }, [role, doc.file])

  async function handleUpload() {
    if (!uploadFile || uploading) return
    const ext = (uploadFile.name.split('.').pop() || '').toLowerCase()
    const allowed: Record<string, string[]> = {
      pdf: ['application/pdf'],
      png: ['image/png'],
      jpg: ['image/jpeg'],
      jpeg: ['image/jpeg'],
      webp: ['image/webp'],
    }
    if (!allowed[ext] || (uploadFile.type && !allowed[ext].includes(uploadFile.type))) {
      setUploadMsg('File harus PDF atau gambar (PNG/JPG/WebP).')
      return
    }
    if (uploadFile.size > 25 * 1024 * 1024) {
      setUploadMsg('File terlalu besar (maksimal 25 MB).')
      return
    }
    setUploading(true)
    setUploadMsg(null)
    const title = uploadTitle.trim() || uploadFile.name.replace(/\.[^.]+$/, '')
    const filename = `upload-${Date.now()}-${slugify(title)}.${ext}`
    const { error: upError } = await supabase.storage
      .from(BUCKET)
      .upload(`${role}/${filename}`, uploadFile, { upsert: false })
    let metaError: { message: string } | null = null
    if (!upError) {
      const { data: auth } = await supabase.auth.getUser()
      const res = await supabase.from('internal_documents').insert({
        scope: role, title, file_name: filename,
        uploaded_by: auth.user?.id ?? null,
      })
      metaError = res.error
    }
    setUploading(false)
    if (upError) {
      setUploadMsg(`Upload gagal: ${upError.message}`)
      return
    }
    setUploadTitle('')
    setUploadFile(null)
    setUploadMsg(metaError
      ? 'File terupload dan masuk daftar, tetapi judul resmi gagal disimpan; judul tampil dari nama file.'
      : 'Dokumen berhasil diupload dan masuk daftar di bawah.')
    await refreshUploads()
  }

  return (
    <div className="page">
      <h1>Dokumen {role === 'founder' ? 'Founder' : 'Admin'}</h1>
      <p className="muted">
        Dokumen resmi SINEVERSE untuk akun {role === 'founder' ? 'Founder' : 'Admin'}.
        Pilih dokumen untuk preview, lalu unduh bila perlu.
      </p>
      <div style={{ border: '1px solid #d7dee8', borderRadius: 12, padding: 16, marginBottom: 16, background: '#fff' }}>
          <h2 style={{ marginTop: 0 }}>Upload Dokumen</h2>
          <p className="muted">Upload PDF atau gambar langsung dari sini. Dokumen tersimpan privat dan langsung muncul di daftar tanpa deploy.</p>
          <label style={{ display: 'block', marginBottom: 10 }}>
            Judul dokumen
            <input
              type="text"
              value={uploadTitle}
              onChange={(e) => setUploadTitle(e.target.value)}
              placeholder="Contoh: Surat Pencatatan Ciptaan Logo"
              style={{ display: 'block', width: '100%', marginTop: 6, padding: '10px 12px', borderRadius: 8, border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
            />
          </label>
          <label style={{ display: 'block', marginBottom: 12 }}>
            File dokumen (PDF/gambar)
            <input
              type="file"
              accept="application/pdf,image/png,image/jpeg,image/webp"
              onChange={(e) => setUploadFile(e.target.files?.[0] ?? null)}
              style={{ display: 'block', width: '100%', marginTop: 6 }}
            />
          </label>
          <button type="button" className="btn btn-primary" disabled={!uploadFile || uploading} onClick={() => void handleUpload()}>
            {uploading ? 'Mengupload…' : 'Upload Dokumen'}
          </button>
          {uploadMsg ? <p className="muted" style={{ marginTop: 10 }}>{uploadMsg}</p> : null}
      </div>
      {listError ? <p className="muted" role="alert">{listError}</p> : null}
      {listLoaded && !listError && docs.length === 0 ? <p className="muted">Belum ada dokumen di daftar ini.</p> : null}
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
      {docs.length > 0 ? <h2 style={{ marginTop: 24 }}>Preview: {doc.title}</h2> : null}
      {error ? <p className="muted">{error}</p> : null}
      {docs.length > 0 && !error && !previewUrl ? <p className="muted">Memuat dokumen…</p> : null}
      {previewUrl ? (
        <>
          {previewKind === 'pdf' ? (
            <Suspense fallback={<p className="muted">Memuat preview PDF…</p>}>
              <PdfPreview url={previewUrl} title={doc.title} />
            </Suspense>
          ) : pageUrls.length ? pageUrls.map((u, i) => (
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
