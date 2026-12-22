// SINEVERSE — Kelola Materi (perintah Arif 21 Des 2026): mentor Sineas
// Cilik & Sineas Muda mengisi materi sendiri dari HP, teks simpel.
// Pilih kursus saya -> pilih pertemuan -> isi per bagian, simpan
// langsung ke database. Penyusun Kursus lama tetap ada untuk struktur
// modul/ujian; halaman ini jalur cepat isi per pertemuan.
//
// Sineas Cilik: materi ringkas disimpan ke lessons.mentor_content
// {headline, core, mission, note, goal, forum}; soal Pretest/Posttest
// ke quizzes kind pretest/posttest + quiz_questions (siswa mengambilnya
// lewat RPC get_cilik_quiz, dinilai submit_cilik_quiz).
// Sineas Muda: materi ke lessons.content, forum ke resource
// "Topik diskusi", soal ke quizzes/quiz_questions yang sama seperti
// alur Muda sekarang. Bahan ajar dua-duanya lesson_resources dengan
// judul pola siswa (Video Bahan Ajar / Presentasi SINEVERSE /
// Modul Bahan Ajar; video Muda "Video Ajar SINEVERSE" agar ceklis
// Video Ajar siswa Muda tetap jalan).
import { useCallback, useEffect, useRef, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import {
  fetchCourses, fetchModules, fetchRubricForAssignment, invalidateCatalogCache,
  saveRubric, signLessonResourceUrls, supabase,
} from '../lib/supabase'
import { deleteLessonFile, uploadLessonFile, validateLessonFile } from '../lib/lessonResources'
import { isSmpCourse } from '../lib/jenjang'
import { friendlyError } from '../lib/friendlyError'
import type {
  Assignment, Course, Lesson, LessonResource, Quiz,
} from '../lib/types'
import PageHeader from '../components/PageHeader'
import WorkspaceNav from '../components/WorkspaceNav'
import { MENTOR_NAV } from '../lib/workspaceNav'
import EmptyState from '../components/EmptyState'

export type BahanSlot = 'video' | 'presentasi' | 'modul' | 'kendali'
export type QuizSectionKind = 'pretest' | 'posttest'

export interface KmQuestion {
  id: string
  quiz_id: string
  question: string
  options: string[] | null
  correct_answer: string | null
  explanation: string | null
  order_index: number
}

export interface KmCriterion {
  title: string
  max_score: number
}

export interface KmMateriDraft {
  title: string
  headline: string
  core: string
  goal: string
  mission: string
  note: string
  content: string
}

export interface KmQuestionDraft {
  question: string
  options: string[]
  correctIndex: number
  explanation: string
}


export interface KmKendaliPilihan { teks: string; akibat: string; tepat: boolean }
export interface KmKendaliAdegan {
  judul: string; situasi: string; pilihan: KmKendaliPilihan[]
  penjelasan: string; tantangan: string; aspek: string
}
export interface KmKendaliDraft {
  peran: string; intro: string; adegan: KmKendaliAdegan[]
  bekal: string; templateIds: string[]
}
const emptyKendaliAdegan = (): KmKendaliAdegan => ({
  judul: '', situasi: '',
  pilihan: [
    { teks: '', akibat: '', tepat: true },
    { teks: '', akibat: '', tepat: false },
    { teks: '', akibat: '', tepat: false },
  ],
  penjelasan: '', tantangan: '', aspek: '',
})
function kendaliToDraft(resource: LessonResource | null): KmKendaliDraft {
  try {
    const d = JSON.parse(resource?.body ?? '') as {
      peran?: string; intro?: string; bekal?: string[]
      adegan?: KmKendaliAdegan[]; template?: { id: string }[]
    }
    if (Array.isArray(d.adegan) && d.adegan.length > 0) {
      return {
        peran: d.peran ?? '', intro: d.intro ?? '',
        adegan: d.adegan.map((a) => ({
          judul: a.judul ?? '', situasi: a.situasi ?? '',
          pilihan: [0, 1, 2].map((j) => ({
            teks: a.pilihan?.[j]?.teks ?? '', akibat: a.pilihan?.[j]?.akibat ?? '',
            tepat: !!a.pilihan?.[j]?.tepat,
          })),
          penjelasan: a.penjelasan ?? '', tantangan: a.tantangan ?? '', aspek: a.aspek ?? '',
        })),
        bekal: (d.bekal ?? []).join('\n'),
        templateIds: (d.template ?? []).map((t) => t.id),
      }
    }
  } catch { /* draf kosong di bawah */ }
  return {
    peran: '', intro: '',
    adegan: [emptyKendaliAdegan(), emptyKendaliAdegan(), emptyKendaliAdegan(), emptyKendaliAdegan()],
    bekal: '', templateIds: [],
  }
}

export interface KmAssignmentDraft {
  title: string
  description: string
}

/** Semua aksi simpan halaman ini; tiap aksi mengembalikan pesan sukses
 *  atau melempar Error dengan pesan yang siap tampil. */
export interface KmHandlers {
  saveMateri: (course: Course, lesson: Lesson, draft: KmMateriDraft) => Promise<string>
  uploadBahan: (course: Course, lesson: Lesson, slot: BahanSlot, file: File) => Promise<string>
  deleteBahan: (resource: LessonResource) => Promise<string>
  saveQuestion: (
    course: Course, lesson: Lesson, kind: QuizSectionKind,
    existing: KmQuestion | null, draft: KmQuestionDraft,
  ) => Promise<string>
  deleteQuestion: (question: KmQuestion) => Promise<string>
  saveAssignment: (
    course: Course, lesson: Lesson, existing: Assignment | null,
    draft: KmAssignmentDraft, criteria: KmCriterion[],
  ) => Promise<string>
  saveForum: (course: Course, lesson: Lesson, prompt: string) => Promise<string>
  loadRubric: (assignmentId: string) => Promise<KmCriterion[]>
  saveKendali: (course: Course, lesson: Lesson, existing: LessonResource | null, draft: KmKendaliDraft) => Promise<string>
}

export interface KmData {
  courses: Course[]
  lessonsByCourse: Record<string, Lesson[]>
  resourcesByLesson: Record<string, LessonResource[]>
  assignmentsByLesson: Record<string, Assignment[]>
  quizzesByLesson: Record<string, Quiz[]>
  questionsByQuiz: Record<string, KmQuestion[]>
}

const SLOT_LABEL: Record<BahanSlot, string> = {
  video: '🎬 Video Bahan Ajar',
  presentasi: '📊 Presentasi SINEVERSE',
  modul: '📘 Modul Bahan Ajar',
  kendali: '🎛️ Ruang Kendali Produksi',
}
const SLOT_HINT: Record<BahanSlot, string> = {
  video: 'File video.',
  presentasi: 'File PDF.',
  modul: 'File PDF.',
  kendali: 'Diisi di bagian Ruang Kendali Produksi di bawah.',
}
const SLOT_ACCEPT: Record<BahanSlot, string> = {
  video: 'video/*',
  presentasi: 'application/pdf',
  modul: 'application/pdf',
  kendali: 'application/pdf',
}

/** Judul bahan persis pola yang dicari halaman siswa. */
function bahanTitle(course: Course, lesson: Lesson, slot: BahanSlot): string {
  if (slot === 'video') {
    return isSmpCourse(course)
      ? `Video Bahan Ajar — ${lesson.title}`
      : `Video Ajar SINEVERSE — ${lesson.title}`
  }
  if (slot === 'presentasi') return `Presentasi SINEVERSE — ${lesson.title}`
  if (slot === 'kendali') return `Ruang Kendali Produksi SINEVERSE — ${lesson.title}`
  // Modul Sineas Muda tampil di langkah Referensi Bacaan (22 Des 2026).
  return isSmpCourse(course)
    ? `Modul Bahan Ajar — ${lesson.title}`
    : `Modul Pembelajaran SINEVERSE — ${lesson.title}`
}

function bahanSlotOf(resource: LessonResource): BahanSlot | null {
  if (
    resource.kind === 'video'
    && (resource.title.startsWith('Video Bahan Ajar')
      || resource.title.startsWith('Video Ajar SINEVERSE'))
  ) return 'video'
  if (resource.title.startsWith('Presentasi SINEVERSE')) return 'presentasi'
  if (resource.title.startsWith('Modul Bahan Ajar')
    || resource.title.startsWith('Modul Pembelajaran SINEVERSE')) return 'modul'
  if (resource.title.startsWith('Ruang Kendali Produksi SINEVERSE')) return 'kendali'
  return null
}

function isTopicResource(r: LessonResource): boolean {
  return r.kind === 'reading' && r.title === 'Topik diskusi'
}

function jenjangLabel(course: Course): string {
  return isSmpCourse(course) ? 'Sineas Cilik' : 'Sineas Muda'
}

interface Toast {
  kind: 'ok' | 'error'
  text: string
}

function Field({
  label, hint, children,
}: {
  label: string
  hint?: string
  children: React.ReactNode
}) {
  return (
    <label className="km-field">
      <span className="km-field-label">{label}</span>
      {children}
      {hint && <span className="km-field-hint">{hint}</span>}
    </label>
  )
}

const emptyQuestionDraft = (): KmQuestionDraft => ({
  question: '',
  options: ['', '', '', ''],
  correctIndex: 0,
  explanation: '',
})

function questionToDraft(q: KmQuestion): KmQuestionDraft {
  const options = [...(q.options ?? [])]
  while (options.length < 4) options.push('')
  const correctIndex = Math.max(0, options.indexOf(q.correct_answer ?? ''))
  return {
    question: q.question,
    options: options.slice(0, 4),
    correctIndex,
    explanation: q.explanation ?? '',
  }
}

export function KelolaMateriEditor({
  course, lesson, meetingNumber, resources, assignment, quizzes,
  questionsByQuiz, handlers, notify,
}: {
  course: Course
  lesson: Lesson
  meetingNumber: number
  resources: LessonResource[]
  assignment: Assignment | null
  quizzes: Quiz[]
  questionsByQuiz: Record<string, KmQuestion[]>
  handlers: KmHandlers
  notify: (toast: Toast) => void
}) {
  const cilik = isSmpCourse(course)
  const mc = lesson.mentor_content ?? {}
  const [busy, setBusy] = useState<string | null>(null)
  const [materi, setMateri] = useState<KmMateriDraft>({
    title: lesson.title,
    headline: mc.headline ?? '',
    core: mc.core ?? '',
    goal: mc.goal ?? '',
    mission: mc.mission ?? '',
    note: mc.note ?? '',
    content: lesson.content ?? '',
  })
  const topic = resources.find(isTopicResource) ?? null
  const [forum, setForum] = useState(
    cilik ? (mc.forum ?? topic?.body ?? '') : (topic?.body ?? ''),
  )
  const [asg, setAsg] = useState<KmAssignmentDraft>({
    title: assignment?.title ?? 'Penugasan Terstruktur',
    description: assignment?.description ?? '',
  })
  const [criteria, setCriteria] = useState<KmCriterion[]>(
    assignment
      ? []
      : cilik
        ? [
            { title: 'Sesuai misi', max_score: 40 },
            { title: 'Kreativitas', max_score: 30 },
            { title: 'Catatan proses', max_score: 30 },
          ]
        : [
            { title: 'Isi dan kesesuaian', max_score: 50 },
            { title: 'Teknik', max_score: 30 },
            { title: 'Penyajian', max_score: 20 },
          ],
  )
  const [rubricLoaded, setRubricLoaded] = useState(!assignment)
  const [bahanFiles, setBahanFiles] = useState<Partial<Record<BahanSlot, File>>>({})
  const [qEditing, setQEditing] = useState<Record<QuizSectionKind, string | null>>({
    pretest: null,
    posttest: null,
  })
  const [qDraft, setQDraft] = useState<Record<QuizSectionKind, KmQuestionDraft>>({
    pretest: emptyQuestionDraft(),
    posttest: emptyQuestionDraft(),
  })
  const kendaliResource = resources.find((r) => bahanSlotOf(r) === 'kendali') ?? null
  const [kendali, setKendali] = useState<KmKendaliDraft>(() => kendaliToDraft(kendaliResource))
  const [templateOptions, setTemplateOptions] = useState<{ id: string; title: string }[]>([])
  const [kendaliHasil, setKendaliHasil] = useState<{
    id: string; user_id: string; skor: number; nama?: string
    aspek: { label: string; skor: number; verdict: string }[]; jawaban: string[]
  }[]>([])
  const patchAdegan = (i: number, patch: Partial<KmKendaliAdegan>) =>
    setKendali((prev) => ({
      ...prev,
      adegan: prev.adegan.map((a, k) => (k === i ? { ...a, ...patch } : a)),
    }))
  const patchPilihan = (i: number, j: number, patch: Partial<KmKendaliPilihan>) =>
    setKendali((prev) => ({
      ...prev,
      adegan: prev.adegan.map((a, k) => (k === i
        ? { ...a, pilihan: a.pilihan.map((x, m) => (m === j ? { ...x, ...patch } : x)) }
        : a)),
    }))
  useEffect(() => {
    if (cilik) return
    let alive = true
    void supabase.from('library_items').select('id,title').eq('category', 'Template').order('title')
      .then(({ data: rows }) => { if (alive && rows) setTemplateOptions(rows) })
    void supabase.from('kendali_hasil')
      .select('id,user_id,skor,aspek,jawaban')
      .eq('lesson_id', lesson.id).order('updated_at', { ascending: false })
      .then(async ({ data: rows }) => {
        if (!alive || !rows) return
        const ids = [...new Set(rows.map((r) => r.user_id))]
        const { data: profs } = ids.length
          ? await supabase.from('public_profiles').select('id,name').in('id', ids)
          : { data: [] as { id: string; name: string }[] }
        const names = new Map((profs ?? []).map((x) => [x.id, x.name]))
        if (alive) setKendaliHasil(rows.map((r) => ({ ...r, nama: names.get(r.user_id) })))
      })
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lesson.id])

  useEffect(() => {
    if (!assignment) return
    let alive = true
    handlers.loadRubric(assignment.id)
      .then((rows) => {
        if (!alive) return
        setCriteria(rows.length > 0 ? rows : [{ title: '', max_score: 100 }])
        setRubricLoaded(true)
      })
      .catch(() => {
        if (!alive) return
        setCriteria([{ title: '', max_score: 100 }])
        setRubricLoaded(true)
      })
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assignment?.id])

  const run = async (key: string, action: () => Promise<string>) => {
    if (busy) return
    setBusy(key)
    try {
      notify({ kind: 'ok', text: await action() })
    } catch (err) {
      notify({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Gagal menyimpan. Coba lagi.',
      })
    } finally {
      setBusy(null)
    }
  }

  const slotResource = (slot: BahanSlot) =>
    resources.find((r) => bahanSlotOf(r) === slot) ?? null
  const otherResources = resources.filter(
    (r) => bahanSlotOf(r) === null && !isTopicResource(r),
  )
  const quizOf = (kind: QuizSectionKind) =>
    quizzes.find((q) => (q.kind ?? 'quiz') === kind && !q.is_archived) ?? null
  const questionsOf = (kind: QuizSectionKind): KmQuestion[] => {
    const quiz = quizOf(kind)
    if (!quiz) return []
    return [...(questionsByQuiz[quiz.id] ?? [])]
      .sort((a, b) => (a.order_index ?? 0) - (b.order_index ?? 0))
  }

  const renderQuizSection = (kind: QuizSectionKind, label: string) => {
    const questions = questionsOf(kind)
    const editing = qEditing[kind]
    const draft = qDraft[kind]
    const setDraft = (patch: Partial<KmQuestionDraft>) =>
      setQDraft((prev) => ({ ...prev, [kind]: { ...prev[kind], ...patch } }))
    const existing = editing && editing !== 'new'
      ? questions.find((q) => q.id === editing) ?? null
      : null
    return (
      <details className="km-section">
        <summary>
          <span>{label}</span>
          <span className="km-section-meta">{questions.length} soal</span>
        </summary>
        <div className="km-section-body">
          {questions.length === 0 && editing === null && (
            <p className="km-empty">Belum ada soal. Tambah soal pertama di bawah.</p>
          )}
          <ol className="km-question-list">
            {questions.map((q, i) => (
              <li key={q.id} className="km-question-item">
                <p className="km-question-text">{i + 1}. {q.question}</p>
                <p className="km-question-key">Kunci: {q.correct_answer ?? '—'}</p>
                <div className="km-row">
                  <button
                    type="button" className="km-btn"
                    onClick={() => {
                      setQEditing((prev) => ({ ...prev, [kind]: q.id }))
                      setQDraft((prev) => ({ ...prev, [kind]: questionToDraft(q) }))
                    }}
                  >
                    Ubah
                  </button>
                  <button
                    type="button" className="km-btn km-btn-danger"
                    disabled={busy !== null}
                    onClick={() => {
                      if (!window.confirm(`Hapus soal "${q.question}"?`)) return
                      void run(`qdel-${q.id}`, () => handlers.deleteQuestion(q))
                    }}
                  >
                    Hapus
                  </button>
                </div>
              </li>
            ))}
          </ol>
          {editing === null ? (
            <button
              type="button" className="km-save"
              onClick={() => {
                setQEditing((prev) => ({ ...prev, [kind]: 'new' }))
                setQDraft((prev) => ({ ...prev, [kind]: emptyQuestionDraft() }))
              }}
            >
              + Tambah Soal {label}
            </button>
          ) : (
            <div className="km-question-form">
              <Field label="Pertanyaan">
                <textarea
                  rows={2} value={draft.question}
                  onChange={(e) => setDraft({ question: e.target.value })}
                  placeholder="Tulis pertanyaannya…"
                />
              </Field>
              <p className="km-field-label">Pilihan jawaban — tandai kunci yang benar</p>
              {draft.options.map((opt, oi) => (
                <div key={oi} className="km-option-row">
                  <label className="km-option-key">
                    <input
                      type="radio" name={`kunci-${kind}-${lesson.id}`}
                      checked={draft.correctIndex === oi}
                      onChange={() => setDraft({ correctIndex: oi })}
                      aria-label={`Pilihan ${'ABCD'[oi]} adalah kunci`}
                    />
                    <span>{'ABCD'[oi]}</span>
                  </label>
                  <input
                    value={opt}
                    onChange={(e) => {
                      const options = [...draft.options]
                      options[oi] = e.target.value
                      setDraft({ options })
                    }}
                    placeholder={`Pilihan ${'ABCD'[oi]}${oi === 3 ? ' (boleh kosong)' : ''}`}
                    aria-label={`Pilihan ${'ABCD'[oi]}`}
                  />
                </div>
              ))}
              <Field label="Penjelasan" hint="Tampil ke siswa setelah selesai.">
                <textarea
                  rows={2} value={draft.explanation}
                  onChange={(e) => setDraft({ explanation: e.target.value })}
                  placeholder="Kenapa jawaban itu yang benar…"
                />
              </Field>
              <button
                type="button" className="km-save" disabled={busy !== null}
                onClick={() => void run(`qsave-${kind}`, async () => {
                  const msg = await handlers.saveQuestion(course, lesson, kind, existing, draft)
                  setQEditing((prev) => ({ ...prev, [kind]: null }))
                  return msg
                })}
              >
                {busy === `qsave-${kind}` ? 'Menyimpan…' : 'Simpan Soal'}
              </button>
              <button
                type="button" className="km-btn km-btn-block"
                onClick={() => setQEditing((prev) => ({ ...prev, [kind]: null }))}
              >
                Batal
              </button>
            </div>
          )}
        </div>
      </details>
    )
  }

  const criteriaTotal = criteria.reduce((sum, c) => sum + (Number(c.max_score) || 0), 0)

  return (
    <div className="km-editor">
      <h2 className="km-editor-title">
        {cilik ? `Pertemuan ${meetingNumber}` : `Pelajaran ${meetingNumber}`}: {lesson.title}
      </h2>
      <p className="km-editor-sub">
        {course.title} · {jenjangLabel(course)}. Isi bagian yang perlu, lalu Simpan.
      </p>

      <details className="km-section" open>
        <summary><span>📖 Materi</span></summary>
        <div className="km-section-body">
          <Field label="Judul pertemuan">
            <input
              value={materi.title}
              onChange={(e) => setMateri({ ...materi, title: e.target.value })}
            />
          </Field>
          {cilik ? (
            <>
              <Field label="Judul besar" hint="Judul yang dilihat siswa di langkah Kenali.">
                <input
                  value={materi.headline}
                  onChange={(e) => setMateri({ ...materi, headline: e.target.value })}
                  placeholder="Contoh: Kenali Shot Size"
                />
              </Field>
              <Field label="Kalimat inti">
                <input
                  value={materi.core}
                  onChange={(e) => setMateri({ ...materi, core: e.target.value })}
                  placeholder="Contoh: Tiga framing, tiga rasa."
                />
              </Field>
              <Field label="Tujuan pertemuan">
                <textarea
                  rows={3} value={materi.goal}
                  onChange={(e) => setMateri({ ...materi, goal: e.target.value })}
                  placeholder="Setelah pertemuan ini, kamu bisa…"
                />
              </Field>
              <Field label="Misi di rumah">
                <textarea
                  rows={2} value={materi.mission}
                  onChange={(e) => setMateri({ ...materi, mission: e.target.value })}
                  placeholder="Tugas kecil yang dikerjakan di rumah…"
                />
              </Field>
              <Field label="Catatan singkat">
                <input
                  value={materi.note}
                  onChange={(e) => setMateri({ ...materi, note: e.target.value })}
                  placeholder="Contoh: Cukup kamera HP."
                />
              </Field>
            </>
          ) : (
            <Field label="Isi materi" hint="Teks biasa. Baris kosong = paragraf baru.">
              <textarea
                rows={10} value={materi.content}
                onChange={(e) => setMateri({ ...materi, content: e.target.value })}
                placeholder="Tulis materi pertemuan ini…"
              />
            </Field>
          )}
          <button
            type="button" className="km-save" disabled={busy !== null}
            onClick={() => void run('materi', () => handlers.saveMateri(course, lesson, materi))}
          >
            {busy === 'materi' ? 'Menyimpan…' : 'Simpan Materi'}
          </button>
        </div>
      </details>

      <details className="km-section">
        <summary>
          <span>🎒 Bahan Ajar</span>
          <span className="km-section-meta">
            {((cilik ? ['video', 'presentasi', 'modul'] : ['video', 'presentasi', 'modul']) as BahanSlot[])
              .filter((slot) => slotResource(slot)).length}/3 terisi
          </span>
        </summary>
        <div className="km-section-body">
          {((cilik ? ['video', 'presentasi', 'modul'] : ['video', 'presentasi', 'modul']) as BahanSlot[]).map((slot) => {
            const current = slotResource(slot)
            const file = bahanFiles[slot]
            return (
              <div key={slot} className="km-bahan">
                <p className="km-bahan-label">{SLOT_LABEL[slot]}</p>
                <p className="km-bahan-current">
                  {current ? `✓ ${current.title}` : 'Belum ada.'} {SLOT_HINT[slot]}
                </p>
                <input
                  type="file" accept={SLOT_ACCEPT[slot]} className="km-file"
                  aria-label={`Pilih file ${SLOT_LABEL[slot]}`}
                  onChange={(e) => {
                    const picked = e.target.files?.[0]
                    setBahanFiles((prev) => ({ ...prev, [slot]: picked }))
                  }}
                />
                {file && <p className="km-bahan-current">Dipilih: {file.name}</p>}
                <div className="km-row">
                  <button
                    type="button" className="km-save km-save-inline"
                    disabled={!file || busy !== null}
                    onClick={() => {
                      if (!file) return
                      if (current && !window.confirm(
                        `${SLOT_LABEL[slot]} yang lama diganti file baru. Lanjut?`,
                      )) return
                      void run(`bahan-${slot}`, async () => {
                        const msg = await handlers.uploadBahan(course, lesson, slot, file)
                        setBahanFiles((prev) => ({ ...prev, [slot]: undefined }))
                        return msg
                      })
                    }}
                  >
                    {busy === `bahan-${slot}` ? 'Mengunggah…' : current ? 'Ganti File' : 'Unggah'}
                  </button>
                  {current && (
                    <button
                      type="button" className="km-btn km-btn-danger"
                      disabled={busy !== null}
                      onClick={() => {
                        if (!window.confirm(`Hapus ${current.title}?`)) return
                        void run(`bahandel-${slot}`, () => handlers.deleteBahan(current))
                      }}
                    >
                      Hapus
                    </button>
                  )}
                </div>
              </div>
            )
          })}
          {otherResources.length > 0 && (
            <div className="km-bahan">
              <p className="km-bahan-label">Bahan lain di pertemuan ini</p>
              {otherResources.map((r) => (
                <div key={r.id} className="km-row km-other-row">
                  <span>{r.title}</span>
                  <button
                    type="button" className="km-btn km-btn-danger"
                    disabled={busy !== null}
                    onClick={() => {
                      if (!window.confirm(`Hapus ${r.title}?`)) return
                      void run(`bahandel-${r.id}`, () => handlers.deleteBahan(r))
                    }}
                  >
                    Hapus
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </details>

      {renderQuizSection('pretest', '⭐ Pretest')}
      {renderQuizSection('posttest', '⭐ Posttest')}

      <details className="km-section">
        <summary>
          <span>📝 Penugasan Terstruktur</span>
          <span className="km-section-meta">{assignment ? 'Sudah ada' : 'Belum ada'}</span>
        </summary>
        <div className="km-section-body">
          <Field label="Judul tugas">
            <input
              value={asg.title}
              onChange={(e) => setAsg({ ...asg, title: e.target.value })}
            />
          </Field>
          <Field label="Petunjuk tugas" hint="Bisa dikerjakan dari rumah dengan kamera HP.">
            <textarea
              rows={4} value={asg.description}
              onChange={(e) => setAsg({ ...asg, description: e.target.value })}
              placeholder="Jelaskan langkah tugasnya…"
            />
          </Field>
          <p className="km-field-label">Rubrik sederhana (total {criteriaTotal})</p>
          {!rubricLoaded && <p className="km-empty">Memuat rubrik…</p>}
          {criteria.map((c, i) => (
            <div key={i} className="km-criterion-row">
              <input
                value={c.title} aria-label={`Kriteria ${i + 1}`}
                placeholder="Nama kriteria"
                onChange={(e) => {
                  const next = [...criteria]
                  next[i] = { ...next[i], title: e.target.value }
                  setCriteria(next)
                }}
              />
              <input
                type="number" min={1} max={100} value={c.max_score}
                aria-label={`Nilai maks kriteria ${i + 1}`}
                onChange={(e) => {
                  const next = [...criteria]
                  next[i] = { ...next[i], max_score: Number(e.target.value) }
                  setCriteria(next)
                }}
              />
              <button
                type="button" className="km-btn km-btn-danger" aria-label="Hapus kriteria"
                onClick={() => setCriteria(criteria.filter((_, j) => j !== i))}
              >
                Hapus
              </button>
            </div>
          ))}
          <button
            type="button" className="km-btn km-btn-block"
            onClick={() => setCriteria([...criteria, { title: '', max_score: 10 }])}
          >
            + Tambah Kriteria
          </button>
          <button
            type="button" className="km-save" disabled={busy !== null || !rubricLoaded}
            onClick={() => void run('asg', () =>
              handlers.saveAssignment(course, lesson, assignment, asg, criteria))}
          >
            {busy === 'asg' ? 'Menyimpan…' : 'Simpan Penugasan'}
          </button>
        </div>
      </details>

      {!cilik && (
        <details className="km-section">
          <summary>
            <span>🎛️ Ruang Kendali Produksi</span>
            <span className="km-section-meta">{kendaliResource ? `${kendali.adegan.length} adegan` : 'Belum ada'}</span>
          </summary>
          <div className="km-section-body">
            <p className="km-empty">
              Simulasi keputusan di Pendukung Lainnya. Siswa memilih A/B/C, membaca akibatnya,
              lalu menjawab tantangan dengan diketik sendiri. Hasilnya dinilai skor /100 dan
              per aspek; kamu bisa melihat hasil siswa di bawah bagian ini.
            </p>
            <Field label="Peran siswa" hint="Contoh: Kamu sutradara yang harus menyelesaikan adegan hari ini.">
              <input value={kendali.peran} onChange={(e) => setKendali({ ...kendali, peran: e.target.value })} />
            </Field>
            <Field label="Intro misi">
              <textarea rows={2} value={kendali.intro} onChange={(e) => setKendali({ ...kendali, intro: e.target.value })} />
            </Field>
            {kendali.adegan.map((ad, i) => (
              <div key={i} className="km-bahan">
                <p className="km-bahan-label">Adegan {i + 1}</p>
                <Field label="Judul adegan">
                  <input value={ad.judul} onChange={(e) => patchAdegan(i, { judul: e.target.value })} />
                </Field>
                <Field label="Brief / situasi">
                  <textarea rows={3} value={ad.situasi} onChange={(e) => patchAdegan(i, { situasi: e.target.value })} />
                </Field>
                <p className="km-field-label">Pilihan keputusan — tandai yang tepat (+20 poin)</p>
                {ad.pilihan.map((pil, j) => (
                  <div key={j} className="km-question-form">
                    <label className="km-option-key">
                      <input
                        type="radio" name={`kendali-tepat-${lesson.id}-${i}`}
                        checked={pil.tepat}
                        onChange={() => patchAdegan(i, {
                          pilihan: ad.pilihan.map((x, k) => ({ ...x, tepat: k === j })),
                        })}
                        aria-label={`Pilihan ${'ABC'[j]} adalah keputusan tepat`}
                      />
                      <span>{'ABC'[j]} tepat</span>
                    </label>
                    <Field label={`Pilihan ${'ABC'[j]}`}>
                      <textarea rows={2} value={pil.teks} onChange={(e) => patchPilihan(i, j, { teks: e.target.value })} />
                    </Field>
                    <Field label={`Akibat pilihan ${'ABC'[j]}`}>
                      <textarea rows={2} value={pil.akibat} onChange={(e) => patchPilihan(i, j, { akibat: e.target.value })} />
                    </Field>
                  </div>
                ))}
                <Field label="Kenapa begitu (penjelasan)">
                  <textarea rows={2} value={ad.penjelasan} onChange={(e) => patchAdegan(i, { penjelasan: e.target.value })} />
                </Field>
                <Field label="Tantangan jawaban ketik" hint="Pertanyaan yang harus dipikir dan diketik sendiri oleh siswa.">
                  <textarea rows={2} value={ad.tantangan} onChange={(e) => patchAdegan(i, { tantangan: e.target.value })} />
                </Field>
                <Field label="Aspek yang dinilai" hint="2–4 kata, contoh: Kejelasan premis.">
                  <input value={ad.aspek} onChange={(e) => patchAdegan(i, { aspek: e.target.value })} />
                </Field>
                {kendali.adegan.length > 1 && (
                  <button type="button" className="km-btn km-btn-danger"
                    onClick={() => setKendali({ ...kendali, adegan: kendali.adegan.filter((_, k) => k !== i) })}>
                    Hapus Adegan {i + 1}
                  </button>
                )}
              </div>
            ))}
            <button type="button" className="km-btn km-btn-block"
              onClick={() => setKendali({ ...kendali, adegan: [...kendali.adegan, emptyKendaliAdegan()] })}>
              + Tambah Adegan
            </button>
            <Field label="Bekal untuk Penugasan" hint="Satu bekal per baris.">
              <textarea rows={4} value={kendali.bekal} onChange={(e) => setKendali({ ...kendali, bekal: e.target.value })} />
            </Field>
            <p className="km-field-label">Template syuting Pustaka yang ditampilkan</p>
            <p className="km-empty">Centang hanya yang benar-benar cocok dengan materi pertemuan ini. Tidak dicentang = tidak tampil ke siswa.</p>
            {templateOptions.map((t) => (
              <label key={t.id} className="km-option-key" style={{ display: 'flex', gap: 8, padding: '4px 0' }}>
                <input
                  type="checkbox"
                  checked={kendali.templateIds.includes(t.id)}
                  onChange={(e) => setKendali({
                    ...kendali,
                    templateIds: e.target.checked
                      ? [...kendali.templateIds, t.id]
                      : kendali.templateIds.filter((id) => id !== t.id),
                  })}
                />
                <span>{t.title.replace('Template: ', '')}</span>
              </label>
            ))}
            <button
              type="button" className="km-save" disabled={busy !== null}
              onClick={() => void run('kendali', () => handlers.saveKendali(course, lesson, kendaliResource, kendali))}
            >
              {busy === 'kendali' ? 'Menyimpan…' : 'Simpan Ruang Kendali'}
            </button>
            <p className="km-field-label">Hasil simulasi siswa ({kendaliHasil.length})</p>
            {kendaliHasil.length === 0 ? (
              <p className="km-empty">Belum ada siswa yang menyelesaikan simulasi pertemuan ini.</p>
            ) : kendaliHasil.map((r) => (
              <details key={r.id} className="km-bahan">
                <summary><strong>{r.nama ?? 'Siswa'}</strong> · Skor {r.skor}/100</summary>
                {(r.aspek ?? []).map((a, i) => (
                  <p key={i} className="km-bahan-current">{a.label}: {a.verdict} · {a.skor}</p>
                ))}
                {(r.jawaban ?? []).map((j, i) => (
                  <p key={i} className="km-bahan-current">
                    <strong>Adegan {i + 1}:</strong> {j || '(belum dijawab)'}
                  </p>
                ))}
              </details>
            ))}
          </div>
        </details>
      )}

      <details className="km-section">
        <summary><span>💬 Forum</span></summary>
        <div className="km-section-body">
          <Field label="Topik diskusi" hint="Pertanyaan pembuka forum pertemuan ini.">
            <textarea
              rows={3} value={forum}
              onChange={(e) => setForum(e.target.value)}
              placeholder="Tulis pertanyaan untuk didiskusikan siswa…"
            />
          </Field>
          <button
            type="button" className="km-save" disabled={busy !== null}
            onClick={() => void run('forum', () => handlers.saveForum(course, lesson, forum))}
          >
            {busy === 'forum' ? 'Menyimpan…' : 'Simpan Forum'}
          </button>
        </div>
      </details>
    </div>
  )
}

export function KelolaMateriView({
  data, handlers, loadingCourseId, onSelectCourse,
  initialCourseId, initialLessonId,
}: {
  data: KmData
  handlers: KmHandlers
  loadingCourseId?: string | null
  onSelectCourse?: (courseId: string) => void
  initialCourseId?: string
  initialLessonId?: string
}) {
  const [courseId, setCourseId] = useState<string | null>(
    initialCourseId ?? data.courses[0]?.id ?? null,
  )
  const [lessonId, setLessonId] = useState<string | null>(initialLessonId ?? null)
  const [search, setSearch] = useState('')
  const [toast, setToast] = useState<Toast | null>(null)
  const toastTimer = useRef<number | null>(null)

  const notify = useCallback((next: Toast) => {
    setToast(next)
    if (toastTimer.current) window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), 6000)
  }, [])

  useEffect(() => {
    if (courseId) onSelectCourse?.(courseId)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courseId])

  const course = data.courses.find((c) => c.id === courseId) ?? null
  const lessons = course ? (data.lessonsByCourse[course.id] ?? []) : []
  const lessonIndex = lessons.findIndex((l) => l.id === lessonId)
  const lesson = lessonIndex >= 0 ? lessons[lessonIndex] : null
  const shownCourses = data.courses.filter((c) =>
    c.title.toLowerCase().includes(search.trim().toLowerCase()))

  const lessonStatus = (l: Lesson): string => {
    const resources = data.resourcesByLesson[l.id] ?? []
    const bahanSlots = (course && isSmpCourse(course)
      ? ['video', 'presentasi', 'modul']
      : ['video', 'presentasi', 'modul']) as BahanSlot[]
    const bahan = bahanSlots
      .filter((slot) => resources.some((r) => bahanSlotOf(r) === slot)).length
    const quizzes = data.quizzesByLesson[l.id] ?? []
    const count = (kind: QuizSectionKind) => {
      const quiz = quizzes.find((q) => (q.kind ?? 'quiz') === kind && !q.is_archived)
      return quiz ? (data.questionsByQuiz[quiz.id] ?? []).length : 0
    }
    const hasTask = (data.assignmentsByLesson[l.id] ?? [])
      .some((a) => (a.kind ?? 'weekly') === 'weekly' && a.counts_toward_grade !== false)
    return `Bahan ${bahan}/${bahanSlots.length} · Pretest ${count('pretest')} · Posttest ${count('posttest')} · Tugas ${hasTask ? '✓' : '—'}`
  }

  return (
    <div className="page km-page">
      <PageHeader
        icon="book"
        title="Kelola Materi"
        subtitle="Isi materi kursusmu dari HP. Pilih kursus, pilih pertemuan, simpan."
      />
      <WorkspaceNav entries={MENTOR_NAV} />

      <section aria-label="Pilih kursus">
        <h2 className="km-step-title">1. Kursus Saya</h2>
        {data.courses.length === 0 ? (
          <EmptyState message="Kamu belum mengampu kursus apa pun. Ajukan kursus dari Ringkasan di Ruang Kerja Mentor." />
        ) : (
          <>
            {data.courses.length > 6 && (
              <input
                className="km-search" value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari kursus…" aria-label="Cari kursus"
              />
            )}
            <div className="km-pick-list">
              {shownCourses.map((c) => (
                <button
                  key={c.id} type="button"
                  className={`km-pick${c.id === courseId ? ' is-active' : ''}`}
                  aria-pressed={c.id === courseId}
                  onClick={() => { setCourseId(c.id); setLessonId(null) }}
                >
                  <span className="km-pick-main">
                    <strong>{c.title}</strong>
                    <span className="km-pick-sub">
                      {jenjangLabel(c)}
                      {c.is_published === false ? ' · Draf' : ''}
                    </span>
                  </span>
                  <span aria-hidden="true">{c.id === courseId ? '✓' : '›'}</span>
                </button>
              ))}
              {shownCourses.length === 0 && (
                <p className="km-empty">Kursus tidak ditemukan.</p>
              )}
            </div>
          </>
        )}
      </section>

      {course && (
        <section aria-label="Pilih pertemuan">
          <h2 className="km-step-title">
            2. {isSmpCourse(course) ? 'Pertemuan' : 'Pelajaran'} — {course.title}
          </h2>
          {loadingCourseId === course.id && lessons.length === 0 ? (
            <p className="muted">Memuat pertemuan…</p>
          ) : lessons.length === 0 ? (
            <EmptyState
              message="Kursus ini belum punya pertemuan. Buat modul dan pelajaran dulu di Penyusun Kursus."
              actionLabel="Buka Penyusun Kursus"
              actionTo="/mentor/course-builder"
            />
          ) : (
            <div className="km-pick-list">
              {lessons.map((l, i) => (
                <button
                  key={l.id} type="button"
                  className={`km-pick${l.id === lessonId ? ' is-active' : ''}`}
                  aria-pressed={l.id === lessonId}
                  onClick={() => setLessonId(l.id)}
                >
                  <span className="km-pick-main">
                    <strong>{i + 1}. {l.title}</strong>
                    <span className="km-pick-sub">{lessonStatus(l)}</span>
                  </span>
                  <span aria-hidden="true">{l.id === lessonId ? '✓' : '›'}</span>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {course && lesson && (
        <section aria-label="Editor pertemuan">
          <h2 className="km-step-title">3. Isi Materi</h2>
          <KelolaMateriEditor
            key={`${course.id}-${lesson.id}`}
            course={course}
            lesson={lesson}
            meetingNumber={lessonIndex + 1}
            resources={data.resourcesByLesson[lesson.id] ?? []}
            assignment={(data.assignmentsByLesson[lesson.id] ?? [])
              .find((a) => (a.kind ?? 'weekly') === 'weekly'
                && a.counts_toward_grade !== false) ?? null}
            quizzes={data.quizzesByLesson[lesson.id] ?? []}
            questionsByQuiz={data.questionsByQuiz}
            handlers={handlers}
            notify={notify}
          />
        </section>
      )}

      {toast && (
        <div className={`km-toast${toast.kind === 'error' ? ' is-error' : ''}`} role="status">
          <span>{toast.kind === 'ok' ? '✓ ' : '⚠️ '}{toast.text}</span>
          <button type="button" aria-label="Tutup pesan" onClick={() => setToast(null)}>
            ✕
          </button>
        </div>
      )}
    </div>
  )
}

const emptyData: KmData = {
  courses: [],
  lessonsByCourse: {},
  resourcesByLesson: {},
  assignmentsByLesson: {},
  quizzesByLesson: {},
  questionsByQuiz: {},
}

function groupBy<T>(rows: T[], key: (row: T) => string): Record<string, T[]> {
  const out: Record<string, T[]> = {}
  for (const row of rows) (out[key(row)] ??= []).push(row)
  return out
}

export default function MentorKelolaMateriPage() {
  const { user, profile } = useAuth()
  const [data, setData] = useState<KmData>(emptyData)
  const [loading, setLoading] = useState(true)
  const [loadingCourseId, setLoadingCourseId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const loadedCourses = useRef<Set<string>>(new Set())

  useEffect(() => {
    if (!user) return
    const currentUser = user
    let cancelled = false
    fetchCourses()
      .then((all) => {
        if (cancelled) return
        const mine = profile?.role === 'admin'
          ? all
          : all.filter((c) => c.mentor_id === currentUser.id || c.is_co_teacher)
        setData((prev) => ({ ...prev, courses: mine }))
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(friendlyError(err, 'Gagal memuat kursus.'))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => { cancelled = true }
  }, [user, profile?.role])

  const loadCourse = useCallback(async (courseId: string, force = false) => {
    if (!force && loadedCourses.current.has(courseId)) return
    loadedCourses.current.add(courseId)
    setLoadingCourseId(courseId)
    try {
      const modules = await fetchModules(courseId)
      const orderByModule = new Map(modules.map((m) => [m.id, m.order_index]))
      let lessons: Lesson[] = []
      if (modules.length > 0) {
        const { data: rows, error: err } = await supabase
          .from('lessons')
          .select('*')
          .in('module_id', modules.map((m) => m.id))
        if (err) throw err
        lessons = ((rows ?? []) as Lesson[]).sort((a, b) => {
          const ma = orderByModule.get(a.module_id) ?? 0
          const mb = orderByModule.get(b.module_id) ?? 0
          return ma !== mb ? ma - mb : (a.order_index ?? 0) - (b.order_index ?? 0)
        })
      }
      const lessonIds = lessons.map((l) => l.id)
      const [resources, assignments, quizzes] = await Promise.all([
        lessonIds.length > 0
          ? supabase.from('lesson_resources').select('*').in('lesson_id', lessonIds)
              .order('created_at', { ascending: true })
              .then(async (r) => {
                if (r.error) throw r.error
                return signLessonResourceUrls((r.data ?? []) as LessonResource[])
              })
          : Promise.resolve([] as LessonResource[]),
        lessonIds.length > 0
          ? supabase.from('assignments').select('*').in('lesson_id', lessonIds)
              .then((r) => {
                if (r.error) throw r.error
                return (r.data ?? []) as Assignment[]
              })
          : Promise.resolve([] as Assignment[]),
        lessonIds.length > 0
          ? supabase.from('quizzes').select('*').in('lesson_id', lessonIds)
              .then((r) => {
                if (r.error) throw r.error
                return (r.data ?? []) as Quiz[]
              })
          : Promise.resolve([] as Quiz[]),
      ])
      const quizIds = quizzes.map((q) => q.id)
      let questions: KmQuestion[] = []
      if (quizIds.length > 0) {
        const { data: rows, error: err } = await supabase
          .from('quiz_questions')
          .select('id,quiz_id,question,options,correct_answer,explanation,order_index')
          .in('quiz_id', quizIds)
          .order('order_index', { ascending: true })
        if (err) throw err
        questions = (rows ?? []) as KmQuestion[]
      }
      setData((prev) => ({
        ...prev,
        lessonsByCourse: { ...prev.lessonsByCourse, [courseId]: lessons },
        resourcesByLesson: {
          ...prev.resourcesByLesson, ...groupBy(resources, (r) => r.lesson_id),
        },
        assignmentsByLesson: {
          ...prev.assignmentsByLesson, ...groupBy(assignments, (a) => a.lesson_id),
        },
        quizzesByLesson: {
          ...prev.quizzesByLesson, ...groupBy(quizzes, (q) => q.lesson_id),
        },
        questionsByQuiz: {
          ...prev.questionsByQuiz, ...groupBy(questions, (q) => q.quiz_id),
        },
      }))
    } catch (err) {
      loadedCourses.current.delete(courseId)
      setError(friendlyError(err, 'Gagal memuat pertemuan kursus ini.'))
    } finally {
      setLoadingCourseId((prev) => (prev === courseId ? null : prev))
    }
  }, [])

  const refresh = useCallback(async (courseId: string) => {
    invalidateCatalogCache()
    await loadCourse(courseId, true)
  }, [loadCourse])

  const handlers: KmHandlers = {
    async saveMateri(course, lesson, draft) {
      if (!draft.title.trim()) throw new Error('Judul pertemuan tidak boleh kosong.')
      const patch: Record<string, unknown> = { title: draft.title.trim() }
      if (isSmpCourse(course)) {
        patch.mentor_content = {
          ...(lesson.mentor_content ?? {}),
          headline: draft.headline.trim() || null,
          core: draft.core.trim() || null,
          goal: draft.goal.trim() || null,
          mission: draft.mission.trim() || null,
          note: draft.note.trim() || null,
        }
      } else {
        patch.content = draft.content.trim() || null
      }
      const { data: rows, error: err } = await supabase
        .from('lessons').update(patch).eq('id', lesson.id).select('id')
      if (err) {
        throw new Error(friendlyError(err, 'Materi gagal disimpan.', { context: true }))
      }
      if (!rows || rows.length === 0) {
        throw new Error('Materi tidak tersimpan. Kamu mungkin bukan pengampu kursus ini.')
      }
      await refresh(course.id)
      return 'Materi tersimpan. Siswa langsung melihat isi terbaru.'
    },

    async uploadBahan(course, lesson, slot, file) {
      if (!user) throw new Error('Kamu harus masuk dulu.')
      // Modul Muda kind 'reading' ber-file_path: tampil di Referensi
      // Bacaan, bukan kartu Presentasi (yang mengambil kind 'pdf').
      const kind = slot === 'video' ? 'video'
        : slot === 'kendali' ? 'file'
        : slot === 'modul' && !isSmpCourse(course) ? 'reading' : 'pdf'
      const problem = await validateLessonFile(file, kind === 'reading' || kind === 'file' ? 'pdf' : kind)
      if (problem) throw new Error(problem)
      const uploaded = await uploadLessonFile(file, lesson.id, user.id)
      const { error: err } = await supabase.from('lesson_resources').insert({
        lesson_id: lesson.id,
        kind,
        title: bahanTitle(course, { ...lesson, title: lesson.title }, slot),
        url: uploaded.url,
        file_path: uploaded.path,
        // Ganti PDF Ruang Kendali: JSON simulasi interaktif dipertahankan.
        body: slot === 'kendali'
          ? ((data.resourcesByLesson[lesson.id] ?? [])
              .find((r) => bahanSlotOf(r) === 'kendali')?.body ?? null)
          : null,
      })
      if (err) {
        await deleteLessonFile(uploaded.path)
        throw new Error(friendlyError(err, 'Bahan ajar gagal disimpan.', { context: true }))
      }
      // File slot lama dibuang supaya siswa membuka yang terbaru.
      const olds = (data.resourcesByLesson[lesson.id] ?? [])
        .filter((r) => bahanSlotOf(r) === slot)
      for (const old of olds) {
        await supabase.from('lesson_resources').delete().eq('id', old.id)
        if (old.file_path) await deleteLessonFile(old.file_path)
      }
      await refresh(course.id)
      return `${SLOT_LABEL[slot]} terunggah.`
    },

    async deleteBahan(resource) {
      const { data: rows, error: err } = await supabase
        .from('lesson_resources').delete().eq('id', resource.id).select('id')
      if (err) {
        throw new Error(friendlyError(err, 'Bahan gagal dihapus.', { context: true }))
      }
      if (!rows || rows.length === 0) {
        throw new Error('Bahan tidak terhapus. Kamu mungkin bukan pengampu kursus ini.')
      }
      if (resource.file_path) await deleteLessonFile(resource.file_path)
      const courseId = data.courses.find((c) =>
        (data.lessonsByCourse[c.id] ?? []).some((l) => l.id === resource.lesson_id))?.id
      if (courseId) await refresh(courseId)
      return `"${resource.title}" dihapus.`
    },

    async saveQuestion(course, lesson, kind, existing, draft) {
      if (!draft.question.trim()) throw new Error('Pertanyaan tidak boleh kosong.')
      const filled = draft.options
        .map((opt, i) => ({ text: opt.trim(), index: i }))
        .filter((o) => o.text)
      if (filled.length < 2) throw new Error('Isi minimal 2 pilihan jawaban.')
      const correct = draft.options[draft.correctIndex]?.trim()
      if (!correct) throw new Error('Pilihan yang ditandai kunci masih kosong.')
      const options = filled.map((o) => o.text)
      if (new Set(options).size !== options.length) {
        throw new Error('Pilihan jawaban tidak boleh sama persis.')
      }
      const patch = {
        kind: 'mc',
        question: draft.question.trim(),
        options,
        correct_answer: correct,
        explanation: draft.explanation.trim() || null,
      }
      if (existing) {
        const { data: rows, error: err } = await supabase
          .from('quiz_questions').update(patch).eq('id', existing.id).select('id')
        if (err) {
          throw new Error(friendlyError(err, 'Soal gagal disimpan.', { context: true }))
        }
        if (!rows || rows.length === 0) {
          throw new Error('Soal tidak tersimpan. Kamu mungkin bukan pengampu kursus ini.')
        }
      } else {
        let quiz = (data.quizzesByLesson[lesson.id] ?? [])
          .find((q) => (q.kind ?? 'quiz') === kind && !q.is_archived) ?? null
        if (!quiz) {
          const { data: created, error: err } = await supabase
            .from('quizzes')
            .insert({
              lesson_id: lesson.id,
              title: kind === 'pretest' ? 'Pretest' : 'Posttest',
              passing_score: 70,
              // Aturan percobaan (213): Cilik pretest & posttest 1x;
              // Muda posttest maks. 2x, pretest Muda tanpa batas.
              // Trigger guard_posttest_max_attempts menegakkan hal sama.
              max_attempts: isSmpCourse(course) ? 1 : kind === 'posttest' ? 2 : null,
              kind,
            })
            .select('*')
            .single()
          if (err) {
            throw new Error(friendlyError(err, 'Quiz gagal dibuat.', { context: true }))
          }
          quiz = created as Quiz
        }
        // order_index sesudah yang terbesar, bukan jumlah soal: sesudah
        // soal dihapus lalu ditambah, count bisa menabrak order_index lama.
        const existingOrders = (data.questionsByQuiz[quiz.id] ?? [])
          .map((q) => q.order_index ?? 0)
        const nextOrder = existingOrders.length ? Math.max(...existingOrders) + 1 : 0
        const { error: err } = await supabase.from('quiz_questions').insert({
          quiz_id: quiz.id,
          ...patch,
          order_index: nextOrder,
        })
        if (err) {
          throw new Error(friendlyError(err, 'Soal gagal disimpan.', { context: true }))
        }
      }
      await refresh(course.id)
      return `Soal ${kind === 'pretest' ? 'Pretest' : 'Posttest'} tersimpan.`
    },

    async deleteQuestion(question) {
      const { data: rows, error: err } = await supabase
        .from('quiz_questions').delete().eq('id', question.id).select('id')
      if (err) {
        throw new Error(friendlyError(err, 'Soal gagal dihapus.', { context: true }))
      }
      if (!rows || rows.length === 0) {
        throw new Error('Soal tidak terhapus. Kamu mungkin bukan pengampu kursus ini.')
      }
      const courseId = data.courses.find((c) =>
        (data.lessonsByCourse[c.id] ?? []).some((l) =>
          (data.quizzesByLesson[l.id] ?? []).some((q) => q.id === question.quiz_id)))?.id
      if (courseId) await refresh(courseId)
      return 'Soal dihapus.'
    },

    async saveAssignment(course, lesson, existing, draft, criteria) {
      if (!draft.title.trim()) throw new Error('Judul tugas tidak boleh kosong.')
      const filled = criteria.filter((c) => c.title.trim())
      if (filled.length === 0) throw new Error('Isi minimal 1 kriteria rubrik.')
      for (const c of filled) {
        if (!Number.isFinite(c.max_score) || c.max_score < 1) {
          throw new Error(`Nilai maks. kriteria "${c.title.trim()}" minimal 1.`)
        }
      }
      let assignmentId = existing?.id ?? null
      if (existing) {
        const { data: rows, error: err } = await supabase
          .from('assignments')
          .update({
            title: draft.title.trim(),
            description: draft.description.trim() || null,
          })
          .eq('id', existing.id)
          .select('id')
        if (err) {
          throw new Error(friendlyError(err, 'Penugasan gagal disimpan.', { context: true }))
        }
        if (!rows || rows.length === 0) {
          throw new Error('Penugasan tidak tersimpan. Kamu mungkin bukan pengampu kursus ini.')
        }
      } else {
        const { data: created, error: err } = await supabase
          .from('assignments')
          .insert({
            lesson_id: lesson.id,
            title: draft.title.trim(),
            description: draft.description.trim() || null,
            max_score: 100,
            kind: 'weekly',
            mini_project: true,
            evidence_kind: isSmpCourse(course) ? 'foto_atau_video' : 'file_atau_tautan',
          })
          .select('id')
          .single()
        if (err) {
          throw new Error(friendlyError(err, 'Penugasan gagal dibuat.', { context: true }))
        }
        assignmentId = (created as { id: string }).id
      }
      try {
        await saveRubric(
          assignmentId as string,
          'Rubrik Penilaian',
          filled.map((c) => ({
            title: c.title.trim(),
            description: null,
            max_score: Math.round(c.max_score),
          })),
        )
      } catch (err) {
        await refresh(course.id)
        throw new Error(
          `Tugas tersimpan, rubrik gagal: ${friendlyError(err, 'coba simpan lagi.')}`,
        )
      }
      await refresh(course.id)
      return 'Penugasan dan rubrik tersimpan.'
    },

    async saveForum(course, lesson, prompt) {
      const body = prompt.trim()
      if (!body) throw new Error('Topik diskusi tidak boleh kosong.')
      if (isSmpCourse(course)) {
        const { data: rows, error: err } = await supabase
          .from('lessons')
          .update({
            mentor_content: { ...(lesson.mentor_content ?? {}), forum: body },
          })
          .eq('id', lesson.id)
          .select('id')
        if (err) {
          throw new Error(friendlyError(err, 'Forum gagal disimpan.', { context: true }))
        }
        if (!rows || rows.length === 0) {
          throw new Error('Forum tidak tersimpan. Kamu mungkin bukan pengampu kursus ini.')
        }
      } else {
        const topic = (data.resourcesByLesson[lesson.id] ?? []).find(isTopicResource)
        if (topic) {
          const { data: rows, error: err } = await supabase
            .from('lesson_resources').update({ body }).eq('id', topic.id).select('id')
          if (err) {
            throw new Error(friendlyError(err, 'Forum gagal disimpan.', { context: true }))
          }
          if (!rows || rows.length === 0) {
            throw new Error('Forum tidak tersimpan. Kamu mungkin bukan pengampu kursus ini.')
          }
        } else {
          const { error: err } = await supabase.from('lesson_resources').insert({
            lesson_id: lesson.id,
            kind: 'reading',
            title: 'Topik diskusi',
            url: null,
            file_path: null,
            body,
          })
          if (err) {
            throw new Error(friendlyError(err, 'Forum gagal disimpan.', { context: true }))
          }
        }
      }
      await refresh(course.id)
      return 'Topik forum tersimpan.'
    },

    async saveKendali(course, lesson, existing, draft) {
      if (!draft.peran.trim()) throw new Error('Peran siswa tidak boleh kosong.')
      if (draft.adegan.length === 0) throw new Error('Isi minimal 1 adegan keputusan.')
      for (const [i, ad] of draft.adegan.entries()) {
        if (!ad.judul.trim() || !ad.situasi.trim()) {
          throw new Error(`Adegan ${i + 1}: judul dan brief wajib diisi.`)
        }
        if (ad.pilihan.some((x) => !x.teks.trim() || !x.akibat.trim())) {
          throw new Error(`Adegan ${i + 1}: semua pilihan A/B/C dan akibatnya wajib diisi.`)
        }
        if (ad.pilihan.filter((x) => x.tepat).length !== 1) {
          throw new Error(`Adegan ${i + 1}: tandai tepat satu pilihan yang tepat.`)
        }
        if (!ad.tantangan.trim()) {
          throw new Error(`Adegan ${i + 1}: tantangan jawaban ketik wajib diisi.`)
        }
        if (!ad.aspek.trim()) {
          throw new Error(`Adegan ${i + 1}: aspek yang dinilai wajib diisi.`)
        }
      }
      const { data: templates } = draft.templateIds.length
        ? await supabase.from('library_items').select('id,title').in('id', draft.templateIds)
        : { data: [] as { id: string; title: string }[] }
      const body = JSON.stringify({
        peran: draft.peran.trim(),
        intro: draft.intro.trim(),
        adegan: draft.adegan.map((ad) => ({
          judul: ad.judul.trim(), situasi: ad.situasi.trim(),
          pilihan: ad.pilihan.map((x) => ({ teks: x.teks.trim(), akibat: x.akibat.trim(), tepat: x.tepat })),
          penjelasan: ad.penjelasan.trim(), tantangan: ad.tantangan.trim(), aspek: ad.aspek.trim(),
        })),
        bekal: draft.bekal.split('\n').map((b) => b.trim()).filter(Boolean),
        template: (templates ?? []).map((t) => ({ id: t.id, judul: t.title })),
      })
      if (existing) {
        const { data: rows, error: err } = await supabase
          .from('lesson_resources').update({ body }).eq('id', existing.id).select('id')
        if (err) throw new Error(friendlyError(err, 'Ruang Kendali gagal disimpan.', { context: true }))
        if (!rows || rows.length === 0) {
          throw new Error('Ruang Kendali tidak tersimpan. Kamu mungkin bukan pengampu kursus ini.')
        }
      } else {
        const { error: err } = await supabase.from('lesson_resources').insert({
          lesson_id: lesson.id, kind: 'file',
          title: bahanTitle(course, lesson, 'kendali'),
          url: null, file_path: null, body,
        })
        if (err) throw new Error(friendlyError(err, 'Ruang Kendali gagal dibuat.', { context: true }))
      }
      await refresh(course.id)
      return 'Ruang Kendali Produksi tersimpan. Siswa langsung memainkannya di Pendukung Lainnya.'
    },

    async loadRubric(assignmentId) {
      const found = await fetchRubricForAssignment(assignmentId)
      if (!found) return []
      return found.criteria.map((c) => ({ title: c.title, max_score: c.max_score }))
    },
  }

  if (loading) return <div className="page"><p className="muted">Memuat kursus…</p></div>
  if (error && data.courses.length === 0) {
    return <div className="page"><p className="error-box">{error}</p></div>
  }

  return (
    <>
      {error && (
        <div className="page" style={{ paddingBottom: 0 }}>
          <p className="error-box">{error}</p>
        </div>
      )}
      <KelolaMateriView
        data={data}
        handlers={handlers}
        loadingCourseId={loadingCourseId}
        onSelectCourse={(courseId) => void loadCourse(courseId)}
      />
    </>
  )
}
