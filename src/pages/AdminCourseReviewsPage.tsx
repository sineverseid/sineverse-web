// Admin Ulasan Kursus (migrasi 174): ulasan siswa setelah menyelesaikan
// kursus. Admin memilih yang paling bagus untuk ditampilkan di halaman
// depan (is_featured); isi ulasan tidak bisa diubah admin. Founder juga
// bisa membuka halaman ini (route admin+founder).
import { useCallback, useEffect, useMemo, useState } from 'react'
import SignedImg from '../components/SignedImg'
import PageHeader from '../components/PageHeader'
import {
  fetchAdminCourseReviews,
  questionnaireAverage,
  setCourseReviewFeatured,
} from '../lib/courseReviews'
import type { AdminCourseReview } from '../lib/courseReviews'

type Filter = 'semua' | 'belum' | 'tampil' | 'bintang5'

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'semua', label: 'Semua' },
  { key: 'belum', label: 'Belum ditampilkan' },
  { key: 'tampil', label: 'Tampil di depan' },
  { key: 'bintang5', label: 'Bintang 5' },
]

function Stars({ value }: { value: number }) {
  return (
    <span aria-label={`Rating ${value} dari 5 bintang`} style={{ letterSpacing: 2 }}>
      <span style={{ color: '#f5a623' }}>{'★'.repeat(value)}</span>
      <span style={{ color: '#d5dde6' }}>{'★'.repeat(5 - value)}</span>
    </span>
  )
}

function relativeTime(iso: string): string {
  const then = new Date(iso).getTime()
  if (Number.isNaN(then)) return ''
  const days = Math.floor((Date.now() - then) / (24 * 60 * 60 * 1000))
  if (days <= 0) return 'hari ini'
  if (days === 1) return 'kemarin'
  if (days < 7) return `${days} hari lalu`
  if (days < 30) return `${Math.floor(days / 7)} minggu lalu`
  if (days < 365) return `${Math.floor(days / 30)} bulan lalu`
  return `${Math.floor(days / 365)} tahun lalu`
}

export default function AdminCourseReviewsPage() {
  const [reviews, setReviews] = useState<AdminCourseReview[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [filter, setFilter] = useState<Filter>('semua')
  const [courseFilter, setCourseFilter] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setReviews(await fetchAdminCourseReviews())
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ulasan gagal dimuat.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const courses = useMemo(
    () =>
      [...new Set(reviews.map((r) => r.course_title).filter(Boolean))].sort() as string[],
    [reviews],
  )

  const shown = reviews.filter((r) => r.is_featured).length
  const avg =
    reviews.length === 0
      ? '—'
      : (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length)
          .toFixed(1)
          .replace('.', ',')

  const visible = reviews.filter((r) => {
    if (filter === 'belum' && r.is_featured) return false
    if (filter === 'tampil' && !r.is_featured) return false
    if (filter === 'bintang5' && r.rating !== 5) return false
    if (courseFilter && r.course_title !== courseFilter) return false
    return true
  })

  async function toggle(review: AdminCourseReview) {
    setBusyId(review.id)
    setNotice(null)
    try {
      await setCourseReviewFeatured(review.id, !review.is_featured)
      setReviews((prev) =>
        prev.map((r) =>
          r.id === review.id ? { ...r, is_featured: !r.is_featured } : r,
        ),
      )
      setNotice(
        review.is_featured
          ? 'Ulasan disembunyikan dari halaman depan.'
          : 'Ulasan ditampilkan di halaman depan.',
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Pilihan ulasan gagal disimpan.')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="page">
      <PageHeader
        icon="star"
        title="Ulasan Kursus"
        subtitle="Ulasan siswa setelah menyelesaikan kursus. Pilih yang paling bagus untuk ditampilkan di halaman depan."
      />
      {error && <p className="error-box">{error}</p>}
      {notice && <p className="notice-box">{notice}</p>}

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
          gap: '0.75rem',
          margin: '1rem 0',
        }}
      >
        {[
          { value: String(reviews.length), label: 'Total ulasan masuk' },
          { value: String(shown), label: 'Tampil di halaman depan' },
          { value: avg, label: 'Rata-rata rating' },
          { value: String(reviews.length - shown), label: 'Belum ditampilkan' },
        ].map((stat) => (
          <div
            key={stat.label}
            style={{
              background: '#fff',
              border: '1px solid var(--light-grey)',
              borderRadius: 14,
              padding: '0.9rem 1rem',
            }}
          >
            <strong style={{ fontSize: '1.4rem', display: 'block' }}>{stat.value}</strong>
            <span className="muted" style={{ fontSize: '0.85rem' }}>{stat.label}</span>
          </div>
        ))}
      </div>

      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            aria-pressed={filter === f.key}
            onClick={() => setFilter(f.key)}
            style={{
              borderRadius: 999,
              padding: '0.5rem 1rem',
              fontWeight: 700,
              fontSize: '0.85rem',
              cursor: 'pointer',
              border: '1.5px solid var(--light-grey)',
              background: filter === f.key ? 'var(--navy)' : '#fff',
              color: filter === f.key ? '#fff' : 'var(--muted)',
            }}
          >
            {f.label}
          </button>
        ))}
        <select
          aria-label="Filter kursus"
          value={courseFilter}
          onChange={(e) => setCourseFilter(e.target.value)}
          style={{
            borderRadius: 999,
            padding: '0.5rem 1rem',
            fontWeight: 700,
            fontSize: '0.85rem',
            border: '1.5px solid var(--light-grey)',
            background: '#fff',
            color: 'var(--muted)',
          }}
        >
          <option value="">Semua kursus</option>
          {courses.map((title) => (
            <option key={title} value={title}>
              {title}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <p className="muted">Memuat ulasan…</p>
      ) : visible.length === 0 ? (
        <p className="empty">
          {reviews.length === 0
            ? 'Belum ada ulasan masuk. Ulasan muncul setelah siswa menyelesaikan kursus.'
            : 'Tidak ada ulasan pada filter ini.'}
        </p>
      ) : (
        visible.map((review) => (
          <article
            key={review.id}
            style={{
              display: 'flex',
              gap: '1rem',
              background: '#fff',
              border: '1px solid var(--light-grey)',
              borderRadius: 16,
              padding: '1.1rem 1.25rem',
              marginBottom: '0.75rem',
              flexWrap: 'wrap',
            }}
          >
            {review.student_photo_url ? (
              <SignedImg
                src={review.student_photo_url}
                alt=""
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: '50%',
                  objectFit: 'cover',
                  flex: 'none',
                }}
              />
            ) : (
              <span
                aria-hidden="true"
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: '50%',
                  background: '#dff3e6',
                  color: 'var(--film-green)',
                  fontWeight: 800,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '1.2rem',
                  flex: 'none',
                }}
              >
                {(review.student_name ?? 'S').trim().charAt(0).toUpperCase()}
              </span>
            )}
            <div style={{ flex: 1, minWidth: 220 }}>
              <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center', flexWrap: 'wrap' }}>
                <strong>{review.student_name ?? 'Siswa'}</strong>
                {review.course_title && (
                  <span
                    style={{
                      background: '#eef6f1',
                      color: 'var(--film-green)',
                      fontSize: '0.75rem',
                      fontWeight: 800,
                      borderRadius: 999,
                      padding: '0.15rem 0.65rem',
                    }}
                  >
                    {review.course_title}
                  </span>
                )}
                <span className="muted" style={{ fontSize: '0.82rem' }}>
                  {relativeTime(review.created_at)}
                </span>
                <span style={{ marginLeft: 'auto' }}>
                  <Stars value={review.rating} />
                </span>
              </div>
              <p style={{ margin: '0.5rem 0 0.35rem', lineHeight: 1.55 }}>{review.review}</p>
              <p className="muted" style={{ margin: 0, fontSize: '0.85rem' }}>
                {review.course_jenjang?.includes('smp') ? 'Sineas Cilik · ' : ''}
                Kuesioner: rata-rata {questionnaireAverage(review.questionnaire)}/5
                {review.mentor_rating
                  ? ` · Rating Mentor Sineas: ${review.mentor_rating}/5 ★`
                  : ''}
                {review.suggestion ? ` · Saran: ${review.suggestion}` : ''}
              </p>
            </div>
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '0.6rem',
                alignItems: 'flex-end',
              }}
            >
              <span
                style={{
                  fontSize: '0.75rem',
                  fontWeight: 800,
                  borderRadius: 999,
                  padding: '0.3rem 0.75rem',
                  background: review.is_featured ? '#dff3e6' : '#eef1f5',
                  color: review.is_featured ? '#0f6b4a' : 'var(--muted)',
                }}
              >
                {review.is_featured ? 'Tampil di depan' : 'Belum ditampilkan'}
              </span>
              <button
                type="button"
                className={review.is_featured ? 'btn btn-secondary btn-small' : 'btn btn-primary btn-small'}
                disabled={busyId === review.id}
                onClick={() => void toggle(review)}
              >
                {busyId === review.id
                  ? 'Menyimpan…'
                  : review.is_featured
                    ? 'Sembunyikan'
                    : 'Tampilkan di depan'}
              </button>
            </div>
          </article>
        ))
      )}
    </div>
  )
}
