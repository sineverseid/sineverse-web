// SINEVERSE — sidebar vertikal Admin Panel (refactor navigasi 10 Des 2026).
// Menggantikan baris pill datar WorkspaceNav yang meluber di desktop:
// menu dikelompokkan (ADMIN_NAV_GROUPS), tiap grup bisa diciutkan.
// Desktop: kolom kiri sticky di samping konten. Handphone/tablet: tombol
// "Menu Admin" membuka sidebar sebagai drawer dari kiri dengan backdrop —
// sidebar tidak pernah memakan layar saat tertutup.
// Deteksi aktif dibuat sendiri (bukan NavLink): NavLink mengabaikan hash,
// padahal 4 item grup "Pengguna & Komunitas" menaut ke anchor /admin#....
import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import Icon from './icons'
import { ADMIN_NAV_GROUPS, type WorkspaceNavEntry } from '../lib/workspaceNav'

// Item aktif: anchor cocok bila pathname + hash sama persis; entri end
// (/admin) hanya aktif tanpa hash; sisanya cocok prefix per segmen supaya
// '/admin/sertifikat' tetap aktif saat di tab '/admin/sertifikat/terbitkan'.
function isEntryActive(entry: WorkspaceNavEntry, pathname: string, hash: string): boolean {
  const hashIndex = entry.to.indexOf('#')
  if (hashIndex >= 0) {
    return pathname === entry.to.slice(0, hashIndex) && hash === entry.to.slice(hashIndex)
  }
  if (entry.end) return pathname === entry.to && !hash
  return pathname === entry.to || pathname.startsWith(`${entry.to}/`)
}

export default function AdminSidebar() {
  const location = useLocation()
  const [drawerOpen, setDrawerOpen] = useState(false)
  // Grup diciutkan per judul; default semua terbuka.
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({})

  // Pindah halaman (atau anchor) selalu menutup drawer di layar sempit.
  useEffect(() => {
    setDrawerOpen(false)
  }, [location.pathname, location.hash])

  const toggleGroup = (title: string) =>
    setCollapsed((prev) => ({ ...prev, [title]: !prev[title] }))

  return (
    <>
      <button
        type="button"
        className="admin-sidebar-toggle"
        aria-expanded={drawerOpen}
        aria-controls="admin-sidebar"
        onClick={() => setDrawerOpen((v) => !v)}
      >
        <Icon name="more" size={18} />
        <span>Menu Admin</span>
      </button>

      {drawerOpen && (
        <div
          className="admin-sidebar-backdrop"
          onClick={() => setDrawerOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        id="admin-sidebar"
        className={`admin-sidebar${drawerOpen ? ' is-open' : ''}`}
        aria-label="Menu Admin"
      >
        <p className="admin-sidebar-title">Admin Panel</p>
        {ADMIN_NAV_GROUPS.map((group) => {
          const isCollapsed = !!collapsed[group.title]
          const hasActive = group.entries.some((e) =>
            isEntryActive(e, location.pathname, location.hash),
          )
          return (
            <section
              key={group.title}
              className={`admin-sidebar-group${isCollapsed ? ' is-collapsed' : ''}${hasActive ? ' has-active' : ''}`}
            >
              <button
                type="button"
                className="admin-sidebar-group-head"
                aria-expanded={!isCollapsed}
                onClick={() => toggleGroup(group.title)}
              >
                <span>{group.title}</span>
                <Icon
                  name="chevronRight"
                  size={16}
                  className="admin-sidebar-chevron"
                />
              </button>
              {!isCollapsed && (
                <ul className="admin-sidebar-list">
                  {group.entries.map((entry) => {
                    const active = isEntryActive(
                      entry,
                      location.pathname,
                      location.hash,
                    )
                    return (
                      <li key={entry.to}>
                        <Link
                          to={entry.to}
                          className={`admin-sidebar-item${active ? ' active' : ''}`}
                          aria-current={active ? 'page' : undefined}
                        >
                          <Icon name={entry.icon} size={17} />
                          <span>{entry.label}</span>
                          {entry.public && (
                            <span className="admin-sidebar-public">Publik</span>
                          )}
                        </Link>
                      </li>
                    )
                  })}
                </ul>
              )}
            </section>
          )
        })}
      </aside>
    </>
  )
}
