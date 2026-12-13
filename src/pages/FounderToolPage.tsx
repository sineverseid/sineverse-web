// Halaman khusus tiap tombol aksi cepat Dashboard Founder (13 Des 2026).
// Founder: klik tombol hanya scroll = tidak berguna. Tiap tombol kini
// membuka halaman tersendiri berisi fungsi lengkapnya.
import { Link } from 'react-router-dom'
import FounderTools from '../components/FounderTools'
import Icon, { type IconName } from '../components/icons'

export type FounderToolKind = 'pengumuman' | 'catatan' | 'peralatan'

const META: Record<FounderToolKind, { title: string; desc: string; icon: IconName }> = {
  pengumuman: {
    title: 'Pengumuman Founder',
    desc: 'Tulis dan terbitkan pengumuman untuk siswa, mentor, atau semua pengguna.',
    icon: 'announcement',
  },
  catatan: {
    title: 'Catatan Founder',
    desc: 'Surat singkat untuk siswa SMP yang meraih tiap badge. Ubah teksnya, simpan, langsung berlaku tanpa deploy.',
    icon: 'fileText',
  },
  peralatan: {
    title: 'Peralatan Founder',
    desc: 'Pengumuman, catatan badge, quote harian, Ruang Founder, dan unduh laporan — semua dalam satu halaman.',
    icon: 'settings',
  },
}

export default function FounderToolPage({ tool }: { tool: FounderToolKind }) {
  const meta = META[tool]
  return (
    <div className="page fd-tool-page">
      <p className="fd-back-row">
        <Link to="/founder" className="fd-back-link">← Kembali ke Dashboard Founder</Link>
      </p>
      <header className="page-header fd-tool-head">
        <span className="page-header-icon"><Icon name={meta.icon} size={26} /></span>
        <div className="page-header-text">
          <h1>{meta.title}</h1>
          <p className="muted">{meta.desc}</p>
        </div>
      </header>

      {tool === 'pengumuman' ? (
        <>
          <FounderTools onlyTab="pengumuman" />
          <p className="fd-tool-foot">
            <Link to="/pengumuman" className="btn btn-ghost fd-tool-foot-link">
              Lihat semua pengumuman yang sudah terbit →
            </Link>
          </p>
        </>
      ) : tool === 'catatan' ? (
        <FounderTools onlyTab="badge" />
      ) : (
        <FounderTools />
      )}
    </div>
  )
}
