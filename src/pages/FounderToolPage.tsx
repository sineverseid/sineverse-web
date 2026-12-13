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
    <div className="page">
      <p style={{ margin: '0 0 .75rem' }}>
        <Link to="/founder">← Kembali ke Dashboard Founder</Link>
      </p>
      <header style={{ marginBottom: '1rem' }}>
        <h1 style={{ display: 'flex', alignItems: 'center', gap: '.55rem', margin: '0 0 .35rem' }}>
          <Icon name={meta.icon} size={24} /> {meta.title}
        </h1>
        <p className="muted" style={{ margin: 0 }}>{meta.desc}</p>
      </header>

      {tool === 'pengumuman' ? (
        <>
          <FounderTools onlyTab="pengumuman" />
          <p style={{ marginTop: '1rem' }}>
            <Link to="/pengumuman">Lihat semua pengumuman yang sudah terbit →</Link>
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
