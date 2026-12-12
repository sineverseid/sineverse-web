// SINEVERSE — send-welcome-email Edge Function (Fase 5).
// Welcome Email & Onboarding System (Master Prompt PDF Bagian II).
//
// Kirim email sambutan siswa/mentor + email keputusan penolakan mentor
// lewat Gmail SMTP. Kredensial HANYA dari environment secrets — tidak
// pernah di-hardcode di sini, tidak pernah dikirim ke frontend.
//
// Secrets (Supabase Dashboard -> Edge Functions -> Secrets, jangan
// pernah di-commit):
//   SMTP_HOST (default smtp.gmail.com), SMTP_PORT (default 587),
//   SMTP_USER (pengirim resmi, admin@sineverse.online),
//   SMTP_PASS (App Password Gmail — BUKAN kata sandi akun Google),
//   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_ANON_KEY
//   (tiga terakhir disediakan otomatis oleh Supabase),
//   APP_URL (default https://sineverseid.github.io/sineverse-web/),
//   EMAIL_LOGO_URL (opsional — URL publik logo lockup; bila kosong,
//     header email memakai teks "SINEVERSE"),
//   QUEUE_SECRET (opsional — rahasia bersama untuk pemanggilan mode
//     'queue' dari trigger database via pg_net).
//
// CATATAN DEPLOY (penting):
//   - Deploy dengan verify_jwt TIDAK dimatikan (default true): semua mode
//     kecuali 'queue' memakai token sesi (Authorization: Bearer <token>)
//     yang diverifikasi lewat auth.getUser(). Mode 'queue' memakai header
//     x-queue-secret ATAU token admin.
//   - Fungsi ini HARUS dipanggil hanya dari jalur resmi: trigger database
//     (pg_net, mode 'queue'), app setelah verifikasi/keputusan admin
//     (mode 'self'/'admin'), dan Email Management (mode 'test' /
//     'process-queued' / 'queue' untuk resend).
//   - Prasyarat skema (migrasi 069): email_templates, email_attachments,
//     email_logs (UNIQUE(user_id, event) = idempotency), bucket
//     email-attachments, trigger antrean. JANGAN deploy sebelum 069 live
//     bila ingin pengiriman benar-benar bekerja.
//
// IDEMPOTENCY (wajib): satu email per (user_id, event). Sebelum mengirim,
// fungsi insert baris 'queued' ON CONFLICT DO NOTHING; bila baris sudah
// berstatus 'sent', pengiriman DITOLAK sebagai duplikat (deduped: true).
// Retry hanya untuk baris 'queued'/'retrying'/'failed' dengan attempts < 5.
//
// STATUS: 'sent' = SMTP menerima (provider_message_id tercatat).
// 'delivered' TIDAK PERNAH ditulis fungsi ini — Gmail SMTP tidak memberi
// webhook/bukti terkirim; jangan klaim delivered dari penerimaan API.
//
// POST { mode, ... } — semua mode mengembalikan JSON.
//   { mode: 'self', event: 'welcome_student' }
//     Pemanggil = penerima (token sesi). Hanya welcome_student.
//   { mode: 'admin', event: 'welcome_student'|'welcome_mentor'|'mentor_rejected',
//     user_id: string, course_id?: string|null }
//     Pemanggil harus admin. Dipakai fallback AdminPage setelah keputusan
//     lamaran + resend manual per user.
//   { mode: 'queue', log_id: string }
//     Proses satu baris email_logs yang sudah antre. Auth: header
//     x-queue-secret (pg_net) ATAU token admin (resend dari UI).
//   { mode: 'test', template_key: 'welcome_student'|'welcome_mentor'|'mentor_rejected',
//     to: string }
//     Admin saja. Kirim template ke alamat uji (default email admin).
//     Dicatat sebagai event 'test_<template_key>' (upsert — test berulang
//     menimpa baris test sebelumnya, TIDAK memakai slot event asli).
//   { mode: 'process-queued' }
//     Admin saja. Proses maks 20 baris 'queued'/'retrying' (attempts < 5).
//
// 200: { ok: true, log_id, status, provider_message_id?, deduped? }
// 400: bad_json / bad_input. 401: tanpa token valid. 403: bukan admin /
//   bukan diri sendiri. 404: template/log tidak ditemukan.
// 422: template_nonaktif / lampiran_belum_tersedia / smtp_not_configured.
// 500: send_failed (detail di email_logs.error, bukan di response).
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
const EMAIL_LOGO_URL = Deno.env.get('EMAIL_LOGO_URL') ?? '';
const QUEUE_SECRET = Deno.env.get('QUEUE_SECRET') ?? '';

const MAX_ATTEMPTS = 5;
const MAX_BATCH = 20;
const ATTACHMENT_MAX_BYTES = 10 * 1024 * 1024;
const MENTOR_ATTACHMENT_NAMES = [
  'RPS_Mentor_SINEVERSE.pdf',
  'Kode_Etik_Mentor_SINEVERSE.pdf',
];

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type, x-queue-secret',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

type EmailStatus =
  | 'queued'
  | 'sent'
  | 'delivered'
  | 'bounced'
  | 'failed'
  | 'retrying';

type EmailTemplateKey = 'welcome_student' | 'welcome_mentor' | 'mentor_rejected';

interface EmailLogRow {
  id: string;
  user_id: string | null;
  event: string;
  template_key: string;
  recipient_email: string;
  status: EmailStatus;
  provider_message_id: string | null;
  error: string | null;
  attempts: number;
}

interface EmailTemplateRow {
  key: EmailTemplateKey;
  subject: string;
  body_html: string;
  is_active: boolean;
}

interface AttachmentRow {
  id: string;
  template_key: string;
  course_id: string | null;
  file_path: string;
  file_name: string;
  file_size: number | null;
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

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Ambil user dari token sesi (pola sinebot-chat). Null = tamu/tidak valid. */
async function callerFromToken(req: Request): Promise<{ id: string; email: string; emailConfirmed: boolean } | null> {
  const auth = req.headers.get('Authorization') ?? '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  if (!token) return null;
  const anon = createClient(SUPABASE_URL, ANON_KEY);
  const { data, error } = await anon.auth.getUser(token);
  if (error || !data.user) return null;
  return {
    id: data.user.id,
    email: data.user.email ?? '',
    emailConfirmed: data.user.email_confirmed_at != null,
  };
}

async function callerIsAdmin(callerId: string): Promise<boolean> {
  const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);
  const { data } = await admin
    .from('profiles')
    .select('role')
    .eq('id', callerId)
    .maybeSingle();
  return (data as { role?: string } | null)?.role === 'admin';
}

function serviceClient() {
  return createClient(SUPABASE_URL, SERVICE_ROLE_KEY);
}

/** Nama penerima: user_metadata -> profiles.name -> bagian lokal email. */
async function resolveRecipientName(
  userId: string,
  email: string,
): Promise<{ name: string; email: string }> {
  const admin = serviceClient();
  let name = '';
  try {
    const { data } = await admin.auth.admin.getUserById(userId);
    const metaName = (data.user?.user_metadata as Record<string, unknown> | null)?.name;
    if (typeof metaName === 'string' && metaName.trim()) name = metaName.trim();
    if (!name && data.user?.email) email = data.user.email;
  } catch {
    /* abaikan — fallback ke profiles */
  }
  if (!name) {
    const { data } = await admin
      .from('profiles')
      .select('name')
      .eq('id', userId)
      .maybeSingle();
    const profileName = (data as { name?: string | null } | null)?.name;
    if (profileName && profileName.trim()) name = profileName.trim();
  }
  if (!name) name = email.split('@')[0] ?? 'SINEVERSE';
  return { name, email };
}

function applyTokens(
  subject: string,
  bodyHtml: string,
  name: string,
  ctaUrl: string,
): { subject: string; bodyHtml: string } {
  const subjectOut = subject
    .replaceAll('{Nama Siswa}', name)
    .replaceAll('{Nama Mentor}', name)
    .replaceAll('{Nama}', name)
    .replaceAll('{{NAMA}}', name);
  const bodyOut = bodyHtml
    .replaceAll('{Nama Siswa}', name)
    .replaceAll('{Nama Mentor}', name)
    .replaceAll('{Nama}', name)
    .replaceAll('{{NAMA}}', name)
    .replaceAll('{{CTA_URL}}', ctaUrl);
  return { subject: subjectOut, bodyHtml: bodyOut };
}

function htmlToText(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function wrapEmailHtml(title: string, bodyHtml: string): string {
  const logo = EMAIL_LOGO_URL
    ? `<img src="${EMAIL_LOGO_URL}" alt="Logo SINEVERSE" style="max-height:64px;max-width:220px;display:block;margin:0 auto;">`
    : `<div style="color:#ffffff;font-weight:800;font-size:22px;letter-spacing:2px;">SINEVERSE</div>`;
  return `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title></head>` +
    `<body style="margin:0;padding:0;background-color:#F5F7FA;font-family:'Plus Jakarta Sans',Inter,Arial,sans-serif;color:#172438;">` +
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#F5F7FA;"><tr><td align="center" style="padding:24px 12px;">` +
    `<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#ffffff;border-radius:12px;overflow:hidden;">` +
    `<tr><td style="background:#172438;padding:24px 16px;text-align:center;">${logo}</td></tr>` +
    `<tr><td style="padding:28px 28px 8px;font-size:15px;">${bodyHtml}</td></tr>` +
    `</table>` +
    `<p style="font-size:12px;color:#8a97a8;margin:16px 0 0;">Email ini dikirim otomatis oleh SINEVERSE. Jangan membalas email ini.</p>` +
    `</td></tr></table></body></html>`;
}

async function fetchTemplate(
  templateKey: EmailTemplateKey,
): Promise<EmailTemplateRow | null> {
  const { data, error } = await serviceClient()
    .from('email_templates')
    .select('key,subject,body_html,is_active')
    .eq('key', templateKey)
    .maybeSingle();
  if (error || !data) return null;
  return data as EmailTemplateRow;
}

/**
 * Lampiran mentor: baris per-course (bila course_id diberikan) menang atas
 * default (course_id NULL) per nama file. Kembalikan daftar final.
 * Bila TIDAK ADA satu pun baris lampiran -> null (pengiriman dihentikan,
 * sesuai PDF: jangan kirim bila dokumen belum tersedia).
 */
async function fetchMentorAttachments(
  courseId: string | null,
): Promise<AttachmentRow[] | null> {
  const { data, error } = await serviceClient()
    .from('email_attachments')
    .select('id,template_key,course_id,file_path,file_name,file_size')
    .eq('template_key', 'welcome_mentor')
    .order('created_at', { ascending: true });
  if (error) throw new Error('gagal_membaca_lampiran');
  const rows = (data ?? []) as AttachmentRow[];
  if (rows.length === 0) return null;
  const byName = new Map<string, AttachmentRow>();
  for (const row of rows) {
    if (row.course_id === null) byName.set(row.file_name, row);
  }
  if (courseId) {
    for (const row of rows) {
      if (row.course_id === courseId) byName.set(row.file_name, row);
    }
  }
  return [...byName.values()];
}

interface PreparedAttachment {
  filename: string;
  content: Uint8Array;
}

async function downloadAttachments(
  rows: AttachmentRow[],
): Promise<PreparedAttachment[]> {
  const client = serviceClient();
  const out: PreparedAttachment[] = [];
  for (const row of rows) {
    if (!/\.pdf$/i.test(row.file_name)) {
      throw new Error(`lampiran_bukan_pdf:${row.file_name}`);
    }
    if (row.file_size != null && row.file_size > ATTACHMENT_MAX_BYTES) {
      throw new Error(`lampiran_terlalu_besar:${row.file_name}`);
    }
    const { data, error } = await client.storage
      .from('email-attachments')
      .download(row.file_path);
    if (error || !data) {
      throw new Error(`lampiran_tidak_ditemukan:${row.file_name}`);
    }
    const buf = new Uint8Array(await data.arrayBuffer());
    if (buf.length === 0 || buf.length > ATTACHMENT_MAX_BYTES) {
      throw new Error(`lampiran_tidak_valid:${row.file_name}`);
    }
    // Magic-byte PDF: %PDF
    if (!(buf[0] === 0x25 && buf[1] === 0x50 && buf[2] === 0x44 && buf[3] === 0x46)) {
      throw new Error(`lampiran_bukan_pdf:${row.file_name}`);
    }
    out.push({ filename: row.file_name, content: buf });
  }
  return out;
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

async function updateLog(
  logId: string,
  patch: Partial<EmailLogRow> & { attempts?: number },
): Promise<void> {
  await serviceClient()
    .from('email_logs')
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq('id', logId);
}

/**
 * Inti pengiriman satu baris log. Mengembalikan { status, providerMessageId?, error? }.
 * - Bila template tidak aktif -> 422 (tanpa mengubah status log).
 * - Bila lampiran mentor belum tersedia -> 422 + log 'failed'
 *   (error 'lampiran_belum_tersedia') + JANGAN kirim.
 * - Kirim maks 2 percobaan dalam satu pemanggilan (jeda 2 detik) untuk
 *   error yang bisa diulang; attempts dihitung lintas pemanggilan, maks 5.
 */
async function sendLogRow(
  row: EmailLogRow,
  courseId: string | null,
): Promise<{ status: EmailStatus; providerMessageId?: string; error?: string }> {
  const templateKey = row.template_key as EmailTemplateKey;
  const template = await fetchTemplate(templateKey);
  if (!template) {
    return { status: 'failed', error: 'template_tidak_ditemukan' };
  }
  if (!template.is_active) {
    return { status: 'failed', error: 'template_nonaktif' };
  }
  const { name, email } = await resolveRecipientName(row.user_id ?? '', row.recipient_email);
  if (!isValidEmail(email)) {
    return { status: 'failed', error: 'email_penerima_tidak_valid' };
  }
  const ctaUrl = templateKey === 'welcome_mentor'
    ? `${APP_URL}#/mentor`
    : `${APP_URL}#/login`;
  const { subject, bodyHtml } = applyTokens(template.subject, template.body_html, name, ctaUrl);

  let attachments: PreparedAttachment[] = [];
  if (templateKey === 'welcome_mentor') {
    let rows: AttachmentRow[] | null;
    try {
      rows = await fetchMentorAttachments(courseId);
    } catch {
      return { status: 'failed', error: 'gagal_membaca_lampiran' };
    }
    if (!rows || rows.length === 0) {
      return { status: 'failed', error: 'lampiran_belum_tersedia' };
    }
    const missing = MENTOR_ATTACHMENT_NAMES.filter(
      (n) => !rows.some((r) => r.file_name === n),
    );
    if (missing.length > 0) {
      return { status: 'failed', error: `lampiran_belum_tersedia:${missing.join(',')}` };
    }
    try {
      attachments = await downloadAttachments(rows);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'gagal_unduh_lampiran';
      return { status: 'failed', error: msg.startsWith('lampiran_') ? msg : 'gagal_unduh_lampiran' };
    }
  }

  const transport = createTransport();
  if (!transport) {
    return { status: 'failed', error: 'smtp_not_configured' };
  }

  const mail = {
    from: `"SINEVERSE" <${SMTP_USER}>`,
    to: email,
    subject,
    text: htmlToText(bodyHtml),
    html: wrapEmailHtml(subject, bodyHtml),
    attachments: attachments.map((a) => ({ filename: a.filename, content: a.content })),
  };

  let lastError: unknown = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const info = await transport.sendMail(mail);
      return { status: 'sent', providerMessageId: info.messageId ?? undefined };
    } catch (err) {
      lastError = err;
      if (!isRetryableSendError(err)) break;
      if (attempt === 0) await sleep(2000);
    }
  }
  const msg = lastError instanceof Error ? lastError.message : String(lastError);
  return { status: 'failed', error: msg.slice(0, 500) };
}

/** Antre (insert ON CONFLICT DO NOTHING) lalu kembalikan barisnya. */
async function ensureQueuedRow(
  userId: string,
  event: string,
  templateKey: EmailTemplateKey,
  recipientEmail: string,
): Promise<EmailLogRow | null> {
  const client = serviceClient();
  const { data: inserted } = await client
    .from('email_logs')
    .insert({
      user_id: userId,
      event,
      template_key: templateKey,
      recipient_email: recipientEmail,
      status: 'queued',
    })
    .select('id,user_id,event,template_key,recipient_email,status,provider_message_id,error,attempts')
    .maybeSingle();
  if (inserted) return inserted as EmailLogRow;
  const { data } = await client
    .from('email_logs')
    .select('id,user_id,event,template_key,recipient_email,status,provider_message_id,error,attempts')
    .eq('user_id', userId)
    .eq('event', event)
    .maybeSingle();
  return (data as EmailLogRow | null) ?? null;
}

/** Proses satu baris antrean sampai tuntas (kirim / tandai gagal). */
async function processRow(
  row: EmailLogRow,
  courseId: string | null,
): Promise<{ deduped: boolean; status: EmailStatus; providerMessageId?: string; error?: string }> {
  if (row.status === 'sent' || row.status === 'delivered') {
    return { deduped: true, status: row.status, providerMessageId: row.provider_message_id ?? undefined };
  }
  if (row.attempts >= MAX_ATTEMPTS) {
    await updateLog(row.id, { status: 'failed', error: 'batas_percobaan_tercapai' });
    return { deduped: false, status: 'failed', error: 'batas_percobaan_tercapai' };
  }
  await updateLog(row.id, { status: 'retrying', attempts: row.attempts + 1 });
  const result = await sendLogRow({ ...row, attempts: row.attempts + 1 }, courseId);
  if (result.status === 'sent') {
    await updateLog(row.id, {
      status: 'sent',
      provider_message_id: result.providerMessageId ?? null,
      error: null,
    });
    return { deduped: false, status: 'sent', providerMessageId: result.providerMessageId };
  }
  const nextStatus: EmailStatus =
    row.attempts + 1 >= MAX_ATTEMPTS ? 'failed' : 'retrying';
  await updateLog(row.id, { status: nextStatus, error: result.error ?? 'send_failed' });
  return { deduped: false, status: nextStatus, error: result.error ?? 'send_failed' };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return json({ error: 'bad_json' }, 400);
  }
  const mode = body.mode;
  if (typeof mode !== 'string') return json({ error: 'bad_input' }, 400);

  const queueSecretOk = QUEUE_SECRET !== '' &&
    req.headers.get('x-queue-secret') === QUEUE_SECRET;

  // --- Mode 'queue': proses satu baris antrean (pg_net atau resend admin).
  if (mode === 'queue') {
    const logId = body.log_id;
    if (typeof logId !== 'string' || !logId) return json({ error: 'bad_input' }, 400);
    let isAdmin = false;
    if (!queueSecretOk) {
      const caller = await callerFromToken(req);
      if (!caller) return json({ error: 'unauthorized' }, 401);
      isAdmin = await callerIsAdmin(caller.id);
      if (!isAdmin) return json({ error: 'forbidden' }, 403);
    }
    const { data, error } = await serviceClient()
      .from('email_logs')
      .select('id,user_id,event,template_key,recipient_email,status,provider_message_id,error,attempts')
      .eq('id', logId)
      .maybeSingle();
    if (error || !data) return json({ error: 'log_not_found' }, 404);
    const row = data as EmailLogRow;
    const courseId = typeof body.course_id === 'string' ? body.course_id : null;
    const result = await processRow(row, courseId);
    return json({ ok: true, log_id: row.id, ...result }, 200);
  }

  // --- Mode 'process-queued': admin memproses semua antrean tertunda.
  if (mode === 'process-queued') {
    const caller = await callerFromToken(req);
    if (!caller) return json({ error: 'unauthorized' }, 401);
    if (!(await callerIsAdmin(caller.id))) return json({ error: 'forbidden' }, 403);
    const { data } = await serviceClient()
      .from('email_logs')
      .select('id,user_id,event,template_key,recipient_email,status,provider_message_id,error,attempts')
      .in('status', ['queued', 'retrying'])
      .lt('attempts', MAX_ATTEMPTS)
      .order('created_at', { ascending: true })
      .limit(MAX_BATCH);
    const rows = (data ?? []) as EmailLogRow[];
    const results: { log_id: string; status: string; deduped: boolean }[] = [];
    for (const row of rows) {
      const courseId = typeof body.course_id === 'string' ? body.course_id : null;
      const r = await processRow(row, courseId);
      results.push({ log_id: row.id, status: r.status, deduped: r.deduped });
    }
    return json({ ok: true, processed: results.length, results }, 200);
  }

  // --- Mode 'test': admin kirim template ke alamat uji.
  if (mode === 'test') {
    const caller = await callerFromToken(req);
    if (!caller) return json({ error: 'unauthorized' }, 401);
    if (!(await callerIsAdmin(caller.id))) return json({ error: 'forbidden' }, 403);
    const templateKey = body.template_key as EmailTemplateKey;
    const to = body.to;
    if (
      templateKey !== 'welcome_student' &&
      templateKey !== 'welcome_mentor' &&
      templateKey !== 'mentor_rejected'
    ) {
      return json({ error: 'bad_input' }, 400);
    }
    if (typeof to !== 'string' || !isValidEmail(to)) {
      return json({ error: 'bad_input' }, 400);
    }
    const template = await fetchTemplate(templateKey);
    if (!template) return json({ error: 'template_not_found' }, 404);
    // Test memakai event terpisah ('test_<template>') + upsert, supaya
    // tidak memakai slot idempotency event asli.
    const event = `test_${templateKey}`;
    const client = serviceClient();
    const { data: upserted } = await client
      .from('email_logs')
      .upsert(
        {
          user_id: caller.id,
          event,
          template_key: templateKey,
          recipient_email: to,
          status: 'queued',
        },
        { onConflict: 'user_id,event' },
      )
      .select('id,user_id,event,template_key,recipient_email,status,provider_message_id,error,attempts')
      .maybeSingle();
    const row = (upserted as EmailLogRow | null) ??
      (await ensureQueuedRow(caller.id, event, templateKey, to));
    if (!row) return json({ error: 'log_failed' }, 500);
    // Test selalu mengirim ulang walau baris test sebelumnya 'sent'.
    await updateLog(row.id, { status: 'queued', attempts: 0 });
    const courseId = typeof body.course_id === 'string' ? body.course_id : null;
    const result = await processRow({ ...row, status: 'queued', attempts: 0 }, courseId);
    return json({
      ok: true,
      log_id: row.id,
      template_active: template.is_active,
      ...result,
    }, 200);
  }

  // --- Mode 'self': siswa memicu welcome email untuk dirinya sendiri
  // (fallback setelah verifikasi kode di RegisterPage).
  if (mode === 'self') {
    const caller = await callerFromToken(req);
    if (!caller) return json({ error: 'unauthorized' }, 401);
    if (body.event !== 'welcome_student') return json({ error: 'bad_input' }, 400);
    if (!caller.emailConfirmed) return json({ error: 'email_belum_terverifikasi' }, 403);
    const row = await ensureQueuedRow(caller.id, 'welcome_student', 'welcome_student', caller.email);
    if (!row) return json({ error: 'log_failed' }, 500);
    const result = await processRow(row, null);
    return json({ ok: true, log_id: row.id, ...result }, 200);
  }

  // --- Mode 'admin': admin memicu kirim untuk satu pengguna.
  if (mode === 'admin') {
    const caller = await callerFromToken(req);
    if (!caller) return json({ error: 'unauthorized' }, 401);
    if (!(await callerIsAdmin(caller.id))) return json({ error: 'forbidden' }, 403);
    const event = body.event as string;
    const userId = body.user_id as string;
    if (
      (event !== 'welcome_student' && event !== 'welcome_mentor' && event !== 'mentor_rejected') ||
      typeof userId !== 'string' ||
      !userId
    ) {
      return json({ error: 'bad_input' }, 400);
    }
    const templateKey = event as EmailTemplateKey;
    const template = await fetchTemplate(templateKey);
    if (!template) return json({ error: 'template_not_found' }, 404);
    if (!template.is_active) return json({ error: 'template_nonaktif' }, 422);
    const { email } = await resolveRecipientName(userId, '');
    if (!isValidEmail(email)) return json({ error: 'email_penerima_tidak_valid' }, 400);
    const row = await ensureQueuedRow(userId, event, templateKey, email);
    if (!row) return json({ error: 'log_failed' }, 500);
    const courseId = typeof body.course_id === 'string' ? body.course_id : null;
    const result = await processRow(row, courseId);
    return json({ ok: true, log_id: row.id, ...result }, 200);
  }

  return json({ error: 'bad_input' }, 400);
});
