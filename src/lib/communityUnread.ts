import { supabase } from './supabase'

export const COMMUNITY_READ_EVENT = 'sineverse:community-read'

export interface CommunityUnread {
  unread: number
  pending: number
}

export async function fetchCommunityUnread(): Promise<Map<string, CommunityUnread>> {
  const out = new Map<string, CommunityUnread>()
  const { data, error } = await supabase.rpc('community_unread_counts')
  if (error) return out
  for (const row of (data ?? []) as { community_id: string; unread: number; pending: number }[]) {
    out.set(row.community_id, {
      unread: Number(row.unread) || 0,
      pending: Number(row.pending) || 0,
    })
  }
  return out
}

export async function fetchCommunityTabUnread(
  communityId: string,
): Promise<Map<string, number>> {
  const out = new Map<string, number>()
  const { data, error } = await supabase.rpc('community_tab_unread', {
    p_community_id: communityId,
  })
  if (error) return out
  for (const row of (data ?? []) as { tab: string; unread: number }[]) {
    out.set(row.tab, Number(row.unread) || 0)
  }
  return out
}

export async function markCommunityRead(communityId: string): Promise<void> {
  const { error } = await supabase.rpc('mark_community_read', {
    p_community_id: communityId,
  })
  if (!error && typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(COMMUNITY_READ_EVENT))
  }
}

export function badgeLabel(n: number): string {
  return n > 99 ? '99+' : String(n)
}
