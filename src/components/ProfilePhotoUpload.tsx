// SINEVERSE — Ganti foto profil (bucket profile-photos, replace-only).
// Arif 21 Des 2026: memilih foto TIDAK langsung mengganti. Muncul layar
// memposisikan foto (geser + perbesar/perkecil dalam bingkai lingkaran),
// foto baru tampil sesudah Simpan. Berlaku semua akun (komponen ini
// dipakai Profil + Edit Profil semua peran).
import { useRef, useState } from 'react'
import type { ChangeEvent, PointerEvent as ReactPointerEvent } from 'react'
import { useAuth } from '../context/AuthContext'
import { randomStorageName, updatePhotoUrl, uploadToBucket } from '../lib/supabase'
import { friendlyError } from '../lib/friendlyError'

const FRAME = 260
const OUT = 512

export default function ProfilePhotoUpload() {
  const { user, profile, refreshProfile } = useAuth()
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [src, setSrc] = useState<string | null>(null)
  const [nat, setNat] = useState({ w: 0, h: 0 })
  const [zoom, setZoom] = useState(1)
  const [pos, setPos] = useState({ x: 0, y: 0 })
  const drag = useRef<{ px: number; py: number; x: number; y: number } | null>(null)
  const imgRef = useRef<HTMLImageElement | null>(null)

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

  function handleFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setNotice('Pilih file gambar (JPG/PNG/WebP).')
      return
    }
    setNotice(null)
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      imgRef.current = img
      setNat({ w: img.naturalWidth, h: img.naturalHeight })
      setZoom(1)
      setPos({ x: 0, y: 0 })
      setSrc(url)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      setNotice('Tidak dapat membaca file foto.')
    }
    img.src = url
  }

  function cancel() {
    if (src) URL.revokeObjectURL(src)
    setSrc(null)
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
    if (!img || !user || busy) return
    setBusy(true)
    setNotice(null)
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
      const uploadFile = new File([blob], 'photo.jpg', { type: 'image/jpeg' })
      const url = await uploadToBucket('profile-photos', `${user.id}/${randomStorageName('jpg')}`, uploadFile)
      if (!url) {
        setNotice('Foto belum bisa diunggah saat ini. Foto lama tetap dipakai.')
        return
      }
      await updatePhotoUrl(user.id, url)
      await refreshProfile()
      cancel()
      setNotice('Foto profil diganti dengan foto baru.')
    } catch (err) {
      setNotice(friendlyError(err, 'Gagal menyimpan foto profil.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <label className="btn btn-secondary btn-small" style={{ cursor: 'pointer' }}>
        {profile?.photo_url ? 'Ganti Foto Profil' : 'Unggah Foto Profil'}
        <input type="file" accept="image/*" onChange={handleFile} style={{ display: 'none' }} />
      </label>
      {notice && <p className="notice-box">{notice}</p>}

      {src && (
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
              <button type="button" className="btn btn-secondary" onClick={cancel} disabled={busy}>
                Batal
              </button>
              <button type="button" className="btn btn-primary" onClick={() => void save()} disabled={busy}>
                {busy ? 'Menyimpan…' : 'Simpan Foto'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
