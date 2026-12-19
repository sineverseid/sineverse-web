import { useEffect, useRef, useState } from 'react'

// Preview PDF dokumen upload mandiri: halaman dirender jadi canvas di
// browser memakai pdf.js dari signed URL berumur pendek. Bukan iframe
// PDF (blank/hitam di HP). pdf.js + worker di-lazy-load hanya saat
// preview PDF dibuka, worker di-bundle lokal (tanpa CDN eksternal).
// Signed URL tidak pernah di-log.

// pdfjs-dist v6 memakai Map.getOrInsertComputed (Chrome baru); browser
// HP lama belum punya, render gagal diam-diam. Polyfill kecil ini
// dipasang sebelum pdf.js dimuat.
function installMapPolyfill() {
  const proto = Map.prototype as unknown as Record<string, unknown>
  if (typeof proto.getOrInsertComputed !== 'function') {
    proto.getOrInsertComputed = function (this: Map<unknown, unknown>, key: unknown, compute: (k: unknown) => unknown) {
      if (!this.has(key)) this.set(key, compute(key))
      return this.get(key)
    }
  }
  const weak = WeakMap.prototype as unknown as Record<string, unknown>
  if (typeof weak.getOrInsertComputed !== 'function') {
    weak.getOrInsertComputed = function (this: WeakMap<object, unknown>, key: object, compute: (k: object) => unknown) {
      if (!this.has(key)) this.set(key, compute(key))
      return this.get(key)
    }
  }
}

type PdfDoc = {
  numPages: number
  getPage: (n: number) => Promise<{
    getViewport: (p: { scale: number }) => { width: number; height: number }
    render: (p: {
      canvas: HTMLCanvasElement
      canvasContext: CanvasRenderingContext2D
      viewport: { width: number; height: number }
    }) => { promise: Promise<void>; cancel: () => void }
  }>
  // pdfjs-dist v6: dokumen tidak punya destroy() (itu milik
  // loadingTask); cleanup dijaga typeof supaya unmount preview
  // (mis. pindah langkah akordeon) tidak melempar TypeError.
  destroy?: () => Promise<void>
}

export default function PdfPreview({ url, title }: { url: string; title: string }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const wrapRef = useRef<HTMLDivElement | null>(null)
  const docRef = useRef<PdfDoc | null>(null)
  const [page, setPage] = useState(1)
  const [numPages, setNumPages] = useState(0)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [rendered, setRendered] = useState(false)

  useEffect(() => {
    let cancelled = false
    setStatus('loading')
    setRendered(false)
    setPage(1)
    setNumPages(0)
    void (async () => {
      try {
        installMapPolyfill()
        const [pdfjs, worker] = await Promise.all([
          import('pdfjs-dist'),
          import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
        ])
        pdfjs.GlobalWorkerOptions.workerSrc = worker.default
        const res = await fetch(url)
        if (!res.ok) throw new Error('fetch failed')
        const data = await res.arrayBuffer()
        const doc = (await pdfjs.getDocument({ data }).promise) as unknown as PdfDoc
        if (cancelled) {
          void doc.destroy?.()
          return
        }
        docRef.current = doc
        setNumPages(doc.numPages)
        setStatus('ready')
      } catch {
        if (!cancelled) setStatus('error')
      }
    })()
    return () => {
      cancelled = true
      const doc = docRef.current
      docRef.current = null
      if (doc) void doc.destroy?.()
    }
  }, [url])

  useEffect(() => {
    if (status !== 'ready' || !docRef.current || !canvasRef.current) return
    let cancelled = false
    let task: { promise: Promise<void>; cancel: () => void } | null = null
    void (async () => {
      try {
        const pdfPage = await docRef.current!.getPage(page)
        if (cancelled || !canvasRef.current) return
        const wrapWidth = wrapRef.current?.clientWidth || 360
        const base = pdfPage.getViewport({ scale: 1 })
        const dpr = Math.min(window.devicePixelRatio || 1, 2)
        const scale = Math.min((wrapWidth / base.width) * dpr, 3)
        const viewport = pdfPage.getViewport({ scale })
        const canvas = canvasRef.current
        canvas.width = Math.floor(viewport.width)
        canvas.height = Math.floor(viewport.height)
        const canvasContext = canvas.getContext('2d')
        if (!canvasContext) throw new Error('canvas context unavailable')
        task = pdfPage.render({ canvas, canvasContext, viewport })
        await task.promise
        if (!cancelled) setRendered(true)
      } catch (err) {
        // Render dibatalkan saat ganti halaman/dokumen bukan error user.
        if (!cancelled) {
          console.error('[SINEVERSE] Preview PDF gagal dirender:', err)
          setStatus('error')
        }
      }
    })()
    return () => {
      cancelled = true
      task?.cancel()
    }
  }, [status, page, numPages])

  if (status === 'error') {
    return (
      <p className="muted">
        Preview PDF tidak bisa dimuat di browser ini. Tekan Buka penuh atau Download untuk melihat dokumen.
      </p>
    )
  }

  return (
    <div ref={wrapRef}>
      {status === 'loading' || !rendered ? <p className="muted">Memuat preview PDF…</p> : null}
      <canvas
        ref={canvasRef}
        aria-label={`${title} halaman ${page}`}
        style={{
          width: '100%',
          height: 'auto',
          display: status === 'ready' ? 'block' : 'none',
          border: '1px solid #d7dee8',
          borderRadius: 12,
          background: '#fff',
          boxSizing: 'border-box',
        }}
      />
      {status === 'ready' && numPages > 1 ? (
        <p style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginTop: 10 }}>
          <button type="button" className="btn" disabled={page <= 1} onClick={() => { setRendered(false); setPage((p) => Math.max(1, p - 1)) }}>
            Sebelumnya
          </button>
          <span className="muted">Halaman {page} dari {numPages}</span>
          <button type="button" className="btn" disabled={page >= numPages} onClick={() => { setRendered(false); setPage((p) => Math.min(numPages, p + 1)) }}>
            Berikutnya
          </button>
        </p>
      ) : status === 'ready' && numPages === 1 ? (
        <p className="muted" style={{ marginTop: 10 }}>Halaman 1 dari 1</p>
      ) : null}
    </div>
  )
}
