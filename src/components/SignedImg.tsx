// SINEVERSE — gambar dari bucket privat (migrasi 213: profile-photos,
// community-avatars, film-posters). Nilai tersimpan di DB tetap URL publik
// lama; komponen ini menukar path-nya menjadi signed URL berumur 1 jam.
// Bila penandatanganan gagal (mis. bucket belum privat / tidak berhak),
// jatuh ke URL tersimpan; bila itu pun gagal dimuat, onError pemanggil
// yang memutuskan fallback (inisial/ubin).
import { useEffect, useState } from 'react'
import type { CSSProperties } from 'react'
import { supabase } from '../lib/supabase'

const PRIVATE_BUCKETS = new Set(['profile-photos', 'community-avatars', 'film-posters'])
const cache = new Map<string, Promise<string | null>>()

function parseStoragePath(url: string): { bucket: string; path: string } | null {
  const m = url.match(/\/storage\/v1\/object\/(?:public|sign)\/([^/]+)\/(.+?)(?:\?.*)?$/)
  if (!m) return null
  try {
    return { bucket: m[1], path: decodeURIComponent(m[2]) }
  } catch {
    return { bucket: m[1], path: m[2] }
  }
}

function signedUrl(bucket: string, path: string): Promise<string | null> {
  const key = `${bucket}/${path}`
  let pending = cache.get(key)
  if (!pending) {
    pending = supabase.storage
      .from(bucket)
      .createSignedUrl(path, 3600)
      .then(({ data, error }) => (error || !data?.signedUrl ? null : data.signedUrl))
      .catch(() => null)
    cache.set(key, pending)
    // Jangan cache kegagalan lama-lama: sesi bisa berubah (login).
    void pending.then((v) => {
      if (!v) setTimeout(() => cache.delete(key), 30_000)
    })
  }
  return pending
}

export default function SignedImg({
  src,
  alt,
  className,
  style,
  loading,
  onError,
}: {
  src: string | null | undefined
  alt: string
  className?: string
  style?: CSSProperties
  loading?: 'lazy' | 'eager'
  onError?: () => void
}) {
  const [resolved, setResolved] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let cancelled = false
    setFailed(false)
    if (!src) {
      setResolved(null)
      return
    }
    const parsed = parseStoragePath(src)
    if (!parsed || !PRIVATE_BUCKETS.has(parsed.bucket)) {
      setResolved(src)
      return
    }
    setResolved(null)
    void signedUrl(parsed.bucket, parsed.path).then((url) => {
      if (!cancelled) setResolved(url ?? src)
    })
    return () => {
      cancelled = true
    }
  }, [src])

  if (!src || failed) return null
  if (!resolved) {
    return <span className={className} style={style} aria-hidden="true" />
  }
  return (
    <img
      src={resolved}
      alt={alt}
      className={className}
      style={style}
      loading={loading}
      onError={() => {
        setFailed(true)
        onError?.()
      }}
    />
  )
}
