// Player Video Ajar SINEVERSE: putar langsung inline, tanpa tautan dan
// tanpa tombol unduh (controlsList nodownload, PiP mati, klik kanan mati;
// URL bertanda tangan 1 jam hanya ada di atribut src, tidak ditampilkan).
//
// Pelacakan tontonan: saat video diputar, tiap 5 detik rentang detik yang
// benar-benar diputar dikirim ke RPC record_video_watch (migrasi 179).
// Server menggabungkan (union) semua rentang dan memberi ceklis pada
// >= 80% durasi. Lompatan (seek) tidak dihitung: posisi yang melompat
// lebih jauh dari yang mungkin diputar sejak heartbeat terakhir
// (waktu dinding x playbackRate + toleransi) atau mundur membuat anchor
// direset ke posisi baru tanpa mengirim lompatannya.
//
// Catatan kecepatan: yang dihitung adalah detik KONTEN unik yang diputar,
// bukan detik jam. Memutar 4x (menu kecepatan disembunyikan dari siswa;
// hanya bisa diubah lewat JS untuk uji) tetap harus melewati 80% isi
// video — heartbeat berbasis posisi video, jadi tidak ada jalan pintas
// selain benar-benar memutar isinya.
import { useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'

interface WatchStatus {
  watched_seconds: number
  duration_seconds: number
  percent: number
  completed: boolean
}

interface Props {
  resourceId: string
  src: string
  title: string
  /** Durasi detik dari lesson_resources.body (angka) bila ada. */
  durationHint?: number | null
  /** Dipanggil saat ceklis 80% tercapai, agar kartu langkah ikut tercentang. */
  onCompleted?: () => void
}

const HEARTBEAT_MS = 5000
const MAX_RANGE_PER_CALL = 10 // server menolak > 20; potong lebih kecil
const SEEK_TOLERANCE_S = 3

export default function VideoAjarPlayer({ resourceId, src, title, durationHint, onCompleted }: Props) {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const [percent, setPercent] = useState(0)
  const [completed, setCompleted] = useState(false)
  const [loaded, setLoaded] = useState(false)

  // Anchor = awal rentang yang belum terkirim (detik video), null bila
  // sedang tidak memutar. lastPos/lastWall untuk deteksi lompatan.
  const anchorRef = useRef<number | null>(null)
  const lastPosRef = useRef(0)
  const lastWallRef = useRef(0)
  const sendChainRef = useRef<Promise<void>>(Promise.resolve())

  const durationOf = (): number => {
    if (durationHint && durationHint > 0) return Math.floor(durationHint)
    const d = videoRef.current?.duration
    return d && Number.isFinite(d) && d > 0 ? Math.floor(d) : 0
  }

  const applyStatus = (s: WatchStatus | null) => {
    if (!s) return
    setPercent((prev) => Math.max(prev, Math.min(100, s.percent ?? 0)))
    if (s.completed) { setCompleted(true); onCompleted?.() }
  }

  // Kirim satu rentang [from, to] (detik bulat), dipotong <= 10 detik per
  // panggilan. Berurutan lewat sendChain supaya union di server rapi.
  // Best-effort: satu kali ulang, lalu menyerah diam-diam (heartbeat
  // berikutnya tetap jalan; detik yang hilang hanya segmen itu).
  const sendRange = (fromRaw: number, toRaw: number) => {
    const duration = durationOf()
    if (duration <= 0) return
    const from = Math.max(0, Math.floor(fromRaw))
    const to = Math.min(duration, Math.floor(toRaw))
    if (to - from < 1) return
    sendChainRef.current = sendChainRef.current.then(async () => {
      for (let start = from; start < to; start += MAX_RANGE_PER_CALL) {
        const end = Math.min(to, start + MAX_RANGE_PER_CALL)
        for (let attempt = 0; attempt < 2; attempt++) {
          const { data, error } = await supabase.rpc('record_video_watch', {
            p_resource: resourceId,
            p_from: start,
            p_to: end,
            p_duration: duration,
          })
          if (!error) {
            applyStatus(data as WatchStatus)
            break
          }
          if (attempt === 0) await new Promise((r) => setTimeout(r, 1500))
        }
      }
    })
  }

  // Kirim rentang anchor..upto lalu geser anchor ke upto (atau tutup).
  const flush = (upto: number, close = false) => {
    const anchor = anchorRef.current
    if (anchor !== null && upto > anchor) sendRange(anchor, upto)
    anchorRef.current = close ? null : upto
  }

  // Status awal dari server: ceklis bertahan setelah reload.
  useEffect(() => {
    let alive = true
    supabase
      .rpc('get_video_watch', { p_resource: resourceId })
      .then(({ data, error }) => {
        if (!alive) return
        if (!error) applyStatus(data as WatchStatus)
        setLoaded(true)
      })
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resourceId])

  // Heartbeat + kirim saat tab disembunyikan / komponen dilepas.
  useEffect(() => {
    const tick = () => {
      const v = videoRef.current
      if (!v || v.paused || v.ended || anchorRef.current === null) return
      const now = performance.now()
      const expected = lastPosRef.current + ((now - lastWallRef.current) / 1000) * v.playbackRate
      if (v.currentTime < lastPosRef.current - 0.5 || v.currentTime > expected + SEEK_TOLERANCE_S) {
        // Lompatan yang lolos dari deteksi timeupdate: reset, jangan kirim.
        anchorRef.current = v.currentTime
      } else {
        flush(v.currentTime)
      }
      lastPosRef.current = v.currentTime
      lastWallRef.current = now
    }
    const timer = window.setInterval(tick, HEARTBEAT_MS)
    const onVisibility = () => {
      const v = videoRef.current
      if (document.visibilityState === 'hidden' && v && anchorRef.current !== null) {
        flush(v.currentTime)
        lastPosRef.current = v.currentTime
        lastWallRef.current = performance.now()
      }
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisibility)
      const v = videoRef.current
      if (v && anchorRef.current !== null) flush(v.currentTime, true)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resourceId])

  const handlePlay = () => {
    const v = videoRef.current
    if (!v) return
    anchorRef.current = v.currentTime
    lastPosRef.current = v.currentTime
    lastWallRef.current = performance.now()
  }

  // Deteksi seek di antara heartbeat: timeupdate datang ~4x/detik, jadi
  // lompatan terlihat sebagai delta posisi yang mustahil untuk waktu
  // dinding yang berlalu. Segmen sah sebelum lompatan tetap dikirim
  // (anchor..posisi terakhir sebelum lompat), lompatannya sendiri tidak.
  const handleTimeUpdate = () => {
    const v = videoRef.current
    if (!v || v.paused || v.seeking || anchorRef.current === null) return
    const now = performance.now()
    const expected = lastPosRef.current + ((now - lastWallRef.current) / 1000) * v.playbackRate
    if (v.currentTime < lastPosRef.current - 0.5 || v.currentTime > expected + SEEK_TOLERANCE_S) {
      flush(lastPosRef.current)
      anchorRef.current = v.currentTime
    }
    lastPosRef.current = v.currentTime
    lastWallRef.current = now
  }

  const handlePauseOrEnded = () => {
    const v = videoRef.current
    if (!v) return
    flush(v.currentTime, true)
    lastPosRef.current = v.currentTime
    lastWallRef.current = performance.now()
  }

  const handleRateChange = () => {
    const v = videoRef.current
    if (!v) return
    // Anchor tidak berubah (rentang belum terkirim tetap sah); hanya
    // patokan deteksi lompatan yang disegarkan dengan rate baru.
    lastPosRef.current = v.currentTime
    lastWallRef.current = performance.now()
  }

  return (
    <div style={{ marginBottom: 16 }}>
      <p style={{ margin: '0 0 8px' }}>
        <strong>{title}</strong>
      </p>
      <video
        ref={videoRef}
        src={src}
        controls
        controlsList="nodownload noplaybackrate"
        disablePictureInPicture
        disableRemotePlayback
        playsInline
        preload="metadata"
        onContextMenu={(e) => e.preventDefault()}
        onPlay={handlePlay}
        onPause={handlePauseOrEnded}
        onEnded={handlePauseOrEnded}
        onTimeUpdate={handleTimeUpdate}
        onRateChange={handleRateChange}
        style={{ width: '100%', borderRadius: 14, background: '#0a101c' }}
      />
      {loaded ? (
        completed ? (
          <p style={{ margin: '8px 0 0', color: '#16865E', fontWeight: 700 }}>
            ✓ Selesai ditonton
          </p>
        ) : (
          <p className="muted" style={{ margin: '8px 0 0' }}>
            Ditonton {percent}% — tonton sampai 80% untuk ceklis
          </p>
        )
      ) : null}
    </div>
  )
}
