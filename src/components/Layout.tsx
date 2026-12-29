// SINEVERSE, shared layout: top nav (desktop), bottom navigation
// (handphone), footer. Menu mengikuti artefak persis (App.tsx navItems):
// 12 menu utama + Penilaian/Workspace (mentor saja) + Admin (admin saja).
// 10 Des 2026 (rapikan akun mentor): nav mentor dipangkas ke 7 item —
// Beranda, Akademi, Komunitas, Acara, Pustaka, Penilaian, Ruang Kerja.
// Item siswa lain (Proyek, Proyek Akhir, Pencari Kru, Sekolah, Etalase,
// Pertumbuhan, Mentor, Portofolio) hanya untuk siswa; fungsi mentor yang
// tadinya dijangkau lewat nav itu tetap ada — Proyek Akhir lewat tab
// Ruang Kerja (MENTOR_NAV di lib/workspaceNav.ts), sisanya lewat URL.
// Bottom nav 4 item + Lainnya, berbeda per peran. Notifikasi menjadi lonceng
// di header (bukan menu), Profil dijangkau dari header dan Portofolio.
// Bell menampilkan jumlah belum dibaca (tabel notifications, migrasi 008);
// bila tabel belum ada, lonceng tampil tanpa angka.
// Saat belum login: header hanya logo + tombol Masuk (tanpa nav).
import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import SignedImg from './SignedImg'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { fetchCommunities, fetchCourses, fetchLibraryItems, fetchUnreadCount, NOTIFICATIONS_READ_EVENT, subscribeToNotifications } from '../lib/supabase'
import Icon, { type IconName } from './icons'
import { BRAND } from '../lib/brand'
import InstallPrompt from './InstallPrompt'
// Audit 169 (kecepatan): komponen yang tidak dibutuhkan render pertama
// dimuat malas supaya tidak membebani chunk awal semua pengunjung —
// sidebar hanya admin, FAB SINEBOT + tour menyusul setelah halaman tampil.
const AdminSidebar = lazy(() => import('./AdminSidebar'))
const SinebotFab = lazy(() => import('./SinebotFab'))
const PlatformTour = lazy(() => import('./PlatformTour'))
import SmpConsentGate from './SmpConsentGate'
import { isSmpStudent } from '../lib/childSafety'
import { useRegistrationOpen } from '../lib/registrationGate'
import { COMMUNITY_READ_EVENT, badgeLabel, fetchCommunityUnread } from '../lib/communityUnread'
import { supabase } from '../lib/supabase'

type Role = 'siswa' | 'mentor' | 'admin' | 'founder'

type NavEntry = {
  to: string
  label: string
  icon: IconName
  end?: boolean
  roles?: Role[]
  // Rute fitur utama: item nav tetap aktif saat pengguna di halaman intro
  // (/x/perkenalan) maupun di halaman fitur (/x, /x/:id).
  activePrefix?: string
  // Awalan rute tambahan yang ikut menyalakan item ini (mis. Karya SMP
  // aktif juga di detail karya /showcase/:id).
  activePrefixes?: string[]
  // Label pendek khusus bottom navigation HP (label penuh tetap di topnav).
  shortLabel?: string
}

// Menu utama, sama persis dengan navItems artefak (urutan dan label).
// Pengguna login langsung ke halaman fiturnya (tanpa mampir perkenalan
// tiap ketuk menu); halaman perkenalan hanya untuk tamu (menu tamu +
// footer + kartu Jelajahi beranda).
// 10 Des 2026: mentor hanya melihat 7 item (Beranda, Akademi, Komunitas,
// Acara, Pustaka, Penilaian, Ruang Kerja) — delapan item lain dibatasi
// ke siswa supaya nav mentor tidak meluber dan tidak bergeser.
const NAV_ITEMS: NavEntry[] = [
  { to: '/', label: 'Beranda', icon: 'home', end: true },
  { to: '/akademi', label: 'Akademi', icon: 'academy', activePrefix: '/akademi' },
  { to: '/proyek', label: 'Proyek', icon: 'project', activePrefix: '/proyek', roles: ['siswa'] },
  { to: '/proyek-akhir', label: 'Proyek Akhir', icon: 'project', roles: ['siswa'] },
  { to: '/ruang-naskah', label: 'Ruang Naskah', shortLabel: 'Naskah', icon: 'fileText', activePrefix: '/ruang-naskah', roles: ['siswa', 'mentor', 'admin'] },
  { to: '/kru', label: 'Pencari Kru', icon: 'crew', roles: ['siswa'] },
  { to: '/sekolah', label: 'Sekolah', icon: 'school', roles: ['siswa'] },
  { to: '/komunitas', label: 'Komunitas', icon: 'community', activePrefix: '/komunitas' },
  { to: '/showcase', label: 'Etalase', icon: 'showcase', activePrefix: '/showcase', roles: ['siswa', 'founder'] },
  { to: '/acara', label: 'Acara', icon: 'event' },
  { to: '/webinar', label: 'Webinar', icon: 'event', roles: ['siswa', 'mentor', 'admin'] },
  { to: '/growth', label: 'Pertumbuhan', icon: 'growth', roles: ['siswa'] },
  { to: '/pustaka', label: 'Pustaka', icon: 'library' },
  { to: '/mentors', label: 'Mentor Sineas', icon: 'mentor', roles: ['siswa'] },
  { to: '/portofolio', label: 'Portofolio', icon: 'portfolio', roles: ['siswa'] },
  // Menu khusus peran (artefak): Penilaian + Workspace hanya mentor.
  { to: '/mentor/penilaian', label: 'Penilaian', icon: 'grade', roles: ['mentor'] },
  { to: '/mentor', label: 'Ruang Kerja', icon: 'mentor', roles: ['mentor'] },
  // Admin hanya admin.
  { to: '/admin', label: 'Admin', icon: 'admin', roles: ['admin'] },
  { to: '/admin/dokumen', label: 'Dokumen Admin', icon: 'fileText', roles: ['admin'] },
  // Founder hanya founder (13 Des 2026): Beranda ringkasan platform.
  { to: '/founder', label: 'Founder', icon: 'trophy', roles: ['founder'] },
  { to: '/founder/menu', label: 'Menu Founder', icon: 'admin', activePrefix: '/founder/menu', roles: ['founder'] },
]


// Navigasi Founder (13 Des 2026): HANYA menu Founder. Menu siswa/
// mentor/umum (Akademi, Komunitas, Acara, Pustaka, Proyek, Kru, dll)
// tidak dimasukkan — yang bukan menu Founder jangan tampil.
const FOUNDER_NAV_ITEMS: NavEntry[] = [
  { to: '/founder', label: 'Dashboard', icon: 'chart', end: true },
  { to: '/founder/menu', label: 'Menu Founder', shortLabel: 'Menu', icon: 'admin', activePrefix: '/founder/menu' },
  { to: '/founder/dokumen', label: 'Dokumen Founder', shortLabel: 'Dokumen', icon: 'fileText' },
  { to: '/founder/pengumuman', label: 'Pengumuman', shortLabel: 'Umumkan', icon: 'announcement' },
  { to: '/founder/catatan', label: 'Catatan', icon: 'fileText' },
  { to: '/showcase', label: 'Etalase', icon: 'showcase', activePrefix: '/showcase' },
  { to: '/founder/peralatan', label: 'Kelola', icon: 'settings' },
  { to: '/profil', label: 'Profil', icon: 'user', activePrefix: '/profil' },
  { to: '/notifikasi', label: 'Notifikasi', icon: 'bell' },
]

// Bottom navigation handphone (artefak): 4 menu utama + Lainnya, per peran.
// Kunci 'to' harus sama persis dengan NAV_ITEMS (rute fitur langsung).
const BOTTOM_NAV: Record<Role, string[]> = {
  siswa: ['/', '/akademi', '/proyek', '/komunitas'],
  mentor: ['/', '/akademi', '/mentor/penilaian', '/mentor'],
  admin: ['/', '/akademi', '/admin', '/komunitas'],
  founder: ['/founder', '/founder/menu', '/founder/pengumuman', '/showcase'],
}

// Topnav desktop siswa (13 item) dirapikan: item utama tetap tampil,
// item sekunder masuk dropdown "Lainnya" — tidak ada menu yang dihapus,
// semua rute tetap terjangkau. Utama = Beranda + 4 fitur utama
// (Akademi, Proyek, Komunitas, Etalase) + Proyek Akhir (tujuan akhir
// belajar) + Acara + Pustaka (juga dimiliki mentor/admin, konsisten
// antar peran). Sekunder = Pencari Kru, Sekolah, Pertumbuhan, Mentor,
// Portofolio (pendukung/personal, lebih jarang dibuka). Mentor (7) dan
// admin (6) tidak diubah. Mudah dibatalkan: kosongkan set ini.
const SISWA_TOPNAV_SECONDARY = new Set([
  '/ruang-naskah',
  '/kru',
  '/sekolah',
  '/growth',
  '/mentors',
  '/portofolio',
])

// Menu siswa SMP (model film solo, audit 19 Des 2026): Beranda,
// Belajar, Komunitas nasional, Proyek Film Solo, Karya, Profil.
// Pencari Kru, proyek kelompok, dan chat proyek TIDAK ada untuk
// Sineas Cilik — film akhir dibuat sendiri di rumah, tanpa DM.
// Direktori mentor + jam kantor tetap tertutup (kontak bebas);
// rute tertutup lain di SmpConsentGate.
const SMP_NAV_ITEMS: NavEntry[] = [
  { to: '/', label: 'Beranda', icon: 'home', end: true },
  { to: '/akademi', label: 'Belajar', icon: 'academy', activePrefixes: ['/akademi', '/course', '/lesson', '/tugas'] },
  { to: '/komunitas', label: 'Komunitas', icon: 'community', activePrefix: '/komunitas' },
  { to: '/proyek-smp', label: 'Proyek', icon: 'project', activePrefixes: ['/proyek-smp'] },
  { to: '/ruang-naskah', label: 'Naskah', icon: 'fileText', activePrefix: '/ruang-naskah' },
  { to: '/karya-smp', label: 'Karya', icon: 'showcase', activePrefixes: ['/karya-smp', '/showcase/'] },
  { to: '/profil', label: 'Profil', icon: 'user', activePrefix: '/profil' },
]

// Pengingat H-1 (Tahap 6): sudah dicek untuk user ini di sesi ini atau belum.
// Set di luar komponen supaya tidak ter-reset saat Layout di-render ulang.
const remindersCheckedFor = new Set<string>()

export default function Layout() {
  // Label CTA panel tamu mengikuti sakelar pendaftaran
  // (fail-closed = daftar tunggu).
  const registrationOpen = useRegistrationOpen()
  const { user, profile, signOut, registrationNotice, dismissRegistrationNotice, profileLoading } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [unread, setUnread] = useState<number | null>(null)
  const [communityUnread, setCommunityUnread] = useState(0)
  const [moreOpen, setMoreOpen] = useState(false)
  const [topMoreOpen, setTopMoreOpen] = useState(false)
  const [guestMenuOpen, setGuestMenuOpen] = useState(false)
  const topMoreButtonRef = useRef<HTMLButtonElement | null>(null)
  const topMorePanelRef = useRef<HTMLDivElement | null>(null)

  // Peran diketahui bila profil sudah ada (dari cache atau server) atau
  // fetch profil sudah selesai (profil null = fallback siswa). Sebelum
  // itu, nav atas TIDAK dirender — sebelumnya peran default 'siswa'
  // membuat item khusus mentor ("Penilaian", "Ruang Kerja") muncul
  // belakangan dan nav bergeser setelah first paint (10 Des 2026).
  // Slot nav tetap dicadangkan (nav kosong) supaya lonceng/profil di
  // kanan tidak ikut bergeser saat item nav muncul.
  const roleKnown = profile !== null || !profileLoading

  // Gulir ke atas setiap pindah halaman: tanpa ini, halaman baru dibuka
  // pada posisi gulir halaman sebelumnya, sehingga judulnya tertutup
  // header sticky (temuan intro Akademi/Komunitas, 10 Des 2026).
  // Hanya pathname yang dipantau — pindah hash (#...) di halaman yang
  // sama (mis. anchor Admin Panel) tidak ikut digulir ke atas.
  useEffect(() => {
    setGuestMenuOpen(false)
    window.scrollTo(0, 0)
  }, [location.pathname])
  useEffect(() => {
    if (!guestMenuOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setGuestMenuOpen(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [guestMenuOpen])

  // SEO hash-routing (audit 22 Des 2026): judul + meta mengikuti halaman
  // yang dibuka, bukan satu judul untuk semua rute.
  useEffect(() => {
    const p = location.pathname
    const humanize = (slug: string) =>
      slug.split('-').map((w) => (w ? w[0].toUpperCase() + w.slice(1) : w)).join(' ')
    const pages: Record<string, [string, string]> = {
      '/': ['SINEVERSE — Belajar Film Gratis untuk Pelajar Indonesia', 'Belajar dan berkarya film gratis: Sineas Cilik untuk SMP, Sineas Muda untuk SMA/SMK, dibimbing Mentor Sineas.'],
      '/akademi': ['Akademi — SINEVERSE', '10 Kursus Dasar Perfilman Sineas Muda: dari dasar sinematografi sampai akting untuk kamera.'],
      '/akademi/perkenalan': ['Kenalan dengan Akademi — SINEVERSE', 'Cara belajar di Akademi SINEVERSE: kursus, pertemuan, tugas praktik, dan sertifikat.'],
      '/sineas-cilik': ['Sineas Cilik (SMP) — SINEVERSE', 'Membuat Film Pertamaku: 12 pertemuan film solo di rumah untuk pelajar SMP, gratis dan termoderasi.'],
      '/sineas-muda': ['Sineas Muda (SMA/SMK) — SINEVERSE', '10 kursus dasar perfilman untuk pelajar SMA/SMK, gratis, belajar sesuai ritmemu.'],
      '/pustaka': ['Pustaka — SINEVERSE', 'Bacaan, glosarium, dan template produksi film SINEVERSE.'],
      '/jurnal': ['Jurnal — SINEVERSE', 'Catatan dan panduan film untuk pelajar dari Redaksi SINEVERSE.'],
      '/webinar': ['Webinar & Seminar — SINEVERSE', 'Webinar dan seminar film online untuk umum, tanpa akun.'],
      '/tentang': ['Tentang — SINEVERSE', 'Tentang SINEVERSE, platform belajar film gratis untuk pelajar Indonesia.'],
      '/legalitas': ['Legalitas — SINEVERSE', 'Legalitas dan status resmi SINEVERSE.'],
      '/bantuan': ['Pusat Bantuan — SINEVERSE', 'Jawaban pertanyaan seputar belajar di SINEVERSE.'],
      '/refund': ['Kebijakan Pengembalian Dana — SINEVERSE', 'Ketentuan pengembalian dana layanan berbayar SINEVERSE.'],
      '/syarat': ['Syarat dan Ketentuan — SINEVERSE', 'Syarat dan ketentuan menggunakan SINEVERSE.'],
      '/privasi': ['Kebijakan Privasi — SINEVERSE', 'Kebijakan privasi SINEVERSE.'],
      '/login': ['Masuk — SINEVERSE', 'Masuk ke akun SINEVERSE kamu.'],
      '/register': ['Daftar — SINEVERSE', 'Daftar atau ikut daftar tunggu SINEVERSE.'],
      '/showcase': ['Etalase — SINEVERSE', 'Karya film pelajar SINEVERSE.'],
      '/sertifikat/verifikasi': ['Verifikasi Sertifikat — SINEVERSE', 'Cek keaslian sertifikat SINEVERSE.'],
    }
    let [title, desc] = pages[p] ?? ['SINEVERSE — Your World of Filmmaking', 'Platform belajar film gratis untuk pelajar Indonesia.']
    if (p.startsWith('/jurnal/')) {
      const t = humanize(p.slice('/jurnal/'.length))
      title = `${t} — Jurnal SINEVERSE`
      desc = `${t}. Artikel Jurnal SINEVERSE untuk pelajar film Indonesia.`
    } else if (p.startsWith('/kursus/')) {
      const t = humanize(p.slice('/kursus/'.length))
      title = `${t} — Kursus SINEVERSE`
      desc = `Kursus ${t} di Sineas Muda SINEVERSE, gratis untuk pelajar SMA/SMK.`
    }
    document.title = title
    const setMeta = (sel: string, attr: string, val: string) => {
      const el = document.head.querySelector(sel)
      if (el) el.setAttribute(attr, val)
    }
    setMeta('meta[name="description"]', 'content', desc)
    setMeta('meta[property="og:title"]', 'content', title)
    setMeta('meta[property="og:description"]', 'content', desc)
    setMeta('meta[name="twitter:title"]', 'content', title)
    setMeta('meta[name="twitter:description"]', 'content', desc)
    const url = `https://sineverse.online/#${p}`
    setMeta('meta[property="og:url"]', 'content', url)
    setMeta('link[rel="canonical"]', 'href', p === '/' ? 'https://sineverse.online/' : url)
  }, [location.pathname])

  // Jaring pengaman badge: meninggalkan halaman Notifikasi selalu
  // menyegarkan hitungan dari server (satu request, hanya saat keluar
  // dari /notifikasi — bukan tiap pindah menu).
  const prevPathnameRef = useRef(location.pathname)
  useEffect(() => {
    const prev = prevPathnameRef.current
    prevPathnameRef.current = location.pathname
    if (!user || prev !== '/notifikasi' || location.pathname === '/notifikasi') return
    let cancelled = false
    fetchUnreadCount(user.id)
      .then((n) => {
        if (!cancelled) setUnread(n)
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [location.pathname, user])

  // Dropdown "Lainnya" topnav desktop: tutup saat ganti rute, klik di
  // luar, tekan Escape, atau layar menyempit ke mobile (topnav sembunyi,
  // bottom nav yang berlaku).
  useEffect(() => {
    setTopMoreOpen(false)
  }, [location.pathname])
  useEffect(() => {
    if (!topMoreOpen) return
    const onPointerDown = (e: PointerEvent) => {
      const t = e.target as Node
      if (topMoreButtonRef.current?.contains(t)) return
      if (topMorePanelRef.current?.contains(t)) return
      setTopMoreOpen(false)
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setTopMoreOpen(false)
        topMoreButtonRef.current?.focus()
      }
    }
    const onResize = () => {
      if (window.innerWidth < 960) setTopMoreOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    window.addEventListener('resize', onResize)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('resize', onResize)
    }
  }, [topMoreOpen])

  // K1 tepi kiri: .topnav meluber di desktop — fade kiri hanya muncul
  // saat nav sudah digeser (scrollLeft > 0), fade kanan hilang saat
  // sudah mentok kanan; bila isi muat, tidak ada fade sama sekali.
  const navRef = useRef<HTMLElement | null>(null)
  const [navScrolled, setNavScrolled] = useState(false)
  const [navAtEnd, setNavAtEnd] = useState(false)
  useEffect(() => {
    const nav = navRef.current
    if (!nav) return
    const update = () => {
      setNavScrolled(nav.scrollLeft > 0)
      setNavAtEnd(nav.scrollWidth - nav.clientWidth - nav.scrollLeft <= 1)
    }
    update()
    nav.addEventListener('scroll', update, { passive: true })
    const ro = new ResizeObserver(update)
    ro.observe(nav)
    window.addEventListener('resize', update)
    return () => {
      nav.removeEventListener('scroll', update)
      ro.disconnect()
      window.removeEventListener('resize', update)
    }
  }, [user, profile?.role, roleKnown])

  // K1: gulir item aktif ke tampilan seminimal mungkin (inline 'nearest')
  // — tidak mendorong Beranda keluar layar bila item sudah terlihat.
  useEffect(() => {
    const nav = navRef.current
    if (!nav) return
    const active = nav.querySelector('a.active') as HTMLElement | null
    if (active) active.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [location.pathname])

  // (Lembar "Lainnya" ditutup lewat onClick di tiap tautan, tanpa effect.)

  // Lonceng notifikasi: hitung sekali per login, lalu segarkan hanya saat
  // aplikasi kembali ke foreground. Sebelumnya dependensi menyertakan
  // location.pathname, sehingga satu request terkirim di SETIAP pindah menu.
  useEffect(() => {
    if (!user) {
      setUnread(null)
      return
    }
    let cancelled = false
    const refresh = () => {
      fetchUnreadCount(user.id)
        .then((n) => {
          if (!cancelled) setUnread(n)
        })
        .catch(() => {
          if (!cancelled) setUnread(null)
        })
    }
    refresh()
    // Pengingat H-1 (Tahap 6): sekali per login, kirim pengingat tugas,
    // kelas live, dan acara yang jatuh tempo ≤24 jam. Dedup per hari dan
    // preferensi notifikasi dihormati di dalam checkDueReminders.
    // Fire-and-forget, lalu segarkan lonceng supaya pengingat terlihat.
    if (!remindersCheckedFor.has(user.id)) {
      remindersCheckedFor.add(user.id)
      // reminders dimuat dinamis (audit 169): tidak masuk chunk awal.
      void import('../lib/reminders')
        .then(({ checkDueReminders }) => checkDueReminders(user.id))
        .then(() => refresh())
        .catch(() => undefined)
    }
    const onVisible = () => {
      if (!document.hidden) refresh()
    }
    document.addEventListener('visibilitychange', onVisible)
    // Tandai-baca dari halaman Notifikasi menyiarkan event ini beserta
    // angka belum-dibaca sebenarnya (detail.unread) — badge langsung
    // memakai angka itu, tanpa fetch ulang yang bisa balapan dengan
    // commit update dan mengembalikan angka lama. Tanpa detail, fetch.
    const onNotificationsRead = (e: Event) => {
      const next = (e as CustomEvent<{ unread?: unknown }>).detail?.unread
      if (typeof next === 'number') setUnread(next)
      else refresh()
    }
    window.addEventListener(NOTIFICATIONS_READ_EVENT, onNotificationsRead)
    // Realtime (Notification Center Fase 1, migrasi 075): INSERT notifikasi
    // milik sendiri langsung menyegarkan lonceng tanpa menunggu foreground.
    // Nama channel HARUS beda dari halaman Notifikasi ('notifications-page')
    // — nama sama = channel yang sama, dan menambah handler setelah
    // subscribe() melempar error (blank 24 Nov 2026).
    const unsubscribeNotifications = subscribeToNotifications(
      user.id,
      () => refresh(),
      undefined,
      'notifications-bell',
    )
    // Panaskan cache katalog di latar belakang sekali per login, supaya
    // menu Academy, Library, dan Community langsung tampil tanpa menunggu
    // jaringan saat pertama kali dibuka. Gagal dimuat di sini tidak apa-apa
    // — halaman tujuan akan mengambilnya sendiri.
    // Founder tidak membuka Akademi/Pustaka/Komunitas dari menunya —
    // jangan panaskan katalog itu untuk akun Founder.
    if (profile?.role !== 'founder') {
      void fetchCourses().catch(() => undefined)
      void fetchLibraryItems().catch(() => undefined)
      void fetchCommunities().catch(() => undefined)
    }
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener(NOTIFICATIONS_READ_EVENT, onNotificationsRead)
      unsubscribeNotifications()
    }
  }, [user])

  // Angka pesan baru komunitas: menu Komunitas + lonceng. Dihitung server
  // dari postingan/balasan sejak ruang terakhir dibuka (migrasi 204).
  useEffect(() => {
    if (!user) { setCommunityUnread(0); return }
    let cancelled = false
    const refresh = () => {
      fetchCommunityUnread().then((m) => {
        if (cancelled) return
        let total = 0
        for (const v of m.values()) total += v.unread + v.pending
        setCommunityUnread(total)
      }).catch(() => undefined)
    }
    refresh()
    const onVisible = () => { if (!document.hidden) refresh() }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener(COMMUNITY_READ_EVENT, refresh)
    const channel = supabase.channel('community-unread-bell')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'community_posts' }, refresh)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'community_post_replies' }, refresh)
      .subscribe()
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener(COMMUNITY_READ_EVENT, refresh)
      void supabase.removeChannel(channel)
    }
  }, [user, location.pathname])

  const handleSignOut = async () => {
    await signOut()
    navigate('/login')
  }

  const role = (profile?.role ?? 'siswa') as Role
  // Sidebar Admin (refactor navigasi 10 Des 2026): hanya di rute /admin
  // dan hanya untuk peran admin — halaman non-admin dan peran lain
  // tetap memakai layout lama tanpa sidebar.
  const showAdminSidebar =
    role === 'admin' &&
    (location.pathname === '/admin' || location.pathname.startsWith('/admin/'))
  const visible = (e: NavEntry) => !e.roles || e.roles.includes(role)
  // Aktif juga saat di halaman fitur utama (/x, /x/:id), bukan hanya di
  // halaman intro (/x/perkenalan) yang dituju NavLink. Perbandingan memakai
  // batas segmen ('/x' atau '/x/...') supaya '/proyek-akhir' tidak ikut
  // menyalakan item Proyek.
  const isPrefixActive = (e: NavEntry) => {
    const prefixes = [
      ...(e.activePrefix ? [e.activePrefix] : []),
      ...(e.activePrefixes ?? []),
    ]
    return prefixes.some(
      (prefix) =>
        location.pathname === prefix ||
        location.pathname.startsWith(
          prefix.endsWith('/') ? prefix : `${prefix}/`,
        ),
    )
  }
  // Siswa SMP memakai menu ramping 7 (Fase 7); jenjang lain tidak berubah.
  const isSmp = role === 'siswa' && isSmpStudent(profile)
  const allEntries = role === 'founder' ? FOUNDER_NAV_ITEMS : isSmp ? SMP_NAV_ITEMS : NAV_ITEMS.filter(visible)
  // Hanya siswa SMA/SMK yang dirapikan; mentor/admin tampil semua.
  const topPrimaryEntries =
    role === 'siswa' && !isSmp
      ? allEntries.filter((e) => !SISWA_TOPNAV_SECONDARY.has(e.to))
      : allEntries
  const topSecondaryEntries =
    role === 'siswa' && !isSmp
      ? allEntries.filter((e) => SISWA_TOPNAV_SECONDARY.has(e.to))
      : []
  const isEntryActive = (e: NavEntry) =>
    isPrefixActive(e) ||
    location.pathname === e.to ||
    (!e.end && location.pathname.startsWith(`${e.to}/`))
  const secondaryActive = topSecondaryEntries.some(isEntryActive)
  const bottomEntries = role === 'founder'
    ? FOUNDER_NAV_ITEMS.slice(0, 4)
    : isSmp
      ? SMP_NAV_ITEMS
      : BOTTOM_NAV[role]
          .map((to) => NAV_ITEMS.find((e) => e.to === to))
          .filter((e): e is NavEntry => !!e && visible(e))

  return (
    <div className={`app-shell${user ? ' has-bottomnav' : ' is-guest'}`}>
      <header className="topbar">
        <Link to={role === 'founder' ? '/founder' : '/' } className="brand">
          <img src="./pwa-192x192.png" alt="Logo SINEVERSE" className="brand-logo" />
          <span className="brand-text">
            <span className="brand-name">SINEVERSE</span>
            <span className="brand-tagline">LEARN. CREATE. COLLABORATE.</span>
          </span>
        </Link>
        {user ? (
          <>
            {roleKnown ? (
              <nav
                ref={navRef}
                className={`topnav${navScrolled ? ' is-scrolled' : ''}${navAtEnd ? ' is-end' : ''}`}
                aria-label="Navigasi utama"
              >
                {topPrimaryEntries.map((e) => (
                  // className fungsi MENGGANTIKAN perilaku 'active' default
                  // NavLink — jadi 'active' harus dikembalikan sendiri bila
                  // isActive ATAU halaman berada di bawah activePrefix.
                  // (.topnav a.active di index.css)
                  <NavLink
                    key={e.to}
                    to={e.to}
                    end={e.end}
                    className={({ isActive }) =>
                      isActive || isPrefixActive(e) ? 'active' : ''
                    }
                  >
                    <Icon name={e.icon} size={17} />
                    <span>{e.label}</span>
                    {e.to === '/komunitas' && communityUnread > 0 ? (
                      <span className="nav-badge nav-badge-inline">{badgeLabel(communityUnread)}</span>
                    ) : null}
                  </NavLink>
                ))}
                {topSecondaryEntries.length > 0 && (
                  <button
                    ref={topMoreButtonRef}
                    type="button"
                    className={secondaryActive ? 'active' : ''}
                    aria-haspopup="true"
                    aria-expanded={topMoreOpen}
                    onClick={() => setTopMoreOpen((v) => !v)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.25rem',
                      padding: '0.4rem 0.35rem',
                      borderRadius: 8,
                      border: 'none',
                      fontWeight: 600,
                      fontSize: '0.86rem',
                      fontFamily: 'inherit',
                      whiteSpace: 'nowrap',
                      cursor: 'pointer',
                      background:
                        secondaryActive || topMoreOpen
                          ? 'var(--film-green, #16865E)'
                          : 'transparent',
                      color: secondaryActive || topMoreOpen ? '#fff' : '#d7e0ea',
                    }}
                  >
                    <Icon name="more" size={17} />
                    <span>Lainnya</span>
                    <span
                      aria-hidden="true"
                      style={{
                        display: 'inline-flex',
                        transform: topMoreOpen ? 'rotate(-90deg)' : 'rotate(90deg)',
                        transition: 'transform 0.15s ease',
                      }}
                    >
                      <Icon name="chevronRight" size={14} />
                    </span>
                  </button>
                )}
              </nav>
            ) : (
              <nav className="topnav" aria-hidden="true" />
            )}
            <div className="header-actions">
              {role !== 'founder' && (
                <Link to="/akademi" className="header-bell" aria-label="Cari kursus">
                  <Icon name="search" size={20} />
                </Link>
              )}
              <Link to="/notifikasi" className="header-bell" aria-label="Notifikasi">
                <Icon name="bell" size={20} />
                {(unread ?? 0) + communityUnread > 0 ? (
                  <span className="nav-badge">{badgeLabel((unread ?? 0) + communityUnread)}</span>
                ) : null}
              </Link>
              <Link to="/profil" className="header-profile" aria-label="Profil saya">
                {profile?.photo_url ? (
                  <SignedImg src={profile.photo_url} alt="" className="header-avatar" />
                ) : (
                  <Icon name="user" size={20} />
                )}
                <span className="header-profile-name">{profile?.name ?? 'Profil'}</span>
              </Link>
              <button
                type="button"
                className="header-logout"
                aria-label="Keluar"
                title="Keluar"
                onClick={handleSignOut}
              >
                <Icon name="logout" size={20} />
                <span>Keluar</span>
              </button>
            </div>
            {/* Panel dropdown "Lainnya" dirender di luar <nav> (yang
                overflow-x:auto + mask, panel di dalamnya akan terpotong)
                dan diposisikan terhadap header sticky. Hanya siswa yang
                punya item sekunder; di mobile tombolnya sembunyi bersama
                topnav dan panel ditutup saat layar menyempit. */}
            {topMoreOpen && topSecondaryEntries.length > 0 && (
              <div
                ref={topMorePanelRef}
                role="menu"
                aria-label="Menu lainnya"
                style={{
                  position: 'absolute',
                  top: 'calc(100% + 0.5rem)',
                  right: '1rem',
                  zIndex: 30,
                  minWidth: 220,
                  padding: '0.5rem',
                  borderRadius: 12,
                  background: '#F5F7FA',
                  boxShadow: '0 12px 32px rgba(23, 36, 56, 0.28)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.15rem',
                }}
              >
                {topSecondaryEntries.map((e) => {
                  const active = isEntryActive(e)
                  return (
                    <NavLink
                      key={e.to}
                      to={e.to}
                      end={e.end}
                      role="menuitem"
                      aria-current={active ? 'page' : undefined}
                      onClick={() => setTopMoreOpen(false)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.6rem',
                        padding: '0.55rem 0.7rem',
                        borderRadius: 8,
                        fontWeight: 600,
                        fontSize: '0.92rem',
                        textDecoration: 'none',
                        background: active ? '#16865E' : 'transparent',
                        color: active ? '#fff' : '#172438',
                      }}
                    >
                      <Icon name={e.icon} size={18} />
                      <span>{e.label}</span>
                    </NavLink>
                  )
                })}
              </div>
            )}
          </>
        ) : (
          <>
            <div className="guest-header-actions">
              <NavLink to="/webinar" className="guest-webinar-link">
                Webinar &amp; Seminar
              </NavLink>
              {/* Di halaman masuk/daftar tombol header disembunyikan
                  supaya kata Masuk tidak berulang (audit 22 Des 2026). */}
              {location.pathname !== '/login' && location.pathname !== '/register' && (
                <NavLink to="/login" className="guest-login-link">
                  Masuk
                </NavLink>
              )}
              <button
                type="button"
                className="guest-menu-button"
                aria-label={guestMenuOpen ? 'Tutup menu' : 'Buka menu'}
                aria-expanded={guestMenuOpen}
                aria-controls="guest-menu-panel"
                onClick={() => setGuestMenuOpen((v) => !v)}
              >
                <span aria-hidden="true" className="guest-menu-lines"><span /><span /><span /></span>
                <span>Menu</span>
              </button>
            </div>
            {guestMenuOpen && (
              <nav id="guest-menu-panel" className="guest-menu-panel" aria-label="Menu publik">
                {[
                  { to: '/', label: 'Beranda' },
                  { to: '/akademi', label: 'Akademi' },
                  { to: '/sineas-cilik', label: 'Sineas Cilik (SMP)' },
                  { to: '/sineas-muda', label: 'Sineas Muda (SMA/SMK)' },
                  { to: '/webinar', label: 'Webinar & Seminar' },
                  { to: '/pustaka', label: 'Pustaka' },
                  { to: '/jurnal', label: 'Jurnal' },
                ].map((item) => (
                  <NavLink key={item.to} to={item.to} end={item.to === '/'} onClick={() => setGuestMenuOpen(false)}>
                    {item.label}
                  </NavLink>
                ))}
                {/* Tujuan terpisah, satu baris ringkas (audit 22 Des 2026):
                    label gabungan lama menyesatkan karena hanya membuka
                    halaman Tentang. */}
                <div className="guest-menu-sub">
                  <NavLink to="/tentang" onClick={() => setGuestMenuOpen(false)}>Tentang</NavLink>
                  <NavLink to="/legalitas" onClick={() => setGuestMenuOpen(false)}>Legalitas</NavLink>
                  <NavLink to="/bantuan" onClick={() => setGuestMenuOpen(false)}>Bantuan</NavLink>
                </div>
                <div className="guest-menu-cta">
                  <NavLink to="/login" className="guest-menu-login" onClick={() => setGuestMenuOpen(false)}>
                    Masuk
                  </NavLink>
                  <NavLink to="/register" className="guest-menu-register" onClick={() => setGuestMenuOpen(false)}>
                    {registrationOpen ? 'Daftar' : 'Ikut Daftar Tunggu'}
                  </NavLink>
                </div>
              </nav>
            )}
          </>
        )}
      </header>

      {registrationNotice && (
        <div className="notice-box registration-notice" role="status">
          {registrationNotice}{' '}
          <button
            type="button"
            className="link-button"
            onClick={dismissRegistrationNotice}
          >
            Tutup
          </button>
        </div>
      )}

      {showAdminSidebar ? (
        <div className="admin-layout">
          <Suspense fallback={null}>
            <AdminSidebar />
          </Suspense>
          <main className="main">
            <SmpConsentGate>
              <Outlet />
            </SmpConsentGate>
          </main>
        </div>
      ) : (
        <main className="main">
          <SmpConsentGate>
            <Outlet />
          </SmpConsentGate>
        </main>
      )}

      <InstallPrompt />
      <Suspense fallback={null}>
        <SinebotFab />
        <PlatformTour />
      </Suspense>

      {/* Footer (9 Des 2026, dari bedah studioantelope.com): tamu melihat
          4 kolom — Tentang, Jelajahi, Bantuan, Kontak. Tautan sosial media
          (Instagram, YouTube, TikTok) SENGAJA tidak dicantumkan: handle
          akunnya belum terverifikasi di repo/memori — jangan menebak handle.
          Email pengelola terverifikasi di AboutPage.
          10 Des 2026 (perintah Arif, koreksi atas footer peran): saat sudah
          login — siswa, mentor, atau admin — footer jadi MINIMAL: hanya
          merek + slogan + hak cipta. Kolom Jelajahi, Bantuan, dan Kontak
          HILANG. Pengguna login sudah punya nav atas + nav bawah, jadi
          footer gemuk tidak diperlukan. */}
      <footer className="footer">
        {user ? (
          <div className="footer-minimal">
            <p>
              <strong>SINEVERSE</strong> — Your World of Filmmaking
            </p>
            <p>{BRAND.slogan}</p>
            <p className="footer-sub">© SINEVERSE 2026</p>
          </div>
        ) : (
          <>
            {/* Footer Pilihan 1 ATM Notion (23 Des 2026, pilihan Arif):
                brand + kalimat brand di kiri, empat kolom fokus
                (Belajar, Jelajahi, Bantuan, Kontak), bottom bar ramping.
                Semua tautan lama tetap ada. */}
            <div className="footer-grid">
              <div className="footer-col footer-brand-col">
                <div className="footer-brand">
                  <img src="./pwa-192x192.png" alt="Logo SINEVERSE" />
                  <strong>SINEVERSE</strong>
                </div>
                <p className="footer-brand-desc">
                  Belajar film online gratis untuk pelajar se-Indonesia,
                  dibimbing Mentor Sineas.
                </p>
              </div>
              <nav className="footer-col" aria-label="Belajar di SINEVERSE">
                <h3>Belajar</h3>
                <ul>
                  <li><Link to="/akademi">Akademi</Link></li>
                  <li><Link to="/sineas-cilik">Sineas Cilik</Link></li>
                  <li><Link to="/sineas-muda">Sineas Muda</Link></li>
                  <li><Link to="/pustaka">Pustaka</Link></li>
                  <li><Link to="/jurnal">Jurnal</Link></li>
                </ul>
              </nav>
              <nav className="footer-col" aria-label="Jelajahi SINEVERSE">
                <h3>Jelajahi</h3>
                <ul>
                  <li>
                    <a href="/artikel/cara-membuat-film-pendek-untuk-pelajar/">
                      Film Pendek Pelajar
                    </a>
                  </li>
                  <li>
                    <a href="/artikel/ekskul-film-di-sekolah/">Ekskul Film di Sekolah</a>
                  </li>
                  <li><Link to="/webinar">Webinar Umum</Link></li>
                </ul>
              </nav>
              <nav className="footer-col" aria-label="Bantuan">
                <h3>Bantuan</h3>
                <ul>
                  <li><Link to="/bantuan">Pusat Bantuan</Link></li>
                  <li><Link to="/tentang">Tentang SINEVERSE</Link></li>
                  <li><Link to="/sertifikat/verifikasi">Verifikasi Sertifikat</Link></li>
                </ul>
              </nav>
              <div className="footer-col">
                <h3>Kontak</h3>
                <p className="footer-contact-label">Alamat pengelola</p>
                <p>Cikupa, Kabupaten Tangerang, Banten</p>
                <p className="footer-contact-label">Telepon/WhatsApp</p>
                <p>
                  <a href="tel:+6285174000085">085174000085</a>
                </p>
                <p className="footer-contact-label">Email pengelola</p>
                <p>
                  <a href="mailto:admin@sineverse.online">admin@sineverse.online</a>
                </p>
              </div>
              <nav className="footer-col" aria-label="Lainnya">
                <h3>LAINNYA</h3>
                <ul>
                  <li><Link to="/bantuan">FAQ</Link></li>
                  <li><Link to="/syarat">Syarat &amp; Ketentuan</Link></li>
                  <li><Link to="/refund">Kebijakan Pengembalian Dana</Link></li>
                  <li><Link to="/privasi">Ketentuan Privasi</Link></li>
                </ul>
                <Link
                  to="/legalitas"
                  className="pse-badge"
                  aria-label="Terdaftar di KOMDIGI, PSE Lingkup Privat, lihat Legalitas"
                >
                  <span className="pse-badge-small">Terdaftar di</span>
                  <img
                    src="./logo-komdigi.svg"
                    alt="Logo KOMDIGI"
                    className="pse-badge-logo-komdigi"
                    loading="lazy"
                  />
                  <img
                    src="./logo-pse-lingkup-privat.svg"
                    alt="Logo PSE Lingkup Privat"
                    className="pse-badge-logo-pse"
                    loading="lazy"
                  />
                </Link>
                <p className="pse-badge-number">
                  TDPSE 032208.01/DJAI.PSE/12/2026
                </p>
              </nav>
            </div>
            <div className="footer-bottom">
              <span>© SINEVERSE 2026</span>
              <span aria-hidden="true">·</span>
              <span>NIB 1812260080343</span>
              <span aria-hidden="true">·</span>
              <Link to="/legalitas">Legalitas</Link>
              <span className="footer-bottom-spacer" />
              <span className="footer-domain">sineverse.online</span>
            </div>
          </>
        )}
      </footer>

      {user && (
        <nav className={`bottomnav${isSmp ? ' bottomnav-smp' : ''}`} aria-label="Navigasi bawah">
          {bottomEntries.map((e) => (
            <NavLink
              key={e.to}
              to={e.to}
              end={e.end}
              // (.bottomnav-item.active di index.css; className fungsi
              // menggantikan perilaku 'active' default NavLink.)
              className={({ isActive }) =>
                `bottomnav-item${isActive || isPrefixActive(e) ? ' active' : ''}`
              }
              onClick={() => setMoreOpen(false)}
            >
              <span className="bottomnav-icon">
                <Icon name={e.icon} size={22} />
                {e.to === '/komunitas' && communityUnread > 0 ? (
                  <span className="nav-badge">{badgeLabel(communityUnread)}</span>
                ) : null}
              </span>
              <span>{e.shortLabel ?? e.label}</span>
            </NavLink>
          ))}
          {!isSmp && (
            <button
              type="button"
              className={`bottomnav-item${moreOpen ? ' active' : ''}`}
              aria-expanded={moreOpen}
              aria-label="Menu lainnya"
              onClick={() => setMoreOpen((v) => !v)}
            >
              <Icon name="more" size={22} />
              <span>Lainnya</span>
            </button>
          )}
        </nav>
      )}

      {user && !isSmp && moreOpen && (
        <div
          className="more-sheet-backdrop"
          onClick={() => setMoreOpen(false)}
          aria-hidden="true"
        />
      )}
      {user && !isSmp && moreOpen && (
        <div className="more-sheet" role="dialog" aria-label="Menu lainnya">
          <div className="more-sheet-head">
            <strong>Menu Lainnya</strong>
            <button
              type="button"
              className="more-sheet-close"
              aria-label="Tutup menu"
              onClick={() => setMoreOpen(false)}
            >
              <Icon name="close" size={20} />
            </button>
          </div>
          <div className="more-sheet-grid">
            {allEntries.map((e) => (
              <NavLink
                key={e.to}
                to={e.to}
                end={e.end}
                // (.more-sheet-item.active di index.css; className fungsi
                // menggantikan perilaku 'active' default NavLink.)
                className={({ isActive }) =>
                  `more-sheet-item${isActive || isPrefixActive(e) ? ' active' : ''}`
                }
                onClick={() => setMoreOpen(false)}
              >
                <Icon name={e.icon} size={20} />
                <span>{e.label}</span>
                {e.to === '/komunitas' && communityUnread > 0 ? (
                  <span className="nav-badge nav-badge-inline">{badgeLabel(communityUnread)}</span>
                ) : null}
              </NavLink>
            ))}
          </div>
          {role !== 'founder' && (
          <div className="more-sheet-section">
            <strong className="more-sheet-section-title">Tentang &amp; Ketentuan</strong>
            <div className="more-sheet-grid">
              <NavLink to="/tentang" className="more-sheet-item" onClick={() => setMoreOpen(false)}>
                <Icon name="info" size={20} />
                <span>Tentang</span>
              </NavLink>
              <NavLink to="/privasi" className="more-sheet-item" onClick={() => setMoreOpen(false)}>
                <Icon name="shield" size={20} />
                <span>Privasi</span>
              </NavLink>
              <NavLink to="/syarat" className="more-sheet-item" onClick={() => setMoreOpen(false)}>
                <Icon name="fileText" size={20} />
                <span>Syarat</span>
              </NavLink>
              <NavLink to="/bantuan" className="more-sheet-item" onClick={() => setMoreOpen(false)}>
                <Icon name="message" size={20} />
                <span>Bantuan &amp; FAQ</span>
              </NavLink>
            </div>
          </div>
          )}
          <button type="button" className="btn btn-ghost btn-block" onClick={handleSignOut}>
            Keluar
          </button>
        </div>
      )}
    </div>
  )
}
