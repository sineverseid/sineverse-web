// SINEVERSE — Notifikasi Telegram grup internal (migrasi 175).
// Founder mengatur chat_id grup + saklar event + notif uji (213);
// Admin lihat saja, termasuk tidak bisa memicu notif uji.
// Token bot tidak pernah lewat halaman ini: secret Edge Function.
import { useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import PageHeader from '../components/PageHeader'
import { supabase } from '../lib/supabase'
import { friendlyError } from '../lib/friendlyError'

const EVENTS: [string, string][] = [
  ['pendaftaran', 'Siswa / mentor baru daftar'],
  ['daftar_tunggu', 'Daftar tunggu masuk'],
  ['tiket', 'Tiket bantuan masuk'],
  ['laporan', 'Laporan moderasi masuk'],
  ['tugas', 'Tugas terkumpul'],
  ['sertifikat', 'Sertifikat terbit / selesai kursus'],
  ['ulasan', 'Ulasan kursus masuk'],
]

interface Settings { chat_id: string | null; enabled: boolean; events: Record<string, boolean> }
interface LogRow { id: string; event_type: string; title: string; status: string; error: string | null; created_at: string }

export default function TelegramSettingsPage() {
  const { profile } = useAuth()
  const isFounder = profile?.role === 'founder'
  const [settings, setSettings] = useState<Settings | null>(null)
  const [chatId, setChatId] = useState('')
  const [logs, setLogs] = useState<LogRow[]>([])
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function load() {
    const [s, l] = await Promise.all([
      supabase.from('telegram_notification_settings').select('chat_id, enabled, events').eq('id', 1).maybeSingle(),
      supabase.from('telegram_notifications').select('id, event_type, title, status, error, created_at').order('created_at', { ascending: false }).limit(10),
    ])
    if (s.error) throw s.error
    const row = (s.data ?? { chat_id: null, enabled: true, events: {} }) as Settings
    setSettings(row)
    setChatId(row.chat_id ?? '')
    setLogs((l.data ?? []) as LogRow[])
  }

  useEffect(() => {
    load().catch((e) => setError(friendlyError(e, 'Pengaturan Telegram gagal dimuat.')))
  }, [])

  async function save(next: Partial<Settings>) {
    if (!settings || busy) return
    setBusy(true); setMsg(null); setError(null)
    const merged = { ...settings, ...next }
    const { data: rows, error: err } = await supabase
      .from('telegram_notification_settings')
      .update({ chat_id: merged.chat_id, enabled: merged.enabled, events: merged.events, updated_at: new Date().toISOString(), updated_by: profile?.id ?? null })
      .eq('id', 1)
      .select('id')
    setBusy(false)
    if (err) { setError(friendlyError(err, 'Gagal menyimpan.')); return }
    if (!rows || rows.length === 0) { setError('Tidak tersimpan. Hanya Founder yang bisa mengubah pengaturan Telegram.'); return }
    setSettings(merged)
    setMsg('Tersimpan.')
  }

  async function test() {
    setBusy(true); setMsg(null); setError(null)
    const { error: err } = await supabase.rpc('telegram_test_notification')
    setBusy(false)
    if (err) { setError(friendlyError(err, 'Notif uji gagal dibuat.')); return }
    setMsg('Notif uji masuk antrean. Cek grup Telegram; bila belum masuk, token bot/chat_id belum lengkap.')
    load().catch(() => undefined)
  }

  if (profile?.role !== 'founder' && profile?.role !== 'admin') {
    return <div className="page"><h1>Notifikasi Telegram</h1><p className="empty">Halaman ini hanya untuk Founder/Admin.</p></div>
  }
  return (
    <div className="page">
      <PageHeader icon="bell" title="Notifikasi Telegram" subtitle="Satu grup internal Founder, Admin, dan Mentor." />
      {error && <p className="form-error">{error}</p>}
      {msg && <p className="muted">{msg}</p>}
      <section className="section">
        <div className="dash-section-head"><h2>Grup Tujuan</h2></div>
        <p className="muted">Masukkan bot SINEVERSE ke grup internal, lalu isi chat_id grup di sini (angka negatif, contoh -1001234567890).</p>
        <label>
          Chat ID grup
          <input value={chatId} onChange={(e) => setChatId(e.target.value)} disabled={!isFounder || busy}
            placeholder="-100..." inputMode="numeric" style={{ display: 'block', width: '100%', marginTop: 6 }} />
        </label>
        {isFounder && (
          <button type="button" className="btn btn-primary" disabled={busy || !settings}
            onClick={() => void save({ chat_id: chatId.trim() || null })} style={{ marginTop: 10 }}>
            Simpan Chat ID
          </button>
        )}
      </section>
      <section className="section">
        <div className="dash-section-head"><h2>Jenis Notifikasi</h2></div>
        <ul className="profile-menu">
          <li className="profile-menu-item">
            <span>Semua notifikasi Telegram</span>
            <input type="checkbox" checked={settings?.enabled ?? true} disabled={!isFounder || busy || !settings}
              onChange={(e) => void save({ enabled: e.target.checked })} style={{ marginLeft: 'auto' }} />
          </li>
          {EVENTS.map(([key, label]) => (
            <li key={key} className="profile-menu-item">
              <span>{label}</span>
              <input type="checkbox" checked={settings?.events?.[key] !== false}
                disabled={!isFounder || busy || !settings}
                onChange={(e) => settings && void save({ events: { ...settings.events, [key]: e.target.checked } })}
                style={{ marginLeft: 'auto' }} />
            </li>
          ))}
        </ul>
        {isFounder ? (
          <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => void test()} style={{ marginTop: 12 }}>
            Kirim Notif Uji
          </button>
        ) : (
          <p className="muted" style={{ marginTop: 12 }}>Notif uji hanya bisa dikirim Founder. Admin hanya memantau pengaturan ini.</p>
        )}
      </section>
      <section className="section">
        <div className="dash-section-head"><h2>Status Terakhir</h2></div>
        {logs.length === 0 ? <p className="muted">Belum ada notifikasi.</p> : (
          <ul className="profile-menu">
            {logs.map((l) => (
              <li key={l.id} className="profile-menu-item">
                <span>{l.title}
                  <span className="muted" style={{ display: 'block', fontSize: '0.85rem' }}>
                    {new Date(l.created_at).toLocaleString('id-ID')} · {l.status}{l.error ? ` · ${l.error}` : ''}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
