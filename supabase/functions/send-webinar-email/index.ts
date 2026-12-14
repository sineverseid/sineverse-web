// SINEVERSE — email webinar umum (migrasi 133).
// Jenis: registered, payment_confirmed, payment_rejected, join_link,
// certificate. Dipanggil database lewat pg_net dengan rahasia antrean yang
// sama seperti email daftar tunggu. Pengirim admin@sineverse.online.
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

function rupiah(value: number): string {
  return 'Rp' + Math.round(value).toLocaleString('id-ID');
}

function tanggalWib(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  }).format(d) + ' WIB';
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
    .eq('template_key', 'webinar')
    .maybeSingle();
  if (logError) return json({ ok: false, error: 'db_error' }, 500);
  if (!log) return json({ ok: false, error: 'not_found' }, 404);
  if (log.status === 'sent' || log.status === 'delivered') {
    return json({ ok: true, skipped: 'already_sent' }, 200);
  }
  if ((log.attempts ?? 0) >= 5) return json({ ok: true, skipped: 'attempts_exhausted' }, 200);

  const m = (log.metadata ?? {}) as Record<string, unknown>;
  const kind = String(m.kind ?? 'registered');
  const nama = String(m.name ?? '').trim() || 'Peserta Webinar';
  const judul = String(m.webinar_title ?? 'Webinar SINEVERSE');
  const pembicara = String(m.speaker ?? '').trim();
  const jadwal = m.starts_at ? tanggalWib(String(m.starts_at)) : '';
  const amount = Number(m.amount_idr ?? 0);
  const instructions = String(m.payment_instructions ?? '').trim();
  const joinUrl = String(m.join_url ?? '').trim();
  const serial = String(m.certificate_serial ?? '').trim();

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

  const infoLines = [
    `Webinar: ${judul}`,
    pembicara ? `Pembicara: ${pembicara}` : '',
    jadwal ? `Jadwal: ${jadwal}` : '',
  ].filter(Boolean);

  let subject = `Pendaftaran webinar diterima: ${judul}`;
  let paragraphs: string[] = [];
  if (kind === 'registered') {
    paragraphs = amount > 0
      ? [
          'Pendaftaranmu sudah kami terima. Status pembayaran: menunggu konfirmasi admin.',
          `Total yang perlu dibayar: ${rupiah(amount)}.`,
          instructions ? `Instruksi pembayaran:\n${instructions}` : '',
          'Setelah membayar, balas email ini dengan bukti transfer agar admin dapat mengonfirmasi. Tautan masuk webinar akan dikirim admin lewat email setelah pembayaran terkonfirmasi.',
        ]
      : [
          'Pendaftaranmu sudah kami terima. Webinar ini gratis dan tempatmu sudah terkonfirmasi.',
          'Tautan masuk webinar akan dikirim admin lewat email sebelum acara dimulai.',
        ];
  } else if (kind === 'payment_confirmed') {
    subject = `Pembayaran terkonfirmasi: ${judul}`;
    paragraphs = [
      'Pembayaranmu sudah dikonfirmasi admin. Tempatmu di webinar ini aman.',
      'Tautan masuk akan dikirim admin lewat email terpisah sebelum acara dimulai.',
    ];
  } else if (kind === 'payment_rejected') {
    subject = `Pembayaran belum dapat dikonfirmasi: ${judul}`;
    paragraphs = [
      'Maaf, pembayaranmu belum dapat kami konfirmasi.',
      'Balas email ini dengan bukti transfer yang jelas, atau hubungi admin@sineverse.online agar kami bantu periksa.',
    ];
  } else if (kind === 'join_link') {
    subject = `Tautan masuk webinar: ${judul}`;
    paragraphs = [
      'Berikut tautan masuk webinar. Mohon tidak membagikan tautan ini kepada orang lain.',
      joinUrl,
      'Sampai jumpa di webinar.',
    ];
  } else if (kind === 'certificate') {
    subject = `Sertifikat acara webinar: ${judul}`;
    paragraphs = [
      'Terima kasih sudah hadir. Sertifikat acaramu sudah terbit.',
      serial ? `Nomor sertifikat: ${serial}` : '',
      'Cek keaslian dan unduh sertifikat di https://sineverse.online/#/sertifikat/verifikasi dengan memasukkan nomor sertifikat di atas.',
    ];
  }
  paragraphs = paragraphs.filter(Boolean);

  const text = [
    `Halo ${nama},`,
    '',
    ...infoLines,
    '',
    ...paragraphs.flatMap((p) => [p, '']),
    'Salam,',
    'Tim SINEVERSE',
    'https://sineverse.online',
    '',
    'Email otomatis dari admin@sineverse.online.',
  ].join('\n');

  const htmlParagraphs = paragraphs
    .map((p) => {
      if (kind === 'join_link' && p === joinUrl) {
        return `<p><a href="${escapeHtml(p)}" style="display:inline-block;background:#16865e;color:#ffffff;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:bold">Masuk Webinar</a></p><p style="word-break:break-all;color:#5b6b7f;font-size:13px">${escapeHtml(p)}</p>`;
      }
      return `<p>${escapeHtml(p).replaceAll('\n', '<br>')}</p>`;
    })
    .join('');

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
        `<div style="letter-spacing:2px;font-size:12px;color:#a3e6c4">SINEVERSE &middot; WEBINAR UMUM</div>` +
        `<h2 style="margin:8px 0 0">${escapeHtml(judul)}</h2></div>` +
        `<div style="border:1px solid #dfe6ee;border-top:0;padding:20px 24px;border-radius:0 0 12px 12px">` +
        `<p>Halo ${escapeHtml(nama)},</p>` +
        (pembicara ? `<p style="margin:0">Pembicara: <strong>${escapeHtml(pembicara)}</strong></p>` : '') +
        (jadwal ? `<p style="margin:4px 0 12px">Jadwal: <strong>${escapeHtml(jadwal)}</strong></p>` : '') +
        htmlParagraphs +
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
