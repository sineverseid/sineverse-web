// SINEVERSE — Kartu Komunitas di Beranda (semua akun).
// Visual menarik: maskot (Cilik) / sampul karya (Muda) / daftar ruang
// ringkas (mentor), angka pesan baru dari RPC yang sama dengan menu
// Komunitas, cuplikan postingan terbaru. Teks sedikit.
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchCommunities, fetchProfileNames, supabase } from '../lib/supabase'
import { badgeLabel, fetchCommunityUnread } from '../lib/communityUnread'
import type { Community } from '../lib/types'

type Variant = 'cilik' | 'muda' | 'mentor'

interface LatestPost {
  id: string
  communityId: string
  author: string
  text: string
  imageUrl: string | null
}

const COPY: Record<Variant, { title: string; tagline: string; cta: string }> = {
  cilik: {
    title: 'Komunitas Sineas Cilik',
    tagline: 'Berbagi karya bareng teman se-Indonesia.',
    cta: 'Masuk Komunitas',
  },
  muda: {
    title: 'Komunitas Siswa',
    tagline: 'Galeri karya dan diskusi sineas muda.',
    cta: 'Masuk Komunitas',
  },
  mentor: {
    title: 'Komunitas Siswa',
    tagline: 'Pantau ruang Cilik dan Muda.',
    cta: 'Buka Komunitas',
  },
}

function relevant(c: Community, variant: Variant): boolean {
  if (!c.is_approved) return false
  if (variant === 'cilik') return c.is_smp_national_community === true
  if (variant === 'muda') return c.is_student_community === true
  return true
}

export default function CommunityHomeCard({ variant }: { variant: Variant }) {
  const [rooms, setRooms] = useState<Community[]>([])
  const [unread, setUnread] = useState(0)
  const [pending, setPending] = useState(0)
  const [latest, setLatest] = useState<LatestPost[]>([])
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const [all, unreadMap] = await Promise.all([
          fetchCommunities(),
          fetchCommunityUnread(),
        ])
        if (cancelled) return
        const mine = all.filter((c) => relevant(c, variant))
        setRooms(mine)
        let u = 0
        let p = 0
        for (const c of mine) {
          const row = unreadMap.get(c.id)
          if (row) {
            u += row.unread
            p += row.pending
          }
        }
        setUnread(u)
        setPending(p)
        const ids = mine.map((c) => c.id)
        if (ids.length > 0) {
          const { data } = await supabase
            .from('community_posts')
            .select('id,title,body,user_id,community_id,attachment_path,attachment_type,moderation_status,is_hidden,created_at')
            .in('community_id', ids)
            .order('created_at', { ascending: false })
            .limit(12)
          const rows = ((data ?? []) as Record<string, unknown>[]).filter(
            (r) => r.moderation_status !== 'menunggu' && r.moderation_status !== 'ditolak' && r.is_hidden !== true,
          ).slice(0, 2)
          const names = await fetchProfileNames(
            rows.map((r) => String(r.user_id ?? '')),
          ).catch(() => new Map<string, string>())
          const posts: LatestPost[] = []
          for (const r of rows) {
            let imageUrl: string | null = null
            const path = typeof r.attachment_path === 'string' ? r.attachment_path : null
            const type = typeof r.attachment_type === 'string' ? r.attachment_type : ''
            if (path && type.startsWith('image/')) {
              const { data: signed } = await supabase.storage
                .from('community-post-files')
                .createSignedUrl(path, 3600)
              imageUrl = signed?.signedUrl ?? null
            }
            const full = names.get(String(r.user_id ?? '')) ?? 'Anggota'
            posts.push({
              id: String(r.id),
              communityId: String(r.community_id),
              author: variant === 'cilik' ? full.split(/\s+/)[0] : full,
              text: String(r.title ?? r.body ?? '').slice(0, 90),
              imageUrl,
            })
          }
          if (!cancelled) setLatest(posts)
        }
      } catch {
        // Kartu tetap tampil sebagai ajakan masuk komunitas.
      } finally {
        if (!cancelled) setLoaded(true)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [variant])

  const copy = COPY[variant]
  const target =
    variant !== 'mentor' && rooms.length === 1 ? `/komunitas/${rooms[0].id}` : '/komunitas'
  const heroImage =
    variant === 'cilik'
      ? '/sineas-cilik/saka-kirana-sapa.svg'
      : latest.find((p) => p.imageUrl)?.imageUrl ?? '/home-hero-film-crew.svg'

  return (
    <section className="section">
      <div className="dash-section-head">
        <h2>Komunitas</h2>
        {unread > 0 ? (
          <span className="community-home-new">{badgeLabel(unread)} pesan baru</span>
        ) : null}
      </div>
      <Link to={target} className={`community-home-card community-home-${variant}`}>
        <span className="community-home-visual">
          <img src={heroImage} alt="" loading="lazy" />
          {unread > 0 ? (
            <span className="community-home-badge" aria-label={`${unread} pesan baru`}>
              {badgeLabel(unread)}
            </span>
          ) : null}
        </span>
        <span className="community-home-body">
          <strong>{copy.title}</strong>
          <span className="community-home-tagline">{copy.tagline}</span>
          {variant === 'mentor' && pending > 0 ? (
            <span className="community-home-pending">
              {badgeLabel(pending)} menunggu diperiksa
            </span>
          ) : null}
          {latest.length > 0 ? (
            <span className="community-home-latest">
              {latest.map((p) => (
                <span key={p.id} className="community-home-post">
                  {p.imageUrl && variant !== 'cilik' ? (
                    <img src={p.imageUrl} alt="" loading="lazy" />
                  ) : null}
                  <span>
                    <b>{p.author}</b> · {p.text}
                  </span>
                </span>
              ))}
            </span>
          ) : loaded ? (
            <span className="community-home-latest">
              {variant === 'cilik'
                ? 'Postingan diperiksa mentor dulu. Tanpa pesan pribadi.'
                : 'Belum ada postingan. Jadilah yang pertama.'}
            </span>
          ) : null}
          <span className="community-home-cta">{copy.cta} →</span>
        </span>
      </Link>
    </section>
  )
}
