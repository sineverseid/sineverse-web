// SINEVERSE, Detail film Showcase (006): embed YouTube/Vimeo, ulasan
// bintang 1–5 (satu per pengguna), ubah visibilitas/status oleh pemilik.
// Ulasan hanya untuk film yang sudah dipublikasikan dan publik, dan tidak
// untuk pemilik film sendiri. Film draft/ditolak hanya bisa dilihat
// pemilik dan admin, pengunjung lain hanya melihat penjelasan.
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import MigrationNotice from '../components/MigrationNotice'
import { useAuth } from '../context/AuthContext'
import { fmtDate, isMissingTableError, videoEmbed } from '../lib/guarded'
import { fetchProfileNames, logAudit, supabase } from '../lib/supabase'
import type { Film, FilmReview } from '../lib/types'
import {
  consentStatusLabel,
  fetchFilmConsent,
  isSmpStudent,
  requestParentConsent,
} from '../lib/childSafety'
import type { GuardianInput, ParentConsent } from '../lib/childSafety'
import { reportContent } from '../lib/moderation'
import { friendlyError } from '../lib/friendlyError'
import { listFounderPicks, toggleFounderPick } from '../lib/founder'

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

// Tautan eksternal hanya dirender sebagai tombol bila URL-nya valid
// (http/https); kalau tidak, tampil sebagai teks biasa.
function isSafeHttpUrl(url: string): boolean {
  return /^https?:\/\//i.test(url.trim())
}

// Pesan error Supabase mentah (bahasa Inggris, teknis) tidak pernah
// ditampilkan ke pengguna, selalu diganti pesan ramah berbahasa Indonesia.
function friendlyDbError(err: unknown): string {
  return friendlyError(err, 'Terjadi kesalahan. Silakan coba lagi.')
}

export default function FilmDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { user, profile } = useAuth()
  const [film, setFilm] = useState<Film | null>(null)
  const [missing, setMissing] = useState(false)
  const [reviews, setReviews] = useState<FilmReview[]>([])
  const [names, setNames] = useState<Map<string, string>>(new Map())
  // Nama penilai bila film ini ditolak admin (011).
  const [reviewerName, setReviewerName] = useState<string | null>(null)
  // B42: nama sekolah pemilik (hanya ditampilkan bila show_school dicentang).
  const [ownerSchool, setOwnerSchool] = useState<string | null>(null)
  const [posterBroken, setPosterBroken] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  // P46: kegagalan memuat ulasan ditampilkan sebagai error, bukan "Belum ada ulasan".
  const [reviewsError, setReviewsError] = useState<string | null>(null)
  const [rating, setRating] = useState(5)
  const [body, setBody] = useState('')
  // Fase 2 SMP: izin tampil publik per karya + laporan karya.
  const [filmConsent, setFilmConsent] = useState<ParentConsent | null | 'belum_aktif'>(null)
  const [guardian, setGuardian] = useState<GuardianInput>({ name: '', relation: '', email: '', phone: '' })
  const [allChildren, setAllChildren] = useState(false)
  const [consentBusy, setConsentBusy] = useState(false)
  const [reportReason, setReportReason] = useState('')
  const [reportOpen, setReportOpen] = useState(false)
  // Pilihan Founder untuk film ini (catatan boleh kosong).
  const [founderPick, setFounderPick] = useState<{ picked: boolean; note: string | null }>({
    picked: false, note: null,
  })
  const [pickBusy, setPickBusy] = useState(false)

  useEffect(() => {
    if (!id) return
    let alive = true
    listFounderPicks()
      .then((v: unknown) => {
        if (!alive || !Array.isArray(v)) return
        for (const row of v) {
          if (row === id) { setFounderPick({ picked: true, note: null }); return }
          if (row && typeof row === 'object') {
            const r = row as Record<string, unknown>
            const fid = typeof r.film_id === 'string' ? r.film_id
              : typeof r.filmId === 'string' ? r.filmId
              : typeof r.id === 'string' ? r.id : null
            if (fid === id) {
              setFounderPick({
                picked: true,
                note: typeof r.note === 'string' && r.note.trim() ? r.note.trim() : null,
              })
              return
            }
          }
        }
      })
      .catch(() => undefined)
    return () => { alive = false }
  }, [id])

  async function loadReviews(filmId: string) {
    const { data, error: revErr } = await supabase.from('film_reviews').select('*').eq('film_id', filmId).order('created_at', { ascending: false })
    if (revErr) {
      setReviewsError('Ulasan gagal dimuat. Coba muat ulang halaman ini.')
      return
    }
    setReviewsError(null)
    const rows = (data ?? []) as FilmReview[]
    setReviews(rows)
    // Nama pemberi ulasan gagal dimuat tidak boleh merusak halaman film.
    try {
      setNames(await fetchProfileNames(rows.map((r) => r.user_id)))
    } catch {
      setNames(new Map())
    }
  }

  useEffect(() => {
    if (!id) return
    const filmId = id
    let cancelled = false
    async function load() {
      try {
        // Film dan daftar ulasannya independen (keduanya hanya butuh
        // filmId) — dimuat paralel, bukan film dulu baru ulasan.
        const { data, error: qErr } = await supabase
          .from('films')
          .select('*')
          .eq('id', filmId)
          .maybeSingle()
        // Karya Sineas Cilik tidak punya ulasan/rating bintang
        // (audit 19 Des 2026): ulasan tidak dimuat sama sekali.
        const isSmpFilm = (data as Film | null)?.jenjang === 'smp'
        const { data: revData, error: revErr } = isSmpFilm
          ? { data: [], error: null }
          : await supabase
              .from('film_reviews')
              .select('*')
              .eq('film_id', filmId)
              .order('created_at', { ascending: false })
        if (qErr) {
          if (isMissingTableError(qErr)) {
            setMissing(true)
            return
          }
          throw qErr
        }
        if (cancelled) return
        setFilm(data as Film | null)
        if (data) {
          const f = data as Film
          const rows = (revData ?? []) as FilmReview[]
          setReviews(rows)
          // P46: error query ulasan dicatat — jangan tampil "Belum ada ulasan".
          setReviewsError(revErr ? 'Ulasan gagal dimuat. Coba muat ulang halaman ini.' : null)
          // B42: nama sekolah pemilik bila show_school dicentang.
          if (f.show_school) {
            try {
              const { data: profRow } = await supabase
                .from('public_profiles')
                .select('school,school_id')
                .eq('id', f.owner_id)
                .maybeSingle()
              const pr = profRow as { school: string | null; school_id: string | null } | null
              let nm = pr?.school?.trim() || null
              if (!nm && pr?.school_id) {
                const { data: sRow } = await supabase
                  .from('schools')
                  .select('name')
                  .eq('id', pr.school_id)
                  .maybeSingle()
                nm = (sRow as { name: string } | null)?.name ?? null
              }
              if (!cancelled) setOwnerSchool(nm)
            } catch {
              if (!cancelled) setOwnerSchool(null)
            }
          }
          // Nama penilai (bila ditolak) dan nama pemberi ulasan independen
          // satu sama lain — dimuat paralel.
          const [reviewerNames, reviewNames] = await Promise.all([
            f.reviewed_by
              ? fetchProfileNames([f.reviewed_by]).catch(() => new Map<string, string>())
              : Promise.resolve(new Map<string, string>()),
            fetchProfileNames(rows.map((r) => r.user_id)).catch(() => new Map<string, string>()),
          ])
          if (cancelled) return
          // Nama penilai gagal dimuat tidak boleh merusak halaman film.
          if (f.reviewed_by) {
            // Nama mentor/admin tidak ditampilkan pada karya anak.
            setReviewerName(
              f.jenjang === 'smp'
                ? 'Mentor Sineas'
                : (reviewerNames.get(f.reviewed_by) ?? 'Admin'),
            )
          }
          setNames(reviewNames)
        }
      } catch {
        if (!cancelled) setError('Gagal memuat film. Silakan muat ulang halaman.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [id])

  // Status izin tampil pemilik dimuat terpisah: auth bisa selesai
  // setelah film termuat, jadi effect ini menunggu user + film siap
  // (sebelumnya ikut effect [id] dan bisa tidak pernah termuat).
  useEffect(() => {
    if (!film || !user || film.owner_id !== user.id) return
    let cancelled = false
    fetchFilmConsent(film.id)
      .then((result) => {
        if (!cancelled) setFilmConsent(result)
      })
      .catch(() => {
        if (!cancelled) setFilmConsent(null)
      })
    return () => {
      cancelled = true
    }
  }, [film, user])

  if (loading) return <div className="page"><p className="muted">Memuat film…</p></div>
  if (error) return <div className="page"><p className="error-box">{error}</p></div>
  if (missing) return <div className="page"><h1>Etalase</h1><MigrationNotice migration="006" /></div>
  if (!film) return <div className="page"><p className="empty">Film tidak ditemukan atau tidak bisa diakses.</p><Link to="/showcase">Kembali ke Etalase</Link></div>

  const currentFilm = film
  const isOwner = user?.id === film.owner_id
  const isAdmin = profile?.role === 'admin'
  const isFounder = profile?.role === 'founder'

  async function handleTogglePick() {
    if (!isFounder || pickBusy) return
    setPickBusy(true)
    try {
      const res: unknown = await toggleFounderPick(currentFilm.id)
      if (res && typeof res === 'object' && 'error' in res && (res as { error: unknown }).error) {
        throw (res as { error: unknown }).error
      }
      let nowPicked: boolean | null = null
      if (typeof res === 'boolean') nowPicked = res
      else if (res && typeof res === 'object') {
        const r = res as Record<string, unknown>
        if (typeof r.picked === 'boolean') nowPicked = r.picked
        else if (typeof r.is_picked === 'boolean') nowPicked = r.is_picked
      }
      const picked = nowPicked ?? !founderPick.picked
      setFounderPick((cur) => ({ picked, note: picked ? cur.note : null }))
      setNotice(picked
        ? `"${currentFilm.title}" kini Pilihan Founder.`
        : `"${currentFilm.title}" dihapus dari Pilihan Founder.`)
    } catch (err) {
      setNotice(friendlyDbError(err))
    } finally {
      setPickBusy(false)
    }
  }
  const myReview = reviews.find((r) => r.user_id === user?.id)
  const avg = reviews.length > 0 ? reviews.reduce((a, r) => a + r.rating, 0) / reviews.length : null
  const embed = film.film_url ? videoEmbed(film.film_url) : null
  // Formulir ulasan hanya untuk film yang sudah dipublikasikan dan publik,
  // pengunjung yang login, dan bukan pemilik film sendiri.
  const canReview = film.status === 'published' && film.visibility === 'public' && !!user && !isOwner && !isFounder && !isSmpStudent(profile) && film.jenjang !== 'smp'

  // Pengunjung (bukan pemilik/admin) yang membuka film draft/ditolak lewat
  // tautan langsung hanya melihat penjelasan, bukan isi film.
  if ((currentFilm.status !== 'published' || currentFilm.visibility !== 'public') && !isOwner && !isAdmin && !isFounder) {
    return (
      <div className="page">
        <Link to="/showcase" className="back-link">← Etalase</Link>
        {/* B43: judul film privat/draf tidak boleh bocor ke non-pemilik. */}
        <h1>Film tidak tersedia</h1>
        <p className="notice-box">
          Film ini masih draf atau belum layak tampil. Hanya pemilik dan admin yang bisa melihatnya.
        </p>
      </div>
    )
  }

  async function handleReview(e: FormEvent) {
    e.preventDefault()
    if (!user) return
    const { error: insErr } = await supabase.from('film_reviews').insert({
      film_id: currentFilm.id,
      user_id: user.id,
      rating,
      body: body.trim() || null,
    })
    if (insErr) setNotice(friendlyDbError(insErr))
    else {
      setNotice('Ulasan terkirim.')
      setBody('')
      await loadReviews(currentFilm.id)
    }
  }

  // Kirim ulang film yang ditolak: status kembali 'draft', penilaian lama
  // dihapus, dan film masuk lagi ke antrean "Perlu Dinilai" admin.
  // Visibilitas TIDAK diubah: film privat tetap privat (antren admin
  // menampilkan semua draft, publik maupun privat).
  async function handleResubmit() {
    if (!user) return
    const { error: updErr } = await supabase
      .from('films')
      .update({
        status: 'draft',
        reviewed_by: null,
        review_note: null,
        reviewed_at: null,
      })
      .eq('id', currentFilm.id)
    if (updErr) {
      setNotice(friendlyDbError(updErr))
      return
    }
    await logAudit('film.resubmitted', 'films', currentFilm.id, { title: currentFilm.title })
    setNotice(
      'Film dikirim ulang untuk dinilai admin. Status kembali menjadi draf dan menunggu penilaian.',
    )
    setFilm({ ...currentFilm, status: 'draft', reviewed_by: null, review_note: null, reviewed_at: null })
  }

  async function handleVisibility() {
    const next = currentFilm.visibility === 'public' ? 'private' : 'public'
    if (
      next === 'public' &&
      isSmpStudent(profile) &&
      !(filmConsent && filmConsent !== 'belum_aktif' && filmConsent.status === 'disetujui')
    ) {
      setNotice('Karya siswa SMP hanya bisa publik setelah izin tampil orang tua/wali untuk karya ini disetujui.')
      return
    }
    // Menyembunyikan film yang sudah tampil di galeri publik butuh konfirmasi.
    if (next === 'private' && currentFilm.status === 'published') {
      if (!window.confirm('Film akan disembunyikan dari galeri publik. Lanjutkan?')) return
    }
    const { error: updErr } = await supabase.from('films').update({ visibility: next }).eq('id', currentFilm.id)
    if (updErr) setNotice(friendlyDbError(updErr))
    else {
      setFilm({ ...currentFilm, visibility: next })
      setNotice(`Visibilitas diubah menjadi ${next === 'public' ? 'publik' : 'privat'}.`)
    }
  }

  async function handleRequestFilmConsent(e: FormEvent) {
    e.preventDefault()
    if (!user || consentBusy) return
    if (!allChildren) {
      setNotice('Centang pernyataan semua anak yang muncul sudah berizin dulu.')
      return
    }
    setConsentBusy(true)
    try {
      const result = await requestParentConsent({
        studentId: user.id,
        studentEmail: profile?.email,
        scope: 'tampil_publik',
        guardian,
        filmId: currentFilm.id,
        allChildrenConsented: allChildren,
      })
      setNotice(
        result.emailOk
          ? `Tautan izin tampil terkirim ke ${guardian.email.trim()}. Karya tampil publik setelah orang tua/wali menyetujui dan admin mengkurasi.`
          : result.emailError,
      )
      setFilmConsent(await fetchFilmConsent(currentFilm.id))
    } catch (err) {
      setNotice(friendlyError(err, 'Permintaan izin tampil gagal. Coba lagi.'))
    } finally {
      setConsentBusy(false)
    }
  }

  async function handleReportFilm(e: FormEvent) {
    e.preventDefault()
    if (!reportReason.trim()) return
    try {
      await reportContent('film', currentFilm.id, reportReason.trim())
      setNotice('Laporan terkirim. Mentor moderator/admin akan meninjau karya ini.')
      setReportOpen(false)
      setReportReason('')
    } catch {
      setNotice('Laporan gagal terkirim. Coba lagi nanti.')
    }
  }

  return (
    <div className="page">
      <Link to="/showcase" className="back-link">← Etalase</Link>
      <h1>{currentFilm.title}</h1>
      {founderPick.picked && (
        <p style={{ margin: '0 0 .5rem' }}>
          <span style={{
            display: 'inline-block', background: '#172438', color: '#A3E6C4',
            padding: '.28rem .7rem', borderRadius: 999, fontSize: '.8rem', fontWeight: 800,
          }}>
            ★ Pilihan Founder
          </span>
          {founderPick.note && (
            <span style={{ display: 'block', marginTop: '.45rem', color: '#16865E', fontWeight: 700 }}>
              “{founderPick.note}” — Arif Hidayat, Founder SINEVERSE
            </span>
          )}
        </p>
      )}
      {isFounder && currentFilm.status === 'published' && currentFilm.visibility === 'public' && (
        <p>
          <button
            type="button"
            className={founderPick.picked ? 'btn btn-ghost btn-small' : 'btn btn-primary btn-small'}
            disabled={pickBusy}
            aria-pressed={founderPick.picked}
            onClick={() => void handleTogglePick()}
          >
            {pickBusy
              ? 'Memproses…'
              : founderPick.picked ? 'Hapus dari Pilihan Founder' : '★ Jadikan Pilihan Founder'}
          </button>
        </p>
      )}
      <p className="muted">
        {currentFilm.description ?? ''} · {filmStatusLabel(currentFilm.status)} · {visibilityLabel(currentFilm.visibility)}
        {ownerSchool ? ` · ${ownerSchool}` : ''}
        {currentFilm.jenjang === 'smp'
          ? ''
          : avg !== null
            ? ` · Rata-rata ulasan: ${avg.toFixed(1)} / 5 (${reviews.length} ulasan)`
            : ' · Belum ada ulasan'}
      </p>
      {currentFilm.status === 'rejected' && (isOwner || isAdmin) ? (
        <p className="error-box">
          Film ini dinilai tidak layak tampil di Etalase.
          {currentFilm.review_note ? (
            <>
              <br />
              Alasan: {currentFilm.review_note}
            </>
          ) : null}
          <br />
          Dinilai oleh {reviewerName ?? 'Admin'}
          {currentFilm.reviewed_at ? ` · ${fmtDate(currentFilm.reviewed_at)}` : ''}
        </p>
      ) : null}
      {isOwner && currentFilm.status === 'rejected' && (
        <p>
          <button type="button" className="btn btn-primary btn-small" onClick={() => void handleResubmit()}>
            Kirim ulang untuk dinilai
          </button>
        </p>
      )}
      {currentFilm.poster_url && !posterBroken ? (
        <img
          src={currentFilm.poster_url}
          alt={`Poster ${currentFilm.title}`}
          onError={() => setPosterBroken(true)}
          style={{ width: '100%', borderRadius: 12, marginBottom: '1rem' }}
        />
      ) : (
        // LB3: tanpa poster, placeholder poster yang layak — bukan blok
        // warna polos dengan judul di dalamnya.
        <img
          src="./empty-state-cinema.webp"
          alt={`Poster ${currentFilm.title} belum tersedia`}
          style={{ width: '100%', borderRadius: 12, marginBottom: '1rem', aspectRatio: '16/9', objectFit: 'cover' }}
        />
      )}
      {embed && embed.kind !== 'link' && embed.embedUrl ? (
        <div className="video-wrap">
          <iframe src={embed.embedUrl} title={`Film: ${currentFilm.title}`} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen />
        </div>
      ) : currentFilm.film_url ? (
        isSafeHttpUrl(currentFilm.film_url) ? (
          <p><a href={currentFilm.film_url} target="_blank" rel="noreferrer" className="btn btn-secondary">Tonton Film (tautan eksternal)</a></p>
        ) : (
          <p className="muted">Tautan film: {currentFilm.film_url}</p>
        )
      ) : (
        <p className="empty">Belum ada tautan film untuk karya ini.</p>
      )}
      {currentFilm.trailer_url && (
        isSafeHttpUrl(currentFilm.trailer_url) ? (
          <p><a href={currentFilm.trailer_url} target="_blank" rel="noreferrer">Tonton Trailer</a></p>
        ) : (
          <p className="muted">Tautan trailer: {currentFilm.trailer_url}</p>
        )
      )}
      {(isOwner || isAdmin) && (
        <p>
          <button type="button" className="btn btn-ghost btn-small" onClick={handleVisibility}>
            Ubah ke {currentFilm.visibility === 'public' ? 'Privat' : 'Publik'}
          </button>
        </p>
      )}
      {(isOwner || isAdmin) && currentFilm.status === 'rejected' && (
        <p className="muted">
          Mengubah visibilitas tidak mengubah status ditolak film ini. Kirim ulang film agar dinilai lagi oleh admin.
        </p>
      )}
      {notice && <p className="notice-box">{notice}</p>}

      {isOwner && isSmpStudent(profile) && (
        <section className="section">
          <h2>Izin Tampil Publik Karya Ini</h2>
          {filmConsent === 'belum_aktif' ? (
            <p className="notice-box">Izin tampil belum aktif. Karya tetap privat — coba lagi nanti.</p>
          ) : filmConsent ? (
            <p className="notice-box">
              Status izin tampil: <strong>{consentStatusLabel(filmConsent.status)}</strong> ·
              orang tua/wali {filmConsent.guardian_name} ({filmConsent.guardian_email}).
              {filmConsent.status === 'disetujui'
                ? ' Kamu bisa mengubah visibilitas ke publik; kurasi admin tetap berlaku.'
                : ' Karya belum bisa tampil publik sebelum izin disetujui.'}
            </p>
          ) : (
            <p>Karya ini privat. Minta izin tampil publik kepada orang tua/wali khusus karya ini.</p>
          )}
          {filmConsent !== 'belum_aktif' &&
            !(filmConsent && filmConsent.status === 'disetujui') && (
              <form className="form" onSubmit={handleRequestFilmConsent}>
                <label>
                  Nama orang tua/wali
                  <input value={guardian.name} onChange={(e) => setGuardian({ ...guardian, name: e.target.value })} required maxLength={120} />
                </label>
                <label>
                  Hubungan dengan kamu
                  <select value={guardian.relation} onChange={(e) => setGuardian({ ...guardian, relation: e.target.value })} required>
                    <option value="" disabled>Pilih hubungan</option>
                    <option value="Ayah">Ayah</option>
                    <option value="Ibu">Ibu</option>
                    <option value="Wali">Wali</option>
                    <option value="Kakek/Nenek">Kakek/Nenek</option>
                    <option value="Lainnya">Lainnya</option>
                  </select>
                </label>
                <label>
                  Email orang tua/wali
                  <input type="email" value={guardian.email} onChange={(e) => setGuardian({ ...guardian, email: e.target.value })} required maxLength={160} />
                </label>
                <label>
                  Nomor HP orang tua/wali (opsional)
                  <input value={guardian.phone} onChange={(e) => setGuardian({ ...guardian, phone: e.target.value })} maxLength={30} />
                </label>
                <label className="checkbox-item">
                  <input type="checkbox" checked={allChildren} onChange={(e) => setAllChildren(e.target.checked)} required />
                  <span>
                    Saya menyatakan semua anak yang muncul atau terdengar di karya ini sudah
                    berizin dari orang tua/wali masing-masing untuk ditayangkan publik.
                  </span>
                </label>
                <button type="submit" className="btn btn-primary" disabled={consentBusy}>
                  {consentBusy ? 'Mengirim…' : 'Kirim Tautan Izin Tampil'}
                </button>
              </form>
            )}
        </section>
      )}

      {user && !isOwner && !isFounder && (
        <section className="section">
          {!reportOpen ? (
            <button type="button" className="btn btn-ghost btn-small" onClick={() => setReportOpen(true)}>
              Laporkan Karya Ini
            </button>
          ) : (
            <form className="form" onSubmit={handleReportFilm}>
              <label>
                Alasan laporan
                <textarea value={reportReason} onChange={(e) => setReportReason(e.target.value)} rows={3} required maxLength={1000} placeholder="Jelaskan yang tidak aman/tidak pantas dari karya ini." />
              </label>
              <p style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                <button type="submit" className="btn btn-primary btn-small">Kirim Laporan</button>
                <button type="button" className="btn btn-ghost btn-small" onClick={() => setReportOpen(false)}>Batal</button>
              </p>
            </form>
          )}
        </section>
      )}

      {currentFilm.jenjang !== 'smp' && (
      <section className="section">
        <h2>Ulasan</h2>
        {reviewsError ? (
          <p className="error-box">{reviewsError}</p>
        ) : reviews.length === 0 ? (
          <p className="empty">Belum ada ulasan. Jadilah yang pertama memberi ulasan.</p>
        ) : (
          <ul className="discussion-list">
            {reviews.map((r) => (
              <li key={r.id} className="discussion-item">
                <p className="discussion-meta">
                  {names.get(r.user_id) ?? 'Anggota'} · {fmtDate(r.created_at)} · {r.rating} / 5
                </p>
                {r.body && <p>{r.body}</p>}
              </li>
            ))}
          </ul>
        )}
        {canReview && !myReview && (
          <form className="form" onSubmit={handleReview}>
            <label>
              Rating (1 sampai 5)
              <select value={rating} onChange={(e) => setRating(Number(e.target.value))} style={{ fontFamily: 'inherit', padding: '0.65rem 0.8rem', borderRadius: 8, border: '1px solid var(--light-grey)' }}>
                {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} bintang</option>)}
              </select>
            </label>
            <label>
              Ulasan (opsional)
              <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={3} placeholder="Apa yang kamu suka dari film ini?" />
            </label>
            <button type="submit" className="btn btn-primary">Kirim Ulasan</button>
          </form>
        )}
        {canReview && myReview && <p className="muted">Kamu sudah memberi ulasan untuk film ini ({myReview.rating} / 5). Satu ulasan per pengguna.</p>}
      </section>
      )}
    </div>
  )
}
