// Ruang Naskah SINEVERSE (27 Des 2026): menu khusus pembuatan naskah
// film. Alur Rencanakan → Tulis → Catatan Mentor → Ekspor.
// Format otomatis Courier 12, kartu adegan, panel adegan/tokoh/catatan,
// komentar mentor terikat baris, riwayat versi, impor/ekspor
// PDF/Word/Fountain, kirim ke Penugasan & Proyek Akhir, mode Cilik.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { isSmpStudent } from '../lib/childSafety'
import { friendlyError } from '../lib/friendlyError'
import { addSubmissionFiles, supabase, uploadFileToBucket } from '../lib/supabase'
import {
  CILIK_TYPES,
  ELEMENT_LABELS,
  MUDA_TYPES,
  TEMPLATES,
  buildScriptDocx,
  buildScriptPdf,
  card as makeCard,
  charactersOf,
  checkFormat,
  downloadBlob,
  el as makeEl,
  locationsOf,
  nextType,
  parseFountain,
  readDocxText,
  safeFilename,
  scriptStats,
  toFountain,
  type ElementType,
  type PaperSize,
  type SceneCard,
  type Screenplay,
  type ScreenplayComment,
  type ScreenplayVersion,
  type ScriptElement,
} from '../lib/ruangNaskah'
import {
  fetchAiHistory,
  sendAiMessage,
  type AiAction,
  type AiMessage,
  type AiQuota,
  type KerangkaItem,
} from '../lib/ruangNaskahAi'
import '../ruang-naskah.css'

type Step = 'rencanakan' | 'tulis' | 'catatan' | 'ekspor'
type PanelTab = 'adegan' | 'tokoh' | 'catatan'
type RightTab = 'mentor' | 'asisten'

interface AssignmentOption {
  id: string
  title: string
  courseId: string | null
  courseTitle: string
  lessonTitle: string
}

const localKey = (userId: string, id: string) => `ruang-naskah:${userId}:${id}`

// Jawaban AI memakai markdown ringan (**tebal**, `kode`, ### judul).
// Render aman tanpa HTML mentah supaya tanda ** tidak tampil apa adanya.
function renderAiText(text: string) {
  return text.split('\n').map((line, li) => {
    const clean = line.replace(/^#{1,4}\s*/, '').replace(/^\s*---+\s*$/, '')
    if (!clean.trim()) return null
    const parts = clean.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((part, pi) => {
      if (part.startsWith('**') && part.endsWith('**')) return <b key={pi}>{part.slice(2, -2)}</b>
      if (part.startsWith('`') && part.endsWith('`')) return <code key={pi}>{part.slice(1, -1)}</code>
      return <span key={pi}>{part.replace(/\*([^*]+)\*/g, '$1')}</span>
    })
    return <p key={li}>{parts}</p>
  })
}

function normalize(row: Screenplay): Screenplay {
  return {
    ...row,
    elements: Array.isArray(row.elements) ? row.elements : [],
    cards: Array.isArray(row.cards) ? row.cards : [],
    notes: row.notes ?? '',
  }
}

export default function RuangNaskahPage() {
  const { user, profile } = useAuth()
  const navigate = useNavigate()
  const cilik = isSmpStudent(profile)
  const [projects, setProjects] = useState<Screenplay[]>([])
  const [draft, setDraft] = useState<Screenplay | null>(null)
  const [step, setStep] = useState<Step>('tulis')
  const [panelTab, setPanelTab] = useState<PanelTab>('adegan')
  const [loading, setLoading] = useState(true)
  const [notice, setNotice] = useState<string | null>(null)
  const [noticeErr, setNoticeErr] = useState(false)
  const [saveState, setSaveState] = useState<'tersimpan' | 'menyimpan' | 'offline' | 'gagal'>('tersimpan')
  const [online, setOnline] = useState(() => navigator.onLine)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [focusMode, setFocusMode] = useState(false)
  const [dark, setDark] = useState(false)
  const [showActs, setShowActs] = useState(true)
  const [fontScale, setFontScale] = useState(1)
  const [paper, setPaper] = useState<PaperSize>('A4')
  const [search, setSearch] = useState('')
  const [replace, setReplace] = useState('')
  const [renameFrom, setRenameFrom] = useState('')
  const [renameTo, setRenameTo] = useState('')
  const [targetPages, setTargetPages] = useState(5)
  const [versions, setVersions] = useState<ScreenplayVersion[]>([])
  const [comments, setComments] = useState<ScreenplayComment[]>([])
  const [authorNames, setAuthorNames] = useState<Record<string, string>>({})
  const [commentBody, setCommentBody] = useState('')
  const [assignments, setAssignments] = useState<AssignmentOption[]>([])
  const [assignmentId, setAssignmentId] = useState('')
  const [processNote, setProcessNote] = useState('')
  const [finalProjects, setFinalProjects] = useState<{ id: string; title: string }[]>([])
  const [finalProjectId, setFinalProjectId] = useState('')
  const [busy, setBusy] = useState(false)
  const [rightTab, setRightTab] = useState<RightTab>('mentor')
  const [aiMessages, setAiMessages] = useState<AiMessage[]>([])
  const [aiInput, setAiInput] = useState('')
  const [aiSending, setAiSending] = useState(false)
  const [aiError, setAiError] = useState<string | null>(null)
  const [aiQuota, setAiQuota] = useState<AiQuota | null>(null)
  const [aiConsent, setAiConsent] = useState(false)
  const aiScrollRef = useRef<HTMLDivElement | null>(null)
  const aiInputRef = useRef<HTMLTextAreaElement | null>(null)
  const aiPanelRef = useRef<HTMLElement | null>(null)
  const [dragCardId, setDragCardId] = useState<string | null>(null)
  const importRef = useRef<HTMLInputElement | null>(null)
  const elementRefs = useRef(new Map<string, HTMLTextAreaElement>())
  const saveTimer = useRef<number | null>(null)
  const dirtyRef = useRef(false)
  const savedIdRef = useRef<string | null>(null)

  const readonly = !!draft && !!user && (draft.owner_id !== user.id || profile?.role === 'admin' || profile?.role === 'founder')
  const types = draft?.mode === 'cilik' ? CILIK_TYPES : MUDA_TYPES
  const stats = useMemo(() => scriptStats(draft?.elements ?? []), [draft])
  const characters = useMemo(() => charactersOf(draft?.elements ?? []), [draft])
  const locations = useMemo(() => locationsOf(draft?.elements ?? []), [draft])
  const issues = useMemo(() => checkFormat(draft?.elements ?? []), [draft])
  const selected = draft?.elements.find((e) => e.id === selectedId) ?? draft?.elements[0] ?? null
  const draftId = draft?.id ?? null
  const userId = user?.id ?? null

  const say = useCallback((msg: string, err = false) => {
    setNotice(msg)
    setNoticeErr(err)
  }, [])

  const persistLocal = useCallback(
    (d: Screenplay) => {
      if (!user) return
      try {
        localStorage.setItem(localKey(user.id, d.id), JSON.stringify({ savedAt: Date.now(), draft: d }))
      } catch {
        /* penyimpanan lokal penuh: server tetap jadi sumber utama */
      }
    },
    [user],
  )

  const saveRemote = useCallback(
    async (d: Screenplay): Promise<string | null> => {
      if (!user || d.owner_id !== user.id) return d.id
      if (!navigator.onLine) {
        setSaveState('offline')
        return null
      }
      setSaveState('menyimpan')
      try {
        if (d.id.startsWith('local-')) {
          // Ambil salinan lokal terbaru supaya edit saat pembuatan
          // pertama tidak tertimpa hasil insert.
          try {
            const raw = localStorage.getItem(localKey(user.id, d.id))
            if (raw) d = normalize((JSON.parse(raw) as { draft: Screenplay }).draft)
          } catch { /* pakai d apa adanya */ }
          const { data, error } = await supabase
            .from('screenplays')
            .insert({
              owner_id: user.id,
              title: d.title,
              author_name: d.author_name,
              template: d.template,
              mode: d.mode,
              elements: d.elements,
              cards: d.cards,
              notes: d.notes,
              shared_with_mentor: d.shared_with_mentor,
              assignment_id: d.assignment_id,
              final_project_id: d.final_project_id,
            })
            .select()
            .single()
          if (error) throw error
          const saved = normalize(data as Screenplay)
          savedIdRef.current = saved.id
          localStorage.removeItem(localKey(user.id, d.id))
          setDraft(saved)
          setProjects((p) => [saved, ...p.filter((x) => x.id !== d.id)])
          persistLocal(saved)
        } else {
          const { error } = await supabase
            .from('screenplays')
            .update({
              title: d.title,
              author_name: d.author_name,
              mode: d.mode,
              elements: d.elements,
              cards: d.cards,
              notes: d.notes,
              shared_with_mentor: d.shared_with_mentor,
              assignment_id: d.assignment_id,
              final_project_id: d.final_project_id,
            })
            .eq('id', d.id)
            .eq('owner_id', user.id)
          if (error) throw error
          setProjects((p) => p.map((x) => (x.id === d.id ? d : x)))
        }
        dirtyRef.current = false
        setSaveState('tersimpan')
        return d.id.startsWith('local-') ? savedIdRef.current : d.id
      } catch (err) {
        setSaveState('gagal')
        say(friendlyError(err, 'Naskah tersimpan di perangkat ini, tapi belum terkirim ke server.'), true)
        return null
      }
    },
    [persistLocal, say, user],
  )

  const updateDraft = useCallback(
    (patch: Partial<Screenplay>) => {
      setDraft((prev) => {
        if (!prev || (user && prev.owner_id !== user.id)) return prev
        const next = { ...prev, ...patch }
        persistLocal(next)
        dirtyRef.current = true
        if (saveTimer.current) window.clearTimeout(saveTimer.current)
        saveTimer.current = window.setTimeout(() => void saveRemote(next), 900)
        return next
      })
    },
    [persistLocal, saveRemote, user],
  )

  const openProject = useCallback(
    (p: Screenplay) => {
      let chosen = normalize(p)
      if (user && p.owner_id === user.id) {
        try {
          const raw = localStorage.getItem(localKey(user.id, p.id))
          if (raw) {
            const local = JSON.parse(raw) as { savedAt: number; draft: Screenplay }
            if (local.savedAt > +new Date(p.updated_at)) {
              chosen = normalize(local.draft)
              dirtyRef.current = true
              setSaveState(navigator.onLine ? 'menyimpan' : 'offline')
              if (navigator.onLine) window.setTimeout(() => void saveRemote(chosen), 400)
            }
          }
        } catch {
          /* abaikan salinan lokal rusak */
        }
      }
      setDraft(chosen)
      setSelectedId(chosen.elements[0]?.id ?? null)
      setAssignmentId(chosen.assignment_id ?? '')
      setFinalProjectId(chosen.final_project_id ?? '')
      setStep('tulis')
    },
    [saveRemote, user],
  )

  useEffect(() => {
    if (!user) return
    let alive = true
    ;(async () => {
      setLoading(true)
      const { data, error } = await supabase
        .from('screenplays')
        .select('*')
        .order('updated_at', { ascending: false })
      if (!alive) return
      if (error) {
        say(friendlyError(error, 'Ruang Naskah belum bisa dimuat. Coba muat ulang halaman.'), true)
        setLoading(false)
        return
      }
      const rows = ((data ?? []) as Screenplay[]).map(normalize)
      // Proyek lokal yang belum sempat terkirim (offline) tetap tampil.
      const locals: Screenplay[] = []
      try {
        for (let i = 0; i < localStorage.length; i += 1) {
          const k = localStorage.key(i)
          if (!k || !k.startsWith(`ruang-naskah:${user.id}:local-`)) continue
          const parsed = JSON.parse(localStorage.getItem(k) ?? '') as { draft: Screenplay }
          if (parsed.draft) locals.push(normalize(parsed.draft))
        }
      } catch {
        /* abaikan */
      }
      const all = [...locals, ...rows]
      setProjects(all)
      setLoading(false)
      if (all.length > 0) openProject(all[0])
    })()
    return () => {
      alive = false
    }
    // openProject stabil lewat useCallback; muat sekali per pengguna.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id])

  useEffect(() => {
    const on = () => {
      setOnline(true)
      if (draft && dirtyRef.current) void saveRemote(draft)
    }
    const off = () => {
      setOnline(false)
      setSaveState('offline')
    }
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
    }
  }, [draft, saveRemote])

  // Komentar + versi proyek aktif.
  useEffect(() => {
    if (!draft || draft.id.startsWith('local-')) {
      setComments([])
      setVersions([])
      return
    }
    let alive = true
    ;(async () => {
      const [cRes, vRes] = await Promise.all([
        supabase.from('screenplay_comments').select('*').eq('screenplay_id', draft.id).order('created_at'),
        supabase
          .from('screenplay_versions')
          .select('*')
          .eq('screenplay_id', draft.id)
          .order('created_at', { ascending: false }),
      ])
      if (!alive) return
      const cs = (cRes.data ?? []) as ScreenplayComment[]
      setComments(cs)
      setVersions((vRes.data ?? []) as ScreenplayVersion[])
      const ids = [...new Set(cs.map((c) => c.author_id))]
      if (ids.length) {
        const { data: profs } = await supabase.from('profiles').select('id,name,role').in('id', ids)
        if (alive && profs) {
          setAuthorNames(
            Object.fromEntries(
              (profs as { id: string; name: string | null; role: string }[]).map((p) => [
                p.id,
                p.role === 'mentor' ? 'Mentor Sineas' : p.name || 'Siswa SINEVERSE',
              ]),
            ),
          )
        }
      }
    })()
    return () => {
      alive = false
    }
  }, [draft?.id])

  // Persetujuan Asisten Naskah (sekali per pengguna, disimpan lokal).
  useEffect(() => {
    if (!userId) return
    try {
      setAiConsent(localStorage.getItem(`ruang-naskah-ai-consent:${userId}`) === '1')
    } catch {
      setAiConsent(false)
    }
  }, [userId])

  // Riwayat Asisten Naskah proyek aktif. Tabel belum ada / gagal baca
  // ditangani diam di lib: panel tetap jalan, riwayat kosong.
  useEffect(() => {
    setAiError(null)
    setAiQuota(null)
    if (!draftId || draftId.startsWith('local-')) {
      setAiMessages([])
      return
    }
    let alive = true
    void fetchAiHistory(draftId).then((rows) => {
      if (alive) setAiMessages(rows)
    })
    return () => {
      alive = false
    }
  }, [draftId])

  // Chat selalu menggulir ke pesan terbaru.
  useEffect(() => {
    const node = aiScrollRef.current
    if (node && step === 'tulis' && rightTab === 'asisten') {
      node.scrollTop = node.scrollHeight
    }
  }, [aiMessages, aiSending, step, rightTab])

  // Pilihan penugasan + proyek akhir.
  useEffect(() => {
    if (!user || profile?.role !== 'siswa') return
    let alive = true
    ;(async () => {
      const [aRes, lRes, mRes, cRes, fRes] = await Promise.all([
        supabase.from('assignments').select('id,title,lesson_id').limit(300),
        supabase.from('lessons').select('id,title,module_id').limit(300),
        supabase.from('modules').select('id,course_id').limit(100),
        supabase.from('courses').select('id,title').limit(50),
        supabase.from('final_projects').select('id,title').eq('owner_id', user.id),
      ])
      if (!alive) return
      const lessons = new Map(
        ((lRes.data ?? []) as { id: string; title: string; module_id: string }[]).map((l) => [l.id, l]),
      )
      const modules = new Map(
        ((mRes.data ?? []) as { id: string; course_id: string }[]).map((m) => [m.id, m.course_id]),
      )
      const courses = new Map(
        ((cRes.data ?? []) as { id: string; title: string }[]).map((c) => [c.id, c.title]),
      )
      const opts = ((aRes.data ?? []) as { id: string; title: string; lesson_id: string }[])
        .map((a) => {
          const lesson = lessons.get(a.lesson_id)
          const courseId = lesson ? modules.get(lesson.module_id) ?? null : null
          return {
            id: a.id,
            title: a.title,
            courseId,
            courseTitle: courseId ? courses.get(courseId) ?? '' : '',
            lessonTitle: lesson?.title ?? '',
          }
        })
        .sort((x, y) => {
          const sx = x.courseTitle.includes('Skenario') ? 0 : 1
          const sy = y.courseTitle.includes('Skenario') ? 0 : 1
          return sx - sy || x.courseTitle.localeCompare(y.courseTitle) || x.title.localeCompare(y.title)
        })
      setAssignments(opts)
      setFinalProjects((fRes.data ?? []) as { id: string; title: string }[])
    })()
    return () => {
      alive = false
    }
  }, [user, profile?.role])

  async function createProject(templateKey: string, imported?: { title: string; elements: ScriptElement[] }) {
    if (!user) return
    const tpl = TEMPLATES.find((t) => t.key === templateKey) ?? TEMPLATES[0]
    const mode: 'muda' | 'cilik' = cilik || templateKey === 'cilik' ? 'cilik' : 'muda'
    const base: Screenplay = {
      id: `local-${Date.now().toString(36)}`,
      owner_id: user.id,
      title: imported?.title || tpl.title,
      author_name: profile?.name ?? null,
      template: tpl.key,
      mode,
      elements: imported?.elements ?? tpl.elements(),
      cards: imported ? [] : tpl.cards(),
      notes: '',
      shared_with_mentor: false,
      assignment_id: null,
      final_project_id: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }
    setProjects((p) => [base, ...p])
    setDraft(base)
    setSelectedId(base.elements[0]?.id ?? null)
    setStep('rencanakan')
    persistLocal(base)
    dirtyRef.current = true
    await saveRemote(base)
    say(`Naskah "${base.title}" dibuat. Mulai dari Kartu Adegan, lalu tulis.`)
  }

  async function deleteProject() {
    if (!draft || !user || readonly) return
    if (!window.confirm(`Hapus naskah "${draft.title}"? Komentar dan riwayat versinya ikut terhapus.`)) return
    try {
      if (!draft.id.startsWith('local-')) {
        const { error } = await supabase.from('screenplays').delete().eq('id', draft.id).eq('owner_id', user.id)
        if (error) throw error
      }
      localStorage.removeItem(localKey(user.id, draft.id))
      const rest = projects.filter((p) => p.id !== draft.id)
      setProjects(rest)
      setDraft(null)
      if (rest.length) openProject(rest[0])
      say('Naskah terhapus.')
    } catch (err) {
      say(friendlyError(err, 'Naskah gagal dihapus.'), true)
    }
  }

  // ------------------------------------------------------------- elemen
  function setElements(elements: ScriptElement[]) {
    updateDraft({ elements })
  }
  function patchElement(id: string, patch: Partial<ScriptElement>) {
    if (!draft) return
    setElements(draft.elements.map((e) => (e.id === id ? { ...e, ...patch } : e)))
  }
  function addElementAfter(id: string | null, type?: ElementType) {
    if (!draft) return
    const idx = id ? draft.elements.findIndex((e) => e.id === id) : draft.elements.length - 1
    const prev = draft.elements[idx]
    const created = makeEl(type ?? nextType(prev?.type ?? 'scene', draft.mode), '', prev?.act ?? 1)
    const next = [...draft.elements]
    next.splice(idx + 1, 0, created)
    setElements(next)
    setSelectedId(created.id)
    requestAnimationFrame(() => elementRefs.current.get(created.id)?.focus())
  }
  function removeElement(id: string) {
    if (!draft || draft.elements.length <= 1) return
    const idx = draft.elements.findIndex((e) => e.id === id)
    const next = draft.elements.filter((e) => e.id !== id)
    setElements(next)
    const focus = next[Math.max(0, idx - 1)]
    setSelectedId(focus?.id ?? null)
    requestAnimationFrame(() => focus && elementRefs.current.get(focus.id)?.focus())
  }
  function moveElement(id: string, dir: -1 | 1) {
    if (!draft) return
    const idx = draft.elements.findIndex((e) => e.id === id)
    const to = idx + dir
    if (idx < 0 || to < 0 || to >= draft.elements.length) return
    const next = [...draft.elements]
    ;[next[idx], next[to]] = [next[to], next[idx]]
    setElements(next)
  }
  function focusElement(id: string) {
    setStep('tulis')
    setSelectedId(id)
    requestAnimationFrame(() => {
      const node = elementRefs.current.get(id)
      node?.focus()
      node?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    })
  }

  function applySuggestion(text: string) {
    if (!draft || !selected || readonly) return
    if (selected.type === 'scene') {
      if (text === 'INT.' || text === 'EXT.') {
        const rest = selected.text.replace(/^(INT\.|EXT\.|INT\/EXT\.|I\/E\.)\s*/i, '')
        patchElement(selected.id, { text: `${text} ${rest || 'TEMPAT - SIANG'}` })
      } else if (/^(PAGI|SIANG|SORE|MALAM)$/.test(text)) {
        const base = selected.text.replace(/\s*-\s*(PAGI|SIANG|SORE|MALAM|SUBUH)\s*$/i, '')
        patchElement(selected.id, { text: `${base || 'INT. TEMPAT'} - ${text}` })
      } else {
        const prefix = /^(INT\.|EXT\.)/i.exec(selected.text)?.[1].toUpperCase() ?? 'INT.'
        const time = /-\s*(PAGI|SIANG|SORE|MALAM)\s*$/i.exec(selected.text)?.[1].toUpperCase() ?? 'SIANG'
        patchElement(selected.id, { text: `${prefix} ${text} - ${time}` })
      }
    } else {
      patchElement(selected.id, { text })
    }
  }

  const suggestions = useMemo(() => {
    if (!selected) return []
    if (selected.type === 'scene') return ['INT.', 'EXT.', ...locations, 'PAGI', 'SIANG', 'SORE', 'MALAM']
    if (selected.type === 'character') return characters.map((c) => c.name)
    if (selected.type === 'transition') return ['CUT TO:', 'FADE OUT.', 'TAMAT']
    if (selected.type === 'parenthetical') return ['(pelan)', '(tersenyum)', '(berbisik)', '(ragu)']
    return []
  }, [selected, locations, characters])

  function doSearchReplace() {
    if (!draft || !search) return
    let count = 0
    const elements = draft.elements.map((e) => {
      if (!e.text.includes(search)) return e
      count += e.text.split(search).length - 1
      return { ...e, text: e.text.split(search).join(replace) }
    })
    if (count === 0) {
      say(`Kata "${search}" tidak ditemukan.`, true)
      return
    }
    setElements(elements)
    say(`${count} kata diganti dari "${search}" menjadi "${replace}".`)
  }

  function doRenameCharacter() {
    if (!draft || !renameFrom.trim() || !renameTo.trim()) return
    const from = renameFrom.trim().toUpperCase()
    const to = renameTo.trim().toUpperCase()
    let count = 0
    const elements = draft.elements.map((e) => {
      if (e.type === 'character' && e.text.trim().toUpperCase() === from) {
        count += 1
        return { ...e, text: to }
      }
      return e
    })
    if (!count) {
      say(`Tokoh "${from}" tidak ditemukan.`, true)
      return
    }
    setElements(elements)
    setRenameFrom('')
    setRenameTo('')
    say(`Nama tokoh ${from} diganti menjadi ${to} di ${count} baris.`)
  }

  // --------------------------------------------------------------- kartu
  function setCards(cards: SceneCard[]) {
    updateDraft({ cards })
  }
  function patchCard(id: string, patch: Partial<SceneCard>) {
    if (!draft) return
    setCards(draft.cards.map((c) => (c.id === id ? { ...c, ...patch } : c)))
  }
  function moveCard(id: string, dir: -1 | 1) {
    if (!draft) return
    const idx = draft.cards.findIndex((c) => c.id === id)
    const to = idx + dir
    if (idx < 0 || to < 0 || to >= draft.cards.length) return
    const next = [...draft.cards]
    ;[next[idx], next[to]] = [next[to], next[idx]]
    setCards(next)
  }
  function cardToScene(c: SceneCard) {
    if (!draft) return
    const scene = makeEl('scene', `INT. ${c.title.toUpperCase() || 'TEMPAT'} - SIANG`, c.act)
    const action = makeEl('action', c.summary || '', c.act)
    setElements([...draft.elements, scene, action])
    setStep('tulis')
    setSelectedId(action.id)
    say('Kartu dijadikan adegan di akhir naskah. Tinggal lengkapi dialognya.')
  }

  // ------------------------------------------------------ versi & mentor
  async function snapshot(label: string): Promise<boolean> {
    if (!draft || !user || readonly) return false
    let screenplayId = draft.id
    if (draft.id.startsWith('local-')) {
      const savedId = await saveRemote(draft)
      if (!savedId) return false
      screenplayId = savedId
    }
    const { data, error } = await supabase
      .from('screenplay_versions')
      .insert({
        screenplay_id: screenplayId,
        owner_id: user.id,
        label,
        snapshot: { title: draft.title, elements: draft.elements, cards: draft.cards, notes: draft.notes },
      })
      .select()
      .single()
    if (error) {
      say(friendlyError(error, 'Riwayat versi gagal disimpan.'), true)
      return false
    }
    setVersions((v) => [data as ScreenplayVersion, ...v])
    return true
  }

  async function shareToMentor() {
    if (!draft || readonly) return
    const nextShared = !draft.shared_with_mentor
    updateDraft({ shared_with_mentor: nextShared })
    const ok = await saveRemote({ ...draft, shared_with_mentor: nextShared })
    if (!ok) return
    if (nextShared) await snapshot('Dikirim ke Mentor Sineas')
    say(
      nextShared
        ? 'Naskah dibagikan ke Mentor Sineas. Mentor bisa membaca dan memberi catatan di baris naskah.'
        : 'Pembagian ke mentor dimatikan. Mentor tidak bisa lagi membuka naskah ini.',
    )
  }

  function restoreVersion(v: ScreenplayVersion) {
    if (!draft || readonly) return
    if (!window.confirm(`Pulihkan versi "${v.label}"? Isi naskah sekarang akan diganti.`)) return
    updateDraft({
      title: v.snapshot.title,
      elements: v.snapshot.elements,
      cards: v.snapshot.cards,
      notes: v.snapshot.notes,
    })
    say(`Versi "${v.label}" dipulihkan.`)
  }

  function versionDiff(v: ScreenplayVersion): string {
    if (!draft) return ''
    const before = new Set(v.snapshot.elements.map((e) => `${e.type}:${e.text.trim()}`))
    const now = new Set(draft.elements.map((e) => `${e.type}:${e.text.trim()}`))
    const added = [...now].filter((x) => !before.has(x)).length
    const removed = [...before].filter((x) => !now.has(x)).length
    return `Dibanding naskah sekarang: ${added} baris baru/berubah, ${removed} baris lama hilang/berubah.`
  }

  async function addComment() {
    if (!draft || !user || !commentBody.trim()) return
    if (draft.id.startsWith('local-')) {
      say('Simpan naskah ke server dulu sebelum memberi catatan.', true)
      return
    }
    setBusy(true)
    try {
      const { data, error } = await supabase
        .from('screenplay_comments')
        .insert({
          screenplay_id: draft.id,
          author_id: user.id,
          element_id: selected?.id ?? null,
          quote: selected?.text.trim().slice(0, 500) || null,
          body: commentBody.trim(),
        })
        .select()
        .single()
      if (error) throw error
      setComments((c) => [...c, data as ScreenplayComment])
      setCommentBody('')
      say('Catatan tersimpan di baris yang dipilih.')
    } catch (err) {
      say(friendlyError(err, 'Catatan gagal disimpan.'), true)
    } finally {
      setBusy(false)
    }
  }

  async function toggleResolved(c: ScreenplayComment) {
    const { error } = await supabase
      .from('screenplay_comments')
      .update({ resolved: !c.resolved })
      .eq('id', c.id)
    if (error) {
      say(friendlyError(error, 'Status catatan gagal diubah.'), true)
      return
    }
    setComments((all) => all.map((x) => (x.id === c.id ? { ...x, resolved: !x.resolved } : x)))
  }

  // ------------------------------------------------------------- ekspor
  const author = draft?.author_name || profile?.name || 'Siswa SINEVERSE'
  function exportPdf() {
    if (!draft) return
    downloadBlob(buildScriptPdf(draft.title, author, draft.elements, paper), `${safeFilename(draft.title)}.pdf`)
    say('PDF naskah terunduh: Courier 12, halaman judul, tanpa watermark.')
  }
  function exportDocx() {
    if (!draft) return
    downloadBlob(buildScriptDocx(draft.title, author, draft.elements, paper), `${safeFilename(draft.title)}.docx`)
    say('File Word (.docx) terunduh dan bisa dibuka di Microsoft Word / Google Docs.')
  }
  function exportFountain() {
    if (!draft) return
    downloadBlob(
      new Blob([toFountain(draft.title, author, draft.elements)], { type: 'text/plain;charset=utf-8' }),
      `${safeFilename(draft.title)}.fountain`,
    )
    say('File Fountain terunduh. Format terbuka ini bisa dibuka di software naskah lain.')
  }

  async function importFile(file: File) {
    try {
      const lower = file.name.toLowerCase()
      let text: string
      if (lower.endsWith('.docx')) text = await readDocxText(file)
      else if (lower.endsWith('.fountain') || lower.endsWith('.txt')) text = await file.text()
      else {
        say('Format impor yang didukung: .fountain, .txt, dan .docx.', true)
        return
      }
      const parsed = parseFountain(text)
      await createProject(cilik ? 'cilik' : 'kosong', {
        title: parsed.title || file.name.replace(/\.[^.]+$/, ''),
        elements: parsed.elements,
      })
      say(`Naskah "${file.name}" terimpor jadi proyek baru. Periksa formatnya di langkah Tulis.`)
    } catch (err) {
      say(friendlyError(err, 'File gagal diimpor.'), true)
    }
  }

  async function sendToAssignment() {
    if (!draft || !user || readonly) return
    const opt = assignments.find((a) => a.id === assignmentId)
    if (!opt) {
      say('Pilih penugasan tujuan dulu.', true)
      return
    }
    if (!opt.courseId) {
      say('Kursus penugasan ini tidak bisa ditentukan, file tidak bisa diunggah.', true)
      return
    }
    if (processNote.trim().length < 10) {
      say('Catatan proses wajib diisi minimal 10 karakter. Ceritakan cara kamu menulis naskah ini.', true)
      return
    }
    setBusy(true)
    try {
      await saveRemote(draft)
      const { data: existing } = await supabase
        .from('submissions')
        .select('id,version')
        .eq('assignment_id', opt.id)
        .eq('user_id', user.id)
      const version = Math.max(0, ...((existing ?? []) as { version: number }[]).map((s) => s.version ?? 0)) + 1
      const pdf = buildScriptPdf(draft.title, author, draft.elements, paper)
      const file = new File([pdf], `${safeFilename(draft.title)}.pdf`, { type: 'application/pdf' })
      const path = `${opt.courseId}/${opt.id}/${user.id}/v${version}-${Date.now().toString(36)}-${file.name}`
      const uploaded = await uploadFileToBucket('submission-files', path, file)
      const { data: inserted, error } = await supabase
        .from('submissions')
        .insert({
          assignment_id: opt.id,
          user_id: user.id,
          content: processNote.trim(),
          file_url: uploaded.url,
          version,
          is_draft: false,
        })
        .select()
        .single()
      if (error) throw error
      try {
        await addSubmissionFiles((inserted as { id: string }).id, [
          { file_path: uploaded.path, file_name: file.name, file_size: file.size },
        ])
      } catch {
        /* file pertama tetap bisa dibuka dari file_url */
      }
      updateDraft({ assignment_id: opt.id })
      await snapshot(`Terkirim ke Penugasan: ${opt.title}`)
      say(`Naskah terkirim ke Penugasan "${opt.title}" sebagai versi ${version}. Mentor menilai versi terkirim ini.`)
    } catch (err) {
      say(friendlyError(err, 'Naskah gagal dikirim ke Penugasan.'), true)
    } finally {
      setBusy(false)
    }
  }

  async function sendToFinalProject() {
    if (!draft || readonly) return
    if (!finalProjectId) {
      say('Pilih Proyek Akhir tujuan dulu. Kalau belum ada, buat di menu Proyek Akhir.', true)
      return
    }
    setBusy(true)
    try {
      updateDraft({ final_project_id: finalProjectId })
      const ok = await saveRemote({ ...draft, final_project_id: finalProjectId })
      if (!ok) return
      await snapshot('Dikaitkan ke Proyek Akhir')
      say('Naskah dikaitkan ke Proyek Akhir. Membuka halaman Proyek Akhir…')
      navigate(`/proyek-akhir/${finalProjectId}`)
    } finally {
      setBusy(false)
    }
  }

  // ------------------------------------------------------- Asisten Naskah
  const aiCilik = draft?.mode === 'cilik' || cilik
  const aiLocal = !draft || draft.id.startsWith('local-')
  const aiDisabled = readonly || aiLocal || !online || !aiConsent || aiSending

  function openAsisten() {
    setFocusMode(false)
    setStep('tulis')
    setRightTab('asisten')
    requestAnimationFrame(() => {
      aiPanelRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' })
    })
  }

  function acceptAiConsent() {
    if (!user) return
    try {
      localStorage.setItem(`ruang-naskah-ai-consent:${user.id}`, '1')
    } catch {
      /* tetap izinkan sesi ini */
    }
    setAiConsent(true)
    requestAnimationFrame(() => aiInputRef.current?.focus())
  }

  async function sendAi(text: string, action?: AiAction) {
    const clean = text.trim()
    if (!draft || !clean || aiDisabled) return
    const tempId = `ai-temp-${Date.now().toString(36)}`
    setAiError(null)
    setAiSending(true)
    setAiMessages((m) => [
      ...m,
      {
        id: tempId,
        role: 'user',
        kind: action ?? 'chat',
        content: clean,
        kerangka: null,
        created_at: new Date().toISOString(),
      },
    ])
    try {
      const res = await sendAiMessage(draft.id, clean, action)
      if (res.quota) setAiQuota(res.quota)
      else if (res.quota_exhausted) {
        setAiQuota((q) => (q ? { ...q, remaining: 0, used: q.limit } : q))
      }
      setAiMessages((m) => [
        ...m,
        {
          id: `ai-${Date.now().toString(36)}`,
          role: 'ai',
          kind: action ?? 'chat',
          content: res.reply,
          kerangka: res.kerangka,
          created_at: new Date().toISOString(),
        },
      ])
    } catch (err) {
      // Pertanyaan dikembalikan ke kolom ketik supaya bisa dicoba lagi.
      setAiMessages((m) => m.filter((x) => x.id !== tempId))
      setAiInput(clean)
      setAiError(err instanceof Error ? err.message : 'Asisten Naskah sedang mengalami kendala. Coba lagi sebentar lagi.')
    } finally {
      setAiSending(false)
    }
  }

  function sendAiFromInput() {
    const text = aiInput.trim()
    if (!text || aiDisabled) return
    setAiInput('')
    void sendAi(text)
  }

  function aiShortcut(action: AiAction) {
    if (!draft || aiDisabled) return
    const title = draft.title.trim() || 'naskahku'
    if (action === 'kerangka') {
      const typed = aiInput.trim().replace(/^ideku\s*:\s*/i, '').trim()
      if (!typed) {
        setAiInput('Ideku: ')
        requestAnimationFrame(() => aiInputRef.current?.focus())
        return
      }
      setAiInput('')
      void sendAi(`Buatkan kerangka adegan 3 babak dari ideku: ${typed}`, 'kerangka')
      return
    }
    const presets: Record<Exclude<AiAction, 'kerangka'>, string> = {
      arah: `Beri aku beberapa pilihan arah cerita untuk naskahku "${title}" dan bantu aku memilihnya dengan pertanyaan, tanpa menuliskan adeganku.`,
      ejaan: `Bantu rapikan ejaan dan format naskahku "${title}". Tunjukkan bagian yang perlu kuperbaiki dan alasannya, jangan ubah kata-kataku sendiri.`,
      latihan:
        'Beri aku contoh latihan berlabel "Contoh Latihan" untuk melatih menulis adegan dan dialog. Contoh ini hanya untuk latihan, tidak untuk dikirim ke penugasan, dan jangan ambil dari tugasku.',
      struktur: `Cek struktur 3 babak naskahku "${title}". Bagian mana yang masih lemah, dan pertanyaan apa yang harus kujawab sendiri untuk memperbaikinya?`,
      istilah: `Jelaskan istilah-istilah naskah film yang penting untuk naskahku "${title}" dengan bahasa sederhana dan contoh singkat.`,
    }
    void sendAi(presets[action], action)
  }

  function applyKerangka(kerangka: KerangkaItem[]) {
    if (!draft || readonly || kerangka.length === 0) return
    const hasCards = draft.cards.some((c) => c.title.trim() || c.summary.trim())
    if (
      hasCards &&
      !window.confirm('Kartu Adegan yang sudah ada akan diganti kerangka ini. Lanjutkan?')
    ) {
      return
    }
    setCards(kerangka.map((k) => makeCard(k.act, k.title, k.summary)))
    setStep('rencanakan')
    say('Kerangka dipasang jadi Kartu Adegan. Periksa dan ubah sesukamu, lalu tulis adegannya sendiri.')
  }

  // ------------------------------------------------------------------ UI
  if (!user) return <div className="page"><p className="muted">Masuk dulu untuk membuka Ruang Naskah.</p></div>

  const steps: { key: Step; label: string; sub: string }[] = [
    { key: 'rencanakan', label: '1. Rencanakan', sub: 'Kartu Adegan' },
    { key: 'tulis', label: '2. Tulis', sub: 'Format otomatis' },
    { key: 'catatan', label: '3. Catatan Mentor', sub: 'Komentar & versi' },
    { key: 'ekspor', label: '4. Ekspor', sub: 'PDF · Word · Kirim' },
  ]

  return (
    <div className={`rn-page ${focusMode ? 'rn-focus' : ''}`}>
      <header className="rn-hero">
        <div className="rn-hero-row">
          <div>
            <h1>Ruang Naskah</h1>
            <p>
              Tulis naskah film dengan format standar yang merapikan dirinya sendiri.
              Gratis penuh, tanpa watermark, tanpa batas proyek.
            </p>
          </div>
          <span className={`rn-save ${online && saveState !== 'offline' ? '' : 'off'}`}>
            {!online || saveState === 'offline'
              ? 'Offline — tersimpan di perangkat, sinkron saat online'
              : saveState === 'menyimpan'
                ? 'Menyimpan otomatis…'
                : saveState === 'gagal'
                  ? 'Tersimpan di perangkat, belum ke server'
                  : 'Tersimpan otomatis'}
          </span>
        </div>
      </header>

      {notice && <div className={`rn-notice ${noticeErr ? 'err' : ''}`} role="status">{notice}</div>}

      <h2 style={{ margin: '4px 0 8px' }}>Naskahku{profile?.role === 'mentor' ? ' & naskah siswa terbagi' : ''}</h2>
      {loading ? (
        <p className="rn-muted">Memuat naskah…</p>
      ) : projects.length === 0 ? (
        <p className="rn-muted">Belum ada naskah. Pilih template di bawah untuk mulai.</p>
      ) : (
        <div className="rn-projects">
          {projects.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`rn-project ${draft?.id === p.id ? 'active' : ''}`}
              onClick={() => openProject(p)}
            >
              <b>{p.title}</b>
              <span>
                {p.owner_id !== user.id ? 'Milik siswa · baca + catatan' : p.mode === 'cilik' ? 'Mode Sineas Cilik' : 'Sineas Muda'}
                {' · '}
                {scriptStats(p.elements).pages} halaman
                {p.shared_with_mentor && p.owner_id === user.id ? ' · dibagikan ke mentor' : ''}
              </span>
            </button>
          ))}
        </div>
      )}

      {profile?.role !== 'admin' && profile?.role !== 'founder' && (
      <div className="rn-templates">
        {TEMPLATES.filter((t) => (cilik ? t.key === 'cilik' || t.key === 'kosong' : t.key !== 'cilik')).map((t) => (
          <button key={t.key} type="button" className="rn-template" onClick={() => void createProject(t.key)}>
            <b>+ {t.label}</b>
            <span>{t.desc}</span>
          </button>
        ))}
        <button type="button" className="rn-template" onClick={() => importRef.current?.click()}>
          <b>Impor naskah lama</b>
          <span>Fountain (.fountain), teks (.txt), atau Word (.docx).</span>
        </button>
        <input
          ref={importRef}
          type="file"
          accept=".fountain,.txt,.docx"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) void importFile(f)
            e.target.value = ''
          }}
        />
      </div>
      )}

      {!draft ? (
        <div className="rn-panel">
          <h2>Mulai naskah pertamamu</h2>
          <p className="rn-muted">
            Pilih template di atas. Kamu cukup menulis isinya — font Courier 12, margin, posisi
            dialog, dan halaman judul diatur otomatis seperti software naskah profesional.
          </p>
        </div>
      ) : (
        <>
          <div className="rn-toolbar">
            <input
              className="rn-input"
              style={{ maxWidth: 380, fontWeight: 800, fontSize: 18 }}
              value={draft.title}
              disabled={readonly}
              maxLength={200}
              onChange={(e) => updateDraft({ title: e.target.value })}
              aria-label="Judul naskah"
            />
            <input
              className="rn-input"
              style={{ maxWidth: 240 }}
              value={draft.author_name ?? ''}
              disabled={readonly}
              maxLength={200}
              placeholder="Nama penulis"
              onChange={(e) => updateDraft({ author_name: e.target.value })}
              aria-label="Nama penulis"
            />
            {!readonly && (
              <>
                <button
                  type="button"
                  className={`rn-btn ${draft.mode === 'cilik' ? 'on' : ''}`}
                  onClick={() => updateDraft({ mode: draft.mode === 'cilik' ? 'muda' : 'cilik' })}
                >
                  Mode Cilik 4 elemen: {draft.mode === 'cilik' ? 'Aktif' : 'Nonaktif'}
                </button>
                <button type="button" className="rn-btn danger" onClick={() => void deleteProject()}>
                  Hapus naskah
                </button>
              </>
            )}
            {readonly && <span className="rn-save">Mode mentor: baca + beri catatan, teks siswa tidak bisa diubah</span>}
          </div>

          <div className="rn-steps-row">
            <nav className="rn-steps" aria-label="Langkah Ruang Naskah">
              {steps.map((s) => (
                <button
                  key={s.key}
                  type="button"
                  className={`rn-step ${step === s.key ? 'active' : ''}`}
                  onClick={() => setStep(s.key)}
                >
                  {s.label}
                  <small>{s.sub}</small>
                </button>
              ))}
            </nav>
            <button type="button" className="rn-btn navy rn-ai-open" onClick={openAsisten}>
              ✦ Asisten Naskah
            </button>
          </div>

          {step === 'rencanakan' && (
            <section>
              <p className="rn-muted">
                Susun ceritamu per babak dulu. Geser kartu untuk mengubah urutan, lalu ketuk
                “Jadikan Adegan” untuk memasukkannya ke naskah.
              </p>
              <div className="rn-cards">
                {([1, 2, 3] as const).map((act) => (
                  <div key={act} className={`rn-actcol a${act}`}>
                    <h3>Babak {act}{act === 1 ? ' — Awal' : act === 2 ? ' — Tengah' : ' — Akhir'}</h3>
                    {draft.cards.filter((c) => c.act === act).map((c) => (
                      <article
                        key={c.id}
                        className="rn-card"
                        draggable={!readonly}
                        onDragStart={() => setDragCardId(c.id)}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={() => {
                          if (!dragCardId || dragCardId === c.id) return
                          const next = [...draft.cards]
                          const from = next.findIndex((x) => x.id === dragCardId)
                          const to = next.findIndex((x) => x.id === c.id)
                          const [moved] = next.splice(from, 1)
                          next.splice(to, 0, { ...moved, act: c.act })
                          setCards(next)
                          setDragCardId(null)
                        }}
                      >
                        <input
                          value={c.title}
                          disabled={readonly}
                          placeholder="Judul adegan"
                          onChange={(e) => patchCard(c.id, { title: e.target.value })}
                          aria-label="Judul kartu adegan"
                        />
                        <textarea
                          value={c.summary}
                          disabled={readonly}
                          placeholder="Apa yang terjadi di adegan ini?"
                          onChange={(e) => patchCard(c.id, { summary: e.target.value })}
                          aria-label="Ringkasan kartu adegan"
                        />
                        {!readonly && (
                          <div className="rn-card-actions">
                            <button type="button" className="rn-btn primary" onClick={() => cardToScene(c)}>
                              Jadikan Adegan
                            </button>
                            <button type="button" className="rn-btn" onClick={() => moveCard(c.id, -1)}>Naik</button>
                            <button type="button" className="rn-btn" onClick={() => moveCard(c.id, 1)}>Turun</button>
                            <select
                              className="rn-select"
                              style={{ width: 'auto', padding: '6px 8px' }}
                              value={c.act}
                              onChange={(e) => patchCard(c.id, { act: Number(e.target.value) as 1 | 2 | 3 })}
                              aria-label="Babak kartu"
                            >
                              <option value={1}>Babak 1</option>
                              <option value={2}>Babak 2</option>
                              <option value={3}>Babak 3</option>
                            </select>
                            <button
                              type="button"
                              className="rn-btn danger"
                              onClick={() => setCards(draft.cards.filter((x) => x.id !== c.id))}
                            >
                              Hapus
                            </button>
                          </div>
                        )}
                      </article>
                    ))}
                    {!readonly && (
                      <button
                        type="button"
                        className="rn-btn"
                        onClick={() => setCards([...draft.cards, makeCard(act, '', '')])}
                      >
                        + Kartu Babak {act}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {step === 'tulis' && (
            <div className="rn-grid">
              <aside className="rn-panel rn-side">
                <div className="rn-tabs">
                  {(['adegan', 'tokoh', 'catatan'] as PanelTab[]).map((t) => (
                    <button
                      key={t}
                      type="button"
                      className={`rn-tab ${panelTab === t ? 'active' : ''}`}
                      onClick={() => setPanelTab(t)}
                    >
                      {t === 'adegan' ? 'Adegan' : t === 'tokoh' ? 'Tokoh' : 'Catatan'}
                    </button>
                  ))}
                </div>
                {panelTab === 'adegan' && (
                  <div className="rn-list">
                    {draft.elements.filter((e) => e.type === 'scene').length === 0 && (
                      <p className="rn-muted">Belum ada adegan. Tambahkan baris Kepala Adegan.</p>
                    )}
                    {draft.elements.filter((e) => e.type === 'scene').map((e, i) => (
                      <button key={e.id} type="button" className="rn-list-item" onClick={() => focusElement(e.id)}>
                        {i + 1}. {e.text.trim() || '(kepala adegan kosong)'}
                        <small>Babak {e.act}</small>
                      </button>
                    ))}
                  </div>
                )}
                {panelTab === 'tokoh' && (
                  <>
                    <div className="rn-list">
                      {characters.length === 0 && <p className="rn-muted">Tokoh muncul otomatis dari baris Tokoh.</p>}
                      {characters.map((c) => (
                        <div key={c.name} className="rn-list-item">
                          <b>{c.name}</b>
                          <small>{c.dialogues} dialog</small>
                        </div>
                      ))}
                    </div>
                    {!readonly && characters.length > 0 && (
                      <>
                        <label className="rn-label">Ganti nama tokoh sekaligus</label>
                        <select className="rn-select" value={renameFrom} onChange={(e) => setRenameFrom(e.target.value)}>
                          <option value="">Pilih tokoh…</option>
                          {characters.map((c) => (
                            <option key={c.name} value={c.name}>{c.name}</option>
                          ))}
                        </select>
                        <input
                          className="rn-input"
                          style={{ marginTop: 8 }}
                          value={renameTo}
                          placeholder="Nama baru"
                          onChange={(e) => setRenameTo(e.target.value)}
                        />
                        <button type="button" className="rn-btn primary" style={{ marginTop: 8 }} onClick={doRenameCharacter}>
                          Ganti di semua baris
                        </button>
                      </>
                    )}
                  </>
                )}
                {panelTab === 'catatan' && (
                  <>
                    <p className="rn-muted">Catatan bebas untuk dirimu: ide, riset, pengingat revisi.</p>
                    <textarea
                      className="rn-textarea"
                      rows={12}
                      value={draft.notes}
                      disabled={readonly}
                      placeholder="Tulis catatanmu di sini…"
                      onChange={(e) => updateDraft({ notes: e.target.value })}
                    />
                  </>
                )}
                <label className="rn-label">Cari &amp; ganti</label>
                <input className="rn-input" value={search} placeholder="Kata dicari" onChange={(e) => setSearch(e.target.value)} />
                <input
                  className="rn-input"
                  style={{ marginTop: 8 }}
                  value={replace}
                  placeholder="Diganti menjadi"
                  onChange={(e) => setReplace(e.target.value)}
                />
                <button type="button" className="rn-btn" style={{ marginTop: 8 }} disabled={readonly} onClick={doSearchReplace}>
                  Ganti semua
                </button>
              </aside>

              <section>
                <div className="rn-stats">
                  <div className="rn-stat"><b>{stats.pages}</b><span>Halaman</span></div>
                  <div className="rn-stat"><b>±{stats.minutes}</b><span>Menit film</span></div>
                  <div className="rn-stat"><b>{stats.scenes}</b><span>Adegan</span></div>
                  <div className="rn-stat"><b>{stats.words}</b><span>Kata</span></div>
                </div>
                <div className="rn-toolbar">
                  <label className="rn-muted">
                    Target hari ini{' '}
                    <input
                      type="number"
                      min={1}
                      max={120}
                      value={targetPages}
                      style={{ width: 64 }}
                      className="rn-input"
                      onChange={(e) => setTargetPages(Math.max(1, Number(e.target.value) || 1))}
                    />{' '}
                    halaman
                  </label>
                  <button type="button" className={`rn-btn ${focusMode ? 'on' : ''}`} onClick={() => setFocusMode(!focusMode)}>
                    Mode Fokus
                  </button>
                  <button type="button" className={`rn-btn ${dark ? 'on' : ''}`} onClick={() => setDark(!dark)}>
                    Mode Gelap
                  </button>
                  <button type="button" className={`rn-btn ${showActs ? 'on' : ''}`} onClick={() => setShowActs(!showActs)}>
                    Penanda Babak
                  </button>
                  <button type="button" className="rn-btn" onClick={() => setFontScale(Math.max(0.85, fontScale - 0.1))}>A−</button>
                  <button type="button" className="rn-btn" onClick={() => setFontScale(Math.min(1.5, fontScale + 0.1))}>A+</button>
                </div>
                <div className="rn-progress" aria-label="Kemajuan target">
                  <i style={{ width: `${Math.min(100, (stats.pages / targetPages) * 100)}%` }} />
                </div>
                <p className="rn-muted">
                  {stats.pages} dari {targetPages} halaman target. Tekan Enter untuk baris berikutnya,
                  Shift+Enter untuk baris baru di dalam baris yang sama.
                </p>

                {!readonly && (
                  <div className="rn-chips sticky" aria-label="Format baris">
                    {types.map((t) => (
                      <button
                        key={t}
                        type="button"
                        className={`rn-chip ${selected?.type === t ? 'active' : ''}`}
                        onClick={() => selected && patchElement(selected.id, { type: t })}
                      >
                        {ELEMENT_LABELS[t]}
                      </button>
                    ))}
                    <button type="button" className="rn-chip" onClick={() => addElementAfter(selected?.id ?? null)}>
                      + Baris
                    </button>
                  </div>
                )}
                <button type="button" className="rn-ai-cta-mobile" onClick={openAsisten}>
                  ✦ Tanya Asisten Naskah
                </button>
                {!readonly && suggestions.length > 0 && (
                  <div className="rn-chips" aria-label="Saran otomatis">
                    <span className="rn-muted" style={{ alignSelf: 'center' }}>Saran:</span>
                    {suggestions.map((s) => (
                      <button key={s} type="button" className="rn-chip" onClick={() => applySuggestion(s)}>
                        {s}
                      </button>
                    ))}
                  </div>
                )}

                <div className="rn-paper-wrap">
                  <div className={`rn-paper ${dark ? 'dark' : ''}`} style={{ fontSize: `${16 * fontScale}px` }}>
                    {draft.elements.map((e) => (
                      <div
                        key={e.id}
                        className={`rn-el ${e.type} ${showActs ? `act${e.act}` : 'noact'} ${selected?.id === e.id ? 'selected' : ''}`}
                        onClick={() => setSelectedId(e.id)}
                      >
                        {!readonly && (
                          <span className="rn-el-tools">
                            <button type="button" onClick={() => moveElement(e.id, -1)}>Naik</button>
                            <button type="button" onClick={() => moveElement(e.id, 1)}>Turun</button>
                            <button
                              type="button"
                              onClick={() => patchElement(e.id, { act: ((e.act % 3) + 1) as 1 | 2 | 3 })}
                            >
                              Babak {e.act}
                            </button>
                            <button type="button" onClick={() => addElementAfter(e.id)}>+ Baris</button>
                            <button type="button" onClick={() => removeElement(e.id)}>Hapus</button>
                          </span>
                        )}
                        <textarea
                          ref={(node) => {
                            if (node) elementRefs.current.set(e.id, node)
                            else elementRefs.current.delete(e.id)
                          }}
                          value={e.text}
                          disabled={readonly}
                          rows={Math.max(1, Math.ceil(Math.max(e.text.length, 1) / (e.type === 'dialogue' ? 34 : 58)))}
                          placeholder={ELEMENT_LABELS[e.type]}
                          aria-label={ELEMENT_LABELS[e.type]}
                          onFocus={() => setSelectedId(e.id)}
                          onChange={(ev) => patchElement(e.id, { text: ev.target.value })}
                          onKeyDown={(ev) => {
                            if (readonly) return
                            if (ev.key === 'Enter' && !ev.shiftKey) {
                              ev.preventDefault()
                              addElementAfter(e.id)
                            } else if (ev.key === 'Backspace' && e.text === '') {
                              ev.preventDefault()
                              removeElement(e.id)
                            }
                          }}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </section>

              <aside className="rn-panel rn-side right" ref={aiPanelRef}>
                <div className="rn-right-tabs" role="tablist" aria-label="Panel kanan">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={rightTab === 'mentor'}
                    className={`rn-right-tab ${rightTab === 'mentor' ? 'active' : ''}`}
                    onClick={() => setRightTab('mentor')}
                  >
                    Catatan Mentor
                    {comments.filter((c) => !c.resolved).length > 0 && (
                      <span className="rn-right-badge">
                        {comments.filter((c) => !c.resolved).length}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={rightTab === 'asisten'}
                    className={`rn-right-tab ${rightTab === 'asisten' ? 'active' : ''}`}
                    onClick={() => setRightTab('asisten')}
                  >
                    ✦ Asisten Naskah
                  </button>
                </div>

                {rightTab === 'mentor' && (
                  <>
                    <div className="rn-mentor-summary">
                      <p>
                        <b>{comments.length} catatan mentor</b>
                        {comments.length > 0 &&
                          ` · ${comments.filter((c) => !c.resolved).length} belum selesai`}
                      </p>
                      <button type="button" className="rn-btn primary" onClick={() => setStep('catatan')}>
                        Buka Catatan Mentor
                      </button>
                    </div>
                    <h3>Pemeriksa Format</h3>
                    {issues.length === 0 ? (
                      <p className="rn-muted">Format naskahmu sudah rapi. Kerja bagus.</p>
                    ) : (
                      <div className="rn-list">
                        {issues.map((issue, i) => (
                          <button
                            key={`${issue.elementId}-${i}`}
                            type="button"
                            className="rn-list-item rn-issue"
                            onClick={() => issue.elementId && focusElement(issue.elementId)}
                          >
                            {issue.message}
                          </button>
                        ))}
                      </div>
                    )}
                    <p className="rn-muted">
                      Pemeriksa hanya menjelaskan. Kata-katamu tidak pernah diubah atau dituliskan oleh sistem.
                    </p>
                    <h3 style={{ marginTop: 18 }}>Format standar</h3>
                    <p className="rn-muted">
                      Courier 12 · margin kiri 1,5 inci · 1 halaman ≈ 1 menit film.
                      Kamu tidak perlu mengatur font, ukuran, atau margin sendiri.
                    </p>
                  </>
                )}

                {rightTab === 'asisten' && (
                  <div className="rn-ai">
                    <div className="rn-ai-head">
                      <span>AI di SINEBOT · chat bebas, tanya apa saja</span>
                      <span className="rn-ai-free">Gratis</span>
                    </div>

                    {readonly && (
                      <p className="rn-ai-note">Riwayat bantuan AI siswa (baca saja)</p>
                    )}
                    {!readonly && aiLocal && (
                      <p className="rn-ai-note">
                        Naskah ini belum tersimpan ke server. Tunggu tersimpan otomatis
                        (atau kembali online) dulu, lalu Asisten Naskah bisa dipakai.
                      </p>
                    )}
                    {!readonly && !aiLocal && !online && (
                      <p className="rn-ai-note">
                        Kamu sedang offline. Asisten Naskah butuh internet — naskahmu
                        tetap tersimpan di perangkat dan sinkron saat online.
                      </p>
                    )}
                    {!readonly && !aiConsent && (
                      <div className="rn-ai-consent">
                        <p>
                          {aiCilik
                            ? 'Pertanyaanmu dikirim ke penyedia AI gratis (lewat SINEBOT) supaya bisa dijawab. Untuk Sineas Cilik, Asisten hanya membantu istilah dan format — isi naskahmu tidak dikirim. Jangan tulis data pribadi.'
                            : 'Pertanyaan dan isi naskahmu dikirim ke penyedia AI gratis (lewat SINEBOT) supaya bisa dijawab. Jangan tulis data pribadi.'}
                        </p>
                        <button type="button" className="rn-btn primary" onClick={acceptAiConsent}>
                          Mengerti, mulai
                        </button>
                      </div>
                    )}

                    <div className="rn-ai-messages" ref={aiScrollRef} aria-live="polite">
                      {aiMessages.length === 0 && !aiSending && (
                        <p className="rn-muted">
                          {readonly
                            ? 'Siswa belum pernah memakai bantuan AI untuk naskah ini.'
                            : 'Tanya apa saja soal naskahmu: tokoh pendiam, pembuka yang membosankan, istilah yang belum paham. Asisten membantumu berpikir — adegan dan dialog tetap kamu yang menulis.'}
                        </p>
                      )}
                      {aiMessages.map((m) => (
                        <div key={m.id} className={`rn-ai-row ${m.role}`}>
                          <div className={`rn-ai-bubble ${m.role}`}>
                            {m.role === 'ai' && <span className="rn-ai-label">✦ Asisten Naskah</span>}
                            {m.role === 'ai' ? renderAiText(m.content) : <p>{m.content}</p>}
                            {m.role === 'ai' && m.kerangka && m.kerangka.length > 0 && !readonly && (
                              <button
                                type="button"
                                className="rn-btn primary rn-ai-apply"
                                onClick={() => applyKerangka(m.kerangka as KerangkaItem[])}
                              >
                                Pakai Kerangka Ini → Kartu Adegan
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                      {aiSending && (
                        <div className="rn-ai-row ai">
                          <div className="rn-ai-bubble ai rn-ai-typing">
                            Asisten Naskah sedang mengetik…
                          </div>
                        </div>
                      )}
                    </div>

                    {aiError && (
                      <p className="rn-ai-error" role="alert">{aiError}</p>
                    )}

                    {!readonly && (
                      <>
                        <p className="rn-ai-shortcut-label">
                          Jalan pintas — atau ketik pertanyaanmu sendiri di bawah
                        </p>
                        <div className="rn-ai-shortcuts">
                          <button type="button" disabled={aiDisabled} onClick={() => aiShortcut('kerangka')}>
                            ✦ Buat Kerangka Adegan
                          </button>
                          <button type="button" disabled={aiDisabled} onClick={() => aiShortcut('arah')}>
                            Pilihan Arah Cerita
                          </button>
                          <button type="button" disabled={aiDisabled} onClick={() => aiShortcut('ejaan')}>
                            Rapikan Ejaan &amp; Format
                          </button>
                          <button type="button" disabled={aiDisabled} onClick={() => aiShortcut('latihan')}>
                            Contoh Latihan
                          </button>
                          <button type="button" disabled={aiDisabled} onClick={() => aiShortcut('struktur')}>
                            Cek Struktur
                          </button>
                          <button type="button" disabled={aiDisabled} onClick={() => aiShortcut('istilah')}>
                            Tanya Istilah
                          </button>
                        </div>
                        <div className="rn-ai-composer">
                          <textarea
                            ref={aiInputRef}
                            value={aiInput}
                            disabled={aiDisabled}
                            rows={2}
                            maxLength={1000}
                            placeholder="Tanya apa saja soal naskahmu…"
                            aria-label="Tanya Asisten Naskah"
                            onChange={(e) => setAiInput(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' && !e.shiftKey) {
                                e.preventDefault()
                                sendAiFromInput()
                              }
                            }}
                          />
                          <button
                            type="button"
                            className="rn-ai-send"
                            disabled={aiDisabled || aiInput.trim() === ''}
                            aria-label="Kirim pertanyaan"
                            onClick={sendAiFromInput}
                          >
                            ↑
                          </button>
                        </div>
                      </>
                    )}

                    <p className="rn-ai-foot">
                      Bantuan AI tercatat di riwayat — Mentor Sineas bisa melihatnya.
                      AI tidak menuliskan adegan/dialog tugasmu (contoh latihan tidak
                      untuk dikirim ke penugasan) dan bisa salah; penilaian tetap oleh
                      Mentor Sineas.
                      {aiQuota && (
                        <>
                          {' '}
                          <b>
                            Sisa bantuan AI hari ini: {aiQuota.remaining} dari {aiQuota.limit}
                          </b>
                        </>
                      )}
                    </p>
                  </div>
                )}
              </aside>
            </div>
          )}

          {step === 'catatan' && (
            <div className="rn-grid" style={{ gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)' }}>
              <section className="rn-panel">
                <h2>Catatan Mentor</h2>
                {!readonly && (
                  <>
                    <p className="rn-muted">
                      Bagikan naskah supaya Mentor Sineas bisa membaca dan memberi catatan langsung
                      di baris naskah. Tanpa DM bebas — aman untuk pelajar.
                    </p>
                    <button type="button" className="rn-btn primary" onClick={() => void shareToMentor()}>
                      {draft.shared_with_mentor ? 'Matikan pembagian ke mentor' : 'Bagikan ke Mentor Sineas'}
                    </button>
                  </>
                )}
                <label className="rn-label">Baris yang dipilih</label>
                <select
                  className="rn-select"
                  value={selected?.id ?? ''}
                  onChange={(e) => setSelectedId(e.target.value)}
                >
                  {draft.elements.map((e, i) => (
                    <option key={e.id} value={e.id}>
                      {i + 1}. {ELEMENT_LABELS[e.type]} — {e.text.trim().slice(0, 60) || '(kosong)'}
                    </option>
                  ))}
                </select>
                <label className="rn-label">{readonly ? 'Catatan mentor untuk baris ini' : 'Tulis catatan / balasan'}</label>
                <textarea
                  className="rn-textarea"
                  rows={4}
                  value={commentBody}
                  placeholder="Contoh: Dialog ini kuat, coba beri jeda sebelum kalimat terakhir."
                  onChange={(e) => setCommentBody(e.target.value)}
                />
                <button type="button" className="rn-btn primary" style={{ marginTop: 10 }} disabled={busy} onClick={() => void addComment()}>
                  Simpan catatan di baris ini
                </button>
                <div style={{ marginTop: 18 }}>
                  {comments.length === 0 && <p className="rn-muted">Belum ada catatan.</p>}
                  {comments.map((c) => (
                    <article key={c.id} className={`rn-comment ${c.resolved ? 'resolved' : ''}`}>
                      <b>{authorNames[c.author_id] ?? (c.author_id === draft.owner_id ? 'Penulis' : 'Mentor Sineas')}</b>
                      <span className="rn-muted">
                        {' '}· {new Date(c.created_at).toLocaleString('id-ID')} · {c.resolved ? 'Selesai' : 'Belum selesai'}
                      </span>
                      {c.quote && <blockquote>“{c.quote}”</blockquote>}
                      <p style={{ margin: '6px 0' }}>{c.body}</p>
                      <div className="rn-card-actions">
                        {c.element_id && (
                          <button type="button" className="rn-btn" onClick={() => focusElement(c.element_id as string)}>
                            Lihat barisnya
                          </button>
                        )}
                        <button type="button" className="rn-btn" onClick={() => void toggleResolved(c)}>
                          {c.resolved ? 'Buka lagi' : 'Tandai selesai'}
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              </section>

              <section className="rn-panel">
                <h2>Riwayat Versi</h2>
                <p className="rn-muted">
                  Snapshot tersimpan otomatis saat naskah dibagikan ke mentor atau dikirim ke
                  Penugasan/Proyek Akhir. Kamu juga bisa menyimpan snapshot manual.
                </p>
                {!readonly && (
                  <button
                    type="button"
                    className="rn-btn navy"
                    onClick={() =>
                      void snapshot(`Snapshot ${new Date().toLocaleString('id-ID')}`).then(
                        (ok) => ok && say('Snapshot versi tersimpan.'),
                      )
                    }
                  >
                    Simpan snapshot sekarang
                  </button>
                )}
                <div className="rn-list" style={{ marginTop: 14 }}>
                  {versions.length === 0 && <p className="rn-muted">Belum ada riwayat versi.</p>}
                  {versions.map((v) => (
                    <div key={v.id} className="rn-list-item">
                      <b>{v.label}</b>
                      <small>
                        {new Date(v.created_at).toLocaleString('id-ID')} · {v.snapshot.elements.length} baris ·{' '}
                        {versionDiff(v)}
                      </small>
                      {!readonly && (
                        <button type="button" className="rn-btn" style={{ marginTop: 8 }} onClick={() => restoreVersion(v)}>
                          Pulihkan versi ini
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}

          {step === 'ekspor' && (
            <section>
              <div className="rn-grid" style={{ gridTemplateColumns: '340px minmax(0,1fr)' }}>
                <aside className="rn-panel">
                  <h2>Ekspor &amp; Kirim</h2>
                  <label className="rn-label">Ukuran kertas</label>
                  <select className="rn-select" value={paper} onChange={(e) => setPaper(e.target.value as PaperSize)}>
                    <option value="A4">A4</option>
                    <option value="Letter">Letter</option>
                  </select>
                  <div className="rn-list" style={{ marginTop: 14 }}>
                    <button type="button" className="rn-btn primary" onClick={exportPdf}>Ekspor PDF</button>
                    <button type="button" className="rn-btn navy" onClick={exportDocx}>Ekspor Word (.docx)</button>
                    <button type="button" className="rn-btn" onClick={exportFountain}>Ekspor Fountain</button>
                    <button type="button" className="rn-btn" onClick={() => window.print()}>Pratinjau cetak</button>
                  </div>
                  <p className="rn-muted">
                    Semua ekspor gratis, tanpa watermark, lengkap dengan halaman judul otomatis:
                    judul, penulis, SINEVERSE, dan tanggal.
                  </p>

                  {profile?.role === 'siswa' && !readonly && (
                    <>
                      <h3 style={{ marginTop: 20 }}>Kirim ke Penugasan</h3>
                      <label className="rn-label">Penugasan tujuan</label>
                      <select className="rn-select" value={assignmentId} onChange={(e) => setAssignmentId(e.target.value)}>
                        <option value="">Pilih penugasan…</option>
                        {assignments.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.courseTitle} — {a.title}
                          </option>
                        ))}
                      </select>
                      <label className="rn-label">Catatan proses</label>
                      <textarea
                        className="rn-textarea"
                        rows={4}
                        value={processNote}
                        placeholder="Ceritakan cara kamu menulis naskah ini (minimal 10 karakter)."
                        onChange={(e) => setProcessNote(e.target.value)}
                      />
                      <button
                        type="button"
                        className="rn-btn primary"
                        style={{ marginTop: 10 }}
                        disabled={busy}
                        onClick={() => void sendToAssignment()}
                      >
                        Kirim PDF naskah ke Penugasan
                      </button>

                      <h3 style={{ marginTop: 20 }}>Kirim ke Proyek Akhir</h3>
                      <label className="rn-label">Proyek Akhir tujuan</label>
                      <select className="rn-select" value={finalProjectId} onChange={(e) => setFinalProjectId(e.target.value)}>
                        <option value="">Pilih proyek akhir…</option>
                        {finalProjects.map((f) => (
                          <option key={f.id} value={f.id}>{f.title}</option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="rn-btn navy"
                        style={{ marginTop: 10 }}
                        disabled={busy}
                        onClick={() => void sendToFinalProject()}
                      >
                        Kaitkan naskah ke Proyek Akhir
                      </button>
                    </>
                  )}
                </aside>

                <div>
                  <p className="rn-muted">Pratinjau cetak {paper} — halaman judul + naskah Courier 12.</p>
                  <div className="rn-preview">
                    <div className="tp">
                      <p style={{ fontWeight: 700, textTransform: 'uppercase' }}>{draft.title}</p>
                      <p>ditulis oleh</p>
                      <p>{author}</p>
                      <p style={{ marginTop: 72 }}>SINEVERSE</p>
                      <p>{new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
                    </div>
                    {draft.elements.filter((e) => e.text.trim()).map((e) => (
                      <p key={e.id} className={`p-${e.type}`}>{e.text}</p>
                    ))}
                  </div>
                </div>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  )
}
