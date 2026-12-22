// Forum Diskusi Sineas Cilik langsung di halaman pertemuan, sama
// seperti Sineas Muda (Arif 21 Des 2026): tanggapan dan balasan bisa
// menambah file/gambar dan LANGSUNG tampil setelah dikirim, tanpa
// menunggu persetujuan mentor (migrasi 196 mencabut pra-moderasi
// discussions; komunitas pelajar SMP tetap pra-moderasi).
// Pengaman tanpa menahan tampil: peringatan data pribadi, nama depan
// saja, tombol Laporkan, mentor/admin bisa menyembunyikan tanggapan
// yang melanggar setelah tampil. Tidak ada DM 1-1.
import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { fetchDiscussionAttachments, fetchDiscussions, postDiscussion } from '../lib/supabase'
import {
  formatAttachmentSize,
  isImageAttachment,
  uploadDiscussionAttachment,
  validateDiscussionFile,
} from '../lib/discussionAttachments'
import { reportContent } from '../lib/moderation'
import { moderateSmpContent } from '../lib/childSafety'
import type { Discussion, DiscussionAttachment } from '../lib/types'

/** Preview gambar yang dipilih, sebelum tanggapan dikirim. */
function DraftPreview({ file }: { file: File }) {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    if (!file.type.startsWith('image/')) { setUrl(null); return }
    const objectUrl = URL.createObjectURL(file)
    setUrl(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [file])
  return (
    <>
      {url && <img className="cilik-forum-img" src={url} alt={file.name} />}
      <p className="muted">📎 {file.name}</p>
    </>
  )
}

function firstName(name: string | null | undefined): string {
  const clean = (name ?? '').trim()
  if (!clean) return 'Sineas Cilik'
  return clean.split(/\s+/)[0]
}

export default function CilikForum({
  lessonId, prompt, onMyCountChange,
}: {
  lessonId: string
  prompt: string
  onMyCountChange?: (count: number) => void
}) {
  const { user, profile } = useAuth()
  const [rows, setRows] = useState<Discussion[] | null>(null)
  const [attachments, setAttachments] = useState<Record<string, DiscussionAttachment[]>>({})
  const [draft, setDraft] = useState('')
  const [draftFile, setDraftFile] = useState<File | null>(null)
  const [sending, setSending] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [replyTo, setReplyTo] = useState<string | null>(null)
  const [replyDraft, setReplyDraft] = useState('')
  const [replyFile, setReplyFile] = useState<File | null>(null)
  // Founder hanya memantau; moderator forum = mentor pengampu/admin (213).
  const isStaff = profile?.role === 'mentor' || profile?.role === 'admin'

  const load = useCallback(async () => {
    try {
      const data = await fetchDiscussions(lessonId)
      setRows(data)
      onMyCountChange?.(data.filter(
        (r) => r.user_id === user?.id && r.moderation_status !== 'ditolak',
      ).length)
      const atts = await fetchDiscussionAttachments(data.map((r) => r.id)).catch(() => [])
      const map: Record<string, DiscussionAttachment[]> = {}
      for (const a of atts) (map[a.discussion_id] ??= []).push(a)
      setAttachments(map)
    } catch {
      setError('Forum belum bisa dimuat. Coba lagi sebentar ya.')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lessonId, user?.id])

  useEffect(() => { void load() }, [load])

  const send = async (parentId: string | null = null) => {
    const text = parentId ? replyDraft : draft
    const file = parentId ? replyFile : draftFile
    if (!user || (!text.trim() && !file) || sending) return
    if (file) {
      const problem = await validateDiscussionFile(file)
      if (problem) { setError(problem); return }
    }
    setSending(true); setError(null)
    try {
      const posted = await postDiscussion(
        lessonId, user.id, text.trim() || '📎 Lampiran', parentId,
      )
      if (file && posted?.id) {
        await uploadDiscussionAttachment(file, lessonId, user.id, posted.id)
      }
      if (parentId) { setReplyDraft(''); setReplyFile(null); setReplyTo(null) }
      else { setDraft(''); setDraftFile(null) }
      setNotice('Terkirim!')
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Belum terkirim. Periksa koneksimu lalu coba lagi.')
    } finally { setSending(false) }
  }

  const report = async (id: string) => {
    try {
      await reportContent('discussion', id, 'Dilaporkan dari Forum Diskusi Sineas Cilik')
      setNotice('Laporan terkirim ke mentor.')
    } catch {
      setError('Laporan belum terkirim. Coba lagi ya.')
    }
  }

  const hide = async (id: string, unhide = false) => {
    try {
      await moderateSmpContent(
        'discussion', id, unhide ? 'setujui' : 'tolak',
        unhide ? 'Ditampilkan kembali mentor/admin' : 'Disembunyikan mentor/admin dari forum pertemuan',
      )
      setNotice(unhide ? 'Tanggapan ditampilkan kembali.' : 'Tanggapan disembunyikan dari siswa lain.')
      await load()
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : 'Belum bisa diubah. Coba lagi.')
    }
  }

  const visible = (rows ?? []).filter(
    (r) => !r.parent_id && (r.moderation_status !== 'ditolak' || r.user_id === user?.id || isStaff),
  )
  const repliesOf = (id: string) => (rows ?? []).filter(
    (r) => r.parent_id === id && (r.moderation_status !== 'ditolak' || r.user_id === user?.id || isStaff),
  )

  const renderAttachments = (id: string) => (
    <>
      {(attachments[id] ?? []).map((a) => (
        isImageAttachment(a.mime_type) && a.url ? (
          <img key={a.id} className="cilik-forum-img" src={a.url} alt={a.file_name} loading="lazy" />
        ) : (
          <p key={a.id}>
            {a.url
              ? <a href={a.url} target="_blank" rel="noreferrer">📎 {a.file_name}</a>
              : <>📎 {a.file_name}</>}
            {a.size_bytes ? ` (${formatAttachmentSize(a.size_bytes)})` : ''}
          </p>
        )
      ))}
    </>
  )

  const renderItem = (r: Discussion, isReply = false) => {
    const mine = r.user_id === user?.id
    const rejected = r.moderation_status === 'ditolak'
    return (
      <li key={r.id} className={`cilik-forum-item${isReply ? ' is-reply' : ''}`}>
        <span className="cilik-forum-author">
          {mine ? 'Kamu' : firstName(r.author?.name)}
          {r.author?.role === 'mentor' && ' · Mentor'}
          {rejected && <em className="cilik-forum-badge is-rejected">Disembunyikan mentor</em>}
        </span>
        <p>{r.body}</p>
        {renderAttachments(r.id)}
        <span className="cilik-forum-actions">
          {!isReply && user && replyTo !== r.id && (
            <button type="button" className="cilik-forum-reply-btn" onClick={() => setReplyTo(r.id)}>Balas</button>
          )}
          {user && !mine && (
            <button type="button" className="cilik-forum-reply-btn" onClick={() => void report(r.id)}>Laporkan</button>
          )}
          {isStaff && (
            <button type="button" className="cilik-forum-reply-btn" onClick={() => void hide(r.id, rejected)}>
              {rejected ? 'Tampilkan Kembali' : 'Sembunyikan'}
            </button>
          )}
        </span>
        {!isReply && repliesOf(r.id).length > 0 && (
          <ul className="cilik-forum-replies">
            {repliesOf(r.id).map((rep) => renderItem(rep, true))}
          </ul>
        )}
        {!isReply && user && replyTo === r.id && (
          <div className="cilik-forum-form">
            <label htmlFor={`cilik-reply-${r.id}`}>Balasanmu</label>
            <textarea id={`cilik-reply-${r.id}`} value={replyDraft}
              onChange={(e) => setReplyDraft(e.target.value)} rows={2} maxLength={1000}
              placeholder="Tulis balasan yang baik…" />
            <label className="cilik-field">
              Tambah gambar/file
              <input type="file" onChange={(e) => setReplyFile(e.target.files?.[0] ?? null)} />
            </label>
            {replyFile && <DraftPreview file={replyFile} />}
            <button type="button" className="cilik-big-btn"
              disabled={(!replyDraft.trim() && !replyFile) || sending}
              onClick={() => void send(r.id)}>
              {sending ? 'Mengirim…' : 'Kirim Balasan'}
            </button>
          </div>
        )}
      </li>
    )
  }

  return (
    <div className="cilik-forum-card">
      <strong>💬 Forum Diskusi</strong>
      <p className="cilik-forum-prompt">{prompt}</p>
      <p className="cilik-forum-safe">
        Tanggapan langsung tampil. Jangan tulis alamat, nomor HP, atau nama sekolah.
      </p>
      {rows === null && !error && <p className="muted">Memuat tanggapan…</p>}
      {rows !== null && visible.length === 0 && (
        <p className="muted">Belum ada tanggapan.</p>
      )}
      {visible.length > 0 && (
        <ul className="cilik-forum-list">{visible.map((r) => renderItem(r))}</ul>
      )}
      {user ? (
        <div className="cilik-forum-form">
          <label htmlFor={`cilik-forum-${lessonId}`}>Tanggapanmu</label>
          <textarea id={`cilik-forum-${lessonId}`} value={draft}
            onChange={(e) => setDraft(e.target.value)} rows={3} maxLength={1000}
            placeholder="Tulis ceritamu di sini…" />
          <label className="cilik-field">
            Tambah gambar/file
            <input type="file" onChange={(e) => setDraftFile(e.target.files?.[0] ?? null)} />
          </label>
          {draftFile && <DraftPreview file={draftFile} />}
          <button type="button" className="cilik-big-btn"
            disabled={(!draft.trim() && !draftFile) || sending}
            onClick={() => void send()}>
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
