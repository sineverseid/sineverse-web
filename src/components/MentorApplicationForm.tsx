// SINEVERSE — Formulir lamaran mentor (dipakai bersama).
//
// Dipakai di satu tempat: jalur mentor di RegisterPage (saat mendaftar).
// Siswa tidak bisa melamar sebagai mentor dari akun siswa (24 Nov 2026).
// Enam info yang diminta master prompt "Pendaftaran Siswa dan
// Mentor" §2 — TIDAK ADA CV/KTP/sertifikat/surat/dokumen wajib; portofolio
// hanya berupa tautan opsional. Peran mentor baru aktif setelah admin
// menyetujui (trigger database 008). Migrasi 033 menambah info ke-7
// opsional (afiliasi sekolah/institusi, teks bebas) — bukan syarat.

import { useEffect, useRef, useState } from 'react'
import type { MentorApplicationInput } from '../lib/types'

/** 12 bidang keahlian (master prompt §2; multi-pilih, minimal 1). */
export const MENTOR_EXPERTISE_OPTIONS = [
  'Sinematografi',
  'Penulisan Skenario',
  'Pembuatan Storyboard',
  'Penyutradaraan',
  'Editing Film',
  'Tata Suara dan Musik Film',
  'Film Dokumenter',
  'Produksi dan Manajemen Film',
  'Akting untuk Kamera',
  'Lighting',
  'Art Department',
  'Visual Effects (VFX)',
] as const

/** Pilihan "Lainnya" di bidang keahlian — isian bebas (perintah Founder 22 Nov 18:23). */
export const OTHER_EXPERTISE_LABEL = 'Lainnya'

/** Pilihan pengalaman (master prompt §2). */
export const MENTOR_EXPERIENCE_OPTIONS = [
  'Pemula / masih belajar',
  '1–2 tahun',
  '3–5 tahun',
  'Lebih dari 5 tahun',
] as const

/** Pernyataan sukarela — teks persis dari master prompt §2. */
export const MENTOR_VOLUNTEER_STATEMENT =
  'Saya memahami bahwa keikutsertaan sebagai mentor SINEVERSE bersifat sukarela dan tidak mendapatkan gaji atau honorarium tetap. Saya bersedia berbagi pengetahuan serta membimbing pelajar sesuai kemampuan dan ketersediaan waktu saya. Saya bersedia mengikuti kode etik dan ketentuan perlindungan pengguna SINEVERSE.'

interface MentorApplicationFormProps {
  /** Nilai awal (untuk ajukan ulang setelah revisi). */
  initial?: Partial<MentorApplicationInput>
  /** Dipakai saat formulir berdiri sendiri (MentorPage). */
  onSubmit?: (values: MentorApplicationInput) => void | Promise<void>
  submitting?: boolean
  submitLabel?: string
  /**
   * Dipakai saat formulir tertanam di formulir lain (RegisterPage): tanpa
   * pembungkus <form> dan tanpa tombol kirim sendiri; nilai dilaporkan
   * lewat onValuesChange setiap kali berubah, dan validasi akhir jadi
   * tanggung jawab formulir induk.
   */
  embedded?: boolean
  onValuesChange?: (values: MentorApplicationInput, valid: boolean) => void
  /** Data akun dari formulir induk — otomatis mengisi lamaran, tidak ditanya dua kali. */
  account?: { nama?: string; email?: string; whatsapp?: string; tanggalLahir?: string; provinsi?: string; kota?: string }
}

export default function MentorApplicationForm({
  initial,
  onSubmit,
  submitting,
  submitLabel = 'Kirim Lamaran Mentor',
  embedded = false,
  onValuesChange,
  account,
}: MentorApplicationFormProps) {
  const [profession, setProfession] = useState(initial?.profession ?? '')
  // Bidang keahlian di luar 12 pilihan tetap (mis. dari lamaran lama)
  // masuk ke isian bebas "Lainnya", dipisah koma bila lebih dari satu.
  const initialKnown = (initial?.expertise ?? []).filter((x) =>
    (MENTOR_EXPERTISE_OPTIONS as readonly string[]).includes(x),
  )
  const initialOther = (initial?.expertise ?? []).filter(
    (x) => !(MENTOR_EXPERTISE_OPTIONS as readonly string[]).includes(x),
  )
  const [expertise, setExpertise] = useState<string[]>([
    ...initialKnown,
    ...(initialOther.length > 0 ? [OTHER_EXPERTISE_LABEL] : []),
  ])
  const [otherExpertise, setOtherExpertise] = useState(initialOther.join(', '))
  const [experience, setExperience] = useState(initial?.experience ?? '')
  const [portfolioLink] = useState(initial?.portfolio_link ?? '')
  // Migrasi 033: sekolah/institusi afiliasi — opsional, teks bebas
  // (institusi mentor sering bukan SMA/SMK referensi).
  const [affiliation, setAffiliation] = useState(initial?.affiliation ?? '')
  const [reason, setReason] = useState(initial?.reason ?? '')
  const [volunteerAgreed, setVolunteerAgreed] = useState(initial?.volunteer_agreed ?? false)
  const [detail, setDetail] = useState<Record<string, string>>(
    Object.fromEntries(Object.entries(initial?.detail ?? {}).map(([k,v])=>[k, Array.isArray(v)?v.join(', '):v])),
  )
  const [error, setError] = useState('')
  useEffect(() => {
    if (!account) return
    setDetail((prev) => ({ ...prev,
      nama_lengkap: account.nama ?? prev.nama_lengkap ?? '',
      email: account.email ?? prev.email ?? '',
      whatsapp: account.whatsapp ?? prev.whatsapp ?? '',
      tanggal_lahir: account.tanggalLahir ?? prev.tanggal_lahir ?? '',
      provinsi: account.provinsi ?? prev.provinsi ?? '',
      kota_kabupaten: account.kota ?? prev.kota_kabupaten ?? '',
    }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [account?.nama, account?.email, account?.whatsapp, account?.tanggalLahir, account?.provinsi, account?.kota])
  const d = (k:string)=>detail[k]??''
  const setD=(k:string,v:string)=>setDetail(prev=>({...prev,[k]:v}))

  // "Lainnya" yang dicentang diganti teks isiannya (boleh beberapa,
  // dipisah koma); kalau tidak dicentang, teks isian diabaikan.
  const otherChecked = expertise.includes(OTHER_EXPERTISE_LABEL)
  const otherSkills = otherChecked
    ? otherExpertise.split(',').map((s) => s.trim()).filter(Boolean)
    : []
  const resolvedExpertise = [
    ...expertise.filter((x) => x !== OTHER_EXPERTISE_LABEL),
    ...otherSkills,
  ]
  const values: MentorApplicationInput = {
    profession: profession.trim(),
    expertise: resolvedExpertise,
    experience,
    portfolio_link: portfolioLink.trim() || d('portofolio_1_tautan').trim() || null,
    affiliation: affiliation.trim() || null,
    reason: reason.trim(),
    volunteer_agreed: volunteerAgreed,
    detail: Object.fromEntries(Object.entries(detail).map(([k,v])=>[k,v.trim()])),
  }
  const valid =
    values.profession.length > 0 &&
    values.expertise.length > 0 &&
    (!otherChecked || otherExpertise.trim().length > 0) &&
    values.experience.length > 0 &&
    values.reason.length > 0 &&
    values.volunteer_agreed &&
    d('komitmen_3_bulan') === 'Ya' &&
    ['nama_lengkap','tanggal_lahir','whatsapp','email','provinsi','kota_kabupaten','zona_waktu','pengalaman_film','jenjang_diminati','portofolio_1_tautan','jadwal_tersedia','komitmen_3_bulan','referensi_1','referensi_2','kode_etik'].every(k=>d(k).trim().length>0)

  // Mode tertanam: laporkan nilai + keabsahan ke formulir induk.
  const onValuesChangeRef = useRef(onValuesChange)
  onValuesChangeRef.current = onValuesChange
  useEffect(() => {
    if (!embedded) return
    onValuesChangeRef.current?.(values, valid)
    // Sengaja: hanya nilai yang berubah yang memicu laporan.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [embedded, profession, expertise, otherExpertise, experience, affiliation, reason, volunteerAgreed, detail])

  function toggleExpertise(item: string) {
    if (item === OTHER_EXPERTISE_LABEL && expertise.includes(item)) {
      setOtherExpertise('')
    }
    setExpertise((prev) =>
      prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item],
    )
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (values.expertise.length === 0) {
      setError('Pilih minimal satu bidang keahlian.')
      return
    }
    if (otherChecked && otherExpertise.trim().length === 0) {
      setError('Tulis bidang keahlian lainnya.')
      return
    }
    if (!volunteerAgreed) {
      setError('Centang pernyataan kesediaan menjadi mentor sukarela.')
      return
    }
    setError('')
    await onSubmit?.(values)
  }

  const fields = (
    <>
      <div className="notice-box">
        <strong>Mentor Sukarelawan SINEVERSE</strong>
        <p style={{ margin: '0.35rem 0 0' }}>
          Peran ini <strong>sukarela: tanpa gaji dan tanpa honor</strong>, dan tidak ada janji
          honor, sertifikat, atau imbalan lain kecuali tertulis dari Founder. Komitmen dasar
          sekitar <strong>2 jam per minggu secara daring</strong>, minimal 3 bulan, membimbing
          pelajar dari rumah. Alurnya: isi lamaran ini → ditinjau admin → wawancara singkat →
          keputusan akhir Founder. Data akun di atas otomatis terpakai, tidak perlu diisi ulang.
        </p>
      </div>
      <label>
        Profesi *
        <input
          value={profession}
          onChange={(e) => setProfession(e.target.value)}
          required
          placeholder="Mis. Videografer, guru, mahasiswa film"
        />
      </label>
      <fieldset>
        <legend>Bidang keahlian (pilih minimal satu)</legend>
        <div className="checkbox-grid">
          {MENTOR_EXPERTISE_OPTIONS.map((item) => (
            <label key={item} className="checkbox-item">
              <input
                type="checkbox"
                checked={expertise.includes(item)}
                onChange={() => toggleExpertise(item)}
              />
              {item}
            </label>
          ))}
          <label className="checkbox-item">
            <input
              type="checkbox"
              checked={otherChecked}
              onChange={() => toggleExpertise(OTHER_EXPERTISE_LABEL)}
            />
            {OTHER_EXPERTISE_LABEL}
          </label>
        </div>
        {otherChecked && (
          <label>
            Tulis bidang keahlian lainnya
            <input
              value={otherExpertise}
              onChange={(e) => setOtherExpertise(e.target.value)}
              required
              placeholder="Mis. Color grading, sound design"
            />
          </label>
        )}
      </fieldset>
      <label>
        Pengalaman
        <select value={experience} onChange={(e) => setExperience(e.target.value)} required>
          <option value="" disabled>
            Pilih pengalaman
          </option>
          {MENTOR_EXPERIENCE_OPTIONS.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
      </label>
      <label>
        Sekolah/institusi afiliasi (opsional)
        <input
          value={affiliation}
          onChange={(e) => setAffiliation(e.target.value)}
          maxLength={120}
          placeholder="Contoh: SMAN 8 Jakarta / ISI Yogyakarta"
        />
        <span className="muted" style={{ fontWeight: 400 }}>
          Sekolah atau institusi tempat kamu mengajar atau menempuh pendidikan. Tampil di
          kartu mentormu agar siswa tahu latar belakangmu.
        </span>
      </label>
      <label>
        Mengapa ingin menjadi mentor sukarela di SINEVERSE? *
        <textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          rows={4}
          required
          placeholder="Ceritakan mengapa kamu ingin membimbing pelajar SINEVERSE…"
        />
      </label>

      <h3>A. Identitas dan Kontak</h3>
      {account ? <p className="muted">Nama, email, WhatsApp, dan tanggal lahir diambil dari data akun di atas.</p> : <label>Nama lengkap *<input value={d('nama_lengkap')} onChange={e=>setD('nama_lengkap',e.target.value)} required /></label>}
      <label>Nama panggilan untuk ditampilkan<input value={d('nama_panggilan')} onChange={e=>setD('nama_panggilan',e.target.value)} /></label>
      <label>Tanggal lahir *<input type="date" value={d('tanggal_lahir')} onChange={e=>setD('tanggal_lahir',e.target.value)} required /></label>
      <label>Nomor WhatsApp aktif *<input value={d('whatsapp')} onChange={e=>setD('whatsapp',e.target.value)} required placeholder="08…" /></label>
      <label>Alamat email aktif *<input type="email" value={d('email')} onChange={e=>setD('email',e.target.value)} required /></label>
      <label>Akun media sosial / portofolio daring<input value={d('media_sosial')} onChange={e=>setD('media_sosial',e.target.value)} /></label>
      <label>Kontak darurat (nama dan nomor)<input value={d('kontak_darurat')} onChange={e=>setD('kontak_darurat',e.target.value)} /></label>
      <h3>B. Domisili</h3>
      {account ? <p className="muted">Provinsi dan kota/kabupaten diambil dari data akun di atas.</p> : <><label>Provinsi *<input value={d('provinsi')} onChange={e=>setD('provinsi',e.target.value)} required /></label><label>Kota / Kabupaten *<input value={d('kota_kabupaten')} onChange={e=>setD('kota_kabupaten',e.target.value)} required /></label></>}
      <label>Kecamatan<input value={d('kecamatan')} onChange={e=>setD('kecamatan',e.target.value)} /></label>
      <label>Zona waktu *<select value={d('zona_waktu')} onChange={e=>setD('zona_waktu',e.target.value)} required><option value="" disabled>Pilih zona waktu</option><option>WIB</option><option>WITA</option><option>WIT</option></select></label>
      <h3>C. Latar Belakang dan Bidang Keahlian</h3>
      <label>Pendidikan terakhir dan jurusan<input value={d('pendidikan')} onChange={e=>setD('pendidikan',e.target.value)} /></label>
      <label>Pengalaman di dunia film / media (ringkas, sebutkan tahun) *<textarea value={d('pengalaman_film')} onChange={e=>setD('pengalaman_film',e.target.value)} rows={3} required /></label>
      <label>Jenjang yang diminati *<select value={d('jenjang_diminati')} onChange={e=>setD('jenjang_diminati',e.target.value)} required><option value="" disabled>Pilih jenjang</option><option>Sineas Cilik (SMP)</option><option>Sineas Muda (SMA/SMK)</option><option>Keduanya</option></select></label>
      <label>Materi yang paling dikuasai<input value={d('materi_dikuasai')} onChange={e=>setD('materi_dikuasai',e.target.value)} /></label>
      <h3>D. Pengalaman Mengajar dan Mendampingi Pelajar</h3>
      <label>Pengalaman mengajar / mentoring<textarea value={d('pengalaman_mengajar')} onChange={e=>setD('pengalaman_mengajar',e.target.value)} rows={3} placeholder="Di mana, untuk siapa, berapa lama. Tulis belum pernah bila belum ada." /></label>
      <label>Pengalaman mendampingi pelajar SMP/SMA/SMK<textarea value={d('pengalaman_mendampingi')} onChange={e=>setD('pengalaman_mendampingi',e.target.value)} rows={3} /></label>
      <label>Pengalaman lain (online, umpan balik karya, juri/kurator)<input value={d('pengalaman_lain')} onChange={e=>setD('pengalaman_lain',e.target.value)} placeholder="Mis. pernah mengajar online; bersedia belajar" /></label>
      <h3>E. Portofolio Karya</h3>
      {[1,2,3].map(n=>(
        <div key={n}>
          <label>Karya {n} — judul dan peran<input value={d(`portofolio_${n}_judul`)} onChange={e=>setD(`portofolio_${n}_judul`,e.target.value)} /></label>
          <label>Karya {n} — tautan{n===1?' *':''}<input type="url" value={d(`portofolio_${n}_tautan`)} onChange={e=>setD(`portofolio_${n}_tautan`,e.target.value)} required={n===1} placeholder="https://…" /></label>
          <label>Karya {n} — tahun<input value={d(`portofolio_${n}_tahun`)} onChange={e=>setD(`portofolio_${n}_tahun`,e.target.value)} /></label>
        </div>
      ))}
      <h3>F. Ketersediaan Jadwal</h3>
      <p className="muted">Komitmen dasar sekitar 2 jam per minggu secara daring.</p>
      <label>Hari dan jam tersedia *<textarea value={d('jadwal_tersedia')} onChange={e=>setD('jadwal_tersedia',e.target.value)} rows={3} required placeholder="Mis. Sabtu 19.00–21.00 WIB" /></label>
      <label>Mulai bisa aktif (bulan dan tahun)<input value={d('mulai_aktif')} onChange={e=>setD('mulai_aktif',e.target.value)} /></label>
      <label>Bersedia berkomitmen minimal 3 bulan? *<select value={d('komitmen_3_bulan')} onChange={e=>setD('komitmen_3_bulan',e.target.value)} required><option value="" disabled>Pilih</option><option>Ya</option><option>Tidak</option></select></label>
      <label>Hari/tanggal yang pasti tidak bisa<input value={d('tidak_bisa')} onChange={e=>setD('tidak_bisa',e.target.value)} /></label>
      <h3>G. Perangkat dan Koneksi</h3>
      <label>Perangkat dan koneksi yang dimiliki<input value={d('perangkat')} onChange={e=>setD('perangkat',e.target.value)} placeholder="Laptop/ponsel kamera, internet stabil, headset/mikrofon" /></label>
      <label>Kendala teknis (bila ada)<input value={d('kendala_teknis')} onChange={e=>setD('kendala_teknis',e.target.value)} /></label>
      <h3>H. Referensi</h3>
      <p className="muted">Dua orang yang mengenal pengalamanmu. Hanya dihubungi seizinmu.</p>
      <label>Referensi 1 — nama, hubungan, lembaga, kontak *<textarea value={d('referensi_1')} onChange={e=>setD('referensi_1',e.target.value)} rows={2} required /></label>
      <label>Referensi 2 — nama, hubungan, lembaga, kontak *<textarea value={d('referensi_2')} onChange={e=>setD('referensi_2',e.target.value)} rows={2} required /></label>
      <h3>I. Motivasi</h3>
      <label>Apa yang ingin dicapai bersama pelajar?<textarea value={d('target_bersama_pelajar')} onChange={e=>setD('target_bersama_pelajar',e.target.value)} rows={3} /></label>
      <h3>J. Persetujuan Kode Etik dan Pernyataan Sukarela</h3>
      <p className="muted">Mentor sukarela tanpa honor dan tanpa janji honor/sertifikat/imbalan lain kecuali tertulis dari Founder. Jaga perlindungan anak dan data siswa: jangan meminta atau menyimpan kontak pribadi siswa, berkomunikasi hanya melalui platform/kanal resmi, jangan bertemu luring tanpa izin tertulis Founder dan pendampingan orang tua/guru, beri umpan balik sopan dan membangun, jaga kerahasiaan data, dan segera lapor dugaan pelanggaran perlindungan anak kepada Founder.</p>
      <label className="checkbox-item"><input type="checkbox" checked={d('kode_etik')==='setuju'} onChange={e=>setD('kode_etik',e.target.checked?'setuju':'')} required />Saya menyetujui kode etik dan perlindungan anak di atas, dan data yang saya isi benar. *</label>
      <label className="checkbox-item">
        <input
          type="checkbox"
          checked={volunteerAgreed}
          onChange={(e) => setVolunteerAgreed(e.target.checked)}
          required
        />
        {MENTOR_VOLUNTEER_STATEMENT}
      </label>
      <p className="muted">
        Keputusan akhir penerimaan mentor berada pada Founder SINEVERSE, Arif Hidayat. Lamaranmu ditinjau admin. Bila disetujui, peran mentor aktif di akun yang sama dan
        Mentor Dashboard terbuka. Tidak ada dokumen yang perlu diunggah.
      </p>
    </>
  )

  if (embedded) {
    return <>{fields}</>
  }

  return (
    <form className="form" onSubmit={handleSubmit}>
      {fields}
      {error && <p className="error-box">{error}</p>}
      <button type="submit" className="btn btn-primary" disabled={submitting}>
        {submitting ? 'Mengirim…' : submitLabel}
      </button>
    </form>
  )
}
