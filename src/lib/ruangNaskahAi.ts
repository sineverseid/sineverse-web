// Ruang Naskah v5 — klien Asisten Naskah (chat bebas terbimbing).
// Semua panggilan AI lewat Edge Function sinebot-chat mode
// 'ruang-naskah' (pola sama seperti lib/sinebot.ts sendMessage):
// API key provider tidak pernah ada di frontend. Riwayat dibaca dari
// tabel screenplay_ai_messages; bila tabel belum ada / gagal dibaca,
// panel tetap jalan dengan riwayat kosong.
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL, supabase } from './supabase'

export type AiAction = 'kerangka' | 'arah' | 'ejaan' | 'latihan' | 'struktur' | 'istilah'

export interface KerangkaItem {
  act: 1 | 2 | 3
  title: string
  summary: string
}

export interface AiQuota {
  limit: number
  used: number
  remaining: number
}

export interface AiMessage {
  id: string
  role: 'user' | 'ai'
  kind: string
  content: string
  kerangka: KerangkaItem[] | null
  created_at: string
}

export interface AiReply {
  reply: string
  provider: string | null
  quota_exhausted: boolean
  quota: AiQuota | null
  kerangka: KerangkaItem[] | null
  cilik_restricted: boolean
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function parseKerangka(value: unknown): KerangkaItem[] | null {
  if (!Array.isArray(value)) return null
  const out: KerangkaItem[] = []
  for (const item of value) {
    if (!isRecord(item)) continue
    const act = item.act === 2 || item.act === 3 ? item.act : item.act === 1 ? 1 : null
    if (act === null) continue
    const title = typeof item.title === 'string' ? item.title.trim() : ''
    const summary = typeof item.summary === 'string' ? item.summary.trim() : ''
    if (!title && !summary) continue
    out.push({ act, title: title || 'Adegan', summary })
  }
  return out.length ? out : null
}

function parseQuota(value: unknown): AiQuota | null {
  if (!isRecord(value)) return null
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null)
  const limit = num(value.limit)
  const used = num(value.used)
  const remaining = num(value.remaining)
  if (limit === null || used === null || remaining === null) return null
  return { limit, used, remaining }
}

/** Riwayat bantuan AI satu naskah (terlama dulu). Gagal baca = kosong. */
export async function fetchAiHistory(screenplayId: string): Promise<AiMessage[]> {
  try {
    const { data, error } = await supabase
      .from('screenplay_ai_messages')
      .select('id,role,kind,content,meta,created_at')
      .eq('screenplay_id', screenplayId)
      .order('created_at', { ascending: true })
      .limit(100)
    if (error || !Array.isArray(data)) return []
    const out: AiMessage[] = []
    for (const row of data as unknown[]) {
      if (!isRecord(row)) continue
      const meta = isRecord(row.meta) ? row.meta : null
      out.push({
        id: typeof row.id === 'string' ? row.id : `riwayat-${out.length}`,
        role: row.role === 'ai' ? 'ai' : 'user',
        kind: typeof row.kind === 'string' ? row.kind : 'chat',
        content: typeof row.content === 'string' ? row.content : '',
        kerangka: meta ? parseKerangka(meta.kerangka) : null,
        created_at: typeof row.created_at === 'string' ? row.created_at : '',
      })
    }
    return out.filter((m) => m.content.trim() !== '')
  } catch {
    return []
  }
}

/** Detik tunggu yang valid dari server; selain angka positif = null. */
function parseRetryAfterSeconds(value: unknown): number | null {
  const num =
    typeof value === 'number'
      ? value
      : typeof value === 'string'
        ? Number(value)
        : NaN
  if (!Number.isFinite(num) || num <= 0) return null
  return Math.ceil(num)
}

/** Pesan error server hanya ditampilkan bila jelas ramah untuk siswa. */
function friendlyServerError(
  raw: unknown,
  status: number,
  retryAfterSeconds: number | null = null,
): string {
  if (status === 401 || status === 403) {
    return 'Sesi kamu sudah berakhir. Masuk lagi untuk memakai Asisten Naskah.'
  }
  if (status === 404) {
    return 'Asisten Naskah belum aktif. Coba lagi nanti, atau tanya Mentor Sineas di langkah Catatan Mentor.'
  }
  if (status === 429) {
    if (retryAfterSeconds === null) {
      return 'Kamu mengirim pesan terlalu cepat. Tunggu sebentar, lalu coba lagi.'
    }
    const wait =
      retryAfterSeconds < 60
        ? `±${retryAfterSeconds} detik`
        : `±${Math.ceil(retryAfterSeconds / 60)} menit`
    return `Kamu mengirim pesan terlalu cepat. Tunggu ${wait}, lalu coba lagi.`
  }
  if (typeof raw === 'string') {
    const text = raw.trim()
    const technical = /error|exception|jwt|sql|stack|undefined|null|fetch|token|supabase|postgres/i
    if (text.length >= 8 && text.length <= 160 && !technical.test(text)) return text
  }
  return 'Asisten Naskah sedang mengalami kendala. Coba lagi sebentar lagi.'
}

/** Kirim satu pesan chat bebas / jalan pintas ke Asisten Naskah. */
export async function sendAiMessage(
  screenplayId: string,
  message: string,
  action?: AiAction,
): Promise<AiReply> {
  const text = message.trim()
  if (!text) throw new Error('Tulis dulu pertanyaanmu sebelum mengirim.')
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession()
  const token = sessionError ? null : sessionData.session?.access_token
  if (!token) {
    throw new Error('Sesi kamu sudah berakhir. Masuk lagi untuk memakai Asisten Naskah.')
  }
  let res: Response
  try {
    res = await fetch(`${SUPABASE_URL}/functions/v1/sinebot-chat`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        mode: 'ruang-naskah',
        screenplay_id: screenplayId,
        message: text,
        ...(action ? { action } : {}),
      }),
    })
  } catch {
    throw new Error(
      'Tidak dapat terhubung ke Asisten Naskah. Periksa koneksi internet kamu lalu coba lagi.',
    )
  }
  let data: unknown = null
  try {
    data = await res.json()
  } catch {
    data = null
  }
  if (!res.ok) {
    // 429: sisa tunggu sebenarnya dari body error, fallback header
    // Retry-After — jangan dibuang jadi "tunggu sebentar" generik.
    const retryAfterSeconds =
      parseRetryAfterSeconds(isRecord(data) ? data.retry_after_seconds : null) ??
      parseRetryAfterSeconds(res.headers.get('Retry-After'))
    throw new Error(
      friendlyServerError(isRecord(data) ? data.error : null, res.status, retryAfterSeconds),
    )
  }
  if (!isRecord(data) || typeof data.reply !== 'string' || data.reply.trim() === '') {
    throw new Error('Asisten Naskah belum bisa menjawab saat ini. Coba kirim lagi pertanyaanmu.')
  }
  return {
    reply: data.reply,
    provider: typeof data.provider === 'string' ? data.provider : null,
    quota_exhausted: data.quota_exhausted === true,
    quota: parseQuota(data.quota),
    kerangka: parseKerangka(data.kerangka),
    cilik_restricted: data.cilik_restricted === true,
  }
}
