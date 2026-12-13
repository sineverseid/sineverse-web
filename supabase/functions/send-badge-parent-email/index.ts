// SINEVERSE — send-badge-parent-email Edge Function (migrasi 111).
// Email kabar ke orang tua/wali saat siswa SMP meraih badge
// (keputusan Founder 13 Des 2026). Dipanggil HANYA oleh database
// lewat pg_net dengan header x-badge-queue-secret (rahasia bersama
// di Vault DB + secret fungsi BADGE_QUEUE_SECRET); verify_jwt tetap
// aktif dan pemanggil database mengirim kunci publishable seperti
// antrean welcome (migrasi 110).
// Antrean: baris email_logs template_key 'smp_badge_parent' status
// 'queued'/'retrying'; metadata berisi award_id, badge_label,
// course_title. Pengirim resmi admin@sineverse.online (SMTP_USER).
// Isi email hanya nama anak, nama badge, judul kursus, tanggal —
// tanpa tanggal lahir/alamat/telepon/nilai anak.
// Idempoten: baris hanya diklaim sekali per percobaan; status akhir
// 'sent'/'failed' + attempts tercatat, award diperbarui.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import nodemailer from 'npm:nodemailer@6.9.14';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const SMTP_HOST = Deno.env.get('SMTP_HOST') ?? 'smtp.gmail.com';
const SMTP_PORT = Number(Deno.env.get('SMTP_PORT') ?? '587');
const SMTP_USER = Deno.env.get('SMTP_USER') ?? '';
const SMTP_PASS = Deno.env.get('SMTP_PASS') ?? '';
const BADGE_QUEUE_SECRET = Deno.env.get('BADGE_QUEUE_SECRET') ?? '';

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
  if (!BADGE_QUEUE_SECRET || req.headers.get('x-badge-queue-secret') !== BADGE_QUEUE_SECRET) {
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
    .eq('template_key', 'smp_badge_parent')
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
  const badgeLabel = metadata.badge_label?.trim() || 'Badge SINEVERSE';
  const courseTitle = metadata.course_title?.trim() || 'Membuat Film Pertamaku';
  const awardId = metadata.award_id;

  const { data: profile } = await db
    .from('profiles')
    .select('name')
    .eq('id', log.user_id)
    .maybeSingle();
  const namaAnak = profile?.name?.trim() || 'Putra/putri Anda';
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
    if (awardId) {
      await db.from('smp_badge_awards')
        .update({ parent_email_status: 'gagal' })
        .eq('id', awardId);
    }
  }

  if (!SMTP_USER || !SMTP_PASS) {
    await markFailed('smtp_not_configured');
    return json({ ok: false, error: 'smtp_not_configured' }, 422);
  }

  const subject = `Kabar baik: ${namaAnak} meraih badge "${badgeLabel}" di SINEVERSE`;
  const textLines = [
    'Assalamualaikum Bapak/Ibu,',
    '',
    `Kabar baik dari SINEVERSE: ${namaAnak} baru saja meraih badge "${badgeLabel}" ` +
      `di kursus ${courseTitle} pada ${tanggal}.`,
    '',
    'Badge ini tanda anak Anda sudah menyelesaikan tahap belajar tersebut ' +
      'dengan mengumpulkan semua tugasnya. Di jalur SMP, penilaian memakai ' +
      'badge dan rubrik kualitatif, bukan nilai angka — jadi pencapaian ini ' +
      'murni hasil ketekunan anak Anda.',
    '',
    'Terima kasih sudah mendampingi anak Anda belajar film bersama SINEVERSE.',
    '',
    'Salam hangat,',
    'Tim SINEVERSE',
    'https://sineverse.online',
    '',
    'Email otomatis dari admin@sineverse.online. Data sensitif anak sengaja tidak disertakan.',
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
        `<div style="letter-spacing:2px;font-size:12px;color:#a3e6c4">SINEVERSE &middot; JALUR SMP</div>` +
        `<h2 style="margin:8px 0 0">Kabar baik untuk Bapak/Ibu</h2></div>` +
        `<div style="border:1px solid #dfe6ee;border-top:0;padding:20px 24px;border-radius:0 0 12px 12px">` +
        `<p>Assalamualaikum Bapak/Ibu,</p>` +
        `<p><strong>${escapeHtml(namaAnak)}</strong> baru saja meraih badge ` +
        `<strong>&ldquo;${escapeHtml(badgeLabel)}&rdquo;</strong> di kursus ` +
        `<strong>${escapeHtml(courseTitle)}</strong> pada ${escapeHtml(tanggal)}.</p>` +
        `<p>Badge ini tanda anak Anda sudah menyelesaikan tahap belajar tersebut ` +
        `dengan mengumpulkan semua tugasnya. Di jalur SMP, penilaian memakai badge ` +
        `dan rubrik kualitatif, bukan nilai angka &mdash; jadi pencapaian ini murni ` +
        `hasil ketekunan anak Anda.</p>` +
        `<p>Terima kasih sudah mendampingi anak Anda belajar film bersama SINEVERSE.</p>` +
        `<p>Salam hangat,<br><strong>Tim SINEVERSE</strong><br>` +
        `<a href="https://sineverse.online" style="color:#16865e">sineverse.online</a></p>` +
        `<p style="color:#5b6b7f;font-size:13px">Email otomatis dari admin@sineverse.online. ` +
        `Data sensitif anak sengaja tidak disertakan.</p></div></div>`,
    });
    await db.from('email_logs').update({
      status: 'sent',
      attempts: (log.attempts ?? 0) + 1,
      provider_message_id: info.messageId ?? null,
      error: null,
      updated_at: new Date().toISOString(),
    }).eq('id', log.id);
    if (awardId) {
      await db.from('smp_badge_awards').update({
        parent_email_status: 'terkirim',
        parent_email_sent_at: new Date().toISOString(),
      }).eq('id', awardId);
    }
    return json({ ok: true }, 200);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    await markFailed(msg);
    return json({ ok: false, error: 'send_failed' }, 500);
  }
});
