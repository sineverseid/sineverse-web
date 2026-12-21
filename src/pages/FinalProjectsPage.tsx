// SINEVERSE — Final Project (Tahap 5, migrasi 016): daftar + pendaftaran.
// "Proyek Saya" = proyek yang saya miliki atau ikuti sebagai anggota tim;
// "Proyek yang Dipublikasikan" = proyek berstatus published (terbaca semua
// anggota). Pendaftaran terkunci sampai sertifikat 10 kursus Sineas
// Muda terbit (keputusan Arif 21 Des 2026, migrasi 185); sebelum itu
// halaman menampilkan progres "x dari 10 kursus selesai" tanpa
// formulir. Server menolak pendaftaran dini (trigger + policy).
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import PageHeader from '../components/PageHeader'
import { useAuth } from '../context/AuthContext'
import { fmtDate } from '../lib/guarded'
import {
  FINAL_PROJECT_STATUS_LABEL,
  SUBMISSION_PATH_LABEL,
  createFinalProject,
  fetchMentoredFinalProjects,
  fetchMyCompletedCourseCount,
  fetchMyFinalProjects,
  fetchPublishedFinalProjects,
  fetchSubmittedFinalProjects,
  uploadCreditProof,
} from '../lib/finalProjects'
import type { FinalProject, FinalProjectSubmissionPath } from '../lib/finalProjects'
import { fetchProfileNames, logAudit, supabase } from '../lib/supabase'
import { isSmpStudent } from '../lib/childSafety'

interface MentorOption {
  id: string
  name: string | null
}

export default function FinalProjectsPage() {
  const { user, profile } = useAuth()
  const navigate = useNavigate()
  const [mine, setMine] = useState<FinalProject[]>([])
  const [published, setPublished] = useState<FinalProject[]>([])
  const [completedCount, setCompletedCount] = useState<number | null>(null)
  const [mentors, setMentors] = useState<MentorOption[]>([])
  // K14: mentor/admin tidak mendaftar sebagai siswa — mereka me-review.
  const isReviewer = profile?.role === 'mentor' || profile?.role === 'admin'
  // Sineas Cilik (SMP) tidak memakai Proyek Akhir Sineas Muda — film
  // solo mereka di /proyek-smp. SmpConsentGate sudah menutup rute ini;
  // penjaga di sini supaya halaman tidak memuat/menampilkan apa pun
  // bila gerbang berubah.
  const isSmp = isSmpStudent(profile)
  const [review, setReview] = useState<FinalProject[]>([])
  const [ownerNames, setOwnerNames] = useState<Map<string, string>>(new Map())
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [mentorId, setMentorId] = useState('')
  const [submissionPath, setSubmissionPath] = useState<FinalProjectSubmissionPath>('mandiri_rumah')
  const [filmUrl, setFilmUrl] = useState('')
  const [processNote, setProcessNote] = useState('')
  const [creditFile, setCreditFile] = useState<File | null>(null)
  const [creditTimestamp, setCreditTimestamp] = useState('')
  const [creating, setCreating] = useState(false)

  useEffect(() => {
    if (isSmpStudent(profile)) {
      setLoading(false)
      return
    }
    // B38: proyek yang dipublikasikan dimuat untuk SEMUA pengunjung,
    // termasuk yang logout — sebelumnya `if (!user)` langsung return
    // sehingga daftar published selalu kosong untuk tamu.
    if (!user) {
      let cancelled = false
      void (async () => {
        try {
          setPublished(await fetchPublishedFinalProjects())
        } catch {
          if (!cancelled) setError('Gagal memuat Proyek Akhir. Coba lagi.')
        } finally {
          if (!cancelled) setLoading(false)
        }
      })()
      return () => {
        cancelled = true
      }
    }
    const reviewer = profile?.role === 'mentor' || profile?.role === 'admin'
    let cancelled = false
    void (async () => {
      try {
        const [my, pub, extra] = await Promise.all([
          fetchMyFinalProjects(user.id),
          fetchPublishedFinalProjects(),
          reviewer
            ? (async () => {
                const list = profile?.role === 'admin'
                  ? await fetchSubmittedFinalProjects()
                  : await fetchMentoredFinalProjects(user.id)
                const names = await fetchProfileNames(list.map((p) => p.owner_id)).catch(() => new Map<string, string>())
                return { list, names, count: null as number | null, mentors: [] as MentorOption[] }
              })()
            : (async () => {
                const [count, mentorRows] = await Promise.all([
                  fetchMyCompletedCourseCount(user.id),
                  supabase.from('public_profiles').select('id,name').eq('role', 'mentor').order('name'),
                ])
                return {
                  list: [] as FinalProject[],
                  names: new Map<string, string>(),
                  count,
                  mentors: (mentorRows.error ? [] : (mentorRows.data ?? [])) as MentorOption[],
                }
              })(),
        ])
        if (cancelled) return
        setMine(my)
        setPublished(pub)
        setReview(extra.list)
        setOwnerNames(extra.names)
        setCompletedCount(extra.count)
        setMentors(extra.mentors)
      } catch {
        if (!cancelled) setError('Gagal memuat Proyek Akhir. Coba lagi.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [user, profile?.role, profile?.jenjang])

  async function handleCreate(e: FormEvent) {
    e.preventDefault()
    if (!user || !title.trim() || creating) return
    // K14: mentor/admin tidak mendaftarkan Final Project sebagai siswa.
    if (profile?.role === 'mentor' || profile?.role === 'admin') {
      setNotice('Mentor dan admin tidak mendaftarkan Proyek Akhir sebagai siswa.')
      return
    }
    if ((completedCount ?? 0) < 10) {
      setNotice('Proyek Akhir kelulusan masih terkunci. Selesaikan dulu 10 kursus Sineas Muda sampai sertifikatnya terbit.')
      return
    }
    if (activeProject) {
      setNotice('Kamu sudah punya satu Proyek Akhir aktif. Selesaikan proyek itu dulu; proyek baru hanya bisa dibuat bila proyek sebelumnya ditolak.')
      return
    }
    if (submissionPath === 'karya_sudah_dibuat' && creditFile && !creditFile.type.startsWith('image/')) {
      setNotice('Bukti credit title harus berupa gambar (screenshot).')
      return
    }
    setCreating(true)
    setNotice(null)
    try {
      const project = await createFinalProject({
        title: title.trim(),
        description: description.trim() || null,
        ownerId: user.id,
        mentorId: mentorId || null,
        submissionPath,
        filmUrl: filmUrl.trim() || null,
        processNote: submissionPath === 'mandiri_rumah' ? processNote.trim() || null : null,
        creditTimestamp: submissionPath === 'karya_sudah_dibuat' ? creditTimestamp.trim() || null : null,
      })
      if (submissionPath === 'karya_sudah_dibuat' && creditFile) {
        const ok = await uploadCreditProof(project.id, creditFile).catch(() => false)
        if (!ok) {
          setNotice('Proyek terdaftar, tetapi bukti credit title belum terunggah. Unggah lagi di halaman proyek sebelum mengirim untuk dinilai.')
        }
      }
      await logAudit('final_project.created', 'final_projects', project.id, {
        title: project.title,
      })
      navigate(`/proyek-akhir/${project.id}`)
    } catch (err) {
      const msg = err instanceof Error ? err.message : ''
      setNotice(
        msg.includes('satu Proyek Akhir aktif') || msg.includes('masih terkunci')
          ? msg
          : 'Gagal mendaftarkan Proyek Akhir. Coba lagi.',
      )
    } finally {
      setCreating(false)
    }
  }

  // P53: proyek sendiri tidak tampil dua kali — "Proyek yang
  // Dipublikasikan" hanya berisi proyek orang lain (proyek sendiri, baik
  // sebagai pemilik maupun anggota tim, sudah ada di "Proyek Saya").
  const myIds = new Set(mine.map((p) => p.id))
  // Hanya 1 Proyek Akhir aktif (audit 22 Des 2026, migrasi 211):
  // proyek baru hanya bila proyek sebelumnya ditolak.
  const activeProject = mine.find((p) =>
    ['draft', 'in_progress', 'submitted', 'under_review', 'revision', 'approved', 'published']
      .includes(p.status),
  ) ?? null
  const publishedOthers = published.filter((p) => !myIds.has(p.id))
  // P54: potong deskripsi panjang seperti DeadlinesPage (~120 karakter).
  const snippet = (d: string) => (d.length > 120 ? `${d.slice(0, 120).trimEnd()}…` : d)

  if (isSmp) {
    return (
      <div className="page">
        <h1>Halaman ini tertutup</h1>
        <p className="notice-box">
          Ini untuk Sineas Muda. Film pertamamu dibuat di rumah lewat menu Proyek.
        </p>
        <p>
          <Link to="/proyek-smp" className="btn btn-primary">
            Ke Proyek Saya
          </Link>
        </p>
      </div>
    )
  }
  if (loading) return <div className="page"><p className="muted">Memuat Proyek Akhir…</p></div>
  if (error) return <div className="page"><p className="error-box">{error}</p></div>

  return (
    <div className="page">
      <PageHeader
        icon="project"
        title="Proyek Akhir"
        subtitle="Film kelulusan setelah 10 kursus. Buat sendiri di rumah, atau ajukan karya yang sudah kamu buat."
      />
      {notice && <p className="notice-box">{notice}</p>}

      {isReviewer ? (
        <section className="section">
          <h2>{profile?.role === 'admin' ? 'Proyek untuk Direview' : 'Proyek yang Kamu Dampingi'}</h2>
          <p className="muted">
            {profile?.role === 'admin'
              ? 'Proyek siswa yang menunggu penilaian.'
              : 'Siswa yang memilihmu sebagai pendamping.'}
          </p>
          {review.length === 0 ? (
            <p className="empty">Belum ada proyek untuk direview.</p>
          ) : (
            <ul>
              {review.map((p) => (
                <li key={p.id}>
                  <Link to={`/proyek-akhir/${p.id}`}>{p.title}</Link>
                  {' · '}{FINAL_PROJECT_STATUS_LABEL[p.status]}
                  {p.submission_path ? <span className="muted"> · {SUBMISSION_PATH_LABEL[p.submission_path]}</span> : null}
                  {ownerNames.get(p.owner_id) ? <span className="muted"> · {ownerNames.get(p.owner_id)}</span> : null}
                  {p.description ? <span className="muted"> — {snippet(p.description)}</span> : null}
                  <span className="muted"> · {fmtDate(p.created_at)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : (
        !user ? (
        <p className="notice-box">
          <Link to="/login">Masuk</Link> untuk daftar dan melihat proyekmu.
        </p>
      ) : profile?.role === 'founder' ? (
        <p className="notice-box">Founder hanya memantau.</p>
      ) : (
      <>
      <p className="notice-box">
        {completedCount === null
          ? 'Progres kursus belum bisa dimuat.'
          : `${completedCount} dari 10 kursus selesai.`}
        {(completedCount ?? 0) >= 10
          ? ' Sepuluh kursus selesai — Proyek Akhir kelulusan terbuka. Sertifikat kelulusan terbit setelah Proyek Akhir selesai/dinilai dan direview Founder.'
          : ' Proyek Akhir kelulusan terbuka setelah sertifikat 10 kursus Sineas Muda terbit. Sertifikat kelulusan juga mensyaratkan Proyek Akhir selesai/dinilai.'}
      </p>

      {(completedCount ?? 0) < 10 ? (
      <section className="section" aria-label="Proyek Akhir terkunci">
        <h2>Daftarkan Proyek Akhir</h2>
        <p className="empty">
          Terkunci — selesaikan 10 kursus Sineas Muda dulu. Nanti kamu bisa
          memilih: membuat film sendiri di rumah, atau mengajukan karya yang
          sudah kamu buat (misalnya bersama teman ekskul) dengan bukti namamu
          di credit title.
        </p>
      </section>
      ) : activeProject ? (
      <section className="section" aria-label="Proyek Akhir aktif">
        <h2>Daftarkan Proyek Akhir</h2>
        <p className="empty">
          Kamu sudah punya satu Proyek Akhir aktif:{' '}
          <Link to={`/proyek-akhir/${activeProject.id}`}>{activeProject.title}</Link>
          {' '}({FINAL_PROJECT_STATUS_LABEL[activeProject.status]}). Selesaikan
          proyek itu dulu; proyek baru hanya bisa dibuat bila proyek
          sebelumnya ditolak. Sertifikat kelulusan terbit setelah Proyek
          Akhir selesai/dinilai dan direview Founder.
        </p>
      </section>
      ) : (
      <section className="section">
        <h2>Daftarkan Proyek Akhir</h2>
        <p className="muted">
          Pilih satu jalur: <strong>Mandiri di rumah</strong> — film buatanmu
          sendiri, cukup kamera HP, subjek bebas. Atau{' '}
          <strong>Karya yang sudah dibuat</strong> — misalnya film tema sekolah
          atau bersama teman ekskul, dengan bukti namamu di credit title.
        </p>
        <form className="form" onSubmit={handleCreate}>
          <label>
            Judul film
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              placeholder="Mis. Senja di Ujung Rel"
            />
          </label>
          <label>
            Deskripsi
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              placeholder="Premis atau gambaran singkat film…"
            />
          </label>
          <fieldset>
            <legend>Jalur film kelulusan</legend>
            <label className="checkbox-item">
              <input
                type="radio"
                name="submission-path"
                checked={submissionPath === 'mandiri_rumah'}
                onChange={() => setSubmissionPath('mandiri_rumah')}
              />{' '}
              Mandiri di rumah
            </label>
            <label className="checkbox-item">
              <input
                type="radio"
                name="submission-path"
                checked={submissionPath === 'karya_sudah_dibuat'}
                onChange={() => setSubmissionPath('karya_sudah_dibuat')}
              />{' '}
              Karya yang sudah dibuat
            </label>
          </fieldset>
          <label>
            Tautan film
            <input
              value={filmUrl}
              onChange={(e) => setFilmUrl(e.target.value)}
              placeholder="Link YouTube, Drive, atau lainnya (boleh diisi nanti)"
            />
          </label>
          {submissionPath === 'mandiri_rumah' ? (
            <label>
              Keterangan proses mandiri
              <textarea
                value={processNote}
                onChange={(e) => setProcessNote(e.target.value)}
                rows={3}
                placeholder="Singkat saja: kamu syuting dan edit sendiri di rumah pakai apa, subjeknya apa…"
              />
            </label>
          ) : (
            <>
              <label>
                Bukti credit title (screenshot yang memuat namamu)
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setCreditFile(e.target.files?.[0] ?? null)}
                />
              </label>
              <label>
                Credit title muncul di menit ke- (opsional)
                <input
                  value={creditTimestamp}
                  onChange={(e) => setCreditTimestamp(e.target.value)}
                  placeholder="Mis. 04:35"
                />
              </label>
            </>
          )}
          <label>
            Mentor pendamping (opsional)
            <select
              value={mentorId}
              onChange={(e) => setMentorId(e.target.value)}
              style={{ fontFamily: 'inherit', padding: '0.65rem 0.8rem', borderRadius: 8, border: '1px solid var(--light-grey)' }}
            >
              <option value="">Belum ada mentor</option>
              {mentors.map((m) => (
                <option key={m.id} value={m.id}>{m.name ?? 'Mentor'}</option>
              ))}
            </select>
          </label>
          <button type="submit" className="btn btn-primary" disabled={creating}>
            {creating ? 'Mendaftarkan…' : 'Daftarkan Proyek'}
          </button>
        </form>
      </section>
      )}
      </>
      ))}

      {user && (
      <section className="section">
        <h2>Proyek Saya ({mine.length})</h2>
        {mine.length === 0 ? (
          <p className="empty">{(completedCount ?? 0) >= 10 || isReviewer ? 'Belum ada proyek. Daftarkan di atas.' : 'Belum ada proyek.'}</p>
        ) : (
          <ul>
            {mine.map((p) => (
              <li key={p.id}>
                <Link to={`/proyek-akhir/${p.id}`}>{p.title}</Link>
                {' · '}{FINAL_PROJECT_STATUS_LABEL[p.status]}
                {p.description ? <span className="muted"> — {snippet(p.description)}</span> : null}
                <span className="muted"> · {fmtDate(p.created_at)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
      )}

      <section className="section">
        <h2>Proyek yang Dipublikasikan ({publishedOthers.length})</h2>
        {publishedOthers.length === 0 ? (
          <p className="empty">Belum ada proyek yang dipublikasikan.</p>
        ) : (
          <ul>
            {publishedOthers.map((p) => (
              <li key={p.id}>
                <Link to={`/proyek-akhir/${p.id}`}>{p.title}</Link>
                {' · '}{FINAL_PROJECT_STATUS_LABEL[p.status]}
                {p.description ? <span className="muted"> — {snippet(p.description)}</span> : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
