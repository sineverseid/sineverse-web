// SINEVERSE — detail badge SMP saat badge diklik (migrasi 111,
// keputusan Founder 13 Des 2026): gambar besar/bintang, nama,
// syarat, progres, tanggal diraih, catatan Founder gaya D, catatan
// mentor, dan unduh gambar badge. Dipakai grid badge (detail kursus
// + profil) dan chip badge Beranda SMP.
import { useEffect, useState } from 'react'
import type { SmpBadge } from '../lib/smpBadges'
import { fmtDateOnly } from '../lib/guarded'
import { getBadgeNotes } from '../lib/founder'

export interface SmpBadgeDetailData {
  badge: SmpBadge
  /** Tanggal diraih dari catatan resmi award; null bila belum ada. */
  earnedAt: string | null
  /** Catatan mentor untuk siswa ini; null bila belum ditulis. */
  mentorNote: string | null
}

export default function SmpBadgeDetail({
  data,
  onClose,
}: {
  data: SmpBadgeDetailData
  onClose: () => void
}) {
  const { badge, earnedAt, mentorNote } = data
  // Catatan Founder terbaru dari founder_content; teks bawaan jadi
  // cadangan. Hanya dimuat/ditampilkan setelah badge diraih.
  const [remoteNote, setRemoteNote] = useState<string | null>(null)
  useEffect(() => {
    if (!badge.earned || !badge.key) return
    let alive = true
    getBadgeNotes()
      .then((v: unknown) => {
        if (!alive || !v || typeof v !== 'object' || Array.isArray(v)) return
        const t = (v as Record<string, unknown>)[badge.key as string]
        if (typeof t === 'string' && t.trim()) setRemoteNote(t.trim())
      })
      .catch(() => undefined)
    return () => { alive = false }
  }, [badge.earned, badge.key])
  const founderNote = badge.earned ? (remoteNote ?? badge.founderNote) : undefined

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div
      className="smp-badge-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`Detail badge ${badge.label}`}
      onClick={onClose}
    >
      <div className="smp-badge-modal" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="smp-badge-modal-close"
          onClick={onClose}
          aria-label="Tutup detail badge"
        >
          ×
        </button>

        {badge.earned && badge.image ? (
          <img
            className="smp-badge-modal-img"
            src={badge.image}
            alt={`Badge ${badge.label}`}
          />
        ) : (
          <span className="smp-badge-modal-star" aria-hidden="true">
            ☆
          </span>
        )}

        <h3>{badge.label}</h3>
        <p className="smp-badge-modal-desc">{badge.description}</p>

        <dl className="smp-badge-modal-facts">
          <div>
            <dt>Syarat meraih</dt>
            <dd>{badge.requirement}</dd>
          </div>
          <div>
            <dt>Kemajuanmu</dt>
            <dd>
              {badge.earned ? 'Sudah kamu raih. ' : ''}
              {badge.progressText}
            </dd>
          </div>
          {badge.earned && earnedAt && (
            <div>
              <dt>Tanggal diraih</dt>
              <dd>{fmtDateOnly(earnedAt)}</dd>
            </div>
          )}
        </dl>

        {badge.earned && founderNote ? (
          <figure className="smp-badge-founder-note">
            <figcaption>Catatan dari Founder</figcaption>
            <blockquote>{founderNote}</blockquote>
            <p className="smp-badge-note-sign">— Arif Hidayat, Founder SINEVERSE</p>
          </figure>
        ) : (
          !badge.earned && (
            <figure className="smp-badge-note-locked">
              <figcaption>Catatan dari Founder</figcaption>
              <blockquote>
                🔒 Catatan dari Founder terbuka setelah kamu meraih badge ini.
              </blockquote>
            </figure>
          )
        )}

        {badge.earned && mentorNote && (
          <figure className="smp-badge-mentor-note">
            <figcaption>Catatan dari Mentormu</figcaption>
            <blockquote>{mentorNote}</blockquote>
          </figure>
        )}

        {badge.earned && badge.image && (
          <a
            className="btn btn-primary smp-badge-download"
            href={badge.image}
            download={`badge-${badge.key ?? badge.id}.svg`}
          >
            Unduh Gambar Badge
          </a>
        )}
      </div>
    </div>
  )
}
