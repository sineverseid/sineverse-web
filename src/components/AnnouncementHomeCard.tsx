import { Link } from 'react-router-dom'
import Icon from './icons'
import { fmtDateOnly } from '../lib/guarded'
import type { Announcement } from '../lib/types'

/** Kotak pengumuman beranda siswa dan mentor (21 Des 2026, menggantikan kotak
    kata-kata Founder). Hanya tampil bila ada pengumuman terbit;
    belum ada pengumuman = tidak ada kotak sama sekali. */
export default function AnnouncementHomeCard({
  announcement,
}: {
  announcement: Announcement | null
}) {
  if (!announcement) return null
  const excerpt =
    announcement.body && announcement.body.length > 120
      ? `${announcement.body.slice(0, 120).trimEnd()}…`
      : (announcement.body ?? '')
  const date = fmtDateOnly(announcement.publish_at ?? announcement.created_at)
  return (
    <Link to="/pengumuman" className="announce-banner" aria-label={`Pengumuman: ${announcement.title}`}>
      <span className="announce-icon">
        <Icon name="announcement" size={24} />
      </span>
      <span className="announce-body">
        <span className="announce-eyebrow">Pengumuman{date ? ` · ${date}` : ''}</span>
        <strong>{announcement.title}</strong>
        {excerpt && <span>{excerpt}</span>}
      </span>
      <span className="announce-chevron">
        <Icon name="chevronRight" size={20} />
      </span>
    </Link>
  )
}
