// Sakelar pendaftaran publik (migrasi 130). Pra-launching = tertutup;
// admin/Founder membukanya dari panel pengaturan saat launching.
import { useEffect, useState } from 'react'
import { supabase } from './supabase'

// Cache sesi: sakelar jarang berubah, jadi cukup satu RPC per muat
// halaman walau hook dipakai banyak komponen (Layout, Beranda, dll).
let cachedOpen: boolean | null = null
let inflight: Promise<boolean> | null = null

export async function fetchRegistrationOpen(): Promise<boolean> {
  const { data, error } = await supabase.rpc('get_registration_open')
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
  const [open, setOpen] = useState<boolean>(cachedOpen ?? false)
  useEffect(() => {
    if (cachedOpen !== null) {
      setOpen(cachedOpen)
      return
    }
    let alive = true
    inflight ??= fetchRegistrationOpen()
      .then((value) => {
        cachedOpen = value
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
