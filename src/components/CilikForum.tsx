// Forum Diskusi Sineas Cilik langsung di halaman pertemuan
// (keputusan Arif 21 Des 2026: tidak perlu pindah ke komunitas).
// Memakai tabel discussions yang sama dengan forum Sineas Muda.
// Perlindungan anak: tanggapan siswa SMP otomatis 'menunggu'
// (trigger 091), mentor membaca dulu, baru tampil ke teman lain
// (RLS 107). Tidak ada DM 1-1, nama tampil nama depan saja.
import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { fetchDiscussions, postDiscussion } from '../lib/supabase'
import type { Discussion } from '../lib/types'

function firstName(name: string | null | undefined): string {
  const clean = (name ?? '').trim()
  if (!clean) return 'Sineas Cilik'
  return clean.split(/\s+/)[0]
}

export default function CilikForum({
  lessonId,
  prompt,
  onMyCountChange,
}: {
  lessonId: string
  prompt: string
  /** Jumlah tanggapan+balasan sendiri; ceklis forum seperti Muda (>=2). */
  onMyCountChange?: (count: number) => void
}) {
  const { user, profile } = useAuth()
  const [rows, setRows] = useState<Discussion[] | null>(null)
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [replyTo, setReplyTo] = useState<string | null>(null)
  const [replyDraft, setReplyDraft] = useState('')

  const load = useCallback(async () => {
    try {
      const data = await fetchDiscussions(lessonId)
      setRows(data)
      onMyCountChange?.(data.filter((r) => r.user_id === user?.id).length)
    } catch {
      setError('Forum belum bisa dimuat. Coba lagi sebentar ya.')
    }
  }, [lessonId, user?.id])

  useEffect(() => {
    void load()
  }, [load])

  const send = async (parentId: string | null = null) => {
    const text = parentId ? replyDraft : draft
    if (!user || !text.trim() || sending) return
    setSending(true)
    setError(null)
    try {
      await postDiscussion(lessonId, user.id, text.trim(), parentId)
      if (parentId) { setReplyDraft(''); setReplyTo(null) } else setDraft('')
      setNotice(
        profile?.role === 'siswa'
          ? 'Terkirim! Mentor membaca dulu, setelah disetujui tanggapanmu tampil untuk teman-teman.'
          : 'Tanggapan terkirim.',
      )
      await load()
    } catch {
      setError('Belum terkirim. Periksa koneksimu lalu coba lagi.')
    } finally {
      setSending(false)
    }
  }

  const visible = (rows ?? []).filter(
    (r) => !r.parent_id && (r.moderation_status !== 'ditolak' || r.user_id === user?.id),
  )
  const repliesOf = (id: string) =>
    (rows ?? []).filter(
      (r) => r.parent_id === id && (r.moderation_status !== 'ditolak' || r.user_id === user?.id),
    )

  return (
    <div className="cilik-forum-card">
      <strong>💬 Forum Diskusi</strong>
      <p className="cilik-forum-prompt">{prompt}</p>
      <p className="cilik-forum-safe">
        Tulis dengan kata yang baik ya. Mentor membaca dulu sebelum
        tanggapanmu tampil untuk teman-teman. Jangan tulis alamat,
        nomor HP, atau nama sekolahmu.
      </p>

      {rows === null && !error && <p className="muted">Memuat tanggapan…</p>}
      {rows !== null && visible.length === 0 && (
        <p className="muted">Belum ada tanggapan. Jadilah yang pertama bercerita!</p>
      )}
      {visible.length > 0 && (
        <ul className="cilik-forum-list">
          {visible.map((r) => {
            const mine = r.user_id === user?.id
            const pending = r.moderation_status === 'menunggu'
            const rejected = r.moderation_status === 'ditolak'
            return (
              <li key={r.id} className="cilik-forum-item">
                <span className="cilik-forum-author">
                  {mine ? 'Kamu' : firstName(r.author?.name)}
                  {r.author?.role === 'mentor' && ' · Mentor'}
                  {pending && <em className="cilik-forum-badge">Menunggu dibaca mentor</em>}
                  {rejected && mine && (
                    <em className="cilik-forum-badge is-rejected">
                      Belum bisa tampil, coba tulis lagi dengan kata yang baik
                    </em>
                  )}
                </span>
                <p>{r.body}</p>
                {repliesOf(r.id).length > 0 && (
                  <ul className="cilik-forum-replies">
                    {repliesOf(r.id).map((rep) => (
                      <li key={rep.id} className="cilik-forum-item is-reply">
                        <span className="cilik-forum-author">
                          {rep.user_id === user?.id ? 'Kamu' : firstName(rep.author?.name)}
                          {rep.author?.role === 'mentor' && ' · Mentor'}
                          {rep.moderation_status === 'menunggu' && (
                            <em className="cilik-forum-badge">Menunggu dibaca mentor</em>
                          )}
                        </span>
                        <p>{rep.body}</p>
                      </li>
                    ))}
                  </ul>
                )}
                {user && replyTo !== r.id && (
                  <button type="button" className="cilik-forum-reply-btn" onClick={() => setReplyTo(r.id)}>
                    Balas
                  </button>
                )}
                {user && replyTo === r.id && (
                  <div className="cilik-forum-form">
                    <label htmlFor={`cilik-reply-${r.id}`}>Balasanmu</label>
                    <textarea
                      id={`cilik-reply-${r.id}`}
                      value={replyDraft}
                      onChange={(e) => setReplyDraft(e.target.value)}
                      rows={2}
                      maxLength={1000}
                      placeholder="Tulis balasan yang baik…"
                    />
                    <button
                      type="button"
                      className="cilik-big-btn"
                      disabled={!replyDraft.trim() || sending}
                      onClick={() => void send(r.id)}
                    >
                      {sending ? 'Mengirim…' : 'Kirim Balasan'}
                    </button>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}

      {user ? (
        <div className="cilik-forum-form">
          <label htmlFor={`cilik-forum-${lessonId}`}>Tanggapanmu</label>
          <textarea
            id={`cilik-forum-${lessonId}`}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={3}
            maxLength={1000}
            placeholder="Tulis ceritamu di sini…"
          />
          <button
            type="button"
            className="cilik-big-btn"
            disabled={!draft.trim() || sending}
            onClick={() => void send()}
          >
            {sending ? 'Mengirim…' : 'Kirim Tanggapan'}
          </button>
        </div>
      ) : (
        <p className="muted">Masuk dulu untuk ikut diskusi.</p>
      )}
      {notice && <p className="cilik-forum-notice">{notice}</p>}
      {error && <p className="cilik-forum-error">{error}</p>}
    </div>
  )
}
