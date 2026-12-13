// Beranda Founder (13 Des 2026, rombak dashboard profesional):
// ringkasan platform + data sekolah. Data hanya AGREGAT dari RPC
// get_founder_dashboard() (migrasi 112, gerbang is_founder()).
// Tanpa data pribadi sensitif, tanpa isi chat anak.
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { friendlyError } from '../lib/friendlyError'
import Icon, { type IconName } from './icons'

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
const daerah = (s: SchoolRow) => [s.kabupaten, s.provinsi].filter(Boolean).join(', ') || 'daerah belum diisi'

function Kpi({ icon, num, label, sub, tone }: {
  icon: IconName; num: number | undefined; label: string; sub?: string; tone?: 'alert' | 'ok'
}) {
  return (
    <div className={`fd-kpi${tone ? ` fd-kpi-${tone}` : ''}`}>
      <span className="fd-kpi-icon"><Icon name={icon} size={20} /></span>
      <span className="fd-kpi-body">
        <span className="fd-kpi-num">{fmt(num)}</span>
        <span className="fd-kpi-label">{label}</span>
        {sub ? <span className="fd-kpi-sub">{sub}</span> : null}
      </span>
    </div>
  )
}

function Panel({ title, icon, children, wide }: {
  title: string; icon: IconName; children: React.ReactNode; wide?: boolean
}) {
  return (
    <section className={`fd-panel${wide ? ' fd-panel-wide' : ''}`} aria-label={title}>
      <header className="fd-panel-head">
        <span className="fd-panel-icon"><Icon name={icon} size={17} /></span>
        <h2>{title}</h2>
      </header>
      {children}
    </section>
  )
}

/** Baris peringkat dengan bar proporsional. */
function RankRow({ rank, name, meta, value, max, unit }: {
  rank?: number; name: string; meta?: string; value: number; max: number; unit?: string
}) {
  const pct = value > 0 && max > 0 ? Math.max(4, Math.round((value / max) * 100)) : 0
  return (
    <li className="fd-rank">
      {rank ? <span className="fd-rank-no">{rank}</span> : null}
      <span className="fd-rank-main">
        <span className="fd-rank-name">{name}</span>
        {meta ? <span className="fd-rank-meta">{meta}</span> : null}
        <span className="fd-bar" aria-hidden="true"><span style={{ width: `${pct}%` }} /></span>
      </span>
      <strong className="fd-rank-val">{fmt(value)}{unit ? <small> {unit}</small> : null}</strong>
    </li>
  )
}

const SEG_COLORS = ['#16865e', '#172438', '#57b98a', '#c3cedb']

function DonutJenjang({ parts }: { parts: { label: string; value: number }[] }) {
  const total = parts.reduce((a, b) => a + b.value, 0)
  const R = 52
  const C = 2 * Math.PI * R
  let offset = 0
  return (
    <div className="fd-donut-wrap">
      <svg className="fd-donut" viewBox="0 0 140 140" role="img" aria-label={`Total ${fmt(total)} siswa`}>
        <circle cx="70" cy="70" r={R} fill="none" stroke="#e8edf3" strokeWidth="18" />
        {total > 0 && parts.map((p, i) => {
          const frac = p.value / total
          const dash = `${Math.max(0, frac * C - 2)} ${C}`
          const el = (
            <circle key={p.label} cx="70" cy="70" r={R} fill="none"
              stroke={SEG_COLORS[i % SEG_COLORS.length]} strokeWidth="18"
              strokeDasharray={dash} strokeDashoffset={-offset * C}
              transform="rotate(-90 70 70)" />
          )
          offset += frac
          return el
        })}
        <text x="70" y="68" textAnchor="middle" className="fd-donut-num">{fmt(total)}</text>
        <text x="70" y="88" textAnchor="middle" className="fd-donut-cap">siswa</text>
      </svg>
      <ul className="fd-legend">
        {parts.map((p, i) => (
          <li key={p.label}>
            <span className="fd-dot" style={{ background: SEG_COLORS[i % SEG_COLORS.length] }} />
            <span className="fd-legend-label">{p.label}</span>
            <strong>{fmt(p.value)}</strong>
            <span className="fd-legend-pct">{total > 0 ? `${Math.round((p.value / total) * 100)}%` : '0%'}</span>
          </li>
        ))}
      </ul>
    </div>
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
  if (!data) return <p className="muted">Memuat Dashboard Founder…</p>

  const p = data.pengguna
  const totalSiswa = (p.siswa_smp ?? 0) + (p.siswa_sma ?? 0) + (p.siswa_smk ?? 0) + (p.siswa_lain ?? 0)
  const keputusanTotal = Object.values(data.keputusan).reduce((a, b) => a + b, 0)
  const tanggal = new Date(data.generated_at).toLocaleDateString('id-ID', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  })

  const aktivitas = [
    { label: 'Pendaftaran kursus', value: data.belajar.pendaftaran_kursus ?? 0 },
    { label: 'Pertemuan selesai', value: data.belajar.pertemuan_selesai ?? 0 },
    { label: 'Tugas terkumpul', value: data.belajar.tugas_terkumpul ?? 0 },
    { label: 'Badge SMP diraih', value: data.belajar.badge_smp ?? 0 },
    { label: 'Sertifikat terbit', value: data.belajar.sertifikat ?? 0 },
  ]
  const maxAktivitas = Math.max(1, ...aktivitas.map((a) => a.value))
  const maxPeserta = Math.max(1, ...data.kursus_teraktif.map((c) => c.peserta))
  const maxSekolah = Math.max(1, ...data.sekolah_terbanyak.map((s) => s.siswa))
  const maxProv = Math.max(1, ...data.sebaran_provinsi.map((r) => r.siswa))
  const maxKab = Math.max(1, ...data.sebaran_kabupaten.map((r) => r.siswa))

  const keputusanRows: { label: string; value: number }[] = [
    { label: 'Lamaran mentor', value: data.keputusan.lamaran_mentor ?? 0 },
    { label: 'Klaim mengampu kursus', value: data.keputusan.klaim_kursus ?? 0 },
    { label: 'Karya menunggu tayang', value: data.keputusan.karya_menunggu ?? 0 },
    { label: 'Usulan komunitas', value: data.keputusan.usulan_komunitas ?? 0 },
    { label: 'Permintaan data orang tua', value: data.keputusan.permintaan_data_orang_tua ?? 0 },
    { label: 'Persetujuan orang tua', value: data.persetujuan_orang_tua.menunggu ?? 0 },
    { label: 'Postingan menunggu moderasi', value: data.karya.postingan_menunggu_moderasi ?? 0 },
  ]

  return (
    <div className="fd">
      <header className="fd-header">
        <div className="fd-header-text">
          <p className="fd-eyebrow">DASHBOARD FOUNDER</p>
          <h1>Halo, {firstName}</h1>
          <p className="fd-header-sub">{tanggal} · ringkasan platform SINEVERSE</p>
        </div>
        <div className={`fd-header-badge${keputusanTotal > 0 ? ' is-alert' : ''}`}>
          <strong>{fmt(keputusanTotal)}</strong>
          <span>keputusan menunggu</span>
        </div>
      </header>

      <div className="fd-kpis">
        <Kpi icon="crew" num={totalSiswa} label="Total Siswa" sub={`+${fmt(p.siswa_baru_7_hari)} dalam 7 hari`} />
        <Kpi icon="mentor" num={p.mentor} label="Mentor" sub={`${fmt(data.mentor.mengampu_kursus)} mengampu kursus`} />
        <Kpi icon="academy" num={data.belajar.kursus} label="Kursus" sub={`${fmt(data.belajar.kursus_smp)} jalur SMP`} />
        <Kpi icon="film" num={data.karya.film_tayang} label="Film Tayang" sub={`${fmt(data.karya.film_menunggu)} menunggu`} />
        <Kpi icon="growth" num={p.baru_30_hari} label="Pengguna Baru" sub="30 hari terakhir" />
        <Kpi icon="shield" num={data.persetujuan_orang_tua.menunggu} label="Persetujuan Orang Tua"
          sub={`${fmt(data.persetujuan_orang_tua.disetujui)} sudah disetujui`}
          tone={(data.persetujuan_orang_tua.menunggu ?? 0) > 0 ? 'alert' : 'ok'} />
        <Kpi icon="community" num={data.karya.komunitas} label="Komunitas" sub={`${fmt(data.karya.postingan_komunitas)} postingan`} />
        <Kpi icon="bell" num={data.keamanan.laporan_terbuka} label="Laporan Keamanan"
          sub={`${fmt(data.keamanan.laporan_selesai)} selesai`}
          tone={(data.keamanan.laporan_terbuka ?? 0) > 0 ? 'alert' : 'ok'} />
      </div>

      <div className="fd-grid">
        <Panel title="Siswa per Jenjang" icon="chart">
          <DonutJenjang parts={[
            { label: 'SMP', value: p.siswa_smp ?? 0 },
            { label: 'SMA', value: p.siswa_sma ?? 0 },
            { label: 'SMK', value: p.siswa_smk ?? 0 },
            ...((p.siswa_lain ?? 0) > 0 ? [{ label: 'Lainnya', value: p.siswa_lain ?? 0 }] : []),
          ]} />
        </Panel>

        <Panel title="Aktivitas Belajar" icon="growth">
          <ul className="fd-rank-list">
            {aktivitas.map((a) => (
              <RankRow key={a.label} name={a.label} value={a.value} max={maxAktivitas} />
            ))}
          </ul>
          <p className="fd-note">{fmt(data.belajar.tugas_menunggu_nilai)} tugas menunggu dinilai mentor.</p>
        </Panel>

        <Panel title="Keputusan Menunggu" icon="clipboard">
          <ul className="fd-decisions">
            {keputusanRows.map((r) => (
              <li key={r.label}>
                <span>{r.label}</span>
                <span className={`fd-status${r.value > 0 ? ' is-waiting' : ' is-clear'}`}>
                  {r.value > 0 ? `${fmt(r.value)} menunggu` : 'Beres'}
                </span>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title="Karya & Proyek" icon="showcase">
          <div className="fd-mini-grid">
            <div className="fd-mini"><strong>{fmt(data.karya.film)}</strong><span>Film masuk</span></div>
            <div className="fd-mini"><strong>{fmt(data.karya.film_tayang)}</strong><span>Tayang</span></div>
            <div className="fd-mini"><strong>{fmt(data.karya.proyek)}</strong><span>Proyek</span></div>
            <div className="fd-mini"><strong>{fmt(data.karya.postingan_komunitas)}</strong><span>Postingan</span></div>
          </div>
          <p className="fd-note">Ringkasan saja — isi chat anak dan data pribadi sensitif tidak ditampilkan di sini.</p>
        </Panel>

        <Panel title="Kursus Teraktif" icon="academy" wide>
          {data.kursus_teraktif.length === 0 ? <p className="empty">Belum ada kursus.</p> : (
            <div className="fd-table" role="table" aria-label="Kursus teraktif">
              <div className="fd-table-head" role="row">
                <span>Kursus</span><span>Peserta</span><span>Tugas</span>
              </div>
              {data.kursus_teraktif.map((c) => (
                <div className="fd-table-row" role="row" key={c.nama}>
                  <span className="fd-course">
                    <span className="fd-course-name">{c.nama}</span>
                    <span className={`fd-pill fd-pill-${(c.jenjang ?? '').toLowerCase()}`}>{jenjangLabel(c.jenjang)}</span>
                  </span>
                  <span className="fd-course-bar">
                    <span className="fd-bar" aria-hidden="true">
                      <span style={{ width: `${c.peserta > 0 ? Math.max(4, (c.peserta / maxPeserta) * 100) : 0}%` }} />
                    </span>
                    <strong>{fmt(c.peserta)}</strong>
                  </span>
                  <span className="fd-course-tugas">{fmt(c.tugas_terkumpul)}</span>
                </div>
              ))}
            </div>
          )}
        </Panel>

        <Panel title="Sekolah Terbanyak Siswanya" icon="school">
          {data.sekolah_terbanyak.length === 0 ? <p className="empty">Belum ada siswa dengan data sekolah.</p> : (
            <ul className="fd-rank-list">
              {data.sekolah_terbanyak.map((s, i) => (
                <RankRow key={`${s.nama}-${i}`} rank={i + 1} name={s.nama}
                  meta={`${jenjangLabel(s.jenjang)} · ${daerah(s)}`}
                  value={s.siswa} max={maxSekolah} unit="siswa" />
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Sebaran Siswa" icon="chart">
          <h3 className="fd-subhead">Provinsi</h3>
          <ul className="fd-rank-list">
            {data.sebaran_provinsi.map((r, i) => (
              <RankRow key={i} name={r.provinsi ?? 'Belum diisi'} value={r.siswa} max={maxProv} unit="siswa" />
            ))}
          </ul>
          <h3 className="fd-subhead">Kabupaten/Kota</h3>
          <ul className="fd-rank-list">
            {data.sebaran_kabupaten.map((r, i) => (
              <RankRow key={i} name={r.kabupaten ?? 'Belum diisi'}
                meta={r.provinsi} value={r.siswa} max={maxKab} unit="siswa" />
            ))}
          </ul>
        </Panel>

        <Panel title="Sekolah Baru Bergabung" icon="school" wide>
          {data.sekolah_baru.length === 0 ? <p className="empty">Belum ada sekolah baru dalam 30 hari terakhir.</p> : (
            <ul className="fd-new-schools">
              {data.sekolah_baru.map((s, i) => (
                <li key={`${s.nama}-${i}`}>
                  <span className="fd-new-icon"><Icon name="school" size={18} /></span>
                  <span className="fd-rank-main">
                    <span className="fd-rank-name">{s.nama}</span>
                    <span className="fd-rank-meta">{jenjangLabel(s.jenjang)} · {daerah(s)}</span>
                  </span>
                  <strong className="fd-rank-val">{fmt(s.siswa)}<small> siswa</small></strong>
                </li>
              ))}
            </ul>
          )}
          <p className="fd-note">30 hari terakhir, berdasarkan siswa pertama dari sekolah tersebut.</p>
        </Panel>
      </div>
    </div>
  )
}
