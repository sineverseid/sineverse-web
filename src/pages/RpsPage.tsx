// SINEVERSE — RPS Semester 1 (kode SVS-SEM1), tampil read-only.
//
// Sumber utama: baris `rps` di Supabase (kode SVS-SEM1) bila tabelnya sudah
// ada. Bila tabel RPS belum tersedia (migrasi 003 belum diterapkan), halaman
// ini menyusun tampilan 20 minggu dari 10 course Semester 1 yang sudah ada
// di database (2 minggu per course, sesuai urutan seed) dan menandainya
// dengan jelas — bukan dari data karangan.
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { BRAND, GRADEBOOK_WEIGHTS, PASSING_GRADE } from '../lib/brand'
import { fetchCourses, supabase } from '../lib/supabase'
import type { Rps, RpsWeek } from '../lib/types'
import PageHeader from '../components/PageHeader'
import EmptyState from '../components/EmptyState'
import { friendlyError } from '../lib/friendlyError'

export default function RpsPage() {
  const { profile } = useAuth()
  const [rps, setRps] = useState<Rps | null>(null)
  const [fallbackWeeks, setFallbackWeeks] = useState<RpsWeek[] | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const { data, error: rpsError } = await supabase
          .from('rps')
          .select('*')
          .eq('code', BRAND.rpsCode)
          .maybeSingle()
        if (!cancelled && data && !rpsError) {
          const row = data as unknown as {
            code: string
            title: string
            description: string | null
            weights: Rps['weights']
            passing_grade: number
            weeks: RpsWeek[]
          }
          setRps({
            code: row.code,
            title: row.title,
            description: row.description,
            weights: row.weights ?? {
              pretest: GRADEBOOK_WEIGHTS.pretest * 100,
              posttest: GRADEBOOK_WEIGHTS.posttest * 100,
              tugas_mingguan: GRADEBOOK_WEIGHTS.tugasMingguan * 100,
              tugas_akhir: GRADEBOOK_WEIGHTS.tugasAkhir * 100,
              diskusi: GRADEBOOK_WEIGHTS.diskusi * 100,
            },
            passing_grade: row.passing_grade ?? PASSING_GRADE,
            weeks: Array.isArray(row.weeks) ? row.weeks : [],
          })
          return
        }
        // Fallback: susun 20 minggu dari 10 course Semester 1 yang live.
        const courses = await fetchCourses()
        if (cancelled) return
        const weeks: RpsWeek[] = []
        courses.forEach((c, i) => {
          weeks.push({ week: i * 2 + 1, topic: `${c.title} — Pengantar & Konsep Dasar` })
          weeks.push({ week: i * 2 + 2, topic: `${c.title} — Praktik & Latihan` })
        })
        setFallbackWeeks(weeks)
      } catch (err) {
        if (!cancelled) setError(friendlyError(err, 'Gagal memuat RPS.'))
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [])

  // Fase 1 jenjang: RPS Semester 1 adalah kurikulum jalur SMA/SMK.
  // Siswa SMP belum punya RPS (kurikulum SMP fase berikutnya) — tampilkan
  // keadaan kosong, bukan kurikulum jenjang lain.
  if (profile?.role === 'siswa' && profile.jenjang === 'smp') {
    return (
      <div className="page">
        <PageHeader icon="rps" title="Rencana Pembelajaran" />
        <EmptyState message="Rencana pembelajaran untuk jenjang SMP sedang disiapkan. Nanti jadwal belajarmu akan muncul di sini." />
      </div>
    )
  }

  if (loading) {
    return (
      <div className="page">
        <p className="muted">Memuat RPS…</p>
      </div>
    )
  }

  if (error) {
    return (
      <div className="page">
        <p className="error-box">{error}</p>
      </div>
    )
  }

  const weeks = rps?.weeks ?? fallbackWeeks ?? []
  const weights = rps?.weights ?? {
    pretest: GRADEBOOK_WEIGHTS.pretest * 100,
    posttest: GRADEBOOK_WEIGHTS.posttest * 100,
    tugas_mingguan: GRADEBOOK_WEIGHTS.tugasMingguan * 100,
    tugas_akhir: GRADEBOOK_WEIGHTS.tugasAkhir * 100,
    diskusi: GRADEBOOK_WEIGHTS.diskusi * 100,
  }
  // Baris RPS lama (sebelum migrasi 015) masih memakai kunci kuis/tugas/
  // ujian — tampilkan bentuk lama itu bila kunci baru belum ada.
  const isNewWeights = weights.pretest !== undefined

  return (
    <div className="page">
      <PageHeader
        icon="rps"
        title="RPS Semester 1"
        subtitle={
          <>
            {rps?.title ?? 'Rencana Pembelajaran Semester — Pembuatan Film'}
          </>
        }
      />
      {rps?.description && <p>{rps.description}</p>}
      {!rps && (
        <p className="notice-box">
          RPS belum tersedia di basis data. Tampilan {weeks.length} minggu di
          bawah disusun otomatis dari {weeks.length / 2} kursus Semester 1 yang sudah ada di Akademi (2 minggu
          per kursus).
        </p>
      )}
      <section className="section">
        <h2>Bobot Penilaian</h2>
        <ul>
          {isNewWeights ? (
            <>
              <li>Pretest: {weights.pretest}%</li>
              <li>Posttest: {weights.posttest}%</li>
              <li>Tugas mingguan: {weights.tugas_mingguan}%</li>
              <li>Tugas praktik akhir: {weights.tugas_akhir}%</li>
              <li>Partisipasi diskusi: {weights.diskusi}%</li>
            </>
          ) : (
            <>
              <li>Quiz: {weights.kuis}%</li>
              <li>Tugas: {weights.tugas}%</li>
              <li>Ujian: {weights.ujian}%</li>
            </>
          )}
          <li>Nilai lulus: {rps?.passing_grade ?? PASSING_GRADE}</li>
        </ul>
      </section>
      <section className="section">
        {/* P67: judul memakai jumlah minggu sebenarnya, bukan hardcode "20". */}
        <h2>Rencana {weeks.length} Minggu</h2>
        {weeks.length === 0 ? (
          <p className="empty">Belum ada rincian minggu untuk RPS ini.</p>
        ) : (
          <ol className="week-list">
            {weeks.map((w) => (
              <li key={w.week}>
                <strong>Minggu {w.week}:</strong> {w.course ? `${w.course} — ` : ''}
                {w.topic}
                {w.activity ? ` — ${w.activity}` : ''}
              </li>
            ))}
          </ol>
        )}
      </section>
      <p>
        <Link to="/akademi">Lihat Kursus Semester 1 di Akademi</Link>
      </p>
    </div>
  )
}
