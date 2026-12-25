// Sakelar pendaftaran publik (migrasi 130). Pra-launching = tertutup;
// admin/Founder membukanya dari panel pengaturan saat launching.
import { useEffect, useState } from 'react'
import { supabase } from './supabase'

// Cache sesi: sakelar jarang berubah, jadi cukup satu RPC per muat
// halaman walau hook dipakai banyak komponen (Layout, Beranda, dll).
let cachedOpen: boolean | null = null
let inflight: Promise<boolean> | null = null

// Cache antar kunjungan (audit kecepatan 21 Des 2026): RPC sakelar
// ini sebelumnya jalan di SETIAP muat halaman dan termasuk request
// terlambat di HP. Nilai tersimpan dipakai seketika; disegarkan di
// latar bila lebih tua dari 5 menit.
const LS_KEY = 'sineverse-registration-open'
const LS_TTL_MS = 5 * 60 * 1000
function readStored(): boolean | null {
  try {
    const raw = localStorage.getItem(LS_KEY)
    if (!raw) return null
    const { v, t } = JSON.parse(raw) as { v: boolean; t: number }
    if (Date.now() - t > LS_TTL_MS) return null
    return v === true
  } catch {
    return null
  }
}
function store(v: boolean) {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify({ v, t: Date.now() }))
  } catch {
    // Abaikan: cache hanya optimasi.
  }
}

export async function fetchRegistrationOpen(): Promise<boolean> {
  const { data, error } = await supabase.rpc('get_registration_open')
  if (error) throw error
  return data === true
}

export interface RegistrationStatus {
  student: boolean
  mentor: boolean
}

export async function fetchRegistrationStatus(): Promise<RegistrationStatus> {
  const { data, error } = await supabase.rpc('get_registration_status')
  if (error) throw error
  const row = (data ?? {}) as { student?: unknown; mentor?: unknown }
  return {
    student: row.student === true,
    mentor: row.mentor === true,
  }
}

export async function fetchMentorRegistrationOpen(): Promise<boolean> {
  const { data, error } = await supabase.rpc('get_mentor_registration_open')
  if (error) throw error
  return data === true
}

export async function setMentorRegistrationOpen(open: boolean): Promise<boolean> {
  const { data, error } = await supabase.rpc('set_mentor_registration_open', {
    p_open: open,
  })
  if (error) throw error
  return data === true
}

export async function setRegistrationOpen(open: boolean): Promise<boolean> {
  const { data, error } = await supabase.rpc('set_registration_open', {
    p_open: open,
  })
  if (error) throw error
  const result = data === true
  // Samakan cache hook di sesi ini supaya CTA langsung berubah label
  // setelah admin/Founder membuka/menutup pendaftaran.
  cachedOpen = result
  store(result)
  return result
}

/**
 * Status pendaftaran publik untuk label CTA.
 *
 * Fail-closed: nilai awal dan saat RPC gagal = tertutup (false),
 * sehingga selama pra-launching — atau jaringan bermasalah — CTA
 * berbunyi "Ikut Daftar Tunggu", bukan menjanjikan pendaftaran yang
 * sebenarnya belum dibuka. Berubah jadi true hanya bila server
 * menyatakan pendaftaran terbuka.
 */
export function useRegistrationOpen(): boolean {
  const [open, setOpen] = useState<boolean>(cachedOpen ?? readStored() ?? false)
  useEffect(() => {
    if (cachedOpen !== null) {
      setOpen(cachedOpen)
      return
    }
    const stored = readStored()
    if (stored !== null) {
      cachedOpen = stored
      setOpen(stored)
      return
    }
    let alive = true
    inflight ??= fetchRegistrationOpen()
      .then((value) => {
        cachedOpen = value
        store(value)
        return value
      })
      .catch(() => {
        // Gagal = tetap tertutup; jangan cache kegagalan supaya
        // komponen berikutnya boleh mencoba lagi.
        inflight = null
        return false
      })
    void inflight.then((value) => {
      if (alive) setOpen(value)
    })
    return () => {
      alive = false
    }
  }, [])
  return open
}

/**
 * Status pendaftaran Mentor Sineas. Terpisah dari pendaftaran pelajar:
 * mentor dapat dibuka pra-launching sementara pelajar tetap waitlist.
 * Fail-closed bila RPC gagal.
 */
export function useMentorRegistrationOpen(): boolean {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    let alive = true
    fetchMentorRegistrationOpen()
      .then((value) => {
        if (alive) setOpen(value)
      })
      .catch(() => {
        if (alive) setOpen(false)
      })
    return () => {
      alive = false
    }
  }, [])
  return open
}
