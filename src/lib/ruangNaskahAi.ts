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

// __STREAM_PARSE_START__
// Parser SSE murni untuk event server Asisten Naskah
// (`data: {type:'delta'|'done'|'error', ...}\n\n`, komentar `: ping`
// diabaikan). Sengaja tanpa rujukan keluar agar bisa diekstrak apa
// adanya ke uji node lokal (penanda __STREAM_PARSE_START__/__END__).
interface RuangNaskahSseChunkResult {
  events: unknown[]
  malformed: boolean
}

interface RuangNaskahSseParser {
  push(chunk: string): RuangNaskahSseChunkResult
  finish(): RuangNaskahSseChunkResult
}

function createRuangNaskahSseParser(): RuangNaskahSseParser {
  let buffer = ''
  let dataLines: string[] = []

  function dispatch(result: RuangNaskahSseChunkResult, force: boolean): void {
    if (dataLines.length === 0) return
    const payload = dataLines.join('\n').trim()
    if (!payload) {
      dataLines = []
      return
    }
    try {
      result.events.push(JSON.parse(payload) as unknown)
      dataLines = []
    } catch {
      // JSON belum utuh: tunggu baris data berikutnya, kecuali stream
      // berakhir / baris kosong memaksa — itu data rusak.
      if (force) {
        dataLines = []
        result.malformed = true
      }
    }
  }

  function processLine(line: string, result: RuangNaskahSseChunkResult): void {
    const clean = line.endsWith('\r') ? line.slice(0, -1) : line
    if (clean === '') {
      dispatch(result, true)
      return
    }
    if (clean.startsWith(':')) return // komentar/keep-alive
    if (clean.startsWith('data:')) {
      const value = clean.slice('data:'.length)
      dataLines.push(value.startsWith(' ') ? value.slice(1) : value)
      dispatch(result, false)
    }
    // Field SSE lain (event:, id:, retry:) diabaikan: tipe event ada
    // di dalam JSON-nya.
  }

  return {
    push(chunk: string): RuangNaskahSseChunkResult {
      const result: RuangNaskahSseChunkResult = { events: [], malformed: false }
      buffer += chunk
      const lines = buffer.split('\n')
      buffer = lines.pop() ?? ''
      for (const line of lines) processLine(line, result)
      return result
    },
    finish(): RuangNaskahSseChunkResult {
      const result: RuangNaskahSseChunkResult = { events: [], malformed: false }
      if (buffer) {
        const rest = buffer
        buffer = ''
        processLine(rest, result)
      }
      dispatch(result, true)
      return result
    },
  }
}
// __STREAM_PARSE_END__

async function ruangNaskahToken(): Promise<string> {
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession()
  const token = sessionError ? null : sessionData.session?.access_token
  if (!token) {
    throw new Error('Sesi kamu sudah berakhir. Masuk lagi untuk memakai Asisten Naskah.')
  }
  return token
}

function isAbortError(err: unknown, signal?: AbortSignal): boolean {
  return (
    signal?.aborted === true ||
    (err instanceof Error && err.name === 'AbortError')
  )
}

async function fetchRuangNaskah(
  screenplayId: string,
  text: string,
  action: AiAction | undefined,
  stream: boolean,
  signal?: AbortSignal,
): Promise<Response> {
  const token = await ruangNaskahToken()
  try {
    return await fetch(`${SUPABASE_URL}/functions/v1/sinebot-chat`, {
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
        ...(stream ? { stream: true } : {}),
      }),
      ...(signal ? { signal } : {}),
    })
  } catch (err) {
    // Batal dari halaman diteruskan apa adanya (AbortError), bukan
    // disamarkan jadi kendala koneksi.
    if (isAbortError(err, signal)) throw err
    throw new Error(
      'Tidak dapat terhubung ke Asisten Naskah. Periksa koneksi internet kamu lalu coba lagi.',
    )
  }
}

function aiReplyFromRecord(data: unknown): AiReply | null {
  if (!isRecord(data) || typeof data.reply !== 'string' || data.reply.trim() === '') {
    return null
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

/** Respons JSON server (jalur non-stream, kuota habis, Cilik, error). */
async function aiReplyFromJsonResponse(res: Response): Promise<AiReply> {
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
  const reply = aiReplyFromRecord(data)
  if (!reply) {
    throw new Error('Asisten Naskah belum bisa menjawab saat ini. Coba kirim lagi pertanyaanmu.')
  }
  return reply
}

/** Kirim satu pesan chat bebas / jalan pintas ke Asisten Naskah. */
export async function sendAiMessage(
  screenplayId: string,
  message: string,
  action?: AiAction,
): Promise<AiReply> {
  const text = message.trim()
  if (!text) throw new Error('Tulis dulu pertanyaanmu sebelum mengirim.')
  const res = await fetchRuangNaskah(screenplayId, text, action, false)
  return aiReplyFromJsonResponse(res)
}

/**
 * Kirim satu pesan dengan streaming jawaban (opt-in stream:true).
 *
 * onDelta menerima teks KUMULATIF jawaban sejauh ini (bukan potongan),
 * dipanggil setiap delta baru tiba; halaman cukup mengganti teks
 * pratinjau dengan nilai itu. Teks kumulatif bersifat sementara: blok
 * KERANGKA mentah tidak pernah ikut di-stream, dan reply final pada
 * AiReply hasil resolve adalah yang otoritatif (sudah diparse
 * kerangkanya) — ganti pratinjau dengannya saat promise selesai.
 *
 * Server boleh menjawab JSON alih-alih SSE — kuota habis, Sineas
 * Cilik (penjaga keluaran anak bekerja pada teks utuh, jadi Cilik
 * tidak di-stream), semua provider gagal sebelum token pertama, dan
 * semua error sebelum streaming (termasuk 429 + retry_after_seconds).
 * Dalam hal itu onDelta tidak dipanggil dan hasilnya AiReply / error
 * yang sama persis seperti sendAiMessage.
 *
 * Batal: teruskan AbortSignal dari halaman; abort menghentikan fetch
 * dan pembacaan stream, promise menolak dengan AbortError apa adanya.
 * Gagal di tengah stream menolak dengan pesan ramah (event error
 * server); riwayat parsial tidak disimpan server dan kuota tidak
 * berkurang untuk kegagalan itu.
 */
export async function sendAiMessageStream(
  screenplayId: string,
  message: string,
  action: AiAction | undefined,
  onDelta: (cumulativeText: string) => void,
  signal?: AbortSignal,
): Promise<AiReply> {
  const text = message.trim()
  if (!text) throw new Error('Tulis dulu pertanyaanmu sebelum mengirim.')
  if (signal?.aborted) {
    throw signal.reason instanceof Error
      ? signal.reason
      : new DOMException('Aborted', 'AbortError')
  }
  const res = await fetchRuangNaskah(screenplayId, text, action, true, signal)
  const contentType = res.headers.get('content-type') ?? ''
  if (!res.ok || !contentType.includes('text/event-stream')) {
    return aiReplyFromJsonResponse(res)
  }
  if (!res.body) {
    throw new Error('Asisten Naskah sedang mengalami kendala. Coba lagi sebentar lagi.')
  }

  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  const parser = createRuangNaskahSseParser()
  let cumulative = ''
  const onAbort = () => {
    reader.cancel().catch(() => undefined)
  }
  signal?.addEventListener('abort', onAbort, { once: true })

  // Proses event-event satu chunk; kembalikan AiReply bila event done.
  const handleEvents = (chunk: RuangNaskahSseChunkResult): AiReply | null => {
    if (chunk.malformed) {
      throw new Error('Asisten Naskah sedang mengalami kendala. Coba lagi sebentar lagi.')
    }
    for (const event of chunk.events) {
      if (!isRecord(event)) continue
      if (event.type === 'delta' && typeof event.text === 'string' && event.text) {
        cumulative += event.text
        try {
          onDelta(cumulative)
        } catch {
          // Callback halaman yang gagal tidak boleh membunuh stream
          // yang mungkin sudah disimpan server.
        }
      } else if (event.type === 'done') {
        const reply = aiReplyFromRecord(event)
        if (!reply) {
          throw new Error(
            'Asisten Naskah belum bisa menjawab saat ini. Coba kirim lagi pertanyaanmu.',
          )
        }
        return reply
      } else if (event.type === 'error') {
        throw new Error(friendlyServerError(event.error, 502))
      }
      // Tipe event tak dikenal diabaikan (kompatibilitas ke depan).
    }
    return null
  }

  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (signal?.aborted) {
        throw signal.reason instanceof Error
          ? signal.reason
          : new DOMException('Aborted', 'AbortError')
      }
      if (done) break
      const reply = handleEvents(
        parser.push(decoder.decode(value, { stream: true })),
      )
      if (reply) return reply
    }
    const tail = handleEvents(parser.push(decoder.decode()))
    if (tail) return tail
    const fin = handleEvents(parser.finish())
    if (fin) return fin
    // Stream berakhir tanpa done/error: jawaban terputus di tengah.
    throw new Error('Jawaban Asisten Naskah terputus di tengah. Coba kirim lagi pertanyaanmu.')
  } catch (err) {
    if (isAbortError(err, signal)) throw err
    if (err instanceof Error && err.message) throw err
    throw new Error('Jawaban Asisten Naskah terputus di tengah. Coba kirim lagi pertanyaanmu.')
  } finally {
    signal?.removeEventListener('abort', onAbort)
    reader.cancel().catch(() => undefined)
  }
}
