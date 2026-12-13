// Navigasi Menu Founder 18 menu berkelompok A–E (13 Des 2026).
// Tiap menu membuka halaman khususnya, bukan scroll.
import { Link } from 'react-router-dom'
import { FOUNDER_MENU } from '../lib/founderMenu'
import Icon from './icons'

export function founderMenuPath(slug: string): string {
  // Ringkasan = Dashboard Founder yang sudah ada (grafik tren per jenjang,
  // donut Siswa per Jenjang, bar Aktivitas/Kursus/Sekolah/Sebaran tetap di sana).
  return slug === 'ringkasan' ? '/founder' : `/founder/menu/${slug}`
}

export default function FounderNav({ active }: { active?: string }) {
  return (
    <nav className="fm-nav" aria-label="Menu Founder">
      {FOUNDER_MENU.map((group) => (
        <section key={group.key} className="fm-nav-group">
          <h2>{group.label}</h2>
          <div className="fm-nav-items">
            {group.items.map((item) => (
              <Link
                key={item.slug}
                to={founderMenuPath(item.slug)}
                className={`fm-nav-item${active === item.slug ? ' is-active' : ''}`}
                aria-current={active === item.slug ? 'page' : undefined}
              >
                <span className="fm-nav-icon"><Icon name={item.icon} size={20} /></span>
                <span className="fm-nav-text">
                  <strong>{item.label}</strong>
                  <small>{item.desc}</small>
                </span>
                <span className="fd-chev" aria-hidden="true">›</span>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </nav>
  )
}
