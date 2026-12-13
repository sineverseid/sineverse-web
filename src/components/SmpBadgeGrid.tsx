// SINEVERSE — grid badge jalur SMP (Fase 3 kurikulum SMP).
// Dipakai detail kursus SMP dan profil siswa SMP. Badge yang belum
// diraih tetap tampil redup supaya anak melihat tujuan berikutnya.
import type { SmpBadge } from '../lib/smpBadges'

export default function SmpBadgeGrid({ badges }: { badges: SmpBadge[] }) {
  if (badges.length === 0) return null
  return (
    <ul className="smp-badge-grid">
      {badges.map((b) => (
        <li key={b.id} className={`smp-badge-card${b.earned ? ' earned' : ''}`}>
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
        </li>
      ))}
    </ul>
  )
}
