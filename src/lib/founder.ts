// SINEVERSE — Fitur Founder (migrasi 115).
//
// Semua keputusan antrean lewat RPC founder_decide() (security definer,
// gerbang is_founder() di server, efek samping meniru alur admin).
// Konten publik Founder (catatan badge, quote harian) di
// tabel founder_content: baca publik, tulis hanya Founder (RLS).
// Pilihan karya di founder_picks. Pengumuman Founder memakai mekanisme
// announcements yang sama dengan admin (067): baris dibuat sebagai draf
// lalu diterbitkan, perubahan ke 'published' memicu trigger notifikasi.
// Laporan dashboard diekspor di klien (CSV / jendela cetak untuk PDF,
// tanpa dependensi baru).
import { friendlyError } from './friendlyError'
import { isMissingTableError } from './guarded'
import { SMP_BADGE_FOUNDER_NOTES, type SmpBadgeKey } from './smpBadges'
import { supabase } from './supabase'
import type { Announcement } from './types'

/* ------------------------------------------------------------------ */
/* Keputusan antrean                                                   */
/* ------------------------------------------------------------------ */

export type FounderQueueKind =
  | 'mentor_application'
  | 'course_claim'
  | 'film'
  | 'community_proposal'
  | 'moderation_post'
  | 'safety_report'
  | 'parent_consent'
  | 'parent_data_request'

export type FounderAction = 'approve' | 'reject'

export interface FounderDecideResult {
  ok: boolean
  kind: FounderQueueKind
  id: string
  /** Status akhir baris, mis. 'approved', 'published', 'disetujui'. */
  status: string
  /** Hanya untuk community_proposal yang disetujui. */
  community_id?: string
}

/**
 * Putuskan satu item antrean. Hanya baris yang masih menunggu yang bisa
 * diputuskan; item yang sudah diputuskan ditolak server. `note` opsional
 * tersimpan sebagai alasan/catatan keputusan (decision_note/review_note/
 * moderation_note) sesuai jenis antreannya.
 */
export async function founderDecide(
  kind: FounderQueueKind,
  id: string,
  action: FounderAction,
  note?: string | null,
): Promise<FounderDecideResult> {
  const { data, error } = await supabase.rpc('founder_decide', {
    p_kind: kind,
    p_id: id,
    p_action: action,
    p_note: note?.trim() || null,
  })
  if (error) throw new Error(friendlyError(error, 'Keputusan gagal disimpan.'))
  return data as FounderDecideResult
}

/* ------------------------------------------------------------------ */
/* Konten Founder (founder_content)                                    */
/* ------------------------------------------------------------------ */

export type FounderContentKey = 'badge_notes' | 'daily_quote'

export interface DailyQuote {
  text: string
  author: string
}


function asRecord(v: unknown): Record<string, unknown> {
  return v && typeof v === 'object' && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : {}
}

const asText = (v: unknown) => (typeof v === 'string' ? v : '')

/**
 * Baca satu kunci founder_content. Mengembalikan nilai jsonb-nya, atau
 * null bila kunci belum ada / migrasi 115 belum diterapkan (halaman
 * publik memakai teks bawaan, bukan error).
 */
export async function getFounderContent<T = Record<string, unknown>>(
  key: FounderContentKey | string,
): Promise<T | null> {
  const { data, error } = await supabase
    .from('founder_content')
    .select('value')
    .eq('key', key)
    .maybeSingle()
  if (error) {
    if (isMissingTableError(error)) return null
    throw new Error(friendlyError(error, 'Konten Founder gagal dimuat.'))
  }
  if (!data) return null
  return (data as { value: T }).value ?? null
}

/** Simpan satu kunci founder_content (hanya Founder, ditegakkan RLS). */
export async function saveFounderContent(
  key: FounderContentKey | string,
  value: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const { data: auth } = await supabase.auth.getUser()
  const userId = auth.user?.id
  if (!userId) throw new Error('Silakan masuk dulu sebagai Founder.')
  const { error } = await supabase.from('founder_content').upsert(
    {
      key,
      value,
      updated_at: new Date().toISOString(),
      updated_by: userId,
    },
    { onConflict: 'key' },
  )
  if (error) throw new Error(friendlyError(error, 'Konten Founder gagal disimpan.'))
  return value
}

/** Quote harian Founder; null bila belum diisi. */
export async function getDailyQuote(): Promise<DailyQuote | null> {
  const rec = asRecord(await getFounderContent('daily_quote'))
  const text = asText(rec.text).trim()
  if (!text) return null
  return { text, author: asText(rec.author).trim() }
}

/**
 * Catatan Founder per badge SMP: nilai tersimpan menimpa teks bawaan
 * (SMP_BADGE_FOUNDER_NOTES) per badge, jadi hasilnya selalu lengkap.
 */
/** Catatan Founder untuk satu badge yang sudah diraih siswa ini
 *  (RPC migrasi 121 memeriksa award; null bila belum diraih). */
export async function getFounderBadgeNote(
  badgeKey: SmpBadgeKey,
): Promise<string | null> {
  const { data, error } = await supabase.rpc('get_founder_badge_note', {
    p_badge_key: badgeKey,
  })
  if (error) return null
  return typeof data === 'string' && data.trim() ? data.trim() : null
}

export async function getBadgeNotes(): Promise<Record<SmpBadgeKey, string>> {
  const rec = asRecord(await getFounderContent('badge_notes'))
  const notes = { ...SMP_BADGE_FOUNDER_NOTES }
  for (const key of Object.keys(notes) as SmpBadgeKey[]) {
    const text = asText(rec[key]).trim()
    if (text) notes[key] = text
  }
  return notes
}

/* ------------------------------------------------------------------ */
/* Pilihan Founder (founder_picks)                                     */
/* ------------------------------------------------------------------ */

export interface FounderPick {
  film_id: string
  note: string | null
  picked_at: string
}

/** Semua Pilihan Founder, terbaru dulu. Kosong bila migrasi belum ada. */
export async function listFounderPicks(): Promise<FounderPick[]> {
  const { data, error } = await supabase
    .from('founder_picks')
    .select('film_id, note, picked_at')
    .order('picked_at', { ascending: false })
  if (error) {
    if (isMissingTableError(error)) return []
    throw new Error(friendlyError(error, 'Pilihan Founder gagal dimuat.'))
  }
  return (data ?? []) as FounderPick[]
}

/**
 * Tandai / hapus tanda Pilihan Founder pada satu film.
 * Mengembalikan keadaan sesudahnya: { picked }.
 */
export async function toggleFounderPick(
  filmId: string,
  note?: string | null,
): Promise<{ picked: boolean }> {
  const { data: existing, error: readErr } = await supabase
    .from('founder_picks')
    .select('film_id')
    .eq('film_id', filmId)
    .maybeSingle()
  if (readErr) throw new Error(friendlyError(readErr, 'Pilihan Founder gagal diubah.'))

  if (existing) {
    const { error } = await supabase.from('founder_picks').delete().eq('film_id', filmId)
    if (error) throw new Error(friendlyError(error, 'Pilihan Founder gagal diubah.'))
    return { picked: false }
  }

  const { data: auth } = await supabase.auth.getUser()
  const userId = auth.user?.id
  if (!userId) throw new Error('Silakan masuk dulu sebagai Founder.')
  const { error } = await supabase.from('founder_picks').insert({
    film_id: filmId,
    note: note?.trim() || null,
    picked_by: userId,
  })
  if (error) throw new Error(friendlyError(error, 'Pilihan Founder gagal diubah.'))
  return { picked: true }
}

/* ------------------------------------------------------------------ */
/* Pengumuman Founder (announcements)                                  */
/* ------------------------------------------------------------------ */

export type FounderAnnouncementAudience = 'semua' | 'siswa' | 'mentor'

export interface CreateFounderAnnouncementInput {
  title: string
  body?: string | null
  /**
   * 'semua' (bawaan) = semua pengguna: target null + scope platform
   * (perilaku lama 003). 'siswa' = all_students, 'mentor' = all_mentors.
   */
  audience?: FounderAnnouncementAudience
  isPinned?: boolean
  /** ISO string; kosong = terbit langsung, masa depan = terjadwal. */
  publishAt?: string | null
  action?: 'draft' | 'publish'
}

/**
 * Buat pengumuman Founder. Pola sama dengan createAnnouncement (067):
 * baris dibuat sebagai draf, lalu status akhir dipasang — perubahan ke
 * 'published' memicu trigger notifikasi ke penerima.
 */
export async function createFounderAnnouncement(
  input: CreateFounderAnnouncementInput,
): Promise<Announcement> {
  const title = input.title.trim()
  if (title === '') throw new Error('Judul pengumuman tidak boleh kosong.')
  if (title.length > 200) throw new Error('Judul terlalu panjang (maksimal 200 karakter).')

  const { data: auth } = await supabase.auth.getUser()
  const userId = auth.user?.id
  if (!userId) throw new Error('Silakan masuk dulu sebagai Founder.')

  const audience = input.audience ?? 'semua'
  const target =
    audience === 'siswa' ? 'all_students' : audience === 'mentor' ? 'all_mentors' : null
  const publishAt = input.publishAt ? new Date(input.publishAt).toISOString() : null
  const finalStatus =
    input.action === 'draft'
      ? 'draft'
      : publishAt && new Date(publishAt).getTime() > Date.now()
        ? 'scheduled'
        : 'published'

  const { data: inserted, error: insErr } = await supabase
    .from('announcements')
    .insert({
      scope: 'platform',
      course_id: null,
      title,
      body: (input.body ?? '').trim() || null,
      created_by: userId,
      target,
      is_pinned: input.isPinned ?? false,
      publish_at: publishAt,
      status: 'draft',
    })
    .select('*')
    .single()
  if (insErr || !inserted) {
    throw new Error(friendlyError(insErr, 'Gagal membuat pengumuman.'))
  }
  const row = inserted as Announcement

  if (finalStatus !== 'draft') {
    const { error: pubErr } = await supabase
      .from('announcements')
      .update({ status: finalStatus })
      .eq('id', row.id)
    if (pubErr) {
      throw new Error(
        friendlyError(pubErr, 'Pengumuman tersimpan sebagai draf, tetapi gagal diterbitkan.'),
      )
    }
    row.status = finalStatus
  }
  return row
}

/* ------------------------------------------------------------------ */
/* Laporan dashboard (ekspor CSV / PDF)                                */
/* ------------------------------------------------------------------ */

/** Ringkasan laporan dari server (subset agregat dashboard). */
export async function getFounderReport(): Promise<Record<string, unknown>> {
  const { data, error } = await supabase.rpc('get_founder_report')
  if (error) throw new Error(friendlyError(error, 'Laporan Founder gagal dimuat.'))
  return asRecord(data)
}

const SECTION_LABELS: Record<string, string> = {
  pengguna: 'Pengguna',
  persetujuan_orang_tua: 'Persetujuan Orang Tua',
  belajar: 'Belajar',
  karya: 'Karya & Komunitas',
  mentor: 'Mentor',
  keamanan: 'Keamanan',
  keputusan: 'Antrean Keputusan',
  sekolah_terbanyak: 'Sekolah Terbanyak',
  sebaran_provinsi: 'Sebaran Provinsi',
  sebaran_kabupaten: 'Sebaran Kabupaten/Kota',
  sekolah_baru: 'Sekolah Baru (30 Hari)',
  kursus_teraktif: 'Kursus Teraktif',
  delta: 'Perubahan 7 Hari',
  tren_pendaftaran: 'Tren Pendaftaran 30 Hari',
  antrean: 'Antrean',
}

function humanize(key: string): string {
  return key
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .replace(/\bSmp\b/g, 'SMP')
    .replace(/\bSma\b/g, 'SMA')
    .replace(/\bSmk\b/g, 'SMK')
}

function cellText(v: unknown): string {
  if (v === null || v === undefined) return ''
  if (typeof v === 'number') return new Intl.NumberFormat('id-ID').format(v)
  if (typeof v === 'boolean') return v ? 'Ya' : 'Tidak'
  if (Array.isArray(v)) return v.map(cellText).filter(Boolean).join(', ')
  return String(v)
}

interface ReportRow {
  section: string
  label: string
  value: string
}

/** Ratakan JSON dashboard menjadi baris-baris laporan yang terbaca. */
function flattenDashboard(dashboard: unknown): ReportRow[] {
  const root = asRecord(dashboard)
  const rows: ReportRow[] = []
  for (const [sectionKey, sectionValue] of Object.entries(root)) {
    if (sectionKey === 'generated_at') continue
    const section = SECTION_LABELS[sectionKey] ?? humanize(sectionKey)
    if (Array.isArray(sectionValue)) {
      sectionValue.forEach((item, i) => {
        const rec = asRecord(item)
        const name =
          asText(rec.nama) || asText(rec.judul) || asText(rec.provinsi) ||
          asText(rec.kabupaten) || asText(rec.tanggal) || `#${i + 1}`
        const detail = Object.entries(rec)
          .filter(([k]) => !['id', 'nama', 'judul'].includes(k))
          .map(([k, v]) => `${humanize(k)}: ${cellText(v)}`)
          .join('; ')
        rows.push({ section, label: name, value: detail })
      })
    } else if (sectionValue && typeof sectionValue === 'object') {
      for (const [k, v] of Object.entries(asRecord(sectionValue))) {
        if (v && typeof v === 'object' && !Array.isArray(v)) {
          const detail = Object.entries(asRecord(v))
            .map(([dk, dv]) => `${humanize(dk)}: ${cellText(dv)}`)
            .join('; ')
          rows.push({ section, label: humanize(k), value: detail })
        } else if (Array.isArray(v)) {
          rows.push({ section, label: humanize(k), value: `${v.length} item menunggu` })
        } else {
          rows.push({ section, label: humanize(k), value: cellText(v) })
        }
      }
    } else {
      rows.push({ section, label: section, value: cellText(sectionValue) })
    }
  }
  return rows
}

function reportDate(dashboard: unknown): Date {
  const generated = asText(asRecord(dashboard).generated_at)
  const date = generated ? new Date(generated) : new Date()
  return Number.isNaN(date.getTime()) ? new Date() : date
}

function csvCell(v: string): string {
  return /[",\n;]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v
}

/** Unduh laporan dashboard sebagai CSV (terbuka rapi di Excel/Sheets). */
export function downloadFounderCsv(dashboard: unknown): void {
  const date = reportDate(dashboard)
  const lines = [
    'Laporan Founder SINEVERSE',
    `Dibuat,${csvCell(date.toLocaleString('id-ID'))}`,
    '',
    'Bagian,Indikator,Nilai',
    ...flattenDashboard(dashboard).map(
      (r) => `${csvCell(r.section)},${csvCell(r.label)},${csvCell(r.value)}`,
    ),
  ]
  // BOM supaya Excel membaca UTF-8 (aksen/tanda baca Indonesia) dengan benar.
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], {
    type: 'text/csv;charset=utf-8',
  })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `laporan-founder-${date.toISOString().slice(0, 10)}.csv`
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

function escapeHtml(v: string): string {
  return v
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/**
 * Unduh laporan dashboard sebagai PDF lewat jendela cetak peramban
 * (pilih "Simpan sebagai PDF"). Tanpa dependensi baru; isi sama dengan CSV.
 */
export function downloadFounderPdf(dashboard: unknown): void {
  const date = reportDate(dashboard)
  const rows = flattenDashboard(dashboard)
  const sections = new Map<string, ReportRow[]>()
  for (const row of rows) {
    const list = sections.get(row.section) ?? []
    list.push(row)
    sections.set(row.section, list)
  }
  const body = [...sections.entries()]
    .map(
      ([section, list]) => `
        <h2>${escapeHtml(section)}</h2>
        <table>
          ${list
            .map(
              (r) =>
                `<tr><td>${escapeHtml(r.label)}</td><td>${escapeHtml(r.value)}</td></tr>`,
            )
            .join('')}
        </table>`,
    )
    .join('')

  const win = window.open('', '_blank')
  if (!win) {
    throw new Error('Jendela cetak diblokir peramban. Izinkan pop-up lalu coba lagi.')
  }
  win.document.write(`<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8">
<title>Laporan Founder SINEVERSE</title>
<style>
  body { font-family: 'Plus Jakarta Sans', system-ui, sans-serif; color: #172438;
         margin: 2rem; }
  h1 { font-size: 1.4rem; margin: 0 0 .25rem; }
  .meta { color: #5b6b7f; margin: 0 0 1.5rem; font-size: .9rem; }
  h2 { font-size: 1.05rem; margin: 1.4rem 0 .5rem; color: #16865E;
       break-after: avoid; }
  table { width: 100%; border-collapse: collapse; font-size: .9rem; }
  td { border-bottom: 1px solid #e3e8ef; padding: .4rem .5rem;
       vertical-align: top; }
  td:first-child { width: 38%; font-weight: 700; }
  @media print { body { margin: 1rem; } }
</style>
</head>
<body>
  <h1>Laporan Founder SINEVERSE</h1>
  <p class="meta">Dibuat ${escapeHtml(date.toLocaleString('id-ID'))} · Arif Hidayat, Founder SINEVERSE</p>
  ${body}
  <script>window.addEventListener('load', () => setTimeout(() => window.print(), 150))</script>
</body>
</html>`)
  win.document.close()
}
