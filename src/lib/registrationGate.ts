// Sakelar pendaftaran publik (migrasi 130). Pra-launching = tertutup;
// admin/Founder membukanya dari panel pengaturan saat launching.
import { supabase } from './supabase'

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
  return data === true
}
