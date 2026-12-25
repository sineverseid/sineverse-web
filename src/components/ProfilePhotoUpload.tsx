// SINEVERSE — Ganti foto profil (bucket profile-photos, replace-only).
// Arif 21 Des 2026: memilih foto TIDAK langsung mengganti. Muncul layar
// memposisikan foto (geser + perbesar/perkecil dalam bingkai lingkaran,
// komponen bersama PhotoCropDialog — sama dengan pendaftaran), foto baru
// tampil sesudah Simpan. Berlaku semua akun (komponen ini dipakai Profil
// + Edit Profil semua peran).
import { useState } from 'react'
import type { ChangeEvent } from 'react'
import { useAuth } from '../context/AuthContext'
import { randomStorageName, updatePhotoUrl, uploadToBucket } from '../lib/supabase'
import { friendlyError } from '../lib/friendlyError'
import PhotoCropDialog from './PhotoCropDialog'
import type { CroppedPhoto } from './PhotoCropDialog'

export default function ProfilePhotoUpload() {
  const { user, profile, refreshProfile } = useAuth()
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [src, setSrc] = useState<string | null>(null)

  function handleFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setNotice('Pilih file gambar (JPG/PNG/WebP).')
      return
    }
    setNotice(null)
    setSrc(URL.createObjectURL(file))
  }

  function cancel() {
    if (src) URL.revokeObjectURL(src)
    setSrc(null)
  }

  async function save(photo: CroppedPhoto) {
    if (!user || busy) return
    setBusy(true)
    setNotice(null)
    try {
      const uploadFile = new File([photo.blob], 'photo.jpg', { type: 'image/jpeg' })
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
        <PhotoCropDialog
          src={src}
          busy={busy}
          onCancel={cancel}
          onSave={save}
          onError={(message) => {
            cancel()
            setNotice(message)
          }}
        />
      )}
    </div>
  )
}
