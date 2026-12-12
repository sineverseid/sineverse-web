// SINEVERSE — halaman publik jalur SMP (Fase 6, migrasi 094).
//
// Untuk sekolah dan orang tua/wali: penjelasan program "Membuat Film
// Pertamaku" (12 pertemuan, 5 modul) dan formulir minat SEKOLAH mitra.
// Bingkai jujur: jalur SMP dibuka bertahap lewat sekolah mitra, bukan
// pendaftaran siswa langsung dan belum dibuka umum. Tanpa nama mentor,
// tanpa persentase penilaian, tanpa maskot, tanpa statistik/testimoni/
// karya karangan, tanpa klaim gratis, tanpa janji lomba tertentu.
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { submitSchoolInterest } from '../lib/schoolInterest'
import type { SchoolInterestInput } from '../lib/schoolInterest'
import { fetchProvinces, fetchRegencies, searchSchools } from '../lib/supabase'
import type { RefProvince, RefRegency, School } from '../lib/types'

const MODULES: { title: string; weeks: string; desc: string }[] = [
  {
    title: 'Modul 1 — Mengenal Film',
    weeks: 'Minggu 1–2',
    desc: 'Film bercerita lewat gambar, sekaligus aman dan sopan saat berkarya: keselamatan digital, etika, hak cipta dasar, izin memfilmkan orang, dan memakai AI secara jujur.',
  },
  {
    title: 'Modul 2 — Menulis Cerita',
    weeks: 'Minggu 3–4',
    desc: 'Menemukan ide cerita dari sekitar sekolah dan rumah, lalu menyusun tokoh, masalah, dan akhir cerita yang sederhana.',
  },
  {
    title: 'Modul 3 — Kamera HP',
    weeks: 'Minggu 5–7',
    desc: 'Memegang HP dengan stabil, mengatur ukuran gambar, merekam suara yang jelas, dan gerakan kamera sederhana.',
  },
  {
    title: 'Modul 4 — Editing Dasar',
    weeks: 'Minggu 8–9',
    desc: 'Memotong dan menyusun video di HP, serta memakai musik, teks, dan judul dengan cara yang aman dan berizin.',
  },
  {
    title: 'Modul 5 — Produksi Film Pendek',
    weeks: 'Minggu 10–12',
    desc: 'Merencanakan, menyuting, dan menayangkan film kelompok di kelas, lengkap dengan jurnal proses dan refleksi.',
  },
]

const SAFETY_POINTS: { title: string; desc: string }[] = [
  {
    title: 'Persetujuan orang tua/wali',
    desc: 'Akun siswa SMP hanya aktif setelah orang tua/wali menyetujui melalui tautan unik ke email mereka. Persetujuan dapat ditarik kapan saja.',
  },
  {
    title: 'Komunitas tertutup satu sekolah',
    desc: 'Siswa SMP berinteraksi hanya dengan teman satu sekolah dan guru pendampingnya, terpisah dari jalur SMA/SMK.',
  },
  {
    title: 'Pra-moderasi',
    desc: 'Postingan, balasan, dan diskusi siswa SMP ditinjau guru pendamping atau admin sebelum tampil.',
  },
  {
    title: 'Tanpa pesan pribadi',
    desc: 'Tidak ada DM, chat proyek, atau kontak bebas antar-sekolah untuk siswa SMP.',
  },
  {
    title: 'Izin tampil karya berlapis',
    desc: 'Karya siswa SMP bersifat privat secara bawaan. Tampil publik memerlukan izin siswa, izin orang tua per karya, pernyataan semua anak yang muncul sudah berizin, dan kurasi admin.',
  },
  {
    title: 'Guru pendamping terverifikasi',
    desc: 'Setiap sekolah mitra didampingi guru yang diverifikasi admin untuk memoderasi dan mendampingi siswa sekolahnya.',
  },
]

const EMPTY_FORM: SchoolInterestInput = {
  schoolName: '',
  city: '',
  contactName: '',
  contactRole: '',
  email: '',
  phone: '',
  estimatedStudents: '',
  message: '',
}

export default function SmpPublicPage() {
  const [form, setForm] = useState<SchoolInterestInput>(EMPTY_FORM)
  const [honeypot, setHoneypot] = useState('')
  const [sending, setSending] = useState(false)
  const [result, setResult] = useState<'terkirim' | 'belum_aktif' | null>(null)
  const [error, setError] = useState<string | null>(null)

  // Pilihan wilayah + sekolah SMP, sama seperti pendaftaran siswa
  // (perintah Founder 12 Des 2026): provinsi -> kabupaten/kota ->
  // daftar sekolah SMP di daerah itu dari direktori schools.
  const [provinces, setProvinces] = useState<RefProvince[]>([])
  const [regencies, setRegencies] = useState<RefRegency[]>([])
  const [province, setProvince] = useState('')
  const [regency, setRegency] = useState('')
  const [schoolQuery, setSchoolQuery] = useState('')
  const [schoolResults, setSchoolResults] = useState<School[]>([])
  const [schoolSearching, setSchoolSearching] = useState(false)
  const [selectedSchool, setSelectedSchool] = useState<School | null>(null)
  const [manualSchool, setManualSchool] = useState(false)

  const regencyName = regencies.find((r) => r.code === regency)?.name ?? ''

  useEffect(() => {
    let cancelled = false
    fetchProvinces()
      .then((rows) => {
        if (!cancelled) setProvinces(rows)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!province) {
      setRegencies([])
      return
    }
    let cancelled = false
    fetchRegencies(province)
      .then((rows) => {
        if (!cancelled) setRegencies(rows)
      })
      .catch(() => {
        if (!cancelled) setRegencies([])
      })
    return () => {
      cancelled = true
    }
  }, [province])

  useEffect(() => {
    if (manualSchool || selectedSchool || !regencyName) {
      setSchoolResults([])
      return
    }
    const q = schoolQuery.trim()
    if (q.length < 2) {
      let cancelled = false
      setSchoolSearching(true)
      searchSchools('', regencyName, 'smp')
        .then((rows) => {
          if (!cancelled) setSchoolResults(rows)
        })
        .catch(() => {
          if (!cancelled) setSchoolResults([])
        })
        .finally(() => {
          if (!cancelled) setSchoolSearching(false)
        })
      return () => {
        cancelled = true
      }
    }
    setSchoolSearching(true)
    const t = window.setTimeout(async () => {
      try {
        setSchoolResults(await searchSchools(q, regencyName, 'smp'))
      } catch {
        setSchoolResults([])
      }
      setSchoolSearching(false)
    }, 400)
    return () => window.clearTimeout(t)
  }, [schoolQuery, manualSchool, selectedSchool, regencyName])

  function set<K extends keyof SchoolInterestInput>(key: K, value: string) {
    setForm((f) => ({ ...f, [key]: value }))
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (sending) return
    setError(null)
    // Jebakan spam sederhana: manusia tidak melihat kolom ini.
    if (honeypot.trim()) {
      setResult('terkirim')
      return
    }
    if (!manualSchool && !selectedSchool) {
      setError('Pilih sekolah SMP dari daftar, atau ketuk "Sekolah saya belum terdaftar" untuk menulis nama sekolah.')
      return
    }
    setSending(true)
    try {
      setResult(
        await submitSchoolInterest({
          ...form,
          schoolName: selectedSchool ? selectedSchool.name : form.schoolName,
          city: regencyName || form.city,
        }),
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Minat sekolah belum berhasil terkirim. Coba lagi.')
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="page">
      <p className="muted">SINEVERSE — Jalur SMP</p>
      <h1>Membuat Film Pertamaku</h1>
      <p className="smp-public-lead">
        Program belajar membuat film untuk siswa SMP: 12 pertemuan dalam 12 minggu, dari
        mengenal cerita sampai menayangkan film pendek kelompok berdurasi 1–3 menit di kelas.
        Siswa berkarya dengan HP, didampingi guru sekolahnya, di ruang belajar yang terpisah
        dari jalur SMA/SMK.
      </p>
      <div className="notice-box">
        <p>
          Jalur SMP dibuka <strong>bertahap lewat sekolah mitra</strong>, bukan pendaftaran
          siswa langsung, dan <strong>gratis untuk sekolah mitra</strong>. Sekolah yang berminat
          menjadi mitra dapat menyatakan minat melalui formulir di halaman ini; pengelola akan
          menghubungi sekolah untuk membicarakan tahapan pilotnya.
        </p>
      </div>

      <section className="section" aria-label="Tujuan program">
        <h2>Untuk Apa Program Ini?</h2>
        <p>
          Siswa belajar menyampaikan cerita lewat gambar dan suara, bekerja sama dalam
          kelompok kecil, dan memahami etika berkarya di ruang digital: meminta izin sebelum
          memfilmkan orang, menghargai karya orang lain, menjaga data pribadi, dan jujur
          tentang bantuan teknologi yang dipakai. Hasil akhirnya bukan sekadar film, tetapi
          juga jurnal proses yang menunjukkan bagaimana film itu dibuat.
        </p>
        <p>
          Program ini selaras dengan pembelajaran Informatika (literasi digital dan produksi
          konten), Projek Penguatan Profil Pelajar Pancasila (P5), dan kegiatan
          ekstrakurikuler multimedia atau jurnalistik sekolah.
        </p>
      </section>

      <section className="section" aria-label="Alur modul">
        <h2>Alur 12 Pertemuan</h2>
        <div className="smp-module-grid">
          {MODULES.map((m) => (
            <article key={m.title} className="smp-module-card">
              <p className="smp-module-weeks">{m.weeks}</p>
              <h3>{m.title}</h3>
              <p>{m.desc}</p>
            </article>
          ))}
        </div>
        <p className="muted">
          Setiap pertemuan berisi tujuan belajar, materi berbahasa sederhana, aktivitas
          praktik dengan HP, dan satu tugas yang dikumpulkan. Pertemuan berikutnya terbuka
          setelah tugas sebelumnya dikumpulkan, sehingga siswa berjalan berurutan tanpa
          tertinggal.
        </p>
      </section>

      <section className="section" aria-label="Penilaian dan penghargaan">
        <h2>Dinilai dari Proses dan Karya</h2>
        <p>
          Tidak ada nilai persentase dan tidak ada peringkat antar-siswa. Guru pendamping
          menilai dengan rubrik kualitatif berbahasa anak — cerita, gambar, suara, kerja
          sama, serta proses dan jurnal — dari tingkat “Perlu Latihan Lagi” sampai “Luar
          Biasa”. Siswa mengumpulkan lencana (badge) setiap menyelesaikan modul, dan menerima
          sertifikat penyelesaian setelah seluruh tugas dan film kelompoknya selesai.
        </p>
      </section>

      <section className="section" aria-label="Keamanan anak">
        <h2>Keamanan Anak Jadi Syarat, Bukan Tambahan</h2>
        <div className="smp-safety-grid">
          {SAFETY_POINTS.map((s) => (
            <article key={s.title} className="smp-safety-card">
              <h3>{s.title}</h3>
              <p>{s.desc}</p>
            </article>
          ))}
        </div>
        <p>
          Baca selengkapnya:{' '}
          <Link to="/kebijakan-perlindungan-anak">Kebijakan Perlindungan Anak</Link>,{' '}
          <Link to="/panduan-orang-tua">Panduan Orang Tua/Wali</Link>,{' '}
          <Link to="/panduan-guru-pendamping">Panduan Guru Pendamping</Link>, dan{' '}
          <Link to="/aturan-komunitas-smp">Aturan Komunitas SMP</Link>.
        </p>
      </section>

      <section className="section" aria-label="Formulir minat sekolah mitra">
        <h2>Sekolah Berminat Menjadi Mitra?</h2>
        <p>
          Isi formulir berikut. Ini pernyataan minat sekolah, bukan pendaftaran siswa dan
          bukan janji penerimaan: pengelola akan menghubungi kontak sekolah untuk
          membicarakan kesiapan, jumlah siswa, guru pendamping, dan tahapan pilot satu kelas
          terlebih dahulu.
        </p>
        {result === 'terkirim' ? (
          <p className="notice-box">
            Terima kasih, minat sekolah Anda sudah kami terima. Pengelola SINEVERSE akan
            menghubungi email atau nomor yang Anda cantumkan untuk membicarakan langkah
            berikutnya.
          </p>
        ) : result === 'belum_aktif' ? (
          <p className="notice-box notice-box--locked">
            Formulir minat sekolah belum aktif di server. Untuk sementara, sampaikan minat
            sekolah Anda melalui email pengelola{' '}
            <a href="mailto:sineverse.id@gmail.com">sineverse.id@gmail.com</a> dengan menyebut
            nama sekolah, kota, dan kontak guru yang dapat dihubungi.
          </p>
        ) : (
          <form className="form" onSubmit={handleSubmit}>
            {error && <p className="error-box">{error}</p>}
            <div className="form-grid">
              <label>
                Provinsi
                <select
                  value={province}
                  onChange={(e) => {
                    setProvince(e.target.value)
                    setRegency('')
                    setSelectedSchool(null)
                    setSchoolQuery('')
                    setSchoolResults([])
                  }}
                  required
                >
                  <option value="" disabled>
                    Pilih provinsi
                  </option>
                  {provinces.map((p) => (
                    <option key={p.code} value={p.code}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Kabupaten/Kota
                <select
                  value={regency}
                  onChange={(e) => {
                    setRegency(e.target.value)
                    setSelectedSchool(null)
                    setSchoolQuery('')
                    setSchoolResults([])
                  }}
                  required
                  disabled={!province}
                >
                  <option value="" disabled>
                    {province ? 'Pilih kabupaten/kota' : 'Pilih provinsi dulu'}
                  </option>
                  {regencies.map((r) => (
                    <option key={r.code} value={r.code}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {manualSchool ? (
              <>
                <label>
                  Nama sekolah
                  <input
                    value={form.schoolName}
                    onChange={(e) => set('schoolName', e.target.value)}
                    required
                    minLength={2}
                    maxLength={160}
                    placeholder="Mis. SMP Negeri 1 Contoh"
                    autoComplete="organization"
                  />
                </label>
                <button
                  type="button"
                  className="btn btn-ghost btn-small"
                  onClick={() => setManualSchool(false)}
                >
                  Pilih dari daftar sekolah
                </button>
              </>
            ) : (
              <>
                <label>
                  Sekolah SMP
                  <input
                    type="text"
                    value={schoolQuery}
                    onChange={(e) => {
                      setSchoolQuery(e.target.value)
                      setSelectedSchool(null)
                    }}
                    maxLength={120}
                    placeholder={
                      regencyName
                        ? 'Ketik nama sekolah atau NPSN…'
                        : 'Pilih provinsi dan kabupaten/kota dulu'
                    }
                    autoComplete="off"
                    disabled={!regencyName}
                  />
                  <span className="muted" style={{ fontWeight: 400 }}>
                    {schoolSearching
                      ? 'Mencari…'
                      : selectedSchool
                        ? `Terpilih: ${selectedSchool.name}`
                        : regencyName
                          ? `Sekolah SMP di ${regencyName} — ketik untuk mencari.`
                          : 'Pilih provinsi dan kabupaten/kota dulu — sekolah SMP di daerah Anda akan muncul di sini.'}
                  </span>
                </label>
                {schoolResults.length > 0 && (
                  <ul className="school-results">
                    {schoolResults.map((s) => (
                      <li key={s.id}>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedSchool(s)
                            setSchoolQuery(s.name)
                            setSchoolResults([])
                          }}
                        >
                          {s.name}
                          {s.npsn ? ` — NPSN ${s.npsn}` : ''}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                {!selectedSchool &&
                  regencyName &&
                  !schoolSearching &&
                  schoolQuery.trim().length >= 2 &&
                  schoolResults.length === 0 && (
                    <p className="muted">Tidak ditemukan di {regencyName}.</p>
                  )}
                <button
                  type="button"
                  className="btn btn-ghost btn-small"
                  onClick={() => {
                    setManualSchool(true)
                    setSelectedSchool(null)
                    setSchoolResults([])
                  }}
                >
                  Sekolah saya belum terdaftar
                </button>
              </>
            )}
            <div className="form-grid">
              <label>
                Nama kontak
                <input
                  value={form.contactName}
                  onChange={(e) => set('contactName', e.target.value)}
                  required
                  minLength={2}
                  maxLength={120}
                  placeholder="Nama guru/kepala sekolah"
                  autoComplete="name"
                />
              </label>
              <label>
                Peran kontak di sekolah
                <select
                  value={form.contactRole}
                  onChange={(e) => set('contactRole', e.target.value)}
                >
                  <option value="">Pilih peran (opsional)</option>
                  <option value="Kepala Sekolah">Kepala Sekolah</option>
                  <option value="Guru Informatika">Guru Informatika</option>
                  <option value="Guru Mata Pelajaran">Guru Mata Pelajaran</option>
                  <option value="Pembina Ekskul">Pembina Ekskul</option>
                  <option value="Lainnya">Lainnya</option>
                </select>
              </label>
            </div>
            <div className="form-grid">
              <label>
                Email kontak
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => set('email', e.target.value)}
                  required
                  maxLength={160}
                  placeholder="nama@sekolah.sch.id"
                  autoComplete="email"
                />
              </label>
              <label>
                Nomor HP/WhatsApp kontak (opsional)
                <input
                  type="tel"
                  value={form.phone}
                  onChange={(e) => set('phone', e.target.value)}
                  maxLength={32}
                  placeholder="08…"
                  autoComplete="tel"
                />
              </label>
            </div>
            <label>
              Perkiraan jumlah siswa yang akan ikut (opsional)
              <input
                type="number"
                min={1}
                max={10000}
                value={form.estimatedStudents}
                onChange={(e) => set('estimatedStudents', e.target.value)}
                placeholder="Mis. 32 (satu kelas)"
              />
            </label>
            <label>
              Pesan untuk pengelola (opsional)
              <textarea
                value={form.message}
                onChange={(e) => set('message', e.target.value)}
                rows={4}
                maxLength={2000}
                placeholder="Mis. sekolah kami punya ekskul multimedia dan ingin pilot satu kelas semester ini."
              />
            </label>
            <label className="smp-honeypot" aria-hidden="true">
              Jangan isi kolom ini
              <input
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
                tabIndex={-1}
                autoComplete="off"
              />
            </label>
            <p className="muted">
              Data kontak hanya dipakai pengelola untuk menindaklanjuti minat sekolah ini dan
              tidak ditampilkan ke publik.
            </p>
            <button type="submit" className="btn btn-primary" disabled={sending}>
              {sending ? 'Mengirim…' : 'Kirim Minat Sekolah'}
            </button>
          </form>
        )}
      </section>
    </div>
  )
}
