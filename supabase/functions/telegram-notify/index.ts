// SINEVERSE — telegram-notify Edge Function (migrasi 175).
// Dipanggil trigger database via pg_net (header x-notify-secret, rahasia
// bersama migrasi 105). Mengirim satu baris antrean telegram_notifications
// ke grup internal Telegram. Secrets: TELEGRAM_BOT_TOKEN (diisi Founder
// dari BotFather, tidak pernah di kode), NOTIFY_SECRET.
// Bila token/chat_id belum diisi, baris kembali 'antre' agar terkirim
// nanti setelah konfigurasi lengkap. Idempotent lewat klaim status.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const NOTIFY_SECRET = Deno.env.get('NOTIFY_SECRET') ?? '';
const BOT_TOKEN = Deno.env.get('TELEGRAM_BOT_TOKEN') ?? '';

function json(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status, headers: { 'Content-Type': 'application/json' },
  });
}
function escapeHtml(v: string): string {
  return v.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

// Format rapi (migrasi 176): ikon + header, garis pemisah, baris detail
// terstruktur dari message, waktu WIB, baris Tindakan, tombol spesifik.
const EVENT_META: Record<string, { icon: string; action: string; button: string }> = {
  pendaftaran: { icon: '🎓', action: 'Admin memeriksa data pendaftar baru', button: 'Buka Data Pengguna' },
  daftar_tunggu: { icon: '⏳', action: 'Tidak ada tindakan segera, pantau jumlah pendaftar', button: 'Buka Daftar Tunggu' },
  tiket: { icon: '🛟', action: 'Admin membalas tiket bantuan ini', button: 'Buka Tiket Bantuan' },
  laporan: { icon: '🚩', action: 'Moderator meninjau laporan ini', button: 'Buka Moderasi' },
  tugas: { icon: '📝', action: 'Menunggu penilaian mentor', button: 'Buka Penilaian Tugas' },
  sertifikat: { icon: '🏆', action: 'Tidak ada tindakan, kabar baik untuk dibagikan', button: 'Buka Panel Admin' },
  ulasan: { icon: '⭐', action: 'Admin memilih ulasan untuk tampil di landing', button: 'Buka Ulasan Kursus' },
  uji: { icon: '✅', action: 'Tidak ada tindakan, ini hanya pengujian', button: 'Buka Pengaturan Telegram' },
};
function wibNow(): string {
  const parts = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta', weekday: 'long', day: 'numeric',
    month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date());
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  return `${get('weekday')}, ${get('day')} ${get('month')} ${get('year')}, ${get('hour')}.${get('minute')} WIB`;
}
function formatMessage(eventType: string, title: string, message: string): string {
  const meta = EVENT_META[eventType] ?? { icon: '🎬', action: 'Periksa di SINEVERSE', button: 'Buka di SINEVERSE' };
  return [
    `${meta.icon} <b>SINEVERSE — ${escapeHtml(title)}</b>`,
    '━━━━━━━━━━━━━━',
    escapeHtml(message),
    `🕐 Waktu: ${wibNow()}`,
    `⚡ Tindakan: ${escapeHtml(meta.action)}`,
  ].join('\n');
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ ok: false, error: 'method_not_allowed' }, 405);
  if (!NOTIFY_SECRET || req.headers.get('x-notify-secret') !== NOTIFY_SECRET) {
    return json({ ok: false, error: 'unauthorized' }, 401);
  }
  let body: Record<string, unknown>;
  try { body = (await req.json()) as Record<string, unknown>; }
  catch { return json({ ok: false, error: 'bad_json' }, 400); }
  const id = body.notification_id;
  if (typeof id !== 'string') return json({ ok: false, error: 'bad_input' }, 400);

  const db = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);
  const { data: claimed, error: claimError } = await db
    .from('telegram_notifications')
    .update({ status: 'mengirim' })
    .eq('id', id).eq('status', 'antre')
    .select('id, event_type, title, message, url_path');
  if (claimError) return json({ ok: false, error: 'db_error' }, 500);
  if (!claimed?.length) return json({ ok: true, skipped: 'already_handled' }, 200);
  const note = claimed[0] as { id: string; event_type: string; title: string; message: string; url_path: string };

  const { data: settings } = await db
    .from('telegram_notification_settings')
    .select('chat_id, enabled').eq('id', 1).maybeSingle();
  const chatId = (settings as { chat_id?: string | null } | null)?.chat_id?.trim();
  if (!BOT_TOKEN || !chatId) {
    await db.from('telegram_notifications')
      .update({ status: 'antre', error: !BOT_TOKEN ? 'telegram_token_missing' : 'telegram_chat_id_missing' })
      .eq('id', note.id);
    return json({ ok: false, error: 'telegram_not_configured' }, 422);
  }

  const url = 'https://sineverse.online/#' + (note.url_path.startsWith('/') ? note.url_path : '/' + note.url_path);
  try {
    const res = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: formatMessage(note.event_type, note.title, note.message),
        parse_mode: 'HTML',
        reply_markup: { inline_keyboard: [[{
          text: (EVENT_META[note.event_type]?.button ?? 'Buka di SINEVERSE'), url,
        }]] },
      }),
    });
    const payload = await res.json().catch(() => ({})) as { ok?: boolean; description?: string };
    if (!res.ok || !payload.ok) {
      await db.from('telegram_notifications')
        .update({ status: 'gagal', error: ('telegram_' + res.status + ': ' + (payload.description ?? '')).slice(0, 500) })
        .eq('id', note.id);
      return json({ ok: false, error: 'telegram_send_failed' }, 502);
    }
    await db.from('telegram_notifications')
      .update({ status: 'terkirim', error: null, sent_at: new Date().toISOString() })
      .eq('id', note.id);
    return json({ ok: true }, 200);
  } catch (e) {
    await db.from('telegram_notifications')
      .update({ status: 'gagal', error: String(e).slice(0, 500) })
      .eq('id', note.id);
    return json({ ok: false, error: 'telegram_send_failed' }, 502);
  }
});
