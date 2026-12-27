// Ruang Naskah SINEVERSE (27 Des 2026): menu khusus pembuatan naskah
// film. Alur Rencanakan → Tulis → Catatan Mentor → Ekspor.
// Format otomatis Courier 12, kartu adegan, panel adegan/tokoh/catatan,
// komentar mentor terikat baris, riwayat versi, impor/ekspor
// PDF/Word/Fountain, kirim ke Penugasan & Proyek Akhir, mode Cilik.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { isSmpStudent } from '../lib/childSafety'
import { friendlyError } from '../lib/friendlyError'
import { addSubmissionFiles, supabase, uploadFileToBucket } from '../lib/supabase'
import {
  CILIK_TYPES,
  MUDA_TYPES,
  TEMPLATES,
  buildFdx,
  buildScriptDocx,
  buildScriptPdf,
  buildSidesPdf,
  card as makeCard,
  characterCard as makeCharacterCard,
  characterReport,
  charactersOf,
  checkFormat,
  downloadBlob,
  el as makeEl,
  ideaNote as makeIdeaNote,
  isEndMark,
  locationReport,
  locationsOf,
  nextType,
  parseFdx,
  parseFountain,
  readDocxText,
  safeFilename,
  scriptStats,
  toFountain,
  type CharacterCard,
  type ElementType,
  type IdeaNote,
  type PaperSize,
  type SceneCard,
  type Screenplay,
  type ScreenplayComment,
  type ScreenplayVersion,
  type ScriptElement,
} from '../lib/ruangNaskah'
import {
  fetchAiHistory,
  sendAiMessageStream,
  type AiAction,
  type AiMessage,
  type AiQuota,
  type KerangkaItem,
} from '../lib/ruangNaskahAi'
import RuangNaskahProduksiPanel from './RuangNaskahProduksiPanel'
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

const CHIP_LABELS: Record<ElementType, string> = {
  scene: 'Scene', action: 'Action', character: 'Tokoh',
  dialogue: 'Dialog', parenthetical: '( )', transition: 'Transisi',
}
const localKey = (userId: string, id: string) => `ruang-naskah:${userId}:${id}`
const targetKey = (userId: string, id: string) => `ruang-naskah-target:${userId}:${id}`

// Helper lokal (pekerja lib membuat helper bersama; bentuknya disamakan):
// nama dasar tokoh tanpa penanda (V.O.)/(O.S.)/(CONT'D).
function baseNameOf(text: string): string {
  let name = text.trim().toUpperCase()
  while (/\s*\((?:V\.O\.|O\.S\.|CONT'D)\)\s*$/.test(name)) {
    name = name.replace(/\s*\((?:V\.O\.|O\.S\.|CONT'D)\)\s*$/, '').trim()
  }
  return name
}
function voiceSuffixOf(text: string): string {
  const m = /\s*(\((?:V\.O\.|O\.S\.|CONT'D)\))\s*$/i.exec(text.trim())
  return m ? ` ${m[1].toUpperCase()}` : ''
}
// Nomor adegan konsisten dengan laporan: kepala adegan KOSONG tetap
// dihitung, dan nomor dihitung dari POSISI elemen (bukan mencari id di
// daftar scene saja — itu yang membuat label komentar HP salah).
function sceneLabelForElement(elements: ScriptElement[], elementId: string | null): string {
  if (!elementId) return 'tanpa baris'
  const idx = elements.findIndex((e) => e.id === elementId)
  if (idx < 0) return 'baris lama'
  let n = 0
  for (let i = 0; i <= idx; i += 1) if (elements[i].type === 'scene' && elements[i].text.trim()) n += 1
  return n === 0 ? 'sebelum Adegan 1' : `Adegan ${n}`
}
function sceneNumberAt(elements: ScriptElement[], idx: number): number {
  let n = 0
  for (let i = 0; i <= idx && i < elements.length; i += 1) if (elements[i].type === 'scene' && elements[i].text.trim()) n += 1
  return n
}

// Contoh naskah fiktif untuk belajar kaidah (butir onboarding): hanya-baca,
// tinggal di kode halaman, tidak pernah disimpan ke akun/DB siswa.
const EXAMPLE_SCRIPT: { type: ElementType; act: 1 | 2 | 3; text: string }[] = [
  { type: 'transition', act: 1, text: 'FADE IN:' },
  { type: 'scene', act: 1, text: 'INT. DAPUR RUMAH RARA - PAGI' },
  { type: 'action', act: 1, text: 'RARA (16) membuka laci sendok. Kosong. Ia menatap jam dinding, lalu ranselnya yang sudah siap di kursi.' },
  { type: 'character', act: 1, text: 'RARA (V.O.)' },
  { type: 'dialogue', act: 1, text: 'Hari ini aku presentasi film pertamaku. Dan sendok keberuntunganku hilang.' },
  { type: 'character', act: 1, text: 'IBU (O.S.)' },
  { type: 'dialogue', act: 1, text: 'Rara, sarapan dulu! Nanti terlambat.' },
  { type: 'character', act: 1, text: 'RARA' },
  { type: 'parenthetical', act: 1, text: '(panik, pelan)' },
  { type: 'dialogue', act: 1, text: 'Sebentar, Bu. Ada yang harus kutemukan dulu.' },
  { type: 'scene', act: 2, text: 'EXT. HALAMAN SEKOLAH - SIANG' },
  { type: 'action', act: 2, text: 'Rara berlari kecil melewati gerbang. BIMA (16) menunggu sambil memegang sendok makan yang bengkok.' },
  { type: 'character', act: 2, text: 'BIMA' },
  { type: 'dialogue', act: 2, text: 'Kamu mencari ini? Kemarin tertinggal di meja kantin.' },
  { type: 'character', act: 2, text: 'RARA' },
  { type: 'dialogue', act: 2, text: 'Kamu menyelamatkan presentasiku, Bim.' },
  { type: 'character', act: 2, text: 'BIMA' },
  { type: 'parenthetical', act: 2, text: '(tersenyum)' },
  { type: 'dialogue', act: 2, text: 'Sendoknya tidak ajaib, Ra. Yang berani presentasi itu kamu.' },
  { type: 'scene', act: 3, text: 'INT. KELAS - SORE' },
  { type: 'action', act: 3, text: 'Rara berdiri di depan kelas. Sendok bengkok itu tergeletak di mejanya. Ia menarik napas, lalu tersenyum ke teman-temannya.' },
  { type: 'character', act: 3, text: 'RARA' },
  { type: 'dialogue', act: 3, text: 'Filmku bercerita tentang benda kecil yang membuat kita berani. Ini dia.' },
  { type: 'action', act: 3, text: 'Teman-teman Rara bertepuk tangan. Rara menunduk, lega.' },
  { type: 'transition', act: 3, text: 'FADE OUT.' },
  { type: 'transition', act: 3, text: 'TAMAT' },
]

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
    archived_at: row.archived_at ?? null,
    character_cards: Array.isArray(row.character_cards) ? row.character_cards : [],
    ideas: Array.isArray(row.ideas) ? row.ideas : [],
    production: row.production ?? {},
    shots: Array.isArray(row.shots) ? row.shots : [],
    revisions: Array.isArray(row.revisions) ? row.revisions : [],
  }
}

type Fase2Modal = 'tokoh' | 'ide' | 'laporan' | 'baca' | 'sides' | 'template' | 'progres' | null

interface MentorTemplate {
  id: string
  mentor_id: string
  title: string
  instruction: string
  template_key: string
  target_pages: number
  published: boolean
  created_at: string
  updated_at: string
}

export default function RuangNaskahPage() {
  const { user, profile } = useAuth()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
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
  const [showActs, setShowActs] = useState(false)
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
  const [rightTab, setRightTab] = useState<RightTab>('asisten')
  const [aiMessages, setAiMessages] = useState<AiMessage[]>([])
  const [aiInput, setAiInput] = useState('')
  const [aiSending, setAiSending] = useState(false)
  const [aiInFlight, setAiInFlight] = useState(false)
  const [aiElapsed, setAiElapsed] = useState(0)
  const aiRequestRef = useRef<{ id: string; cancelled: boolean; text: string; abort: AbortController } | null>(null)
  const [aiStreamText, setAiStreamText] = useState('')
  const [menuLainnya, setMenuLainnya] = useState(false)
  const [guideOpen, setGuideOpen] = useState(false)
  const [exampleOpen, setExampleOpen] = useState(false)
  const [onboardOpen, setOnboardOpen] = useState(false)
  const [assignmentNote, setAssignmentNote] = useState<string | null>(null)
  const deepLinkDoneRef = useRef(false)
  const [aiError, setAiError] = useState<string | null>(null)
  const [aiQuota, setAiQuota] = useState<AiQuota | null>(null)
  const [aiConsent, setAiConsent] = useState(false)
  const aiScrollRef = useRef<HTMLDivElement | null>(null)
  const aiInputRef = useRef<HTMLTextAreaElement | null>(null)
  const aiPanelRef = useRef<HTMLElement | null>(null)
  const [dragCardId, setDragCardId] = useState<string | null>(null)
  const [fase2, setFase2] = useState<Fase2Modal>(null)
  const [produksiOpen, setProduksiOpen] = useState(false)
  const [collabPerm, setCollabPerm] = useState<'view' | 'edit' | null>(null)
  const [presenceNames, setPresenceNames] = useState<string[]>([])
  const [remoteConflict, setRemoteConflict] = useState<Screenplay | null>(null)
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([])
  const [voiceUri, setVoiceUri] = useState('')
  const [readRate, setReadRate] = useState(0.95)
  const baseUpdatedRef = useRef<string | null>(null)
  const draftRef = useRef<Screenplay | null>(null)
  const [ideaInput, setIdeaInput] = useState('')
  const [sidesChar, setSidesChar] = useState('')
  const [mentorTemplates, setMentorTemplates] = useState<MentorTemplate[]>([])
  const [tplTitle, setTplTitle] = useState('')
  const [tplInstruction, setTplInstruction] = useState('')
  const [tplKey, setTplKey] = useState('tugas-kursus')
  const [tplPages, setTplPages] = useState(5)
  const [progressRows, setProgressRows] = useState<{ sp: Screenplay; author: string; open: number }[]>([])
  const [readParen, setReadParen] = useState(false)
  const [assignmentsLoaded, setAssignmentsLoaded] = useState(false)
  const [editingTplId, setEditingTplId] = useState<string | null>(null)
  const [readIdx, setReadIdx] = useState(-1)
  const [reading, setReading] = useState(false)
  const [readPaused, setReadPaused] = useState(false)
  const readStopRef = useRef(false)
  const voiceUriRef = useRef('')
  const readRateRef = useRef(0.95)
  const readParenRef = useRef(false)
  const [drawer, setDrawer] = useState(false)
  const [drawerQuery, setDrawerQuery] = useState('')
  const importRef = useRef<HTMLInputElement | null>(null)
  const elementRefs = useRef(new Map<string, HTMLTextAreaElement>())
  const saveTimer = useRef<number | null>(null)
  const dirtyRef = useRef(false)
  const savedIdRef = useRef<string | null>(null)
  // Antrean autosave serial per naskah (audit KRITIS race): satu save
  // berjalan, patch terbaru digabung ke entri menunggu, token generasi
  // membatalkan hasil save naskah yang sudah dihapus/diarsip/diganti.
  const editSeqRef = useRef(0)
  const saveGenRef = useRef(0)
  const baseByIdRef = useRef(new Map<string, string>())
  const fullIdsRef = useRef(new Set<string>())
  const deletedIdsRef = useRef(new Set<string>())
  const quotaWarnedRef = useRef(new Set<string>())
  const presenceKeyRef = useRef(`p${Math.random().toString(36).slice(2, 12)}`)
  const creatingRef = useRef(false)
  type SaveEntry = {
    id: string
    draft: Screenplay
    gen: number
    seq: number
    waiters: ((v: string | null) => void)[]
    settled: Promise<string | null>
    resolveSettled: (v: string | null) => void
  }
  const saveQueueRef = useRef<SaveEntry[]>([])
  const saveCurrentRef = useRef<SaveEntry | null>(null)
  const saveInFlightRef = useRef<{ id: string; promise: Promise<string | null> } | null>(null)
  const saveRemoteRef = useRef<(d: Screenplay) => Promise<string | null>>(async () => null)

  const isOwner = !!draft && !!user && draft.owner_id === user.id
  const canEdit = isOwner || (!!draft && draft.mode !== 'cilik' && collabPerm === 'edit')
  const readonly = !!draft && !!user && !canEdit
  const types = draft?.mode === 'cilik' ? CILIK_TYPES : MUDA_TYPES
  const stats = useMemo(() => scriptStats(draft?.elements ?? []), [draft])
  const characters = useMemo(() => charactersOf(draft?.elements ?? []), [draft])
  const locations = useMemo(() => locationsOf(draft?.elements ?? []), [draft])
  const issues = useMemo(() => checkFormat(draft?.elements ?? []), [draft])
  const selected = draft?.elements.find((e) => e.id === selectedId) ?? draft?.elements[0] ?? null
  const draftId = draft?.id ?? null
  const userId = user?.id ?? null

  const setDraftBoth = useCallback((d: Screenplay | null) => {
    draftRef.current = d
    setDraft(d)
  }, [])

  const say = useCallback((msg: string, err = false) => {
    setNotice(msg)
    setNoticeErr(err)
  }, [])

  const persistLocal = useCallback(
    (d: Screenplay) => {
      if (!user) return
      try {
        localStorage.setItem(
          localKey(user.id, d.id),
          JSON.stringify({
            savedAt: Date.now(),
            baseUpdatedAt: baseByIdRef.current.get(d.id) ?? (d.id.startsWith('local-') ? null : d.updated_at),
            draft: d,
          }),
        )
      } catch {
        // Kuota perangkat penuh: beri tahu sekali per naskah, jangan diam.
        if (!quotaWarnedRef.current.has(d.id)) {
          quotaWarnedRef.current.add(d.id)
          say(
            'Penyimpanan perangkat penuh, salinan offline naskah ini tidak bisa disimpan. ' +
              'Perubahan tetap dikirim ke server saat online; hapus data situs lain bila perlu.',
            true,
          )
        }
      }
    },
    [say, user],
  )

  const clearSaveTimer = useCallback(() => {
    if (saveTimer.current) {
      window.clearTimeout(saveTimer.current)
      saveTimer.current = null
    }
  }, [])

  // Buang entri antrean untuk satu naskah (hapus/arsip/konflik/muat
  // versi terbaru): penunggunya diselesaikan null, tidak ada save
  // susulan yang menghidupkan versi yang sudah dibuang.
  const dropQueuedSaves = useCallback((id: string) => {
    const kept: typeof saveQueueRef.current = []
    for (const e of saveQueueRef.current) {
      if (e.id === id) {
        e.waiters.forEach((w) => w(null))
        e.resolveSettled(null)
      }
      else kept.push(e)
    }
    saveQueueRef.current = kept
  }, [])

  const doSaveRemote = useCallback(
    async (entry: { id: string; draft: Screenplay; gen: number; seq: number }): Promise<string | null> => {
      if (!user) return null
      let d = entry.draft
      // Pakai salinan aktif terbaru untuk id yang sama supaya edit yang
      // masuk sesudah entri dibuat tidak tertimpa hasil save ini.
      const active = draftRef.current
      if (active && active.id === d.id && editSeqRef.current > entry.seq) {
        d = active
        entry.seq = editSeqRef.current
      }
      const isActive = () => draftRef.current?.id === d.id || draftRef.current?.id === entry.id
      try {
        if (d.id.startsWith('local-')) {
          if (d.owner_id !== user.id) return null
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
              archived_at: d.archived_at ?? null,
              character_cards: d.character_cards ?? [],
              ideas: d.ideas ?? [],
              production: d.production ?? {},
              shots: d.shots ?? [],
              revisions: d.revisions ?? [],
            })
            .select()
            .single()
          if (error) throw error
          const saved = normalize(data as Screenplay)
          savedIdRef.current = saved.id
          fullIdsRef.current.add(saved.id)
          baseByIdRef.current.set(saved.id, saved.updated_at)
          baseUpdatedRef.current = saved.updated_at
          try {
            localStorage.removeItem(localKey(user.id, d.id))
            const t = localStorage.getItem(targetKey(user.id, d.id))
            if (t) {
              localStorage.setItem(targetKey(user.id, saved.id), t)
              localStorage.removeItem(targetKey(user.id, d.id))
            }
          } catch { /* abaikan */ }
          if (deletedIdsRef.current.has(d.id)) return saved.id
          const current = draftRef.current
          if (current && current.id === d.id && editSeqRef.current > entry.seq) {
            // Edit selama insert: ambil id server saja, isi aktif menang,
            // lalu antrekan update supaya edit itu ikut terkirim.
            const merged: Screenplay = {
              ...current,
              id: saved.id,
              created_at: saved.created_at,
              updated_at: saved.updated_at,
            }
            setDraftBoth(merged)
            setProjects((p) => [merged, ...p.filter((x) => x.id !== d.id && x.id !== saved.id)])
            persistLocal(merged)
            dirtyRef.current = true
            setSaveState('menyimpan')
            // Jangan await di sini (save ini masih in-flight, antrean
            // berikutnya baru jalan sesudahnya); penunggu entri ini
            // menunggu entri update itu lewat mekanisme antrean.
            void saveRemoteRef.current(merged)
            return saved.id
          }
          if (current && current.id === d.id) setDraftBoth(saved)
          setProjects((p) => [saved, ...p.filter((x) => x.id !== d.id && x.id !== saved.id)])
          persistLocal(saved)
          if (isActive() && editSeqRef.current === entry.seq) {
            dirtyRef.current = false
            setSaveState('tersimpan')
          }
          return saved.id
        }
        const payload: Record<string, unknown> = {
          title: d.title,
          elements: d.elements,
          cards: d.cards,
          notes: d.notes,
          character_cards: d.character_cards ?? [],
          ideas: d.ideas ?? [],
          production: d.production ?? {},
          shots: d.shots ?? [],
          revisions: d.revisions ?? [],
        }
        if (d.owner_id === user.id) {
          payload.author_name = d.author_name
          payload.mode = d.mode
          payload.shared_with_mentor = d.shared_with_mentor
          payload.assignment_id = d.assignment_id
          payload.final_project_id = d.final_project_id
          payload.archived_at = d.archived_at ?? null
        }
        const base = baseByIdRef.current.get(d.id) ?? d.updated_at
        let q = supabase.from('screenplays').update(payload).eq('id', d.id)
        if (base) q = q.eq('updated_at', base)
        const { data: updated, error } = await q.select('updated_at')
        if (error) throw error
        if (!updated || updated.length === 0) {
          const { data: fresh } = await supabase
            .from('screenplays').select('*').eq('id', d.id).single()
          if (!fresh) {
            if (isActive()) setSaveState('gagal')
            say('Naskah ini tidak ditemukan di server (mungkin sudah dihapus pemiliknya). Salinan di perangkat tetap ada.', true)
            return null
          }
          const remote = normalize(fresh as Screenplay)
          if (remote.updated_at === base) {
            // Bukan konflik: server sama dengan basis kita (mis. izin
            // berubah). Jangan tampilkan banner konflik palsu.
            if (isActive()) setSaveState('gagal')
            say('Perubahan belum bisa disimpan ke server. Coba lagi; salinan di perangkat tetap aman.', true)
            return null
          }
          dropQueuedSaves(d.id)
          if (entry.gen !== saveGenRef.current) return null
          if (isActive()) {
            setRemoteConflict(remote)
            setSaveState('gagal')
            say('Ada perubahan dari kolaborator. Pilih muat versi terbaru atau timpa dengan punyamu.', true)
          }
          return null
        }
        const newBase = (updated[0] as { updated_at: string }).updated_at
        baseByIdRef.current.set(d.id, newBase)
        if (isActive()) baseUpdatedRef.current = newBase
        fullIdsRef.current.add(d.id)
        if (!deletedIdsRef.current.has(d.id)) {
          const latest = draftRef.current?.id === d.id ? draftRef.current : d
          setProjects((p) =>
            p.map((x) => (x.id === d.id ? { ...latest, archived_at: x.archived_at ?? latest.archived_at } : x)),
          )
        }
        if (isActive()) {
          if (editSeqRef.current === entry.seq) {
            dirtyRef.current = false
            setSaveState('tersimpan')
            persistLocal({ ...d, updated_at: newBase })
          } else {
            // Masih ada edit sesudah save ini mulai: tetap kotor, entri
            // antrean berikutnya yang akan membersihkannya.
            dirtyRef.current = true
            setSaveState('menyimpan')
          }
        }
        return d.id
      } catch (err) {
        if (draftRef.current?.id === entry.id) setSaveState('gagal')
        if (entry.gen === saveGenRef.current || draftRef.current?.id === entry.id) {
          say(friendlyError(err, 'Naskah tersimpan di perangkat ini, tapi belum terkirim ke server.'), true)
        }
        return null
      }
    },
    [dropQueuedSaves, persistLocal, say, setDraftBoth, user],
  )

  // Antrean serial: satu save berjalan pada satu waktu; permintaan save
  // untuk naskah yang sama digabung ke entri menunggu (patch terbaru
  // menang), jadi tidak ada insert/update ganda yang balapan.
  const saveRemote = useCallback(
    (d: Screenplay): Promise<string | null> => {
      if (!user) return Promise.resolve(null)
      if (d.owner_id !== user.id && collabPerm !== 'edit') {
        say('Kamu tidak berhak menyimpan naskah ini. Hanya pemilik atau kolaborator penyunting.', true)
        return Promise.resolve(null)
      }
      if (!navigator.onLine) {
        persistLocal(d)
        if (draftRef.current?.id === d.id) {
          dirtyRef.current = true
          setSaveState('offline')
        }
        return Promise.resolve(null)
      }
      if (draftRef.current?.id === d.id) {
        setSaveState('menyimpan')
        clearSaveTimer()
      }
      return new Promise<string | null>((resolve) => {
        const queued = saveQueueRef.current.find((e) => e.id === d.id)
        if (queued) {
          queued.draft = d
          queued.seq = editSeqRef.current
          queued.waiters.push(resolve)
        } else {
          let resolveSettled: (v: string | null) => void = () => {}
          const settled = new Promise<string | null>((res) => { resolveSettled = res })
          saveQueueRef.current.push({
            id: d.id,
            draft: d,
            gen: saveGenRef.current,
            seq: editSeqRef.current,
            waiters: [resolve],
            settled,
            resolveSettled,
          })
        }
        const pump = async (): Promise<void> => {
          if (saveInFlightRef.current) return
          const entry = saveQueueRef.current.shift()
          if (!entry) return
          saveCurrentRef.current = entry
          const run = doSaveRemote(entry)
          saveInFlightRef.current = { id: entry.id, promise: run }
          const result = await run
          if (saveInFlightRef.current?.promise === run) saveInFlightRef.current = null
          if (saveCurrentRef.current === entry) saveCurrentRef.current = null
          // Lepaskan antrean dulu, baru penunggu eksplisit (kirim
          // Penugasan dll.) menunggu edit terbaru yang mengantre
          // sesudahnya ikut tersimpan — tanpa deadlock.
          void pump()
          let final = result
          if (result) {
            for (;;) {
              const follow =
                (saveCurrentRef.current && saveCurrentRef.current !== entry
                  && (saveCurrentRef.current.id === entry.id || saveCurrentRef.current.id === result)
                  ? saveCurrentRef.current
                  : null)
                ?? saveQueueRef.current.find((e) => e.id === entry.id || e.id === result)
              if (!follow) break
              final = await follow.settled
              if (!final) break
            }
          }
          entry.waiters.forEach((w) => w(final))
          entry.resolveSettled(final)
        }
        void pump()
      })
    },
    [clearSaveTimer, collabPerm, doSaveRemote, persistLocal, say, user],
  )
  useEffect(() => {
    saveRemoteRef.current = saveRemote
  }, [saveRemote])

  const updateDraft = useCallback(
    (patch: Partial<Screenplay>) => {
      const prev = draftRef.current
      if (!prev || !user) return
      const owner = prev.owner_id === user.id
      if (!owner && collabPerm !== 'edit') return
      const clean: Partial<Screenplay> = { ...patch }
      if (!owner) {
        // Kolaborator hanya isi + produksi + catatan. Bidang pemilik
        // tidak pernah ikut terkirim walau UI-nya somehow terpicu.
        delete clean.mode
        delete clean.shared_with_mentor
        delete clean.assignment_id
        delete clean.final_project_id
        delete clean.archived_at
        delete clean.author_name
        delete clean.owner_id
      }
      const next = { ...prev, ...clean }
      editSeqRef.current += 1
      setDraftBoth(next)
      persistLocal(next)
      dirtyRef.current = true
      clearSaveTimer()
      const gen = saveGenRef.current
      saveTimer.current = window.setTimeout(() => {
        if (gen !== saveGenRef.current) return
        const latest = draftRef.current
        if (latest && latest.id === next.id) void saveRemote(latest)
      }, 900)
    },
    [clearSaveTimer, collabPerm, persistLocal, saveRemote, setDraftBoth, user],
  )

  const loadTargetPages = useCallback(
    (id: string, fallback?: number) => {
      if (!user) return
      try {
        const raw = localStorage.getItem(targetKey(user.id, id))
        const n = raw ? Number(raw) : NaN
        if (Number.isFinite(n) && n >= 1) {
          setTargetPages(Math.min(120, Math.round(n)))
          return
        }
      } catch { /* abaikan */ }
      setTargetPages(fallback ?? 5)
    },
    [user],
  )

  const fetchFullProject = useCallback(
    async (p: Screenplay): Promise<Screenplay | null> => {
      if (p.id.startsWith('local-') || fullIdsRef.current.has(p.id)) return normalize(p)
      const { data, error } = await supabase.from('screenplays').select('*').eq('id', p.id).single()
      if (error || !data) {
        say(friendlyError(error, 'Naskah belum bisa dibuka. Coba lagi.'), true)
        return null
      }
      const full = normalize(data as Screenplay)
      fullIdsRef.current.add(full.id)
      setProjects((all) => all.map((x) => (x.id === full.id ? full : x)))
      return full
    },
    [say],
  )

  const openProject = useCallback(
    async (p: Screenplay) => {
      // Flush edit naskah sebelumnya lewat antrean sebelum ganti, dan
      // naikkan generasi supaya timer save lama tidak menembak naskah baru.
      clearSaveTimer()
      saveGenRef.current += 1
      const gen = saveGenRef.current
      const prev = draftRef.current
      if (prev && prev.id !== p.id && dirtyRef.current) void saveRemote(prev)
      const full = await fetchFullProject(p)
      if (!full || gen !== saveGenRef.current) return
      if (user && full.owner_id !== user.id) setCollabPerm(null)
      let chosen = full
      let useLocal = false
      if (user && !full.id.startsWith('local-')) {
        try {
          const raw = localStorage.getItem(localKey(user.id, full.id))
          if (raw) {
            const local = JSON.parse(raw) as {
              savedAt: number
              baseUpdatedAt?: string | null
              draft: Screenplay
            }
            // Bandingkan dengan basis updated_at server, BUKAN jam
            // perangkat: salinan lokal hanya dipakai bila basisnya sama
            // dengan versi server sekarang (edit belum terkirim).
            const localBase = local.baseUpdatedAt ?? local.draft.updated_at
            if (localBase === full.updated_at) {
              const localDraft = normalize(local.draft)
              if (JSON.stringify(localDraft.elements) !== JSON.stringify(full.elements)
                || localDraft.title !== full.title || localDraft.notes !== full.notes) {
                chosen = localDraft
                useLocal = true
              }
            } else {
              // Server sudah bergerak: salinan lokal lama dibuang supaya
              // versi yang sudah ditinggalkan tidak hidup lagi.
              localStorage.removeItem(localKey(user.id, full.id))
            }
          }
        } catch {
          /* abaikan salinan lokal rusak */
        }
      }
      baseByIdRef.current.set(chosen.id, full.updated_at)
      baseUpdatedRef.current = chosen.id.startsWith('local-') ? null : full.updated_at
      setDraftBoth(chosen)
      setRemoteConflict(null)
      dirtyRef.current = useLocal
      setSaveState(useLocal ? (navigator.onLine ? 'menyimpan' : 'offline') : 'tersimpan')
      setSelectedId(chosen.elements.find((e) => e.type === 'scene')?.id ?? chosen.elements[0]?.id ?? null)
      setAssignmentId(chosen.assignment_id ?? '')
      setFinalProjectId(chosen.final_project_id ?? '')
      loadTargetPages(chosen.id)
      setStep('tulis')
      if (useLocal && navigator.onLine) void saveRemote(chosen)
    },
    [clearSaveTimer, fetchFullProject, loadTargetPages, saveRemote, setDraftBoth, user],
  )

  // Draf lokal dibersihkan saat logout / ganti pengguna di perangkat
  // yang sama, supaya naskah pengguna sebelumnya tidak tertinggal.
  const prevUserRef = useRef<string | null>(null)
  useEffect(() => {
    const prev = prevUserRef.current
    if (prev && prev !== userId) {
      try {
        const keys: string[] = []
        for (let i = 0; i < localStorage.length; i += 1) {
          const k = localStorage.key(i)
          if (k && (k.startsWith(`ruang-naskah:${prev}:`) || k.startsWith(`ruang-naskah-target:${prev}:`))) keys.push(k)
        }
        keys.forEach((k) => localStorage.removeItem(k))
      } catch { /* abaikan */ }
      clearSaveTimer()
      saveGenRef.current += 1
      setDraftBoth(null)
      setProjects([])
    }
    prevUserRef.current = userId
  }, [clearSaveTimer, setDraftBoth, userId])

  useEffect(() => {
    if (!user) return
    let alive = true
    ;(async () => {
      setLoading(true)
      // Daftar awal kolom ringan saja; isi penuh dimuat saat dibuka.
      const { data, error } = await supabase
        .from('screenplays')
        .select('id,owner_id,title,author_name,template,mode,shared_with_mentor,assignment_id,final_project_id,archived_at,created_at,updated_at')
        .order('updated_at', { ascending: false })
      if (!alive) return
      if (error) {
        say(friendlyError(error, 'Ruang Naskah belum bisa dimuat. Coba muat ulang halaman.'), true)
        setLoading(false)
        return
      }
      const rows = ((data ?? []) as Screenplay[]).map(normalize)
      // Proyek lokal yang belum sempat terkirim (offline) tetap tampil.
      // Salinan lokal kedaluwarsa dibuang: tersinkron >7 hari, belum
      // terkirim (local-) >30 hari; milik pengguna lain selalu dibuang.
      const locals: Screenplay[] = []
      try {
        const now = Date.now()
        const drop: string[] = []
        for (let i = 0; i < localStorage.length; i += 1) {
          const k = localStorage.key(i)
          if (!k || !k.startsWith('ruang-naskah:')) continue
          if (!k.startsWith(`ruang-naskah:${user.id}:`)) {
            drop.push(k)
            continue
          }
          const parsed = JSON.parse(localStorage.getItem(k) ?? '') as { savedAt?: number; draft: Screenplay }
          const age = now - (parsed.savedAt ?? 0)
          const isLocalOnly = k.includes(':local-')
          if (parsed.savedAt && age > (isLocalOnly ? 30 : 7) * 24 * 3600 * 1000) {
            drop.push(k)
            continue
          }
          if (isLocalOnly && parsed.draft) {
            const d = normalize(parsed.draft)
            fullIdsRef.current.add(d.id)
            locals.push(d)
          }
        }
        drop.forEach((k) => localStorage.removeItem(k))
      } catch {
        /* abaikan */
      }
      const all = [...locals, ...rows]
      setProjects(all)
      setLoading(false)
      // Muat awal: buka milik sendiri yang tidak diarsip, paling baru.
      // Arsip / naskah orang lain tidak pernah dibuka otomatis.
      const firstOwn = all.find((x) => x.owner_id === user.id && !x.archived_at)
      if (firstOwn) void openProject(firstOwn)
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
      const d = draftRef.current
      if (d && dirtyRef.current) void saveRemote(d)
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
  }, [saveRemote])

  useEffect(() => {
    draftRef.current = draft
  }, [draft])

  // Izin kolaborator untuk naskah aktif (pemilik selalu penuh).
  useEffect(() => {
    if (!user || !draftId || draftId.startsWith('local-') || isOwner) {
      setCollabPerm(null)
      return
    }
    let alive = true
    void supabase
      .from('screenplay_collaborators')
      .select('permission')
      .eq('screenplay_id', draftId)
      .eq('user_id', user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (alive) setCollabPerm((data?.permission as 'view' | 'edit') ?? null)
      })
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftId, user?.id, isOwner])

  // Menulis bareng real-time: presence + perubahan naskah dari
  // kolaborator. Nama channel unik per naskah; RLS menentukan siapa
  // menerima perubahan. Cilik tidak ikut (server juga menolak).
  useEffect(() => {
    if (!user || !draftId || draftId.startsWith('local-')) return
    if (draftRef.current?.mode === 'cilik') return
    // Presence hanya label peran + key acak per sesi: nama asli tidak
    // disiarkan. Channel private (policy realtime.messages migrasi 233):
    // hanya pemilik/kolaborator/mentor terbagi yang bisa bergabung.
    const channel = supabase.channel(`ruang-naskah-${draftId}`, {
      config: { private: true, presence: { key: presenceKeyRef.current } },
    })
    channel
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState<{ label: string }>()
        const labels = Object.values(state).flat().map((p) => p.label).filter(Boolean)
        const counts = new Map<string, number>()
        labels.forEach((l) => counts.set(l, (counts.get(l) ?? 0) + 1))
        setPresenceNames(
          [...counts.entries()].map(([l, n]) => (n > 1 ? `${l} (${n} orang)` : l)),
        )
      })
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'screenplays', filter: `id=eq.${draftId}` },
        (payload) => {
          const remote = normalize(payload.new as Screenplay)
          if (remote.updated_at === baseByIdRef.current.get(draftId)) return
          const current = draftRef.current
          if (
            current && current.id === remote.id
            && JSON.stringify(current.elements) === JSON.stringify(remote.elements)
            && current.title === remote.title && current.notes === remote.notes
          ) {
            baseByIdRef.current.set(remote.id, remote.updated_at)
            baseUpdatedRef.current = remote.updated_at
            return
          }
          if (dirtyRef.current) {
            setRemoteConflict(remote)
            return
          }
          baseByIdRef.current.set(remote.id, remote.updated_at)
          baseUpdatedRef.current = remote.updated_at
          fullIdsRef.current.add(remote.id)
          setDraftBoth(remote)
          setProjects((p) => p.map((x) => (x.id === remote.id ? remote : x)))
        },
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          void channel.track({
            label:
              profile?.role === 'mentor' ? 'Mentor Sineas'
              : profile?.role === 'admin' ? 'Admin'
              : profile?.role === 'founder' ? 'Founder'
              : cilik ? 'Sineas Cilik' : 'Siswa Sineas Muda',
          })
        }
      })
    return () => {
      setPresenceNames([])
      void supabase.removeChannel(channel)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftId, user?.id])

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

  // Chat menggulir ke pesan terbaru hanya saat pesan bertambah / AI mengetik,
  // bukan saat panel pertama dibuka (riwayat pendek tampil utuh seperti mockup).
  const aiCountRef = useRef(0)
  useEffect(() => {
    const node = aiScrollRef.current
    const bertambah = aiMessages.length > aiCountRef.current && aiCountRef.current > 0
    aiCountRef.current = aiMessages.length
    if (node && step === 'tulis' && rightTab === 'asisten' && (bertambah || aiSending)) {
      node.scrollTop = node.scrollHeight
    }
  }, [aiMessages, aiSending, step, rightTab])

  // Pilihan penugasan + proyek akhir. Siswa HANYA melihat penugasan dari
  // kursus yang ia ikuti (enrollments -> modules.course_id ->
  // lessons.module_id -> assignments.lesson_id) supaya tidak salah kirim
  // ke tugas kursus lain. Mentor/admin/Founder melihat semua. Query yang
  // gagal tidak membuat halaman error: daftar dikosongkan + pesan jujur,
  // ekspor PDF/Word/Fountain tetap bisa dipakai.
  useEffect(() => {
    if (!user || !profile?.role) return
    let alive = true
    ;(async () => {
      try {
        const isSiswa = profile.role === 'siswa'
        const [eRes, cRes, fRes] = await Promise.all([
          isSiswa
            ? supabase.from('enrollments').select('course_id').eq('user_id', user.id)
            : Promise.resolve({ data: null, error: null }),
          supabase.from('courses').select('id,title').limit(50),
          supabase.from('final_projects').select('id,title').eq('owner_id', user.id),
        ])
        if (!alive) return
        if (isSiswa && eRes.error) throw eRes.error
        const enrolledCourseIds = isSiswa
          ? [...new Set(((eRes.data ?? []) as { course_id: string }[]).map((e) => e.course_id))]
          : null
        if (isSiswa && enrolledCourseIds !== null && enrolledCourseIds.length === 0) {
          setAssignments([])
          setAssignmentNote(
            'Kamu belum terdaftar di kursus mana pun, jadi belum ada penugasan tujuan. ' +
              'Naskahmu tetap bisa diekspor jadi PDF, Word, atau Fountain di langkah ini.',
          )
          setFinalProjects((fRes.data ?? []) as { id: string; title: string }[])
          setAssignmentsLoaded(true)
          return
        }
        const modulesQuery = supabase.from('modules').select('id,course_id').limit(300)
        const mRes = enrolledCourseIds
          ? await modulesQuery.in('course_id', enrolledCourseIds)
          : await modulesQuery
        if (!alive) return
        if (mRes.error) throw mRes.error
        const moduleRows = (mRes.data ?? []) as { id: string; course_id: string }[]
        const moduleIds = moduleRows.map((m) => m.id)
        const lessonsQuery = supabase.from('lessons').select('id,title,module_id').limit(600)
        const lRes = enrolledCourseIds
          ? moduleIds.length
            ? await lessonsQuery.in('module_id', moduleIds)
            : { data: [], error: null }
          : await lessonsQuery
        if (!alive) return
        if (lRes.error) throw lRes.error
        const lessonRows = (lRes.data ?? []) as { id: string; title: string; module_id: string }[]
        const lessonIds = lessonRows.map((l) => l.id)
        const assignmentsQuery = supabase.from('assignments').select('id,title,lesson_id').limit(300)
        const aRes = enrolledCourseIds
          ? lessonIds.length
            ? await assignmentsQuery.in('lesson_id', lessonIds)
            : { data: [], error: null }
          : await assignmentsQuery
        if (!alive) return
        if (aRes.error) throw aRes.error
        const lessons = new Map(lessonRows.map((l) => [l.id, l]))
        const modules = new Map(moduleRows.map((m) => [m.id, m.course_id]))
        const courses = new Map(
          ((cRes.data ?? []) as { id: string; title: string }[]).map((c) => [c.id, c.title]),
        )
        const relevan = (o: AssignmentOption) =>
          /skenario|naskah/i.test(`${o.courseTitle} ${o.lessonTitle} ${o.title}`) ? 0 : 1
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
          // Sabuk pengaman: siswa tidak pernah melihat tugas kursus lain,
          // walau rantai lesson/module di atas berubah.
          .filter((o) => !enrolledCourseIds || (o.courseId !== null && enrolledCourseIds.includes(o.courseId)))
          .sort(
            (x, y) =>
              relevan(x) - relevan(y) ||
              x.courseTitle.localeCompare(y.courseTitle) ||
              x.title.localeCompare(y.title),
          )
        setAssignments(opts)
        setAssignmentNote(
          isSiswa && opts.length === 0
            ? 'Kursus yang kamu ikuti belum punya penugasan yang bisa dituju dari sini. ' +
                'Naskahmu tetap bisa diekspor jadi PDF, Word, atau Fountain.'
            : null,
        )
        setFinalProjects((fRes.data ?? []) as { id: string; title: string }[])
        setAssignmentsLoaded(true)
      } catch {
        if (!alive) return
        setAssignments([])
        setAssignmentNote(
          'Daftar penugasan belum bisa dimuat. Naskahmu tetap bisa diekspor jadi PDF, ' +
            'Word, atau Fountain; coba muat ulang halaman untuk mengirim ke penugasan.',
        )
        setAssignmentsLoaded(true)
      }
    })()
    return () => {
      alive = false
    }
  }, [user, profile?.role])

  async function createProject(
    templateKey: string,
    imported?: { title: string; elements: ScriptElement[] },
    link?: { assignmentId?: string; finalProjectId?: string },
    opts?: { title?: string; notes?: string; targetPages?: number },
  ): Promise<string | null> {
    if (!user) return null
    if (creatingRef.current) {
      say('Naskah sebelumnya sedang dibuat, tunggu sebentar.', true)
      return null
    }
    creatingRef.current = true
    try {
    const tpl = TEMPLATES.find((t) => t.key === templateKey) ?? TEMPLATES[0]
    const mode: 'muda' | 'cilik' = cilik || templateKey === 'cilik' ? 'cilik' : 'muda'
    let elements = imported?.elements ?? tpl.elements()
    if (mode === 'cilik') {
      // Siswa Cilik tidak pernah menerima elemen di luar 4, dari
      // template mentor / impor sekalipun.
      elements = elements.filter((e) => CILIK_TYPES.includes(e.type))
      if (elements.length === 0) elements = (TEMPLATES.find((t) => t.key === 'cilik') ?? tpl).elements()
    }
    const base: Screenplay = {
      id: `local-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
      owner_id: user.id,
      title: opts?.title || imported?.title || tpl.title,
      author_name: profile?.name ?? null,
      template: tpl.key,
      mode,
      elements,
      cards: imported ? [] : tpl.cards(),
      notes: opts?.notes ?? '',
      archived_at: null,
      character_cards: [],
      ideas: [],
      shared_with_mentor: false,
      assignment_id: link?.assignmentId ?? null,
      final_project_id: link?.finalProjectId ?? null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }
    clearSaveTimer()
    saveGenRef.current += 1
    const prev = draftRef.current
    if (prev && dirtyRef.current) void saveRemote(prev)
    fullIdsRef.current.add(base.id)
    setProjects((p) => [base, ...p])
    setDraftBoth(base)
    setSelectedId(base.elements[0]?.id ?? null)
    setStep('rencanakan')
    if (opts?.targetPages) {
      setTargetPages(opts.targetPages)
      try { localStorage.setItem(targetKey(user.id, base.id), String(opts.targetPages)) } catch { /* abaikan */ }
    } else loadTargetPages(base.id, 5)
    persistLocal(base)
    dirtyRef.current = true
    editSeqRef.current += 1
    const savedId = await saveRemote(base)
    if (savedId) {
      say(`Naskah "${base.title}" dibuat. Mulai dari Kartu Adegan, lalu tulis.`)
    } else if (!navigator.onLine) {
      say(`Naskah "${base.title}" dibuat di perangkat ini dan akan terkirim ke server saat online. Mulai dari Kartu Adegan, lalu tulis.`)
    } else {
      say(`Naskah "${base.title}" dibuat di perangkat ini, tapi belum terkirim ke server. Periksa koneksi, perubahanmu tetap tersimpan di perangkat.`, true)
    }
    return savedId
    } finally {
      creatingRef.current = false
    }
  }

  async function deleteProject() {
    if (!draft || !user) return
    if (!isOwner) {
      say('Hanya pemilik naskah yang bisa menghapusnya. Kolaborator hanya menyunting isi.', true)
      return
    }
    if (!window.confirm(`Hapus naskah "${draft.title}"? Komentar dan riwayat versinya ikut terhapus.`)) return
    const target = draft
    if (!target.id.startsWith('local-') && !navigator.onLine) {
      say('Kamu sedang offline, naskah belum bisa dihapus dari server. Sambungkan internet dulu, lalu hapus lagi — naskahmu tidak berubah.', true)
      return
    }
    clearSaveTimer()
    saveGenRef.current += 1
    dropQueuedSaves(target.id)
    deletedIdsRef.current.add(target.id)
    try {
      let serverId = target.id.startsWith('local-') ? null : target.id
      // Insert pertama masih berjalan: tunggu, lalu hapus baris servernya
      // supaya tidak tertinggal naskah yatim yang hidup lagi.
      if (!serverId && saveInFlightRef.current?.id === target.id) {
        serverId = await saveInFlightRef.current.promise
      }
      if (serverId) {
        const { error } = await supabase.from('screenplays').delete().eq('id', serverId).eq('owner_id', user.id)
        if (error) throw error
      }
      try {
        localStorage.removeItem(localKey(user.id, target.id))
        localStorage.removeItem(targetKey(user.id, target.id))
        if (serverId) {
          localStorage.removeItem(localKey(user.id, serverId))
          localStorage.removeItem(targetKey(user.id, serverId))
        }
      } catch { /* abaikan */ }
      const rest = projects.filter((p) => p.id !== target.id && p.id !== serverId)
      setProjects(rest)
      setDraftBoth(null)
      dirtyRef.current = false
      const nextOwn = rest.find((x) => x.owner_id === user.id && !x.archived_at)
      if (nextOwn) void openProject(nextOwn)
      say('Naskah terhapus.')
    } catch (err) {
      deletedIdsRef.current.delete(target.id)
      say(friendlyError(err, 'Naskah gagal dihapus. Naskahmu tidak berubah.'), true)
    }
  }

  // Deep-link dari halaman tugas / Proyek Akhir (format disepakati
  // koordinator): /ruang-naskah?template=tugas-kursus&assignment=<id> dan
  // /ruang-naskah?template=proyek-akhir&finalProject=<id>. Diterapkan
  // sekali saat muat, SETELAH daftar penugasan tersaring termuat, dan
  // id tujuan divalidasi ke daftar itu sebelum dikaitkan/dibuatkan draft.
  useEffect(() => {
    if (deepLinkDoneRef.current || loading || !assignmentsLoaded || !user || !profile?.role) return
    const templateParam = searchParams.get('template')
    const assignmentParam = searchParams.get('assignment')
    const finalProjectParam = searchParams.get('finalProject')
    if (!templateParam && !assignmentParam && !finalProjectParam) return
    deepLinkDoneRef.current = true
    setSearchParams({}, { replace: true })
    if (profile.role !== 'siswa') return
    if (assignmentParam && !assignments.some((a) => a.id === assignmentParam)) {
      say('Tautan tugas ini tidak ada di daftar penugasan kursus yang kamu ikuti, jadi naskah tidak dikaitkan ke sana. Pilih penugasan tujuan sendiri di langkah Ekspor & Kirim.', true)
      return
    }
    if (finalProjectParam && !finalProjects.some((f) => f.id === finalProjectParam)) {
      say('Tautan Proyek Akhir ini tidak ditemukan di proyek akhirmu, jadi naskah tidak dikaitkan ke sana.', true)
      return
    }
    const linked = projects.find(
      (pr) =>
        pr.owner_id === user.id &&
        ((assignmentParam && pr.assignment_id === assignmentParam) ||
          (finalProjectParam && pr.final_project_id === finalProjectParam)),
    )
    if (linked) {
      void openProject(linked).then(() => {
        if (assignmentParam) setAssignmentId(assignmentParam)
        if (finalProjectParam) setFinalProjectId(finalProjectParam)
      })
      say('Naskah yang sudah terkait dengan tugas ini dibuka. Isinya tidak ditimpa — lanjutkan dari sini, tujuannya sudah terisi di langkah Ekspor & Kirim.')
      return
    }
    let templateKey =
      templateParam && TEMPLATES.some((t) => t.key === templateParam)
        ? templateParam
        : assignmentParam
          ? 'tugas-kursus'
          : 'proyek-akhir'
    if (cilik && templateKey !== 'cilik' && templateKey !== 'kosong') templateKey = 'cilik'
    void createProject(templateKey, undefined, {
      assignmentId: assignmentParam ?? undefined,
      finalProjectId: finalProjectParam ?? undefined,
    }).then(() => {
      if (assignmentParam) setAssignmentId(assignmentParam)
      if (finalProjectParam) setFinalProjectId(finalProjectParam)
      say('Draft baru dibuat dari template dan tujuannya sudah terisi di langkah Ekspor & Kirim. Rencanakan dulu, lalu tulis dengan kata-katamu sendiri.')
    })
    // projects/openProject/createProject dibaca sekali saat muat selesai.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, assignmentsLoaded, user?.id, profile?.role])

  // Onboarding 4 langkah: sekali tampil per pengguna (localStorage),
  // bisa dilewati dan dibuka lagi dari drawer. Tidak menumpuk di atas
  // deep-link dari halaman tugas.
  useEffect(() => {
    if (!user || profile?.role !== 'siswa') return
    if (searchParams.get('template') || searchParams.get('assignment') || searchParams.get('finalProject')) return
    try {
      if (localStorage.getItem(`ruang-naskah-onboarding:${user.id}`) !== '1') setOnboardOpen(true)
    } catch {
      /* penyimpanan lokal tidak tersedia: lewati onboarding */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, profile?.role])

  function closeOnboarding() {
    setOnboardOpen(false)
    if (!user) return
    try {
      localStorage.setItem(`ruang-naskah-onboarding:${user.id}`, '1')
    } catch {
      /* abaikan */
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
    if (selected.type === 'character') {
      // Tokoh yang sudah ada + varian suara: V.O. (suara narasi / tidak di
      // ruangan) dan O.S. (di luar gambar, masih di lokasi yang sama).
      const bases = [
        ...new Set(
          characters.map((c) => c.name.replace(/\s*\((V\.O\.|O\.S\.|CONT'D)\)\s*$/i, '').trim()).filter(Boolean),
        ),
      ]
      return bases.flatMap((name) => [name, `${name} (V.O.)`, `${name} (O.S.)`])
    }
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
    const from = baseNameOf(renameFrom)
    const to = baseNameOf(renameTo)
    if (!from || !to) return
    let count = 0
    const elements = draft.elements.map((e) => {
      if (e.type === 'character' && baseNameOf(e.text) === from) {
        count += 1
        // Penanda (V.O.)/(O.S.)/(CONT'D) dipertahankan per baris.
        return { ...e, text: `${to}${voiceSuffixOf(e.text)}` }
      }
      return e
    })
    const cards = (draft.character_cards ?? []).map((c) =>
      baseNameOf(c.name) === from ? { ...c, name: to } : c,
    )
    const cardChanged = cards.some((c, i) => c.name !== (draft.character_cards ?? [])[i]?.name)
    if (!count && !cardChanged) {
      say(`Tokoh "${from}" tidak ditemukan.`, true)
      return
    }
    updateDraft({ elements, character_cards: cards })
    if (baseNameOf(sidesChar) === from) setSidesChar(to)
    setRenameFrom('')
    setRenameTo('')
    say(`Nama tokoh ${from} diganti menjadi ${to} di ${count} baris${cardChanged ? ' dan Kartu Tokohnya' : ''}. Penanda (V.O.)/(O.S.) tetap dipertahankan.`)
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
    const d = draftRef.current
    if (!d || !user) return false
    if (d.owner_id !== user.id) {
      say('Hanya pemilik naskah yang bisa menyimpan snapshot versi.', true)
      return false
    }
    let screenplayId = d.id
    if (d.id.startsWith('local-') || dirtyRef.current) {
      const savedId = await saveRemote(d)
      if (!savedId) {
        say('Snapshot belum bisa disimpan karena naskah belum terkirim ke server. Periksa koneksi / selesaikan konflik dulu.', true)
        return false
      }
      screenplayId = savedId
    }
    const latest = draftRef.current?.id === screenplayId || draftRef.current?.id === d.id
      ? draftRef.current
      : d
    const { data, error } = await supabase
      .from('screenplay_versions')
      .insert({
        screenplay_id: screenplayId,
        owner_id: user.id,
        label,
        snapshot: { title: latest.title, elements: latest.elements, cards: latest.cards, notes: latest.notes },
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
    const d = draftRef.current
    if (!d || !user) return
    if (d.owner_id !== user.id) {
      say('Hanya pemilik naskah yang bisa membagikan ke Mentor Sineas atau mematikannya.', true)
      return
    }
    const nextShared = !d.shared_with_mentor
    const next = { ...d, shared_with_mentor: nextShared }
    editSeqRef.current += 1
    setDraftBoth(next)
    persistLocal(next)
    dirtyRef.current = true
    const ok = await saveRemote(next)
    if (!ok) {
      // Gagal terkirim: kembalikan tampilan, jangan pesan sukses palsu.
      const current = draftRef.current
      if (current && current.id === d.id) {
        const reverted = { ...current, shared_with_mentor: d.shared_with_mentor }
        setDraftBoth(reverted)
        persistLocal(reverted)
      }
      say(nextShared
        ? 'Naskah belum berhasil dibagikan ke Mentor Sineas. Periksa koneksi / selesaikan konflik, lalu coba lagi.'
        : 'Pembagian ke mentor belum berhasil dimatikan di server. Coba lagi saat online.', true)
      return
    }
    let snapNote = ''
    if (nextShared) {
      const snapped = await snapshot('Dikirim ke Mentor Sineas')
      if (!snapped) snapNote = ' Snapshot riwayat versinya gagal disimpan, tapi pembagiannya berhasil.'
    }
    say(
      (nextShared
        ? 'Naskah dibagikan ke Mentor Sineas. Mentor bisa membaca dan memberi catatan di baris naskah.'
        : 'Pembagian ke mentor dimatikan. Mentor tidak bisa lagi membuka naskah ini.') + snapNote,
      !!snapNote,
    )
  }

  function restoreVersion(v: ScreenplayVersion) {
    if (!draft || !user) return
    if (draft.owner_id !== user.id) {
      say('Hanya pemilik naskah yang bisa memulihkan riwayat versi.', true)
      return
    }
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

  // ------------------------------------------------------- Fase 2
  async function duplicateProject(src: Screenplay) {
    if (!user) return
    if (src.owner_id !== user.id) {
      say('Hanya pemilik naskah yang bisa menduplikatnya.', true)
      return
    }
    const full = await fetchFullProject(src)
    if (!full) return
    const copy: Screenplay = normalize({
      ...full,
      id: `local-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
      title: `${full.title} (salinan)`.slice(0, 200),
      shared_with_mentor: false,
      assignment_id: null,
      final_project_id: null,
      archived_at: null,
      elements: full.elements.map((e) => ({ ...e, id: `e${Math.random().toString(36).slice(2, 10)}` })),
      cards: full.cards.map((c) => ({ ...c, id: `c${Math.random().toString(36).slice(2, 10)}` })),
      character_cards: (full.character_cards ?? []).map((c) => ({ ...c })),
      ideas: (full.ideas ?? []).map((i) => ({ ...i })),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    clearSaveTimer()
    saveGenRef.current += 1
    const prev = draftRef.current
    if (prev && prev.id !== copy.id && dirtyRef.current) void saveRemote(prev)
    fullIdsRef.current.add(copy.id)
    setProjects((prevAll) => [copy, ...prevAll])
    setDraftBoth(copy)
    setSelectedId(copy.elements[0]?.id ?? null)
    setTargetPages(targetPages)
    try { localStorage.setItem(targetKey(user.id, copy.id), String(targetPages)) } catch { /* abaikan */ }
    persistLocal(copy)
    dirtyRef.current = true
    editSeqRef.current += 1
    const savedId = await saveRemote(copy)
    say(savedId
      ? `Naskah diduplikat jadi "${copy.title}". Salinan ini belum dibagikan ke mentor.`
      : `Salinan "${copy.title}" dibuat di perangkat ini, belum terkirim ke server. Salinan ini belum dibagikan ke mentor.`,
    !savedId)
  }

  async function setArchived(src: Screenplay, archive: boolean) {
    if (!user) return
    if (src.owner_id !== user.id) {
      say('Hanya pemilik naskah yang bisa mengarsipkan atau mengembalikannya.', true)
      return
    }
    if (!src.id.startsWith('local-') && !navigator.onLine) {
      say(`Kamu sedang offline, naskah "${src.title}" belum bisa ${archive ? 'diarsipkan' : 'dikembalikan dari arsip'} di server. Coba lagi saat online — naskahmu tidak berubah.`, true)
      return
    }
    clearSaveTimer()
    saveGenRef.current += 1
    dropQueuedSaves(src.id)
    const next = { ...src, archived_at: archive ? new Date().toISOString() : null }
    const wasActive = draftRef.current?.id === src.id
    setProjects((prev) => prev.map((x) => (x.id === src.id ? { ...x, archived_at: next.archived_at } : x)))
    if (wasActive && archive) {
      setDraftBoth(null)
      dirtyRef.current = false
    } else if (wasActive) {
      setDraftBoth({ ...(draftRef.current as Screenplay), archived_at: null })
    }
    try {
      let serverId = src.id.startsWith('local-') ? null : src.id
      if (!serverId && saveInFlightRef.current?.id === src.id) {
        serverId = await saveInFlightRef.current.promise
      }
      if (serverId) {
        const { data, error } = await supabase
          .from('screenplays')
          .update({ archived_at: next.archived_at })
          .eq('id', serverId)
          .eq('owner_id', user.id)
          .select('updated_at')
        if (error) throw error
        if (data?.[0]) baseByIdRef.current.set(serverId, (data[0] as { updated_at: string }).updated_at)
      }
    } catch (err) {
      // Gagal: kembalikan tampilan seperti semula, tanpa sukses palsu.
      setProjects((prev) => prev.map((x) => (x.id === src.id ? { ...x, archived_at: src.archived_at } : x)))
      if (wasActive && archive) void openProject(src)
      say(friendlyError(err, `Arsip naskah "${src.title}" gagal diubah. Naskahmu tidak berubah.`), true)
      return
    }
    persistLocal(next)
    if (wasActive && archive) {
      const rest = projects.filter((x) => x.id !== src.id && x.owner_id === user.id && !x.archived_at)
      if (rest.length) void openProject(rest[0])
    }
    say(archive ? `Naskah "${src.title}" diarsipkan. Bisa dikembalikan dari Menu & Alat.` : `Naskah "${src.title}" dikembalikan dari arsip.`)
  }

  function patchCharacterCard(id: string, patch: Partial<CharacterCard>) {
    if (!draft) return
    updateDraft({
      character_cards: (draft.character_cards ?? []).map((c) => (c.id === id ? { ...c, ...patch } : c)),
    })
  }

  function addCharacterCard(name = '') {
    if (!draft) return
    updateDraft({ character_cards: [...(draft.character_cards ?? []), makeCharacterCard(name)] })
  }

  function addIdea() {
    const text = ideaInput.trim()
    if (!draft || !text) return
    updateDraft({ ideas: [makeIdeaNote(text), ...(draft.ideas ?? [])] })
    setIdeaInput('')
  }

  function ideaToCard(idea: IdeaNote) {
    if (!draft) return
    const card = { ...makeCard(1, idea.text.slice(0, 80), ''), synopsis: idea.text.slice(0, 160) }
    updateDraft({
      cards: [...draft.cards, card],
      ideas: (draft.ideas ?? []).filter((i) => i.id !== idea.id),
    })
    setFase2(null)
    setStep('rencanakan')
    say('Ide dipindah jadi Kartu Adegan Babak 1. Atur babak dan isinya di Rencanakan.')
  }

  const isMentorRole = profile?.role === 'mentor' || profile?.role === 'admin' || profile?.role === 'founder'

  async function loadMentorTemplates() {
    const { data, error } = await supabase
      .from('mentor_screenplay_templates')
      .select('*')
      .order('updated_at', { ascending: false })
    if (error) {
      say(friendlyError(error, 'Template mentor belum bisa dimuat.'), true)
      return
    }
    const rows = (data ?? []) as MentorTemplate[]
    // Siswa hanya melihat yang terbit; mentor melihat draf miliknya juga.
    setMentorTemplates(rows.filter((t) => t.published || t.mentor_id === user?.id))
  }

  async function saveMentorTemplate(publish: boolean) {
    if (!user || !tplTitle.trim() || !isMentorRole) return
    if (tplKey === 'cilik' && !isMentorRole) {
      say('Template Sineas Cilik hanya bisa dibuat Mentor Sineas/admin.', true)
      return
    }
    const payload = {
      title: tplTitle.trim(),
      instruction: tplInstruction.trim(),
      template_key: tplKey,
      target_pages: tplPages,
      published: publish,
    }
    const { error } = editingTplId
      ? await supabase.from('mentor_screenplay_templates').update(payload).eq('id', editingTplId).eq('mentor_id', user.id)
      : await supabase.from('mentor_screenplay_templates').insert({ mentor_id: user.id, ...payload })
    if (error) {
      say(friendlyError(error, 'Template gagal disimpan.'), true)
      return
    }
    setTplTitle('')
    setTplInstruction('')
    setEditingTplId(null)
    await loadMentorTemplates()
    say(publish
      ? 'Template tugas diterbitkan. Siswa bisa memakainya dari Menu & Alat.'
      : 'Template disimpan sebagai draf. Siswa belum bisa melihatnya sampai kamu terbitkan.')
  }

  async function togglePublishTemplate(t: MentorTemplate) {
    if (!user || t.mentor_id !== user.id) return
    const { error } = await supabase
      .from('mentor_screenplay_templates')
      .update({ published: !t.published })
      .eq('id', t.id)
      .eq('mentor_id', user.id)
    if (error) {
      say(friendlyError(error, 'Status terbit template gagal diubah.'), true)
      return
    }
    await loadMentorTemplates()
    say(t.published
      ? `Template "${t.title}" ditarik jadi draf. Siswa tidak bisa lagi memakainya.`
      : `Template "${t.title}" diterbitkan. Siswa bisa memakainya dari Menu & Alat.`)
  }

  function editMentorTemplate(t: MentorTemplate) {
    setEditingTplId(t.id)
    setTplTitle(t.title)
    setTplInstruction(t.instruction)
    setTplKey(t.template_key)
    setTplPages(t.target_pages)
  }

  async function deleteMentorTemplate(t: MentorTemplate) {
    if (!user || t.mentor_id !== user.id) return
    if (!window.confirm(`Hapus template "${t.title}"?`)) return
    const { error } = await supabase.from('mentor_screenplay_templates').delete().eq('id', t.id).eq('mentor_id', user.id)
    if (error) {
      say(friendlyError(error, 'Template gagal dihapus.'), true)
      return
    }
    if (editingTplId === t.id) setEditingTplId(null)
    await loadMentorTemplates()
    say(`Template "${t.title}" terhapus.`)
  }

  async function applyMentorTemplate(t: MentorTemplate) {
    if (!t.published && t.mentor_id !== user?.id) {
      say('Template ini belum diterbitkan Mentor Sineas.', true)
      return
    }
    setFase2(null)
    setDrawer(false)
    // Siswa Cilik memakai kerangka Cilik (4 elemen) walau template-nya
    // jenis lain; judul/petunjuk/target mentor tetap ikut.
    const key = cilik && t.template_key !== 'cilik' && t.template_key !== 'kosong' ? 'cilik' : t.template_key
    await createProject(key, undefined, undefined, {
      title: t.title,
      notes: t.instruction ? `Petunjuk Mentor Sineas:\n${t.instruction}` : '',
      targetPages: t.target_pages,
    })
  }

  async function loadProgress() {
    const shared = projects.filter((x) => x.owner_id !== user?.id && !x.archived_at && !x.id.startsWith('local-'))
    const ids = shared.map((x) => x.id)
    const openBy: Record<string, number> = {}
    const names: Record<string, string> = {}
    let fullRows: Screenplay[] = shared
    if (ids.length) {
      const [csRes, fullRes] = await Promise.all([
        supabase.from('screenplay_comments').select('screenplay_id,resolved').in('screenplay_id', ids),
        supabase.from('screenplays').select('*').in('id', ids),
      ])
      for (const c of (csRes.data ?? []) as { screenplay_id: string; resolved: boolean }[]) {
        if (!c.resolved) openBy[c.screenplay_id] = (openBy[c.screenplay_id] ?? 0) + 1
      }
      if (fullRes.data) {
        fullRows = (fullRes.data as Screenplay[]).map(normalize).filter((x) => !x.archived_at)
        fullRows.forEach((x) => fullIdsRef.current.add(x.id))
      }
      const ownerIds = [...new Set(shared.map((x) => x.owner_id))]
      const { data: profs } = await supabase.from('profiles').select('id,name').in('id', ownerIds)
      for (const pr of (profs ?? []) as { id: string; name: string }[]) names[pr.id] = pr.name
    }
    setProgressRows(fullRows.map((sp) => ({ sp, author: names[sp.owner_id] ?? 'Siswa', open: openBy[sp.id] ?? 0 })))
  }

  function openFase2(m: Fase2Modal) {
    if (!draft && m && ['tokoh', 'ide', 'laporan', 'baca', 'sides'].includes(m)) {
      say('Buat naskah dulu dari template, lalu alat ini bisa dipakai untuk naskahmu.', true)
      return
    }
    setDrawer(false)
    setFase2(m)
    if (m === 'template') void loadMentorTemplates()
    if (m === 'progres') void loadProgress()
    if (m === 'sides' && !sidesChar && characters.length) setSidesChar(characters[0].name)
  }

  // Mode Baca Keras: speechSynthesis lokal browser, teks tidak dikirim
  // ke mana pun. Suara Indonesia dipilih bila tersedia; nada dibedakan
  // per tokoh supaya dialog terasa bergantian.
  function stopReading() {
    readStopRef.current = true
    try { window.speechSynthesis?.cancel() } catch { /* abaikan */ }
    setReading(false)
    setReadPaused(false)
    setReadIdx(-1)
  }

  useEffect(() => {
    if (!('speechSynthesis' in window)) return
    const load = () => {
      const all = window.speechSynthesis.getVoices()
      setVoices(all)
      setVoiceUri((prev) => prev || all.find((v) => v.lang.toLowerCase().startsWith('id'))?.voiceURI || '')
    }
    load()
    window.speechSynthesis.onvoiceschanged = load
    return () => { window.speechSynthesis.onvoiceschanged = null }
  }, [])

  function startReading() {
    if (!draft) return
    if (!draft.elements.some((e) => e.text.trim())) {
      say('Naskah masih kosong, belum ada yang bisa dibacakan. Tulis adegan pertamamu dulu.', true)
      return
    }
    if (!('speechSynthesis' in window)) {
      say('Browser ini tidak mendukung baca keras. Mode Baca tetap bisa dipakai membaca sendiri.', true)
      return
    }
    stopReading()
    readStopRef.current = false
    const items = draft.elements.filter((e) => e.text.trim())
    if (window.speechSynthesis.getVoices().length === 0) {
      say('Browser ini belum punya suara baca keras. Coba Chrome di HP; Mode Baca tetap bisa dipakai membaca sendiri.', true)
      return
    }
    setReading(true)
    setReadPaused(false)
    let i = 0
    let speaker = ''
    const speakNext = () => {
      if (readStopRef.current) return
      if (i >= items.length) {
        setReading(false)
        setReadIdx(-1)
        return
      }
      const e = items[i]
      const idx = i
      i += 1
      if (e.type === 'character') {
        speaker = baseNameOf(e.text)
        speakNext()
        return
      }
      // Keterangan (parenthetical) tidak dibacakan keras kecuali opsi
      // dinyalakan; nada tokoh tetap mengikuti tokoh terakhir walau ada
      // keterangan di antara nama tokoh dan dialognya.
      if (e.type === 'parenthetical' && !readParenRef.current) {
        speakNext()
        return
      }
      setReadIdx(idx)
      const label =
        e.type === 'scene' ? `Adegan. ${e.text}`
        : e.type === 'dialogue' && speaker ? `${speaker}. ${e.text}`
        : e.text
      // Suara & kecepatan dibaca ulang tiap baris: perubahan di tengah
      // baca berlaku mulai baris berikutnya.
      const allVoices = window.speechSynthesis.getVoices()
      const voice =
        allVoices.find((v) => v.voiceURI === voiceUriRef.current) ??
        allVoices.find((v) => v.lang.toLowerCase().startsWith('id')) ??
        null
      const u = new SpeechSynthesisUtterance(label)
      if (voice) u.voice = voice
      u.lang = voice?.lang ?? 'id-ID'
      u.rate = readRateRef.current
      if (e.type === 'dialogue' && speaker) {
        let h = 0
        for (const ch of speaker) h = (h * 31 + ch.charCodeAt(0)) % 5
        u.pitch = 0.85 + h * 0.12
      }
      if (e.type === 'parenthetical') u.rate = Math.max(0.5, readRateRef.current * 0.9)
      u.onend = speakNext
      u.onerror = (ev) => {
        if (ev.error === 'interrupted' || ev.error === 'canceled') return
        readStopRef.current = true
        setReading(false)
        setReadPaused(false)
        setReadIdx(-1)
        say('Browser ini belum bisa membacakan suara. Mode Baca tetap bisa dipakai membaca sendiri; coba di Chrome HP untuk suara Indonesia.', true)
      }
      window.speechSynthesis.speak(u)
    }
    speakNext()
  }

  function togglePauseReading() {
    if (!('speechSynthesis' in window)) return
    if (readPaused) {
      window.speechSynthesis.resume()
      setReadPaused(false)
    } else {
      window.speechSynthesis.pause()
      setReadPaused(true)
    }
  }

  useEffect(() => () => {
    try { window.speechSynthesis?.cancel() } catch { /* abaikan */ }
  }, [])

  // ------------------------------------------------------------- ekspor
  const author = draft?.author_name || profile?.name || 'Siswa SINEVERSE'
  function guardExport(): boolean {
    if (!draft) {
      say('Buat naskah dulu dari template, lalu ekspor bisa dipakai.', true)
      return false
    }
    if (!draft.elements.some((e) => e.text.trim())) {
      say('Naskah masih kosong, belum ada isi yang bisa diekspor. Tulis adegan pertamamu dulu.', true)
      return false
    }
    return true
  }
  function exportPdf() {
    if (!draft || !guardExport()) return
    downloadBlob(buildScriptPdf(draft.title, author, draft.elements, paper), `${safeFilename(draft.title)}.pdf`)
    say('PDF naskah terunduh: Courier 12, halaman judul, tanpa watermark.')
  }
  function exportDocx() {
    if (!draft || !guardExport()) return
    downloadBlob(buildScriptDocx(draft.title, author, draft.elements, paper), `${safeFilename(draft.title)}.docx`)
    say('File Word (.docx) terunduh dan bisa dibuka di Microsoft Word / Google Docs.')
  }
  function exportFountain() {
    if (!draft || !guardExport()) return
    downloadBlob(
      new Blob([toFountain(draft.title, author, draft.elements)], { type: 'text/plain;charset=utf-8' }),
      `${safeFilename(draft.title)}.fountain`,
    )
    say('File Fountain terunduh. Format terbuka ini bisa dibuka di software naskah lain.')
  }

  function exportFdx() {
    if (!draft || !guardExport()) return
    downloadBlob(buildFdx(draft.title, author, draft.elements), `${safeFilename(draft.title)}.fdx`)
    say('File Final Draft (.fdx) terunduh. Bisa dibuka di Final Draft dan software naskah lain.')
  }
  function exportSides() {
    if (!draft || !guardExport()) return
    if (!sidesChar) {
      say('Pilih tokoh dulu untuk sides-nya.', true)
      return
    }
    const row = characters.find((c) => c.name === sidesChar)
    if (!row || row.dialogues === 0) {
      say(`Tokoh ${sidesChar} belum punya dialog, sides-nya akan kosong. Tulis dialognya dulu atau pilih tokoh lain.`, true)
      return
    }
    downloadBlob(
      buildSidesPdf(draft.title, author, draft.elements, sidesChar, paper),
      `${safeFilename(draft.title)}-sides-${safeFilename(sidesChar)}.pdf`,
    )
    say(`Sides ${sidesChar} terunduh: dialog tokoh itu + petunjuk adegannya.`)
  }

  async function importFile(file: File) {
    try {
      const lower = file.name.toLowerCase()
      let text: string
      let parsed: { title: string | null; elements: ScriptElement[] }
      if (lower.endsWith('.fdx')) {
        parsed = parseFdx(await file.text())
      } else {
        if (lower.endsWith('.docx')) text = await readDocxText(file)
        else if (lower.endsWith('.fountain') || lower.endsWith('.txt')) text = await file.text()
        else {
          say('Format impor yang didukung: .fountain, .txt, .docx, dan .fdx.', true)
          return
        }
        parsed = parseFountain(text)
      }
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
    const d = draftRef.current
    if (!d || !user) return
    if (d.owner_id !== user.id) {
      say('Hanya pemilik naskah yang bisa mengirimnya ke Penugasan. Kolaborator hanya menyunting isi.', true)
      return
    }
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
    if (!d.elements.some((e) => e.text.trim())) {
      say('Naskah masih kosong, belum bisa dikirim ke Penugasan. Tulis isinya dulu.', true)
      return
    }
    if (!navigator.onLine) {
      say('Kamu sedang offline, pengiriman ke Penugasan dibatalkan. Naskahmu tersimpan di perangkat; kirim lagi saat online.', true)
      return
    }
    setBusy(true)
    try {
      const savedId = await saveRemote(d)
      if (!savedId) {
        say('Pengiriman ke Penugasan dibatalkan karena naskah belum berhasil tersimpan ke server (konflik/koneksi). Selesaikan dulu, lalu kirim lagi — belum ada yang terkirim.', true)
        return
      }
      const latest = draftRef.current?.id === savedId ? draftRef.current : d
      const { data: existing } = await supabase
        .from('submissions')
        .select('id,version')
        .eq('assignment_id', opt.id)
        .eq('user_id', user.id)
      const version = Math.max(0, ...((existing ?? []) as { version: number }[]).map((x) => x.version ?? 0)) + 1
      const pdf = buildScriptPdf(latest.title, author, latest.elements, paper)
      const file = new File([pdf], `${safeFilename(latest.title)}.pdf`, { type: 'application/pdf' })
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
      const linkSaved = await saveRemote({ ...(draftRef.current as Screenplay), assignment_id: opt.id })
      const snapped = await snapshot(`Terkirim ke Penugasan: ${opt.title}`)
      const notes = [
        !linkSaved ? 'Kaitan penugasan di naskah belum tersimpan ke server.' : '',
        !snapped ? 'Snapshot riwayat versinya gagal disimpan.' : '',
      ].filter(Boolean).join(' ')
      say(`Naskah terkirim ke Penugasan "${opt.title}" sebagai versi ${version}. Mentor menilai versi terkirim ini.${notes ? ` Catatan: ${notes}` : ''}`, !!notes)
    } catch (err) {
      say(friendlyError(err, 'Naskah gagal dikirim ke Penugasan. Belum ada yang terkirim; coba lagi.'), true)
    } finally {
      setBusy(false)
    }
  }

  async function sendToFinalProject() {
    const d = draftRef.current
    if (!d || !user) return
    if (d.owner_id !== user.id) {
      say('Hanya pemilik naskah yang bisa mengaitkannya ke Proyek Akhir. Kolaborator hanya menyunting isi.', true)
      return
    }
    if (!finalProjectId || !finalProjects.some((f) => f.id === finalProjectId)) {
      say('Pilih Proyek Akhir tujuan dulu. Kalau belum ada, buat di menu Proyek Akhir.', true)
      return
    }
    if (!navigator.onLine) {
      say('Kamu sedang offline, pengaitan ke Proyek Akhir dibatalkan. Coba lagi saat online.', true)
      return
    }
    setBusy(true)
    try {
      const next = { ...d, final_project_id: finalProjectId }
      editSeqRef.current += 1
      setDraftBoth(next)
      persistLocal(next)
      dirtyRef.current = true
      const ok = await saveRemote(next)
      if (!ok) {
        say('Pengaitan ke Proyek Akhir dibatalkan karena naskah belum berhasil tersimpan ke server (konflik/koneksi). Selesaikan dulu, lalu coba lagi.', true)
        return
      }
      const snapped = await snapshot('Dikaitkan ke Proyek Akhir')
      if (!snapped) {
        say('Naskah sudah dikaitkan ke Proyek Akhir, tapi snapshot riwayat versinya gagal disimpan. Kamu tetap di halaman ini; buka Proyek Akhir dari menu bila siap.', true)
        return
      }
      say('Naskah dikaitkan ke Proyek Akhir. Membuka halaman Proyek Akhir…')
      navigate(`/proyek-akhir/${finalProjectId}`)
    } finally {
      setBusy(false)
    }
  }

  // ------------------------------------------------------- Asisten Naskah
  const aiCilik = draft?.mode === 'cilik' || cilik
  const aiLocal = !draft || draft.id.startsWith('local-')
  const aiBaseDisabled = readonly || !isOwner || aiLocal || !online || !aiConsent
  // aiInFlight tetap true sesudah Batal sampai jawaban server benar-benar
  // selesai, supaya kiriman kedua tidak dobel riwayat/kuota dari sisi UI.
  const aiDisabled = aiBaseDisabled || aiInFlight

  useEffect(() => {
    if (!aiSending) return
    const started = Date.now()
    setAiElapsed(0)
    const timer = window.setInterval(() => setAiElapsed(Math.floor((Date.now() - started) / 1000)), 500)
    return () => window.clearInterval(timer)
  }, [aiSending])

  const aiStage =
    aiElapsed < 5
      ? 'Mengirim pertanyaanmu…'
      : aiElapsed < 20
        ? 'Asisten membaca naskahmu…'
        : aiElapsed < 60
          ? 'Penyedia AI gratis sedang menyusun jawaban…'
          : 'Masih menunggu penyedia gratis… sabar ya, jangan tekan kirim lagi.'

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
    // Streaming sejati (Fase 2): jawaban tumbuh bertahap di gelembung.
    // Batal = AbortController sungguhan; server tidak menyimpan riwayat
    // setengah dan kuota tidak berkurang untuk kiriman yang dibatalkan
    // sebelum selesai. Cilik dijawab non-stream oleh server demi
    // penjaga keluaran anak — klien menangani dua-duanya.
    const request = { id: tempId, cancelled: false, text: clean, abort: new AbortController() }
    aiRequestRef.current = request
    setAiError(null)
    setAiStreamText('')
    setAiSending(true)
    setAiInFlight(true)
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
      const res = await sendAiMessageStream(
        draft.id,
        clean,
        action,
        (cumulative: string) => {
          if (!request.cancelled) setAiStreamText(cumulative)
        },
        request.abort.signal,
      )
      if (request.cancelled) return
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
      if (request.cancelled) return
      setAiMessages((m) => m.filter((x) => x.id !== tempId))
      setAiInput(clean)
      setAiError(err instanceof Error ? err.message : 'Asisten Naskah sedang mengalami kendala. Coba lagi sebentar lagi.')
    } finally {
      if (aiRequestRef.current === request) aiRequestRef.current = null
      setAiInFlight(false)
      setAiStreamText('')
      if (!request.cancelled) setAiSending(false)
    }
  }

  function cancelAi() {
    const request = aiRequestRef.current
    if (!request || request.cancelled) return
    request.cancelled = true
    request.abort.abort()
    setAiSending(false)
    setAiStreamText('')
    setAiMessages((m) => m.filter((x) => x.id !== request.id))
    setAiInput(request.text)
    setAiError(
      'Kamu membatalkan kiriman ini. Jawaban setengah jalan tidak disimpan dan kuota ' +
        'tidak berkurang. Kamu bisa langsung bertanya lagi.',
    )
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
  // Shell persis mockup v5 (27 Des 2026): sidebar navy + topbar + hero +
  // bar proyek + tab pill + 3 kolom. Fitur di luar mockup (template,
  // proyek lain, panel Adegan/Tokoh/Catatan, cari&ganti, statistik,
  // pemeriksa) hidup di drawer dari search pill / ikon ☰ hero / Ctrl+K.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setDrawer(true)
      }
      if (e.key === 'Escape') {
        setDrawer(false)
        stopReading()
        setFase2(null)
        setProduksiOpen(false)
        setGuideOpen(false)
        setExampleOpen(false)
        if (onboardOpen) closeOnboarding()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onboardOpen])

  if (!user) return <div className="rn-shell"><main className="rn-main"><p className="rn-muted">Masuk dulu untuk membuka Ruang Naskah.</p></main></div>

  const steps: { key: Step; label: string; short: string }[] = [
    { key: 'rencanakan', label: '1 · Rencanakan', short: '1 Rencana' },
    { key: 'tulis', label: '2 · Tulis', short: '2 Tulis' },
    { key: 'catatan', label: '3 · Catatan Mentor', short: '3 Catatan' },
    { key: 'ekspor', label: '4 · Ekspor & Kirim', short: '4 Ekspor' },
  ]
  const profileName = profile?.name || 'Siswa SINEVERSE'
  const initials = profileName.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('') || 'S'
  const jenjangLabel =
    profile?.role === 'mentor' ? 'Mentor Sineas'
    : profile?.role === 'admin' ? 'Admin'
    : profile?.role === 'founder' ? 'Founder'
    : cilik ? 'Sineas Cilik' : 'Sineas Muda'
  const saveLabel =
    !online || saveState === 'offline' ? 'Offline — tersimpan di perangkat'
    : saveState === 'menyimpan' ? 'Menyimpan otomatis…'
    : saveState === 'gagal' ? 'Tersimpan di perangkat, belum ke server'
    : '✓ Tersimpan otomatis'
  const progress = Math.min(100, Math.round((stats.pages / Math.max(1, targetPages)) * 100))
  const templateLabel = TEMPLATES.find((t) => t.key === draft?.template)?.label ?? 'Naskah'
  const unresolved = comments.filter((c) => !c.resolved).length
  const notedIds = new Set(comments.filter((c) => !c.resolved && c.element_id).map((c) => c.element_id as string))
  const q = drawerQuery.trim().toLowerCase()
  const shownProjects = projects.filter((p) => !p.archived_at && (!q || p.title.toLowerCase().includes(q)))
  const archivedProjects = projects.filter((p) => p.archived_at && p.owner_id === user.id)
  const shownTemplates = TEMPLATES.filter(
    (t) => (cilik ? t.key === 'cilik' || t.key === 'kosong' : t.key !== 'cilik')
      && (!q || `${t.label} ${t.desc}`.toLowerCase().includes(q)),
  )
  const menu: { to: string; label: string; on?: boolean }[] = [
    { to: '/', label: 'Beranda' },
    { to: '/akademi', label: 'Akademi' },
    { to: '/ruang-naskah', label: 'Ruang Naskah', on: true },
    { to: '/komunitas', label: 'Komunitas' },
    { to: '/acara', label: 'Acara' },
    { to: '/pustaka', label: 'Pustaka' },
    { to: '/profil', label: 'Profil Saya' },
  ]
  // Menu Lainnya: rute nyata yang sama dengan menu peran di Layout
  // platform (halaman ini di luar Layout, jadi menu itu tidak ikut).
  const role = profile?.role ?? 'siswa'
  const menuLainnyaItems: { to: string; label: string }[] =
    role === 'founder'
      ? [
          { to: '/founder', label: 'Dashboard Founder' },
          { to: '/founder/menu', label: 'Menu Founder' },
          { to: '/founder/dokumen', label: 'Dokumen Founder' },
          { to: '/founder/pengumuman', label: 'Pengumuman' },
          { to: '/showcase', label: 'Etalase' },
          { to: '/notifikasi', label: 'Notifikasi' },
          { to: '/bantuan', label: 'Bantuan' },
        ]
      : role === 'admin'
        ? [
            { to: '/admin', label: 'Admin' },
            { to: '/admin/dokumen', label: 'Dokumen Admin' },
            { to: '/webinar', label: 'Webinar' },
            { to: '/notifikasi', label: 'Notifikasi' },
            { to: '/bantuan', label: 'Bantuan' },
          ]
        : role === 'mentor'
          ? [
              { to: '/mentor/penilaian', label: 'Penilaian' },
              { to: '/mentor', label: 'Ruang Kerja' },
              { to: '/komunitas-mentor', label: 'Komunitas Mentor' },
              { to: '/webinar', label: 'Webinar' },
              { to: '/notifikasi', label: 'Notifikasi' },
              { to: '/bantuan', label: 'Bantuan' },
            ]
          : cilik
            ? [
                { to: '/proyek-smp', label: 'Proyek' },
                { to: '/karya-smp', label: 'Karya' },
                { to: '/notifikasi', label: 'Notifikasi' },
                { to: '/bantuan', label: 'Bantuan' },
              ]
            : [
                { to: '/proyek', label: 'Proyek' },
                { to: '/proyek-akhir', label: 'Proyek Akhir' },
                { to: '/kru', label: 'Pencari Kru' },
                { to: '/sekolah', label: 'Sekolah' },
                { to: '/showcase', label: 'Etalase' },
                { to: '/webinar', label: 'Webinar' },
                { to: '/growth', label: 'Pertumbuhan' },
                { to: '/mentors', label: 'Mentor Sineas' },
                { to: '/portofolio', label: 'Portofolio' },
                { to: '/notifikasi', label: 'Notifikasi' },
                { to: '/bantuan', label: 'Bantuan' },
              ]
  const bell = (
    <Link to="/notifikasi" className="rn-bell" aria-label="Notifikasi" title="Notifikasi">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
        <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
      </svg>
    </Link>
  )
  const babakName = (act: number) => (act === 1 ? 'BABAK 1 · PEMBUKA' : act === 2 ? 'BABAK 2 · KONFLIK' : 'BABAK 3 · PENUTUP')

  return (
    <div className={`rn-shell ${focusMode ? 'rn-focus' : ''}`}>
      <aside className="rn-side">
        <div className="rn-logochip">
          <img className="i" src="./pwa-192x192.png" alt="Logo SINEVERSE" />
          <img className="w" src="./logo-wordmark.svg" alt="SINEVERSE" />
        </div>
        <div className="rn-tag">Belajar film gratis untuk pelajar Indonesia</div>
        <nav className="rn-menu" aria-label="Menu SINEVERSE">
          {menu.map((m) => (
            <Link key={m.label} to={m.to} className={m.on ? 'on' : ''} aria-current={m.on ? 'page' : undefined}>
              <span className="dot" />{m.label}
            </Link>
          ))}
          <button
            type="button"
            className="rn-menu-more"
            aria-expanded={menuLainnya}
            onClick={() => setMenuLainnya((v) => !v)}
          >
            <span className="dot" />Menu Lainnya<span className="rn-menu-chev">{menuLainnya ? '▾' : '▸'}</span>
          </button>
          {menuLainnya &&
            menuLainnyaItems.map((m) => (
              <Link key={m.to + m.label} to={m.to} className="rn-menu-sub">
                <span className="dot" />{m.label}
              </Link>
            ))}
        </nav>
        <div className="rn-free">
          <h2>Gratis penuh</h2>
          <div className="small">Tanpa watermark, tanpa batas proyek.</div>
          <Link className="pill" to="/sineas-muda">Sineas Muda dibuka 1 Jan 2027</Link>
        </div>
      </aside>

      <main className="rn-main">
        <div className="rn-hptop">
          <div className="rn-logochip">
            <img className="i" src="./pwa-192x192.png" alt="Logo SINEVERSE" />
            <img className="w" src="./logo-wordmark.svg" alt="SINEVERSE" />
          </div>
          <span className="rn-hptop-right">
            {bell}
            <Link to="/profil" className="rn-prof">
              <span className="rn-av">{initials}</span>
              <span><b>{profileName}</b><span>{jenjangLabel}</span></span>
            </Link>
          </span>
        </div>

        <div className="rn-top">
          <button type="button" className="rn-search" onClick={() => setDrawer(true)}>
            <span>Cari naskah, proyek, atau template…</span><span>Ctrl + K</span>
          </button>
          <div className={`rn-saved ${online && saveState !== 'offline' ? '' : 'off'}`}>{saveLabel}</div>
          {bell}
          <Link to="/profil" className="rn-prof">
            <span className="rn-av">{initials}</span>
            <span><b>{profileName}</b><span>{jenjangLabel}</span></span>
          </Link>
        </div>

        <div className="rn-hero">
          <button type="button" className="rn-hero-ic" aria-label="Buka Menu & Alat: proyek, template, dan panduan" onClick={() => setDrawer(true)}>
            <span aria-hidden="true">☰</span><span className="rn-hero-ic-label">Menu &amp; Alat</span>
          </button>
          <div>
            <h1>Ruang Naskah</h1>
            <p className="rn-hero-sub-long">Rencanakan, tulis, terima catatan mentor, lalu ekspor.</p>
            <p className="rn-hero-sub-short">Rencanakan · Tulis · Catatan · Ekspor</p>
            <p className="rn-hero-save">{saveLabel}</p>
          </div>
          <div className="sp" />
          <button type="button" className="rn-btn rn-btn-g rn-hero-export" disabled={!draft} onClick={() => setStep('ekspor')}>
            Ekspor PDF · Word · Fountain
          </button>
        </div>

        {notice && <div className={`rn-notice ${noticeErr ? 'err' : ''}`} role="status">{notice}</div>}
        {remoteConflict && draft && (
          <div className="rn-notice err" role="alert">
            <b>Ada perubahan dari kolaborator.</b> Versi server lebih baru dari yang sedang
            kamu ubah. Muat versi terbaru (ubahan belum tersimpanmu diganti) atau timpa
            server dengan versimu.
            <span className="rn-card-actions" style={{ marginTop: 8 }}>
              <button type="button" className="rn-btn rn-btn-g sm" onClick={() => {
                clearSaveTimer()
                saveGenRef.current += 1
                dropQueuedSaves(remoteConflict.id)
                try { localStorage.removeItem(localKey(user.id, remoteConflict.id)) } catch { /* abaikan */ }
                baseByIdRef.current.set(remoteConflict.id, remoteConflict.updated_at)
                baseUpdatedRef.current = remoteConflict.updated_at
                fullIdsRef.current.add(remoteConflict.id)
                dirtyRef.current = false
                setDraftBoth(remoteConflict)
                setProjects((all) => all.map((x) => (x.id === remoteConflict.id ? remoteConflict : x)))
                setRemoteConflict(null)
                setSaveState('tersimpan')
                say('Versi terbaru kolaborator dimuat. Versi lokal yang dibuang tidak akan muncul lagi.')
              }}>Muat versi terbaru</button>
              <button type="button" className="rn-btn rn-btn-w sm" onClick={() => {
                baseByIdRef.current.set(remoteConflict.id, remoteConflict.updated_at)
                baseUpdatedRef.current = remoteConflict.updated_at
                setRemoteConflict(null)
                dirtyRef.current = true
                const latest = draftRef.current
                if (latest) void saveRemote(latest)
              }}>Timpa dengan punyaku</button>
            </span>
          </div>
        )}
        {draft && !draft.id.startsWith('local-')
          && (presenceNames.length > 1 || presenceNames.some((n) => n.includes('orang'))) && (
          <div className="rn-notice" role="status">
            Sedang menulis bareng: {presenceNames.join(', ')}
          </div>
        )}

        {!draft ? (
          <section className="rn-card rn-panel">
            <h2>{loading ? 'Memuat naskah…' : 'Mulai naskah pertamamu'}</h2>
            {!loading && (
              <>
                <p className="rn-muted">
                  Pilih template. Kamu cukup menulis isinya — font Courier 12, margin, posisi
                  dialog, dan halaman judul diatur otomatis seperti software naskah profesional.
                </p>
                <div className="rn-templates">
                  {shownTemplates.map((t) => (
                    <button key={t.key} type="button" className="rn-template" onClick={() => void createProject(t.key)}>
                      <b>+ {t.label}</b><span>{t.desc}</span>
                    </button>
                  ))}
                  <button type="button" className="rn-template" onClick={() => importRef.current?.click()}>
                    <b>Impor naskah lama</b><span>Fountain (.fountain), teks (.txt), Word (.docx), atau Final Draft (.fdx).</span>
                  </button>
                </div>
                <div className="rn-help-row">
                  <button type="button" className="rn-btn rn-btn-w sm" onClick={() => setOnboardOpen(true)}>Panduan 4 Langkah</button>
                  <button type="button" className="rn-btn rn-btn-w sm" onClick={() => setGuideOpen(true)}>Panduan Kaidah Naskah</button>
                  <button type="button" className="rn-btn rn-btn-w sm" onClick={() => setExampleOpen(true)}>Lihat Contoh Naskah</button>
                </div>
              </>
            )}
          </section>
        ) : (
          <>
            <div className="rn-card rn-proj">
              <div className="thumb"><img src="./pwa-192x192.png" alt="" /></div>
              <div className="rn-proj-main">
                <input
                  className="rn-proj-title"
                  value={draft.title}
                  disabled={readonly}
                  maxLength={200}
                  onChange={(e) => updateDraft({ title: e.target.value })}
                  aria-label="Judul naskah"
                />
                <div className="meta">
                  <span className="tagchip">{templateLabel}</span>
                  <span className="tagchip draft">{draft.shared_with_mentor ? 'Dibagikan' : 'Draft'}</span>
                  <span className="small rn-proj-by">oleh {author} · Mentor Sineas</span>
                  <span className="small rn-proj-by-short">{templateLabel} · {draft.shared_with_mentor ? 'Dibagikan' : 'Draft'} · Mentor Sineas</span>
                </div>
              </div>
              <div className="rn-prog">
                <div className="row"><span className="small rn-prog-label">Progress naskah</span><b>{progress}%</b></div>
                <div className="rn-bar"><i style={{ width: `${progress}%` }} /></div>
              </div>
            </div>

            <div className="rn-tabs">
              {steps.map((s) => (
                <button key={s.key} type="button" className={`rn-tab ${step === s.key ? 'on' : ''}`} onClick={() => setStep(s.key)}>
                  <span className="rn-tab-long">{s.label}</span><span className="rn-tab-short">{s.short}</span>
                </button>
              ))}
              <div className="sp" />
              <button type="button" className="rn-aibtn" onClick={openAsisten}><span className="spark">✦</span> Asisten Naskah</button>
              <button type="button" className="rn-btn rn-btn-w" onClick={() => setStep('catatan')}>Riwayat Versi</button>
              <button
                type="button"
                className="rn-btn rn-btn-g"
                onClick={() => (!isOwner || draft.shared_with_mentor ? setStep('catatan') : void shareToMentor())}
              >
                Minta Catatan
              </button>
            </div>

            {step === 'rencanakan' && (
              <section>
                <p className="rn-muted rn-plan-intro">
                  Susun ceritamu per babak dulu. Geser kartu untuk mengubah urutan, lalu ketuk
                  “Jadikan Adegan” untuk memasukkannya ke naskah.
                </p>
                <div className="rn-cards">
                  {([1, 2, 3] as const).map((act) => (
                    <div key={act} className={`rn-actcol a${act}`}>
                      <div className={`rn-babak b${act}`}>{babakName(act)}</div>
                      {draft.cards.filter((c) => c.act === act).map((c) => (
                        <article
                          key={c.id}
                          className="rn-scenecard"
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
                          <input value={c.title} disabled={readonly} placeholder="Judul adegan"
                            onChange={(e) => patchCard(c.id, { title: e.target.value })} aria-label="Judul kartu adegan" />
                          <input value={c.synopsis ?? ''} disabled={readonly} maxLength={160}
                            placeholder="Sinopsis satu baris adegan ini…"
                            onChange={(e) => patchCard(c.id, { synopsis: e.target.value })} aria-label="Sinopsis adegan" />
                          <textarea value={c.summary} disabled={readonly} placeholder="Apa yang terjadi di adegan ini?"
                            onChange={(e) => patchCard(c.id, { summary: e.target.value })} aria-label="Ringkasan kartu adegan" />
                          {!readonly && (
                            <div className="rn-card-actions">
                              <button type="button" className="rn-btn rn-btn-g sm" onClick={() => cardToScene(c)}>Jadikan Adegan</button>
                              <button type="button" className="rn-btn rn-btn-w sm" onClick={() => moveCard(c.id, -1)}>Naik</button>
                              <button type="button" className="rn-btn rn-btn-w sm" onClick={() => moveCard(c.id, 1)}>Turun</button>
                              <select className="rn-select sm" value={c.act}
                                onChange={(e) => patchCard(c.id, { act: Number(e.target.value) as 1 | 2 | 3 })} aria-label="Babak kartu">
                                <option value={1}>Babak 1</option><option value={2}>Babak 2</option><option value={3}>Babak 3</option>
                              </select>
                              <button type="button" className="rn-btn rn-btn-w sm danger"
                                onClick={() => setCards(draft.cards.filter((x) => x.id !== c.id))}>Hapus</button>
                            </div>
                          )}
                        </article>
                      ))}
                      {!readonly && (
                        <button type="button" className="rn-btn rn-btn-w" onClick={() => setCards([...draft.cards, makeCard(act, '', '')])}>
                          + Kartu Babak {act}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}

            {step === 'tulis' && (
              <div className="rn-cols">
                <section className="rn-card rn-panel rn-col-cards">
                  <div className="rn-phead">
                    <h2>Kartu Adegan</h2>
                    {!readonly && (
                      <button type="button" className="rn-add"
                        onClick={() => { setCards([...draft.cards, makeCard(1, '', '')]); setStep('rencanakan') }}>
                        + Tambah
                      </button>
                    )}
                  </div>
                  {draft.cards.length === 0 && <p className="rn-muted">Belum ada kartu. Ketuk + Tambah untuk merencanakan adegan.</p>}
                  {([1, 2, 3] as const).map((act) => {
                    const cards = draft.cards.filter((c) => c.act === act)
                    if (!cards.length) return null
                    return (
                      <div key={act} className="rn-babak-group">
                        <div className={`rn-babak b${act}`}>{babakName(act)}</div>
                        {cards.map((c, i) => (
                          <button key={c.id} type="button" className="rn-scene" onClick={() => setStep('rencanakan')}>
                            <span className="rn-scene-txt">
                              <span className={`rn-babak b${act} rn-scene-babak`}>BABAK {act}</span>
                              <b>{act}.{i + 1} {c.title || '(tanpa judul)'}</b>
                              {(c.synopsis || c.summary) && <span className="rn-scene-sum">{c.synopsis || c.summary}</span>}
                            </span>
                            <span className="rn-scene-chev">›</span>
                          </button>
                        ))}
                      </div>
                    )
                  })}
                </section>

                <section className="rn-card rn-panel rn-editor">
                  <div className="rn-edhead">
                    <span className="small"><b>Courier 12</b> · format otomatis<span className="rn-edhead-long"> · 1 halaman ≈ 1 menit</span></span>
                    <span className="rn-edhead-right">
                      <button type="button" className="rn-guide-btn" onClick={() => setGuideOpen(true)}>Panduan Kaidah</button>
                      <span className="rn-label-babak">Babak {selected?.act ?? 1}</span>
                    </span>
                  </div>
                  {!readonly && (
                    <div className="rn-chips" aria-label="Format baris">
                      {types.map((t) => (
                        <button key={t} type="button" className={`rn-chip ${selected?.type === t ? 'on' : ''}`}
                          onClick={() => selected && patchElement(selected.id, { type: t })}>
                          {CHIP_LABELS[t]}
                        </button>
                      ))}
                    </div>
                  )}
                  {!readonly && suggestions.length > 0 && (
                    <div className="rn-auto" aria-label="Saran otomatis">
                      <span>Autocomplete:</span>
                      {suggestions.map((s, i) => (
                        <span key={s} className="rn-auto-item">
                          {i > 0 && <span className="rn-auto-dot">·</span>}
                          <button type="button" onClick={() => applySuggestion(s)}>{s}</button>
                        </span>
                      ))}
                    </div>
                  )}
                  <div className={`rn-paper ${dark ? 'dark' : ''}`} style={{ fontSize: `${15.5 * fontScale}px` }}>
                    {draft.elements.map((e) => (
                      <div key={e.id}
                        className={`rn-el ${e.type} ${e.type === 'transition' && /^FADE IN/i.test(e.text.trim()) ? 'fadein' : ''} ${isEndMark(e.text) ? 'endmark' : ''} ${showActs ? `act${e.act}` : 'noact'} ${selected?.id === e.id ? 'selected' : ''} ${notedIds.has(e.id) ? 'hl' : ''}`}
                        onClick={() => setSelectedId(e.id)}>
                        {!readonly && (
                          <span className="rn-el-tools">
                            <button type="button" onClick={() => moveElement(e.id, -1)}>Naik</button>
                            <button type="button" onClick={() => moveElement(e.id, 1)}>Turun</button>
                            <button type="button" onClick={() => patchElement(e.id, { act: ((e.act % 3) + 1) as 1 | 2 | 3 })}>Babak {e.act}</button>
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
                          placeholder={CHIP_LABELS[e.type]}
                          aria-label={CHIP_LABELS[e.type]}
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
                        {notedIds.has(e.id) && <span className="rn-note-badge">Catatan mentor</span>}
                      </div>
                    ))}
                  </div>
                  <div className="rn-ketuk">Ketuk format, lalu tulis:</div>
                  <button type="button" className="rn-aibtn rn-ai-wide" onClick={openAsisten}>
                    <span className="spark">✦</span> Tanya Asisten Naskah
                  </button>
                  <div className="rn-edfoot">
                    <span><b>{stats.pages} halaman</b> · ±{stats.minutes} menit · {stats.words} kata · {stats.scenes} adegan</span>
                    <span className="rn-edfoot-btns">
                      <button type="button" className={focusMode ? 'on' : ''} onClick={() => setFocusMode(!focusMode)}>Mode Fokus</button>
                      <span>·</span>
                      <button type="button" className={dark ? 'on' : ''} onClick={() => setDark(!dark)}>Mode Gelap</button>
                      <span>·</span>
                      <span>{online ? 'Offline tersimpan' : 'Offline — tersimpan'}</span>
                    </span>
                  </div>
                </section>

                <section className="rn-card rn-panel rn-hp-mentor">
                  <div className="rn-phead">
                    <h2>Catatan Mentor</h2>
                    {unresolved > 0 && <span className="rn-badge">{unresolved} baru</span>}
                  </div>
                  {comments.length === 0 ? (
                    <p className="rn-muted">Belum ada catatan. Ketuk Minta Catatan supaya Mentor Sineas membaca naskahmu.</p>
                  ) : (
                    comments.slice(-1).map((c) => (
                      <div key={c.id} className="rn-msg">
                        <div className="who2">
                          <span className="rn-av">M</span>
                          <span><b>{authorNames[c.author_id] ?? 'Mentor Sineas'}</b>
                            <span className="small">{sceneLabelForElement(draft.elements, c.element_id)} · terikat baris · tanpa DM bebas</span></span>
                        </div>
                        <p>“{c.body}”</p>
                        <span className={`rn-status ${c.resolved ? 'done' : ''}`}>{c.resolved ? 'Selesai' : 'Belum selesai'}</span>
                      </div>
                    ))
                  )}
                  <div className="rn-reply">
                    <input className="rn-reply-in" value={commentBody} placeholder="Balas catatan mentor…"
                      onChange={(e) => setCommentBody(e.target.value)} aria-label="Balas catatan mentor" />
                    <button type="button" className="rn-btn rn-btn-g" disabled={busy || !commentBody.trim()} onClick={() => void addComment()}>Kirim</button>
                  </div>
                </section>

                <section className="rn-card rn-panel rn-aipanel" ref={aiPanelRef}>
                  <div className="rn-ptabs" role="tablist" aria-label="Panel kanan">
                    <button type="button" role="tab" aria-selected={rightTab === 'mentor'}
                      className={`rn-ptab ${rightTab === 'mentor' ? 'on' : ''}`} onClick={() => setRightTab('mentor')}>
                      Catatan Mentor{unresolved > 0 && <span className="n">{unresolved}</span>}
                    </button>
                    <button type="button" role="tab" aria-selected={rightTab === 'asisten'}
                      className={`rn-ptab ${rightTab === 'asisten' ? 'on' : ''}`} onClick={() => setRightTab('asisten')}>
                      <span className="spark">✦</span> Asisten Naskah
                    </button>
                  </div>

                  {rightTab === 'mentor' && (
                    <div className="rn-mentor-pane">
                      <div className="rn-ok">
                        <b>{comments.length} catatan mentor</b>
                        {comments.length > 0 && ` · ${unresolved} belum selesai`}
                      </div>
                      {comments.slice(-3).map((c) => (
                        <div key={c.id} className="rn-msg">
                          <div className="who2">
                            <span className="rn-av">M</span>
                            <span><b>{authorNames[c.author_id] ?? 'Mentor Sineas'}</b>
                              <span className="small">{sceneLabelForElement(draft.elements, c.element_id)} · terikat baris · tanpa DM bebas</span></span>
                          </div>
                          {c.quote && <p className="rn-quote">“{c.quote}”</p>}
                          <p>{c.body}</p>
                          <span className={`rn-status ${c.resolved ? 'done' : ''}`}>{c.resolved ? 'Selesai' : 'Belum selesai'}</span>
                        </div>
                      ))}
                      <button type="button" className="rn-btn rn-btn-g" onClick={() => setStep('catatan')}>Buka Catatan Mentor</button>
                      <h3>Pemeriksa Format</h3>
                      {issues.length === 0 ? (
                        <p className="rn-muted">Format naskahmu sudah rapi. Kerja bagus.</p>
                      ) : (
                        <div className="rn-list">
                          {issues.map((issue, i) => (
                            <button key={`${issue.elementId}-${i}`} type="button" className="rn-list-item rn-issue"
                              onClick={() => issue.elementId && focusElement(issue.elementId)}>
                              {issue.message}
                            </button>
                          ))}
                        </div>
                      )}
                      <p className="rn-muted">
                        Pemeriksa hanya menjelaskan. Kata-katamu tidak pernah diubah atau dituliskan oleh sistem.
                        Courier 12 · margin kiri 1,5 inci · 1 halaman ≈ 1 menit film.
                      </p>
                    </div>
                  )}

                  {rightTab === 'asisten' && (
                    <div className="rn-ai">
                      <div className="rn-ai-sub">
                        <span><b>AI di SINEBOT</b> · chat bebas, tanya apa saja</span>
                        <span className="rn-free-ai">Gratis</span>
                      </div>
                      <div className="rn-aihead">
                        <span className="rn-aiav">✦</span>
                        <span><b>Asisten Naskah</b><span>AI di SINEBOT · chat bebas</span></span>
                        <span className="rn-free-ai">Gratis</span>
                      </div>
                      {readonly && <p className="rn-ai-note-box">Riwayat bantuan AI siswa (baca saja)</p>}
                      {!readonly && aiLocal && (
                        <p className="rn-ai-note-box">Naskah ini belum tersimpan ke server. Tunggu tersimpan otomatis (atau kembali online) dulu, lalu Asisten Naskah bisa dipakai.</p>
                      )}
                      {!readonly && !aiLocal && !online && (
                        <p className="rn-ai-note-box">Kamu sedang offline. Asisten Naskah butuh internet — naskahmu tetap tersimpan di perangkat dan sinkron saat online.</p>
                      )}
                      {!readonly && !aiConsent && (
                        <div className="rn-ai-consent">
                          <p>
                            {aiCilik
                              ? 'Pertanyaanmu dikirim ke penyedia AI gratis (lewat SINEBOT) supaya bisa dijawab. Untuk Sineas Cilik, Asisten hanya membantu istilah dan format — isi naskahmu tidak dikirim. Jangan tulis data pribadi, dan jangan tempel isi naskah atau data pribadi di chat.'
                              : 'Pertanyaan dan isi naskahmu dikirim ke penyedia AI gratis (lewat SINEBOT) supaya bisa dijawab. Jangan tulis data pribadi (nama lengkap, alamat, nomor HP, kata sandi) di chat.'}
                          </p>
                          <button type="button" className="rn-btn rn-btn-g" onClick={acceptAiConsent}>Mengerti, mulai</button>
                        </div>
                      )}
                      <div className="rn-chat" ref={aiScrollRef} aria-live="polite">
                        {aiMessages.length === 0 && !aiSending && (
                          <p className="rn-muted">
                            {readonly
                              ? 'Siswa belum pernah memakai bantuan AI untuk naskah ini.'
                              : 'Tanya apa saja soal naskahmu: tokoh pendiam, pembuka yang membosankan, istilah yang belum paham. Asisten membantumu berpikir — adegan dan dialog tetap kamu yang menulis.'}
                          </p>
                        )}
                        {aiMessages.map((m, mi) => (
                          <div key={m.id} className={m.role === 'user' ? 'rn-bubble-me' : 'rn-bubble-ai'}>
                            {m.role === 'ai' && mi === aiMessages.findIndex((x) => x.role === 'ai') && (
                              <span className="rn-who-ai"><span className="dotai">✦</span> ASISTEN NASKAH</span>
                            )}
                            {m.role === 'ai' ? renderAiText(m.content) : <p>{m.content}</p>}
                            {m.role === 'ai' && m.kerangka && m.kerangka.length > 0 && !readonly && (
                              <button type="button" className="rn-pakai" onClick={() => applyKerangka(m.kerangka as KerangkaItem[])}>
                                Pakai Kerangka Ini → Kartu Adegan
                              </button>
                            )}
                          </div>
                        ))}
                        {aiSending && aiStreamText && (
                          <div className="rn-bubble-ai rn-streaming" role="status" aria-label="Jawaban Asisten Naskah sedang ditulis">
                            {renderAiText(aiStreamText)}
                            <span className="rn-stream-caret" aria-hidden="true">▍</span>
                            <div className="rn-card-actions">
                              <button type="button" className="rn-btn rn-btn-w sm" onClick={cancelAi}>Batal</button>
                            </div>
                          </div>
                        )}
                        {aiSending && !aiStreamText && (
                          <div className="rn-bubble-ai rn-typing rn-ai-wait" role="status">
                            <p><b>{aiStage}</b> · {aiElapsed} detik</p>
                            <p>Biasanya 10 detik–2 menit. Penyedia AI gratis bisa lambat saat ramai — naskahmu tetap aman dan tersimpan.</p>
                            <button type="button" className="rn-btn rn-btn-w sm" onClick={cancelAi}>Batal</button>
                          </div>
                        )}
                      </div>
                      {aiError && <p className="rn-ai-error" role="alert">{aiError}</p>}
                      {!readonly && (
                        <>
                          <div className="rn-scut-label"><b>Jalan pintas</b> — atau ketik pertanyaanmu sendiri di bawah</div>
                          <div className="rn-scut-row">
                            <div className="rn-scuts">
                              <button type="button" className="rn-scut on" disabled={aiDisabled} onClick={() => aiShortcut('kerangka')}>✦ Buat Kerangka Adegan</button>
                              <button type="button" className="rn-scut" disabled={aiDisabled} onClick={() => aiShortcut('arah')}>Pilihan Arah Cerita</button>
                              <button type="button" className="rn-scut" disabled={aiDisabled} onClick={() => aiShortcut('ejaan')}>Rapikan Ejaan &amp; Format</button>
                              <button type="button" className="rn-scut" disabled={aiDisabled} onClick={() => aiShortcut('latihan')}>Contoh Latihan</button>
                              <button type="button" className="rn-scut" disabled={aiDisabled} onClick={() => aiShortcut('struktur')}>Cek Struktur</button>
                              <button type="button" className="rn-scut" disabled={aiDisabled} onClick={() => aiShortcut('istilah')}>Tanya Istilah</button>
                            </div>
                            <div className="rn-scut-fade">›</div>
                          </div>
                          <div className="rn-chatbox">
                            <textarea
                              ref={aiInputRef}
                              value={aiInput}
                              disabled={aiBaseDisabled}
                              rows={1}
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
                            <button type="button" className="rn-send" disabled={aiDisabled || aiInput.trim() === ''}
                              aria-label="Kirim pertanyaan" onClick={sendAiFromInput}>↑</button>
                          </div>
                        </>
                      )}
                      <p className="rn-ai-note">
                        <b>Bantuan AI tercatat di riwayat</b> — Mentor Sineas bisa melihatnya. AI tidak
                        menuliskan adegan/dialog tugasmu (contoh latihan tidak untuk dikirim ke
                        penugasan) dan bisa salah; penilaian tetap oleh <b>Mentor Sineas</b>.
                        {' '}<b>Jangan tulis data pribadi di chat{aiCilik ? ', dan jangan tempel isi naskahmu di chat' : ''}.</b>
                        {aiQuota && <> <b>Sisa bantuan AI hari ini: {aiQuota.remaining} dari {aiQuota.limit}</b></>}
                      </p>
                    </div>
                  )}
                </section>

                <div className="rn-exports">
                  <button type="button" className="rn-btn rn-btn-g" onClick={exportPdf}>Ekspor PDF</button>
                  <button type="button" className="rn-btn rn-btn-w" onClick={exportDocx}>Word</button>
                  <button type="button" className="rn-btn rn-btn-w" onClick={exportFountain}>Fountain</button>
                </div>
                <div className="rn-freebar">
                  <b>Gratis penuh · tanpa watermark</b>
                  <p>Sineas Muda dibuka 1 Jan 2027 · Satu per satu, untuk pelajar Indonesia.</p>
                </div>
              </div>
            )}

            {step === 'catatan' && (
              <div className="rn-two">
                <section className="rn-card rn-panel">
                  <div className="rn-phead"><h2>Catatan Mentor</h2>{unresolved > 0 && <span className="rn-badge">{unresolved} baru</span>}</div>
                  {isOwner ? (
                    <>
                      <p className="rn-muted">
                        Bagikan ke Mentor Sineas — semua Mentor Sineas dapat membaca naskah ini dan
                        memberi catatan langsung di baris naskah. Mereka tidak bisa mengubah teksmu.
                        Kamu bisa berhenti membagikan kapan saja. Tanpa DM bebas — aman untuk pelajar.
                      </p>
                      <button type="button" className="rn-btn rn-btn-g" onClick={() => void shareToMentor()}>
                        {draft.shared_with_mentor ? 'Matikan pembagian ke mentor' : 'Bagikan ke Mentor Sineas'}
                      </button>
                    </>
                  ) : (
                    <p className="rn-muted">
                      {canEdit
                        ? 'Kamu kolaborator penyunting: kamu bisa menyunting isi, produksi, dan catatan. Membagikan ke mentor, menghapus, mengarsipkan, dan mengirim ke Penugasan/Proyek Akhir hanya bisa dilakukan pemilik naskah.'
                        : 'Kamu bisa membaca dan memberi catatan. Pengaturan pemilik tetap di tangan pemilik naskah.'}
                    </p>
                  )}
                  <label className="rn-label">Baris yang dipilih</label>
                  <select className="rn-select" value={selected?.id ?? ''} onChange={(e) => setSelectedId(e.target.value)}>
                    {draft.elements.map((e, i) => (
                      <option key={e.id} value={e.id}>{i + 1}. {CHIP_LABELS[e.type]} — {e.text.trim().slice(0, 60) || '(kosong)'}</option>
                    ))}
                  </select>
                  <label className="rn-label">{readonly ? 'Catatan mentor untuk baris ini' : 'Tulis catatan / balasan'}</label>
                  <textarea className="rn-textarea" rows={4} value={commentBody}
                    placeholder="Contoh: Dialog ini kuat, coba beri jeda sebelum kalimat terakhir."
                    onChange={(e) => setCommentBody(e.target.value)} />
                  <button type="button" className="rn-btn rn-btn-g" style={{ marginTop: 10 }} disabled={busy} onClick={() => void addComment()}>
                    Simpan catatan di baris ini
                  </button>
                  <div className="rn-comment-list">
                    {comments.length === 0 && <p className="rn-muted">Belum ada catatan.</p>}
                    {comments.map((c) => (
                      <article key={c.id} className="rn-msg">
                        <div className="who2">
                          <span className="rn-av">M</span>
                          <span>
                            <b>{authorNames[c.author_id] ?? (c.author_id === draft.owner_id ? 'Penulis' : 'Mentor Sineas')}</b>
                            <span className="small">{new Date(c.created_at).toLocaleString('id-ID')}</span>
                          </span>
                        </div>
                        {c.quote && <p className="rn-quote">“{c.quote}”</p>}
                        <p>{c.body}</p>
                        <span className={`rn-status ${c.resolved ? 'done' : ''}`}>{c.resolved ? 'Selesai' : 'Belum selesai'}</span>
                        <div className="rn-card-actions">
                          {c.element_id && (
                            <button type="button" className="rn-btn rn-btn-w sm" onClick={() => focusElement(c.element_id as string)}>Lihat barisnya</button>
                          )}
                          <button type="button" className="rn-btn rn-btn-w sm" onClick={() => void toggleResolved(c)}>
                            {c.resolved ? 'Buka lagi' : 'Tandai selesai'}
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                </section>

                <section className="rn-card rn-panel">
                  <h2>Riwayat Versi</h2>
                  <p className="rn-muted">
                    Snapshot tersimpan otomatis saat naskah dibagikan ke mentor atau dikirim ke
                    Penugasan/Proyek Akhir. Kamu juga bisa menyimpan snapshot manual.
                  </p>
                  {isOwner && (
                    <button type="button" className="rn-aibtn"
                      onClick={() => void snapshot(`Snapshot ${new Date().toLocaleString('id-ID')}`).then((ok) => ok && say('Snapshot versi tersimpan.'))}>
                      Simpan snapshot sekarang
                    </button>
                  )}
                  <div className="rn-list" style={{ marginTop: 14 }}>
                    {versions.length === 0 && <p className="rn-muted">Belum ada riwayat versi.</p>}
                    {versions.map((v) => (
                      <div key={v.id} className="rn-list-item">
                        <b>{v.label}</b>
                        <small>{new Date(v.created_at).toLocaleString('id-ID')} · {v.snapshot.elements.length} baris · {versionDiff(v)}</small>
                        {isOwner && (
                          <button type="button" className="rn-btn rn-btn-w sm" style={{ marginTop: 8 }} onClick={() => restoreVersion(v)}>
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
              <div className="rn-two rn-export-grid">
                <aside className="rn-card rn-panel">
                  <h2>Ekspor &amp; Kirim</h2>
                  <label className="rn-label">Ukuran kertas</label>
                  <select className="rn-select" value={paper} onChange={(e) => setPaper(e.target.value as PaperSize)}>
                    <option value="A4">A4</option>
                    <option value="Letter">Letter</option>
                  </select>
                  <div className="rn-list" style={{ marginTop: 14 }}>
                    <button type="button" className="rn-btn rn-btn-g" onClick={exportPdf}>Ekspor PDF</button>
                    <button type="button" className="rn-btn rn-btn-navy" onClick={exportDocx}>Ekspor Word (.docx)</button>
                    <button type="button" className="rn-btn rn-btn-w" onClick={exportFountain}>Ekspor Fountain</button>
                    <button type="button" className="rn-btn rn-btn-w" onClick={exportFdx}>Ekspor Final Draft (.fdx)</button>
                    <button type="button" className="rn-btn rn-btn-w" onClick={() => openFase2('sides')}>Sides per Tokoh (PDF)</button>
                    <button type="button" className="rn-btn rn-btn-w" onClick={() => openFase2('baca')}>Mode Baca / Baca Keras</button>
                    <button type="button" className="rn-btn rn-btn-w" onClick={() => { if (guardExport()) window.print() }}>Pratinjau cetak</button>
                  </div>
                  <p className="rn-muted">
                    Semua ekspor gratis, tanpa watermark, lengkap dengan halaman judul standar:
                    judul, penulis, dan kontak SINEVERSE di kiri bawah.
                  </p>
                  {profile?.role === 'siswa' && !isOwner && (
                    <p className="rn-muted" style={{ marginTop: 16 }}>
                      Kamu kolaborator naskah ini. Mengirim ke Penugasan / Proyek Akhir hanya bisa
                      dilakukan pemilik naskah; kamu tetap bisa menyunting isi dan mengekspor salinanmu.
                    </p>
                  )}
                  {profile?.role === 'siswa' && isOwner && (
                    <>
                      <h3 style={{ marginTop: 20 }}>Kirim ke Penugasan</h3>
                      <label className="rn-label">Penugasan tujuan</label>
                      <select className="rn-select" value={assignmentId} onChange={(e) => setAssignmentId(e.target.value)}>
                        <option value="">Pilih penugasan…</option>
                        {assignments.map((a) => (
                          <option key={a.id} value={a.id}>{a.courseTitle} — {a.title}</option>
                        ))}
                      </select>
                      <p className="rn-muted rn-assign-note">
                        Daftar ini hanya penugasan dari kursus yang kamu ikuti, yang paling relevan
                        (Penulisan Skenario) di urutan atas.
                      </p>
                      {assignmentNote && <p className="rn-ai-error" role="status">{assignmentNote}</p>}
                      {assignmentId && assignments.length > 0 && !assignments.some((a) => a.id === assignmentId) && (
                        <p className="rn-ai-error" role="status">
                          Penugasan dari tautan tugas tidak ada di daftar kursus yang kamu ikuti,
                          jadi belum bisa dituju dari sini. Pilih penugasan lain di atas, atau
                          ekspor naskahmu jadi PDF.
                        </p>
                      )}
                      <label className="rn-label">Catatan proses</label>
                      <textarea className="rn-textarea" rows={4} value={processNote}
                        placeholder="Ceritakan cara kamu menulis naskah ini (minimal 10 karakter)."
                        onChange={(e) => setProcessNote(e.target.value)} />
                      <button type="button" className="rn-btn rn-btn-g" style={{ marginTop: 10 }} disabled={busy}
                        onClick={() => void sendToAssignment()}>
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
                      <button type="button" className="rn-btn rn-btn-navy" style={{ marginTop: 10 }} disabled={busy}
                        onClick={() => void sendToFinalProject()}>
                        Kaitkan naskah ke Proyek Akhir
                      </button>
                    </>
                  )}
                </aside>
                <div>
                  <p className="rn-muted">Pratinjau cetak {paper} — halaman judul + naskah Courier 12.</p>
                  <div className="rn-preview">
                    <div className="tp">
                      <p style={{ textTransform: 'uppercase' }}>{draft.title}</p>
                      <p>ditulis oleh</p>
                      <p>{author}</p>
                      <p className="tp-contact">{author}<br />SINEVERSE</p>
                    </div>
                    {draft.elements.filter((e) => e.text.trim()).map((e) => (
                      <p key={e.id} className={`p-${e.type}${isEndMark(e.text) ? ' p-endmark' : ''}${e.type === 'transition' && /^FADE IN/i.test(e.text.trim()) ? ' p-fadein' : ''}`}>{e.text}</p>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </main>

      <input
        ref={importRef}
        type="file"
        accept=".fountain,.txt,.docx,.fdx"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) void importFile(f)
          e.target.value = ''
        }}
      />

      {drawer && (
        <div className="rn-drawer-wrap" role="dialog" aria-modal="true" aria-label="Proyek, template, dan alat Ruang Naskah">
          <button type="button" className="rn-drawer-scrim" aria-label="Tutup" onClick={() => setDrawer(false)} />
          <aside className="rn-drawer">
            <div className="rn-phead">
              <h2>Proyek &amp; Alat</h2>
              <button type="button" className="rn-btn rn-btn-w sm" onClick={() => setDrawer(false)}>Tutup ✕</button>
            </div>
            <input
              className="rn-input rn-drawer-search"
              value={drawerQuery}
              autoFocus
              placeholder="Cari naskah, proyek, atau template…"
              onChange={(e) => setDrawerQuery(e.target.value)}
              aria-label="Cari naskah, proyek, atau template"
            />

            <h3>Bantuan &amp; Panduan</h3>
            <div className="rn-list">
              <button type="button" className="rn-list-item" onClick={() => { setDrawer(false); setGuideOpen(true) }}>
                <b>Panduan Kaidah Naskah</b>
                <small>6 elemen format, V.O. vs O.S., dan contoh mini yang benar.</small>
              </button>
              <button type="button" className="rn-list-item" onClick={() => { setDrawer(false); setExampleOpen(true) }}>
                <b>Lihat Contoh Naskah</b>
                <small>Contoh fiktif lengkap 3 babak, hanya-baca, tidak tersimpan ke akunmu.</small>
              </button>
              <button type="button" className="rn-list-item" onClick={() => { setDrawer(false); setOnboardOpen(true) }}>
                <b>Panduan 4 Langkah</b>
                <small>Rencanakan, Tulis, Catatan Mentor, Ekspor.</small>
              </button>
            </div>

            <h3>Alat Menulis</h3>
            {!draft && <p className="rn-muted">Buat naskah dulu dari template di bawah, lalu Kartu Tokoh, Parkir Ide, Laporan, Mode Baca, Sides, dan Produksi bisa dipakai.</p>}
            <div className="rn-list">
              <button type="button" className="rn-list-item" disabled={!draft} onClick={() => openFase2('tokoh')}>
                <b>Kartu Tokoh</b>
                <small>Profil tokoh: mau apa, takut apa, berubah bagaimana, ciri bicaranya.</small>
              </button>
              <button type="button" className="rn-list-item" disabled={!draft} onClick={() => openFase2('ide')}>
                <b>Parkir Ide</b>
                <small>Tampung ide liar, pindah jadi Kartu Adegan kapan pun siap.</small>
              </button>
              <button type="button" className="rn-list-item" disabled={!draft} onClick={() => openFase2('laporan')}>
                <b>Laporan Tokoh &amp; Lokasi</b>
                <small>Tokoh muncul di adegan mana, lokasi apa saja yang dipakai.</small>
              </button>
              <button type="button" className="rn-list-item" disabled={!draft} onClick={() => openFase2('baca')}>
                <b>Mode Baca / Baca Keras</b>
                <small>Baca bersih atau dengarkan naskahmu dibacakan browser.</small>
              </button>
              <button type="button" className="rn-list-item" disabled={!draft} onClick={() => openFase2('sides')}>
                <b>Sides per Tokoh</b>
                <small>Cetakan PDF khusus dialog satu tokoh untuk latihan.</small>
              </button>
              <button type="button" className="rn-list-item" onClick={() => openFase2('template')}>
                <b>Template Tugas Mentor</b>
                <small>{isMentorRole ? 'Buat template penugasan naskah untuk siswa.' : 'Pakai template tugas dari Mentor Sineas.'}</small>
              </button>
              {isMentorRole && (
                <button type="button" className="rn-list-item" onClick={() => openFase2('progres')}>
                  <b>Panel Progres Mentor</b>
                  <small>Perkembangan naskah siswa yang dibagikan kepadamu.</small>
                </button>
              )}
            </div>

            <h3>Produksi &amp; Kolaborasi</h3>
            <div className="rn-list">
              <button type="button" className="rn-list-item" disabled={!draft}
                onClick={() => { if (!draft) { say('Buat naskah dulu dari template, lalu Produksi & Kolaborasi bisa dipakai.', true); return } setDrawer(false); setProduksiOpen(true) }}>
                <b>Menulis Bareng, Breakdown, Shot List, Revisi</b>
                <small>Undang kolaborator real-time, kebutuhan produksi, jadwal, anggaran, call sheet, shot list/storyboard, revisi berwarna.</small>
              </button>
            </div>

            <h3>Naskahku{profile?.role === 'mentor' ? ' & naskah siswa terbagi' : ''}</h3>
            {loading ? <p className="rn-muted">Memuat naskah…</p> : shownProjects.length === 0 ? (
              <p className="rn-muted">Tidak ada naskah yang cocok. Pilih template di bawah untuk mulai.</p>
            ) : (
              <div className="rn-list">
                {shownProjects.map((p) => (
                  <div key={p.id} className={`rn-list-item ${draft?.id === p.id ? 'active' : ''}`}>
                    <button type="button" className="rn-proj-open"
                      onClick={() => { void openProject(p); setDrawer(false) }}>
                      <b>{p.title}</b>
                      <small>
                        {p.owner_id !== user.id ? 'Milik siswa · baca + catatan' : p.mode === 'cilik' ? 'Mode Sineas Cilik' : 'Sineas Muda'}
                        {fullIdsRef.current.has(p.id) ? ` · ${scriptStats(p.elements).pages} halaman` : ''}
                        {p.shared_with_mentor && p.owner_id === user.id ? ' · dibagikan ke mentor' : ''}
                      </small>
                    </button>
                    {p.owner_id === user.id && (
                      <span className="rn-card-actions">
                        <button type="button" className="rn-btn rn-btn-w sm" onClick={() => void duplicateProject(p)}>Duplikat</button>
                        <button type="button" className="rn-btn rn-btn-w sm" onClick={() => void setArchived(p, true)}>Arsipkan</button>
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}

            {archivedProjects.length > 0 && (
              <>
                <h3>Arsip Naskah</h3>
                <div className="rn-list">
                  {archivedProjects.map((p) => (
                    <div key={p.id} className="rn-list-item">
                      <b>{p.title}</b>
                      <small>Diarsipkan{fullIdsRef.current.has(p.id) ? ` · ${scriptStats(p.elements).pages} halaman` : ''}</small>
                      <span className="rn-card-actions">
                        <button type="button" className="rn-btn rn-btn-g sm" onClick={() => void setArchived(p, false)}>Kembalikan</button>
                        <button type="button" className="rn-btn rn-btn-w sm" onClick={() => void duplicateProject(p)}>Duplikat</button>
                      </span>
                    </div>
                  ))}
                </div>
              </>
            )}

            <h3>Menu Platform SINEVERSE</h3>
            <nav className="rn-platform-menu" aria-label="Menu platform SINEVERSE">
              {[...menu.filter((m) => !m.on), ...menuLainnyaItems].map((m) => (
                <Link key={m.to + m.label} to={m.to} onClick={() => setDrawer(false)}>{m.label}</Link>
              ))}
            </nav>

            {profile?.role !== 'admin' && profile?.role !== 'founder' && (
              <>
                <h3>Template &amp; Impor</h3>
                <div className="rn-templates one">
                  {shownTemplates.map((t) => (
                    <button key={t.key} type="button" className="rn-template"
                      onClick={() => { setDrawer(false); void createProject(t.key) }}>
                      <b>+ {t.label}</b><span>{t.desc}</span>
                    </button>
                  ))}
                  <button type="button" className="rn-template" onClick={() => importRef.current?.click()}>
                    <b>Impor naskah lama</b><span>Fountain (.fountain), teks (.txt), Word (.docx), atau Final Draft (.fdx).</span>
                  </button>
                </div>
              </>
            )}

            {draft && (
              <>
                <h3>Pengaturan Naskah Ini</h3>
                <label className="rn-label">Nama penulis</label>
                <input className="rn-input" value={draft.author_name ?? ''} disabled={!isOwner} maxLength={200}
                  placeholder="Nama penulis" onChange={(e) => updateDraft({ author_name: e.target.value })} aria-label="Nama penulis" />
                {!isOwner ? (
                  <p className="rn-muted">
                    {canEdit
                      ? 'Kamu kolaborator penyunting: isi, produksi, dan catatan bisa kamu ubah. Mode, pembagian mentor, arsip, duplikat, hapus, dan kirim Penugasan/Proyek Akhir hanya pemilik.'
                      : 'Mode mentor: baca + beri catatan, teks siswa tidak bisa diubah.'}
                  </p>
                ) : (
                  <div className="rn-card-actions" style={{ marginTop: 10 }}>
                    {cilik ? (
                      <span className="rn-muted">Mode Sineas Cilik 4 elemen aktif untuk akunmu.</span>
                    ) : (
                      <button type="button" className={`rn-btn rn-btn-w sm ${draft.mode === 'cilik' ? 'on' : ''}`}
                        onClick={() => updateDraft({ mode: draft.mode === 'cilik' ? 'muda' : 'cilik' })}>
                        Mode Cilik 4 elemen: {draft.mode === 'cilik' ? 'Aktif' : 'Nonaktif'}
                      </button>
                    )}
                    <button type="button" className="rn-btn rn-btn-w sm danger"
                      onClick={() => { setDrawer(false); void deleteProject() }}>
                      Hapus naskah
                    </button>
                  </div>
                )}

                <h3>Statistik &amp; Target</h3>
                <div className="rn-stats">
                  <div className="rn-stat"><b>{stats.pages}</b><span>Halaman</span></div>
                  <div className="rn-stat"><b>±{stats.minutes}</b><span>Menit film</span></div>
                  <div className="rn-stat"><b>{stats.scenes}</b><span>Adegan</span></div>
                  <div className="rn-stat"><b>{stats.words}</b><span>Kata</span></div>
                </div>
                <label className="rn-label">Target hari ini (halaman)</label>
                <input type="number" min={1} max={120} value={targetPages} className="rn-input"
                  onChange={(e) => {
                    const n = Math.max(1, Math.min(120, Number(e.target.value) || 1))
                    setTargetPages(n)
                    try { localStorage.setItem(targetKey(user.id, draft.id), String(n)) } catch { /* abaikan */ }
                  }} aria-label="Target halaman" />
                <div className="rn-bar" style={{ marginTop: 10 }}><i style={{ width: `${progress}%` }} /></div>
                <p className="rn-muted">{stats.pages} dari {targetPages} halaman target ({progress}%). Enter = baris berikutnya, Shift+Enter = baris baru di baris yang sama.</p>
                <div className="rn-card-actions">
                  <button type="button" className={`rn-btn rn-btn-w sm ${focusMode ? 'on' : ''}`} onClick={() => setFocusMode(!focusMode)}>Mode Fokus</button>
                  <button type="button" className={`rn-btn rn-btn-w sm ${dark ? 'on' : ''}`} onClick={() => setDark(!dark)}>Mode Gelap</button>
                  <button type="button" className={`rn-btn rn-btn-w sm ${showActs ? 'on' : ''}`} onClick={() => setShowActs(!showActs)}>Penanda Babak</button>
                  <button type="button" className="rn-btn rn-btn-w sm" onClick={() => setFontScale(Math.max(0.85, fontScale - 0.1))}>A−</button>
                  <button type="button" className="rn-btn rn-btn-w sm" onClick={() => setFontScale(Math.min(1.5, fontScale + 0.1))}>A+</button>
                  {!readonly && (
                    <button type="button" className="rn-btn rn-btn-w sm" onClick={() => { addElementAfter(selected?.id ?? null); setStep('tulis'); setDrawer(false) }}>+ Baris</button>
                  )}
                </div>

                <h3>Panel</h3>
                <div className="rn-ptabs three">
                  {(['adegan', 'tokoh', 'catatan'] as PanelTab[]).map((t) => (
                    <button key={t} type="button" className={`rn-ptab ${panelTab === t ? 'on' : ''}`} onClick={() => setPanelTab(t)}>
                      {t === 'adegan' ? 'Adegan' : t === 'tokoh' ? 'Tokoh' : 'Catatan'}
                    </button>
                  ))}
                </div>
                {panelTab === 'adegan' && (
                  <div className="rn-list" style={{ marginTop: 10 }}>
                    {draft.elements.filter((e) => e.type === 'scene').length === 0 && (
                      <p className="rn-muted">Belum ada adegan. Tambahkan baris Scene.</p>
                    )}
                    {draft.elements.filter((e) => e.type === 'scene').map((e, i) => (
                      <button key={e.id} type="button" className="rn-list-item"
                        onClick={() => { setDrawer(false); focusElement(e.id) }}>
                        {i + 1}. {e.text.trim() || '(scene kosong)'}<small>Babak {e.act}</small>
                      </button>
                    ))}
                  </div>
                )}
                {panelTab === 'tokoh' && (
                  <>
                    <div className="rn-list" style={{ marginTop: 10 }}>
                      {characters.length === 0 && <p className="rn-muted">Tokoh muncul otomatis dari baris Tokoh.</p>}
                      {characters.map((c) => (
                        <div key={c.name} className="rn-list-item"><b>{c.name}</b><small>{c.dialogues} dialog</small></div>
                      ))}
                    </div>
                    {!readonly && characters.length > 0 && (
                      <>
                        <label className="rn-label">Ganti nama tokoh sekaligus</label>
                        <select className="rn-select" value={renameFrom} onChange={(e) => setRenameFrom(e.target.value)}>
                          <option value="">Pilih tokoh…</option>
                          {characters.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
                        </select>
                        <input className="rn-input" style={{ marginTop: 8 }} value={renameTo} placeholder="Nama baru"
                          onChange={(e) => setRenameTo(e.target.value)} />
                        <button type="button" className="rn-btn rn-btn-g" style={{ marginTop: 8 }} onClick={doRenameCharacter}>
                          Ganti di semua baris
                        </button>
                      </>
                    )}
                  </>
                )}
                {panelTab === 'catatan' && (
                  <>
                    <p className="rn-muted">Catatan bebas untuk dirimu: ide, riset, pengingat revisi.</p>
                    <textarea className="rn-textarea" rows={8} value={draft.notes} disabled={readonly}
                      placeholder="Tulis catatanmu di sini…" onChange={(e) => updateDraft({ notes: e.target.value })} />
                  </>
                )}

                <h3>Cari &amp; Ganti</h3>
                <input className="rn-input" value={search} placeholder="Kata dicari" onChange={(e) => setSearch(e.target.value)} />
                <input className="rn-input" style={{ marginTop: 8 }} value={replace} placeholder="Diganti menjadi"
                  onChange={(e) => setReplace(e.target.value)} />
                <button type="button" className="rn-btn rn-btn-w" style={{ marginTop: 8 }} disabled={readonly} onClick={doSearchReplace}>
                  Ganti semua
                </button>
              </>
            )}
          </aside>
        </div>
      )}
      {fase2 && (
        <div className="rn-modal-wrap" role="dialog" aria-modal="true" aria-label="Alat Fase 2 Ruang Naskah">
          <button type="button" className="rn-drawer-scrim" aria-label="Tutup" onClick={() => { stopReading(); setFase2(null) }} />
          <section className="rn-modal rn-fase2">
            <div className="rn-phead">
              <h2>
                {fase2 === 'tokoh' ? 'Kartu Tokoh'
                  : fase2 === 'ide' ? 'Parkir Ide'
                  : fase2 === 'laporan' ? 'Laporan Tokoh & Lokasi'
                  : fase2 === 'baca' ? 'Mode Baca'
                  : fase2 === 'sides' ? 'Sides per Tokoh'
                  : fase2 === 'template' ? 'Template Tugas Mentor'
                  : 'Panel Progres Mentor'}
              </h2>
              <button type="button" className="rn-btn rn-btn-w sm" onClick={() => { stopReading(); setFase2(null) }}>Tutup ✕</button>
            </div>

            {fase2 !== 'template' && fase2 !== 'progres' && !draft && (
              <p className="rn-muted">Buat naskah dulu dari template, lalu alat ini bisa dipakai untuk naskahmu.</p>
            )}
            {fase2 === 'tokoh' && draft && (
              <>
                <p className="rn-muted">
                  Kenali tokohmu sebelum menulis dialognya. Tokoh yang terdeteksi di naskah
                  bisa langsung dibuatkan kartunya.
                </p>
                {characters.filter((c) => !(draft.character_cards ?? []).some((k) => k.name.toUpperCase() === c.name.toUpperCase())).length > 0 && (
                  <div className="rn-card-actions" style={{ marginBottom: 12 }}>
                    {characters
                      .filter((c) => !(draft.character_cards ?? []).some((k) => k.name.toUpperCase() === c.name.toUpperCase()))
                      .map((c) => (
                        <button key={c.name} type="button" className="rn-btn rn-btn-w sm" disabled={readonly}
                          onClick={() => addCharacterCard(c.name)}>
                          + Kartu {c.name}
                        </button>
                      ))}
                  </div>
                )}
                {(draft.character_cards ?? []).length === 0 && (
                  <p className="rn-muted">Belum ada Kartu Tokoh. Tambahkan dari tokoh terdeteksi di atas atau buat baru.</p>
                )}
                <div className="rn-fase2-grid">
                  {(draft.character_cards ?? []).map((c) => (
                    <article key={c.id} className="rn-charcard">
                      <input className="rn-input rn-char-name" value={c.name} disabled={readonly} maxLength={80}
                        placeholder="Nama tokoh" aria-label="Nama tokoh"
                        onChange={(e) => patchCharacterCard(c.id, { name: e.target.value })} />
                      <label className="rn-label">Mau apa (tujuan)</label>
                      <textarea className="rn-textarea" rows={2} value={c.want} disabled={readonly}
                        placeholder="Hal yang paling ia inginkan…" aria-label="Mau apa"
                        onChange={(e) => patchCharacterCard(c.id, { want: e.target.value })} />
                      <label className="rn-label">Takut apa (rintangan batin)</label>
                      <textarea className="rn-textarea" rows={2} value={c.fear} disabled={readonly}
                        placeholder="Hal yang paling ia takuti…" aria-label="Takut apa"
                        onChange={(e) => patchCharacterCard(c.id, { fear: e.target.value })} />
                      <label className="rn-label">Berubah bagaimana</label>
                      <textarea className="rn-textarea" rows={2} value={c.change} disabled={readonly}
                        placeholder="Dari awal ke akhir cerita, ia berubah jadi…" aria-label="Berubah bagaimana"
                        onChange={(e) => patchCharacterCard(c.id, { change: e.target.value })} />
                      <label className="rn-label">Ciri bicara</label>
                      <textarea className="rn-textarea" rows={2} value={c.voice} disabled={readonly}
                        placeholder="Kata khas, ritme, kebiasaan bicara…" aria-label="Ciri bicara"
                        onChange={(e) => patchCharacterCard(c.id, { voice: e.target.value })} />
                      {!readonly && (
                        <button type="button" className="rn-btn rn-btn-w sm danger" style={{ marginTop: 8 }}
                          onClick={() => updateDraft({ character_cards: (draft.character_cards ?? []).filter((x) => x.id !== c.id) })}>
                          Hapus kartu
                        </button>
                      )}
                    </article>
                  ))}
                </div>
                {!readonly && (
                  <button type="button" className="rn-btn rn-btn-g" style={{ marginTop: 12 }} onClick={() => addCharacterCard()}>
                    + Kartu Tokoh Baru
                  </button>
                )}
              </>
            )}

            {fase2 === 'ide' && draft && (
              <>
                <p className="rn-muted">
                  Ide liar yang belum tahu tempatnya? Parkir di sini dulu. Kalau sudah siap,
                  pindah jadi Kartu Adegan.
                </p>
                {!readonly && (
                  <div className="rn-idea-add">
                    <input className="rn-input" value={ideaInput} maxLength={300}
                      placeholder="Tulis ide liarnya… mis. sendoknya ternyata warisan kakek"
                      aria-label="Ide baru"
                      onChange={(e) => setIdeaInput(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter') addIdea() }} />
                    <button type="button" className="rn-btn rn-btn-g" disabled={!ideaInput.trim()} onClick={addIdea}>Parkir Ide</button>
                  </div>
                )}
                {(draft.ideas ?? []).length === 0 && <p className="rn-muted">Parkiran kosong. Ide pertamamu menunggu.</p>}
                <div className="rn-list">
                  {(draft.ideas ?? []).map((idea) => (
                    <div key={idea.id} className="rn-list-item">
                      <b>{idea.text}</b>
                      <small>{new Date(idea.created_at).toLocaleString('id-ID')}</small>
                      {!readonly && (
                        <span className="rn-card-actions">
                          <button type="button" className="rn-btn rn-btn-g sm" onClick={() => ideaToCard(idea)}>Jadi Kartu Adegan</button>
                          <button type="button" className="rn-btn rn-btn-w sm danger"
                            onClick={() => updateDraft({ ideas: (draft.ideas ?? []).filter((i) => i.id !== idea.id) })}>
                            Hapus
                          </button>
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </>
            )}

            {fase2 === 'laporan' && draft && (
              <>
                <h3>Tokoh</h3>
                {characterReport(draft.elements).length === 0 && <p className="rn-muted">Belum ada tokoh berdialog.</p>}
                <div className="rn-list">
                  {characterReport(draft.elements).map((r) => (
                    <div key={r.name} className="rn-list-item">
                      <b>{r.name}</b>
                      <small>
                        {r.dialogues} dialog · adegan {r.scenes.length ? r.scenes.join(', ') : '—'}
                        {r.firstScene ? ` · pertama muncul adegan ${r.firstScene}` : ''}
                      </small>
                    </div>
                  ))}
                </div>
                <h3>Lokasi</h3>
                {locationReport(draft.elements).length === 0 && <p className="rn-muted">Belum ada kepala adegan.</p>}
                <div className="rn-list">
                  {locationReport(draft.elements).map((r) => (
                    <div key={r.location} className="rn-list-item">
                      <b>{r.location}</b>
                      <small>{r.count} adegan · adegan {r.scenes.join(', ')}</small>
                    </div>
                  ))}
                </div>
                <h3>Ringkasan Adegan</h3>
                {(() => {
                  const heads = draft.elements.filter((e) => e.type === 'scene')
                  const count = (re: RegExp) => heads.filter((e) => re.test(e.text.trim().toUpperCase())).length
                  const segments: { no: number; heading: string; words: number; dialogues: number }[] = []
                  let cur: { no: number; heading: string; words: number; dialogues: number } | null = null
                  draft.elements.forEach((e) => {
                    if (e.type === 'scene') {
                      cur = { no: segments.length + 1, heading: e.text.trim() || '(kepala adegan kosong)', words: 0, dialogues: 0 }
                      segments.push(cur)
                      return
                    }
                    if (!cur) return
                    cur.words += e.text.trim() ? e.text.trim().split(/\s+/).length : 0
                    if (e.type === 'dialogue' && e.text.trim()) cur.dialogues += 1
                  })
                  const longest = segments.reduce<typeof segments[number] | null>(
                    (best, x) => (!best || x.words > best.words ? x : best), null)
                  return (
                    <div className="rn-list">
                      <div className="rn-list-item"><b>INT. / EXT.</b>
                        <small>{count(/^INT\./)} adegan INT. (di dalam) · {count(/^EXT\./)} adegan EXT. (di luar)
                          {count(/^(INT\/EXT\.|I\/E\.)/) ? ` · ${count(/^(INT\/EXT\.|I\/E\.)/)} INT/EXT` : ''}
                          {' · '}{heads.length} kepala adegan total (yang kosong tetap dihitung)</small></div>
                      <div className="rn-list-item"><b>Waktu adegan</b>
                        <small>{count(/-\s*PAGI\b/)} PAGI · {count(/-\s*SIANG\b/)} SIANG · {count(/-\s*SORE\b/)} SORE · {count(/-\s*MALAM\b/)} MALAM</small></div>
                      <div className="rn-list-item"><b>Adegan terpanjang</b>
                        <small>{longest ? `Adegan ${longest.no} — ${longest.heading} · ${longest.words} kata · ${longest.dialogues} dialog` : 'Belum ada adegan.'}</small></div>
                    </div>
                  )
                })()}
                <p className="rn-muted">Dihitung langsung dari isi naskahmu saat ini. Penomoran sama dengan label komentar: kepala adegan kosong tetap dihitung.</p>
              </>
            )}

            {fase2 === 'baca' && draft && (
              <>
                <div className="rn-card-actions" style={{ marginBottom: 12 }}>
                  {!reading ? (
                    <button type="button" className="rn-btn rn-btn-g" onClick={startReading}>▶ Baca Keras</button>
                  ) : (
                    <>
                      <button type="button" className="rn-btn rn-btn-g" onClick={togglePauseReading}>
                        {readPaused ? '▶ Lanjut' : '❚❚ Jeda'}
                      </button>
                      <button type="button" className="rn-btn rn-btn-w" onClick={stopReading}>■ Berhenti</button>
                    </>
                  )}
                  <span className="rn-muted">
                    Suara dari browser perangkatmu, teks tidak dikirim ke mana pun.
                    {reading ? ' Baris yang dibaca disorot.' : ''}
                  </span>
                </div>
                <div className="rn-prod-voice">
                  <label className="rn-label">Suara perangkat</label>
                  {voices.length === 0 ? (
                    <p className="rn-muted">Browser ini belum menyediakan suara. Coba Chrome HP untuk suara Indonesia.</p>
                  ) : (
                    <select className="rn-select" value={voiceUri} aria-label="Pilih suara baca keras"
                      onChange={(e) => { setVoiceUri(e.target.value); voiceUriRef.current = e.target.value }}>
                      {voices.map((v) => (
                        <option key={v.voiceURI} value={v.voiceURI}>
                          {v.name} ({v.lang}){v.lang.toLowerCase().startsWith('id') ? ' — Indonesia' : ''}
                        </option>
                      ))}
                    </select>
                  )}
                  <label className="rn-label">Kecepatan {readRate.toFixed(2)}x</label>
                  <input type="range" min={0.6} max={1.4} step={0.05} value={readRate}
                    aria-label="Kecepatan baca keras"
                    onChange={(e) => { const n = Number(e.target.value); setReadRate(n); readRateRef.current = n }} />
                  <label className="rn-muted" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <input type="checkbox" checked={readParen}
                      onChange={(e) => { setReadParen(e.target.checked); readParenRef.current = e.target.checked }} />
                    Bacakan juga keterangan dalam kurung, mis. (berbisik)
                  </label>
                  <p className="rn-muted">
                    Nama tokoh dibacakan sebelum dialognya, nada tiap tokoh dibedakan, dan
                    keterangan dalam kurung tidak dibacakan kecuali opsi di atas dinyalakan.
                    Ganti suara/kecepatan berlaku mulai baris berikutnya.
                  </p>
                </div>
                <div className="rn-example-paper rn-read-paper">
                  <p className="rn-example-title">{draft.title.toUpperCase()}</p>
                  {draft.elements.filter((e) => e.text.trim()).map((e, i) => (
                    <p key={e.id} className={`p-${e.type}${isEndMark(e.text) ? ' rn-example-tamat' : ''}${i === readIdx ? ' rn-read-on' : ''}`}>
                      {e.text}
                    </p>
                  ))}
                </div>
              </>
            )}

            {fase2 === 'sides' && draft && (
              <>
                <p className="rn-muted">
                  Sides adalah cetakan khusus satu tokoh untuk latihan akting: hanya dialog
                  tokoh itu plus kepala adegan dan petunjuk seperlunya.
                </p>
                <label className="rn-label">Tokoh</label>
                <select className="rn-select" value={sidesChar} onChange={(e) => setSidesChar(e.target.value)} aria-label="Tokoh sides">
                  <option value="">Pilih tokoh…</option>
                  {characters.map((c) => (
                    <option key={c.name} value={c.name}>{c.name} — {c.dialogues} dialog</option>
                  ))}
                </select>
                <button type="button" className="rn-btn rn-btn-g" style={{ marginTop: 12 }}
                  disabled={!sidesChar} onClick={exportSides}>
                  Unduh Sides {sidesChar || ''} (PDF)
                </button>
              </>
            )}

            {fase2 === 'template' && (
              <>
                {isMentorRole && (
                  <>
                    <h3>{editingTplId ? 'Edit Template Tugas' : 'Buat Template Tugas'}</h3>
                    <label className="rn-label">Judul tugas</label>
                    <input className="rn-input" value={tplTitle} maxLength={200}
                      placeholder="mis. Naskah Film Pendek: Benda Kenangan" aria-label="Judul template"
                      onChange={(e) => setTplTitle(e.target.value)} />
                    <label className="rn-label">Petunjuk untuk siswa</label>
                    <textarea className="rn-textarea" rows={4} value={tplInstruction} maxLength={5000}
                      placeholder="Tema, batasan, yang dinilai. Petunjuk ini masuk ke catatan naskah siswa."
                      aria-label="Petunjuk template"
                      onChange={(e) => setTplInstruction(e.target.value)} />
                    <label className="rn-label">Jenis template</label>
                    <select className="rn-select" value={tplKey} onChange={(e) => setTplKey(e.target.value)} aria-label="Jenis template">
                      {TEMPLATES.filter((t) => t.key !== 'cilik' || isMentorRole).map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
                    </select>
                    <p className="rn-muted">Jenis Sineas Cilik hanya bisa dibuat Mentor Sineas/admin; siswa Cilik yang memakai template jenis lain tetap menerima kerangka Cilik 4 elemen.</p>
                    <label className="rn-label">Target halaman</label>
                    <input type="number" min={1} max={120} className="rn-input" value={tplPages}
                      aria-label="Target halaman template"
                      onChange={(e) => setTplPages(Math.max(1, Math.min(120, Number(e.target.value) || 1)))} />
                    <div className="rn-card-actions" style={{ marginTop: 12 }}>
                      <button type="button" className="rn-btn rn-btn-g"
                        disabled={!tplTitle.trim()} onClick={() => void saveMentorTemplate(true)}>
                        {editingTplId ? 'Simpan & Terbitkan' : 'Terbitkan Template'}
                      </button>
                      <button type="button" className="rn-btn rn-btn-w"
                        disabled={!tplTitle.trim()} onClick={() => void saveMentorTemplate(false)}>
                        Simpan sebagai Draf
                      </button>
                      {editingTplId && (
                        <button type="button" className="rn-btn rn-btn-w"
                          onClick={() => { setEditingTplId(null); setTplTitle(''); setTplInstruction('') }}>
                          Batal Edit
                        </button>
                      )}
                    </div>
                    <h3>Template Saya & Terbit</h3>
                  </>
                )}
                {!isMentorRole && (
                  <p className="rn-muted">Template tugas dari Mentor Sineas. Pakai satu untuk mulai naskah baru dengan petunjuknya.</p>
                )}
                {mentorTemplates.length === 0 && <p className="rn-muted">Belum ada template mentor yang terbit{isMentorRole ? ' atau draf milikmu' : ''}.</p>}
                <div className="rn-list">
                  {mentorTemplates.map((t) => (
                    <div key={t.id} className="rn-list-item">
                      <b>{t.title}</b>
                      <small>
                        {t.published ? 'Terbit' : 'Draf (siswa belum bisa melihat)'}
                        {' · '}{TEMPLATES.find((x) => x.key === t.template_key)?.label ?? t.template_key}
                        {' · target '}{t.target_pages} halaman
                        {t.instruction ? ` · ${t.instruction.slice(0, 120)}` : ''}
                      </small>
                      <span className="rn-card-actions">
                        {profile?.role === 'siswa' && (
                          <button type="button" className="rn-btn rn-btn-g sm" onClick={() => void applyMentorTemplate(t)}>
                            Pakai Template Ini
                          </button>
                        )}
                        {t.mentor_id === user.id && (
                          <>
                            <button type="button" className="rn-btn rn-btn-w sm" onClick={() => editMentorTemplate(t)}>Edit</button>
                            <button type="button" className="rn-btn rn-btn-w sm" onClick={() => void togglePublishTemplate(t)}>
                              {t.published ? 'Tarik jadi Draf' : 'Terbitkan'}
                            </button>
                            <button type="button" className="rn-btn rn-btn-w sm danger" onClick={() => void deleteMentorTemplate(t)}>
                              Hapus
                            </button>
                          </>
                        )}
                      </span>
                    </div>
                  ))}
                </div>
              </>
            )}

            {fase2 === 'progres' && isMentorRole && (
              <>
                <p className="rn-muted">
                  Naskah siswa yang dibagikan kepadamu. Kamu bisa membaca dan memberi catatan,
                  teks siswa tidak bisa kamu ubah.
                </p>
                {progressRows.length === 0 && (
                  <p className="rn-muted">Belum ada naskah siswa yang dibagikan. Siswa membagikannya dari langkah Catatan Mentor.</p>
                )}
                <div className="rn-list">
                  {progressRows.map(({ sp, author: spAuthor, open }) => {
                    const st = scriptStats(sp.elements)
                    return (
                      <div key={sp.id} className="rn-list-item">
                        <b>{sp.title}</b>
                        <small>
                          oleh {spAuthor} · {st.pages} halaman · {st.words} kata · {st.scenes} adegan
                          {' · '}{open} catatan terbuka
                          {' · diubah '}{new Date(sp.updated_at).toLocaleString('id-ID')}
                        </small>
                        <span className="rn-card-actions">
                          <button type="button" className="rn-btn rn-btn-g sm"
                            onClick={() => { void openProject(sp).then(() => setStep('catatan')); setFase2(null) }}>
                            Buka &amp; Beri Catatan
                          </button>
                        </span>
                      </div>
                    )
                  })}
                </div>
              </>
            )}
          </section>
        </div>
      )}

      {produksiOpen && draft && (
        <div className="rn-modal-wrap" role="dialog" aria-modal="true" aria-label="Produksi dan kolaborasi Ruang Naskah">
          <button type="button" className="rn-drawer-scrim" aria-label="Tutup" onClick={() => setProduksiOpen(false)} />
          <section className="rn-modal rn-fase2 rn-prod-modal">
            <div className="rn-phead">
              <h2>Produksi &amp; Kolaborasi</h2>
              <button type="button" className="rn-btn rn-btn-w sm" onClick={() => setProduksiOpen(false)}>Tutup ✕</button>
            </div>
            <RuangNaskahProduksiPanel
              draft={draft}
              author={author}
              paper={paper}
              isOwner={isOwner}
              canEdit={canEdit}
              cilik={cilik}
              presenceNames={presenceNames}
              activeSceneLabel={(() => {
                const idx = selected ? draft.elements.findIndex((e) => e.id === selected.id) : -1
                if (idx < 0) return ''
                const no = sceneNumberAt(draft.elements, idx)
                if (no === 0) return ''
                let heading = ''
                for (let i = idx; i >= 0; i -= 1) {
                  if (draft.elements[i].type === 'scene') { heading = draft.elements[i].text.trim().toUpperCase(); break }
                }
                return heading ? `${no}. ${heading}` : `${no}.`
              })()}
              onPatch={updateDraft}
              say={say}
            />
          </section>
        </div>
      )}

      {onboardOpen && (
        <div className="rn-modal-wrap" role="dialog" aria-modal="true" aria-label="Panduan 4 langkah Ruang Naskah">
          <button type="button" className="rn-drawer-scrim" aria-label="Tutup panduan" onClick={closeOnboarding} />
          <section className="rn-modal rn-onboard">
            <div className="rn-phead">
              <h2>Selamat datang di Ruang Naskah</h2>
              <button type="button" className="rn-btn rn-btn-w sm" onClick={closeOnboarding}>Lewati ✕</button>
            </div>
            <p className="rn-muted">
              Di sini kamu menulis naskah film dengan format profesional yang diatur otomatis.
              Gratis penuh, tanpa watermark. Alurnya empat langkah:
            </p>
            <ol className="rn-onboard-steps">
              <li><b>1 · Rencanakan</b><span>Susun Kartu Adegan per babak: pembuka, konflik, penutup. Belum perlu dialog.</span></li>
              <li><b>2 · Tulis</b><span>Ketuk format baris (Scene, Action, Tokoh, Dialog), lalu tulis. Enter membuat baris berikutnya. Asisten Naskah bisa ditanya, tapi adegan dan dialog tetap kamu yang menulis.</span></li>
              <li><b>3 · Catatan Mentor</b><span>Bagikan naskah supaya Mentor Sineas memberi catatan langsung di baris naskah. Tanpa DM bebas, aman untuk pelajar.</span></li>
              <li><b>4 · Ekspor &amp; Kirim</b><span>Unduh PDF, Word, atau Fountain, atau kirim langsung ke Penugasan dan Proyek Akhir.</span></li>
            </ol>
            <p className="rn-muted">
              Semua proyek, template, dan alat ada di tombol <b>☰ Menu &amp; Alat</b> di bagian atas
              (atau Ctrl+K di laptop). Naskah tersimpan otomatis dan aman saat offline.
            </p>
            <div className="rn-help-row rn-onboard-foot">
              <button type="button" className="rn-btn rn-btn-g" onClick={closeOnboarding}>Mulai Menulis</button>
              <button type="button" className="rn-btn rn-btn-w" onClick={() => { closeOnboarding(); setExampleOpen(true) }}>Lihat Contoh Naskah</button>
              <button type="button" className="rn-btn rn-btn-w" onClick={() => { closeOnboarding(); setGuideOpen(true) }}>Panduan Kaidah Naskah</button>
            </div>
          </section>
        </div>
      )}

      {guideOpen && (
        <div className="rn-modal-wrap" role="dialog" aria-modal="true" aria-label="Panduan Kaidah Naskah">
          <button type="button" className="rn-drawer-scrim" aria-label="Tutup panduan kaidah" onClick={() => setGuideOpen(false)} />
          <section className="rn-modal">
            <div className="rn-phead">
              <h2>Panduan Kaidah Naskah</h2>
              <button type="button" className="rn-btn rn-btn-w sm" onClick={() => setGuideOpen(false)}>Tutup ✕</button>
            </div>
            <p className="rn-muted">
              Naskah film di seluruh dunia ditulis dengan format yang sama, supaya semua kru
              membacanya dengan cara yang sama. Di Ruang Naskah posisi dan hurufnya diatur
              otomatis — tugasmu memilih jenis baris yang benar dan menulis isinya.
            </p>
            <h3>6 elemen naskah</h3>
            <div className="rn-guide-table">
              <div><b>Scene Heading</b><span>Kepala Adegan</span><p>Penanda adegan baru: di dalam/luar, lokasi, waktu. Contoh: INT. KELAS - SIANG</p></div>
              <div><b>Action</b><span>Aksi</span><p>Yang terlihat kamera dan terdengar, ditulis waktu sekarang. Bukan isi kepala tokoh.</p></div>
              <div><b>Character</b><span>Tokoh</span><p>Nama tokoh yang bicara, huruf kapital, tepat di atas dialognya.</p></div>
              <div><b>Dialogue</b><span>Dialog</span><p>Kata-kata yang diucapkan tokoh, tanpa tanda kutip.</p></div>
              <div><b>Parenthetical</b><span>Keterangan</span><p>Cara mengucapkan dialog, singkat, dalam kurung. Contoh: (berbisik)</p></div>
              <div><b>Transition</b><span>Transisi</span><p>Perpindahan gambar, rata kanan. Contoh: CUT TO: dan FADE OUT.</p></div>
            </div>
            <h3>Kaidah pentingnya</h3>
            <ul className="rn-guide-list">
              <li><b>Kepala Adegan:</b> INT. artinya interior (di dalam ruangan), EXT. artinya eksterior (di luar ruangan), lalu NAMA LOKASI kapital, tanda hubung, lalu waktu: PAGI, SIANG, SORE, atau MALAM. Contoh: EXT. HALAMAN SEKOLAH - SORE</li>
              <li><b>Aksi:</b> tulis hanya yang bisa dilihat kamera, dengan kata kerja waktu sekarang. Bukan “Rara teringat masa kecilnya”, tapi “Rara menatap foto lama di dinding.”</li>
              <li><b>Dialog:</b> tanpa tanda kutip. Tanda kutip hanya untuk tulisan biasa, bukan naskah film.</li>
              <li><b>V.O. (Voice Over):</b> suara tokoh yang tidak berada di ruangan itu, misalnya narasi atau suara lewat telepon. Ditulis RARA (V.O.)</li>
              <li><b>O.S. (Off Screen):</b> tokoh berada di lokasi yang sama tapi di luar gambar, misalnya berteriak dari dapur sebelah. Ditulis IBU (O.S.)</li>
              <li><b>Awal dan akhir:</b> naskah dibuka FADE IN: dan ditutup FADE OUT. lalu TAMAT di tengah halaman terakhir.</li>
              <li><b>Ukuran:</b> huruf Courier 12, dan 1 halaman naskah kira-kira sama dengan 1 menit film. Film pendek 5 menit berarti naskahnya sekitar 5 halaman.</li>
            </ul>
            <h3>Contoh mini yang benar</h3>
            <div className="rn-guide-example">
              <p className="p-scene">INT. DAPUR RUMAH RARA - PAGI</p>
              <p className="p-action">RARA (16) membuka laci sendok. Kosong. Ia menatap jam dinding.</p>
              <p className="p-character">IBU (O.S.)</p>
              <p className="p-dialogue">Rara, sarapan dulu! Nanti terlambat.</p>
              <p className="p-character">RARA</p>
              <p className="p-parenthetical">(panik, pelan)</p>
              <p className="p-dialogue">Sebentar, Bu. Ada yang harus kutemukan dulu.</p>
            </div>
            <div className="rn-help-row">
              <button type="button" className="rn-btn rn-btn-g" onClick={() => { setGuideOpen(false); setExampleOpen(true) }}>Lihat Contoh Naskah Lengkap</button>
              <button type="button" className="rn-btn rn-btn-w" onClick={() => setGuideOpen(false)}>Kembali Menulis</button>
            </div>
          </section>
        </div>
      )}

      {exampleOpen && (
        <div className="rn-modal-wrap" role="dialog" aria-modal="true" aria-label="Contoh naskah">
          <button type="button" className="rn-drawer-scrim" aria-label="Tutup contoh naskah" onClick={() => setExampleOpen(false)} />
          <section className="rn-modal">
            <div className="rn-phead">
              <h2>Contoh Naskah: Sendok di Meja Makan</h2>
              <button type="button" className="rn-btn rn-btn-w sm" onClick={() => setExampleOpen(false)}>Tutup ✕</button>
            </div>
            <p className="rn-muted">
              Contoh fiktif lengkap 3 babak untuk belajar kaidah: FADE IN: sampai TAMAT,
              ada V.O. dan O.S., dialog tanpa tanda kutip. Contoh ini hanya-baca dan
              tidak tersimpan ke akunmu — naskahmu sendiri tetap bersih.
            </p>
            <div className="rn-example-paper">
              <p className="rn-example-title">SENDOK DI MEJA MAKAN</p>
              <p className="rn-example-by">ditulis oleh<br />Contoh SINEVERSE</p>
              {EXAMPLE_SCRIPT.map((e, i) => (
                <div key={i}>
                  {(i === 0 || EXAMPLE_SCRIPT[i - 1].act !== e.act) && (
                    <p className="rn-example-act">BABAK {e.act}</p>
                  )}
                  <p className={`p-${e.type}${e.text === 'TAMAT' ? ' rn-example-tamat' : ''}${/^FADE IN/i.test(e.text.trim()) ? ' p-fadein' : ''}`}>{e.text}</p>
                </div>
              ))}
            </div>
            <div className="rn-help-row">
              <button type="button" className="rn-btn rn-btn-g" onClick={() => { setExampleOpen(false); setGuideOpen(true) }}>Baca Panduan Kaidahnya</button>
              <button type="button" className="rn-btn rn-btn-w" onClick={() => { setExampleOpen(false); setDrawer(true) }}>Mulai Naskahku dari Template</button>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
