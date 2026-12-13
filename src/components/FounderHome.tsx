// Beranda Founder (13 Des 2026): ringkasan platform + data sekolah.
// Data hanya AGREGAT dari RPC get_founder_dashboard() (migrasi 112,
// gerbang is_founder()). Tanpa data pribadi sensitif, tanpa isi chat anak.
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { friendlyError } from '../lib/friendlyError'

type Num = Record<string, number>
interface SchoolRow { nama: string; jenjang?: string | null; provinsi?: string | null; kabupaten?: string | null; siswa: number; siswa_terbaru?: string }
interface RegionRow { provinsi?: string; kabupaten?: string; siswa: number }
interface CourseRow { nama: string; jenjang?: string | null; peserta: number; tugas_terkumpul: number }
interface FounderData {
  generated_at: string
  pengguna: Num
  persetujuan_orang_tua: Num
  belajar: Num
  karya: Num
  mentor: Num
  keamanan: Num
  keputusan: Num
  sekolah_terbanyak: SchoolRow[]
  sebaran_provinsi: RegionRow[]
  sebaran_kabupaten: RegionRow[]
  sekolah_baru: SchoolRow[]
  kursus_teraktif: CourseRow[]
}

const fmt = (n: number | undefined) => new Intl.NumberFormat('id-ID').format(n ?? 0)
const jenjangLabel = (j?: string | null) => (j ? j.toUpperCase() : '—')

function Stat({ num, label, sub }: { num: number | undefined; label: string; sub?: string }) {
  return (
    <div className="admin-home-stat">
      <span className="admin-home-stat-num">{fmt(num)}</span>
      <span className="admin-home-stat-label">{label}</span>
      {sub ? <span className="admin-home-stat-sub">{sub}</span> : null}
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="founder-section" aria-label={title}>
      <h2 className="founder-section-title">{title}</h2>
      {children}
    </section>
  )
}

export default function FounderHome({ profileName }: { profileName: string }) {
  const [data, setData] = useState<FounderData | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    supabase.rpc('get_founder_dashboard').then(({ data: d, error: e }) => {
      if (!alive) return
      if (e) setError(friendlyError(e, 'Ringkasan Founder gagal dimuat.'))
      else setData(d as FounderData)
    })
    return () => { alive = false }
  }, [])

  const firstName = profileName.trim().split(/\s+/)[0] || 'Founder'
  if (error) return <p className="error-box">{error}</p>
  if (!data) return <p className="muted">Memuat Ringkasan Founder…</p>

  const p = data.pengguna
  const totalSiswa = (p.siswa_smp ?? 0) + (p.siswa_sma ?? 0) + (p.siswa_smk ?? 0) + (p.siswa_lain ?? 0)
  const keputusanTotal = Object.values(data.keputusan).reduce((a, b) => a + b, 0)

  return (
    <div className="admin-home founder-home">
      <section className="admin-home-hero">
        <img src="./home-hero-screening.webp" alt="Pemutaran film malam di lapangan dengan layar besar" className="dash-hero-photo" />
        <div className="dash-hero-shade" aria-hidden="true" />
        <div className="dash-hero-accent" aria-hidden="true" />
        <div className="dash-hero-content">
          <p className="admin-home-hero-eyebrow">BERANDA FOUNDER</p>
          <h1 className="admin-home-hero-title">Halo, {firstName}</h1>
          <p className="admin-home-hero-sub">
            {fmt(totalSiswa)} siswa · {fmt(p.mentor)} mentor · {fmt(data.belajar.kursus)} kursus ·{' '}
            {fmt(keputusanTotal)} keputusan menunggu
          </p>
        </div>
      </section>

      <Section title="Pengguna per Jenjang">
        <div className="admin-home-stats">
          <Stat num={p.siswa_smp} label="Siswa SMP" />
          <Stat num={p.siswa_sma} label="Siswa SMA" />
          <Stat num={p.siswa_smk} label="Siswa SMK" />
          <Stat num={p.mentor} label="Mentor" sub={`${fmt(data.mentor.mengampu_kursus)} mengampu kursus`} />
          <Stat num={p.siswa_baru_7_hari} label="Siswa Baru 7 Hari" sub={`${fmt(p.baru_30_hari)} pengguna baru 30 hari`} />
          <Stat num={data.persetujuan_orang_tua.menunggu} label="Persetujuan Orang Tua Menunggu" sub={`${fmt(data.persetujuan_orang_tua.disetujui)} sudah disetujui`} />
        </div>
      </Section>

      <Section title="Belajar">
        <div className="admin-home-stats">
          <Stat num={data.belajar.pendaftaran_kursus} label="Pendaftaran Kursus" sub={`${fmt(data.belajar.kursus)} kursus · ${fmt(data.belajar.kursus_smp)} SMP`} />
          <Stat num={data.belajar.pertemuan_selesai} label="Pertemuan Selesai" />
          <Stat num={data.belajar.tugas_terkumpul} label="Tugas Terkumpul" sub={`${fmt(data.belajar.tugas_menunggu_nilai)} menunggu dinilai`} />
          <Stat num={data.belajar.badge_smp} label="Badge SMP Diraih" />
          <Stat num={data.belajar.sertifikat} label="Sertifikat Terbit" />
        </div>
        {data.kursus_teraktif.length > 0 && (
          <ul className="founder-list">
            {data.kursus_teraktif.map((c) => (
              <li key={c.nama}>
                <span>{c.nama} <em>({jenjangLabel(c.jenjang)})</em></span>
                <strong>{fmt(c.peserta)} peserta · {fmt(c.tugas_terkumpul)} tugas</strong>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Karya, Proyek, Komunitas">
        <div className="admin-home-stats">
          <Stat num={data.karya.film_tayang} label="Film Tayang" sub={`${fmt(data.karya.film)} film · ${fmt(data.karya.film_menunggu)} menunggu`} />
          <Stat num={data.karya.proyek} label="Proyek" />
          <Stat num={data.karya.komunitas} label="Komunitas" sub={`${fmt(data.karya.postingan_komunitas)} postingan`} />
          <Stat num={data.karya.postingan_menunggu_moderasi} label="Postingan Menunggu Moderasi" />
        </div>
      </Section>

      <Section title="Keamanan & Keputusan Menunggu">
        <div className="admin-home-stats">
          <Stat num={data.keamanan.laporan_terbuka} label="Laporan Keamanan Terbuka" sub={`${fmt(data.keamanan.laporan_selesai)} selesai`} />
          <Stat num={data.keputusan.lamaran_mentor} label="Lamaran Mentor" />
          <Stat num={data.keputusan.klaim_kursus} label="Klaim Mengampu" />
          <Stat num={data.keputusan.karya_menunggu} label="Karya Menunggu" />
          <Stat num={data.keputusan.usulan_komunitas} label="Usulan Komunitas" />
          <Stat num={data.keputusan.permintaan_data_orang_tua} label="Permintaan Data Orang Tua" />
        </div>
        <p className="muted">Ringkasan saja — isi chat anak dan data pribadi sensitif tidak ditampilkan di sini.</p>
      </Section>

      <Section title="Sekolah Terbanyak Siswanya">
        {data.sekolah_terbanyak.length === 0 ? <p className="empty">Belum ada siswa dengan data sekolah.</p> : (
          <ul className="founder-list">
            {data.sekolah_terbanyak.map((s, i) => (
              <li key={`${s.nama}-${i}`}>
                <span>{s.nama} <em>{jenjangLabel(s.jenjang)} · {[s.kabupaten, s.provinsi].filter(Boolean).join(', ') || 'daerah belum diisi'}</em></span>
                <strong>{fmt(s.siswa)} siswa</strong>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Sebaran Siswa">
        <div className="founder-cols">
          <div>
            <h3>Provinsi</h3>
            <ul className="founder-list">
              {data.sebaran_provinsi.map((r, i) => (
                <li key={i}><span>{r.provinsi}</span><strong>{fmt(r.siswa)}</strong></li>
              ))}
            </ul>
          </div>
          <div>
            <h3>Kabupaten/Kota</h3>
            <ul className="founder-list">
              {data.sebaran_kabupaten.map((r, i) => (
                <li key={i}><span>{r.kabupaten}{r.provinsi ? <em> · {r.provinsi}</em> : null}</span><strong>{fmt(r.siswa)}</strong></li>
              ))}
            </ul>
          </div>
        </div>
      </Section>

      <Section title="Sekolah Baru Bergabung (30 Hari)">
        {data.sekolah_baru.length === 0 ? <p className="empty">Belum ada sekolah baru dalam 30 hari terakhir.</p> : (
          <ul className="founder-list">
            {data.sekolah_baru.map((s, i) => (
              <li key={`${s.nama}-${i}`}>
                <span>{s.nama} <em>{jenjangLabel(s.jenjang)} · {[s.kabupaten, s.provinsi].filter(Boolean).join(', ') || 'daerah belum diisi'}</em></span>
                <strong>{fmt(s.siswa)} siswa</strong>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  )
}
