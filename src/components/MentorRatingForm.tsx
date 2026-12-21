// Rating siswa untuk mentor pengampu kursus (migrasi 127, KPI nomor 4).
// Hanya bisa diisi setelah kursus selesai dan sertifikat kursus terbit
// (migrasi 182, gerbang yang sama dengan Ulasan Kursus 174); sebelum
// itu blok tampil terkunci tanpa bintang. Satu rating per mentor per
// kursus, bisa diubah setelah terbuka. Server (RLS mentor_ratings)
// yang menggerbang.
import { useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { isSmpStudent } from '../lib/childSafety'
import { hasCourseCertificate } from '../lib/courseReviews'
import { friendlyError } from '../lib/friendlyError'
import { fetchProfileNames, supabase } from '../lib/supabase'

interface Teacher {
  id: string
  name: string
  roleLabel: string
}

export default function MentorRatingForm({
  courseId,
  mainMentorId,
  studentId,
}: {
  courseId: string
  mainMentorId: string | null
  studentId: string
}) {
  const { profile } = useAuth()
  // Sineas Cilik tidak memberi rating bintang ke mentor dan nama
  // mentor tidak ditampilkan ke anak (audit 19 Des 2026).
  const smp = isSmpStudent(profile)
  const [hasCertificate, setHasCertificate] = useState<boolean | null>(null)
  const [teachers, setTeachers] = useState<Teacher[]>([])
  const [mine, setMine] = useState<Record<string, number>>({})
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    if (smp) return
    let cancelled = false
    async function load() {
      const cert = await hasCourseCertificate(studentId, courseId)
      if (cancelled) return
      setHasCertificate(cert)
      if (!cert) return
      const { data: coRows } = await supabase
        .from('course_teachers')
        .select('user_id')
        .eq('course_id', courseId)
      const ids = new Set<string>()
      if (mainMentorId) ids.add(mainMentorId)
      for (const r of (coRows ?? []) as { user_id: string }[]) ids.add(r.user_id)
      ids.delete(studentId)
      if (ids.size === 0) return
      const names = await fetchProfileNames([...ids])
      const { data: ratingRows } = await supabase
        .from('mentor_ratings')
        .select('mentor_id, rating')
        .eq('course_id', courseId)
        .eq('student_id', studentId)
      if (cancelled) return
      setTeachers(
        [...ids].map((id) => ({
          id,
          name: names.get(id) ?? 'Mentor',
          roleLabel: id === mainMentorId ? 'mentor utama' : 'mentor pendamping',
        })),
      )
      setMine(
        Object.fromEntries(
          ((ratingRows ?? []) as { mentor_id: string; rating: number }[]).map((r) => [
            r.mentor_id,
            r.rating,
          ]),
        ),
      )
    }
    void load().catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [courseId, mainMentorId, studentId, smp])

  async function rate(mentorId: string, rating: number) {
    setBusyId(mentorId)
    setError(null)
    setNotice(null)
    try {
      const { error: upsertError } = await supabase.from('mentor_ratings').upsert(
        {
          student_id: studentId,
          mentor_id: mentorId,
          course_id: courseId,
          rating,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'student_id,mentor_id,course_id' },
      )
      if (upsertError) throw upsertError
      setMine((prev) => ({ ...prev, [mentorId]: rating }))
      setNotice('Terima kasih, rating mentor tersimpan. Kamu bisa mengubahnya kapan saja.')
    } catch (err) {
      setError(friendlyError(err, 'Rating gagal disimpan.'))
    } finally {
      setBusyId(null)
    }
  }

  if (smp || hasCertificate === null) return null

  if (!hasCertificate) {
    return (
      <section className="section" aria-label="Rating mentor">
        <h2>Rating Mentor</h2>
        <p className="muted">
          Terkunci — rating mentor terbuka setelah kursus selesai dan sertifikat
          kursus terbit.
        </p>
      </section>
    )
  }

  if (teachers.length === 0) return null

  return (
    <section className="section" aria-label="Rating mentor">
      <h2>Rating Mentor</h2>
      <p className="muted">
        Beri rating 1–5 bintang untuk mentor kursus ini. Rata-rata rating siswa menjadi salah satu
        syarat KPI sertifikat mentor.
      </p>
      {error && <p className="error-box">{error}</p>}
      {notice && <p className="notice-box">{notice}</p>}
      {teachers.map((t) => (
        <p key={t.id} style={{ margin: '0.4rem 0' }}>
          <strong>{t.name}</strong> <span className="muted">({t.roleLabel})</span>{' '}
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              className="btn btn-secondary btn-small"
              aria-label={`Rating ${n} bintang untuk ${t.name}`}
              aria-pressed={mine[t.id] === n}
              disabled={busyId === t.id}
              onClick={() => void rate(t.id, n)}
              style={
                mine[t.id] !== undefined && n <= mine[t.id]
                  ? { background: 'var(--film-green, #16865e)', color: '#fff' }
                  : undefined
              }
            >
              {n}★
            </button>
          ))}{' '}
          <span className="muted">
            {mine[t.id] ? `ratingmu ${mine[t.id]}/5` : 'belum kamu nilai'}
          </span>
        </p>
      ))}
    </section>
  )
}
