import { useState } from 'react'
import { DOKUMEN16 } from '../lib/dokumen16'

export default function DokumenPage({ role }: { role: 'founder' | 'admin' }) {
  const docs = DOKUMEN16[role]
  const [active, setActive] = useState(0)
  const doc = docs[active]
  const url = `data:application/pdf;base64,${doc.data}`
  return (
    <div className="page">
      <h1>Dokumen {role === 'founder' ? 'Founder' : 'Admin'}</h1>
      <p className="muted">Dokumen resmi SINEVERSE untuk akun {role === 'founder' ? 'Founder' : 'Admin'}. Pilih dokumen untuk preview, lalu unduh bila perlu.</p>
      <div style={{ display: 'grid', gap: 12 }}>
        {docs.map((d, i) => (
          <div key={d.file} style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <button type="button" className={i === active ? 'btn btn-primary' : 'btn'} onClick={() => setActive(i)}>
              {d.no}. {d.title}
            </button>
            <a className="btn" href={`data:application/pdf;base64,${d.data}`} download={d.file}>Download</a>
          </div>
        ))}
      </div>
      <h2 style={{ marginTop: 24 }}>Preview: {doc.title}</h2>
      <iframe title={doc.title} src={url} style={{ width: '100%', height: '75vh', border: '1px solid #d7dee8', borderRadius: 12 }} />
      <p style={{ marginTop: 12 }}><a className="btn btn-primary" href={url} download={doc.file}>Download {doc.title}</a></p>
    </div>
  )
}
