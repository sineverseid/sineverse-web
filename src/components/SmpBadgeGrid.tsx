// SINEVERSE — grid badge Sineas Cilik (Fase 3 kurikulum SMP, migrasi
// 111 fitur klik badge). Dipakai detail kursus SMP dan profil siswa
// SMP. Badge yang belum diraih tetap tampil redup supaya anak
// melihat tujuan berikutnya. Klik badge (diraih/belum) membuka
// detail: gambar besar/bintang, syarat, progres, tanggal diraih,
// catatan Founder, catatan mentor, unduh gambar. Saat grid dimuat,
// award disinkronkan ke server (mencatat tanggal diraih + mengantre
// email kabar orang tua) dan badge yang baru diraih dirayakan
// sekali dengan ucapan selamat.
import { useEffect, useMemo, useState } from 'react'
import type { SmpBadge } from '../lib/smpBadges'
import {
  badgeNoteAuthorLabel,
  fetchBadgeNoteAuthors,
  fetchMySmpBadgeMentorNotes,
  markSmpBadgeCelebrated,
  syncSmpBadgeAwards,
  type SmpBadgeAward,
  type SmpBadgeMentorNote,
} from '../lib/smpBadgeAwards'
import SmpBadgeDetail from './SmpBadgeDetail'

export default function SmpBadgeGrid({
  badges,
  courseId,
}: {
  badges: SmpBadge[]
  /** Kursus pemilik badge; tanpa ini detail tetap tampil tanpa
   *  tanggal diraih/catatan mentor/perayaan. */
  courseId?: string
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [awards, setAwards] = useState<SmpBadgeAward[]>([])
  const [mentorNotes, setMentorNotes] = useState<SmpBadgeMentorNote[]>([])
  const [noteAuthors, setNoteAuthors] = useState<Map<string, { name: string; role: string }>>(new Map())
  const [celebratingKey, setCelebratingKey] = useState<string | null>(null)

  const earnedKeySignature = useMemo(
    () =>
      badges
        .filter((b) => b.earned && b.key)
        .map((b) => b.key)
        .join(','),
    [badges],
  )

  useEffect(() => {
    if (!courseId) return
    let cancelled = false
    async function load() {
      try {
        const [awardRows, noteRows] = await Promise.all([
          syncSmpBadgeAwards(courseId!),
          fetchMySmpBadgeMentorNotes(courseId!).catch(() => [] as SmpBadgeMentorNote[]),
        ])
        if (cancelled) return
        setAwards(awardRows)
        setMentorNotes(noteRows)
        fetchBadgeNoteAuthors(noteRows.map((n) => n.mentor_id))
          .then((authors) => { if (!cancelled) setNoteAuthors(authors) })
          .catch(() => undefined)
        const fresh = awardRows.find((a) => a.is_new)
        if (fresh) setCelebratingKey(fresh.badge_key)
      } catch {
        // Sinkronisasi gagal tidak boleh merusak halaman; badge tetap
        // tampil dari hitungan client, dicoba lagi kunjungan berikut.
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [courseId, earnedKeySignature])

  if (badges.length === 0) return null

  const awardByKey = new Map(awards.map((a) => [a.badge_key, a]))
  const noteByKey = new Map(mentorNotes.map((n) => [n.badge_key, n.note]))
  const selected = badges.find((b) => b.id === selectedId) ?? null
  const celebrating =
    badges.find((b) => b.key === celebratingKey && b.earned) ?? null

  async function closeCelebration() {
    const badge = celebrating
    setCelebratingKey(null)
    if (courseId && badge?.key) {
      setAwards((rows) =>
        rows.map((a) =>
          a.badge_key === badge.key
            ? { ...a, is_new: false, celebrated_at: new Date().toISOString() }
            : a,
        ),
      )
      try {
        await markSmpBadgeCelebrated(courseId, badge.key)
      } catch {
        // Gagal menandai: ucapan bisa tampil lagi kunjungan berikut,
        // tidak menghalangi anak menutupnya sekarang.
      }
      // Badge baru berikutnya (bila ada) dirayakan setelah ini.
      const next = awards.find(
        (a) => a.is_new && a.badge_key !== badge.key,
      )
      if (next) setCelebratingKey(next.badge_key)
    }
  }

  return (
    <>
      <ul className="smp-badge-grid">
        {badges.map((b) => (
          <li key={b.id}>
            <button
              type="button"
              className={`smp-badge-card${b.earned ? ' earned' : ''}`}
              onClick={() => setSelectedId(b.id)}
              aria-label={`Lihat detail badge ${b.label}`}
            >
              {b.earned && b.image ? (
                <img className="smp-badge-img" src={b.image} alt={`Badge ${b.label}`} />
              ) : (
                <span className="smp-badge-medal" aria-hidden="true">
                  ☆
                </span>
              )}
              <h3>{b.label}</h3>
              <p>{b.description}</p>
              <p className="smp-badge-progress">
                {b.earned ? 'Sudah kamu raih. ' : ''}
                {b.progressText}
              </p>
              <p className="smp-badge-tap-hint">Ketuk untuk melihat detail</p>
            </button>
          </li>
        ))}
      </ul>

      {selected && (
        <SmpBadgeDetail
          data={{
            badge: selected,
            earnedAt: selected.key
              ? (awardByKey.get(selected.key)?.earned_at ?? null)
              : null,
            mentorNote: selected.key
              ? (noteByKey.get(selected.key) ?? null)
              : null,
            mentorNoteAuthor: selected.key
              ? badgeNoteAuthorLabel(
                  noteAuthors.get(
                    mentorNotes.find((n) => n.badge_key === selected.key)?.mentor_id ?? '',
                  ),
                )
              : null,
          }}
          onClose={() => setSelectedId(null)}
        />
      )}

      {celebrating && (
        <div
          className="smp-badge-celebrate-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`Selamat, kamu meraih badge ${celebrating.label}`}
        >
          <div className="smp-badge-celebrate">
            <div className="smp-badge-confetti" aria-hidden="true">
              {Array.from({ length: 24 }).map((_, i) => (
                <span key={i} className={`confetti-piece piece-${i % 6}`} />
              ))}
            </div>
            {celebrating.image && (
              <img
                className="smp-badge-celebrate-img"
                src={celebrating.image}
                alt={`Badge ${celebrating.label}`}
              />
            )}
            <h3>Selamat! Badge Baru</h3>
            <p>
              Kamu meraih badge <strong>{celebrating.label}</strong>. Kerja
              bagus, terus berkarya!
            </p>
            <div className="smp-badge-celebrate-actions">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  void closeCelebration()
                  setSelectedId(celebrating.id)
                }}
              >
                Lihat Badge
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => void closeCelebration()}
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
