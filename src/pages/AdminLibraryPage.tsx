// SINEVERSE — Admin Panel: Pustaka.
// Pustaka untuk saat ini hanya Admin yang membuat (Founder, 19 Des 2026).
// Format baru: judul, kategori, isi detail terstruktur per bab dengan
// gambar contoh tiap bab, PDF Pustaka, dasar hukum dan atribusi.
// Naskah hanya dari sumber legal (public domain, berlisensi, izin
// tertulis, atau tautan resmi) — RLS library_items_admin_all.
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { invalidateCatalogCache, supabase } from '../lib/supabase'
import type { LibraryItem } from '../lib/types'
import PageHeader from '../components/PageHeader'
import EmptyState from '../components/EmptyState'
import { friendlyError } from '../lib/friendlyError'

const LIBRARY_IMAGES_BUCKET = 'library-images'
const LIBRARY_FILES_BUCKET = 'library-files'
// TANPA batas ukuran (Arif, 24 Nov 2026).
const CATEGORIES = ['Glosarium', 'Bacaan', 'Template', 'Naskah']

const CHAPTER_TEMPLATE = [
  '**Definisi tepat.** ',
  '',
  '**Fungsi.** ',
  '',
  '**Contoh adegan pelajar.** ',
  '',
  '**Tips kamera HP.** ',
  '',
  '**Kesalahan umum.** ',
].join('\n')

interface Chapter {
  key: string
  heading: string
  caption: string
  text: string
  imageUrl: string
  imageFile: File | null
  imagePreview: string | null
}

function newChapter(): Chapter {
  return { key: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, heading: '', caption: '', text: '', imageUrl: '', imageFile: null, imagePreview: null }
}

function fileExtension(name: string): string {
  const dot = name.lastIndexOf('.')
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : ''
}

function isVideoName(name: string): boolean {
  return ['mp4', 'webm', 'mov', 'm4v'].includes(fileExtension(name))
}

function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${bytes} B`
}

const hint = { fontWeight: 400, fontSize: '0.85rem', color: '#555' } as const
const chapterBox = {
  border: '1px solid #d9e2ec', borderRadius: 12, padding: '1rem',
  display: 'flex', flexDirection: 'column', gap: '0.9rem', background: '#f5f7fa',
} as const
const rowBtns = { display: 'flex', flexWrap: 'wrap', gap: 8 } as const

export default function AdminLibraryPage() {
  const { user, profile } = useAuth()
  const [items, setItems] = useState<LibraryItem[] | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const [title, setTitle] = useState('')
  const [category, setCategory] = useState('Glosarium')
  const [intro, setIntro] = useState('')
  const [chapters, setChapters] = useState<Chapter[]>([newChapter()])
  const [coverUrl, setCoverUrl] = useState('')
  const [coverFile, setCoverFile] = useState<File | null>(null)
  const [coverPreview, setCoverPreview] = useState<string | null>(null)
  const [pdfFile, setPdfFile] = useState<File | null>(null)
  const [pdfUrl, setPdfUrl] = useState('')
  const [templateFile, setTemplateFile] = useState<File | null>(null)
  const [templateUrl, setTemplateUrl] = useState('')
  const [exampleFile, setExampleFile] = useState<File | null>(null)
  const [exampleUrl, setExampleUrl] = useState('')
  const [examplePdfFile, setExamplePdfFile] = useState<File | null>(null)
  const [examplePdfUrl, setExamplePdfUrl] = useState('')
  const [sourceUrl, setSourceUrl] = useState('')
  const [legalBasis, setLegalBasis] = useState('')
  const [attribution, setAttribution] = useState('Redaksi SINEVERSE')
  const [usageLimits, setUsageLimits] = useState('Untuk pembelajaran pelajar SINEVERSE.')
  const [uploading, setUploading] = useState(false)
  const [query, setQuery] = useState('')
  // Edit item yang sama (213): update baris yang sama, id tidak berubah
  // supaya referensi template/tautan lama tidak putus.
  const [editing, setEditing] = useState<LibraryItem | null>(null)

  async function load() {
    try {
      const { data, error: qErr } = await supabase
        .from('library_items').select('*').order('created_at', { ascending: false })
      if (qErr) throw qErr
      setItems((data ?? []) as LibraryItem[])
    } catch (err) {
      setError(friendlyError(err, 'Gagal memuat Pustaka.'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!user) return
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user])

  function randomId(): string {
    if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
  }

  function sanitizeFileName(name: string): string {
    const base = (name || 'gambar').split(/[\\/]/).pop() || 'gambar'
    return base.replace(/[^a-zA-Z0-9._-]/g, '_')
  }

  async function uploadPublic(bucket: string, file: File): Promise<string> {
    const path = `${randomId()}-${sanitizeFileName(file.name)}`
    const { error: upErr } = await supabase.storage
      .from(bucket).upload(path, file, { upsert: false, contentType: file.type })
    if (upErr) throw upErr
    return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl
  }

  function patchChapter(key: string, patch: Partial<Chapter>) {
    setChapters((cs) => cs.map((c) => (c.key === key ? { ...c, ...patch } : c)))
  }

  function handleChapterImage(key: string, file: File | undefined) {
    if (!file) return
    if (!file.type.startsWith('image/')) { setNotice('Gambar contoh bab harus berupa gambar.'); return }
    const old = chapters.find((c) => c.key === key)?.imagePreview
    if (old) URL.revokeObjectURL(old)
    patchChapter(key, { imageFile: file, imagePreview: URL.createObjectURL(file) })
    setNotice(null)
  }

  function moveChapter(idx: number, dir: -1 | 1) {
    setChapters((cs) => {
      const next = [...cs]
      const j = idx + dir
      if (j < 0 || j >= next.length) return cs
      ;[next[idx], next[j]] = [next[j], next[idx]]
      return next
    })
  }

  async function removeLibraryObject(url: string | null, bucket: string) {
    if (!url || !url.includes(`/${bucket}/`)) return
    const path = url.split(`/${bucket}/`)[1]?.split('?')[0]
    if (!path) return
    try { await supabase.storage.from(bucket).remove([path]) } catch { /* yatim, abaikan */ }
  }

  function parseBody(body: string | null): { intro: string; chapters: Chapter[] } {
    const text = body ?? ''
    const parts = text.split(/^## /m)
    const introText = (parts[0] ?? '').trim()
    const parsed: Chapter[] = parts.slice(1).map((part) => {
      const lines = part.split('\n')
      const heading = (lines[0] ?? '').trim()
      const rest = lines.slice(1).join('\n').trim()
      const img = rest.match(/^!\[([^\]]*)\]\(([^)]+)\)\s*/)
      const chapter = newChapter()
      chapter.heading = heading
      chapter.caption = img ? img[1] : ''
      chapter.imageUrl = img ? img[2] : ''
      chapter.text = (img ? rest.slice(img[0].length) : rest).trim()
      return chapter
    })
    return { intro: introText, chapters: parsed.length ? parsed : [newChapter()] }
  }

  function resetForm() {
    setEditing(null)
    setTitle(''); setCategory('Glosarium'); setIntro(''); setChapters([newChapter()])
    setCoverUrl(''); setCoverFile(null); setCoverPreview(null)
    setPdfFile(null); setPdfUrl(''); setSourceUrl(''); setLegalBasis('')
    setTemplateFile(null); setTemplateUrl(''); setExampleFile(null); setExampleUrl('')
    setExamplePdfFile(null); setExamplePdfUrl('')
    setAttribution('Redaksi SINEVERSE')
    setUsageLimits('Untuk pembelajaran pelajar SINEVERSE.')
  }

  function startEdit(item: LibraryItem) {
    const parsed = parseBody(item.body)
    setEditing(item)
    setTitle(item.title)
    setCategory(item.category ?? 'Glosarium')
    setIntro(parsed.intro)
    setChapters(parsed.chapters)
    setCoverUrl(item.image_url ?? ''); setCoverFile(null); setCoverPreview(null)
    setPdfFile(null); setPdfUrl(item.attachment_url ?? '')
    setTemplateFile(null); setTemplateUrl(item.template_url ?? '')
    setExampleFile(null); setExampleUrl(item.example_url ?? '')
    setExamplePdfFile(null); setExamplePdfUrl(item.example_pdf_url ?? '')
    setSourceUrl(item.source_url ?? '')
    setLegalBasis(item.legal_basis ?? '')
    setAttribution(item.attribution ?? '')
    setUsageLimits(item.usage_limits ?? '')
    setNotice(`Mengedit "${item.title}". ID item tetap sama setelah disimpan.`)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function handleAdd(e: FormEvent) {
    e.preventDefault()
    if (!title.trim()) { setNotice('Judul wajib diisi.'); return }
    if (category === 'Naskah' && !legalBasis.trim()) {
      setNotice('Dasar hukum wajib diisi untuk kategori Naskah.'); return
    }
    const filled = chapters.filter((c) => c.heading.trim() || c.text.trim())
    if (filled.length === 0) { setNotice('Isi minimal satu bab: judul bab dan penjelasan detailnya.'); return }
    for (let i = 0; i < filled.length; i++) {
      const c = filled[i]
      if (!c.heading.trim() || !c.text.trim()) {
        setNotice(`Bab ${i + 1} belum lengkap: judul bab dan isi detail wajib diisi.`); return
      }
      if (!c.imageFile && !c.imageUrl.trim()) {
        setNotice(`Bab ${i + 1} "${c.heading.trim()}" belum ada gambar contoh. Unggah gambar atau tempel tautannya.`); return
      }
    }
    if (pdfFile && fileExtension(pdfFile.name) !== 'pdf') {
      setNotice('File PDF Pustaka harus berformat PDF.'); return
    }
    if (category === 'Template' && !templateFile && !templateUrl.trim()) {
      setNotice('Kategori Template wajib punya dokumen template kosong yang bisa diunduh siswa. Unggah file atau tempel tautannya.'); return
    }
    if (examplePdfFile && fileExtension(examplePdfFile.name) !== 'pdf') {
      setNotice('File contoh PDF harus berformat PDF.'); return
    }

    setUploading(true)
    try {
      let coverToSave: string | null = coverUrl.trim() || null
      if (coverFile) coverToSave = await uploadPublic(LIBRARY_IMAGES_BUCKET, coverFile)

      const chapterUrls: string[] = []
      for (const c of filled) {
        chapterUrls.push(c.imageFile ? await uploadPublic(LIBRARY_IMAGES_BUCKET, c.imageFile) : c.imageUrl.trim())
      }

      let pdfToSave: string | null = pdfUrl.trim() || null
      let pdfNameToSave: string | null = pdfToSave
        ? (editing && pdfToSave === editing.attachment_url ? editing.attachment_name : 'PDF Pustaka SINEVERSE')
        : null
      if (pdfFile) {
        pdfToSave = await uploadPublic(LIBRARY_FILES_BUCKET, pdfFile)
        pdfNameToSave = pdfFile.name
      }

      let templateToSave: string | null = templateUrl.trim() || null
      let templateNameToSave: string | null = templateToSave
        ? (editing && templateToSave === editing.template_url ? editing.template_name : 'Template kosong')
        : null
      if (templateFile) {
        templateToSave = await uploadPublic(LIBRARY_FILES_BUCKET, templateFile)
        templateNameToSave = templateFile.name
      }
      let exampleToSave: string | null = exampleUrl.trim() || null
      let exampleNameToSave: string | null = exampleToSave
        ? (editing && exampleToSave === editing.example_url ? editing.example_name : 'Contoh terisi')
        : null
      if (exampleFile) {
        exampleToSave = await uploadPublic(LIBRARY_FILES_BUCKET, exampleFile)
        exampleNameToSave = exampleFile.name
      }
      let examplePdfToSave: string | null = examplePdfUrl.trim() || null
      let examplePdfNameToSave: string | null = examplePdfToSave
        ? (editing && examplePdfToSave === editing.example_pdf_url ? editing.example_pdf_name : 'Contoh PDF')
        : null
      if (examplePdfFile) {
        examplePdfToSave = await uploadPublic(LIBRARY_FILES_BUCKET, examplePdfFile)
        examplePdfNameToSave = examplePdfFile.name
      }

      const bodyParts: string[] = []
      if (intro.trim()) bodyParts.push(intro.trim())
      filled.forEach((c, i) => {
        bodyParts.push(`## ${c.heading.trim()}`)
        bodyParts.push(`![${c.caption.trim() || c.heading.trim()}](${chapterUrls[i]})`)
        bodyParts.push(c.text.trim())
      })

      const payload = {
        title: title.trim(),
        category,
        body: bodyParts.join('\n\n'),
        source_url: sourceUrl.trim() || null,
        legal_basis: legalBasis.trim() || null,
        attribution: attribution.trim() || null,
        usage_limits: usageLimits.trim() || null,
        image_url: coverToSave,
        attachment_url: pdfToSave,
        attachment_name: pdfNameToSave,
        template_url: templateToSave,
        template_name: templateNameToSave,
        example_url: exampleToSave,
        example_name: exampleNameToSave,
        example_pdf_url: examplePdfToSave,
        example_pdf_name: examplePdfNameToSave,
      }
      if (editing) {
        const { data: rows, error: updErr } = await supabase
          .from('library_items').update(payload).eq('id', editing.id).select('id')
        if (updErr) throw updErr
        if (!rows || rows.length === 0) {
          throw new Error('Item tidak terupdate. Mungkin sudah dihapus atau kamu bukan admin.')
        }
      } else {
        const { error: insErr } = await supabase.from('library_items').insert(payload)
        if (insErr) throw insErr
      }

      invalidateCatalogCache()
      setNotice(editing
        ? `"${title.trim()}" diperbarui di Pustaka. ID item tetap sama.`
        : `"${title.trim()}" ditambahkan ke Pustaka (${filled.length} bab bergambar${pdfToSave ? ', dengan PDF' : ''}).`)
      resetForm()
      await load()
    } catch (err) {
      setNotice(friendlyError(err, 'Gagal menambah materi Pustaka.', { context: true }))
    } finally {
      setUploading(false)
    }
  }

  async function handleDelete(item: LibraryItem) {
    if (!window.confirm(`Hapus "${item.title}" dari Pustaka? Tindakan ini tidak bisa dibatalkan.`)) return
    const { data: rows, error: delErr } = await supabase.from('library_items').delete().eq('id', item.id).select('id')
    if (delErr) { setNotice(friendlyError(delErr, 'Gagal menghapus materi Pustaka.', { context: true })); return }
    if (!rows || rows.length === 0) { setNotice('Item tidak terhapus. Mungkin sudah dihapus sebelumnya.'); return }
    if (editing?.id === item.id) resetForm()
    await removeLibraryObject(item.image_url, LIBRARY_IMAGES_BUCKET)
    await removeLibraryObject(item.attachment_url, LIBRARY_FILES_BUCKET)
    await removeLibraryObject(item.template_url, LIBRARY_FILES_BUCKET)
    await removeLibraryObject(item.example_url, LIBRARY_FILES_BUCKET)
    await removeLibraryObject(item.example_pdf_url, LIBRARY_FILES_BUCKET)
    invalidateCatalogCache()
    setNotice(`"${item.title}" dihapus dari Pustaka.`)
    await load()
  }

  const queryNorm = query.trim().toLowerCase()
  const visibleItems = (items ?? []).filter((it) => queryNorm === '' || it.title.toLowerCase().includes(queryNorm))

  if (profile?.role !== 'admin') {
    return (
      <div className="page">
        <h1>Kelola Pustaka</h1>
        <p className="empty">Halaman ini hanya untuk admin. Pustaka untuk saat ini dibuat oleh Admin.</p>
      </div>
    )
  }

  return (
    <div className="page">
      <PageHeader
        icon="library"
        title="Kelola Pustaka"
        subtitle="Pustaka dibuat oleh Admin. Format: judul, kategori, isi detail per bab dengan gambar contoh, dokumen unduhan template kosong dan contoh terisi, PDF Pustaka, dasar hukum dan atribusi."
      />
      {notice && <p className="notice-box">{notice}</p>}
      {loading && <p className="muted">Memuat Pustaka…</p>}
      {error && <p className="error-box">{error}</p>}

      {!loading && !error && (
        <>
          <section className="section">
            {editing ? <h2>Edit Item Pustaka</h2> : <h2>Buat Item Pustaka Baru</h2>}
            <form className="form" onSubmit={handleAdd}>
              <label>
                1. Judul
                <input value={title} onChange={(e) => setTitle(e.target.value)} required
                  placeholder="Mis. Glosarium: Shot Size — ELS sampai ECU" />
              </label>
              <label>
                2. Kategori
                <select value={category} onChange={(e) => setCategory(e.target.value)}>
                  {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </label>
              <label>
                3. Gambar sampul kartu
                <span style={hint}>Gambar utama yang tampil di kartu Pustaka, rasio lebar, tidak terpotong.</span>
                <input type="file" accept="image/*" onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (!f) return
                  if (!f.type.startsWith('image/')) { setNotice('Sampul harus berupa gambar.'); return }
                  if (coverPreview) URL.revokeObjectURL(coverPreview)
                  setCoverFile(f); setCoverPreview(URL.createObjectURL(f)); setNotice(null)
                }} />
              </label>
              {coverPreview && (
                <img src={coverPreview} alt="Pratinjau sampul"
                  style={{ width: '100%', display: 'block', aspectRatio: '3/2', objectFit: 'cover', borderRadius: 8 }} />
              )}
              <label>
                Tautan gambar sampul (bila tidak unggah file)
                <input value={coverUrl} onChange={(e) => setCoverUrl(e.target.value)} placeholder="https://…" />
              </label>
              <label>
                4. Pembuka
                <span style={hint}>Satu-dua paragraf pengantar sebelum bab pertama.</span>
                <textarea value={intro} onChange={(e) => setIntro(e.target.value)} rows={4}
                  placeholder="Jelaskan materi ini untuk siapa dan apa yang akan dipelajari." />
              </label>

              <div>
                <p style={{ fontWeight: 600, margin: '0 0 0.35rem' }}>5. Isi detail per bab</p>
                <p style={hint}>Setiap bab wajib punya judul, gambar contoh yang sesuai isi, dan penjelasan detail. Pakai tombol pola isi agar strukturnya sama: definisi, fungsi, contoh adegan pelajar, tips kamera HP, kesalahan umum.</p>
              </div>
              {chapters.map((c, idx) => (
                <fieldset key={c.key} style={chapterBox}>
                  <legend style={{ fontWeight: 700, color: '#172438' }}>Bab {idx + 1}</legend>
                  <label>
                    Judul bab
                    <input value={c.heading} onChange={(e) => patchChapter(c.key, { heading: e.target.value })}
                      placeholder="Mis. Extreme Long Shot (ELS)" />
                  </label>
                  <label>
                    Gambar contoh bab ini
                    <input type="file" accept="image/*" onChange={(e) => handleChapterImage(c.key, e.target.files?.[0])} />
                  </label>
                  {c.imagePreview && (
                    <img src={c.imagePreview} alt={`Pratinjau gambar bab ${idx + 1}`}
                      style={{ width: '100%', display: 'block', aspectRatio: '3/2', objectFit: 'cover', borderRadius: 8 }} />
                  )}
                  <label>
                    Tautan gambar contoh (bila tidak unggah file)
                    <input value={c.imageUrl} onChange={(e) => patchChapter(c.key, { imageUrl: e.target.value })} placeholder="https://…" />
                  </label>
                  <label>
                    Keterangan gambar
                    <input value={c.caption} onChange={(e) => patchChapter(c.key, { caption: e.target.value })}
                      placeholder="Mis. Tokoh tampak sangat kecil di lapangan sekolah" />
                  </label>
                  <label>
                    Isi detail bab
                    <textarea value={c.text} onChange={(e) => patchChapter(c.key, { text: e.target.value })} rows={9}
                      placeholder="Penjelasan detail, bukan ringkasan. Pisahkan paragraf dengan baris kosong." />
                  </label>
                  <div style={rowBtns}>
                    <button type="button" className="btn btn-ghost btn-small"
                      onClick={() => patchChapter(c.key, { text: c.text.trim() ? `${c.text.trim()}\n\n${CHAPTER_TEMPLATE}` : CHAPTER_TEMPLATE })}>
                      Isi pola penjelasan
                    </button>
                    <button type="button" className="btn btn-ghost btn-small" disabled={idx === 0}
                      onClick={() => moveChapter(idx, -1)}>Naik</button>
                    <button type="button" className="btn btn-ghost btn-small" disabled={idx === chapters.length - 1}
                      onClick={() => moveChapter(idx, 1)}>Turun</button>
                    {chapters.length > 1 && (
                      <button type="button" className="btn btn-ghost btn-small"
                        onClick={() => setChapters((cs) => cs.filter((x) => x.key !== c.key))}>
                        Hapus bab
                      </button>
                    )}
                  </div>
                </fieldset>
              ))}
              <button type="button" className="btn btn-ghost" onClick={() => setChapters((cs) => [...cs, newChapter()])}>
                + Tambah bab
              </button>

              <div>
                <p style={{ fontWeight: 600, margin: '0 0 0.35rem' }}>6. Dokumen unduhan template</p>
                <p style={hint}>Untuk kategori Template: template kosong wajib ada agar siswa bisa mengunduh dan mengisi untuk produksinya. Contoh terisi dan contoh PDF memberi gambaran pengisian. Tombol unduh tampil di halaman detail.</p>
              </div>
              <label>
                Template kosong (XLSX/DOCX berkop SINEVERSE{category === 'Template' ? ', wajib untuk Template' : ''})
                <input type="file" accept=".xlsx,.xls,.docx,.doc,.pdf" onChange={(e) => setTemplateFile(e.target.files?.[0] ?? null)} />
              </label>
              {templateFile && <p className="muted">Template kosong dipilih: {templateFile.name} ({formatFileSize(templateFile.size)})</p>}
              <label>
                Tautan template kosong (bila tidak unggah file)
                <input value={templateUrl} onChange={(e) => setTemplateUrl(e.target.value)} placeholder="https://… (tautan unduh langsung)" />
              </label>
              <label>
                Contoh terisi (file yang sama, sudah diisi contoh)
                <input type="file" accept=".xlsx,.xls,.docx,.doc,.pdf" onChange={(e) => setExampleFile(e.target.files?.[0] ?? null)} />
              </label>
              {exampleFile && <p className="muted">Contoh terisi dipilih: {exampleFile.name} ({formatFileSize(exampleFile.size)})</p>}
              <label>
                Tautan contoh terisi (bila tidak unggah file)
                <input value={exampleUrl} onChange={(e) => setExampleUrl(e.target.value)} placeholder="https://… (tautan unduh langsung)" />
              </label>
              <label>
                Contoh PDF (PDF dari contoh terisi, mudah dibaca di HP)
                <input type="file" accept="application/pdf,.pdf" onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (!f) return
                  if (fileExtension(f.name) !== 'pdf') { setNotice('File contoh PDF harus berformat PDF.'); return }
                  setExamplePdfFile(f); setNotice(null)
                }} />
              </label>
              {examplePdfFile && <p className="muted">Contoh PDF dipilih: {examplePdfFile.name} ({formatFileSize(examplePdfFile.size)})</p>}
              <label>
                Tautan contoh PDF (bila tidak unggah file)
                <input value={examplePdfUrl} onChange={(e) => setExamplePdfUrl(e.target.value)} placeholder="https://… (tautan unduh langsung)" />
              </label>

              <label>
                PDF Pustaka
                <span style={hint}>Kop atas PUSTAKA SINEVERSE. Tombol Unduh PDF Pustaka tampil di halaman detail.</span>
                <input type="file" accept="application/pdf,.pdf" onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (!f) return
                  if (fileExtension(f.name) !== 'pdf') { setNotice('File PDF Pustaka harus berformat PDF.'); return }
                  setPdfFile(f); setNotice(null)
                }} />
              </label>
              {pdfFile && (
                <p className="muted">
                  PDF dipilih: {pdfFile.name} ({formatFileSize(pdfFile.size)}){' '}
                  <button type="button" className="btn btn-ghost btn-small" onClick={() => setPdfFile(null)}>Hapus PDF pilihan</button>
                </p>
              )}
              <label>
                Tautan PDF (bila tidak unggah file)
                <input value={pdfUrl} onChange={(e) => setPdfUrl(e.target.value)} placeholder="https://… (tautan unduh PDF)" />
              </label>

              <label>
                7. Dasar hukum{category === 'Naskah' ? ' (wajib untuk Naskah)' : ''}
                <input value={legalBasis} onChange={(e) => setLegalBasis(e.target.value)}
                  placeholder="Mis. Materi asli SINEVERSE, Public domain, Berlisensi, Izin tertulis" />
              </label>
              <label>
                8. Atribusi / penulis
                <input value={attribution} onChange={(e) => setAttribution(e.target.value)} placeholder="Mis. Redaksi SINEVERSE" />
              </label>
              <label>
                9. Batas penggunaan
                <input value={usageLimits} onChange={(e) => setUsageLimits(e.target.value)}
                  placeholder="Mis. Untuk pembelajaran pelajar SINEVERSE" />
              </label>
              <label>
                Tautan sumber resmi (opsional)
                <input value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} placeholder="https://…" />
              </label>
              <button type="submit" className="btn btn-primary" disabled={uploading} style={{ width: '100%', padding: '0.85rem' }}>
                {uploading ? 'Mengunggah gambar dan PDF…' : editing ? 'Simpan Perubahan (ID tetap sama)' : 'Terbitkan ke Pustaka'}
              </button>
              {editing && (
                <button type="button" className="btn btn-ghost" disabled={uploading}
                  onClick={() => { resetForm(); setNotice('Edit dibatalkan.') }}
                  style={{ width: '100%', padding: '0.85rem' }}>
                  Batal Edit
                </button>
              )}
            </form>
          </section>

          <section className="section">
            <h2>Semua Item ({visibleItems.length}{queryNorm !== '' ? ` dari ${items?.length ?? 0}` : ''})</h2>
            <form className="form" onSubmit={(e) => e.preventDefault()}>
              <label>
                Cari judul
                <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Ketik kata kunci…" />
              </label>
            </form>
            {!items || items.length === 0 ? (
              <EmptyState message="Pustaka masih kosong. Buat item pertama lewat formulir di atas." />
            ) : visibleItems.length === 0 ? (
              <p className="empty">Tidak ada item yang cocok dengan pencarian “{query.trim()}”.</p>
            ) : (
              <ul className="course-list">
                {visibleItems.map((it) => (
                  <li key={it.id} className="course-card">
                    {it.image_url ? (
                      <img src={it.image_url} alt=""
                        onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none' }}
                        style={{ width: '100%', display: 'block', aspectRatio: '3/2', objectFit: 'cover' }} />
                    ) : null}
                    <div className="course-card-body">
                      <p className="muted">{it.category ?? 'Tanpa kategori'}{it.legal_basis ? ` · ${it.legal_basis}` : ''}</p>
                      <h3><Link to={`/pustaka/${it.id}`}>{it.title}</Link></h3>
                      {it.attribution && <p className="muted">Atribusi: {it.attribution}</p>}
                      {it.attachment_url && (
                        <p className="muted">
                          {isVideoName(it.attachment_name ?? '') ? 'Video' : 'PDF'}:{' '}
                          <a href={it.attachment_url} target="_blank" rel="noreferrer">{it.attachment_name ?? 'Unduh PDF Pustaka'}</a>
                        </p>
                      )}
                      {it.template_url && (
                        <p className="muted">
                          Template kosong: <a href={it.template_url} target="_blank" rel="noreferrer">{it.template_name ?? 'Unduh'}</a>
                          {it.example_url && <> · Contoh terisi: <a href={it.example_url} target="_blank" rel="noreferrer">{it.example_name ?? 'Unduh'}</a></>}
                          {it.example_pdf_url && <> · Contoh PDF: <a href={it.example_pdf_url} target="_blank" rel="noreferrer">{it.example_pdf_name ?? 'Unduh'}</a></>}
                        </p>
                      )}
                      <p style={rowBtns}>
                        <button type="button" className="btn btn-ghost btn-small"
                          onClick={() => startEdit(it)}>
                          Edit
                        </button>
                        <button type="button" className="btn btn-ghost btn-small"
                          onClick={() => void handleDelete(it)}>
                          Hapus
                        </button>
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  )
}
