// SINEVERSE — send-parent-consent-email Edge Function (jalur SMP).
// Persetujuan orang tua/wali untuk siswa SMP lewat tautan email unik.
//
// Akun siswa SMP (dan penayangan publik karya siswa SMP) butuh
// persetujuan orang tua/wali. Fungsi ini — berjalan dengan service
// role — yang MEMBUAT token persetujuan, menyimpan hash-nya, lalu
// mengirim email berisi tautan ke alamat orang tua/wali.
//
// KEAMANAN TOKEN (wajib):
//   - Token mentah (32 byte acak, base64url) TIDAK PERNAH dikembalikan
//     ke client siswa/admin dan TIDAK PERNAH di-log. Ia hanya hidup
//     di dalam email yang dikirim ke guardian_email.
//   - Database hanya menyimpan hash SHA-256 (hex) di
//     parent_consents.token_hash. Halaman persetujuan memverifikasi
//     token dari tautan dengan meng-hash ulang dan membandingkan.
//   - token_expires_at = 14 hari (batas memutuskan lewat tautan),
//     manage_expires_at = 365 hari (batas mengelola/mencabut
//     persetujuan lewat tautan yang sama setelah memutuskan).
//   - Kirim ulang (resend) membuat token BARU dan menimpa hash lama:
//     tautan dari email sebelumnya otomatis tidak berlaku lagi.
//   - Bila SMTP belum dikonfigurasi, token TIDAK dibuat sama sekali
//     (jangan tinggalkan hash yatim yang tautannya tidak pernah
//     terkirim).
//
// Secrets (Supabase Dashboard -> Edge Functions -> Secrets, jangan
// pernah di-commit) — sama persis dengan send-welcome-email:
//   SMTP_HOST (default smtp.gmail.com), SMTP_PORT (default 587),
//   SMTP_USER (akun Gmail pengirim, mis. sineverse.id@gmail.com),
//   SMTP_PASS (App Password Gmail — BUKAN kata sandi akun Google),
//   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_ANON_KEY
//   (tiga terakhir disediakan otomatis oleh Supabase),
//   APP_URL (basis tautan persetujuan; produksi:
//     https://sineverse.online/ — default di bawah hanya fallback).
//
// CATATAN DEPLOY (penting):
//   - Deploy dengan verify_jwt TIDAK dimatikan (default true):
//     pemanggil memakai token sesi (Authorization: Bearer <token>)
//     yang diverifikasi lewat auth.getUser().
//   - Prasyarat skema: migrasi 091 (tabel public.parent_consents)
//     harus sudah live sebelum fungsi ini dipanggil.
//   - Halaman tujuan tautan: {APP_URL}#/persetujuan-orang-tua/{token}
//     (HashRouter) harus sudah ter-deploy, kalau tidak orang tua
//     mendarat di halaman kosong.
//
// POST { consent_id: string }
//   Pemanggil harus siswa pemilik consent (student_id = pemanggil)
//   atau admin (profiles.role = 'admin'). Consent harus berstatus
//   'menunggu' — consent yang sudah diputuskan tidak bisa dikirimi
//   tautan baru lewat fungsi ini.
//
// 200: { ok: true } — email diterima SMTP (bukan bukti terkirim ke
//   kotak masuk; Gmail SMTP tidak memberi webhook/bukti delivered).
// 400: bad_json / bad_input. 401: tanpa token valid.
// 403: bukan pemilik consent dan bukan admin.
// 404: consent_not_found. 409: consent_not_pending.
// 422: smtp_not_configured / guardian_email_invalid (email_status
//   ditandai 'gagal', token tidak dibuat).
// 500: send_failed / db_error (detail ringkas di
//   parent_consents.email_error, bukan di response).
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import nodemailer from 'npm:nodemailer@6.9.14';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY') ??
  Deno.env.get('SUPABASE_PUBLISHABLE_KEY')!;
const SMTP_HOST = Deno.env.get('SMTP_HOST') ?? 'smtp.gmail.com';
const SMTP_PORT = Number(Deno.env.get('SMTP_PORT') ?? '587');
const SMTP_USER = Deno.env.get('SMTP_USER') ?? '';
const SMTP_PASS = Deno.env.get('SMTP_PASS') ?? '';
const APP_URL = (Deno.env.get('APP_URL') ??
  'https://sineverseid.github.io/sineverse-web/').replace(/\/?$/, '/');

const TOKEN_TTL_DAYS = 14;
const MANAGE_TTL_DAYS = 365;
const DAY_MS = 24 * 60 * 60 * 1000;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

type ConsentScope = 'akun' | 'tampil_publik';
type ConsentStatus =
  | 'menunggu'
  | 'disetujui'
  | 'ditolak'
  | 'dicabut'
  | 'kedaluwarsa';

interface ConsentRow {
  id: string;
  student_id: string;
  film_id: string | null;
  scope: ConsentScope;
  guardian_name: string | null;
  guardian_email: string;
  status: ConsentStatus;
}

function json(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  });
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
    .test(value);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function serviceClient() {
  return createClient(SUPABASE_URL, SERVICE_ROLE_KEY);
}

/** Ambil user dari token sesi (pola send-welcome-email). Null = tamu/tidak valid. */
async function callerFromToken(req: Request): Promise<{ id: string } | null> {
  const auth = req.headers.get('Authorization') ?? '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  if (!token) return null;
  const anon = createClient(SUPABASE_URL, ANON_KEY);
  const { data, error } = await anon.auth.getUser(token);
  if (error || !data.user) return null;
  return { id: data.user.id };
}

async function callerIsAdmin(callerId: string): Promise<boolean> {
  const { data } = await serviceClient()
    .from('profiles')
    .select('role')
    .eq('id', callerId)
    .maybeSingle();
  return (data as { role?: string } | null)?.role === 'admin';
}

/** Nama siswa dari profiles; fallback netral bila kosong. */
async function resolveStudentName(studentId: string): Promise<string> {
  const { data } = await serviceClient()
    .from('profiles')
    .select('name')
    .eq('id', studentId)
    .maybeSingle();
  const name = (data as { name?: string | null } | null)?.name;
  return name && name.trim() ? name.trim() : 'anak Anda';
}

/** Judul film untuk scope tampil_publik; null bila tidak ada/gagal dibaca. */
async function resolveFilmTitle(filmId: string | null): Promise<string | null> {
  if (!filmId) return null;
  const { data } = await serviceClient()
    .from('films')
    .select('title')
    .eq('id', filmId)
    .maybeSingle();
  const title = (data as { title?: string | null } | null)?.title;
  return title && title.trim() ? title.trim() : null;
}

/** Token mentah 32 byte acak -> base64url tanpa padding (aman di URL). */
function generateToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary)
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '');
}

/** Hash SHA-256 token sebagai hex kecil — satu-satunya bentuk yang disimpan. */
async function hashToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(token),
  );
  return [...new Uint8Array(digest)]
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function createTransport() {
  if (!SMTP_USER || !SMTP_PASS) return null;
  return nodemailer.createTransport({
    host: SMTP_HOST,
    port: SMTP_PORT,
    secure: SMTP_PORT === 465,
    requireTLS: SMTP_PORT === 587,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });
}

function isRetryableSendError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  // 535 = kredensial SMTP salah (tidak ada gunanya retry);
  // 550 5.1.1 / 550 5.1.2 = alamat tidak ada.
  if (/535|5\.1\.1|5\.1\.2|Invalid recipient/i.test(msg)) return false;
  return true;
}

interface ConsentEmail {
  subject: string;
  text: string;
  html: string;
}

/**
 * Isi email Bahasa Indonesia sederhana. Nama siswa/wali dan judul film
 * adalah input pengguna — selalu di-escape sebelum masuk HTML.
 * Tautan (berisi token) hanya muncul di dalam email ini.
 */
function buildConsentEmail(args: {
  scope: ConsentScope;
  guardianName: string | null;
  studentName: string;
  filmTitle: string | null;
  link: string;
}): ConsentEmail {
  const { scope, guardianName, studentName, filmTitle, link } = args;
  const greeting = guardianName && guardianName.trim()
    ? `Yth. Bapak/Ibu ${guardianName.trim()},`
    : 'Yth. Bapak/Ibu Orang Tua/Wali,';

  const subject = scope === 'akun'
    ? `Mohon Persetujuan Orang Tua/Wali: Akun SINEVERSE untuk ${studentName}`
    : `Mohon Persetujuan Orang Tua/Wali: Penayangan Publik Karya ${studentName}`;

  const penjelasan = scope === 'akun'
    ? `${studentName} mendaftar sebagai siswa SMP di SINEVERSE, platform belajar film untuk pelajar Indonesia. Karena siswa SMP masih di bawah umur, akunnya baru dapat diaktifkan setelah ada persetujuan dari orang tua atau wali.`
    : filmTitle
    ? `Karya film "${filmTitle}" milik ${studentName} akan ditayangkan untuk publik di SINEVERSE, platform belajar film untuk pelajar Indonesia. Karena ${studentName} siswa SMP yang masih di bawah umur, penayangan publik karya tersebut baru dapat dilakukan setelah ada persetujuan dari orang tua atau wali.`
    : `Karya film milik ${studentName} akan ditayangkan untuk publik di SINEVERSE, platform belajar film untuk pelajar Indonesia. Karena ${studentName} siswa SMP yang masih di bawah umur, penayangan publik karya tersebut baru dapat dilakukan setelah ada persetujuan dari orang tua atau wali.`;

  const ajakan = scope === 'akun'
    ? 'Silakan buka tautan di bawah ini untuk membaca penjelasan lengkapnya, lalu memilih menyetujui atau menolak:'
    : 'Silakan buka tautan di bawah ini untuk membaca penjelasan lengkapnya, lalu memilih menyetujui atau menolak penayangan publik tersebut:';

  const catatan = [
    `Tautan ini berlaku selama ${TOKEN_TTL_DAYS} hari sejak email ini dikirim dan hanya ditujukan untuk Anda. Jangan meneruskan tautan ini kepada orang lain.`,
    'Bila Anda tidak merasa mendaftarkan anak Anda, atau tidak mengenal permintaan ini, abaikan saja email ini — atau buka tautan di atas dan pilih menolak, supaya permintaan ini ditutup.',
    'Jangan membalas email ini dengan data sensitif (kata sandi, nomor KTP/KK, data perbankan, dan sejenisnya). SINEVERSE tidak pernah meminta data tersebut lewat email.',
  ];

  const text = [
    greeting,
    '',
    penjelasan,
    '',
    ajakan,
    link,
    '',
    ...catatan.flatMap((c) => [c, '']),
    'Terima kasih atas perhatian Bapak/Ibu.',
    '',
    'Salam,',
    'Tim SINEVERSE',
    '',
    'Email ini dikirim otomatis oleh SINEVERSE. Jangan membalas email ini.',
  ].join('\n');

  const btnLabel = scope === 'akun'
    ? 'Lihat & Beri Persetujuan'
    : 'Lihat & Beri Persetujuan Penayangan';
  const html = `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(subject)}</title></head>` +
    `<body style="margin:0;padding:0;background-color:#F5F7FA;font-family:'Plus Jakarta Sans',Inter,Arial,sans-serif;color:#172438;">` +
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#F5F7FA;"><tr><td align="center" style="padding:24px 12px;">` +
    `<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#ffffff;border-radius:12px;overflow:hidden;">` +
    `<tr><td style="background:#172438;padding:24px 16px;text-align:center;"><div style="color:#ffffff;font-weight:800;font-size:22px;letter-spacing:2px;">SINEVERSE</div></td></tr>` +
    `<tr><td style="padding:28px 28px 8px;font-size:15px;line-height:1.6;">` +
    `<p style="margin:0 0 16px;">${escapeHtml(greeting)}</p>` +
    `<p style="margin:0 0 16px;">${escapeHtml(penjelasan)}</p>` +
    `<p style="margin:0 0 20px;">${escapeHtml(ajakan)}</p>` +
    `<p style="margin:0 0 20px;text-align:center;"><a href="${escapeHtml(link)}" style="display:inline-block;background:#16865E;color:#ffffff;font-weight:700;text-decoration:none;padding:12px 28px;border-radius:8px;">${btnLabel}</a></p>` +
    `<p style="margin:0 0 20px;font-size:13px;color:#5b6b7f;">Bila tombol tidak bisa dibuka, salin tautan berikut ke peramban Anda:<br><a href="${escapeHtml(link)}" style="color:#16865E;word-break:break-all;">${escapeHtml(link)}</a></p>` +
    catatan.map((c) =>
      `<p style="margin:0 0 12px;font-size:13px;color:#5b6b7f;">${escapeHtml(c)}</p>`
    ).join('') +
    `<p style="margin:16px 0 0;">Terima kasih atas perhatian Bapak/Ibu.</p>` +
    `<p style="margin:12px 0 20px;">Salam,<br>Tim SINEVERSE</p>` +
    `</td></tr></table>` +
    `<p style="font-size:12px;color:#8a97a8;margin:16px 0 0;">Email ini dikirim otomatis oleh SINEVERSE. Jangan membalas email ini.</p>` +
    `</td></tr></table></body></html>`;

  return { subject, text, html };
}

/** Tandai hasil pengiriman di baris consent (best effort). */
async function markEmailResult(
  consentId: string,
  patch: Record<string, unknown>,
): Promise<void> {
  await serviceClient()
    .from('parent_consents')
    .update(patch)
    .eq('id', consentId);
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') {
    return json({ ok: false, error: 'method_not_allowed' }, 405);
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return json({ ok: false, error: 'bad_json' }, 400);
  }
  const consentId = body.consent_id;
  if (typeof consentId !== 'string' || !isUuid(consentId)) {
    return json({ ok: false, error: 'bad_input' }, 400);
  }

  const caller = await callerFromToken(req);
  if (!caller) return json({ ok: false, error: 'unauthorized' }, 401);

  const { data, error } = await serviceClient()
    .from('parent_consents')
    .select('id,student_id,film_id,scope,guardian_name,guardian_email,status')
    .eq('id', consentId)
    .maybeSingle();
  if (error) return json({ ok: false, error: 'db_error' }, 500);
  if (!data) return json({ ok: false, error: 'consent_not_found' }, 404);
  const consent = data as ConsentRow;

  // Hanya siswa pemilik consent atau admin yang boleh memicu kirim.
  if (consent.student_id !== caller.id && !(await callerIsAdmin(caller.id))) {
    return json({ ok: false, error: 'forbidden' }, 403);
  }

  // Consent yang sudah diputuskan tidak dikirimi tautan baru.
  if (consent.status !== 'menunggu') {
    return json(
      { ok: false, error: 'consent_not_pending', status: consent.status },
      409,
    );
  }

  // Alamat wali tidak valid: tandai gagal, jangan buat token.
  if (!isValidEmail(consent.guardian_email ?? '')) {
    await markEmailResult(consent.id, {
      email_status: 'gagal',
      email_error: 'guardian_email_invalid',
    });
    return json({ ok: false, error: 'guardian_email_invalid' }, 422);
  }

  // SMTP belum dikonfigurasi: tandai gagal TANPA membuat token.
  const transport = createTransport();
  if (!transport) {
    await markEmailResult(consent.id, {
      email_status: 'gagal',
      email_error: 'smtp_not_configured',
    });
    return json({ ok: false, error: 'smtp_not_configured' }, 422);
  }

  const studentName = await resolveStudentName(consent.student_id);
  const filmTitle = consent.scope === 'tampil_publik'
    ? await resolveFilmTitle(consent.film_id)
    : null;

  // Buat token, simpan HANYA hash-nya. Token mentah tidak keluar dari
  // fungsi ini kecuali di dalam email ke orang tua/wali.
  const token = generateToken();
  const tokenHash = await hashToken(token);
  const now = Date.now();
  const { data: updated, error: updateError } = await serviceClient()
    .from('parent_consents')
    .update({
      token_hash: tokenHash,
      token_expires_at: new Date(now + TOKEN_TTL_DAYS * DAY_MS).toISOString(),
      manage_expires_at: new Date(now + MANAGE_TTL_DAYS * DAY_MS).toISOString(),
    })
    .eq('id', consent.id)
    .eq('status', 'menunggu')
    .select('id');
  if (updateError) return json({ ok: false, error: 'db_error' }, 500);
  if (!updated || updated.length === 0) {
    // Status berubah di tengah jalan (sudah diputuskan/dicabut).
    return json({ ok: false, error: 'consent_not_pending' }, 409);
  }

  const link = `${APP_URL}#/persetujuan-orang-tua/${token}`;
  const email = buildConsentEmail({
    scope: consent.scope,
    guardianName: consent.guardian_name,
    studentName,
    filmTitle,
    link,
  });

  const mail = {
    from: `"SINEVERSE" <${SMTP_USER}>`,
    to: consent.guardian_email,
    subject: email.subject,
    text: email.text,
    html: email.html,
  };

  let lastError: unknown = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      await transport.sendMail(mail);
      await markEmailResult(consent.id, {
        email_status: 'terkirim',
        email_sent_at: new Date().toISOString(),
        email_error: null,
      });
      return json({ ok: true }, 200);
    } catch (err) {
      lastError = err;
      if (!isRetryableSendError(err)) break;
      if (attempt === 0) await sleep(2000);
    }
  }

  const msg = lastError instanceof Error
    ? lastError.message
    : String(lastError);
  // Log hanya id consent + kode error — token/tautan tidak pernah di-log.
  console.error(
    'send-parent-consent-email gagal',
    consent.id,
    (lastError as { code?: string } | null)?.code ?? 'send_failed',
  );
  await markEmailResult(consent.id, {
    email_status: 'gagal',
    email_error: msg.slice(0, 500),
  });
  return json({ ok: false, error: 'send_failed' }, 500);
});
