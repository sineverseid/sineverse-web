// SINEVERSE — Avatar komunitas (foto profil komunitas).
//
// Arif (22 Nov 2026): komunitas dibuat seperti foto profil — anggota bisa
// memakai avatar yang tersedia ATAU memasukkan foto sendiri. Avatar
// disimpan di kolom communities.cover_url (migrasi 004) dan, untuk usulan
// yang belum disetujui, di community_proposals.cover_url (migrasi 031).
//
// ---------------------------------------------------------------------------
// KONVENSI cover_url — baca ini sebelum mengubah apa pun:
// ---------------------------------------------------------------------------
// cover_url hanya punya tiga bentuk:
//   1. URL http(s)  — foto yang diunggah anggota ke bucket Storage
//      'community-avatars' (lihat uploadCommunityAvatar di bawah).
//      Resolver mengembalikannya apa adanya sebagai { kind: 'image' }.
//   2. "preset:<id>" — BUKAN URL, melainkan kode preset avatar
//      bergambar (ikon film SVG inline, tanpa aset/URL eksternal), mis.
//      "preset:mint". <id> harus salah satu id di
//      COMMUNITY_AVATAR_PRESETS. Resolver mengubahnya menjadi data URI
//      SVG preset itu ({ kind: 'image' }). Id lama (navy/mint/hijau/
//      laut/rimba/emas/senja/slate, dulu ubin warna+inisial) tetap
//      berlaku — kini tampil sebagai gambar ikon film.
//   3. null / string kosong / "preset:<id-tidak-dikenal>" — tidak ada
//      avatar yang dipilih: resolver memakai ubin inisial baku (navy).
//      Komunitas seed yang belum memilih avatar tampil seperti ini;
//      JANGAN mengisi foto karangan untuk mereka.
// Nilai "preset:..." tidak pernah dikirim mentah sebagai src <img>:
// resolver selalu mengubahnya dulu menjadi data URI SVG. Bila preset
// dihapus dari daftar
// di kemudian hari, komunitas yang memakainya jatuh kembali ke ubin
// inisial baku, bukan error.
// ---------------------------------------------------------------------------

import { dataUrlToBlob, photoToDataUrl } from './photo'
import { randomStorageName, uploadToBucket } from './supabase'

/** Bucket Storage avatar komunitas (migrasi 031; privat sejak 213, signed URL). */
export const COMMUNITY_AVATAR_BUCKET = 'community-avatars'

/** Awalan yang menandai cover_url sebagai kode preset, bukan URL foto. */
export const PRESET_AVATAR_PREFIX = 'preset:'

/** Satu pilihan avatar siap pakai: gambar ikon film (SVG inline). */
export interface CommunityAvatarPreset {
  /** id yang disimpan setelah awalan "preset:" di cover_url. */
  id: string
  /** Label yang tampil di bawah gambar di picker. */
  label: string
  /** Warna latar gambar. */
  bg: string
  /** Warna ikon di atas latar. */
  fg: string
  /** Isi SVG ikon (viewBox 0 0 24 24, gaya stroke; tanpa emoji/maskot). */
  icon: string
}

/**
 * 12 avatar preset bergambar bertema film. Delapan id pertama adalah id
 * lama (dulu ubin warna + inisial) — dipertahankan persis supaya
 * komunitas yang sudah memilihnya tetap valid, kini tampil bergambar.
 * Empat id terakhir pilihan baru. Semua digambar sebagai SVG inline
 * (data URI), tanpa URL/aset eksternal dan tanpa maskot.
 */
export const COMMUNITY_AVATAR_PRESETS: CommunityAvatarPreset[] = [
  { id: 'navy', label: 'Kamera', bg: '#172438', fg: '#A3E6C4',
    icon: '<rect x="3" y="7" width="12" height="10" rx="2"/><path d="M15 10.5 21 7v10l-6-3.5"/><circle cx="8.5" cy="12" r="2"/>' },
  { id: 'mint', label: 'Clapper', bg: '#A3E6C4', fg: '#172438',
    icon: '<rect x="3" y="10" width="18" height="9" rx="1.5"/><path d="M3.5 10 5 4.5h15L21 10"/><path d="m8.2 4.8-1.7 5.2M13.2 4.8l-1.7 5.2M18.2 4.8l-1.7 5.2"/>' },
  { id: 'hijau', label: 'Bintang', bg: '#16865E', fg: '#FFFFFF',
    icon: '<path fill="currentColor" stroke="none" d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.5 9.7l5.9-.9Z"/>' },
  { id: 'laut', label: 'Rol Film', bg: '#1F6F6B', fg: '#F5F7FA',
    icon: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8.5 3v18M15.5 3v18M4 8h4.5M4 16h4.5M15.5 8H20M15.5 16H20"/>' },
  { id: 'rimba', label: 'Putar', bg: '#2F6B3A', fg: '#F5F7FA',
    icon: '<circle cx="12" cy="12" r="9"/><path fill="currentColor" stroke="none" d="M10 8.2v7.6L16.5 12Z"/>' },
  { id: 'emas', label: 'Mikrofon', bg: '#C9A227', fg: '#172438',
    icon: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/>' },
  { id: 'senja', label: 'Lampu', bg: '#C96A2B', fg: '#FFFFFF',
    icon: '<path d="M12 3a6 6 0 0 1 3.5 10.9c-.7.5-1 1.2-1.1 2.1H9.6c-.1-.9-.4-1.6-1.1-2.1A6 6 0 0 1 12 3Z"/><path d="M9.5 19.5h5M10.5 22h3"/>' },
  { id: 'slate', label: 'Naskah', bg: '#46586E', fg: '#F5F7FA',
    icon: '<path d="M6 3h8l4 4v14H6Z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>' },
  { id: 'tiket', label: 'Tiket', bg: '#7A3B5E', fg: '#F5F7FA',
    icon: '<path d="M4 8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v1.5a2.5 2.5 0 0 0 0 5V16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-1.5a2.5 2.5 0 0 0 0-5Z"/><path d="M13.5 6v2M13.5 11v2M13.5 16v2"/>' },
  { id: 'audio', label: 'Headphone', bg: '#274156', fg: '#A3E6C4',
    icon: '<path d="M4.5 15v-2.5a7.5 7.5 0 0 1 15 0V15"/><rect x="3" y="14" width="4" height="7" rx="1.5"/><rect x="17" y="14" width="4" height="7" rx="1.5"/>' },
  { id: 'megafon', label: 'Megafon', bg: '#8C4A1F', fg: '#FFFFFF',
    icon: '<path d="M4 10v4h3l9 5V5l-9 5H4Z"/><path d="M7 14v4a2 2 0 0 0 4 0v-2.4M19 9a4.2 4.2 0 0 1 0 6"/>' },
  { id: 'trofi', label: 'Trofi', bg: '#5B4A8A', fg: '#F5F7FA',
    icon: '<path d="M7 4h10v5a5 5 0 0 1-10 0Z"/><path d="M7 5H4a3 3 0 0 0 3.2 5M17 5h3a3 3 0 0 1-3.2 5M12 14v3M8.5 21h7M10 17h4l.7 4H9.3Z"/>' },
]

/** Data URI SVG satu preset: latar berwarna + lingkaran hias + ikon film. */
export function communityAvatarPresetDataUri(preset: CommunityAvatarPreset): string {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">` +
    `<rect width="96" height="96" fill="${preset.bg}"/>` +
    `<circle cx="84" cy="10" r="26" fill="${preset.fg}" opacity="0.14"/>` +
    `<circle cx="8" cy="90" r="20" fill="${preset.fg}" opacity="0.1"/>` +
    `<g transform="translate(24 24) scale(2)" fill="none" stroke="${preset.fg}" ` +
    `color="${preset.fg}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">` +
    `${preset.icon}</g></svg>`
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`
}

/** Ubin inisial baku bila komunitas belum memilih avatar (navy). */
export const DEFAULT_AVATAR_COLORS = { bg: '#172438', fg: '#F5F7FA' }

/** Hasil resolver: gambar (foto unggahan / preset SVG), atau ubin inisial. */
export type CommunityAvatar =
  | { kind: 'image'; url: string }
  | { kind: 'initial'; letter: string; bg: string; fg: string }

/** Huruf pertama nama komunitas (kapital), '?' bila nama kosong. */
export function communityAvatarLetter(name: string): string {
  const letter = name.trim().charAt(0)
  return letter ? letter.toUpperCase() : '?'
}

/**
 * Nama komunitas untuk ditampilkan (10 Des 2026): komunitas resmi siswa
 * bernama "Student Community" di database (seed) — nama itu DATA dan tidak
 * diubah; yang diganti hanya tampilannya menjadi "Komunitas Siswa" supaya
 * konsisten berbahasa Indonesia. Komunitas lain tampil apa adanya.
 */
export function displayCommunityName(name: string): string {
  return name === 'Student Community' ? 'Komunitas Siswa' : name
}

/**
 * Ubah cover_url + nama komunitas menjadi avatar yang bisa dirender:
 * URL http(s) -> foto; "preset:<id>" -> gambar SVG preset itu;
 * kosong / preset tak dikenal -> ubin inisial navy baku.
 */
export function resolveCommunityAvatar(
  coverUrl: string | null | undefined,
  name: string,
): CommunityAvatar {
  const letter = communityAvatarLetter(name)
  const value = (coverUrl ?? '').trim()
  if (value.startsWith(PRESET_AVATAR_PREFIX)) {
    const preset = COMMUNITY_AVATAR_PRESETS.find(
      (p) => p.id === value.slice(PRESET_AVATAR_PREFIX.length),
    )
    if (preset) return { kind: 'image', url: communityAvatarPresetDataUri(preset) }
    // Preset tak dikenal: jatuh ke ubin baku, bukan error.
  } else if (/^https?:\/\//i.test(value)) {
    return { kind: 'image', url: value }
  }
  return { kind: 'initial', letter, bg: DEFAULT_AVATAR_COLORS.bg, fg: DEFAULT_AVATAR_COLORS.fg }
}

/**
 * Nilai cover_url dari pilihan picker: foto yang diunggah menang atas
 * preset; bila keduanya kosong, null (ubin inisial baku).
 */
export function coverValueFromChoice(
  uploadUrl: string | null,
  presetId: string | null,
): string | null {
  if (uploadUrl) return uploadUrl
  if (presetId) return `${PRESET_AVATAR_PREFIX}${presetId}`
  return null
}

/**
 * Unggah foto avatar komunitas: diperkecil dulu di browser (sisi
 * terpanjang max 1024px, JPEG 0.85 — aturan foto Arif, lihat photo.ts),
 * lalu diunggah ke bucket 'community-avatars' di path milik pengunggah.
 * Mengembalikan URL publik, atau null bila bucket belum tersedia
 * (migrasi 031 belum diterapkan) — pemanggil menampilkan pesan jujur.
 */
export async function uploadCommunityAvatar(
  userId: string,
  file: File,
): Promise<string | null> {
  const dataUrl = await photoToDataUrl(file)
  const blob = await dataUrlToBlob(dataUrl)
  // P8 (audit 23 Nov 2026): photoToDataUrl mengubah foto besar menjadi
  // JPEG — samakan ekstensi dengan isi blob sebenarnya (pola yang sama
  // dipakai registration.ts dan uploadEventPoster), bukan dari file asli.
  // Kalau tidak, file PNG besar tersimpan sebagai `.png` berisi byte JPEG.
  const ext = blob.type === 'image/png' ? 'png' : blob.type === 'image/webp' ? 'webp' : 'jpg'
  const uploadFile = new File([blob], `avatar.${ext}`, {
    type: blob.type || 'image/jpeg',
  })
  return uploadToBucket(
    COMMUNITY_AVATAR_BUCKET,
    `${userId}/${randomStorageName(ext)}`,
    uploadFile,
  )
}
