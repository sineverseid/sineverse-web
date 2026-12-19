// Daftar tunggu peluncuran (migrasi 131).
import { supabase } from './supabase'

export type LaunchInterest = 'sineas_cilik' | 'sineas_muda' | 'mentor'

export interface LaunchWaitlistRow {
  id: string
  name: string
  email: string
  interest: LaunchInterest
  consent: boolean
  created_at: string
}

export async function joinLaunchWaitlist(input: {
  name: string
  email: string
  interest: LaunchInterest
  consent: boolean
  website: string
  referralSource?: string
}): Promise<{ already: boolean }> {
  const { data, error } = await supabase.rpc('join_launch_waitlist', {
    p_name: input.name,
    p_email: input.email,
    p_interest: input.interest,
    p_consent: input.consent,
    p_website: input.website,
    p_referral_source: input.referralSource || null,
  })
  if (error) throw error
  return { already: Boolean((data as { already?: boolean } | null)?.already) }
}

export async function fetchLaunchWaitlistCount(): Promise<number> {
  const { data, error } = await supabase.rpc('get_launch_waitlist_count')
  if (error) throw error
  return Number(data ?? 0)
}

export async function adminListLaunchWaitlist(): Promise<LaunchWaitlistRow[]> {
  const { data, error } = await supabase.rpc('admin_list_launch_waitlist')
  if (error) throw error
  return (data ?? []) as LaunchWaitlistRow[]
}
