// SINEVERSE — Panel Admin Minat Sekolah SMP (Fase 6, migrasi 094):
// arsip pernyataan minat sekolah dari formulir publik lama /smp.
// Model itu sudah dicabut (Fase 7) — dukungan sekolah bukan syarat.
import { useCallback, useEffect, useState } from 'react'
import PageHeader from '../components/PageHeader'
import EmptyState from '../components/EmptyState'
import MigrationNotice from '../components/MigrationNotice'
import { fmtDate } from '../lib/guarded'
import {
  fetchSchoolInterests,
  schoolInterestStatusLabel,
  updateSchoolInterest,
} from '../lib/schoolInterest'
import type {
  SchoolPartnerInterest,
  SchoolPartnerInterestStatus,
} from '../lib/types'
import { friendlyError } from '../lib/friendlyError'

// Status pilot kemitraan sekolah hanya dipasang Founder (migrasi 128);
// admin menghubungi dan mencatat tindak lanjut.
const STATUS_OPTIONS: SchoolPartnerInterestStatus[] = [
  'baru',
  'dihubungi',
  'selesai',
  'tidak_lanjut',
]

export default function AdminSchoolInterestsPage() {
  const [items, setItems] = useState<SchoolPartnerInterest[] | null>(null)
  const [loading, setLoading] = useState(true)
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [notes, setNotes] = useState<Record<string, string>>({})

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await fetchSchoolInterests()
      setItems(data)
      if (data) {
        setNotes(
          Object.fromEntries(data.map((i) => [i.id, i.admin_note ?? ''])),
        )
      }
    } catch (err) {
      setError(friendlyError(err, 'Daftar minat sekolah gagal dimuat.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  async function act(id: string, fn: () => Promise<string>) {
    if (busyId) return
    setBusyId(id)
    setError(null)
    try {
      setNotice(await fn())
      await load()
    } catch (err) {
      setError(friendlyError(err, 'Tindakan gagal. Coba lagi.'))
    } finally {
      setBusyId(null)
    }
  }

  if (loading) {
    return (
      <div className="page">
        <p className="muted">Memuat minat sekolah…</p>
      </div>
    )
  }

  return (
    <div className="page">
      <PageHeader
        icon="school"
        title="Minat Sekolah SMP"
        subtitle="Arsip pernyataan minat sekolah Sineas Cilik yang pernah masuk. Formulir publiknya sudah ditutup — daftar ini untuk ditindaklanjuti bila perlu."
      />
      {notice && <p className="notice-box">{notice}</p>}
      {error && <p className="error-box">{error}</p>}
      {items === null ? (
        <MigrationNotice migration="094" />
      ) : items.length === 0 ? (
        <EmptyState message="Belum ada sekolah yang menyatakan minat." />
      ) : (
        <ul className="discussion-list">
          {items.map((i) => (
            <li key={i.id}>
              <h3>
                {i.school_name} — {i.city}
              </h3>
              <p className="muted">
                {schoolInterestStatusLabel(i.status)} · masuk {fmtDate(i.created_at)}
                {i.estimated_students
                  ? ` · perkiraan ${i.estimated_students} siswa`
                  : ''}
              </p>
              <p>
                Kontak: {i.contact_name}
                {i.contact_role ? ` (${i.contact_role})` : ''} ·{' '}
                <a href={`mailto:${i.email}`}>{i.email}</a>
                {i.phone ? ` · ${i.phone}` : ''}
              </p>
              {i.message && <p>{i.message}</p>}
              <form
                className="form"
                onSubmit={(e) => {
                  e.preventDefault()
                  void act(i.id, async () => {
                    await updateSchoolInterest(i.id, {
                      adminNote: notes[i.id] ?? '',
                    })
                    return `Catatan untuk ${i.school_name} tersimpan.`
                  })
                }}
              >
                <label>
                  Catatan tindak lanjut
                  <textarea
                    value={notes[i.id] ?? ''}
                    onChange={(e) =>
                      setNotes((n) => ({ ...n, [i.id]: e.target.value }))
                    }
                    rows={2}
                    maxLength={2000}
                    placeholder="Mis. sudah dihubungi, menunggu jadwal presentasi ke kepala sekolah."
                  />
                </label>
                <div className="smp-interest-actions">
                  {i.status === 'pilot' ? (
                    <span className="chip" title="Status pilot hanya diubah Founder">
                      Pilot (keputusan Founder) 🔒
                    </span>
                  ) : (
                  <label>
                    Status
                    <select
                      value={i.status}
                      disabled={busyId === i.id}
                      onChange={(e) => {
                        const status = e.target.value as SchoolPartnerInterestStatus
                        void act(i.id, async () => {
                          await updateSchoolInterest(i.id, { status })
                          return `${i.school_name} ditandai ${schoolInterestStatusLabel(status)}.`
                        })
                      }}
                    >
                      {STATUS_OPTIONS.map((s) => (
                        <option key={s} value={s}>
                          {schoolInterestStatusLabel(s)}
                        </option>
                      ))}
                    </select>
                  </label>
                  )}
                  <button
                    type="submit"
                    className="btn btn-primary btn-small"
                    disabled={busyId === i.id}
                  >
                    Simpan Catatan
                  </button>
                </div>
              </form>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
