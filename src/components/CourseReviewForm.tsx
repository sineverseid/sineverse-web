// SINEVERSE — Form Ulasan Kursus (migrasi 174).
//
// Tampil di halaman kursus bila sertifikat kursus siswa sudah terbit
// dan ulasan belum diisi: rating bintang + kuesioner akhir kursus
// (8 pernyataan skala 1-5) + saran + ulasan tertulis, sekali kirim dan
// tidak bisa diubah. Bila sudah diisi: ucapan terima kasih + bintang
// miliknya. Kursus Sineas Cilik tidak memakai form ini (perlindungan
// anak); pemanggil yang menyaringnya.
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import {
  COURSE_REVIEW_QUESTIONS,
  COURSE_REVIEW_SCALE,
  fetchMyCourseReview,
  hasCourseCertificate,
  submitCourseReview,
} from '../lib/courseReviews'
import type { CourseReview } from '../lib/courseReviews'

function Stars({ value }: { value: number }) {
  return (
    <span aria-label={`Rating ${value} dari 5 bintang`} style={{ letterSpacing: 2 }}>
      <span style={{ color: '#f5a623' }}>{'★'.repeat(value)}</span>
      <span style={{ color: '#d5dde6' }}>{'★'.repeat(5 - value)}</span>
    </span>
  )
}

export default function CourseReviewForm({
  courseId,
  courseTitle,
  userId,
}: {
  courseId: string
  courseTitle: string
  userId: string
}) {
  const [ready, setReady] = useState(false)
  const [hasCertificate, setHasCertificate] = useState(false)
  const [mine, setMine] = useState<CourseReview | null>(null)
  const [rating, setRating] = useState(0)
  const [answers, setAnswers] = useState<number[]>(Array(8).fill(0))
  const [suggestion, setSuggestion] = useState('')
  const [review, setReview] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    void (async () => {
      const [cert, existing] = await Promise.all([
        hasCourseCertificate(userId, courseId),
        fetchMyCourseReview(userId, courseId),
      ])
      if (cancelled) return
      setHasCertificate(cert)
      setMine(existing)
      setReady(true)
    })()
    return () => {
      cancelled = true
    }
  }, [courseId, userId])

  if (!ready || !hasCertificate) return null

  if (mine) {
    return (
      <section className="section" aria-label="Ulasan kursus kamu">
        <h2>Ulasan Kamu</h2>
        <p className="notice-box">
          Terima kasih, ulasanmu untuk kursus ini sudah terkirim. <Stars value={mine.rating} />
        </p>
        <p style={{ margin: '0.5rem 0 0' }}>{mine.review}</p>
      </section>
    )
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (rating === 0) {
      setError('Pilih dulu rating bintang untuk kursus ini.')
      return
    }
    if (answers.some((a) => a === 0)) {
      setError('Jawab semua 8 pernyataan kuesioner dulu, ya.')
      return
    }
    if (review.trim().length < 10) {
      setError('Ulasan minimal 10 karakter. Ceritakan pengalaman belajarmu.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      const saved = await submitCourseReview(userId, courseId, {
        rating,
        questionnaire: answers,
        suggestion,
        review,
      })
      setMine(saved)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ulasan gagal dikirim. Coba lagi.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="section" aria-label="Kuesioner dan ulasan kursus">
      <p
        style={{
          margin: 0,
          fontSize: '0.72rem',
          fontWeight: 800,
          letterSpacing: '0.12em',
          color: 'var(--film-green)',
          textTransform: 'uppercase',
        }}
      >
        Kursus selesai · {courseTitle}
      </p>
      <h2 style={{ marginTop: '0.35rem' }}>Bagaimana pengalaman belajarmu?</h2>
      <p className="muted">
        Isi sekali setelah menyelesaikan kursus ini. Jawabanmu membantu kami
        memperbaiki SINEVERSE. Setelah terkirim, ulasan tidak bisa diubah.
      </p>
      {error && <p className="error-box">{error}</p>}
      <form className="form" onSubmit={handleSubmit}>
        <div>
          <p style={{ margin: '0 0 0.35rem', fontWeight: 700 }}>Rating kursus ini</p>
          <div role="radiogroup" aria-label="Rating bintang" style={{ display: 'flex', gap: '0.25rem' }}>
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={rating === n}
                aria-label={`${n} bintang`}
                onClick={() => setRating(n)}
                style={{
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: '2rem',
                  lineHeight: 1,
                  padding: '0.15rem',
                  color: n <= rating ? '#f5a623' : '#d5dde6',
                }}
              >
                ★
              </button>
            ))}
          </div>
        </div>

        {COURSE_REVIEW_QUESTIONS.map((question, qi) => (
          <fieldset
            key={question}
            style={{ border: 'none', borderTop: '1px solid var(--light-grey)', margin: 0, padding: '0.9rem 0 0.2rem' }}
          >
            <legend style={{ fontWeight: 700, padding: 0 }}>
              {qi + 1}. {question}
            </legend>
            <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', marginTop: '0.6rem' }}>
              {COURSE_REVIEW_SCALE.map((label, si) => {
                const value = si + 1
                const selected = answers[qi] === value
                return (
                  <button
                    key={label}
                    type="button"
                    aria-pressed={selected}
                    onClick={() =>
                      setAnswers((prev) => prev.map((a, i) => (i === qi ? value : a)))
                    }
                    style={{
                      borderRadius: 999,
                      padding: '0.45rem 0.85rem',
                      fontSize: '0.82rem',
                      fontWeight: selected ? 800 : 600,
                      cursor: 'pointer',
                      border: selected
                        ? '1.5px solid var(--film-green)'
                        : '1.5px solid var(--light-grey)',
                      background: selected ? 'var(--film-green)' : '#fff',
                      color: selected ? '#fff' : 'var(--muted)',
                    }}
                  >
                    {label}
                  </button>
                )
              })}
            </div>
          </fieldset>
        ))}

        <label>
          Apa saranmu supaya kursus ini lebih baik? (boleh kosong)
          <textarea
            value={suggestion}
            onChange={(e) => setSuggestion(e.target.value)}
            rows={3}
            placeholder="Tulis saranmu di sini"
          />
        </label>
        <label>
          Tulis ulasanmu untuk kursus ini
          <textarea
            value={review}
            onChange={(e) => setReview(e.target.value)}
            rows={4}
            required
            minLength={10}
            placeholder="Ceritakan pengalaman belajarmu. Ulasan terpilih bisa ditampilkan di halaman depan SINEVERSE."
          />
        </label>
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? 'Mengirim…' : 'Kirim Kuesioner & Ulasan'}
        </button>
      </form>
    </section>
  )
}
