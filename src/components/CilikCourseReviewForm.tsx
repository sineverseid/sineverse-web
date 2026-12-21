// SINEVERSE — Kuesioner akhir kursus Sineas Cilik (migrasi 205).
//
// Sesudah semua pertemuan selesai: bintang besar untuk kursus dan
// Mentor Sineas, 8 pernyataan bahasa anak dengan pilihan wajah senang,
// saran singkat, dan cerita yang paling disuka. Isi sekali, tidak bisa
// diubah. Hasil masuk Admin, tidak langsung tampil di halaman depan.
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import {
  CILIK_REVIEW_QUESTIONS,
  CILIK_REVIEW_SCALE,
  fetchMyCourseReview,
  submitCourseReview,
} from '../lib/courseReviews'
import type { CourseReview } from '../lib/courseReviews'

function BigStars({
  label,
  value,
  onPick,
}: {
  label: string
  value: number
  onPick: (n: number) => void
}) {
  return (
    <div>
      <p style={{ margin: '0 0 0.35rem', fontWeight: 800 }}>{label}</p>
      <div role="radiogroup" aria-label={label} style={{ display: 'flex', gap: '0.35rem' }}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${n} bintang`}
            onClick={() => onPick(n)}
            style={{
              background: n <= value ? '#fff4d6' : '#fff',
              border: n <= value ? '2px solid #f5a623' : '2px solid var(--light-grey)',
              borderRadius: 16,
              cursor: 'pointer',
              fontSize: '2.1rem',
              lineHeight: 1,
              width: 56,
              height: 56,
              color: n <= value ? '#f5a623' : '#d5dde6',
            }}
          >
            ★
          </button>
        ))}
      </div>
    </div>
  )
}

export default function CilikCourseReviewForm({
  courseId,
  courseTitle,
  userId,
  mentorId,
  complete,
}: {
  courseId: string
  courseTitle: string
  userId: string
  mentorId: string | null
  complete: boolean
}) {
  const [ready, setReady] = useState(false)
  const [mine, setMine] = useState<CourseReview | null>(null)
  const [rating, setRating] = useState(0)
  const [mentorRating, setMentorRating] = useState(0)
  const [answers, setAnswers] = useState<number[]>(Array(8).fill(0))
  const [suggestion, setSuggestion] = useState('')
  const [review, setReview] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    void fetchMyCourseReview(userId, courseId).then((existing) => {
      if (cancelled) return
      setMine(existing)
      setReady(true)
    })
    return () => {
      cancelled = true
    }
  }, [courseId, userId])

  if (!ready) return null

  if (mine) {
    return (
      <section className="cilik-badges" aria-label="Kuesioner kamu">
        <h2>Kuesioner Kamu ⭐</h2>
        <p>
          Terima kasih! Kuesionermu sudah terkirim. Kamu memberi{' '}
          <strong>{mine.rating} bintang</strong> untuk kursus ini
          {mine.mentor_rating ? (
            <>
              {' '}dan <strong>{mine.mentor_rating} bintang</strong> untuk Mentor Sineas
            </>
          ) : null}
          .
        </p>
      </section>
    )
  }

  if (!complete) {
    return (
      <section className="cilik-badges" aria-label="Kuesioner akhir kursus">
        <h2>Kuesioner Akhir Kursus ⭐</h2>
        <p>🔒 Terbuka setelah semua pertemuan selesai. Semangat!</p>
      </section>
    )
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (rating === 0) return setError('Ketuk bintang untuk kursusnya dulu, ya.')
    if (mentorId && mentorRating === 0)
      return setError('Ketuk bintang untuk Mentor Sineas dulu, ya.')
    if (answers.some((a) => a === 0))
      return setError('Pilih wajah untuk semua pertanyaan dulu, ya.')
    if (review.trim().length < 10)
      return setError('Ceritakan sedikit yang paling kamu suka, ya.')
    setBusy(true)
    setError(null)
    try {
      const saved = await submitCourseReview(userId, courseId, {
        rating,
        questionnaire: answers,
        suggestion,
        review,
        mentorId,
        mentorRating: mentorId ? mentorRating : null,
      })
      setMine(saved)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kuesioner gagal dikirim. Coba lagi.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="cilik-badges" aria-label="Kuesioner akhir kursus">
      <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
        <img
          src="/sineas-cilik/saka-kirana-sapa.svg"
          alt="Saka dan Kirana"
          width={72}
          height={76}
          style={{ flex: 'none' }}
        />
        <div>
          <h2 style={{ margin: 0 }}>Kamu selesai! 🎉</h2>
          <p style={{ margin: '0.25rem 0 0' }}>
            Bagaimana kursus {courseTitle}? Isi sekali, tidak bisa diubah.
          </p>
        </div>
      </div>
      {error && <p className="error-box">{error}</p>}
      <form className="form" onSubmit={handleSubmit} style={{ marginTop: '1rem' }}>
        <BigStars label="⭐ Bintang untuk kursus ini" value={rating} onPick={setRating} />
        {mentorId && (
          <BigStars
            label="⭐ Bintang untuk Mentor Sineas"
            value={mentorRating}
            onPick={setMentorRating}
          />
        )}
        {CILIK_REVIEW_QUESTIONS.map((question, qi) => (
          <fieldset
            key={question}
            style={{
              border: 'none',
              borderTop: '1px solid var(--light-grey)',
              margin: 0,
              padding: '0.9rem 0 0.2rem',
            }}
          >
            <legend style={{ fontWeight: 800, padding: 0 }}>
              {qi + 1}. {question}
            </legend>
            <div
              style={{
                display: 'flex',
                gap: '0.45rem',
                flexWrap: 'wrap',
                marginTop: '0.6rem',
              }}
            >
              {CILIK_REVIEW_SCALE.map((choice, si) => {
                const value = si + 1
                const selected = answers[qi] === value
                return (
                  <button
                    key={choice.label}
                    type="button"
                    aria-pressed={selected}
                    onClick={() =>
                      setAnswers((prev) => prev.map((a, i) => (i === qi ? value : a)))
                    }
                    style={{
                      borderRadius: 16,
                      padding: '0.5rem 0.7rem',
                      fontSize: '0.8rem',
                      fontWeight: selected ? 800 : 600,
                      cursor: 'pointer',
                      border: selected
                        ? '2px solid var(--film-green)'
                        : '2px solid var(--light-grey)',
                      background: selected ? '#dff3e6' : '#fff',
                      color: 'var(--navy)',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: '0.15rem',
                      minWidth: 60,
                    }}
                  >
                    <span style={{ fontSize: '1.6rem', lineHeight: 1 }}>{choice.face}</span>
                    {choice.label}
                  </button>
                )
              })}
            </div>
          </fieldset>
        ))}
        <label>
          Apa saranmu supaya kursus ini lebih seru? (boleh kosong)
          <textarea
            value={suggestion}
            onChange={(e) => setSuggestion(e.target.value)}
            rows={2}
            placeholder="Tulis saranmu di sini"
          />
        </label>
        <label>
          Ceritakan yang paling kamu suka
          <textarea
            value={review}
            onChange={(e) => setReview(e.target.value)}
            rows={3}
            required
            minLength={10}
            placeholder="Aku paling suka waktu…"
          />
        </label>
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? 'Mengirim…' : 'Kirim Kuesioner ⭐'}
        </button>
      </form>
    </section>
  )
}
