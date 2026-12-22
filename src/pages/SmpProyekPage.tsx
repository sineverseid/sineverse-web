// SINEVERSE — halaman Proyek Film Solo siswa SMP (Fase 4).
//
// Keputusan Founder 18 Des 2026: proyek akhir Sineas Cilik adalah
// film solo 1–3 menit yang dibuat sendiri di rumah (Modul 5,
// Pertemuan 10–12), tanpa melibatkan siswa lain. Halaman ini memakai
// mekanisme yang sudah ada: tahapan dan tenggat dari tugas kursus
// SMP, jurnal proses dari pengumpulan tugas Modul 5, dan catatan
// proyek akhir (final_projects) bila sudah tercatat. Benda Wajib
// angkatan dan izin tampil keluarga adalah gerbang sebelum film
// tayang di Etalase SMP; kredit nama depan saja. Tanpa chat proyek
// dan tanpa DM 1-1; masukan teman lewat showcase termoderasi.
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import PageHeader from '../components/PageHeader'
import { useAuth } from '../context/AuthContext'
import { isSmpStudent } from '../lib/childSafety'
import { fetchMyFinalProjects, fetchProjectTasks } from '../lib/finalProjects'
import type { FinalProject, FinalProjectTask } from '../lib/finalProjects'
import { fmtDateOnly } from '../lib/guarded'
import { fetchSmpBendaWajib, loadSmpHomeData } from '../lib/smpStudent'
import type { SmpBendaWajib, SmpCourseProgress } from '../lib/smpStudent'

const STAGE_HINT: Record<number, string> = {
  10: 'Rencana film soloku: ide, naskah, Benda Wajib (sendok), jadwal syuting di rumah.',
  11: 'Hari syuting di rumah. Minta izin keluarga yang tampil, jaga keselamatan.',
  12: 'Edit final, kredit nama depan saja. Kumpul film + jurnal, lalu masukan baik di Etalase SMP.',
}

function stageStatus(submitted: boolean, locked: boolean): string {
  if (submitted) return 'Sudah terkumpul'
  if (locked) return 'Belum terbuka'
  return 'Sedang dikerjakan'
}

export default function SmpProyekPage() {
  const { user, profile } = useAuth()
  const smp = isSmpStudent(profile)
  const [progress, setProgress] = useState<SmpCourseProgress | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [projects, setProjects] = useState<FinalProject[]>([])
  const [tasks, setTasks] = useState<Map<string, FinalProjectTask[]>>(new Map())
  const [error, setError] = useState<string | null>(null)
  const [bendaWajib, setBendaWajib] = useState<SmpBendaWajib | null>(null)

  useEffect(() => {
    if (!user || !smp) return
    let cancelled = false
    async function load() {
      try {
        const [home, myProjects] = await Promise.all([
          loadSmpHomeData(user!.id),
          fetchMyFinalProjects(user!.id).catch(() => [] as FinalProject[]),
        ])
        if (cancelled) return
        setProgress(home.progress[0] ?? null)
        if (home.progress[0]) {
          fetchSmpBendaWajib(home.progress[0].course.id)
            .then((row) => { if (!cancelled) setBendaWajib(row) })
            .catch(() => undefined)
        }
        setProjects(myProjects)
        if (myProjects.length > 0) {
          const taskLists = await Promise.all(
            myProjects.map((p) =>
              fetchProjectTasks(p.id).catch(() => [] as FinalProjectTask[]),
            ),
          )
          if (cancelled) return
          setTasks(new Map(myProjects.map((p, i) => [p.id, taskLists[i]])))
        }
      } catch {
        if (!cancelled) setError('Data proyek belum bisa dimuat. Coba muat ulang halaman ini.')
      } finally {
        if (!cancelled) setLoaded(true)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [user, smp])

  if (!smp) {
    return (
      <div className="page">
        <PageHeader icon="project" title="Proyek Siswa SMP" />
        <p className="notice-box">
          Khusus siswa SMP.
        </p>
        <p>
          <Link to="/proyek" className="btn btn-primary">
            Ke Proyek
          </Link>
        </p>
      </div>
    )
  }

  const module5 = progress?.lessonStates.filter((s) => s.module.order_index === 5) ?? []
  const module5Started = module5.some((s) => !s.locked)
  const journalSubmissions = (progress?.submissions ?? []).filter((s) => !s.is_draft).filter((s) =>
    module5.some((stage) => stage.assignments.some((a) => a.id === s.assignment_id)),
  )
  const deadlines = module5
    .flatMap((stage) =>
      stage.assignments
        .filter((a) => a.due_date)
        .map((a) => ({ stage, assignment: a })),
    )
    .sort((a, b) =>
      String(a.assignment.due_date).localeCompare(String(b.assignment.due_date)),
    )

  return (
    <div className="page smp-page">
      <PageHeader
        icon="project"
        title="Proyek Film Solo"
        subtitle="Film pendek 1–3 menit, dibuat sendiri di rumah pakai HP."
      />
      {error && <p className="error-box">{error}</p>}
      {!loaded && !error ? <p className="muted">Memuat proyekmu…</p> : null}
      {loaded && progress && !module5Started ? (
        <section className="smp-card" aria-label="Proyek Film Solo terkunci">
          <h2>Masih terkunci</h2>
          <p>Terbuka di Modul 5. Selesaikan pertemuan sebelumnya dulu, ya.</p>
          <p>
            <Link to="/akademi" className="btn btn-primary">
              Lanjut Belajar
            </Link>
          </p>
        </section>
      ) : null}

      {(!loaded || !progress || module5Started) && (<>
      <section className="smp-card" aria-label="Film solo saya">
        <h2>Film Solo Saya</h2>
        <p>
          Kamu membuat film ini sendiri di rumah: menulis cerita, menyutradarai, memegang
          kamera HP, dan mengedit. Pemainnya boleh kamu sendiri, anggota keluarga, atau
          benda di sekitarmu. Tidak perlu mencari kelompok dan tidak ada ketemuan dengan
          siswa lain.
        </p>
        <ul className="smp-task-list">
          <li>
            <strong>Benda Wajib:</strong>{' '}
            {bendaWajib
              ? bendaWajib.catatan?.trim()
                ? `${bendaWajib.benda} — ${bendaWajib.catatan.trim()}`
                : `${bendaWajib.benda} — masukkan benda ini secara wajar ke dalam film solomu.`
              : 'belum diumumkan. Mentor mengumumkannya di awal Modul 5; belum ada pengumuman tercatat, jadi belum ada benda yang harus kamu siapkan.'}
          </li>
          <li>
            <strong>Izin keluarga:</strong> minta izin orang tua/wali dan keluarga yang
            tampil sebelum syuting. Film hanya tayang di Etalase SMP setelah izin tercatat.
          </li>
          <li>
            <strong>Kredit nama depan saja:</strong> tanpa nama belakang dan tanpa nama
            sekolah.
          </li>
          <li>
            <strong>Masukan teman:</strong> setelah tayang, teman memberi masukan yang baik
            di showcase termoderasi. Tanpa DM 1-1.
          </li>
        </ul>
        {projects.length === 0 ? (
          <p className="muted">
            Rencana film solomu belum tercatat di sistem. Ikuti tahapan Modul 5 di bawah,
            mulai dari Pertemuan 10.
          </p>
        ) : (
          projects.map((p) => (
            <div key={p.id} className="smp-group">
              <h3>{p.title}</h3>
              {p.description?.trim() ? <p>{p.description.trim()}</p> : null}
              {(tasks.get(p.id) ?? []).length > 0 && (
                <>
                  <p>
                    <strong>Daftar kerja:</strong>
                  </p>
                  <ul className="smp-task-list">
                    {(tasks.get(p.id) ?? []).map((task) => (
                      <li key={task.id}>
                        {task.status === 'done' ? '✓ ' : task.status === 'doing' ? '… ' : '○ '}
                        {task.title}
                        {task.due_date ? (
                          <span className="muted"> · Tenggat {fmtDateOnly(task.due_date)}</span>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          ))
        )}
      </section>

      <section className="smp-card" aria-label="Tahapan Modul 5">
        <h2>Tahapan Produksi (Modul 5)</h2>
        {!progress ? (
          <p>Mulai kursus SMP dulu.</p>
        ) : module5.length === 0 ? (
          <p>Belum tersedia. Tanya mentor.</p>
        ) : (
          <ol className="smp-stage-list">
            {module5.map((stage) => (
              <li key={stage.lesson.id}>
                <div>
                  <strong>
                    Pertemuan {stage.meetingNumber} — {stage.lesson.title}
                  </strong>
                  <p>{STAGE_HINT[stage.meetingNumber] ?? ''}</p>
                  <p>
                    <span
                      className={`smp-status-chip ${
                        stage.submitted
                          ? 'smp-status-tampil'
                          : stage.locked
                            ? 'smp-status-privat'
                            : 'smp-status-menunggu'
                      }`}
                    >
                      {stageStatus(stage.submitted, stage.locked)}
                    </span>
                  </p>
                </div>
                {!stage.locked && (
                  <Link to={`/lesson/${stage.lesson.id}`} className="btn btn-secondary">
                    Buka Pertemuan
                  </Link>
                )}
              </li>
            ))}
          </ol>
        )}
      </section>

      <section className="smp-card" aria-label="Jurnal proses">
        <h2>Jurnal Proses</h2>
        <p>Catatan proses: rencana, kendala, refleksi. Cantumkan bantuan AI &amp; sumber musik.</p>
        {journalSubmissions.length === 0 ? (
          <p className="muted">Belum ada jurnal terkumpul.</p>
        ) : (
          <ul className="smp-journal-list">
            {journalSubmissions.map((s) => {
              const stage = module5.find((st) =>
                st.assignments.some((a) => a.id === s.assignment_id),
              )
              return (
                <li key={s.id}>
                  <strong>
                    {stage
                      ? `Pertemuan ${stage.meetingNumber} — ${stage.lesson.title}`
                      : 'Jurnal terkumpul'}
                  </strong>
                  <span className="muted"> · {fmtDateOnly(s.submitted_at)}</span>
                  {s.content?.trim() ? (
                    <p>
                      {s.content.trim().length > 280
                        ? `${s.content.trim().slice(0, 280)}…`
                        : s.content.trim()}
                    </p>
                  ) : (
                    <p className="muted">Jurnal terkumpul sebagai berkas.</p>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <section className="smp-card" aria-label="Tenggat proyek">
        <h2>Tenggat</h2>
        {deadlines.length === 0 ? (
          <p className="muted">Belum ada tenggat.</p>
        ) : (
          <ul className="smp-task-list">
            {deadlines.map(({ stage, assignment }) => (
              <li key={assignment.id}>
                <strong>{fmtDateOnly(assignment.due_date)}</strong> — {assignment.title}{' '}
                <span className="muted">(Pertemuan {stage.meetingNumber})</span>
              </li>
            ))}
          </ul>
        )}
      </section>
      </>)}
    </div>
  )
}
