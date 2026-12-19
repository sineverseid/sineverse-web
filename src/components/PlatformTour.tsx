// SINEVERSE — Tour guide platform untuk siswa & mentor baru (19 Des 2026).
// Tampil sekali: penanda profiles.tour_completed_at (migrasi 166).
// Akun lama di-backfill selesai, akun baru null sehingga tour muncul
// pada login pertama. Bisa dilewati, dan diulang dari Pusat Bantuan
// lewat event 'sineverse:start-tour'.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../lib/supabase'
import { fetchMyAccountConsent, isSmpStudent } from '../lib/childSafety'

export const START_TOUR_EVENT = 'sineverse:start-tour'

type TourStep = { title: string; body: string; selector?: string }

const MUDA_STEPS: TourStep[] = [
  { title: 'Selamat datang di SINEVERSE', body: 'Tur singkat ini mengenalkan menu utama. Kamu bisa melewatinya, dan mengulanginya lagi dari Pusat Bantuan.' },
  { title: 'Akademi', body: 'Belajar berurutan di sini: Pretest, Materi, Tugas proyek kecil, Kelas Daring, Forum, Posttest, lalu Kuesioner.', selector: 'a[href="#/akademi/perkenalan"], a[href="#/akademi"]' },
  { title: 'Proyek', body: 'Karya dan proyek filmmu dikumpulkan di sini. Tugas mingguan wajib bukti karya dan catatan proses.', selector: 'a[href="#/proyek/perkenalan"], a[href="#/proyek"]' },
  { title: 'Komunitas', body: 'Diskusi dan masukan karya bersama pelajar lain, tetap dalam pengawasan mentor.', selector: 'a[href="#/komunitas/perkenalan"], a[href="#/komunitas"]' },
  { title: 'Pustaka & Sertifikat', body: 'Bacaan, glosarium, dan template film ada di Pustaka. Sertifikat terbit otomatis bila semua komponen dinilai dan praktik akhir minimal 70.' },
  { title: 'Butuh bantuan?', body: 'Tanya SINEBOT lewat tombol ini, atau buka Pusat Bantuan untuk panduan dan tiket ke admin.', selector: '.sinebot-fab' },
  { title: 'Siap mulai', body: 'Mulai dari Akademi, pertemuan pertama. Tur ini bisa diulang kapan saja dari Pusat Bantuan.' },
]

const CILIK_STEPS: TourStep[] = [
  { title: 'Selamat datang, Sineas Cilik', body: 'Tur singkat ini mengenalkan menu utamamu. Kamu bisa melewatinya, dan mengulanginya lagi dari Pusat Bantuan.' },
  { title: 'Belajar', body: 'Ada 12 pertemuan membuat film pertamamu. Kerjakan berurutan, satu per satu.', selector: 'a[href="#/akademi"]' },
  { title: 'Komunitas', body: 'Ruang pelajar SMP Indonesia. Semua tulisan diperiksa mentor dulu. Tidak ada chat pribadi di sini.', selector: 'a[href="#/komunitas"]' },
  { title: 'Proyek Film Solo', body: 'Film akhirmu dibuat sendiri di rumah. Keluarga boleh membantu jadi pemeran.', selector: 'a[href="#/proyek-smp"]' },
  { title: 'Karya', body: 'Karya yang sudah diizinkan orang tua dan diperiksa mentor tampil di sini.', selector: 'a[href="#/karya-smp"]' },
  { title: 'Butuh bantuan?', body: 'Tanya SINEBOT lewat tombol ini. Kalau ada hal yang membuatmu tidak nyaman, ceritakan ke mentor moderator atau orang tuamu.', selector: '.sinebot-fab' },
  { title: 'Siap mulai', body: 'Mulai dari menu Belajar, pertemuan pertama. Tur ini bisa diulang dari Pusat Bantuan.' },
]

const MENTOR_STEPS: TourStep[] = [
  { title: 'Selamat datang, Mentor Sineas', body: 'Tur singkat ini mengenalkan ruang kerjamu. Kamu bisa melewatinya, dan mengulanginya lagi dari Pusat Bantuan.' },
  { title: 'Akademi', body: 'Kursus dan pertemuan yang kamu ampu. Siswa belajar berurutan dan terkunci sampai langkah sebelumnya selesai.', selector: 'a[href="#/akademi/perkenalan"], a[href="#/akademi"]' },
  { title: 'Penilaian', body: 'Nilai tugas proyek siswa di sini. Catatan perbaikan wajib diisi, tanpa itu nilai tidak tersimpan.', selector: 'a[href="#/mentor/penilaian"]' },
  { title: 'Ruang Kerja', body: 'Siswa, diskusi, materi, kuis, rubrik, dan analitikmu berkumpul di Ruang Kerja.', selector: 'a[href="#/mentor"]' },
  { title: 'Komunitas Mentor', body: 'Grup resmi mentor dan admin untuk koordinasi. Siswa tidak bisa masuk ke sini.', selector: 'a[href="#/komunitas-mentor"]' },
  { title: 'Butuh bantuan?', body: 'Tanya SINEBOT lewat tombol ini, atau buat tiket di Pusat Bantuan bila perlu admin.', selector: '.sinebot-fab' },
  { title: 'Siap mendampingi', body: 'Mulai dari Penilaian untuk melihat tugas yang menunggu. Tur ini bisa diulang dari Pusat Bantuan.' },
]

function visibleRect(selector?: string): DOMRect | null {
  if (!selector) return null
  const candidates = Array.from(document.querySelectorAll(selector)).sort((a, b) => {
    const rank = (el: Element) => (el.closest('.bottomnav') ? 0 : el.closest('.topnav') ? 1 : 2)
    return rank(a) - rank(b)
  })
  for (const el of candidates) {
    const r = el.getBoundingClientRect()
    if (r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < window.innerHeight) return r
  }
  return null
}

export default function PlatformTour() {
  const { user, profile, refreshProfile } = useAuth()
  const location = useLocation()
  const [open, setOpen] = useState(false)
  const [step, setStep] = useState(0)
  const [rect, setRect] = useState<DOMRect | null>(null)
  const autoShownFor = useRef<string | null>(null)
  const nextButtonRef = useRef<HTMLButtonElement | null>(null)
  const cardRef = useRef<HTMLDivElement | null>(null)
  const returnFocusRef = useRef<HTMLElement | null>(null)
  // Siswa SMP: tour menu hanya setelah izin orang tua disetujui.
  // Sebelum itu Belajar/Komunitas masih tertutup gerbang persetujuan,
  // jadi tour tidak tampil dan penanda selesai tidak terisi — tour
  // muncul pada login pertama setelah izin aktif. null = belum tahu
  // (fail-closed untuk SMP), true = boleh tampil.
  const [consentOk, setConsentOk] = useState<boolean | null>(null)

  useEffect(() => {
    let cancelled = false
    if (!profile || !isSmpStudent(profile)) {
      setConsentOk(true)
      return
    }
    setConsentOk(null)
    fetchMyAccountConsent(profile)
      .then((result) => {
        if (!cancelled) setConsentOk(result.state === 'disetujui')
      })
      .catch(() => {
        if (!cancelled) setConsentOk(false)
      })
    return () => {
      cancelled = true
    }
  }, [profile])

  const steps = useMemo<TourStep[] | null>(() => {
    if (!profile) return null
    if (profile.role === 'mentor') return MENTOR_STEPS
    if (profile.role === 'siswa') return isSmpStudent(profile) ? CILIK_STEPS : MUDA_STEPS
    return null
  }, [profile])

  const start = useCallback(() => {
    // Ingat pemicu (mis. tombol Mulai Tur Lagi) untuk pengembalian fokus.
    returnFocusRef.current = document.activeElement as HTMLElement | null
    setStep(0)
    setOpen(true)
  }, [])

  // Ulangi dari Pusat Bantuan.
  useEffect(() => {
    const onStart = () => { if (steps && consentOk) start() }
    window.addEventListener(START_TOUR_EVENT, onStart)
    return () => window.removeEventListener(START_TOUR_EVENT, onStart)
  }, [steps, start, consentOk])

  // Tampil sekali untuk akun baru (tour_completed_at masih null).
  useEffect(() => {
    if (!user || !profile || !steps || open) return
    if (!consentOk) return
    if (profile.tour_completed_at) return
    // Cadangan lokal bila penanda server belum tersimpan (mis. migrasi
    // 166 belum diterapkan): jangan tampilkan tour berulang tiap login.
    try {
      if (localStorage.getItem(`sineverse-tour-done-${user.id}`) === '1') return
    } catch { /* abaikan */ }
    if (autoShownFor.current === user.id) return
    if (['/login', '/register'].includes(location.pathname)) return
    const t = window.setTimeout(() => {
      autoShownFor.current = user.id
      start()
    }, 900)
    return () => window.clearTimeout(t)
  }, [user, profile, steps, open, location.pathname, start, consentOk])

  // Sorotan mengikuti elemen target langkah aktif.
  useEffect(() => {
    if (!open || !steps) return
    const update = () => setRect(visibleRect(steps[step]?.selector))
    update()
    const t = window.setTimeout(update, 250)
    window.addEventListener('resize', update)
    window.addEventListener('scroll', update, true)
    return () => {
      window.clearTimeout(t)
      window.removeEventListener('resize', update)
      window.removeEventListener('scroll', update, true)
    }
  }, [open, step, steps])

  const finish = useCallback(async () => {
    setOpen(false)
    returnFocusRef.current?.focus?.()
    if (!user) return
    try { localStorage.setItem(`sineverse-tour-done-${user.id}`, '1') } catch { /* abaikan */ }
    // Ulangi dari Pusat Bantuan tidak mengubah penanda selesai.
    if (profile?.tour_completed_at) return
    const { error } = await supabase
      .from('profiles')
      .update({ tour_completed_at: new Date().toISOString() })
      .eq('id', user.id)
    if (!error) void refreshProfile()
  }, [user, profile?.tour_completed_at, refreshProfile])

  // Fokus ke tombol Lanjut saat tour terbuka/berpindah langkah,
  // Escape = lewati, dan Tab/Shift+Tab berputar di dalam kartu tour
  // (focus trap dialog aria-modal — audit domain 4 F1).
  useEffect(() => {
    if (!open) return
    nextButtonRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') void finish()
      if (e.key === 'Tab' && cardRef.current) {
        const focusable = Array.from(
          cardRef.current.querySelectorAll<HTMLElement>('button:not([disabled])'),
        )
        if (focusable.length === 0) return
        const first = focusable[0]
        const last = focusable[focusable.length - 1]
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        } else if (!cardRef.current.contains(document.activeElement)) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, step, finish])

  if (!open || !steps) return null
  const current = steps[step]
  const last = step === steps.length - 1

  return (
    <div className="platform-tour" role="dialog" aria-modal="true" aria-label="Tur pengenalan SINEVERSE">
      {rect ? (
        <div
          className="platform-tour-spot"
          style={{
            top: rect.top - 6,
            left: rect.left - 6,
            width: rect.width + 12,
            height: rect.height + 12,
          }}
          aria-hidden="true"
        />
      ) : (
        <div className="platform-tour-dim" aria-hidden="true" />
      )}
      <div className="platform-tour-card" ref={cardRef}>
        <p className="platform-tour-count">Langkah {step + 1} dari {steps.length}</p>
        <h2>{current.title}</h2>
        <p>{current.body}</p>
        <div className="platform-tour-dots" aria-hidden="true">
          {steps.map((s, i) => (
            <span key={s.title} className={i === step ? 'is-active' : ''} />
          ))}
        </div>
        <div className="platform-tour-actions">
          <button type="button" className="btn btn-ghost" onClick={() => void finish()}>
            Lewati
          </button>
          {step > 0 && (
            <button type="button" className="btn btn-ghost" onClick={() => setStep(step - 1)}>
              Kembali
            </button>
          )}
          <button
            ref={nextButtonRef}
            type="button"
            className="btn btn-primary"
            onClick={() => (last ? void finish() : setStep(step + 1))}
          >
            {last ? 'Selesai' : 'Lanjut'}
          </button>
        </div>
      </div>
    </div>
  )
}
