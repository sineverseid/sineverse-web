// SINEVERSE — notify-new-registration Edge Function (migrasi 105).
// Email ke admin setiap ada pendaftaran siswa/mentor baru (perintah
// Founder 12 Des 2026). Dipanggil HANYA oleh trigger database lewat
// pg_net dengan header x-notify-secret (rahasia bersama di Vault DB +
// secret fungsi NOTIFY_SECRET); verify_jwt dimatikan karena pemanggil
// adalah database, bukan pengguna. Isi email: nama, peran, jenjang,
// sekolah, waktu daftar — tanpa tanggal lahir/alamat/telepon anak.
// Idempoten: baris antrean registration_notifications hanya dikirim
// sekali (klaim status 'antre' -> 'mengirim' -> 'terkirim'/'gagal').
// Secrets SMTP sama seperti send-parent-consent-email.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import nodemailer from 'npm:nodemailer@6.9.14';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const SMTP_HOST = Deno.env.get('SMTP_HOST') ?? 'smtp.gmail.com';
const SMTP_PORT = Number(Deno.env.get('SMTP_PORT') ?? '587');
const SMTP_USER = Deno.env.get('SMTP_USER') ?? '';
const SMTP_PASS = Deno.env.get('SMTP_PASS') ?? '';
const NOTIFY_SECRET = Deno.env.get('NOTIFY_SECRET') ?? '';
const ADMIN_EMAIL = Deno.env.get('ADMIN_NOTIFY_EMAIL') ?? 'sineverse.id@gmail.com';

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
  if (!NOTIFY_SECRET || req.headers.get('x-notify-secret') !== NOTIFY_SECRET) {
    return json({ ok: false, error: 'unauthorized' }, 401);
  }
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return json({ ok: false, error: 'bad_json' }, 400);
  }
  const notificationId = body.notification_id;
  if (typeof notificationId !== 'string') {
    return json({ ok: false, error: 'bad_input' }, 400);
  }

  const db = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);
  // Klaim baris antrean: hanya satu pengiriman per notifikasi.
  const { data: claimed, error: claimError } = await db
    .from('registration_notifications')
    .update({ status: 'mengirim' })
    .eq('id', notificationId)
    .eq('status', 'antre')
    .select('id, profile_id, kind, created_at');
  if (claimError) return json({ ok: false, error: 'db_error' }, 500);
  if (!claimed || claimed.length === 0) {
    return json({ ok: true, skipped: 'already_handled' }, 200);
  }
  const note = claimed[0] as {
    id: string;
    profile_id: string;
    kind: string;
    created_at: string;
  };

  const { data: profile } = await db
    .from('profiles')
    .select('name, role, jenjang, school, kelas, created_at')
    .eq('id', note.profile_id)
    .maybeSingle();
  const p = (profile ?? {}) as Record<string, string | null>;
  const nama = p.name?.trim() || '(tanpa nama)';
  const peran = note.kind === 'mentor' ? 'Mentor (lamaran baru)' : 'Siswa';
  const jenjang = p.jenjang ? p.jenjang.toUpperCase() : '—';
  const sekolah = p.school?.trim() || '—';
  const waktu = new Date(note.created_at).toLocaleString('id-ID', {
    timeZone: 'Asia/Jakarta',
    dateStyle: 'full',
    timeStyle: 'short',
  });

  if (!SMTP_USER || !SMTP_PASS) {
    await db.from('registration_notifications')
      .update({ status: 'gagal', error: 'smtp_not_configured' })
      .eq('id', note.id);
    return json({ ok: false, error: 'smtp_not_configured' }, 422);
  }

  const subject = `[SINEVERSE] Pendaftaran baru: ${peran} — ${nama}`;
  const lines = [
    'Ada pendaftaran baru di SINEVERSE.',
    '',
    `Nama: ${nama}`,
    `Peran: ${peran}`,
    `Jenjang: ${jenjang}`,
    `Sekolah: ${sekolah}`,
    `Waktu daftar: ${waktu} WIB`,
    '',
    'Lihat di panel admin: https://sineverse.online/#/admin',
    '',
    'Email otomatis SINEVERSE. Data sensitif anak (tanggal lahir, alamat, telepon) sengaja tidak disertakan.',
  ];
  const transport = nodemailer.createTransport({
    host: SMTP_HOST,
    port: SMTP_PORT,
    secure: SMTP_PORT === 465,
    requireTLS: SMTP_PORT === 587,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });
  try {
    await transport.sendMail({
      from: `"SINEVERSE" <${SMTP_USER}>`,
      to: ADMIN_EMAIL,
      subject,
      text: lines.join('\n'),
      html: `<div style="font-family:Arial,sans-serif;color:#172438"><h2>Pendaftaran baru di SINEVERSE</h2><table cellpadding="6">` +
        [['Nama', nama], ['Peran', peran], ['Jenjang', jenjang], ['Sekolah', sekolah], ['Waktu daftar', `${waktu} WIB`]]
          .map(([k, v]) => `<tr><td><strong>${escapeHtml(k)}</strong></td><td>${escapeHtml(v)}</td></tr>`)
          .join('') +
        `</table><p>Lihat di <a href="https://sineverse.online/#/admin">panel admin</a>.</p>` +
        `<p style="color:#5b6b7f;font-size:13px">Data sensitif anak sengaja tidak disertakan.</p></div>`,
    });
    await db.from('registration_notifications')
      .update({ status: 'terkirim', sent_at: new Date().toISOString(), error: null })
      .eq('id', note.id);
    return json({ ok: true }, 200);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    await db.from('registration_notifications')
      .update({ status: 'gagal', error: msg.slice(0, 500) })
      .eq('id', note.id);
    return json({ ok: false, error: 'send_failed' }, 500);
  }
});
