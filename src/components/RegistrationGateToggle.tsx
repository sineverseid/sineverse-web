// Sakelar buka/tutup pendaftaran publik — dipakai Admin > Pengaturan
// Sistem dan Menu Founder > Pengaturan (migrasi 130).
import { useEffect, useState } from 'react'
import {
  fetchRegistrationOpen,
  setRegistrationOpen,
} from '../lib/registrationGate'
import { friendlyError } from '../lib/friendlyError'
import { fetchLaunchWaitlistCount } from '../lib/launchWaitlist'

export default function RegistrationGateToggle() {
  const [open, setOpen] = useState<boolean | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [waitlistCount, setWaitlistCount] = useState<number | null>(null)

  useEffect(() => {
    let cancelled = false
    fetchRegistrationOpen()
      .then((value) => {
        if (!cancelled) setOpen(value)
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

  async function toggle() {
    if (open === null || busy) return
    const next = !open
    const ok = window.confirm(
      next
        ? 'Buka pendaftaran publik sekarang? Siswa dan mentor baru bisa mendaftar.'
        : 'Tutup pendaftaran publik? Akun lama tetap bisa masuk, akun baru ditolak server.',
    )
    if (!ok) return
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      const value = await setRegistrationOpen(next)
      setOpen(value)
      setNotice(
        value
          ? 'Pendaftaran publik sekarang dibuka.'
          : 'Pendaftaran publik sekarang ditutup.',
      )
    } catch (err) {
      setError(friendlyError(err, 'Status pendaftaran gagal diubah.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="registration-gate-toggle">
      <div>
        <strong>Pendaftaran publik</strong>
        <p className="muted" style={{ margin: '0.25rem 0 0' }}>
          {open === null
            ? 'Memuat status…'
            : open
              ? 'Terbuka — siswa dan mentor baru bisa mendaftar.'
              : 'Tertutup pra-launching — halaman daftar menampilkan keterangan pengembangan dan server menolak akun baru. Akun lama tetap bisa masuk.'}
          {waitlistCount !== null && (
            <> Daftar tunggu peluncuran: <strong>{waitlistCount} orang</strong>.</>
          )}
        </p>
      </div>
      <button
        type="button"
        className={`btn ${open ? 'btn-secondary' : 'btn-primary'}`}
        onClick={() => void toggle()}
        disabled={open === null || busy}
      >
        {busy
          ? 'Menyimpan…'
          : open
            ? 'Tutup Pendaftaran'
            : 'Buka Pendaftaran'}
      </button>
      {notice && <p className="notice-box">{notice}</p>}
      {error && <p className="error-box">{error}</p>}
    </div>
  )
}
