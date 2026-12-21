// SINEVERSE — helper error global berbahasa manusia.
//
// Satu pintu untuk mengubah error mentah (Supabase Auth / PostgREST /
// Postgres / Storage / jaringan) menjadi pesan Bahasa Indonesia yang jelas
// + arahan tindakan, supaya pesan teknis Inggris seperti
// "new row violates row-level security policy for table ..." tidak pernah
// sampai ke layar siswa, mentor, maupun admin. Detail teknisnya tetap
// dicatat lewat console.error untuk diagnosis.
//
// Aturan main:
// - Pesan yang SUDAH berbahasa manusia dan spesifik (validasi aplikasi,
//   penolakan trigger moderasi, pesan lib yang sudah diterjemahkan)
//   ditampilkan apa adanya — tidak diganti pesan generik.
// - Error yang dikenali polanya dipetakan ke penjelasan + langkah berikutnya.
// - Error tak dikenal -> pesan umum yang sopan (atau fallback spesifik dari
//   pemanggil), detail mentahnya hanya ke console.error.
// Istilah LMS yang sudah umum tetap dipakai: Quiz, Gradebook, Reply,
// upload, login, password.

interface ErrorShape {
  message?: unknown
  code?: unknown
  details?: unknown
  hint?: unknown
  status?: unknown
  statusCode?: unknown
  name?: unknown
}

export interface FriendlyErrorOptions {
  /**
   * true bila fallback adalah KONTEKS yang harus selalu tampil di depan
   * (mis. "Diskusi terkirim, tetapi lampiran gagal diunggah.") — pesan
   * spesifik/mapped ditambahkan setelahnya. Default false: fallback adalah
   * pesan pengganti generik, jadi pesan spesifik yang sudah manusiawi
   * ditampilkan sendiri tanpa fallback.
   */
  context?: boolean
}

const GENERIC_MESSAGE =
  'Terjadi kendala. Coba lagi sebentar lagi. Bila terus muncul, hubungi admin lewat Pusat Bantuan.'

// Error yang sudah dicatat ke console — cegah log ganda saat helper
// terpanggil ulang untuk objek yang sama (mis. render ErrorBoundary).
const loggedErrors = new WeakSet<object>()

function logTechnicalDetail(error: unknown): void {
  if (error && typeof error === 'object') {
    if (loggedErrors.has(error)) return
    loggedErrors.add(error)
  }
  // eslint-disable-next-line no-console
  console.error('[SINEVERSE] Error teknis (tidak ditampilkan ke pengguna):', error)
}

function extract(error: unknown): {
  message: string
  code: string
  status: number | null
  haystack: string
} {
  if (typeof error === 'string') {
    return { message: error, code: '', status: null, haystack: error.toLowerCase() }
  }
  const e = (error ?? {}) as ErrorShape
  const message = typeof e.message === 'string' ? e.message : ''
  const code = e.code != null ? String(e.code) : ''
  const rawStatus = e.status ?? e.statusCode
  const status =
    typeof rawStatus === 'number'
      ? rawStatus
      : typeof rawStatus === 'string' && /^\d+$/.test(rawStatus)
        ? Number(rawStatus)
        : null
  const parts = [message, code, e.details, e.hint, e.name]
    .filter((p): p is string => typeof p === 'string')
    .join(' ')
  return { message, code, status, haystack: parts.toLowerCase() }
}

/**
 * Petakan pola error teknis yang dikenali. Mengembalikan null bila tidak
 * ada pola yang cocok (pemanggil lalu memutuskan: pesan manusiawi apa
 * adanya, atau pesan umum).
 */
function mapKnownError(haystack: string, code: string, status: number | null): string | null {
  const has = (...needles: string[]) => needles.some((n) => haystack.includes(n))

  // --- Jaringan & waktu tunggu (cek paling awal: pesannya bisa menempel
  // di error lain, mis. "TypeError: Failed to fetch") ---
  if (
    has(
      'failed to fetch dynamically imported module',
      'error loading dynamically imported module',
      'loading chunk',
      'chunkloaderror',
    )
  ) {
    return 'Halaman gagal dimuat, mungkin karena aplikasi baru diperbarui. Muat ulang halaman ini lalu coba lagi.'
  }
  if (
    code === '57014' ||
    has('statement timeout', 'canceling statement due to statement timeout', 'request timed out', 'timed out', 'timeout exceeded', 'deadline exceeded', 'gateway timeout')
  ) {
    return 'Server terlalu lama merespons. Tunggu sebentar lalu coba lagi.'
  }
  if (
    has(
      'failed to fetch',
      'fetch failed',
      'networkerror',
      'network error',
      'network request failed',
      'load failed',
      'err_network',
      'err_internet_disconnected',
      'err_connection',
      'err_name_not_resolved',
      'the internet connection appears to be offline',
      'network connection was lost',
    )
  ) {
    return 'Tidak dapat terhubung ke SINEVERSE. Periksa koneksi internet kamu lalu coba lagi.'
  }

  // --- Batas laju / kuota ---
  if (
    status === 429 ||
    has(
      'rate limit',
      'too many requests',
      'over_request_rate_limit',
      'over_email_send_rate_limit',
      'email rate limit exceeded',
      'for security purposes, you can only request this after',
    )
  ) {
    return 'Terlalu banyak percobaan dalam waktu singkat. Tunggu sebentar lalu coba lagi.'
  }
  if (has('quota exceeded', 'quota_exhausted', 'insufficient_quota')) {
    return 'Kuota layanan sedang habis. Coba lagi nanti; bila terus muncul, hubungi admin lewat Pusat Bantuan.'
  }

  // --- Auth: login, email, password, kode verifikasi, sesi ---
  if (has('invalid login credentials', 'invalid email or password')) {
    return 'Email atau password salah. Periksa kembali lalu coba lagi.'
  }
  if (has('email not confirmed', 'email_not_confirmed')) {
    return 'Email kamu belum terverifikasi. Periksa kotak masuk email untuk tautan atau kode konfirmasi, lalu login lagi.'
  }
  if (has('user already registered', 'user_already_exists', 'email address is already registered', 'already been registered')) {
    return 'Email ini sudah terdaftar. Silakan login, atau gunakan menu lupa password bila kamu lupa.'
  }
  if (has('password should be at least', 'weak_password', 'password is too weak', 'password should contain')) {
    return 'Password belum memenuhi syarat. Gunakan password yang lebih panjang dan kuat, lalu coba lagi.'
  }
  if (has('new password should be different', 'same_password')) {
    return 'Password baru harus berbeda dari password lama.'
  }
  if (has('unable to validate email address', 'invalid email', 'email address is invalid', 'invalid format') && has('email')) {
    return 'Alamat email tidak valid. Periksa kembali penulisannya.'
  }
  if (has('signups not allowed', 'signup_disabled', 'email signups are disabled', 'signups are disabled', 'registration_closed')) {
    return 'Platform masih dalam tahap pengembangan. Mohon maaf, pendaftaran belum dibuka. Silakan hubungi admin di admin@sineverse.online.'
  }
  if (has('captcha')) {
    return 'Verifikasi keamanan belum lolos. Selesaikan verifikasinya lalu coba lagi.'
  }
  if (has('token has expired', 'otp_expired', 'expired token', 'link has expired', 'token is expired')) {
    return 'Kode atau tautan sudah kedaluwarsa. Minta kode baru lalu coba lagi.'
  }
  if (
    has('invalid otp', 'otp_invalid', 'invalid token', 'token is invalid', 'invalid verification code') ||
    (has('invalid') && has('otp'))
  ) {
    return 'Kode verifikasi salah. Periksa lagi kode dari email kamu.'
  }
  if (
    status === 401 ||
    has(
      'jwt expired',
      'invalid jwt',
      'jwt is expired',
      'invalid claim',
      'refresh token not found',
      'invalid refresh token',
      'session_not_found',
      'session has expired',
      'not authenticated',
      'auth session missing',
      'no api key found',
      'invalid api key',
    )
  ) {
    return 'Sesi login kamu sudah berakhir. Silakan login lagi untuk melanjutkan.'
  }

  // --- Storage / upload file ---
  if (
    status === 413 ||
    has(
      'payload too large',
      'entity too large',
      'file size exceeds',
      'exceeded the maximum allowed size',
      'maximum file size',
      'file too large',
      'request entity too large',
    )
  ) {
    return 'File terlalu besar. Batas penyimpanan 50 MB per file, pilih file yang lebih kecil atau kompres dulu ya.'
  }
  if (has('mime type', 'invalid_mime_type', 'not supported') && has('mime', 'file type', 'content type')) {
    return 'Format file tidak didukung. Pilih file dengan format yang diizinkan lalu coba lagi.'
  }
  if (has('bucket not found', 'bucket_not_found')) {
    return 'Tempat penyimpanan file belum tersedia. Coba lagi nanti; bila terus muncul, hubungi admin lewat Pusat Bantuan.'
  }
  if (has('resource already exists', 'the resource already exists')) {
    return 'File dengan nama yang sama sudah ada. Ganti nama file lalu upload lagi.'
  }
  if (has('object not found', 'file not found', 'no such key', 'not_found') && has('object', 'file', 'key', 'storage')) {
    return 'File tidak ditemukan. Muat ulang halaman lalu coba lagi.'
  }

  // --- Database: izin, duplikat, relasi, aturan data ---
  if (
    code === '42501' ||
    has(
      'row-level security',
      'row level security',
      'permission denied',
      'insufficient privilege',
      'only an admin',
      'only the project owner',
      'not authorized',
      'unauthorized',
      'forbidden',
    ) ||
    status === 403
  ) {
    return 'Kamu tidak punya izin untuk melakukan tindakan ini. Bila menurutmu ini keliru, hubungi mentor atau admin lewat Pusat Bantuan.'
  }
  if (
    code === '23505' ||
    has('duplicate key', 'unique constraint', 'violates unique', 'already exists')
  ) {
    return 'Data yang sama sudah ada, jadi tidak bisa disimpan dua kali. Periksa kembali isian kamu.'
  }
  if (code === '23503' || has('foreign key constraint', 'violates foreign key')) {
    return 'Data ini masih terhubung dengan data lain, jadi belum bisa diubah atau dihapus. Selesaikan dulu data yang terhubung, atau hubungi admin.'
  }
  if (code === '23514' || has('check constraint', 'violates check')) {
    return 'Ada isian yang tidak memenuhi aturan. Periksa kembali isian kamu lalu coba lagi.'
  }
  if (code === '23502' || has('null value in column', 'not-null constraint', 'violates not-null')) {
    return 'Ada isian wajib yang masih kosong. Lengkapi dulu lalu coba lagi.'
  }
  if (code === '22001' || has('value too long', 'string data, right truncation')) {
    return 'Ada isian yang terlalu panjang. Persingkat isian tersebut lalu coba lagi.'
  }
  if (code === '22003' || has('numeric field overflow', 'out of range')) {
    return 'Ada angka yang di luar batas yang diizinkan. Periksa kembali isian kamu.'
  }
  if (
    code === '22P02' ||
    code === '22007' ||
    code === '22008' ||
    has('invalid input syntax', 'invalid uuid', 'invalid date', 'datetime field overflow')
  ) {
    return 'Format isian tidak valid. Periksa kembali isian kamu lalu coba lagi.'
  }
  if (code === 'PGRST116' || has('json object requested, multiple (or no) rows returned', 'no rows returned')) {
    return 'Data yang dicari tidak ditemukan. Muat ulang halaman lalu coba lagi.'
  }
  if (
    code === 'PGRST202' ||
    code === 'PGRST204' ||
    code === 'PGRST205' ||
    code === '42P01' ||
    code === '42703' ||
    code === '42883' ||
    has('could not find the table', 'could not find the function', 'schema cache') ||
    /relation\s+"[^"]+"\s+does not exist/.test(haystack) ||
    /column\s+.*does not exist/.test(haystack)
  ) {
    return 'Fitur ini belum aktif di server. Coba lagi nanti; bila terus muncul, hubungi admin lewat Pusat Bantuan.'
  }
  if (code === '40001' || code === '40P01' || has('deadlock detected', 'could not serialize access')) {
    return 'Server sedang sibuk memproses data yang sama. Tunggu sebentar lalu coba lagi.'
  }
  if (
    (status !== null && status >= 500) ||
    has('internal server error', 'bad gateway', 'service unavailable', 'upstream connect error', 'server error')
  ) {
    return 'Server sedang bermasalah. Tunggu sebentar lalu coba lagi; bila terus muncul, hubungi admin lewat Pusat Bantuan.'
  }

  return null
}

// Kata penanda Bahasa Indonesia: pesan validasi/penjelasan aplikasi selalu
// mengandung salah satunya, sedangkan pesan mentah Supabase/Postgres
// (Inggris teknis) praktis tidak pernah.
const INDONESIAN_MARKER =
  /\b(tidak|bukan|belum|sudah|harus|wajib|hanya|silakan|coba|periksa|pastikan|pilih|gunakan|hubungi|tunggu|gagal|maksimal|minimal|terlalu|kosong|kedaluwarsa|diblokir|diizinkan|tersedia|terdaftar|tersimpan|terkirim|terunggah|ditemukan|sesi|koneksi|lampiran|unggah|unduh|pengguna|kamu|anda|nanti|sebentar|kembali|habis|penuh|ditutup|dihapus|diubah|dibuat|dimuat|dibaca|dibuka|ditolak|disetujui|menunggu|berakhir|bermasalah|kendala|kesalahan|isian|judul|nama|ukuran|format file|kata sandi|masuk lagi|login lagi)\b/i

function isHumanMessage(message: string): boolean {
  const trimmed = message.trim()
  if (!trimmed) return false
  // Sisa teknis yang jelas (nama tabel/kolom/constraint dalam tanda kutip,
  // kode SQLSTATE, dsb.) bukan pesan manusia walau ada kata Indonesia —
  // mis. "Data belum tersimpan: duplicate key value violates ...".
  if (
    /violates|constraint|row-level|permission denied|duplicate key|foreign key|schema cache|sqlstate|postgrest|failed to fetch|networkerror|invalid login|email not confirmed|rate limit|payload too large|bucket not found|does not exist|timed out|already exists|already registered|unauthorized|forbidden|\bjwt\b/i.test(
      trimmed,
    )
  ) {
    return false
  }
  return INDONESIAN_MARKER.test(trimmed)
}

function ensureSentence(text: string): string {
  const trimmed = text.trim()
  if (!trimmed) return trimmed
  return /[.!?…]$/.test(trimmed) ? trimmed : `${trimmed}.`
}

function combine(fallback: string, detail: string): string {
  const head = fallback.trim()
  const tail = detail.trim()
  if (!head) return tail
  if (!tail) return head
  // Fallback berupa fragmen (mis. "coba lagi" di dalam tanda kurung):
  // tampilkan detailnya saja supaya kalimatnya tetap utuh.
  if (!/[.!?…]$/.test(head)) return tail
  if (tail.toLowerCase().startsWith(head.replace(/[.!?…]+$/, '').toLowerCase())) return tail
  return `${head} ${tail}`
}

/**
 * Ubah error apa pun menjadi pesan yang aman ditampilkan ke pengguna.
 *
 * @param error    Error dari Supabase/Postgres/auth/storage/jaringan, atau
 *                 Error aplikasi yang pesannya sudah berbahasa manusia.
 * @param fallback Pesan spesifik pemanggil, mis. "Gagal memuat kursus."
 *                 Dipakai sebagai konteks di depan penjelasan error yang
 *                 dikenali, dan sebagai pesan tampil bila error tak dikenal.
 * @param options  Lihat FriendlyErrorOptions.context.
 */
export function friendlyError(
  error: unknown,
  fallback?: string,
  options?: FriendlyErrorOptions,
): string {
  const { message, code, status, haystack } = extract(error)

  // Pesan yang sudah berbahasa manusia dan spesifik menang lebih dulu —
  // termasuk error kustom lib (SinebotError, StudentCommunityError, ...)
  // yang code-nya ('unauthorized', 'network', ...) bukan untuk ditampilkan.
  if (isHumanMessage(message)) {
    const human = message.trim()
    if (options?.context && fallback) return combine(ensureSentence(fallback), human)
    return human
  }

  const mapped = mapKnownError(haystack, code, status)
  if (mapped) {
    logTechnicalDetail(error)
    return fallback ? combine(fallback, mapped) : mapped
  }

  logTechnicalDetail(error)
  if (fallback) {
    const head = fallback.trim()
    // Fragmen fallback dikembalikan apa adanya; kalimat fallback utuh
    // dilengkapi arahan tindakan bila belum ada.
    if (!/[.!?…]$/.test(head)) return head
    if (/coba lagi|hubungi|periksa|tunggu|muat ulang/i.test(head)) return head
    return `${head} Coba lagi sebentar lagi.`
  }
  return GENERIC_MESSAGE
}
