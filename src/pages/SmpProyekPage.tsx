// SINEVERSE — halaman Proyek kelompok siswa SMP (Fase 4).
//
// Proyek film pendek kelompok Modul 5 (Pertemuan 10–12) memakai
// mekanisme yang sudah ada sejauh mungkin: tahapan dan tenggat dari
// tugas kursus SMP, jurnal proses dari pengumpulan tugas Modul 5,
// dan kelompok dari proyek akhir (final_projects + anggota) bila
// sudah dibentuk. Bila kelompok belum tercatat di sistem, halaman
// menjelaskan kelompok dibentuk bersama mentor moderator di kelas —
// tidak mengarang anggota. Tanpa chat proyek (tertutup untuk SMP,
// Fase 2); diskusi lewat komunitas pelajar SMP.
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import PageHeader from '../components/PageHeader'
import { useAuth } from '../context/AuthContext'
import { isSmpStudent } from '../lib/childSafety'
import {
  fetchMyFinalProjects,
  fetchProjectMembers,
  fetchProjectTasks,
} from '../lib/finalProjects'
import type {
  FinalProject,
  FinalProjectMember,
  FinalProjectTask,
} from '../lib/finalProjects'
import { fmtDateOnly } from '../lib/guarded'
import { loadSmpHomeData } from '../lib/smpStudent'
import type { SmpCourseProgress } from '../lib/smpStudent'
import { fetchProfileNames } from '../lib/supabase'

const STAGE_HINT: Record<number, string> = {
  10: 'Merencanakan: ide, naskah sederhana, pembagian tugas, jadwal syuting, jurnal dimulai.',
  11: 'Syuting: bekerja sama di lokasi, izin dan keselamatan dijaga, kendala ditulis di jurnal.',
  12: 'Berbagi karya: edit final, kumpul film + jurnal lengkap + refleksi, lalu rayakan di Etalase SMP.',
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
  const [members, setMembers] = useState<Map<string, FinalProjectMember[]>>(new Map())
  const [tasks, setTasks] = useState<Map<string, FinalProjectTask[]>>(new Map())
  const [names, setNames] = useState<Map<string, string>>(new Map())
  const [error, setError] = useState<string | null>(null)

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
        setProjects(myProjects)
        if (myProjects.length > 0) {
          const [memberLists, taskLists] = await Promise.all([
            Promise.all(
              myProjects.map((p) =>
                fetchProjectMembers(p.id).catch(() => [] as FinalProjectMember[]),
              ),
            ),
            Promise.all(
              myProjects.map((p) =>
                fetchProjectTasks(p.id).catch(() => [] as FinalProjectTask[]),
              ),
            ),
          ])
          if (cancelled) return
          setMembers(new Map(myProjects.map((p, i) => [p.id, memberLists[i]])))
          setTasks(new Map(myProjects.map((p, i) => [p.id, taskLists[i]])))
          const ids = [
            ...new Set([
              ...myProjects.map((p) => p.owner_id),
              ...memberLists.flat().map((m) => m.user_id),
            ]),
          ]
          setNames(await fetchProfileNames(ids).catch(() => new Map<string, string>()))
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
          Halaman ini khusus siswa jenjang SMP. Proyek umum ada di halaman Proyek.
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
  const journalSubmissions = (progress?.submissions ?? []).filter((s) =>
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
        title="Proyek Kelompok"
        subtitle="Film pendek 1–3 menit bersama kelompokmu (4–6 siswa), hanya dengan HP."
      />
      {error && <p className="error-box">{error}</p>}
      {!loaded && !error ? <p className="muted">Memuat proyekmu…</p> : null}

      <section className="smp-card" aria-label="Kelompok saya">
        <h2>Kelompok Saya</h2>
        {projects.length === 0 ? (
          <>
            <p>
              Kelompokmu belum tercatat di sini. Bentuk kelompok 4 sampai 6 pelajar SMP —
              boleh lintas sekolah dan daerah. Cari teman lewat{' '}
              <Link to="/kru">Pencari Kru</Link> atau berkenalan di{' '}
              <Link to="/komunitas">komunitas pelajar SMP Indonesia</Link>, lalu pembagian
              tugasnya (sutradara, juru kamera, pemain, penyunting, pencatat jurnal) ditulis
              di jurnal proses Pertemuan 10.
            </p>
            <p className="muted">
              Berdiskusi dengan kelompokmu di halaman proyek dan di{' '}
              <Link to="/komunitas">komunitas pelajar SMP</Link>. Siswa SMP tidak memakai
              pesan pribadi 1-1, supaya semua percakapan aman dan terbaca mentor moderator.
            </p>
          </>
        ) : (
          projects.map((p) => (
            <div key={p.id} className="smp-group">
              <h3>{p.title}</h3>
              {p.description?.trim() ? <p>{p.description.trim()}</p> : null}
              <p>
                <strong>Anggota kelompok:</strong>
              </p>
              <ul className="smp-member-list">
                <li>
                  {names.get(p.owner_id) ?? 'Ketua kelompok'}
                  {p.owner_id === user?.id ? ' (kamu)' : ''} · Ketua kelompok
                </li>
                {(members.get(p.id) ?? [])
                  .filter((m) => m.user_id !== p.owner_id)
                  .map((m) => (
                    <li key={m.id}>
                      {names.get(m.user_id) ?? 'Anggota kelompok'}
                      {m.user_id === user?.id ? ' (kamu)' : ''}
                      {m.role?.trim() ? ` · ${m.role.trim()}` : ''}
                    </li>
                  ))}
              </ul>
              {(tasks.get(p.id) ?? []).length > 0 && (
                <>
                  <p>
                    <strong>Daftar kerja kelompok:</strong>
                  </p>
                  <ul className="smp-task-list">
                    {(tasks.get(p.id) ?? []).map((t) => (
                      <li key={t.id}>
                        {t.status === 'done' ? '✓ ' : t.status === 'doing' ? '… ' : '○ '}
                        {t.title}
                        {t.due_date ? (
                          <span className="muted"> · Tenggat {fmtDateOnly(t.due_date)}</span>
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
          <p>
            Kamu belum mengambil kursus SMP. Tahapan proyek muncul di sini setelah kamu mulai
            belajar.
          </p>
        ) : module5.length === 0 ? (
          <p>Tahapan Modul 5 belum tersedia di kursusmu. Tanyakan ke mentor moderator, ya.</p>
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
        <p>
          Jurnal adalah catatan perjalanan kelompokmu: rencana di Pertemuan 10, kendala dan
          solusinya di Pertemuan 11, lalu jurnal lengkap dan refleksi di Pertemuan 12. Tulis
          juga bantuan AI yang dipakai dan sumber musik film kalian — jujur itu keren.
        </p>
        {journalSubmissions.length === 0 ? (
          <p className="muted">
            Belum ada jurnal yang terkumpul. Jurnal pertama dikumpulkan bersama tugas
            Pertemuan 10.
          </p>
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
          <p className="muted">
            Belum ada tenggat tercatat untuk tahapan proyek. Jadwal syuting kelompokmu
            disepakati bersama kelompok dan ditulis di jurnal.
          </p>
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
    </div>
  )
}
