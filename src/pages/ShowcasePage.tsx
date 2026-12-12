// SINEVERSE, Showcase: galeri film yang dipublikasikan + publikasikan
// film sendiri (006). Hanya film status 'published' + visibility 'public'
// yang tampil di galeri; draft/privat hanya untuk pemilik/admin (RLS).
//
// Poster film WAJIB milik anggota sendiri (Arif, 21 Nov 2026): ilustrasi
// TIDAK dipakai untuk film. Form publikasi mewajibkan unggah poster ke
// bucket film-posters (migrasi 012); film tanpa poster tidak bisa dikirim.
//
// Kurasi admin: film baru masuk sebagai 'draft' (menunggu dinilai admin),
// BUKAN langsung published. Admin melihat bagian "Perlu Dinilai" di atas
// galeri, "Layak Ditampilkan" mengubah status menjadi 'published'.
// "Tidak Layak" mengubah status menjadi 'rejected' (011) beserta
// reviewed_by / review_note / reviewed_at, pemilik melihat alasan
// penolakan di "Film Saya" dan di halaman detail film. Film 'rejected'
// tidak pernah tampil di galeri publik. Pemilik film yang ditolak bisa
// mengirim ulang untuk dinilai ("Kirim ulang untuk dinilai"): status
// kembali 'draft', penilaian lama dihapus, dan film masuk lagi ke antrean
// admin. Sejak 22 Nov 2026 film privat yang dikirim ulang TETAP privat —
// antrean admin menampilkan semua draft (publik maupun privat), jadi film
// privat tetap sampai ke penilai tanpa harus dijadikan publik.
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import MigrationNotice from '../components/MigrationNotice'
import { useAuth } from '../context/AuthContext'
import { fmtDate, isMissingTableError } from '../lib/guarded'
import { fetchProfileNames, logAudit, supabase, uploadToBucket } from '../lib/supabase'
import type { Film } from '../lib/types'
import PageHeader from '../components/PageHeader'
import EmptyState from '../components/EmptyState'
import { isSmpStudent } from '../lib/childSafety'

function filmStatusLabel(status: string): string {
  if (status === 'draft') return 'Draf'
  if (status === 'published') return 'Dipublikasikan'
  if (status === 'rejected') return 'Ditolak'
  return status
}

function visibilityLabel(visibility: string): string {
  if (visibility === 'public') return 'Publik'
  if (visibility === 'private') return 'Privat'
  return visibility
}

// Pesan error Supabase mentah (bahasa Inggris, teknis) tidak pernah
// ditampilkan ke pengguna, selalu diganti pesan ramah berbahasa Indonesia.
function friendlyDbError(err: unknown): string {
  const msg = err instanceof Error ? err.message : ''
  if (/duplicate key|unique constraint/i.test(msg)) return 'Data yang sama sudah ada. Periksa kembali isianmu.'
  if (/row-level security|permission denied|not authorized/i.test(msg)) return 'Kamu tidak punya izin untuk melakukan tindakan ini.'
  if (/network|fetch failed|Failed to fetch/i.test(msg)) return 'Koneksi bermasalah. Periksa internetmu lalu coba lagi.'
  return 'Terjadi kesalahan. Silakan coba lagi.'
}

export default function ShowcasePage() {
  const { user, profile, loading: authLoading } = useAuth()
  const [films, setFilms] = useState<Film[] | null>(null)
  const [myFilms, setMyFilms] = useState<Film[]>([])
  // Nama penilai untuk film-film saya yang ditolak (011).
  const [reviewerNames, setReviewerNames] = useState<Map<string, string>>(new Map())
  // Antrean kurasi admin: film draft + publik yang menunggu dinilai.
  const [pending, setPending] = useState<Film[]>([])
  const [ownerNames, setOwnerNames] = useState<Map<string, string>>(new Map())
  const [rejectingId, setRejectingId] = useState<string | null>(null)
  const [rejectReason, setRejectReason] = useState('')
  const [rejectError, setRejectError] = useState<string | null>(null)
  const [brokenPosters, setBrokenPosters] = useState<Set<string>>(new Set())
  // B42: nama sekolah pemilik film (film_id → nama), hanya untuk film
  // yang show_school-nya dicentang.
  const [ownerSchools, setOwnerSchools] = useState<Map<string, string>>(new Map())
  // B59: kunci selama publikasi — klik ganda membuat film duplikat.
  const [publishing, setPublishing] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [desc, setDesc] = useState('')
  const [filmUrl, setFilmUrl] = useState('')
  const [visibility, setVisibility] = useState<'public' | 'private'>('public')
  const [showSchool, setShowSchool] = useState(false)
  // Poster film WAJIB milik anggota sendiri (Arif, 21 Nov 2026): ilustrasi
  // tidak dipakai untuk film. Poster diunggah ke bucket film-posters.
  const [posterFile, setPosterFile] = useState<File | null>(null)
  const [posterPreview, setPosterPreview] = useState<string | null>(null)
  const [posterError, setPosterError] = useState<string | null>(null)

  const isAdmin = profile?.role === 'admin'
  const smp = isSmpStudent(profile)

  async function load() {
    try {
      const { data, error: qErr } = await supabase
        .from('films')
        .select('*')
        .eq('status', 'published')
        .eq('visibility', 'public')
        .order('created_at', { ascending: false })
      if (qErr) {
        if (isMissingTableError(qErr)) setFilms(null)
        else throw qErr
        return
      }
      // Fase 4 SMP: karya jenjang SMP tidak tampil di etalase umum
      // SMA/SMK — etalasenya terpisah di /karya-smp (izin lengkap +
      // kurasi tetap ditegakkan RLS Fase 2). Kolom jenjang belum ada
      // (migrasi 093 belum diterapkan) = undefined, perilaku lama.
      setFilms(((data ?? []) as Film[]).filter((f) => f.jenjang !== 'smp'))
      // B42: nama sekolah pemilik untuk film yang show_school-nya
      // dicentang — profil dulu (school teks / school_id), lalu nama
      // sekolah referensi bila hanya school_id yang terisi.
      const withSchool = ((data ?? []) as Film[]).filter((f) => f.show_school && f.jenjang !== 'smp')
      if (withSchool.length > 0) {
        try {
          const ownerIds = [...new Set(withSchool.map((f) => f.owner_id))]
          const { data: profRows } = await supabase
            .from('public_profiles')
            .select('id,school,school_id')
            .in('id', ownerIds)
          const profMap = new Map(
            ((profRows ?? []) as { id: string; school: string | null; school_id: string | null }[]).map((p) => [p.id, p]),
          )
          const schoolIds = [
            ...new Set(
              [...profMap.values()].map((p) => p.school_id).filter((id): id is string => !!id),
            ),
          ]
          const schoolNames = new Map<string, string>()
          if (schoolIds.length > 0) {
            const { data: sRows } = await supabase.from('schools').select('id,name').in('id', schoolIds)
            for (const s of (sRows ?? []) as { id: string; name: string }[]) schoolNames.set(s.id, s.name)
          }
          const m = new Map<string, string>()
          for (const f of withSchool) {
            const pr = profMap.get(f.owner_id)
            const nm = pr?.school?.trim() || (pr?.school_id ? schoolNames.get(pr.school_id) : undefined)
            if (nm) m.set(f.id, nm)
          }
          setOwnerSchools(m)
        } catch {
          // Nama sekolah gagal dimuat: galeri tetap tampil tanpa nama sekolah.
          setOwnerSchools(new Map())
        }
      } else {
        setOwnerSchools(new Map())
      }
      // Film saya dan antrean admin independen: paralel. Nama penilai dan
      // nama pemilik antrean baru bisa dicari setelah kedua daftar ada,
      // jadi keduanya ikut paralel di batch kedua.
      const [mineRes, pendRes] = await Promise.all([
        user
          ? supabase.from('films').select('*').eq('owner_id', user.id).order('created_at', { ascending: false })
          : Promise.resolve({ data: null as Film[] | null }),
        isAdmin
          ? supabase
              .from('films')
              .select('*')
              .eq('status', 'draft')
              .order('created_at', { ascending: true })
          : Promise.resolve({ data: null as Film[] | null }),
      ])
      const mineRows = user ? ((mineRes.data ?? []) as Film[]) : []
      const pendRows = isAdmin ? ((pendRes.data ?? []) as Film[]) : []
      if (user) setMyFilms(mineRows)
      if (isAdmin) setPending(pendRows)
      else setPending([])
      const reviewerIds = [...new Set(mineRows.map((f) => f.reviewed_by).filter((v): v is string => !!v))]
      const [reviewerNamesRes, ownerNamesRes] = await Promise.all([
        user
          ? reviewerIds.length > 0
            ? fetchProfileNames(reviewerIds).catch(() => new Map<string, string>())
            : Promise.resolve(new Map<string, string>())
          : Promise.resolve(new Map<string, string>()),
        isAdmin
          ? fetchProfileNames(pendRows.map((f) => f.owner_id)).catch(() => new Map<string, string>())
          : Promise.resolve(new Map<string, string>()),
      ])
      if (user) setReviewerNames(reviewerNamesRes)
      if (isAdmin) setOwnerNames(ownerNamesRes)
    } catch {
      setError('Gagal memuat Etalase. Silakan muat ulang halaman.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, profile?.role])

  async function handlePublish(e: FormEvent) {
    e.preventDefault()
    if (!user || !title.trim() || publishing) return
    // Poster film WAJIB: anggota memakai poster mereka sendiri, bukan ilustrasi.
    if (!posterFile) {
      setPosterError('Unggah poster filmmu sendiri (gambar). Poster wajib diisi.')
      return
    }
    setPosterError(null)
    // B59: kunci selama proses — klik ganda membuat film duplikat.
    setPublishing(true)
    try {
    const posterUrl = await uploadToBucket(
      'film-posters',
      `${user.id}/${Date.now()}-${posterFile.name}`,
      posterFile,
    )
    if (!posterUrl) {
      setPosterError('Poster belum terunggah: bucket film-posters belum tersedia. Coba lagi nanti atau hubungi admin.')
      return
    }
    // Visibilitas yang dipilih anggota dihormati: film privat tetap privat
    // saat dikirim — antrean "Perlu Dinilai" admin menampilkan semua draft,
    // publik maupun privat, jadi film privat tetap sampai ke penilai.
    const { error: insErr } = await supabase.from('films').insert({
      title: title.trim(),
      description: desc.trim() || null,
      owner_id: user.id,
      film_url: filmUrl.trim() || null,
      poster_url: posterUrl,
      visibility: smp ? 'private' : visibility,
      show_school: smp ? false : showSchool,
      status: 'draft',
    })
    if (insErr) setNotice(friendlyDbError(insErr))
    else {
      setNotice(
        smp
          ? 'Karya tersimpan privat. Untuk tampil publik, buka karya ini lalu minta izin tampil orang tua/wali khusus karya tersebut.'
          : 'Film dikirim untuk dinilai admin. Setelah disetujui, film akan tampil di Etalase.',
      )
      setTitle('')
      setDesc('')
      setFilmUrl('')
      setPosterFile(null)
      if (posterPreview) URL.revokeObjectURL(posterPreview)
      setPosterPreview(null)
      await load()
    }
    } finally {
      setPublishing(false)
    }
  }

  function handlePosterChange(file: File | null) {
    if (!file) {
      setPosterFile(null)
      if (posterPreview) URL.revokeObjectURL(posterPreview)
      setPosterPreview(null)
      return
    }
    if (file.type.startsWith('image/') === false) {
      setPosterError('Poster harus berupa gambar (JPG, PNG, atau WebP).')
      return
    }
    // Tidak ada batas ukuran file: poster diunggah langsung ke Supabase
    // Storage, jadi foto besar pun diterima (Arif, 21 Nov 2026).
    setPosterError(null)
    setPosterFile(file)
    if (posterPreview) URL.revokeObjectURL(posterPreview)
    setPosterPreview(URL.createObjectURL(file))
  }

  // Kirim ulang film yang ditolak: status kembali 'draft', penilaian lama
  // (penilai, alasan, tanggal) dihapus, dan film masuk lagi ke antrean
  // "Perlu Dinilai" admin. Visibilitas TIDAK diubah: film privat tetap
  // privat (antren admin menampilkan semua draft, publik maupun privat).
  async function handleResubmit(film: Film) {
    if (!user) return
    const { error: updErr } = await supabase
      .from('films')
      .update({
        status: 'draft',
        reviewed_by: null,
        review_note: null,
        reviewed_at: null,
      })
      .eq('id', film.id)
    if (updErr) {
      setNotice(friendlyDbError(updErr))
      return
    }
    await logAudit('film.resubmitted', 'films', film.id, { title: film.title })
    setNotice(
      'Film dikirim ulang untuk dinilai admin. Status kembali menjadi draf dan menunggu penilaian.',
    )
    await load()
  }

  // Kurasi admin: setujui (published) atau tolak (status 'rejected'
  // beserta penilai, alasan, dan tanggal penilaian, 011). Film yang
  // ditolak keluar dari antrean dan tidak tampil di galeri publik;
  // pemilik melihat alasannya di "Film Saya". Alasan penolakan wajib
  // diisi. Persetujuan juga mencatat penilai dan tanggal seperti penolakan.
  async function decideFilm(film: Film, approve: boolean) {
    if (approve) {
      const { error: updErr } = await supabase
        .from('films')
        .update({
          status: 'published',
          reviewed_by: user?.id ?? null,
          reviewed_at: new Date().toISOString(),
          review_note: 'Disetujui',
        })
        .eq('id', film.id)
      if (updErr) {
        setNotice(friendlyDbError(updErr))
        return
      }
      await logAudit('film.approved', 'films', film.id, { title: film.title })
      setNotice(`Film "${film.title}" disetujui dan tampil di Etalase.`)
    } else {
      const reason = rejectReason.trim()
      if (!reason) {
        setRejectError('Tulis alasan penolakan terlebih dahulu.')
        return
      }
      const { error: updErr } = await supabase
        .from('films')
        .update({
          status: 'rejected',
          review_note: reason,
          reviewed_by: user?.id ?? null,
          reviewed_at: new Date().toISOString(),
        })
        .eq('id', film.id)
      if (updErr) {
        setNotice(friendlyDbError(updErr))
        return
      }
      await logAudit('film.rejected', 'films', film.id, { title: film.title, reason })
      setNotice(
        `Film "${film.title}" dinilai tidak layak tampil, pemilik dapat melihat alasannya di Film Saya.`,
      )
      setRejectingId(null)
      setRejectReason('')
      setRejectError(null)
    }
    await load()
  }

  if (loading || authLoading) return <div className="page"><p className="muted">Memuat Etalase…</p></div>
  if (error) return <div className="page"><p className="error-box">{error}</p></div>
  if (films === null) return <div className="page"><h1>Etalase</h1><MigrationNotice migration="006" /></div>

  return (
    <div className="page">
      <PageHeader
        icon="showcase"
        title="Etalase"
        subtitle={smp ? "Karya pelajar SMP hanya tampil publik dengan izin orang tua/wali per karya." : "Film karya pelajar dari seluruh Indonesia."}
      />
      {notice && <p className="notice-box">{notice}</p>}

      {isAdmin && (
        <section className="section" aria-label="Film perlu dinilai">
          <h2>Perlu Dinilai ({pending.length})</h2>
          <p className="muted">
            Film baru yang menunggu penilaian admin. Hanya film yang disetujui yang tampil di
            Etalase untuk siswa dan mentor.
          </p>
          {pending.length === 0 ? (
            <p className="empty">Tidak ada film yang menunggu penilaian.</p>
          ) : (
            <ul className="discussion-list">
              {pending.map((f) => (
                <li key={f.id} className="discussion-item">
                  <p className="discussion-meta">
                    Diajukan oleh {ownerNames.get(f.owner_id) ?? 'tidak diketahui'} · {fmtDate(f.created_at)}
                  </p>
                  <h3>
                    <Link to={`/showcase/${f.id}`}>{f.title}</Link>
                  </h3>
                  {f.description && <p>{f.description}</p>}
                  {!f.film_url && !f.trailer_url && (
                    <p>
                      <span style={{ display: 'inline-block', background: '#fff3cd', color: '#7a5b00', padding: '0.2rem 0.5rem', borderRadius: 6, fontSize: '0.85rem', fontWeight: 600 }}>
                        Tidak ada tautan film
                      </span>
                    </p>
                  )}
                  {f.film_url && (
                    <p>
                      <a href={f.film_url} target="_blank" rel="noreferrer">
                        Tonton film
                      </a>
                    </p>
                  )}
                  {rejectingId === f.id ? (
                    <form
                      className="form"
                      onSubmit={(e) => {
                        e.preventDefault()
                        void decideFilm(f, false)
                      }}
                    >
                      <label>
                        Alasan penolakan (wajib, akan dilihat oleh pemilik film)
                        <input
                          value={rejectReason}
                          onChange={(e) => {
                            setRejectReason(e.target.value)
                            if (rejectError) setRejectError(null)
                          }}
                          placeholder="Mis. kualitas video kurang, bukan karya sendiri…"
                        />
                      </label>
                      {rejectError && <p className="error-box">{rejectError}</p>}
                      <div className="form-actions">
                        <button type="submit" className="btn btn-primary btn-small">
                          Konfirmasi Tidak Layak
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-small"
                          onClick={() => {
                            setRejectingId(null)
                            setRejectReason('')
                            setRejectError(null)
                          }}
                        >
                          Batal
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div className="form-actions">
                      <button
                        type="button"
                        className="btn btn-primary btn-small"
                        onClick={() => void decideFilm(f, true)}
                      >
                        Layak Ditampilkan
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-small"
                        onClick={() => {
                          setRejectingId(f.id)
                          setRejectReason('')
                          setRejectError(null)
                        }}
                      >
                        Tidak Layak
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {films.length === 0 ? (
        <EmptyState message="Belum ada film yang dipublikasikan. Film yang lolos kurasi akan tampil di sini — publikasikan film pertamamu lewat formulir Publikasikan Film di bawah." />
      ) : (
        <ul className="course-list">
          {films.map((f) => {
            const showPoster = f.poster_url && !brokenPosters.has(f.id)
            return (
              <li key={f.id} className="course-card">
                <Link to={`/showcase/${f.id}`}>
                  {showPoster ? (
                    <img
                      src={f.poster_url ?? ''}
                      alt={`Poster ${f.title}`}
                      onError={() => setBrokenPosters((prev) => new Set(prev).add(f.id))}
                      style={{ width: '100%', display: 'block', aspectRatio: '16/9', objectFit: 'cover' }}
                    />
                  ) : (
                    // LB3: film tanpa poster (mis. seed lama) memakai
                    // placeholder poster yang layak — bukan blok warna
                    // polos dengan judul di dalamnya + judul ganda di bawah.
                    <img
                      src="./empty-state-cinema.webp"
                      alt={`Poster ${f.title} belum tersedia`}
                      style={{ width: '100%', display: 'block', aspectRatio: '16/9', objectFit: 'cover' }}
                    />
                  )}
                  <div className="course-card-body">
                    <h3 style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{f.title}</h3>
                    {ownerSchools.get(f.id) && (
                      <p className="muted" style={{ margin: '0 0 0.25rem' }}>{ownerSchools.get(f.id)}</p>
                    )}
                    <p style={{ display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{f.description ?? ''}</p>
                  </div>
                </Link>
              </li>
            )
          })}
        </ul>
      )}

      {user && (
        <section className="section">
          <h2>Publikasikan Film</h2>
          <form className="form" onSubmit={handlePublish}>
            <label>
              Judul film
              <input value={title} onChange={(e) => setTitle(e.target.value)} required />
            </label>
            <label>
              Deskripsi
              <textarea value={desc} onChange={(e) => setDesc(e.target.value)} rows={3} />
            </label>
            <label>
              Tautan film (YouTube / Vimeo)
              <input value={filmUrl} onChange={(e) => setFilmUrl(e.target.value)} placeholder="https://www.youtube.com/watch?v=…" />
            </label>
            {!filmUrl.trim() && (
              <p className="notice-box">
                Film tanpa tautan tidak bisa ditonton, admin hanya bisa menilai dari judul dan deskripsi.
              </p>
            )}
            <label>
              Poster film (wajib, poster filmmu sendiri)
              <input
                type="file"
                accept="image/*"
                onChange={(e) => handlePosterChange(e.target.files?.[0] ?? null)}
              />
            </label>
            {posterPreview && (
              <img
                src={posterPreview}
                alt="Pratinjau poster film"
                style={{ width: '100%', maxWidth: 320, borderRadius: 12 }}
              />
            )}
            {posterError && <p className="error-box">{posterError}</p>}
            {!posterFile && !posterError && (
              <p className="muted">
                Poster wajib diisi dengan poster film buatanmu sendiri (bukan ilustrasi).
              </p>
            )}
            {smp ? (
              <p className="notice-box">
                Karya pelajar SMP selalu mulai <strong>privat</strong>. Setelah tersimpan, buka
                karya tersebut untuk meminta izin tampil publik kepada orang tua/wali —
                izin berlaku per karya dan bisa ditarik kapan pun.
              </p>
            ) : (
              <label>
                Visibilitas
                <select value={visibility} onChange={(e) => setVisibility(e.target.value as 'public' | 'private')} style={{ fontFamily: 'inherit', padding: '0.65rem 0.8rem', borderRadius: 8, border: '1px solid var(--light-grey)' }}>
                  <option value="public">Publik, diajukan untuk tampil di Etalase</option>
                  <option value="private">Privat, hanya kamu (dan admin) yang melihat</option>
                </select>
              </label>
            )}
            {/* LB4: checkbox sekolah hanya bila pengguna benar-benar punya
                sekolah (mentor/admin tanpa sekolah tidak melihatnya). */}
            {!smp && (profile?.school?.trim() || profile?.school_id) && (
              <label style={{ flexDirection: 'row', alignItems: 'center', gap: '0.5rem' }}>
                <input type="checkbox" checked={showSchool} onChange={(e) => setShowSchool(e.target.checked)} />
                Tampilkan nama sekolah pada film ini
              </label>
            )}
            <button type="submit" className="btn btn-primary" disabled={publishing}>
              {publishing ? 'Mengirim…' : 'Kirim untuk Dinilai'}
            </button>
          </form>
          {myFilms.length > 0 && (
            <>
              <h3>Film Saya</h3>
              {/* P55: tiap film satu kartu dengan area status sendiri —
                  kotak penolakan tidak lagi bersarang di <li> daftar polos
                  sehingga barisnya tidak menjulang tanpa pemisah. */}
              <ul className="course-list">
                {myFilms.map((f) => (
                  <li key={f.id} className="course-card">
                    <div className="course-card-body">
                      <h3>
                        <Link to={`/showcase/${f.id}`}>{f.title}</Link>
                      </h3>
                      <p className="muted">
                        {filmStatusLabel(f.status)} · {visibilityLabel(f.visibility)}
                        {f.status === 'draft' ? ' · Menunggu penilaian admin' : ''}
                      </p>
                      {f.status === 'rejected' ? (
                        <p className="error-box" style={{ marginTop: '0.5rem' }}>
                          Film ini dinilai tidak layak tampil di Etalase.
                          {f.review_note ? (
                            <>
                              <br />
                              Alasan: {f.review_note}
                            </>
                          ) : null}
                          <br />
                          Dinilai oleh{' '}
                          {f.reviewed_by ? reviewerNames.get(f.reviewed_by) ?? 'admin' : 'admin'}
                          {f.reviewed_at ? ` · ${fmtDate(f.reviewed_at)}` : ''}
                        </p>
                      ) : null}
                      {f.status === 'rejected' ? (
                        <p>
                          <button
                            type="button"
                            className="btn btn-secondary btn-small"
                            onClick={() => void handleResubmit(f)}
                          >
                            Kirim ulang untuk dinilai
                          </button>
                        </p>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}
    </div>
  )
}
