// SINEVERSE — kehadiran (presence) mentor & siswa + teguran admin.
//
// Kontrak DB (migrasi 129, dibuat paralel dengan frontend ini):
//   presence_start(p_client_key)            -> uuid | null
//   presence_heartbeat(p_id)
//   presence_end(p_id, p_reason)
//   get_presence_overview()                 -> jsonb array PresenceOverviewRow
//   get_presence_sessions(p_user)           -> jsonb array PresenceSession
//   get_admin_warnings()                    -> jsonb array AdminWarning
//   admin_send_warning(p_target, p_title, p_body)
//
// Pencatat sesi hanya berjalan untuk mentor & siswa — admin dan Founder
// tidak pernah dicatat. Semua panggilan pencatat bersifat best-effort:
// kegagalan (mis. migrasi belum live) tidak boleh mengganggu aplikasi,
// dan percobaan berikutnya (heartbeat 60 detik) akan mencoba lagi.
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL, supabase } from './supabase'
import type { Jenjang, Role } from './types'

export interface PresenceOverviewRow {
  id: string
  nama: string | null
  role: Role
  jenjang: Jenjang | null
  online: boolean
  terakhir_login: string | null
  terakhir_keluar: string | null
  durasi_hari_ini_detik: number
  durasi_7_hari_detik: number
  durasi_30_hari_detik: number
}

export interface PresenceSession {
  id: string
  mulai: string
  selesai: string | null
  terakhir_terlihat: string | null
  durasi_detik: number
  alasan: string | null
}

export interface AdminWarning {
  id: string
  target_id: string
  target_nama: string | null
  admin_nama: string | null
  title: string
  body: string
  created_at: string
  email_status: string | null
}

// ---------------------------------------------------------------------------
// RPC baca/tulis untuk halaman admin & panel Founder (baca saja).
// Error dilempar apa adanya; pemanggil menerjemahkannya dengan friendlyError.
// ---------------------------------------------------------------------------

export async function fetchPresenceOverview(): Promise<PresenceOverviewRow[]> {
  const { data, error } = await supabase.rpc('get_presence_overview')
  if (error) throw error
  return Array.isArray(data) ? (data as PresenceOverviewRow[]) : []
}

export async function fetchPresenceSessions(userId: string): Promise<PresenceSession[]> {
  const { data, error } = await supabase.rpc('get_presence_sessions', { p_user: userId })
  if (error) throw error
  return Array.isArray(data) ? (data as PresenceSession[]) : []
}

export async function fetchAdminWarnings(): Promise<AdminWarning[]> {
  const { data, error } = await supabase.rpc('get_admin_warnings')
  if (error) throw error
  return Array.isArray(data) ? (data as AdminWarning[]) : []
}

export async function sendAdminWarning(
  targetId: string,
  title: string,
  body: string,
): Promise<void> {
  const { error } = await supabase.rpc('admin_send_warning', {
    p_target: targetId,
    p_title: title,
    p_body: body,
  })
  if (error) throw error
}

// ---------------------------------------------------------------------------
// Format tampilan bersama (halaman admin + panel Founder).
// ---------------------------------------------------------------------------

const WIB_FORMAT = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

/** "14 Des 2026, 21.52 WIB" — selalu zona WIB, bukan zona perangkat. */
export function fmtWib(value: string | null | undefined): string {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return '—'
  return `${WIB_FORMAT.format(d)} WIB`
}

/** Durasi detik -> "2 j 5 mnt" / "45 mnt" / "<1 mnt" / "0 mnt". */
export function fmtDurasi(detik: number | null | undefined): string {
  const total = Math.max(0, Math.floor(detik ?? 0))
  if (total === 0) return '0 mnt'
  if (total < 60) return '<1 mnt'
  const jam = Math.floor(total / 3600)
  const menit = Math.floor((total % 3600) / 60)
  if (jam === 0) return `${menit} mnt`
  return menit === 0 ? `${jam} j` : `${jam} j ${menit} mnt`
}

export function presenceRoleLabel(role: Role, jenjang: Jenjang | null): string {
  if (role === 'mentor') return 'Mentor'
  if (role === 'siswa') {
    if (jenjang === 'smp') return 'Siswa SMP'
    if (jenjang === 'sma') return 'Siswa SMA'
    if (jenjang === 'smk') return 'Siswa SMK'
    return 'Siswa'
  }
  return role === 'admin' ? 'Admin' : 'Founder'
}

/** Alasan sesi berakhir -> label manusia; nilai tak dikenal ditampilkan apa adanya. */
export function presenceReasonLabel(alasan: string | null | undefined): string {
  switch (alasan) {
    case 'logout':
      return 'Keluar (logout)'
    case 'tutup_tab':
      return 'Tab ditutup'
    case 'timeout':
    case 'kedaluwarsa':
      return 'Tidak aktif (timeout)'
    case null:
    case undefined:
    case '':
      return '—'
    default:
      return alasan
  }
}

/** Status email teguran -> label manusia; nilai tak dikenal apa adanya. */
export function warningEmailStatusLabel(status: string | null | undefined): string {
  switch (status) {
    case 'sent':
    case 'terkirim':
      return 'Email terkirim'
    case 'queued':
    case 'pending':
    case 'menunggu':
      return 'Email menunggu'
    case 'failed':
    case 'gagal':
      return 'Email gagal'
    case 'skipped':
    case 'dilewati':
      return 'Email dilewati'
    case null:
    case undefined:
    case '':
      return 'Status email —'
    default:
      return `Email: ${status}`
  }
}

// ---------------------------------------------------------------------------
// Pencatat sesi (mentor & siswa saja).
//
// Satu sesi per perangkat/browser: client_key persisten di localStorage,
// jadi membuka ulang aplikasi melanjutkan identitas perangkat yang sama.
// Heartbeat tiap 60 detik selama tab terlihat; tab disembunyikan ->
// heartbeat terakhir; tab ditutup -> presence_end lewat fetch keepalive
// (supabase-js tidak mendukung keepalive, jadi RPC dipanggil langsung
// ke PostgREST dengan token sesi yang sedang aktif).
//
// Banyak tab: tiap tab menandai keberadaannya di localStorage. Menutup
// satu tab TIDAK mengakhiri sesi bila tab lain masih hidup — sesi baru
// berakhir saat tab terakhir ditutup (atau logout).
// ---------------------------------------------------------------------------

const CLIENT_KEY_STORAGE = 'sineverse-presence-client-key'
const TAB_KEY_PREFIX = 'sineverse-presence-tab-'
const HEARTBEAT_MS = 60_000
/** Tab dianggap hidup bila tandanya lebih segar dari ini. */
const TAB_FRESH_MS = 90_000

interface TrackerState {
  userId: string
  sessionId: string | null
  accessToken: string | null
  tabId: string
  timer: number
  starting: boolean
  stopped: boolean
  onVisibility: () => void
  onPageHide: () => void
  onPageShow: (event: PageTransitionEvent) => void
}

let tracker: TrackerState | null = null

function randomKey(): string {
  try {
    return crypto.randomUUID()
  } catch {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
  }
}

function clientKey(): string {
  try {
    const existing = localStorage.getItem(CLIENT_KEY_STORAGE)
    if (existing) return existing
    const fresh = randomKey()
    localStorage.setItem(CLIENT_KEY_STORAGE, fresh)
    return fresh
  } catch {
    // localStorage tidak tersedia (mode privat dsb.) — kunci per muat halaman.
    return randomKey()
  }
}

function markTabAlive(tabId: string) {
  try {
    localStorage.setItem(`${TAB_KEY_PREFIX}${tabId}`, String(Date.now()))
  } catch {
    // Abaikan.
  }
}

function unmarkTab(tabId: string) {
  try {
    localStorage.removeItem(`${TAB_KEY_PREFIX}${tabId}`)
  } catch {
    // Abaikan.
  }
}

/** True bila ada tab lain (selain tab ini) yang tandanya masih segar. */
function otherTabAlive(tabId: string): boolean {
  try {
    const now = Date.now()
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const key = localStorage.key(i)
      if (!key || !key.startsWith(TAB_KEY_PREFIX)) continue
      if (key === `${TAB_KEY_PREFIX}${tabId}`) continue
      const stamp = Number(localStorage.getItem(key))
      if (Number.isFinite(stamp) && now - stamp < TAB_FRESH_MS) return true
      // Tanda basi dari tab yang mati tanpa sempat bersih-bersih.
      localStorage.removeItem(key)
    }
  } catch {
    // Abaikan — anggap tidak ada tab lain.
  }
  return false
}

async function refreshToken(state: TrackerState) {
  try {
    const { data } = await supabase.auth.getSession()
    if (data.session?.access_token) state.accessToken = data.session.access_token
  } catch {
    // Token lama tetap dipakai untuk keepalive.
  }
}

async function ensureSession(state: TrackerState) {
  if (state.stopped || state.sessionId || state.starting) return
  state.starting = true
  try {
    const { data, error } = await supabase.rpc('presence_start', {
      p_client_key: clientKey(),
    })
    if (!error && typeof data === 'string' && data) state.sessionId = data
    // null/error: biarkan kosong — tick heartbeat berikutnya mencoba lagi
    // (mis. migrasi 129 belum live, atau server menolak sementara).
  } catch {
    // Best-effort.
  } finally {
    state.starting = false
  }
}

async function heartbeat(state: TrackerState) {
  if (state.stopped) return
  markTabAlive(state.tabId)
  void refreshToken(state)
  if (!state.sessionId) {
    await ensureSession(state)
    return
  }
  try {
    const { error } = await supabase.rpc('presence_heartbeat', { p_id: state.sessionId })
    if (error) {
      // Sesi mungkin sudah berakhir di server (timeout / tab lain logout):
      // mulai sesi baru pada tick ini juga.
      state.sessionId = null
      await ensureSession(state)
    }
  } catch {
    // Best-effort; tick berikutnya mencoba lagi.
  }
}

/** Akhiri sesi lewat fetch keepalive — jalan walau halaman sedang ditutup. */
function endViaKeepalive(state: TrackerState, reason: string) {
  const sessionId = state.sessionId
  if (!sessionId) return
  state.sessionId = null
  try {
    void fetch(`${SUPABASE_URL}/rest/v1/rpc/presence_end`, {
      method: 'POST',
      keepalive: true,
      headers: {
        'Content-Type': 'application/json',
        apikey: SUPABASE_PUBLISHABLE_KEY,
        Authorization: `Bearer ${state.accessToken ?? SUPABASE_PUBLISHABLE_KEY}`,
      },
      body: JSON.stringify({ p_id: sessionId, p_reason: reason }),
    }).catch(() => {})
  } catch {
    // Best-effort.
  }
}

/**
 * Mulai pencatatan untuk user mentor/siswa. Mengembalikan fungsi stop
 * (mengakhiri sesi best-effort + melepas listener). Role lain tidak
 * dicatat sama sekali dan stop-nya no-op.
 */
export function startPresenceTracking(
  userId: string,
  role: Role,
  accessToken: string | null,
): () => void {
  if (role !== 'mentor' && role !== 'siswa') return () => {}
  // Pencatat lama (user/role berubah) dihentikan dulu supaya tidak dobel.
  if (tracker && !tracker.stopped) stopTracker(tracker, 'logout')

  const state: TrackerState = {
    userId,
    sessionId: null,
    accessToken,
    tabId: randomKey(),
    timer: 0,
    starting: false,
    stopped: false,
    onVisibility: () => {
      // Hidden: heartbeat terakhir sebelum tab ditinggal, supaya
      // "terakhir terlihat" akurat walau tab lama tidak dibuka lagi.
      // Visible lagi: heartbeat (atau mulai sesi baru bila sudah berakhir).
      void heartbeat(state)
    },
    onPageHide: () => {
      unmarkTab(state.tabId)
      // Tab lain masih terbuka -> sesi perangkat ini masih berjalan.
      if (!otherTabAlive(state.tabId)) endViaKeepalive(state, 'tutup_tab')
    },
    onPageShow: (event) => {
      // Kembali dari bfcache setelah pagehide: sesi tadi sudah diakhiri,
      // mulai lagi. Muat biasa sudah ditangani ensureSession awal.
      if (event.persisted && !state.stopped) {
        markTabAlive(state.tabId)
        void heartbeat(state)
      }
    },
  }
  tracker = state
  markTabAlive(state.tabId)
  void ensureSession(state)
  state.timer = window.setInterval(() => {
    if (document.visibilityState === 'visible') void heartbeat(state)
    else markTabAlive(state.tabId)
  }, HEARTBEAT_MS)
  document.addEventListener('visibilitychange', state.onVisibility)
  window.addEventListener('pagehide', state.onPageHide)
  window.addEventListener('beforeunload', state.onPageHide)
  window.addEventListener('pageshow', state.onPageShow)
  return () => stopTracker(state, 'logout')
}

function stopTracker(state: TrackerState, reason: string) {
  if (state.stopped) return
  state.stopped = true
  window.clearInterval(state.timer)
  document.removeEventListener('visibilitychange', state.onVisibility)
  window.removeEventListener('pagehide', state.onPageHide)
  window.removeEventListener('beforeunload', state.onPageHide)
  window.removeEventListener('pageshow', state.onPageShow)
  unmarkTab(state.tabId)
  if (tracker === state) tracker = null
  // Akhiri sesi best-effort; keepalive juga aman dipakai saat masih di halaman.
  endViaKeepalive(state, reason)
}

/** Perbarui token untuk keepalive (token sesi berganti saat refresh). */
export function updatePresenceToken(accessToken: string | null) {
  if (tracker && accessToken) tracker.accessToken = accessToken
}

/**
 * Akhiri sesi kehadiran sekarang dan tunggu sebentar (dipanggil sebelum
 * signOut, selagi token masih sah). Tidak pernah menggantung logout:
 * dibatasi 3 detik, kegagalan diabaikan.
 */
export async function endPresenceNow(reason = 'logout'): Promise<void> {
  const state = tracker
  if (!state || state.stopped) return
  const sessionId = state.sessionId
  // Lepas listener/timer dulu supaya heartbeat tidak menghidupkan lagi.
  state.stopped = true
  window.clearInterval(state.timer)
  document.removeEventListener('visibilitychange', state.onVisibility)
  window.removeEventListener('pagehide', state.onPageHide)
  window.removeEventListener('beforeunload', state.onPageHide)
  window.removeEventListener('pageshow', state.onPageShow)
  unmarkTab(state.tabId)
  if (tracker === state) tracker = null
  state.sessionId = null
  if (!sessionId) return
  try {
    await Promise.race([
      supabase.rpc('presence_end', { p_id: sessionId, p_reason: reason }),
      new Promise((resolve) => window.setTimeout(resolve, 3000)),
    ])
  } catch {
    // Best-effort — logout tetap jalan.
  }
}
