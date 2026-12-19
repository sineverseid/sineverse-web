// SINEVERSE, Edit profil: nama, sekolah, kelas, minat, tanggal lahir,
// jenis kelamin, telepon, kota, bio.
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import ProfilePhotoUpload from '../components/ProfilePhotoUpload'
import { fetchProvinces, fetchRegencies, searchSchools, supabase, updateProfile } from '../lib/supabase'
import { JENJANG_OPTIONS } from '../lib/jenjang'
import type { Jenjang, RefProvince, RefRegency, School } from '../lib/types'
import { friendlyError } from '../lib/friendlyError'

export default function EditProfilePage() {
  const { user, profile, refreshProfile } = useAuth()
  const navigate = useNavigate()

  const [name, setName] = useState('')
  // K10: sekolah memakai picker per-kabupaten yang SAMA seperti pendaftaran
  // (provinsi → kabupaten/kota → daftar sekolah terverifikasi), bukan teks
  // bebas — supaya school_id dan school tertulis bersamaan dan halaman
  // Sekolah tidak lagi mengabaikan sekolah yang diketik di sini.
  const [provinces, setProvinces] = useState<RefProvince[]>([])
  const [regencies, setRegencies] = useState<RefRegency[]>([])
  const [province, setProvince] = useState('')
  const [regency, setRegency] = useState('')
  const [schoolQuery, setSchoolQuery] = useState('')
  const [schoolResults, setSchoolResults] = useState<School[]>([])
  const [schoolSearching, setSchoolSearching] = useState(false)
  const [selectedSchool, setSelectedSchool] = useState<School | null>(null)
  const [manualSchool, setManualSchool] = useState(false)
  const [manualSchoolName, setManualSchoolName] = useState('')
  // K10: apakah bagian sekolah disentuh pengguna di sesi edit ini — bila
  // tidak disentuh sama sekali, simpan mempertahankan school + school_id
  // lama (jangan menghapus sekolah hanya karena pengguna mengedit nama).
  const [schoolTouched, setSchoolTouched] = useState(false)
  const [kelas, setKelas] = useState('')
  // Fase 1 jenjang (migrasi 090): jenjang siswa / jenjang yang diampu
  // mentor. Hanya dikirim saat menyimpan bila berubah dari profil,
  // supaya simpan profil tetap jalan sebelum migrasi 090 diterapkan.
  const [jenjang, setJenjang] = useState<Jenjang | ''>('')
  const [jenjangDiampu, setJenjangDiampu] = useState<Jenjang[]>([])
  const [interestsText, setInterestsText] = useState('')
  // Migrasi 150: fokus kamera/editing/naskah setelah lulus Dasar.
  const [focusArea, setFocusArea] = useState('')
  const [focusEligible, setFocusEligible] = useState<boolean | null>(null)
  const [birthDate, setBirthDate] = useState('')
  const [gender, setGender] = useState('')
  const [phone, setPhone] = useState('')
  const [city, setCity] = useState('')
  const [bio, setBio] = useState('')
  const [ready, setReady] = useState(false)
  const [loadFailed, setLoadFailed] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (profile) {
      setName(profile.name ?? '')
      // Sekolah lama: bila school_id ada, sekolah itu terpilih dari daftar;
      // bila hanya ada teks bebas (tanpa school_id), picker TETAP tampilan
      // utama (K10) — nama lama disimpan sebagai fallback manual dan
      // ditampilkan sebagai "Sekolah saat ini" supaya tidak hilang.
      if (profile.school_id && profile.school) {
        setSelectedSchool({ id: profile.school_id, name: profile.school } as School)
        setSchoolQuery(profile.school)
        setManualSchool(false)
        setManualSchoolName('')
      } else if (profile.school) {
        setSelectedSchool(null)
        setSchoolQuery('')
        setManualSchool(false)
        setManualSchoolName(profile.school)
      } else {
        setSelectedSchool(null)
        setSchoolQuery('')
        setManualSchool(false)
        setManualSchoolName('')
      }
      setSchoolTouched(false)
      setProvince(profile.province ?? '')
      setRegency(profile.regency ?? '')
      setKelas(profile.kelas ?? '')
      setJenjang(profile.jenjang ?? '')
      setJenjangDiampu(profile.jenjang_diampu ?? [])
      setInterestsText((profile.interests ?? []).join(', '))
      setFocusArea(profile.focus_area ?? '')
      setBirthDate(profile.birth_date ? profile.birth_date.slice(0, 10) : '')
      setGender(profile.gender ?? '')
      setPhone(profile.phone ?? '')
      setCity(profile.city ?? '')
      setBio(profile.bio ?? '')
      setReady(true)
    }
  }, [profile])

  // Jangan menunggu profil selamanya: bila setelah ~5 detik profil belum
  // berhasil dimuat, tampilkan pesan error, bukan "Memuat profil…" terus.
  useEffect(() => {
    if (ready) return
    const t = window.setTimeout(() => setLoadFailed(true), 5000)
    return () => window.clearTimeout(t)
  }, [ready])

  // Daftar provinsi (sekali) — pola yang sama dengan RegisterPage.
  useEffect(() => {
    let cancelled = false
    fetchProvinces()
      .then((rows) => {
        if (!cancelled) setProvinces(rows)
      })
      .catch(() => {
        // Gagal memuat: pilihan tetap kosong, sekolah bisa diisi manual.
      })
    return () => {
      cancelled = true
    }
  }, [])

  // Cek kelulusan Dasar Sinematografi untuk membuka pilihan fokus.
  useEffect(() => {
    if (!user || profile?.role !== 'siswa' || profile?.jenjang === 'smp') return
    let cancelled = false
    supabase
      .rpc('has_passed_dasar', { p_user: user.id })
      .then(({ data, error }) => {
        if (!cancelled) setFocusEligible(error ? false : data === true)
      })
    return () => {
      cancelled = true
    }
  }, [user, profile?.role, profile?.jenjang])

  // Kabupaten/kota mengikuti provinsi yang dipilih.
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

  // Nama kabupaten/kota yang dipilih (schools.regency menyimpan nama
  // referensi, bukan kode) — untuk membatasi daftar sekolah ke daerah itu.
  const regencyName = regencies.find((r) => r.code === regency)?.name ?? ''

  // Cari sekolah terverifikasi di kabupaten/kota yang dipilih (debounce;
  // nama atau NPSN). Begitu kabupaten/kota dipilih, daftar sekolah di
  // daerah itu langsung dimuat tanpa perlu mengetik.
  useEffect(() => {
    if (manualSchool || selectedSchool) {
      setSchoolResults([])
      return
    }
    if (!regencyName) {
      setSchoolResults([])
      return
    }
    const q = schoolQuery.trim()
    if (q.length < 2) {
      let cancelled = false
      setSchoolSearching(true)
      searchSchools('', regencyName, profile?.role === 'siswa' ? jenjang || null : null)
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
        setSchoolResults(
          await searchSchools(q, regencyName, profile?.role === 'siswa' ? jenjang || null : null),
        )
      } catch {
        setSchoolResults([])
      }
      setSchoolSearching(false)
    }, 400)
    return () => window.clearTimeout(t)
  }, [schoolQuery, manualSchool, selectedSchool, regencyName, jenjang, profile?.role])

  function handleSchoolQueryChange(value: string) {
    setSchoolQuery(value)
    setSchoolTouched(true)
    if (selectedSchool) setSelectedSchool(null)
  }

  function selectSchool(school: School) {
    setSelectedSchool(school)
    setSchoolQuery(school.name)
    setSchoolResults([])
    setSchoolTouched(true)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!user) return
    setError(null)
    if (!name.trim()) {
      setError('Nama tidak boleh kosong.')
      return
    }
    setBusy(true)
    try {
      const interests = interestsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
      // K10: bila bagian sekolah tidak disentuh sama sekali, pertahankan
      // school + school_id lama. Bila disentuh: dari daftar → keduanya
      // terisi; manual → school_id null + teks bebas; dikosongkan →
      // keduanya null (sekolah lama tidak lagi nyangkut).
      const schoolName = !schoolTouched
        ? (profile?.school ?? null)
        : manualSchool
          ? manualSchoolName.trim()
          : (selectedSchool?.name ?? '')
      const schoolId = !schoolTouched
        ? (profile?.school_id ?? null)
        : manualSchool
          ? null
          : (selectedSchool?.id ?? null)
      await updateProfile(user.id, {
        name: name.trim(),
        school: schoolName || null,
        school_id: schoolId,
        province: province || null,
        regency: regency || null,
        kelas: kelas.trim() || null,
        // Jenjang hanya dikirim bila berubah (lihat catatan state di
        // atas) — simpan profil lain tidak ikut gagal sebelum 090.
        ...(profile?.role === 'siswa' && (jenjang || null) !== (profile.jenjang ?? null)
          ? { jenjang: jenjang || null }
          : {}),
        interests,
        birth_date: birthDate || null,
        // Minimisasi SMP (migrasi 104): field ini tidak disimpan untuk anak.
        gender: profile?.role === 'siswa' && profile?.jenjang === 'smp' ? null : gender || null,
        phone: profile?.role === 'siswa' && profile?.jenjang === 'smp' ? null : phone.trim() || null,
        city: profile?.role === 'siswa' && profile?.jenjang === 'smp' ? null : city.trim() || null,
        bio: bio.trim() || null,
      })
      if (focusArea && focusArea !== (profile?.focus_area ?? '')) {
        const { error: focusErr } = await supabase.rpc('choose_focus_area', { p_focus: focusArea })
        if (focusErr) throw focusErr
      }
      await refreshProfile()
      navigate('/profil')
    } catch (err) {
      setError(friendlyError(err, 'Gagal menyimpan profil. Coba lagi.'))
    } finally {
      setBusy(false)
    }
  }

  if (!ready && loadFailed) {
    return (
      <div className="page page-narrow">
        <h1>Edit Profil</h1>
        <p className="error-box">Gagal memuat profil. Coba muat ulang halaman.</p>
        <p>
          <Link to="/profil" className="btn btn-secondary">
            Kembali
          </Link>
        </p>
      </div>
    )
  }

  if (!ready) {
    return (
      <div className="page page-narrow">
        <p className="muted">Memuat profil…</p>
      </div>
    )
  }

  return (
    <div className="page page-narrow">
      <h1>Edit Profil</h1>
      <ProfilePhotoUpload />
      <form className="form" onSubmit={handleSubmit}>
        <label>
          Nama Lengkap
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="name"
            required
          />
        </label>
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
              setSchoolTouched(true)
            }}
          >
            <option value="">—</option>
            {provinces.map((p) => (
              <option key={p.code} value={p.code}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Kabupaten / Kota
          <select
            value={regency}
            onChange={(e) => {
              setRegency(e.target.value)
              setSelectedSchool(null)
              setSchoolQuery('')
              setSchoolResults([])
              setSchoolTouched(true)
            }}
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
        {manualSchool ? (
          <>
            <label>
              Sekolah
              <input
                type="text"
                value={manualSchoolName}
                onChange={(e) => setManualSchoolName(e.target.value)}
                autoComplete="organization"
              />
            </label>
            <button
              type="button"
              className="btn btn-ghost btn-small"
              onClick={() => {
                setManualSchool(false)
                setManualSchoolName('')
                setSchoolTouched(true)
              }}
            >
              Pilih dari daftar
            </button>
          </>
        ) : (
          <>
            <label>
              Sekolah
              <input
                type="text"
                value={schoolQuery}
                onChange={(e) => handleSchoolQueryChange(e.target.value)}
                autoComplete="off"
                placeholder={regencyName ? 'Nama sekolah / NPSN…' : 'Pilih kab/kota dulu'}
                disabled={!regencyName}
              />
              {(schoolSearching || selectedSchool) && (
                <span className="muted" style={{ fontWeight: 400 }}>
                  {schoolSearching ? 'Mencari…' : `Terpilih: ${selectedSchool?.name}`}
                </span>
              )}
              {!selectedSchool && profile?.school && (
                <span className="muted" style={{ fontWeight: 400, display: 'block', marginTop: '0.25rem' }}>
                  Sekolah saat ini: {profile.school}
                </span>
              )}
            </label>
            {schoolResults.length > 0 && (
              <ul className="school-results">
                {schoolResults.map((s) => (
                  <li key={s.id}>
                    <button type="button" onClick={() => selectSchool(s)}>
                      {s.name}
                      {s.npsn ? ` — NPSN ${s.npsn}` : ''}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {!selectedSchool && regencyName && !schoolSearching && schoolQuery.trim().length >= 2 && schoolResults.length === 0 && (
              <p className="muted">Tidak ditemukan di {regencyName}.</p>
            )}
            <button
              type="button"
              className="btn btn-ghost btn-small"
              onClick={() => {
                setManualSchool(true)
                setManualSchoolName((v) => v || profile?.school || '')
                setSelectedSchool(null)
                setSchoolResults([])
                setSchoolTouched(true)
              }}
            >
              Isi manual
            </button>
          </>
        )}
        {profile?.role === 'siswa' && (
          <label>
            Jenjang Sekolah
            <select
              value={jenjang}
              disabled={profile.jenjang === 'smp'}
              onChange={(e) => {
                setJenjang(e.target.value as Jenjang | '')
                // Jenjang berubah: sekolah terpilih belum tentu cocok —
                // kosongkan pilihan dari daftar supaya dipilih ulang.
                if (selectedSchool) {
                  setSelectedSchool(null)
                  setSchoolQuery('')
                  setSchoolTouched(true)
                }
              }}
            >
              <option value="">Belum ditandai</option>
              {JENJANG_OPTIONS.filter(
                (o) => o.value !== 'smp' || profile.jenjang === 'smp',
              ).map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
        )}
        {profile?.role === 'mentor' && (
          <fieldset>
            <legend>Jenjang yang kamu ampu</legend>
            {JENJANG_OPTIONS.map((o) => (
              <label key={o.value} className="checkbox-item">
                <input
                  type="checkbox"
                  checked={jenjangDiampu.includes(o.value)}
                  disabled
                  readOnly
                />
                <span>{o.label}</span>
              </label>
            ))}
          </fieldset>
        )}
        <label>
          Kelas
          <input
            type="text"
            value={kelas}
            onChange={(e) => setKelas(e.target.value)}
            placeholder="Contoh: 11 RPL 1"
          />
        </label>
        <label>
          Minat
          <input
            type="text"
            value={interestsText}
            onChange={(e) => setInterestsText(e.target.value)}
            placeholder="Pisahkan dengan koma"
          />
        </label>
        {profile?.role === 'siswa' && profile?.jenjang !== 'smp' && (
          <fieldset>
            <legend>Fokus belajarmu</legend>
            {focusEligible ? (
              <>
                <p className="muted">Kamu sudah lulus Dasar Sinematografi. Pilih satu fokus:</p>
                {[
                  { value: 'kamera', label: 'Kamera — ambil gambar dan atur cahaya' },
                  { value: 'editing', label: 'Editing — potong dan susun video' },
                  { value: 'naskah', label: 'Naskah — tulis cerita dan dialog' },
                ].map((o) => (
                  <label key={o.value} className="checkbox-item">
                    <input
                      type="radio"
                      name="focus-area"
                      value={o.value}
                      checked={focusArea === o.value}
                      onChange={(e) => setFocusArea(e.target.value)}
                    />
                    <span>{o.label}</span>
                  </label>
                ))}
              </>
            ) : (
              <p className="muted">
                Fokus Kamera, Editing, atau Naskah bisa dipilih setelah kamu lulus Dasar Sinematografi.
                {profile?.focus_area ? ` Fokusmu saat ini: ${profile.focus_area}.` : ''}
              </p>
            )}
          </fieldset>
        )}
        <label>
          Tanggal Lahir
          <input
            type="date"
            value={birthDate}
            onChange={(e) => setBirthDate(e.target.value)}
          />
        </label>
        {!(profile?.role === 'siswa' && profile?.jenjang === 'smp') && (
        <label>
          Jenis Kelamin
          <select value={gender} onChange={(e) => setGender(e.target.value)}>
            <option value="">—</option>
            <option value="Laki-laki">Laki-laki</option>
            <option value="Perempuan">Perempuan</option>
          </select>
        </label>
        )}
        {!(profile?.role === 'siswa' && profile?.jenjang === 'smp') && (
        <label>
          Telepon / WA
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            autoComplete="tel"
            placeholder="08xxxxxxxxxx"
          />
        </label>
        )}
        {!(profile?.role === 'siswa' && profile?.jenjang === 'smp') && (
        <label>
          Kota
          <input
            type="text"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            autoComplete="address-level2"
          />
        </label>
        )}
        <label>
          Bio
          <textarea
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            rows={4}
          />
        </label>
        {error && <p className="error-box">{error}</p>}
        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Menyimpan…' : 'Simpan Profil'}
          </button>
          <Link to="/profil" className="btn btn-ghost">
            Batal
          </Link>
        </div>
      </form>
    </div>
  )
}
