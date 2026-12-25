// Sakelar buka/tutup pendaftaran — dipakai Admin > Pengaturan Sistem
// dan Menu Founder > Pengaturan. Pelajar dan mentor terpisah
// (migrasi 130 dan 223): mentor dapat dibuka pra-launching sementara
// pelajar tetap daftar tunggu.
import { useEffect, useState } from 'react'
import {
  fetchRegistrationStatus,
  setMentorRegistrationOpen,
  setRegistrationOpen,
} from '../lib/registrationGate'
import type { RegistrationStatus } from '../lib/registrationGate'
import { friendlyError } from '../lib/friendlyError'
import { fetchLaunchWaitlistCount } from '../lib/launchWaitlist'

export default function RegistrationGateToggle() {
  const [status, setStatus] = useState<RegistrationStatus | null>(null)
  const [busy, setBusy] = useState<'student' | 'mentor' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [waitlistCount, setWaitlistCount] = useState<number | null>(null)

  useEffect(() => {
    let cancelled = false
    fetchRegistrationStatus()
      .then((value) => {
        if (!cancelled) setStatus(value)
      })
      .catch((err) => {
        if (!cancelled) {
          setError(friendlyError(err, 'Status pendaftaran gagal dimuat.'))
        }
      })
    fetchLaunchWaitlistCount()
      .then((value) => {
        if (!cancelled) setWaitlistCount(value)
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [])

  async function toggleStudent() {
    if (status === null || busy) return
    const next = !status.student
    const ok = window.confirm(
      next
        ? 'Buka pendaftaran pelajar sekarang? Siswa baru bisa mendaftar.'
        : 'Tutup pendaftaran pelajar? Siswa baru kembali ke daftar tunggu. Pendaftaran mentor mengikuti sakelarnya sendiri.',
    )
    if (!ok) return
    setBusy('student')
    setError(null)
    setNotice(null)
    try {
      const value = await setRegistrationOpen(next)
      setStatus((prev) =>
        prev
          ? { student: value, mentor: value || prev.mentor }
          : { student: value, mentor: value },
      )
      setNotice(
        value
          ? 'Pendaftaran pelajar sekarang dibuka.'
          : 'Pendaftaran pelajar sekarang ditutup.',
      )
    } catch (err) {
      setError(friendlyError(err, 'Status pendaftaran pelajar gagal diubah.'))
    } finally {
      setBusy(null)
    }
  }

  async function toggleMentor() {
    if (status === null || busy) return
    if (status.student) {
      setNotice(
        'Pendaftaran mentor mengikuti pendaftaran pelajar yang sedang terbuka.',
      )
      return
    }
    const next = !status.mentor
    const ok = window.confirm(
      next
        ? 'Buka pendaftaran Mentor Sineas sekarang? Calon mentor bisa membuat akun dan mengirim lamaran, sementara pelajar tetap daftar tunggu.'
        : 'Tutup pendaftaran Mentor Sineas? Lamaran mentor baru ditolak server.',
    )
    if (!ok) return
    setBusy('mentor')
    setError(null)
    setNotice(null)
    try {
      const value = await setMentorRegistrationOpen(next)
      setStatus((prev) =>
        prev ? { ...prev, mentor: value } : { student: false, mentor: value },
      )
      setNotice(
        value
          ? 'Pendaftaran Mentor Sineas sekarang dibuka.'
          : 'Pendaftaran Mentor Sineas sekarang ditutup.',
      )
    } catch (err) {
      setError(friendlyError(err, 'Status pendaftaran mentor gagal diubah.'))
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="registration-gate-toggle">
      <div>
        <strong>Pendaftaran pelajar</strong>
        <p className="muted" style={{ margin: '0.25rem 0 0' }}>
          {status === null
            ? 'Memuat status…'
            : status.student
              ? 'Terbuka — siswa baru bisa mendaftar.'
              : 'Tertutup pra-launching — siswa diarahkan ke daftar tunggu dan server menolak akun siswa baru.'}
          {waitlistCount !== null && (
            <> Daftar tunggu peluncuran: <strong>{waitlistCount} orang</strong>.</>
          )}
        </p>
      </div>
      <button
        type="button"
        className={`btn ${status?.student ? 'btn-secondary' : 'btn-primary'}`}
        onClick={() => void toggleStudent()}
        disabled={status === null || busy !== null}
      >
        {busy === 'student'
          ? 'Menyimpan…'
          : status?.student
            ? 'Tutup Pendaftaran Pelajar'
            : 'Buka Pendaftaran Pelajar'}
      </button>

      <div>
        <strong>Pendaftaran Mentor Sineas</strong>
        <p className="muted" style={{ margin: '0.25rem 0 0' }}>
          {status === null
            ? 'Memuat status…'
            : status.mentor
              ? 'Terbuka — calon mentor bisa membuat akun dan mengirim lamaran lengkap. Mengajar setelah disetujui admin/Founder.'
              : 'Tertutup — lamaran mentor baru ditolak server.'}
        </p>
      </div>
      <button
        type="button"
        className={`btn ${status?.mentor ? 'btn-secondary' : 'btn-primary'}`}
        onClick={() => void toggleMentor()}
        disabled={status === null || busy !== null || status.student}
      >
        {busy === 'mentor'
          ? 'Menyimpan…'
          : status?.mentor
            ? 'Tutup Pendaftaran Mentor'
            : 'Buka Pendaftaran Mentor'}
      </button>

      {notice && <p className="notice-box">{notice}</p>}
      {error && <p className="error-box">{error}</p>}
    </div>
  )
}
