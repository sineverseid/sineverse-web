// SINEVERSE — UI mentor: catatan badge SMP per siswa (migrasi 111,
// keputusan Founder 13 Des 2026). Mentor kursus SMP memilih siswa
// peserta + badge, menulis pesan penyemangat; catatan tampil di
// detail badge siswa itu. RLS membatasi ke peserta kursus yang
// diampu mentor ini (admin semua).
import { useEffect, useMemo, useState } from 'react'
import { fetchProfileNames, supabase } from '../lib/supabase'
import { SMP_BADGE_CATALOG, type SmpBadgeKey } from '../lib/smpBadges'
import {
  deleteSmpBadgeMentorNote,
  fetchCourseSmpBadgeAwards,
  fetchCourseSmpBadgeMentorNotes,
  saveSmpBadgeMentorNote,
  type SmpBadgeMentorNote,
} from '../lib/smpBadgeAwards'
import { friendlyError } from '../lib/friendlyError'

interface StudentOption {
  id: string
  name: string
}

export default function SmpBadgeMentorNotes({
  courseId,
  courseTitle,
  mentorId,
}: {
  courseId: string
  courseTitle: string
  mentorId: string
}) {
  const [students, setStudents] = useState<StudentOption[]>([])
  const [notes, setNotes] = useState<(SmpBadgeMentorNote & { student_id: string })[]>([])
  const [awards, setAwards] = useState<
    { student_id: string; badge_key: SmpBadgeKey; earned_at: string }[]
  >([])
  const [studentId, setStudentId] = useState('')
  const [badgeKey, setBadgeKey] = useState<SmpBadgeKey>('mata-film')
  const [draft, setDraft] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const [{ data: enr }, noteRows, awardRows] = await Promise.all([
          supabase.from('enrollments').select('user_id').eq('course_id', courseId),
          fetchCourseSmpBadgeMentorNotes(courseId).catch(
            () => [] as (SmpBadgeMentorNote & { student_id: string })[],
          ),
          fetchCourseSmpBadgeAwards(courseId).catch(
            () => [] as { student_id: string; badge_key: SmpBadgeKey; earned_at: string }[],
          ),
        ])
        const ids = [...new Set((enr ?? []).map((e) => e.user_id as string))]
        const names = ids.length > 0 ? await fetchProfileNames(ids) : new Map()
        if (cancelled) return
        const options = ids
          .map((id) => ({ id, name: names.get(id) ?? 'Sineas Cilik' }))
          .sort((a, b) => a.name.localeCompare(b.name))
        setStudents(options)
        setNotes(noteRows)
        setAwards(awardRows)
        if (options.length > 0) setStudentId(options[0].id)
      } catch {
        if (!cancelled) setError('Siswa gagal dimuat. Muat ulang halaman.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [courseId])

  const earnedBadges = useMemo(
    () =>
      SMP_BADGE_CATALOG.filter((b) =>
        awards.some((a) => a.student_id === studentId && a.badge_key === b.key),
      ),
    [awards, studentId],
  )

  useEffect(() => {
    if (earnedBadges.length > 0 && !earnedBadges.some((b) => b.key === badgeKey)) {
      setBadgeKey(earnedBadges[0].key)
    }
  }, [earnedBadges, badgeKey])

  const existing = useMemo(
    () => notes.find((n) => n.student_id === studentId && n.badge_key === badgeKey),
    [notes, studentId, badgeKey],
  )

  useEffect(() => {
    setDraft(existing?.note ?? '')
    setMessage(null)
    setError(null)
  }, [existing?.note, studentId, badgeKey])

  async function handleSave() {
    if (!studentId || draft.trim().length === 0) return
    setBusy(true)
    setMessage(null)
    setError(null)
    try {
      await saveSmpBadgeMentorNote({
        studentId,
        courseId,
        badgeKey,
        mentorId,
        note: draft,
      })
      const noteRows = await fetchCourseSmpBadgeMentorNotes(courseId)
      setNotes(noteRows)
      setMessage('Tersimpan. Siswa bisa melihatnya.')
    } catch (err) {
      setError(friendlyError(err, 'Gagal simpan. Coba lagi.'))
    } finally {
      setBusy(false)
    }
  }

  async function handleDelete() {
    if (!studentId || !existing) return
    setBusy(true)
    setMessage(null)
    setError(null)
    try {
      await deleteSmpBadgeMentorNote({ studentId, courseId, badgeKey })
      setNotes((rows) =>
        rows.filter((n) => !(n.student_id === studentId && n.badge_key === badgeKey)),
      )
      setDraft('')
      setMessage('Catatan dihapus.')
    } catch (err) {
      setError(friendlyError(err, 'Gagal hapus. Coba lagi.'))
    } finally {
      setBusy(false)
    }
  }

  if (loading) return null
  if (students.length === 0) return null

  const selectedBadge = SMP_BADGE_CATALOG.find((b) => b.key === badgeKey)

  return (
    <section className="section" aria-label="Catatan Badge SMP">
      <div className="dash-section-head">
        <h2>Catatan Badge</h2>
      </div>
      <p className="muted">
        Tulis pesan semangat untuk siswa {courseTitle}. Hanya untuk badge yang sudah didapat. Siswa melihatnya di badge.
      </p>
      {earnedBadges.length === 0 && (
        <p className="muted">
          Siswa ini belum dapat badge. Belum bisa diberi catatan.
        </p>
      )}
      <div className="smp-badge-note-form">
        <label>
          Siswa
          <select value={studentId} onChange={(e) => setStudentId(e.target.value)}>
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Badge
          <select
            value={badgeKey}
            onChange={(e) => setBadgeKey(e.target.value as SmpBadgeKey)}
            disabled={earnedBadges.length === 0}
          >
            {earnedBadges.length === 0 ? (
              <option value={badgeKey}>Belum ada badge</option>
            ) : (
              earnedBadges.map((b) => (
                <option key={b.key} value={b.key}>
                  {b.label}
                </option>
              ))
            )}
          </select>
        </label>
        {selectedBadge && (
          <img
            className="smp-badge-note-preview"
            src={selectedBadge.image}
            alt={`Badge ${selectedBadge.label}`}
          />
        )}
        <label className="smp-badge-note-text">
          Catatan (maks. 1000 huruf)
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={1000}
            rows={4}
            placeholder="Contoh: Hebat! Kamu berani selesai. Terus berkarya ya!"
          />
        </label>
        <div className="smp-badge-note-actions">
          <button
            type="button"
            className="btn btn-primary"
            disabled={busy || draft.trim().length === 0 || earnedBadges.length === 0}
            onClick={() => void handleSave()}
          >
            {existing ? 'Ubah Catatan' : 'Simpan'}
          </button>
          {existing && (
            <button
              type="button"
              className="btn"
              disabled={busy}
              onClick={() => void handleDelete()}
            >
              Hapus
            </button>
          )}
        </div>
        {message && <p className="smp-badge-note-ok">{message}</p>}
        {error && <p className="smp-badge-note-error">{error}</p>}
      </div>
    </section>
  )
}
