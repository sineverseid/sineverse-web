// Suara Siswa & Mentor (migrasi 149): survei kepuasan NPS bulanan,
// permintaan kelas, usulan fitur, dan voting. Data masuk otomatis ke
// menu Founder/Admin — tidak ada lagi ketik manual.
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import PageHeader from '../components/PageHeader'
import { useAuth } from '../context/AuthContext'
import {
  createFeatureRequest, listFeatureRequests, submitSatisfaction,
  toggleFeatureVote, type FeatureRequest,
} from '../lib/automation'
import { friendlyError } from '../lib/friendlyError'

export default function SuaraSiswaPage() {
  const { profile } = useAuth()
  const [score, setScore] = useState<number | null>(null)
  const [comment, setComment] = useState('')
  const [kind, setKind] = useState<'permintaan_kelas' | 'usulan_fitur'>('permintaan_kelas')
  const [title, setTitle] = useState('')
  const [detail, setDetail] = useState('')
  const [rows, setRows] = useState<FeatureRequest[]>([])
  const [msg, setMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    try { setRows(await listFeatureRequests()) }
    catch (e) { setMsg(friendlyError(e, 'Usulan gagal dimuat.')) }
  }, [])
  useEffect(() => { void load() }, [load])

  if (profile && !['siswa', 'mentor'].includes(profile.role)) {
    return (
      <div className="page">
        <h1>Suara Siswa &amp; Mentor</h1>
        <p className="empty">Halaman ini untuk siswa dan mentor. Hasilnya tampil otomatis di menu Founder dan Admin.</p>
      </div>
    )
  }

  async function sendSurvey(e: FormEvent) {
    e.preventDefault()
    if (score === null || busy) return
    setBusy(true); setMsg(null)
    try {
      await submitSatisfaction(score, comment)
      setMsg('Terima kasih, survei kepuasan bulan ini terkirim.')
      setComment('')
    } catch (err) { setMsg(friendlyError(err, 'Survei gagal dikirim.')) }
    finally { setBusy(false) }
  }

  async function sendRequest(e: FormEvent) {
    e.preventDefault()
    if (!title.trim() || busy) return
    setBusy(true); setMsg(null)
    try {
      await createFeatureRequest(kind, title, detail)
      setTitle(''); setDetail('')
      setMsg('Usulan terkirim. Teman-teman bisa memberi suara di bawah.')
      await load()
    } catch (err) { setMsg(friendlyError(err, 'Usulan gagal dikirim.')) }
    finally { setBusy(false) }
  }

  return (
    <div className="page">
      <PageHeader icon="message" title="Suara Siswa & Mentor"
        subtitle="Survei kepuasan bulanan, permintaan kelas, dan usulan fitur. Semua masuk otomatis ke pengelola SINEVERSE." />
      {msg && <p className="notice-box">{msg}</p>}

      <section className="section">
        <h2>Survei Kepuasan Bulan Ini</h2>
        <form className="form" onSubmit={sendSurvey}>
          <p>Seberapa besar kemungkinan kamu merekomendasikan SINEVERSE ke teman?</p>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {[0,1,2,3,4,5,6,7,8,9,10].map((n) => (
              <button key={n} type="button"
                className={score === n ? 'btn btn-primary btn-small' : 'btn btn-ghost btn-small'}
                onClick={() => setScore(n)} aria-pressed={score === n}>{n}</button>
            ))}
          </div>
          <label>Alasan / masukan (opsional)
            <textarea rows={3} value={comment} maxLength={1000}
              onChange={(e) => setComment(e.target.value)} />
          </label>
          <button type="submit" className="btn btn-primary" disabled={score === null || busy}>
            Kirim Survei
          </button>
        </form>
      </section>

      <section className="section">
        <h2>Permintaan Kelas &amp; Usulan Fitur</h2>
        <form className="form" onSubmit={sendRequest}>
          <label>Jenis
            <select value={kind} onChange={(e) => setKind(e.target.value as typeof kind)}>
              <option value="permintaan_kelas">Permintaan kelas baru</option>
              <option value="usulan_fitur">Usulan fitur</option>
            </select>
          </label>
          <label>Judul usulan
            <input value={title} required minLength={3} maxLength={160}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="mis. Kelas Animasi 2D untuk Pemula" />
          </label>
          <label>Penjelasan (opsional)
            <textarea rows={3} value={detail} maxLength={2000}
              onChange={(e) => setDetail(e.target.value)} />
          </label>
          <button type="submit" className="btn btn-primary" disabled={busy}>Kirim Usulan</button>
        </form>

        {rows.length === 0 ? <p className="empty">Belum ada usulan. Jadilah yang pertama.</p> : (
          <ul className="discussion-list">
            {rows.map((r) => (
              <li key={r.id} className="discussion-item">
                <p><strong>{r.title}</strong> · {r.kind === 'permintaan_kelas' ? 'Permintaan kelas' : 'Usulan fitur'} · {r.status}</p>
                {r.detail && <p>{r.detail}</p>}
                <button type="button"
                  className={r.voted || r.mine ? 'btn btn-primary btn-small' : 'btn btn-ghost btn-small'}
                  disabled={r.mine}
                  onClick={() => void toggleFeatureVote(r.id, r.voted)
                    .then(load)
                    .catch((err) => setMsg(friendlyError(err, 'Suara gagal disimpan.')))}>
                  {r.mine ? 'Usulanmu' : r.voted ? 'Sudah mendukung' : 'Dukung'} · {r.votes} suara
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
