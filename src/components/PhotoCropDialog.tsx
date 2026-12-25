// SINEVERSE — Layar memposisikan foto profil (geser + perbesar/perkecil
// dalam bingkai lingkaran). Dipakai bersama: ganti foto di Profil/Edit
// Profil (ProfilePhotoUpload) dan pilih foto di pendaftaran siswa +
// mentor sukarelawan (RegisterPage). Foto hasil crop persegi 512px JPEG
// dikembalikan lewat onSave sebagai Blob + data URL; pemanggil yang
// memutuskan diunggah sekarang atau dititipkan.
import { useEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'

const FRAME = 260
const OUT = 512

export interface CroppedPhoto {
  blob: Blob
  dataUrl: string
}

interface Props {
  /** Sumber gambar asli (object URL atau data URL). */
  src: string
  busy?: boolean
  saveLabel?: string
  onCancel: () => void
  onSave: (photo: CroppedPhoto) => void | Promise<void>
  onError?: (message: string) => void
}

export default function PhotoCropDialog({
  src,
  busy = false,
  saveLabel = 'Simpan Foto',
  onCancel,
  onSave,
  onError,
}: Props) {
  const [nat, setNat] = useState({ w: 0, h: 0 })
  const [zoom, setZoom] = useState(1)
  const [pos, setPos] = useState({ x: 0, y: 0 })
  const drag = useRef<{ px: number; py: number; x: number; y: number } | null>(null)
  const imgRef = useRef<HTMLImageElement | null>(null)

  useEffect(() => {
    let alive = true
    const img = new Image()
    img.onload = () => {
      if (!alive) return
      imgRef.current = img
      setNat({ w: img.naturalWidth, h: img.naturalHeight })
      setZoom(1)
      setPos({ x: 0, y: 0 })
    }
    img.onerror = () => {
      if (alive) onError?.('Tidak dapat membaca file foto.')
    }
    img.src = src
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src])

  const base = nat.w ? Math.max(FRAME / nat.w, FRAME / nat.h) : 1
  const scale = base * zoom
  const dispW = nat.w * scale
  const dispH = nat.h * scale

  function clamp(x: number, y: number, z = zoom) {
    const sc = base * z
    const maxX = Math.max(0, (nat.w * sc - FRAME) / 2)
    const maxY = Math.max(0, (nat.h * sc - FRAME) / 2)
    return {
      x: Math.min(maxX, Math.max(-maxX, x)),
      y: Math.min(maxY, Math.max(-maxY, y)),
    }
  }

  function onPointerDown(e: ReactPointerEvent) {
    drag.current = { px: e.clientX, py: e.clientY, x: pos.x, y: pos.y }
    ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
  }
  function onPointerMove(e: ReactPointerEvent) {
    if (!drag.current) return
    setPos(
      clamp(
        drag.current.x + (e.clientX - drag.current.px),
        drag.current.y + (e.clientY - drag.current.py),
      ),
    )
  }
  function onPointerUp() {
    drag.current = null
  }

  async function save() {
    const img = imgRef.current
    if (!img || busy) return
    try {
      const side = FRAME / scale
      const sx = nat.w / 2 - side / 2 - pos.x / scale
      const sy = nat.h / 2 - side / 2 - pos.y / scale
      const canvas = document.createElement('canvas')
      canvas.width = OUT
      canvas.height = OUT
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error('Canvas tidak didukung di browser ini.')
      ctx.drawImage(img, sx, sy, side, side, 0, 0, OUT, OUT)
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/jpeg', 0.88),
      )
      if (!blob) throw new Error('Foto tidak dapat diproses.')
      await onSave({ blob, dataUrl: canvas.toDataURL('image/jpeg', 0.88) })
    } catch (err) {
      onError?.(err instanceof Error ? err.message : 'Foto tidak dapat diproses.')
    }
  }

  return (
    <div className="photo-crop-overlay" role="dialog" aria-modal="true" aria-label="Posisikan foto">
      <div className="photo-crop-card">
        <h2>Posisikan Foto</h2>
        <p className="photo-crop-hint">Geser foto, atur besarnya. Foto tampil sesudah disimpan.</p>
        <div
          className="photo-crop-frame"
          style={{ width: FRAME, height: FRAME }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          {nat.w > 0 && (
            <img
              src={src}
              alt="Foto yang dipilih"
              draggable={false}
              style={{
                width: dispW,
                height: dispH,
                transform: `translate(-50%, -50%) translate(${pos.x}px, ${pos.y}px)`,
              }}
            />
          )}
          <span className="photo-crop-ring" />
        </div>
        <label className="photo-crop-zoom">
          <span>Perbesar</span>
          <input
            type="range"
            min={1}
            max={3}
            step={0.01}
            value={zoom}
            onChange={(e) => {
              const z = Number(e.target.value)
              setZoom(z)
              setPos((p) => clamp(p.x, p.y, z))
            }}
            aria-label="Perbesar foto"
          />
        </label>
        <div className="photo-crop-actions">
          <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={busy}>
            Batal
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => void save()}
            disabled={busy || nat.w === 0}
          >
            {busy ? 'Menyimpan…' : saveLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
