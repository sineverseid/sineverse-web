// SINEVERSE — email konfirmasi daftar tunggu peluncuran (migrasi 131).
// Dipanggil database lewat pg_net dengan rahasia antrean yang sama seperti
// email teguran. Pengirim resmi admin@sineverse.online (SMTP_USER).
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import nodemailer from 'npm:nodemailer@6.9.14';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const SMTP_HOST = Deno.env.get('SMTP_HOST') ?? 'smtp.zoho.com';
const SMTP_PORT = Number(Deno.env.get('SMTP_PORT') ?? '465');
const SMTP_USER = Deno.env.get('SMTP_USER') ?? '';
const SMTP_PASS = Deno.env.get('SMTP_PASS') ?? '';
const QUEUE_SECRET = Deno.env.get('WARNING_QUEUE_SECRET') ?? '';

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
  if (!QUEUE_SECRET || req.headers.get('x-warning-queue-secret') !== QUEUE_SECRET) {
    return json({ ok: false, error: 'unauthorized' }, 401);
  }
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return json({ ok: false, error: 'bad_json' }, 400);
  }
  const logId = body.log_id;
  if (typeof logId !== 'string') return json({ ok: false, error: 'bad_input' }, 400);

  const db = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);
  const { data: log, error: logError } = await db
    .from('email_logs')
    .select('id, recipient_email, status, attempts, metadata')
    .eq('id', logId)
    .eq('template_key', 'launch_waitlist')
    .maybeSingle();
  if (logError) return json({ ok: false, error: 'db_error' }, 500);
  if (!log) return json({ ok: false, error: 'not_found' }, 404);
  if (log.status === 'sent' || log.status === 'delivered') {
    return json({ ok: true, skipped: 'already_sent' }, 200);
  }
  if ((log.attempts ?? 0) >= 5) return json({ ok: true, skipped: 'attempts_exhausted' }, 200);

  const metadata = (log.metadata ?? {}) as Record<string, string>;
  const nama = metadata.name?.trim() || 'Calon Sineas';
  const minat = metadata.interest_label?.trim() || 'SINEVERSE';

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

  const subject = 'Kamu masuk daftar tunggu peluncuran SINEVERSE';
  const text = [
    `Halo ${nama},`,
    '',
    `Terima kasih sudah masuk daftar tunggu peluncuran SINEVERSE untuk ${minat}.`,
    'Sesuatu yang seru sedang kami siapkan untuk pelajar Indonesia yang ingin belajar membuat film.',
    'Kami akan menghubungimu lewat email ini begitu pendaftaran dibuka.',
    '',
    'Sampai jumpa di adegan pertama.',
    '',
    'Salam,',
    'Tim SINEVERSE',
    'https://sineverse.online',
    '',
    'Email otomatis dari admin@sineverse.online.',
  ].join('\n');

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
      text,
      html:
        `<div style="font-family:Arial,sans-serif;color:#172438;max-width:560px">` +
        `<div style="background:#172438;color:#f5f7fa;padding:20px 24px;border-radius:12px 12px 0 0">` +
        `<div style="letter-spacing:2px;font-size:12px;color:#a3e6c4">SINEVERSE &middot; SEGERA MELUNCUR</div>` +
        `<h2 style="margin:8px 0 0">Kamu masuk daftar tunggu</h2></div>` +
        `<div style="border:1px solid #dfe6ee;border-top:0;padding:20px 24px;border-radius:0 0 12px 12px">` +
        `<p>Halo ${escapeHtml(nama)},</p>` +
        `<p>Terima kasih sudah masuk daftar tunggu peluncuran SINEVERSE untuk <strong>${escapeHtml(minat)}</strong>.</p>` +
        `<p>Sesuatu yang seru sedang kami siapkan untuk pelajar Indonesia yang ingin belajar membuat film. Kami akan menghubungimu lewat email ini begitu pendaftaran dibuka.</p>` +
        `<p>Sampai jumpa di adegan pertama.</p>` +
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
    await markFailed(err instanceof Error ? err.message : String(err));
    return json({ ok: false, error: 'send_failed' }, 500);
  }
});
