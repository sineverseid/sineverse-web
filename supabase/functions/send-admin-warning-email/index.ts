// SINEVERSE — send-admin-warning-email Edge Function (migrasi 129).
// Email teguran admin ke mentor/siswa. Dipanggil HANYA oleh database
// lewat pg_net dengan header x-warning-queue-secret (rahasia bersama
// di Vault DB + secret fungsi WARNING_QUEUE_SECRET); verify_jwt tetap
// aktif dan pemanggil database mengirim kunci publishable seperti
// antrean welcome/badge (migrasi 110/111).
// Antrean: baris email_logs template_key 'admin_warning' status
// 'queued'/'retrying'; metadata berisi warning_id, title, body, name,
// admin_name. Pengirim resmi admin@sineverse.online (SMTP_USER).
// Idempoten: baris hanya diklaim sekali per percobaan; status akhir
// 'sent'/'failed' + attempts tercatat.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import nodemailer from 'npm:nodemailer@6.9.14';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const SMTP_HOST = Deno.env.get('SMTP_HOST') ?? 'smtp.gmail.com';
const SMTP_PORT = Number(Deno.env.get('SMTP_PORT') ?? '587');
const SMTP_USER = Deno.env.get('SMTP_USER') ?? '';
const SMTP_PASS = Deno.env.get('SMTP_PASS') ?? '';
const WARNING_QUEUE_SECRET = Deno.env.get('WARNING_QUEUE_SECRET') ?? '';

function json(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ ok: false, error: 'method_not_allowed' }, 405);
  if (!WARNING_QUEUE_SECRET || req.headers.get('x-warning-queue-secret') !== WARNING_QUEUE_SECRET) {
    return json({ ok: false, error: 'unauthorized' }, 401);
  }
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return json({ ok: false, error: 'bad_json' }, 400);
  }
  const logId = body.log_id;
  if (typeof logId !== 'string') {
    return json({ ok: false, error: 'bad_input' }, 400);
  }

  const db = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);
  const { data: log, error: logError } = await db
    .from('email_logs')
    .select('id, user_id, recipient_email, status, attempts, metadata')
    .eq('id', logId)
    .eq('template_key', 'admin_warning')
    .maybeSingle();
  if (logError) return json({ ok: false, error: 'db_error' }, 500);
  if (!log) return json({ ok: false, error: 'not_found' }, 404);
  if (log.status === 'sent' || log.status === 'delivered') {
    return json({ ok: true, skipped: 'already_sent' }, 200);
  }
  if ((log.attempts ?? 0) >= 5) {
    return json({ ok: true, skipped: 'attempts_exhausted' }, 200);
  }

  const metadata = (log.metadata ?? {}) as Record<string, string>;
  const title = metadata.title?.trim() || 'Teguran dari Admin SINEVERSE';
  const warningBody = metadata.body?.trim() || '';
  const nama = metadata.name?.trim() || 'Pengguna SINEVERSE';
  const adminName = metadata.admin_name?.trim() || 'Admin SINEVERSE';
  const tanggal = new Date().toLocaleDateString('id-ID', {
    timeZone: 'Asia/Jakarta',
    dateStyle: 'full',
  });

  async function markFailed(message: string) {
    await db.from('email_logs').update({
      status: (log.attempts ?? 0) + 1 >= 5 ? 'failed' : 'retrying',
      attempts: (log.attempts ?? 0) + 1,
      error: message.slice(0, 500),
      updated_at: new Date().toISOString(),
    }).eq('id', log.id);
  }

  if (!SMTP_USER || !SMTP_PASS) {
    await markFailed('smtp_not_configured');
    return json({ ok: false, error: 'smtp_not_configured' }, 422);
  }

  const subject = `Teguran dari Admin SINEVERSE: ${title}`;
  const textLines = [
    `Halo ${nama},`,
    '',
    `Anda menerima teguran dari ${adminName} (Admin SINEVERSE) pada ${tanggal}:`,
    '',
    title,
    '',
    warningBody,
    '',
    'Teguran ini juga tercatat di akun SINEVERSE Anda. Mohon diperhatikan ' +
      'dan ditindaklanjuti. Bila ada yang perlu diklarifikasi, balas email ini ' +
      'atau hubungi admin melalui platform.',
    '',
    'Salam,',
    'Tim SINEVERSE',
    'https://sineverse.online',
    '',
    'Email otomatis dari admin@sineverse.online.',
  ];
  const transport = nodemailer.createTransport({
    host: SMTP_HOST,
    port: SMTP_PORT,
    secure: SMTP_PORT === 465,
    requireTLS: SMTP_PORT === 587,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });
  try {
    const info = await transport.sendMail({
      from: `"SINEVERSE" <${SMTP_USER}>`,
      to: log.recipient_email,
      subject,
      text: textLines.join('\n'),
      html:
        `<div style="font-family:Arial,sans-serif;color:#172438;max-width:560px">` +
        `<div style="background:#172438;color:#f5f7fa;padding:20px 24px;border-radius:12px 12px 0 0">` +
        `<div style="letter-spacing:2px;font-size:12px;color:#a3e6c4">SINEVERSE &middot; TEGURAN ADMIN</div>` +
        `<h2 style="margin:8px 0 0">${escapeHtml(title)}</h2></div>` +
        `<div style="border:1px solid #dfe6ee;border-top:0;padding:20px 24px;border-radius:0 0 12px 12px">` +
        `<p>Halo ${escapeHtml(nama)},</p>` +
        `<p>Anda menerima teguran dari <strong>${escapeHtml(adminName)}</strong> ` +
        `(Admin SINEVERSE) pada ${escapeHtml(tanggal)}:</p>` +
        `<div style="border-left:4px solid #d97706;background:#fdf6ec;padding:12px 16px;margin:16px 0;white-space:pre-wrap">${escapeHtml(warningBody)}</div>` +
        `<p>Teguran ini juga tercatat di akun SINEVERSE Anda. Mohon diperhatikan ` +
        `dan ditindaklanjuti. Bila ada yang perlu diklarifikasi, balas email ini ` +
        `atau hubungi admin melalui platform.</p>` +
        `<p>Salam,<br><strong>Tim SINEVERSE</strong><br>` +
        `<a href="https://sineverse.online" style="color:#16865e">sineverse.online</a></p>` +
        `<p style="color:#5b6b7f;font-size:13px">Email otomatis dari admin@sineverse.online.</p></div></div>`,
    });
    await db.from('email_logs').update({
      status: 'sent',
      attempts: (log.attempts ?? 0) + 1,
      provider_message_id: info.messageId ?? null,
      error: null,
      updated_at: new Date().toISOString(),
    }).eq('id', log.id);
    return json({ ok: true }, 200);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    await markFailed(msg);
    return json({ ok: false, error: 'send_failed' }, 500);
  }
});
