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
        const [{ data: enr }, noteRows] = await Promise.all([
          supabase.from('enrollments').select('user_id').eq('course_id', courseId),
          fetchCourseSmpBadgeMentorNotes(courseId).catch(
            () => [] as (SmpBadgeMentorNote & { student_id: string })[],
          ),
        ])
        const ids = [...new Set((enr ?? []).map((e) => e.user_id as string))]
        const names = ids.length > 0 ? await fetchProfileNames(ids) : new Map()
        if (cancelled) return
        const options = ids
          .map((id) => ({ id, name: names.get(id) ?? 'Siswa SMP' }))
          .sort((a, b) => a.name.localeCompare(b.name))
        setStudents(options)
        setNotes(noteRows)
        if (options.length > 0) setStudentId(options[0].id)
      } catch {
        if (!cancelled) setError('Daftar siswa belum bisa dimuat. Coba muat ulang halaman ini.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [courseId])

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
      setMessage('Catatan tersimpan. Siswa akan melihatnya di detail badge-nya.')
    } catch (err) {
      setError(friendlyError(err, 'Catatan belum bisa disimpan. Coba lagi.'))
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
      setError(friendlyError(err, 'Catatan belum bisa dihapus. Coba lagi.'))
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
        <h2>Catatan Badge untuk Siswa SMP</h2>
      </div>
      <p className="muted">
        Tulis pesan penyemangat untuk siswa di kursus {courseTitle}. Catatanmu
        tampil di detail badge siswa saat ia mengetuk badge-nya.
      </p>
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
          >
            {SMP_BADGE_CATALOG.map((b) => (
              <option key={b.key} value={b.key}>
                {b.label}
              </option>
            ))}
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
          Catatan untuk siswa (maksimal 1000 karakter)
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={1000}
            rows={4}
            placeholder="Contoh: Hebat, kamu sudah berani menyelesaikan modul ini. Terus berkarya ya!"
          />
        </label>
        <div className="smp-badge-note-actions">
          <button
            type="button"
            className="btn btn-primary"
            disabled={busy || draft.trim().length === 0}
            onClick={() => void handleSave()}
          >
            {existing ? 'Perbarui Catatan' : 'Simpan Catatan'}
          </button>
          {existing && (
            <button
              type="button"
              className="btn"
              disabled={busy}
              onClick={() => void handleDelete()}
            >
              Hapus Catatan
            </button>
          )}
        </div>
        {message && <p className="smp-badge-note-ok">{message}</p>}
        {error && <p className="smp-badge-note-error">{error}</p>}
      </div>
    </section>
  )
}
