// SINEVERSE, Sekolah + Klub Film (004).
// Sekolah: daftar + gabung/keluar; roster (daftar anggota) hanya terlihat
// oleh anggota sekolah itu, RLS membatasi school_members, dan UI hanya
// memuat roster bila pengguna sudah menjadi anggota. Klub film: buat,
// gabung/keluar, aktivitas klub.
// Siswa & mentor hanya melihat sekolahnya sendiri (+ pencarian sekolah
// untuk mentor); hanya admin yang melihat direktori lengkap.
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import MigrationNotice from '../components/MigrationNotice'
import { useAuth } from '../context/AuthContext'
import { fmtDate, isMissingTableError } from '../lib/guarded'
import { fetchProfileNames, fetchProvinces, fetchRegencies, searchSchools, supabase, updateProfile } from '../lib/supabase'
import { jenjangLabel, JENJANG_OPTIONS } from '../lib/jenjang'
import type { ClubActivity, FilmClub, Jenjang, RefProvince, RefRegency, School } from '../lib/types'
import PageHeader from '../components/PageHeader'
import EmptyState from '../components/EmptyState'
import { friendlyError } from '../lib/friendlyError'

// (Revisi 11, migrasi 135) Ekskul film sekolah berstatus persetujuan:
// pengajuan siswa/mentor = 'pending' sampai admin menyetujui; baris lama
// (sebelum migrasi 135, tanpa kolom status) dibaca sebagai 'approved'.
type FilmClubRow = FilmClub & {
  status?: 'pending' | 'approved' | 'rejected' | null
  schools?: { name: string; regency: string | null; province: string | null } | null
}
const clubStatus = (c: FilmClubRow): 'pending' | 'approved' | 'rejected' => c.status ?? 'approved'

// (Migrasi 173) Label jujur direktori: hanya 'terverifikasi' yang boleh
// disebut ekskul film dan punya tombol Gabung. 'menunggu_konfirmasi'
// bernama tapi status aktifnya belum terkonfirmasi; 'pernah_berkarya'
// terbukti berkarya/ikut lomba, BUKAN ekskul.
type ClubCategory = 'terverifikasi' | 'menunggu_konfirmasi' | 'pernah_berkarya'
const clubCategory = (c: FilmClubRow): ClubCategory => c.category ?? 'terverifikasi'
const CATEGORY_LABEL: Record<ClubCategory, string> = {
  terverifikasi: '✓ Ekskul Film Terverifikasi',
  menunggu_konfirmasi: 'Ekskul Film — Menunggu Konfirmasi',
  pernah_berkarya: 'Pernah Berkarya Film',
}
const CATEGORY_BADGE: Record<ClubCategory, { background: string; color: string }> = {
  terverifikasi: { background: '#A3E6C4', color: '#172438' },
  menunggu_konfirmasi: { background: '#FDE68A', color: '#713F12' },
  pernah_berkarya: { background: '#E2E8F0', color: '#172438' },
}

export default function SchoolsPage() {
  const { user, profile, refreshProfile } = useAuth()
  const [schools, setSchools] = useState<School[] | null>(null)
  const [clubs, setClubs] = useState<FilmClubRow[] | null>(null)
  // Direktori nasional ekskul & karya film (migrasi 173): semua baris
  // approved berkategori, untuk semua peran yang login.
  const [dirClubs, setDirClubs] = useState<FilmClubRow[]>([])
  const [dirFilter, setDirFilter] = useState<'all' | ClubCategory>('all')
  const [dirQuery, setDirQuery] = useState('')
  const [clubMembers, setClubMembers] = useState<Set<string>>(new Set())
  const [memberCounts, setMemberCounts] = useState<Record<string, number>>({})
  const [activities, setActivities] = useState<ClubActivity[]>([])
  const [mySchools, setMySchools] = useState<Set<string>>(new Set())
  const [roster, setRoster] = useState<Record<string, string[]>>({})
  const [rosterLoading, setRosterLoading] = useState<Set<string>>(new Set())
  const [rosterError, setRosterError] = useState<Set<string>>(new Set())
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [clubName, setClubName] = useState('')
  const [clubDesc, setClubDesc] = useState('')
  const [clubSchool, setClubSchool] = useState('')
  const [actTitle, setActTitle] = useState('')
  const [actClub, setActClub] = useState('')
  const [actDate, setActDate] = useState('')
  // Pencarian sekolah (mentor saja): cari berdasarkan nama/NPSN dan
  // wilayah (provinsi → kabupaten/kota), bukan menjelajah direktori.
  // Hasil hanya muncul bila ada kata kunci atau wilayah dipilih.
  const [schoolQuery, setSchoolQuery] = useState('')
  const [searchResults, setSearchResults] = useState<School[] | null>(null)
  const [schoolSearching, setSchoolSearching] = useState(false)
  // Filter wilayah pencarian mentor: provinsi → kabupaten/kota (pola yang
  // sama seperti pendaftaran + filter direktori admin).
  const [provinces, setProvinces] = useState<RefProvince[]>([])
  const [regencies, setRegencies] = useState<RefRegency[]>([])
  const [searchProvince, setSearchProvince] = useState('')
  const [searchRegency, setSearchRegency] = useState('')
  // Fase 1 jenjang (migrasi 090): filter jenjang pencarian mentor +
  // daftar sekolah admin.
  const [searchJenjang, setSearchJenjang] = useState<'all' | Jenjang>('all')
  const [adminJenjang, setAdminJenjang] = useState<'all' | Jenjang | 'belum'>('all')
  // Tombol "Jadikan sekolah saya" yang sedang menyimpan (id sekolah).
  const [settingSchool, setSettingSchool] = useState<string | null>(null)

  // Siswa & mentor hanya melihat sekolahnya sendiri (+ klub film di
  // sekolah itu). Hanya admin yang melihat direktori lengkap.
  const isSiswa = profile?.role === 'siswa'
  const isFounder = profile?.role === 'founder'
  const isMentor = profile?.role === 'mentor'
  const scopedToOwnSchool = isSiswa || isMentor
  const ownSchool: School | null = scopedToOwnSchool && schools ? schools[0] ?? null : null

  async function loadDirectory() {
    const { data, error: dErr } = await supabase
      .from('film_clubs')
      .select('*, schools(name, regency, province)')
      .eq('status', 'approved')
      .not('category', 'is', null)
      .order('school_name')
    // Migrasi 173 belum diterapkan / query gagal: direktori kosong saja,
    // jangan jatuhkan seluruh halaman Sekolah.
    setDirClubs(dErr ? [] : ((data ?? []) as FilmClubRow[]))
  }

  async function load() {
    try {
      void loadDirectory()
      if (scopedToOwnSchool) {
        // Cabang siswa/mentor: satu sekolah (dari profile.school_id) +
        // klub film di sekolah itu saja — bukan 1.000 baris direktori.
        // Bila school_id belum terisi, coba cocokkan nama sekolah /
        // afiliasi bebas di profil dengan baris schools (mis. mentor
        // yang mendaftar sebelum school_id disimpan).
        let own: School | null = null
        if (profile?.school_id) {
          const { data: sData, error: sErr } = await supabase.from('schools').select('*').eq('id', profile.school_id).maybeSingle()
          if (sErr) {
            if (isMissingTableError(sErr)) {
              setSchools(null)
              setClubs(null)
              return
            }
            throw sErr
          }
          own = (sData ?? null) as School | null
        }
        if (!own && profile?.school?.trim()) {
          const { data: byName } = await supabase.from('schools').select('*').ilike('name', profile.school.trim()).limit(1)
          own = ((byName ?? [])[0] ?? null) as School | null
        }
        setSchools(own ? [own] : [])
        // Tanpa sekolah sendiri tidak ada ekskul sekolahmu; baris
        // school_id null di direktori (sekolah di luar direktori
        // referensi) hanya tampil di direktori nasional di bawah.
        const { data: cData, error: cErr } = own
          ? await supabase.from('film_clubs').select('*').eq('school_id', own.id).order('name')
          : { data: [] as FilmClubRow[], error: null }
        if (cErr) throw cErr
        const shownClubs = (cData ?? []) as FilmClubRow[]
        setClubs(shownClubs)
        const clubIds = shownClubs.map((c) => c.id)
        const [aRes, memRes, cmRes] = await Promise.all([
          clubIds.length > 0
            ? supabase.from('club_activities').select('*').in('club_id', clubIds).order('starts_at', { ascending: true })
            : Promise.resolve({ data: [] as ClubActivity[] }),
          user
            ? supabase.from('school_members').select('school_id').eq('user_id', user.id)
            : Promise.resolve({ data: null as { school_id: string }[] | null }),
          user
            ? supabase.from('club_members').select('club_id').eq('user_id', user.id)
            : Promise.resolve({ data: null as { club_id: string }[] | null }),
        ])
        setActivities((aRes.data ?? []) as ClubActivity[])
        if (user) {
          setMySchools(new Set(((memRes.data ?? []) as { school_id: string }[]).map((m) => m.school_id)))
          setClubMembers(new Set(((cmRes.data ?? []) as { club_id: string }[]).map((m) => m.club_id)))
        }
        return
      }
      const { data: sData, error: sErr } = await supabase.from('schools').select('*').order('name')
      if (sErr) {
        if (isMissingTableError(sErr)) {
          setSchools(null)
          setClubs(null)
          return
        }
        throw sErr
      }
      setSchools((sData ?? []) as School[])
      // Klub, aktivitas, dan kedua keanggotaan saya independen: paralel.
      const [cRes, aRes, memRes, cmRes] = await Promise.all([
        supabase.from('film_clubs').select('*').order('name'),
        supabase.from('club_activities').select('*').order('starts_at', { ascending: true }),
        user
          ? supabase.from('school_members').select('school_id').eq('user_id', user.id)
          : Promise.resolve({ data: null as { school_id: string }[] | null }),
        user
          ? supabase.from('club_members').select('club_id').eq('user_id', user.id)
          : Promise.resolve({ data: null as { club_id: string }[] | null }),
      ])
      setClubs((cRes.data ?? []) as FilmClubRow[])
      setActivities((aRes.data ?? []) as ClubActivity[])
      if (user) {
        setMySchools(new Set(((memRes.data ?? []) as { school_id: string }[]).map((m) => m.school_id)))
        setClubMembers(new Set(((cmRes.data ?? []) as { club_id: string }[]).map((m) => m.club_id)))
      }
    } catch (err) {
      setError(friendlyError(err, 'Gagal memuat sekolah & klub.'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    const ids = [...new Set([...(clubs ?? []), ...dirClubs].map((c) => c.id))]
    if (ids.length === 0) return
    void supabase.from('club_members').select('club_id').in('club_id', ids).then(({ data }) => {
      const counts: Record<string, number> = {}
      for (const r of (data ?? []) as { club_id: string }[]) counts[r.club_id] = (counts[r.club_id] ?? 0) + 1
      setMemberCounts(counts)
    })
  }, [clubs, dirClubs])

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, profile?.role, profile?.school_id, profile?.school])

  // Provinsi untuk filter pencarian mentor.
  useEffect(() => {
    if (!isMentor) return
    void fetchProvinces().then(setProvinces).catch(() => setProvinces([]))
  }, [isMentor])

  // Kabupaten/kota mengikuti provinsi yang dipilih.
  useEffect(() => {
    if (!isMentor || !searchProvince) {
      setRegencies([])
      return
    }
    void fetchRegencies(searchProvince).then(setRegencies).catch(() => setRegencies([]))
  }, [isMentor, searchProvince])

  // Nama kabupaten/kota yang dipilih (schools.regency menyimpan nama
  // referensi, bukan kode) — ini yang diteruskan ke searchSchools.
  const regencyName = regencies.find((r) => r.code === searchRegency)?.name ?? ''

  // Pencarian sekolah mentor: berjalan bila ada kata kunci (≥2 karakter)
  // ATAU bila kabupaten/kota dipilih; tanpa keduanya tidak ada hasil —
  // direktori tidak pernah dimuat utuh di akun mentor. Semua filter
  // digabung (AND): kata kunci + kabupaten/kota.
  // B53: memilih provinsi saja belum cukup (searchSchools hanya bisa
  // menyaring per kabupaten/kota) — tampilkan petunjuk di bawah form,
  // bukan diam.
  useEffect(() => {
    if (!isMentor) return
    const q = schoolQuery.trim()
    if (q.length < 2 && !regencyName) {
      setSearchResults(null)
      setSchoolSearching(false)
      return
    }
    setSchoolSearching(true)
    const t = window.setTimeout(() => {
      void searchSchools(q, regencyName || undefined, searchJenjang === 'all' ? null : searchJenjang)
        .then((rows) => setSearchResults(rows.filter((r) => r.id !== ownSchool?.id)))
        .catch(() => setSearchResults([]))
        .finally(() => setSchoolSearching(false))
    }, 300)
    return () => window.clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [schoolQuery, isMentor, ownSchool?.id, regencyName, searchJenjang])

  async function toggleSchool(id: string, joined: boolean) {
    if (!user) return
    if (joined) {
      const { error } = await supabase.from('school_members').delete().eq('school_id', id).eq('user_id', user.id)
      if (error) setNotice(friendlyError(error, 'Gagal keluar dari sekolah.', { context: true }))
      else setMySchools((m) => { const n = new Set(m); n.delete(id); return n })
    } else {
      const { error } = await supabase.from('school_members').insert({ school_id: id, user_id: user.id })
      if (error) setNotice(friendlyError(error, 'Gagal bergabung ke sekolah.', { context: true }))
      else setMySchools((m) => new Set(m).add(id))
    }
  }

  // Jadikan sekolah hasil pencarian sebagai sekolah mentor: mengisi
  // profiles.school_id + school lewat jalur update profil yang sama
  // seperti Edit Profile (RLS berlaku, tanpa SQL mentah), lalu muat ulang
  // profil sehingga bagian "Sekolahmu" langsung menampilkan sekolah itu
  // (load() berjalan ulang karena profile.school_id berubah).
  async function handleSetMySchool(s: School) {
    if (!user || settingSchool) return
    setSettingSchool(s.id)
    try {
      await updateProfile(user.id, { school_id: s.id, school: s.name })
      // Tampilkan langsung dari objek sekolah yang dipilih — jangan
      // menunggu round-trip refreshProfile + effect, supaya kartu
      // "Sekolahmu" tidak sempat menampilkan pesan manual yang salah
      // saat schools masih kosong padahal school_id sudah terisi.
      setSchools([s])
      await refreshProfile()
      setNotice(`Sekolahmu diatur ke ${s.name}.`)
    } catch {
      setNotice('Gagal mengatur sekolahmu. Coba lagi.')
    } finally {
      setSettingSchool(null)
    }
  }

  async function toggleClub(id: string, joined: boolean) {
    if (!user) return
    if (joined) {
      const { error } = await supabase.from('club_members').delete().eq('club_id', id).eq('user_id', user.id)
      if (error) setNotice(friendlyError(error, 'Gagal keluar dari klub.', { context: true }))
      else setClubMembers((m) => { const n = new Set(m); n.delete(id); return n })
    } else {
      const { error } = await supabase.from('club_members').insert({ club_id: id, user_id: user.id })
      if (error) setNotice(friendlyError(error, 'Gagal bergabung ke klub.', { context: true }))
      else setClubMembers((m) => new Set(m).add(id))
    }
  }

  async function loadRoster(schoolId: string) {
    setRosterLoading((prev) => new Set(prev).add(schoolId))
    setRosterError((prev) => {
      const next = new Set(prev)
      next.delete(schoolId)
      return next
    })
    try {
      const { data, error: qErr } = await supabase.from('school_members').select('user_id').eq('school_id', schoolId)
      if (qErr) throw qErr
      const ids = ((data ?? []) as { user_id: string }[]).map((m) => m.user_id)
      const names = await fetchProfileNames(ids)
      setRoster((r) => ({ ...r, [schoolId]: ids.map((id) => names.get(id) ?? 'Anggota') }))
    } catch {
      setRosterError((prev) => new Set(prev).add(schoolId))
    } finally {
      setRosterLoading((prev) => {
        const next = new Set(prev)
        next.delete(schoolId)
        return next
      })
    }
  }

  async function handleCreateClub(e: FormEvent) {
    e.preventDefault()
    if (!user || !clubName.trim()) return
    // B52: siswa/mentor tanpa sekolah tidak boleh membuat klub "yatim"
    // (school_id null) yang lalu muncul untuk semua pengguna tanpa sekolah.
    if (scopedToOwnSchool && !ownSchool) {
      setNotice('Atur sekolahmu dulu sebelum buat klub film.')
      return
    }
    // Admin memilih sekolah lewat select; tanpa pilihan, klub juga yatim.
    if (!scopedToOwnSchool && !clubSchool) {
      setNotice('Pilih sekolah untuk klub ini.')
      return
    }
    // (Revisi 11) Pengajuan siswa/mentor TIDAK langsung terbit: status
    // 'pending' menunggu persetujuan admin (RLS migrasi 135 juga menolak
    // insert 'approved' dari non-admin). Hanya admin yang membuat klub
    // langsung 'approved'.
    const isAdminUser = profile?.role === 'admin'
    const { error } = await supabase.from('film_clubs').insert({
      // Siswa/mentor mengajukan ekskul di sekolahnya sendiri (tanpa pilih
      // sekolah); admin tetap memilih lewat select di form.
      school_id: scopedToOwnSchool ? (ownSchool?.id ?? null) : (clubSchool || null),
      name: clubName.trim(),
      description: clubDesc.trim() || null,
      created_by: user.id,
      status: isAdminUser ? 'approved' : 'pending',
    })
    if (error) {
      // Kolom status belum ada (migrasi 135 belum diterapkan): jangan
      // diam-diam menerbitkan tanpa persetujuan — beri pesan jujur.
      const msg = String((error as { message?: string }).message ?? '')
      if (/status/.test(msg) && /(column|schema|PGRST204)/i.test(msg + String((error as { code?: string }).code ?? ''))) {
        setNotice('Sistem persetujuan admin belum aktif. Coba lagi nanti.')
      } else {
        setNotice(friendlyError(error, 'Gagal mengajukan ekskul film.', { context: true }))
      }
    } else {
      setNotice(
        isAdminUser
          ? 'Klub film dibuat.'
          : 'Pengajuan terkirim. Ekskul tampil setelah disetujui admin.',
      )
      setClubName('')
      setClubDesc('')
      await load()
    }
  }

  // (Revisi 11) Admin menyetujui/menolak pengajuan ekskul. RLS
  // film_clubs_admin_all (004) + trigger migrasi 135: hanya admin yang
  // bisa mengubah status.
  async function handleDecideClub(id: string, status: 'approved' | 'rejected') {
    const { error } = await supabase.from('film_clubs').update({ status }).eq('id', id)
    if (error) setNotice(friendlyError(error, 'Gagal memperbarui status ekskul.', { context: true }))
    else {
      setNotice(status === 'approved' ? 'Ekskul film disetujui dan sekarang tampil di sekolahnya.' : 'Pengajuan ekskul film ditolak.')
      await load()
    }
  }

  async function handleCreateActivity(e: FormEvent) {
    e.preventDefault()
    if (!user || !actClub || !actTitle.trim()) return
    // P57: aktivitas klub tidak boleh bertanggal lampau — bandingkan pada
    // level hari supaya aktivitas hari ini tetap bisa dibuat.
    if (actDate) {
      const today = new Date()
      today.setHours(0, 0, 0, 0)
      const chosen = new Date(actDate)
      chosen.setHours(0, 0, 0, 0)
      if (chosen < today) {
        setNotice('Pilih tanggal hari ini atau setelahnya.')
        return
      }
    }
    const { error } = await supabase.from('club_activities').insert({
      club_id: actClub,
      title: actTitle.trim(),
      description: null,
      starts_at: actDate ? new Date(actDate).toISOString() : null,
      created_by: user.id,
    })
    if (error) setNotice(friendlyError(error, 'Gagal menambah kegiatan klub.', { context: true }))
    else {
      setNotice('Aktivitas klub dibuat.')
      setActTitle('')
      setActDate('')
      await load()
    }
  }

  if (loading) return <div className="page"><p className="muted">Memuat sekolah & klub…</p></div>
  if (error) return <div className="page"><p className="error-box">{error}</p></div>
  if (schools === null) return <div className="page"><h1>Sekolah & Klub Film</h1><MigrationNotice migration="004" /></div>

  const isAdmin = profile?.role === 'admin'
  // (Revisi 11) Yang tampil: ekskul 'approved' (otomatis untuk sekolah
  // sendiri), pengajuan sendiri yang masih pending/ditolak, dan — untuk
  // admin/founder — semua pengajuan. RLS migrasi 135 membatasi yang sama
  // di server; filter ini menjaga tampilan tetap benar sebelum migrasi.
  // Section ekskul di atas hanya ekskul terverifikasi (+ pengajuan
  // pending). Baris menunggu_konfirmasi/pernah_berkarya hanya tampil di
  // direktori nasional dengan labelnya sendiri, bukan sebagai ekskul
  // sekolahmu, dan tidak menghalangi pengajuan ekskul baru.
  const visibleClubs = (clubs ?? []).filter(
    (c) =>
      (clubStatus(c) === 'approved' && clubCategory(c) === 'terverifikasi') ||
      (clubStatus(c) !== 'approved' && (c.created_by === user?.id || isAdmin || isFounder)),
  )
  const hasApprovedClub = visibleClubs.some(
    (c) => clubStatus(c) === 'approved' && clubCategory(c) === 'terverifikasi',
  )
  const dirCounts: Record<ClubCategory, number> = {
    terverifikasi: dirClubs.filter((c) => clubCategory(c) === 'terverifikasi').length,
    menunggu_konfirmasi: dirClubs.filter((c) => clubCategory(c) === 'menunggu_konfirmasi').length,
    pernah_berkarya: dirClubs.filter((c) => clubCategory(c) === 'pernah_berkarya').length,
  }
  const dirShown = dirClubs
    .filter((c) => dirFilter === 'all' || clubCategory(c) === dirFilter)
    .filter((c) => {
      const q = dirQuery.trim().toLowerCase()
      if (!q) return true
      return [c.name, c.school_name, c.schools?.name, c.region, c.schools?.regency, c.schools?.province]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q)
    })
    .sort((a, b) => {
      const order: Record<ClubCategory, number> = { terverifikasi: 0, menunggu_konfirmasi: 1, pernah_berkarya: 2 }
      return (
        order[clubCategory(a)] - order[clubCategory(b)] ||
        (a.school_name ?? a.schools?.name ?? a.name).localeCompare(b.school_name ?? b.schools?.name ?? b.name)
      )
    })
  const myPendingClub = visibleClubs.some(
    (c) => clubStatus(c) === 'pending' && c.created_by === user?.id,
  )
  // Tambah aktivitas hanya untuk pembuat klub atau admin, dan hanya pada
  // ekskul yang sudah disetujui.
  const activityClubs = visibleClubs.filter(
    (c) => clubStatus(c) === 'approved' && clubCategory(c) === 'terverifikasi' && (isAdmin || c.created_by === user?.id),
  )

  return (
    <div className="page">
      <PageHeader icon="school" title="Sekolah" />
      {notice && <p className="notice-box">{notice}</p>}

      <section className="section">
        <h2>{scopedToOwnSchool ? 'Sekolahmu' : 'Sekolah'}</h2>
        {!scopedToOwnSchool && (
          <div className="pill-tabs" role="group" aria-label="Filter jenjang sekolah">
            <button type="button" className={adminJenjang === 'all' ? 'pill-tab active' : 'pill-tab'} onClick={() => setAdminJenjang('all')}>Semua Jenjang</button>
            {JENJANG_OPTIONS.map((o) => (
              <button key={o.value} type="button" className={adminJenjang === o.value ? 'pill-tab active' : 'pill-tab'} onClick={() => setAdminJenjang(o.value)}>{o.label}</button>
            ))}
            <button type="button" className={adminJenjang === 'belum' ? 'pill-tab active' : 'pill-tab'} onClick={() => setAdminJenjang('belum')}>Belum Ditandai</button>
          </div>
        )}
        {scopedToOwnSchool && schools.length === 0 ? (
          // Kartu manual HANYA bila memang tidak ada school_id (afiliasi
          // teks bebas saja). Bila school_id terisi tapi schools masih
          // kosong, itu jendela muat ulang — jangan pernah menampilkan
          // pesan "belum terdaftar" yang salah untuk sekolah referensi.
          !profile?.school_id && profile?.school ? (
            <ul className="course-list">
              <li className="course-card">
                <div style={{ padding: '1.1rem 1.25rem' }}>
                  <h3>{profile.school}</h3>
                  <p className="muted">Sekolahmu belum terdaftar di data referensi.</p>
                  <p className="muted">Minta admin memverifikasi, atau ubah di profil.</p>
                  <p><Link to="/profil/edit" className="btn btn-secondary btn-small">Perbarui Sekolah di Profil →</Link></p>
                </div>
              </li>
            </ul>
          ) : (
            <div>
              <p className="empty">{profile?.school_id ? 'Sekolahmu tidak ditemukan di data referensi.' : 'Kamu belum mengatur sekolahmu.'}</p>
              <p><Link to="/profil/edit" className="btn btn-secondary btn-small">Atur Sekolah di Profil →</Link></p>
            </div>
          )
        ) : schools.length === 0 ? (
          <EmptyState message="Belum ada sekolah terdaftar." />
        ) : (
          <ul className="course-list">
            {schools
              .filter(
                (s) =>
                  scopedToOwnSchool ||
                  adminJenjang === 'all' ||
                  (adminJenjang === 'belum' ? !s.jenjang : s.jenjang === adminJenjang),
              )
              .map((s) => {
              const joined = mySchools.has(s.id)
              const wilayah = [s.city && s.city !== s.regency ? s.city : null, s.regency, s.province].filter(Boolean).join(', ')
              return (
                <li key={s.id} className="course-card">
                  <div style={{ padding: '1.1rem 1.25rem' }}>
                    <h3>{s.name}</h3>
                    {s.jenjang && <p className="muted">Jenjang {jenjangLabel(s.jenjang)}</p>}
                    {scopedToOwnSchool ? (
                      <>
                        <p className="muted">NPSN {s.npsn ?? '—'} · {s.is_verified ? 'Terverifikasi oleh admin' : 'Belum terverifikasi'}</p>
                        {s.address?.trim() ? <p>{s.address}</p> : <p className="muted">Alamat belum tersedia</p>}
                        {wilayah && <p className="muted">{wilayah}</p>}
                        {s.description && <p>{s.description}</p>}
                        {!s.is_verified && (
                          <p className="muted">Sekolah ini belum terverifikasi oleh admin.</p>
                        )}
                      </>
                    ) : (
                      <>
                        {s.city && <p>{s.city}</p>}
                        {s.description && <p>{s.description}</p>}
                        <p className="muted">{s.is_verified ? 'Terverifikasi oleh admin' : 'Belum terverifikasi'}</p>
                        {!s.is_verified && (
                          <p className="muted">Sekolah ini belum terverifikasi oleh admin.</p>
                        )}
                      </>
                    )}
                    {user && !isFounder && (
                      <button type="button" className="btn btn-secondary btn-small" onClick={() => void toggleSchool(s.id, joined)}>
                        {joined ? 'Keluar' : 'Gabung'}
                      </button>
                    )}
                    {joined && (
                      <p style={{ marginTop: '0.75rem' }}>
                        <button type="button" className="btn btn-ghost btn-small" onClick={() => void loadRoster(s.id)}>
                          Lihat Anggota
                        </button>
                      </p>
                    )}
                    {joined && rosterError.has(s.id) && (
                      <p className="error-box">Daftar anggota gagal dimuat.</p>
                    )}
                    {joined && rosterLoading.has(s.id) && (
                      <p className="muted">Memuat anggota…</p>
                    )}
                    {joined && roster[s.id] && (
                      <>
                        {scopedToOwnSchool && <p className="muted">{roster[s.id].length} anggota</p>}
                        <ul>
                          {roster[s.id].map((n, i) => (
                            <li key={i}>{n}</li>
                          ))}
                        </ul>
                      </>
                    )}
                    {joined && !roster[s.id] && !rosterLoading.has(s.id) && !rosterError.has(s.id) && (
                      <p className="muted">Lihat daftar anggota.</p>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {isMentor && (
        <section className="section">
          <h2>Cari Sekolah Lain</h2>
          <div className="filter-bar">
            <select
              value={searchProvince}
              onChange={(e) => { setSearchProvince(e.target.value); setSearchRegency('') }}
              aria-label="Filter provinsi"
            >
              <option value="">Semua Provinsi</option>
              {provinces.map((p) => (
                <option key={p.code} value={p.code}>{p.name}</option>
              ))}
            </select>
            <select
              value={searchRegency}
              onChange={(e) => setSearchRegency(e.target.value)}
              disabled={!searchProvince}
              aria-label="Filter kabupaten atau kota"
            >
              <option value="">{searchProvince ? 'Semua Kab/Kota' : 'Pilih provinsi dulu'}</option>
              {regencies.map((r) => (
                <option key={r.code} value={r.code}>{r.name}</option>
              ))}
            </select>
            <input
              className="search-input"
              value={schoolQuery}
              onChange={(e) => setSchoolQuery(e.target.value)}
              placeholder="Cari nama atau NPSN sekolah…"
              aria-label="Cari sekolah berdasarkan nama atau NPSN"
            />
            <select
              value={searchJenjang}
              onChange={(e) => setSearchJenjang(e.target.value as 'all' | Jenjang)}
              aria-label="Filter jenjang sekolah"
            >
              <option value="all">Semua Jenjang</option>
              {JENJANG_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </div>
          {schoolSearching && <p className="muted">Mencari sekolah…</p>}
          {!schoolSearching && searchProvince && !regencyName && schoolQuery.trim().length < 2 && (
            <p className="muted">
              Pilih kabupaten/kota, atau ketik min. 2 huruf nama/NPSN.
            </p>
          )}
          {!schoolSearching && (schoolQuery.trim().length >= 2 || regencyName) && (searchResults ?? []).length === 0 && (
            <p className="empty">Tidak ada sekolah yang cocok.</p>
          )}
          {(searchResults ?? []).length > 0 && (
            <ul className="course-list">
              {searchResults!.map((s) => {
                const joined = mySchools.has(s.id)
                const wilayah = [s.city && s.city !== s.regency ? s.city : null, s.regency, s.province].filter(Boolean).join(', ')
                return (
                  <li key={s.id} className="course-card">
                    <div style={{ padding: '1.1rem 1.25rem' }}>
                      <h3>{s.name}</h3>
                      <p className="muted">NPSN {s.npsn ?? '—'}{s.jenjang ? ` · Jenjang ${jenjangLabel(s.jenjang)}` : ''} · {s.is_verified ? 'Terverifikasi oleh admin' : 'Belum terverifikasi'}</p>
                      {wilayah && <p className="muted">{wilayah}</p>}
                      {user && !isFounder && (
                        <>
                          <button type="button" className="btn btn-secondary btn-small" onClick={() => void toggleSchool(s.id, joined)}>
                            {joined ? 'Keluar' : 'Gabung'}
                          </button>{' '}
                          <button
                            type="button"
                            className="btn btn-primary btn-small"
                            disabled={settingSchool === s.id}
                            onClick={() => void handleSetMySchool(s)}
                          >
                            {settingSchool === s.id ? 'Mengatur…' : 'Jadikan sekolah saya'}
                          </button>
                        </>
                      )}
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      )}

      <section className="section">
        <h2>{scopedToOwnSchool ? 'Ekskul Film di Sekolahmu' : 'Klub Film'}</h2>
        {visibleClubs.length === 0 ? (
          <EmptyState
            message={
              scopedToOwnSchool
                ? 'Sekolahmu belum punya ekskul film. Ajukan di bawah.'
                : 'Belum ada klub film.'
            }
          />
        ) : (
          <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: '1rem', gridTemplateColumns: 'repeat(auto-fill,minmax(260px,1fr))' }}>
            {visibleClubs.map((c) => {
              const status = clubStatus(c)
              const schoolName = schools?.find((x) => x.id === c.school_id)?.name ?? ownSchool?.name
              const joined = clubMembers.has(c.id)
              return (
              <li key={c.id} style={{ textAlign: 'left', background: 'var(--surface,#fff)', border: '1px solid var(--light-grey,#e5e7eb)', borderRadius: 16, overflow: 'hidden', boxShadow: '0 4px 16px rgba(23,36,56,.08)' }}>
                <div style={{ background: 'linear-gradient(135deg,#172438,#16865E)', color: '#F5F7FA', padding: '1rem 1.1rem' }}>
                  <span style={{ display: 'inline-block', background: '#A3E6C4', color: '#172438', borderRadius: 999, padding: '0.15rem 0.6rem', fontSize: '0.72rem', fontWeight: 700 }}>
                    {status === 'approved' ? '✓ Ekskul Film Terverifikasi' : status === 'pending' ? 'Menunggu persetujuan admin' : 'Ditolak admin'}
                  </span>
                  <h3 style={{ margin: '0.55rem 0 0.2rem', color: '#F5F7FA' }}>{c.name}</h3>
                  {schoolName && <p style={{ margin: 0, opacity: 0.85, fontSize: '0.88rem' }}>{schoolName}</p>}
                </div>
                <div style={{ padding: '0.9rem 1.1rem 1.1rem' }}>
                  {c.description && <p style={{ margin: '0 0 0.6rem' }}>{c.description}</p>}
                  <p className="muted" style={{ margin: '0 0 0.8rem' }}>
                    {memberCounts[c.id] ?? 0} anggota
                    {status === 'approved' && activities.filter((a) => a.club_id === c.id).length > 0
                      ? ` · ${activities.filter((a) => a.club_id === c.id).map((a) => (a.starts_at ? `${a.title} (${fmtDate(a.starts_at)})` : a.title)).join(' · ')}`
                      : ''}
                  </p>
                  {status === 'pending' && c.created_by === user?.id && !isAdmin && (
                    <p className="muted">Pengajuanmu menunggu persetujuan admin.</p>
                  )}
                  {user && !isFounder && status === 'approved' && (
                    <button type="button" className={joined ? 'btn btn-secondary' : 'btn btn-primary'} style={{ width: '100%' }} onClick={() => void toggleClub(c.id, joined)}>
                      {joined ? 'Keluar' : 'Gabung'}
                    </button>
                  )}
                  {isAdmin && status === 'pending' && (
                    <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <button type="button" className="btn btn-primary btn-small" onClick={() => void handleDecideClub(c.id, 'approved')}>Setujui</button>
                      <button type="button" className="btn btn-ghost btn-small" onClick={() => void handleDecideClub(c.id, 'rejected')}>Tolak</button>
                    </div>
                  )}
                </div>
              </li>
              )
            })}
          </ul>
        )}
      </section>

      {dirClubs.length > 0 && (
        <section className="section">
          <h2>Ekskul &amp; Karya Film Sekolah</h2>
          <p className="muted">
            {dirCounts.terverifikasi} ekskul film terverifikasi, {dirCounts.menunggu_konfirmasi} menunggu
            konfirmasi status aktif, dan {dirCounts.pernah_berkarya} sekolah pernah berkarya film.
            Yang pernah berkarya belum tentu punya ekskul film, jadi tidak dilabeli ekskul.
          </p>
          <div className="pill-tabs" role="group" aria-label="Filter direktori ekskul dan karya film">
            <button type="button" className={dirFilter === 'all' ? 'pill-tab active' : 'pill-tab'} onClick={() => setDirFilter('all')}>
              Semua ({dirClubs.length})
            </button>
            <button type="button" className={dirFilter === 'terverifikasi' ? 'pill-tab active' : 'pill-tab'} onClick={() => setDirFilter('terverifikasi')}>
              Terverifikasi ({dirCounts.terverifikasi})
            </button>
            <button type="button" className={dirFilter === 'menunggu_konfirmasi' ? 'pill-tab active' : 'pill-tab'} onClick={() => setDirFilter('menunggu_konfirmasi')}>
              Menunggu Konfirmasi ({dirCounts.menunggu_konfirmasi})
            </button>
            <button type="button" className={dirFilter === 'pernah_berkarya' ? 'pill-tab active' : 'pill-tab'} onClick={() => setDirFilter('pernah_berkarya')}>
              Pernah Berkarya ({dirCounts.pernah_berkarya})
            </button>
          </div>
          <input
            className="search-input"
            value={dirQuery}
            onChange={(e) => setDirQuery(e.target.value)}
            placeholder="Cari sekolah, ekskul, atau daerah…"
            aria-label="Cari di direktori ekskul dan karya film"
            style={{ width: '100%', marginBottom: '1rem' }}
          />
          {dirShown.length === 0 ? (
            <p className="empty">Tidak ada yang cocok dengan pencarianmu.</p>
          ) : (
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: '0.75rem' }}>
              {dirShown.map((c) => {
                const cat = clubCategory(c)
                const schoolName = c.school_name ?? c.schools?.name ?? null
                const title = cat === 'pernah_berkarya' ? (schoolName ?? c.name) : c.name
                const wilayah = c.region ?? [c.schools?.regency, c.schools?.province].filter(Boolean).join(', ')
                const joined = clubMembers.has(c.id)
                return (
                  <li
                    key={c.id}
                    style={{ background: 'var(--surface,#fff)', border: '1px solid var(--light-grey,#e5e7eb)', borderRadius: 14, padding: '0.9rem 1.1rem' }}
                  >
                    <span
                      style={{
                        display: 'inline-block', borderRadius: 999, padding: '0.15rem 0.6rem',
                        fontSize: '0.72rem', fontWeight: 700,
                        background: CATEGORY_BADGE[cat].background, color: CATEGORY_BADGE[cat].color,
                      }}
                    >
                      {CATEGORY_LABEL[cat]}
                    </span>
                    {c.evidence_year && (
                      <span className="muted" style={{ marginLeft: '0.5rem', fontSize: '0.78rem' }}>{c.evidence_year}</span>
                    )}
                    <h3 style={{ margin: '0.45rem 0 0.15rem' }}>{title}</h3>
                    {cat !== 'pernah_berkarya' && schoolName && <p style={{ margin: 0 }}>{schoolName}</p>}
                    {wilayah && <p className="muted" style={{ margin: '0.1rem 0' }}>{wilayah}</p>}
                    {c.description && <p className="muted" style={{ margin: '0.35rem 0 0' }}>{c.description}</p>}
                    {cat === 'terverifikasi' && (
                      <p className="muted" style={{ margin: '0.35rem 0 0' }}>{memberCounts[c.id] ?? 0} anggota</p>
                    )}
                    {user && !isFounder && cat === 'terverifikasi' && (
                      <button
                        type="button"
                        className={joined ? 'btn btn-secondary btn-small' : 'btn btn-primary btn-small'}
                        style={{ marginTop: '0.6rem' }}
                        onClick={() => void toggleClub(c.id, joined)}
                      >
                        {joined ? 'Keluar' : 'Gabung'}
                      </button>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      )}

      {user && !isFounder && (
        <>
          {/* LB4: form "Buat Klub Film" hanya bila pengguna benar-benar
              punya sekolah (siswa/mentor tanpa sekolah tidak bisa membuat
              klub — lihat B52); admin selalu memilih sekolah di form. */}
          {scopedToOwnSchool && ownSchool && hasApprovedClub ? (
            <p className="muted">Sekolahmu sudah punya ekskul film — tampil otomatis di atas.</p>
          ) : scopedToOwnSchool && ownSchool && myPendingClub ? (
            <p className="muted">Pengajuan ekskulmu menunggu persetujuan admin.</p>
          ) : (!scopedToOwnSchool || ownSchool) ? (
          <section className="section">
            <h2>{scopedToOwnSchool ? 'Ajukan Ekskul Film' : 'Buat Klub Film'}</h2>
            {scopedToOwnSchool && (
              <p className="muted">Tampil setelah disetujui admin.</p>
            )}
            <form className="form" onSubmit={handleCreateClub}>
              <label>
                Nama klub
                <input value={clubName} onChange={(e) => setClubName(e.target.value)} required placeholder="Mis. Klub Film SMA 1" />
              </label>
              {scopedToOwnSchool ? (
                <p className="muted">Sekolah: {ownSchool?.name ?? profile?.school ?? '—'}</p>
              ) : (
                <label>
                  Sekolah
                  <select value={clubSchool} onChange={(e) => setClubSchool(e.target.value)} required style={{ fontFamily: 'inherit', padding: '0.65rem 0.8rem', borderRadius: 8, border: '1px solid var(--light-grey)' }}>
                    <option value="">— Pilih sekolah —</option>
                    {schools.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </label>
              )}
              <label>
                Deskripsi
                <textarea value={clubDesc} onChange={(e) => setClubDesc(e.target.value)} rows={2} />
              </label>
              <button type="submit" className="btn btn-primary">{scopedToOwnSchool ? 'Kirim Pengajuan' : 'Buat Klub'}</button>
            </form>
          </section>
          ) : (
            <p className="muted">
              Atur sekolahmu di <Link to="/profil/edit">Edit Profil</Link> dulu.
            </p>
          )}
          {activityClubs.length > 0 ? (
            <section className="section">
              <h2>Tambah Aktivitas Klub</h2>
              <form className="form" onSubmit={handleCreateActivity}>
                <label>
                  Klub
                  <select value={actClub} onChange={(e) => setActClub(e.target.value)} required style={{ fontFamily: 'inherit', padding: '0.65rem 0.8rem', borderRadius: 8, border: '1px solid var(--light-grey)' }}>
                    <option value="">— Pilih klub —</option>
                    {activityClubs.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Judul aktivitas
                  <input value={actTitle} onChange={(e) => setActTitle(e.target.value)} required placeholder="Mis. Screening & diskusi film pendek" />
                </label>
                <label>
                  Waktu mulai
                  <input type="datetime-local" value={actDate} onChange={(e) => setActDate(e.target.value)} />
                </label>
                <button type="submit" className="btn btn-primary">Tambah Aktivitas</button>
              </form>
              <p className="muted">Hanya pembuat klub / admin yang bisa menambah aktivitas.</p>
            </section>
          ) : (
            <p className="muted">Hanya pembuat klub / admin yang bisa menambah aktivitas.</p>
          )}
        </>
      )}
      {profile?.role !== 'admin' && <p className="muted">Verifikasi sekolah dilakukan admin di Panel Admin.</p>}
    </div>
  )
}
