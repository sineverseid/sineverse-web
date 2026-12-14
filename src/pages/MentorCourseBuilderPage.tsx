// SINEVERSE — Course Builder (tab Workspace mentor): pilih course yang
// kamu ampu untuk dibuka builder-nya (modul, lesson, tugas, kuis, ujian).
// Sama seperti artefak: Workspace mentor hanya punya 2 tab, Overview dan
// Course Builder; halaman ini adalah isi tab Course Builder.
// Catatan: halaman ini HANYA pemilih course. Penyusunan modul, lesson,
// tugas, kuis, dan ujian berlangsung di halaman detail builder
// (/mentor/course/:id), bukan di file ini — file ini tidak pernah
// memuatnya, jadi tidak ada fungsi builder yang diubah di sini.
import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { fetchCourses, invalidateCatalogCache, supabase } from '../lib/supabase'
import type { Course } from '../lib/types'
import PageHeader from '../components/PageHeader'
import WorkspaceNav from '../components/WorkspaceNav'
import { MENTOR_NAV } from '../lib/workspaceNav'
import EmptyState from '../components/EmptyState'
import Icon from '../components/icons'
import { friendlyError } from '../lib/friendlyError'

export default function MentorCourseBuilderPage() {
  const { user, profile } = useAuth()
  const [courses, setCourses] = useState<Course[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [draftTitle, setDraftTitle] = useState('')
  const [draftDesc, setDraftDesc] = useState('')
  const [draftJenjang, setDraftJenjang] = useState<'sma_smk' | 'smp'>('sma_smk')
  const [draftBusy, setDraftBusy] = useState(false)
  const [draftNotice, setDraftNotice] = useState<string | null>(null)

  useEffect(() => {
    if (!user) return
    const currentUser = user
    let cancelled = false
    fetchCourses()
      .then((all) => {
        if (cancelled) return
        const mine =
          profile?.role === 'admin'
            ? all
            : all.filter((c) => c.mentor_id === currentUser.id || c.is_co_teacher)
        setCourses(mine)
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(friendlyError(err, 'Gagal memuat kursus.'))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [user, profile?.role])

  if (loading) return <div className="page"><p className="muted">Memuat kursus…</p></div>
  if (error) return <div className="page"><p className="error-box">{error}</p></div>

  async function handleCreateDraft(e: FormEvent) {
    e.preventDefault()
    if (!user || !draftTitle.trim() || draftBusy) return
    setDraftBusy(true)
    setDraftNotice(null)
    try {
      // Draf mentor tidak pernah langsung tayang (migrasi 128): admin
      // yang menerbitkan setelah memeriksa mutu & jenjang.
      const { error: insErr } = await supabase.from('courses').insert({
        title: draftTitle.trim(),
        description: draftDesc.trim() || null,
        mentor_id: user.id,
        jenjang: draftJenjang === 'smp' ? ['smp'] : ['sma', 'smk'],
        is_published: false,
      })
      if (insErr) throw insErr
      invalidateCatalogCache()
      const all = await fetchCourses()
      setCourses(
        profile?.role === 'admin'
          ? all
          : all.filter((c) => c.mentor_id === user.id || c.is_co_teacher),
      )
      setDraftTitle('')
      setDraftDesc('')
      setDraftNotice('Draf kursus dibuat. Lengkapi modul & pelajaran, lalu minta admin menerbitkannya.')
    } catch (err) {
      setDraftNotice(friendlyError(err, 'Draf kursus gagal dibuat.', { context: true }))
    } finally {
      setDraftBusy(false)
    }
  }

  return (
    <div className="page">
      <PageHeader
        icon="academy"
        title="Penyusun Kursus"
        subtitle="Pilih kursus untuk menyusun modul, pelajaran, tugas, quiz, dan ujian."
      />
      <WorkspaceNav entries={MENTOR_NAV} />
      {profile?.role === 'mentor' && (
        <section className="section">
          <h2>Buat Draf Kursus Baru</h2>
          <p className="muted">
            Kursus baru lahir sebagai draf dan belum terlihat siswa. Admin menerbitkannya
            setelah memeriksa mutu dan jenjang; jalur/jenjang baru diputuskan Founder.
          </p>
          {draftNotice && <p className="notice-box">{draftNotice}</p>}
          <form className="form" onSubmit={handleCreateDraft}>
            <label>Judul kursus<input value={draftTitle} onChange={(e) => setDraftTitle(e.target.value)} required /></label>
            <label>Deskripsi<textarea value={draftDesc} onChange={(e) => setDraftDesc(e.target.value)} rows={2} /></label>
            <label>
              Jenjang
              <select value={draftJenjang} onChange={(e) => setDraftJenjang(e.target.value as 'sma_smk' | 'smp')}>
                <option value="sma_smk">SMA/SMK (Sineas Muda)</option>
                <option value="smp">SMP (Sineas Cilik)</option>
              </select>
            </label>
            <button type="submit" className="btn btn-primary" disabled={draftBusy}>
              {draftBusy ? 'Membuat draf…' : 'Buat Draf Kursus'}
            </button>
          </form>
        </section>
      )}
      {courses.length === 0 ? (
        <EmptyState message="Kamu belum mengampu kursus apa pun. Ajukan kursus tanpa mentor dari tab Ringkasan di Ruang Kerja Mentor." />
      ) : (
        <section className="section">
          <div className="dash-section-head">
            <h2>Kursus Saya</h2>
          </div>
          <ul className="course-list">
            {courses.map((c) => {
              const meta = [c.category, c.level].filter((v): v is string => Boolean(v)).join(' • ')
              return (
                <li key={c.id}>
                  <Link className="dash-course" to={`/mentor/course/${c.id}`}>
                    <span className="dash-course-cover">
                      {c.cover_url ? (
                        <img src={c.cover_url} alt="" />
                      ) : (
                        <Icon name="academy" size={40} />
                      )}
                    </span>
                    <span className="dash-course-body">
                      <h3>{c.title}</h3>
                      <p className="dash-course-meta">
                        {meta || 'Kursus'}
                        {c.is_published === false ? ' · DRAF — belum tayang, menunggu admin menerbitkan' : ''}
                      </p>
                      {c.description && <p className="dash-course-meta">{c.description}</p>}
                    </span>
                    <span className="dash-course-play">
                      <Icon name="play" size={20} />
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>
      )}
      <p>
        <Link to="/mentor" className="btn btn-ghost">← Kembali ke Ringkasan</Link>
      </p>
    </div>
  )
}
