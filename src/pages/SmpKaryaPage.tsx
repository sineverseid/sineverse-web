// SINEVERSE — halaman Karya siswa SMP (Fase 4 tampilan siswa SMP).
//
// Dua bagian: "Karyaku" (karya sendiri + karya kelompok dari proyek
// akhir yang diikuti, dengan status izin tampil berlapis Fase 2 yang
// terlihat jelas: privat / menunggu izin / izin lengkap menunggu
// kurasi / tampil publik) dan "Etalase SMP" (terpisah dari etalase
// umum SMA/SMK; hanya karya SMP yang izin publiknya lengkap dan
// sudah dikurasi — penegakan server di RLS Fase 2, penanda jenjang
// karya di migrasi 093). Karya baru selalu mulai privat; izin tampil
// diminta per karya di halaman detail karya. Nama sekolah tidak
// ditampilkan untuk karya SMP.
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import EmptyState from '../components/EmptyState'
import PageHeader from '../components/PageHeader'
import { useAuth } from '../context/AuthContext'
import { fetchFilmConsent, isSmpStudent } from '../lib/childSafety'
import type { ParentConsent } from '../lib/childSafety'
import { fetchMyFinalProjects } from '../lib/finalProjects'
import { isMissingColumnError, isMissingTableError } from '../lib/guarded'
import { smpFilmDisplayStatus } from '../lib/smpStudent'
import { fetchProfileNames, supabase, uploadToBucket } from '../lib/supabase'
import type { Film } from '../lib/types'

type Tab = 'karyaku' | 'etalase'

interface KaryaItem {
  film: Film
  groupTitle: string | null
  consent: ParentConsent | null | 'belum_aktif'
}

function FilmCard({
  film,
  statusLabel,
  statusHint,
  tone,
  ownerName,
}: {
  film: Film
  statusLabel?: string
  statusHint?: string
  tone?: string
  ownerName?: string | null
}) {
  const [posterBroken, setPosterBroken] = useState(false)
  return (
    <article className="smp-film-card">
      {film.poster_url && !posterBroken ? (
        <img
          src={film.poster_url}
          alt={`Poster ${film.title}`}
          loading="lazy"
          onError={() => setPosterBroken(true)}
        />
      ) : (
        <div className="smp-film-poster-empty" aria-hidden="true">
          Poster menyusul
        </div>
      )}
      <div className="smp-film-body">
        <h3>{film.title}</h3>
        {ownerName ? <p className="muted">Karya {ownerName}</p> : null}
        {film.description?.trim() ? <p>{film.description.trim()}</p> : null}
        {statusLabel ? (
          <p>
            <span className={`smp-status-chip smp-status-${tone ?? 'privat'}`}>
              {statusLabel}
            </span>
          </p>
        ) : null}
        {statusHint ? <p className="muted">{statusHint}</p> : null}
        <p>
          <Link to={`/showcase/${film.id}`} className="btn btn-secondary">
            Buka Karya
          </Link>
        </p>
      </div>
    </article>
  )
}

export default function SmpKaryaPage() {
  const { user, profile } = useAuth()
  const smp = isSmpStudent(profile)
  const [tab, setTab] = useState<Tab>('karyaku')
  const [mine, setMine] = useState<KaryaItem[] | null>(null)
  const [etalase, setEtalase] = useState<Film[] | null>(null)
  const [ownerNames, setOwnerNames] = useState<Map<string, string>>(new Map())
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [title, setTitle] = useState('')
  const [desc, setDesc] = useState('')
  const [filmUrl, setFilmUrl] = useState('')
  const [posterFile, setPosterFile] = useState<File | null>(null)
  const [posterError, setPosterError] = useState<string | null>(null)

  async function load() {
    if (!user) return
    try {
      const [mineRes, projects] = await Promise.all([
        supabase
          .from('films')
          .select('*')
          .eq('owner_id', user.id)
          .order('created_at', { ascending: false }),
        fetchMyFinalProjects(user.id).catch(() => []),
      ])
      if (mineRes.error) {
        if (isMissingTableError(mineRes.error)) {
          setMine([])
          setEtalase([])
          return
        }
        throw mineRes.error
      }
      const myFilms = (mineRes.data ?? []) as Film[]
      const myIds = new Set(myFilms.map((f) => f.id))

      // Karya kelompok: film yang terhubung ke proyek akhir yang saya
      // ikuti sebagai anggota, di luar karya milik sendiri.
      const groupFilmProjects = projects.filter(
        (p) => p.film_id && !myIds.has(p.film_id),
      )
      let groupFilms: Film[] = []
      if (groupFilmProjects.length > 0) {
        const { data } = await supabase
          .from('films')
          .select('*')
          .in(
            'id',
            groupFilmProjects.map((p) => p.film_id as string),
          )
        groupFilms = (data ?? []) as Film[]
      }
      const groupTitleByFilm = new Map(
        groupFilmProjects.map((p) => [p.film_id as string, p.title]),
      )

      const items: KaryaItem[] = await Promise.all(
        [
          ...myFilms.map((film) => ({ film, groupTitle: null as string | null })),
          ...groupFilms.map((film) => ({
            film,
            groupTitle: groupTitleByFilm.get(film.id) ?? 'Proyek kelompok',
          })),
        ].map(async (item) => ({
          ...item,
          consent: await fetchFilmConsent(item.film.id).catch(
            () => null as ParentConsent | null,
          ),
        })),
      )
      setMine(items)

      // Etalase SMP: hanya karya jenjang SMP terbit + publik. Kolom
      // jenjang karya (migrasi 093) belum ada = etalase kosong jujur,
      // bukan etalase umum SMA/SMK.
      let etalaseRows: Film[] = []
      const etalaseRes = await supabase
        .from('films')
        .select('*')
        .eq('status', 'published')
        .eq('visibility', 'public')
        .eq('jenjang', 'smp')
        .order('created_at', { ascending: false })
      if (etalaseRes.error) {
        if (!isMissingColumnError(etalaseRes.error) && !isMissingTableError(etalaseRes.error)) {
          throw etalaseRes.error
        }
        etalaseRows = []
      } else {
        etalaseRows = ((etalaseRes.data ?? []) as Film[]).filter((f) => !f.is_hidden)
      }
      setEtalase(etalaseRows)
      if (etalaseRows.length > 0) {
        setOwnerNames(
          await fetchProfileNames(etalaseRows.map((f) => f.owner_id)).catch(
            () => new Map<string, string>(),
          ),
        )
      }
    } catch {
      setError('Karya belum bisa dimuat. Coba muat ulang halaman ini.')
    }
  }

  useEffect(() => {
    if (smp) void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, smp])

  async function handleSave(e: FormEvent) {
    e.preventDefault()
    if (!user || !title.trim() || saving) return
    if (!posterFile) {
      setPosterError('Unggah poster karyamu sendiri (gambar). Poster wajib diisi.')
      return
    }
    if (!posterFile.type.startsWith('image/')) {
      setPosterError('Poster harus berupa gambar (JPG, PNG, atau WebP).')
      return
    }
    setPosterError(null)
    setSaving(true)
    try {
      const posterUrl = await uploadToBucket(
        'film-posters',
        `${user.id}/${Date.now()}-${posterFile.name}`,
        posterFile,
      )
      if (!posterUrl) {
        setPosterError('Poster belum terunggah. Coba lagi nanti atau tanyakan ke mentor moderator.')
        return
      }
      // Karya SMP selalu mulai privat dan tanpa nama sekolah (Fase 2).
      // Penanda jenjang karya diisi trigger server (migrasi 093).
      const { error: insErr } = await supabase.from('films').insert({
        title: title.trim(),
        description: desc.trim() || null,
        owner_id: user.id,
        film_url: filmUrl.trim() || null,
        poster_url: posterUrl,
        visibility: 'private',
        show_school: false,
        status: 'draft',
      })
      if (insErr) {
        setNotice('Karya belum tersimpan. Coba lagi, atau tanyakan ke mentor moderator.')
        return
      }
      setNotice(
        'Karya tersimpan privat. Untuk tampil di Etalase SMP, buka karya ini lalu minta izin tampil orang tua/wali khusus karya tersebut.',
      )
      setTitle('')
      setDesc('')
      setFilmUrl('')
      setPosterFile(null)
      await load()
    } finally {
      setSaving(false)
    }
  }

  if (!smp) {
    return (
      <div className="page">
        <PageHeader icon="showcase" title="Karya Siswa SMP" />
        <p className="notice-box">
          Halaman ini khusus siswa jenjang SMP. Etalase umum ada di halaman Etalase.
        </p>
        <p>
          <Link to="/showcase" className="btn btn-primary">
            Ke Etalase
          </Link>
        </p>
      </div>
    )
  }

  return (
    <div className="page smp-page">
      <PageHeader
        icon="showcase"
        title="Karya"
        subtitle="Karyamu tersimpan aman dan privat. Tampil publik hanya dengan izin orang tua/wali dan kurasi."
      />
      {error && <p className="error-box">{error}</p>}
      {notice && <p className="notice-box">{notice}</p>}

      <div className="pill-tabs" role="tablist" aria-label="Bagian karya">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'karyaku'}
          className={`pill-tab ${tab === 'karyaku' ? 'active' : ''}`}
          onClick={() => setTab('karyaku')}
        >
          Karyaku
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'etalase'}
          className={`pill-tab ${tab === 'etalase' ? 'active' : ''}`}
          onClick={() => setTab('etalase')}
        >
          Etalase SMP
        </button>
      </div>

      {tab === 'karyaku' ? (
        <>
          {mine === null && !error ? (
            <p className="muted">Memuat karyamu…</p>
          ) : mine && mine.length === 0 ? (
            <EmptyState message="Belum ada karya. Film pendek kelompokmu di akhir kursus akan jadi karya pertamamu. Kamu juga bisa menyimpan karya latihanmu lewat formulir di bawah." />
          ) : (
            <div className="smp-film-grid">
              {(mine ?? []).map(({ film, groupTitle, consent }) => {
                const status = smpFilmDisplayStatus(film, consent)
                return (
                  <FilmCard
                    key={film.id}
                    film={film}
                    statusLabel={
                      groupTitle ? `Karya kelompok · ${status.label}` : status.label
                    }
                    statusHint={status.hint}
                    tone={status.tone}
                  />
                )
              })}
            </div>
          )}

          <section className="smp-card" aria-label="Simpan karya baru">
            <h2>Simpan Karya Baru</h2>
            <p>
              Karya baru selalu tersimpan <strong>privat</strong> dulu. Setelah tersimpan,
              buka karyanya untuk meminta izin tampil publik ke orang tua/wali — izin itu
              khusus untuk karya tersebut, dan semua anak yang muncul atau terdengar di film
              harus sudah berizin.
            </p>
            <form className="form" onSubmit={(e) => void handleSave(e)}>
              <label>
                Judul karya
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                  maxLength={160}
                  placeholder="Mis. Pagi di Kantin Sekolah"
                />
              </label>
              <label>
                Cerita singkat karyamu
                <textarea
                  value={desc}
                  onChange={(e) => setDesc(e.target.value)}
                  rows={3}
                  maxLength={1000}
                  placeholder="Film ini bercerita tentang…"
                />
              </label>
              <label>
                Tautan film (bila sudah diunggah mentor moderator)
                <input
                  value={filmUrl}
                  onChange={(e) => setFilmUrl(e.target.value)}
                  maxLength={500}
                  placeholder="https://…"
                />
              </label>
              <label>
                Poster karya (gambar buatan kelompokmu sendiri)
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setPosterFile(e.target.files?.[0] ?? null)}
                />
              </label>
              {posterError && <p className="error-box">{posterError}</p>}
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Menyimpan…' : 'Simpan Karya (Privat)'}
              </button>
            </form>
          </section>
        </>
      ) : (
        <>
          <p className="muted">
            Etalase ini khusus karya siswa SMP yang izin tampilnya lengkap dan sudah dikurasi.
            Karya siswa SMA/SMK ada di etalase mereka sendiri.
          </p>
          {etalase === null && !error ? (
            <p className="muted">Memuat Etalase SMP…</p>
          ) : etalase && etalase.length === 0 ? (
            <EmptyState message="Etalase SMP masih kosong. Belum ada karya SMP yang tampil publik. Karya pertama bisa jadi milik kelompokmu — selesaikan filmnya, minta izin orang tua/wali, lalu tunggu kurasi." />
          ) : (
            <div className="smp-film-grid">
              {(etalase ?? []).map((film) => (
                <FilmCard
                  key={film.id}
                  film={film}
                  ownerName={ownerNames.get(film.owner_id) ?? null}
                />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}
