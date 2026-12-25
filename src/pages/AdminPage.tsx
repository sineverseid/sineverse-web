// SINEVERSE — Admin Panel (role admin only, route-guarded di App.tsx):
// ringkasan, lamaran mentor (setujui/tolak — persetujuan mengubah peran
// lewat trigger database, aplikasi TIDAK PERNAH mengubah profiles.role
// dari client), klaim mengampu + pembagian mentor kurikulum, verifikasi
// sekolah, usulan komunitas + hapus komunitas, pengumuman, progress lengkap.
import { useEffect, useRef, useState } from 'react'
import SignedImg from '../components/SignedImg'
import type { FormEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { countUsersByRole } from '../lib/counts'
import { fmtDate, isMissingColumnError } from '../lib/guarded'
import {
  courseJenjang,
  jenjangLabel,
  jenjangListLabel,
  JENJANG_OPTIONS,
} from '../lib/jenjang'
import { fetchMentorGroupSummary } from '../lib/mentorGroup'
import type { MentorGroupSummary } from '../lib/mentorGroup'
import {
  ANNOUNCEMENT_TARGETS,
  announcementStatusLabel,
  announcementTargetLabel,
  announcementTargetNeedsCourse,
  createAnnouncement,
  deleteAnnouncement,
  signedAnnouncementUrl,
  updateAnnouncement,
} from '../lib/announcements'
import type { AnnouncementTarget } from '../lib/announcements'
import {
  ADMIN_TEST_EMAIL_DEFAULT,
  deleteAttachment,
  emailStatusLabel,
  emailTemplateLabel,
  fetchAttachments,
  fetchLogs,
  fetchTemplates,
  invokeWelcomeEmailForUser,
  processQueuedEmails,
  resendEmail,
  sendTestEmail,
  updateTemplate,
  uploadAttachment,
} from '../lib/emailManagement'
import type { EmailAttachment, EmailLog, EmailTemplate, EmailTemplateKey } from '../lib/emailManagement'
import { decideMentorApplication, decideSchoolSubmission, fetchCourses, fetchMentorApplications, fetchProfileNames, fetchProvinces, fetchRefNameMap, fetchRegencies, fetchSchoolSubmissions, invalidateCatalogCache, logAudit, sendNotification, supabase } from '../lib/supabase'
import type { Announcement, CommunityProposal, Course, CourseClaim, Jenjang, MentorApplication, RefProvince, RefRegency, School, SchoolSubmission } from '../lib/types'
import PageHeader from '../components/PageHeader'
import { friendlyError } from '../lib/friendlyError'

// Direktori sekolah (Verifikasi Sekolah): 20 baris per halaman.
const SCHOOL_PAGE_SIZE = 20

// Nama sekolah di data referensi tersimpan ALL-CAPS — tampilkan Title
// Case di UI saja (data di database tidak diubah). Akronim umum
// dipertahankan kapital; kata berisi angka (mis. "1") dan huruf tunggal
// (mis. "X") dibiarkan apa adanya.
const SCHOOL_NAME_ACRONYMS = new Set([
  'SMA', 'SMAN', 'SMAS', 'SMK', 'SMKN', 'SMKS', 'MA', 'MAN', 'MAS',
  'MTS', 'MTs', 'MTsN', 'MTsS', 'MI', 'MIN', 'MIS', 'SD', 'SDN', 'SDS',
  'SDIT', 'SMP', 'SMPN', 'SMPS', 'STM', 'STMN', 'SPK', 'IT', 'TK', 'TKA',
  'KB', 'PAUD', 'SLB', 'SLBN', 'SMALB', 'SMAK', 'SKB', 'PKBM', 'LPK',
  'BPK', 'PGRI', 'YPI', 'YPP',
])

function toTitleCaseName(name: string): string {
  return name
    .split(/\s+/)
    .map((w) => {
      if (!w) return w
      if (SCHOOL_NAME_ACRONYMS.has(w)) return w
      if (/\d/.test(w)) return w
      if (w.length === 1) return w
      return w
        .split('-')
        .map((part) => (part ? part.charAt(0).toUpperCase() + part.slice(1).toLowerCase() : part))
        .join('-')
    })
    .join(' ')
}

/** ISO timestamptz -> nilai input datetime-local (waktu lokal, YYYY-MM-DDTHH:mm). */
function toLocalInputValue(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

interface ProgressRow {
  userId: string
  name: string
  courses: number
  completed: number
  inProgress: number
}

// Status lamaran mentor dalam Bahasa Indonesia (bukan mentah "pending").
function mentorStatusLabel(status: string): string {
  if (status === 'pending') return 'Menunggu persetujuan'
  if (status === 'approved') return 'Disetujui'
  if (status === 'rejected') return 'Ditolak'
  if (status === 'revision_required') return 'Diminta revisi'
  return status
}

// Penjaga persetujuan lamaran mentor: lamaran TIDAK boleh disetujui
// bila alasan kosong atau pernyataan sukarela belum disetujui.
// Mengembalikan alasan penolakan persetujuan (untuk title tombol,
// teks di dekat tombol, dan penolakan di handler), atau null bila
// lamaran boleh disetujui. Penolakan/revisi tidak terpengaruh.
function mentorApprovalBlock(app: MentorApplication): string | null {
  const missing: string[] = []
  if (!app.reason?.trim()) missing.push('alasan lamaran kosong')
  if (!app.volunteer_agreed) missing.push('pernyataan sukarela belum disetujui')
  if (missing.length === 0) return null
  return `Belum bisa disetujui: ${missing.join(' dan ')}. Minta revisi agar pelamar melengkapinya, atau tolak lamaran ini.`
}

// Status pengajuan sekolah dalam Bahasa Indonesia.
function schoolSubmissionStatusLabel(status: string): string {
  if (status === 'pending') return 'Menunggu'
  if (status === 'approved') return 'Disetujui'
  if (status === 'rejected') return 'Ditolak'
  return status
}

// Beban mentor (jumlah course + submission belum dinilai) untuk SEMUA mentor
// sekaligus: rantai batch 4 query (modules → lessons → assignments →
// submissions belum dinilai), lalu dihitung per course di JS.
// Sebelumnya: 4 query SEQUENTIAL per course, di dalam loop per mentor.
async function fetchMentorLoad(
  mentors: { id: string; name: string | null }[],
  courseList: Course[],
): Promise<{ name: string; courses: number; pending: number }[]> {
  const mentorIds = new Set(mentors.map((m) => m.id))
  const mentorCourses = courseList.filter((c) => c.mentor_id && mentorIds.has(c.mentor_id))
  const pendingByCourse = new Map<string, number>()
  if (mentorCourses.length > 0) {
    const { data: mods } = await supabase
      .from('modules')
      .select('id,course_id')
      .in('course_id', mentorCourses.map((c) => c.id))
    const modRows = (mods ?? []) as { id: string; course_id: string }[]
    const modCourse = new Map(modRows.map((m) => [m.id, m.course_id]))
    if (modRows.length > 0) {
      const { data: lessons } = await supabase
        .from('lessons')
        .select('id,module_id')
        .in('module_id', modRows.map((m) => m.id))
      const lessonRows = (lessons ?? []) as { id: string; module_id: string }[]
      const lessonCourse = new Map(lessonRows.map((l) => [l.id, modCourse.get(l.module_id) ?? '']))
      if (lessonRows.length > 0) {
        const { data: assigns } = await supabase
          .from('assignments')
          .select('id,lesson_id')
          .in('lesson_id', lessonRows.map((l) => l.id))
        const assignRows = (assigns ?? []) as { id: string; lesson_id: string }[]
        const assignCourse = new Map(assignRows.map((a) => [a.id, lessonCourse.get(a.lesson_id) ?? '']))
        if (assignRows.length > 0) {
          const { data: subs } = await supabase
            .from('submissions')
            .select('assignment_id')
            .in('assignment_id', assignRows.map((a) => a.id))
            .is('score', null)
          for (const s of (subs ?? []) as { assignment_id: string }[]) {
            const cid = assignCourse.get(s.assignment_id)
            if (!cid) continue
            pendingByCourse.set(cid, (pendingByCourse.get(cid) ?? 0) + 1)
          }
        }
      }
    }
  }
  return mentors.map((m) => {
    const mine = courseList.filter((c) => c.mentor_id === m.id)
    let pending = 0
    for (const c of mine) pending += pendingByCourse.get(c.id) ?? 0
    return { name: m.name ?? 'Mentor', courses: mine.length, pending }
  })
}

export default function AdminPage() {
  const { user, profile } = useAuth()
  const location = useLocation()
  const [counts, setCounts] = useState({ users: 0, siswa: 0, mentor: 0, admin: 0, courses: 0, enrollments: 0, pendingApps: 0, openReports: 0 })
  const [apps, setApps] = useState<MentorApplication[]>([])
  const [claims, setClaims] = useState<CourseClaim[]>([])
  // Penolakan klaim meminta alasan (migrasi 022: decision_note).
  const [rejectingClaimId, setRejectingClaimId] = useState<string | null>(null)
  const [rejectReason, setRejectReason] = useState('')
  // Pengajuan sekolah manual + nama wilayah untuk tampilannya (migrasi 027).
  const [schoolSubs, setSchoolSubs] = useState<SchoolSubmission[]>([])
  const [provinceNames, setProvinceNames] = useState<Map<string, string>>(new Map())
  const [regencyNames, setRegencyNames] = useState<Map<string, string>>(new Map())
  // Tab filter lamaran mentor (jumlah asli dari apps, termasuk 0).
  // LC10: default "Semua" — sebelumnya "Menunggu (0)" terpilih padahal
  // kosong, sehingga satu-satunya lamaran (Disetujui) tersembunyi.
  const [appTab, setAppTab] = useState<'all' | 'pending' | 'approved' | 'rejected' | 'revision_required'>('all')
  // Ringkasan Ruang Komunikasi Mentor (Fase 1, migrasi 060/061).
  const [groupSummary, setGroupSummary] = useState<MentorGroupSummary | null>(null)
  const [groupSummaryFailed, setGroupSummaryFailed] = useState(false)
  // Penolakan/revisi lamaran mentor meminta catatan (migrasi 027).
  const [appAction, setAppAction] = useState<{ id: string; kind: 'reject' | 'revision' } | null>(null)
  const [appNote, setAppNote] = useState('')
  // Penolakan pengajuan sekolah meminta alasan (migrasi 027).
  const [rejectingSubId, setRejectingSubId] = useState<string | null>(null)
  const [subNote, setSubNote] = useState('')
  const [courses, setCourses] = useState<Course[]>([])
  // Direktori sekolah (Verifikasi Sekolah): TIDAK lagi memuat 1.000 baris
  // sekaligus seperti sebelumnya — daftar difilter di server (provinsi /
  // kab-kota / status / pencarian nama atau NPSN) dan dipaginasi 20 per
  // halaman. schools.province / schools.regency menyimpan NAMA referensi
  // (bukan kode), jadi filter memakai nama; select menyimpan kode hanya
  // untuk menjalankan cascade kab/kota.
  const [provinces, setProvinces] = useState<RefProvince[]>([])
  const [regencies, setRegencies] = useState<RefRegency[]>([])
  const [schoolSearch, setSchoolSearch] = useState('')
  const [schoolSearchDebounced, setSchoolSearchDebounced] = useState('')
  const [schoolProvince, setSchoolProvince] = useState('') // kode provinsi
  const [schoolRegency, setSchoolRegency] = useState('') // kode kab/kota
  // Default "Belum terverifikasi": daftar "Semua Status" menampilkan
  // 26.663 sekolah (mayoritas sudah terverifikasi) sehingga sekolah yang
  // belum terverifikasi terkubur di bawah. Admin bisa kembali ke "Semua
  // Status" lewat filter bila perlu.
  const [schoolStatus, setSchoolStatus] = useState<'all' | 'verified' | 'unverified'>('unverified')
  // Apakah admin sudah memilih filter status sendiri? Selama belum,
  // filter boleh menyesuaikan otomatis mengikuti hitungan (lihat efek
  // di bawah); begitu admin memilih sendiri, pilihan itu tidak diganggu.
  const [schoolStatusTouched, setSchoolStatusTouched] = useState(false)
  // Fase 1 jenjang (migrasi 090): filter jenjang direktori sekolah.
  // schoolJenjangReady=false bila kolomnya belum ada di server.
  const [schoolJenjang, setSchoolJenjang] = useState<'all' | Jenjang | 'belum'>('all')
  const [schoolJenjangReady, setSchoolJenjangReady] = useState(true)
  const [schoolPage, setSchoolPage] = useState(0)
  const [schoolRows, setSchoolRows] = useState<School[]>([])
  const [schoolTotal, setSchoolTotal] = useState(0)
  const [schoolLoading, setSchoolLoading] = useState(true)
  const [schoolError, setSchoolError] = useState<string | null>(null)
  // Ringkasan jumlah sekolah per status (mengikuti filter provinsi /
  // kab-kota / pencarian yang aktif, tanpa filter status).
  // filterKey mencatat filter (provinsi|kab-kota|pencarian) yang berlaku
  // saat hitungan diambil, supaya penyesuaian otomatis filter status
  // tidak bertindak atas hitungan basi dari filter sebelumnya.
  const [schoolCounts, setSchoolCounts] = useState<{ total: number; verified: number; unverified: number; filterKey: string } | null>(null)
  // Konfirmasi dua langkah "Batalkan Verifikasi" di dalam halaman.
  const [confirmUnverifyId, setConfirmUnverifyId] = useState<string | null>(null)
  const [proposals, setProposals] = useState<CommunityProposal[]>([])
  // K11: kunci klik ganda "Setujui & Buat" — tanpa ini dua klik cepat
  // membuat dua komunitas bernama sama + dua baris anggota + dua audit log.
  const [decidingProposalId, setDecidingProposalId] = useState<string | null>(null)
  const [communities, setCommunities] = useState<{ id: string; name: string }[]>([])
  // Hapus komunitas memakai konfirmasi dua langkah di dalam halaman
  // (bukan window.confirm — dialog bawaan browser tidak muncul di
  // semua lingkungan dan tidak enak di HP).
  const [confirmDeleteCommunityId, setConfirmDeleteCommunityId] = useState<string | null>(null)
  const [progress, setProgress] = useState<ProgressRow[]>([])
  const [mentorLoad, setMentorLoad] = useState<{ name: string; courses: number; pending: number }[]>([])
  const [names, setNames] = useState<Map<string, string>>(new Map())
  // Foto profil pelamar untuk avatar kartu lamaran (diambil dari query
  // profiles yang sama, tanpa query tambahan).
  const [photos, setPhotos] = useState<Map<string, string | null>>(new Map())
  const [loading, setLoading] = useState(true)
  // Data sekunder (progress siswa + beban mentor, di dalam <details>
  // tertutup di bawah) dimuat terpisah dan TIDAK memblokir halaman:
  // panel tampil begitu data inti siap, bagian ini menyusul.
  const [secondaryLoading, setSecondaryLoading] = useState(true)
  // Penjaga urutan: hasil loadSecondary lama tidak boleh menimpa yang baru.
  const secondarySeq = useRef(0)
  const [secondaryError, setSecondaryError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const [annTitle, setAnnTitle] = useState('')
  const [annBody, setAnnBody] = useState('')
  // Fase 4 (067): target menggantikan scope lama (scope diturunkan dari
  // target di lib). Plus jadwal terbit, pin, lampiran, dan mode edit.
  const [annTarget, setAnnTarget] = useState<AnnouncementTarget>('all')
  const [annCourse, setAnnCourse] = useState('')
  const [annPublishAt, setAnnPublishAt] = useState('')
  const [annPinned, setAnnPinned] = useState(false)
  const [annFile, setAnnFile] = useState<File | null>(null)
  const [annRemoveAttachment, setAnnRemoveAttachment] = useState(false)
  const [editingAnn, setEditingAnn] = useState<Announcement | null>(null)
  const [announcements, setAnnouncements] = useState<Announcement[]>([])

  // Email Management (Fase 5, migrasi 069): template + lampiran + riwayat.
  // Dimuat terpisah dari load() dan TIDAK BOLEH merusak panel bila migrasi
  // 069 belum diterapkan — seksi menampilkan pesan jujur sebagai gantinya.
  const [emailTemplates, setEmailTemplates] = useState<EmailTemplate[]>([])
  const [emailDrafts, setEmailDrafts] = useState<Record<string, { subject: string; body_html: string; is_active: boolean }>>({})
  const [emailAttachments, setEmailAttachments] = useState<EmailAttachment[]>([])
  const [emailLogs, setEmailLogs] = useState<EmailLog[]>([])
  const [emailLoading, setEmailLoading] = useState(true)
  const [emailUnavailable, setEmailUnavailable] = useState(false)
  const [emailNotice, setEmailNotice] = useState<string | null>(null)
  const [emailPreview, setEmailPreview] = useState<Record<string, 'desktop' | 'mobile' | null>>({})
  const [testTemplate, setTestTemplate] = useState<EmailTemplateKey>('welcome_student')
  const [testEmail, setTestEmail] = useState(ADMIN_TEST_EMAIL_DEFAULT)
  const [uploadCourse, setUploadCourse] = useState('')
  const [uploadFile, setUploadFile] = useState<File | null>(null)
  const [newCourseTitle, setNewCourseTitle] = useState('')
  const [newCourseDesc, setNewCourseDesc] = useState('')
  const [newCourseCategory, setNewCourseCategory] = useState('')
  // LB10: Buat Course kini punya mentor + level; setelah dibuat, admin
  // langsung diarahkan ke Course Builder course itu (bukan form minimal
  // yang berhenti di "tanpa mentor").
  const [newCourseMentor, setNewCourseMentor] = useState('')
  const [newCourseLevel, setNewCourseLevel] = useState('')
  // Fase 1 jenjang (migrasi 090): jenjang kursus baru, bawaan SMA+SMK
  // (jalur yang sudah berjalan). Kursus SMP nanti dibuat dengan SMP saja.
  const [newCourseJenjang, setNewCourseJenjang] = useState<Jenjang[]>(['sma', 'smk'])
  const [createdCourseId, setCreatedCourseId] = useState<string | null>(null)
  // B65: satu kunci busy per aksi keputusan — tombol dinonaktifkan selama
  // proses supaya klik ganda tidak menjalankan aksi dua kali.
  const [busyKey, setBusyKey] = useState<string | null>(null)
  const [assignCourse, setAssignCourse] = useState('')
  const [assignMentor, setAssignMentor] = useState('')
  const [mentors, setMentors] = useState<{ id: string; name: string | null }[]>([])

  // Data sekunder Panel Admin: progress lengkap siswa (seluruh baris
  // lesson_progress + enrollments) dan beban mentor (rantai query
  // modules → lessons → assignments → submissions). Keduanya hanya
  // tampil di <details> tertutup di bagian bawah, jadi dimuat terpisah
  // dan tidak lagi memblokir seluruh halaman. Kegagalan di sini tidak
  // merusak panel — bagian terkait menampilkan pesan jujur.
  async function loadSecondary(
    profs: { id: string; name: string | null; role: string }[],
    courseList: Course[],
  ) {
    const seq = ++secondarySeq.current
    setSecondaryLoading(true)
    try {
      const mentors = profs.filter((p) => p.role === 'mentor')
      const [{ data: progData, error: progErr }, { data: enrData, error: enrRowsErr }, loadRows] =
        await Promise.all([
          supabase.from('lesson_progress').select('user_id,status'),
          supabase.from('enrollments').select('user_id,course_id'),
          fetchMentorLoad(mentors, courseList),
        ])
      const failed = (
        [
          ['progres pelajaran', progErr],
          ['pendaftaran (baris)', enrRowsErr],
        ] as const
      )
        .filter(([, e]) => e)
        .map(([name, e]) => `${name} (${friendlyError(e, 'gagal')})`)
      if (failed.length > 0) {
        throw new Error(`Gagal memuat progres/beban mentor: ${failed.join('; ')}.`)
      }
      if (seq !== secondarySeq.current) return
      const liveCourseIds = new Set(courseList.map((c) => c.id))
      // Kelompokkan sekali per siswa (Map) — sebelumnya tiap siswa
      // memfilter ulang seluruh baris progress/enrollment.
      const progByUser = new Map<string, { completed: number; inProgress: number }>()
      for (const r of (progData ?? []) as { user_id: string; status: string }[]) {
        const entry = progByUser.get(r.user_id) ?? { completed: 0, inProgress: 0 }
        if (r.status === 'completed') entry.completed += 1
        else if (r.status === 'in_progress') entry.inProgress += 1
        progByUser.set(r.user_id, entry)
      }
      const coursesByUser = new Map<string, number>()
      for (const e of (enrData ?? []) as { user_id: string; course_id: string }[]) {
        // Hanya hitung enrollment yang coursenya masih ada — baris
        // enrollment yatim (course sudah tidak ada) tidak dihitung,
        // supaya angkanya sama dengan yang tampil di Akademi.
        if (!liveCourseIds.has(e.course_id)) continue
        coursesByUser.set(e.user_id, (coursesByUser.get(e.user_id) ?? 0) + 1)
      }
      setProgress(
        profs
          .filter((p) => p.role === 'siswa')
          .map((p) => ({
            userId: p.id,
            name: p.name ?? 'Siswa',
            courses: coursesByUser.get(p.id) ?? 0,
            completed: progByUser.get(p.id)?.completed ?? 0,
            inProgress: progByUser.get(p.id)?.inProgress ?? 0,
          })),
      )
      if (seq !== secondarySeq.current) return
      setMentorLoad(loadRows)
      setSecondaryError(null)
    } catch (err) {
      if (seq !== secondarySeq.current) return
      setSecondaryError(friendlyError(err, 'Gagal memuat progres/beban mentor.'))
    } finally {
      if (seq === secondarySeq.current) setSecondaryLoading(false)
    }
  }

  async function load() {
    try {
      // Data INTI: semua fetch tingkat atas independen — jalankan paralel
      // (Promise.all). Nama wilayah (ref_provinces/ref_regencies) tidak
      // bergantung pada data lain, jadi ikut batch ini, bukan menunggu
      // batch kedua. Progress siswa + beban mentor = data sekunder,
      // dimuat loadSecondary() tanpa memblokir halaman.
      // B61 (K13): .error tiap query DIPERIKSA — bila satu query gagal
      // (RLS/jaringan), panel menampilkan error-box, bukan "0 pengguna ·
      // 0 enrollment" yang menyamarkan kegagalan sebagai angka 0.
      // fetchCourses / fetchMentorApplications / fetchSchoolSubmissions
      // sudah melempar sendiri bila gagal.
      const [
        { data: profiles, error: profilesErr },
        { count: enrCount, error: enrCountErr },
        courseList,
        appData,
        { data: claimData, error: claimErr },
        { data: propData, error: propErr },
        { data: commData, error: commErr },
        { data: repData, error: repErr },
        { data: annData, error: annErr },
        subData,
        provMap,
        regMap,
      ] = await Promise.all([
        supabase.from('profiles').select('id,name,role,photo_url'),
        supabase.from('enrollments').select('id', { count: 'exact', head: true }),
        fetchCourses(),
        fetchMentorApplications(),
        supabase.from('course_claims').select('*').order('created_at', { ascending: false }),
        supabase.from('community_proposals').select('*').eq('status', 'pending').order('created_at'),
        supabase.from('communities').select('id,name').order('name'),
        supabase.from('discussion_reports').select('id').eq('status', 'open'),
        supabase.from('announcements').select('*').order('created_at', { ascending: false }).limit(20),
        fetchSchoolSubmissions(),
        fetchRefNameMap('ref_provinces'),
        fetchRefNameMap('ref_regencies'),
      ])
      const failedSources = (
        [
          ['profil', profilesErr],
          ['pendaftaran (hitung)', enrCountErr],
          ['klaim kursus', claimErr],
          ['usulan komunitas', propErr],
          ['komunitas', commErr],
          ['laporan diskusi', repErr],
          ['pengumuman', annErr],
        ] as const
      )
        .filter(([, e]) => e)
        .map(([name, e]) => `${name} (${friendlyError(e, 'gagal')})`)
      if (failedSources.length > 0) {
        throw new Error(`Gagal memuat Panel Admin: ${failedSources.join('; ')}.`)
      }
      const profs = (profiles ?? []) as { id: string; name: string | null; role: string; photo_url: string | null }[]
      // Data sekunder mulai dimuat sekarang juga, sejajar dengan nama
      // profil di bawah — halaman tidak menunggunya.
      void loadSecondary(profs, courseList)
      // Nama profil bergantung pada daftar profil (id-nya), jadi satu
      // putaran query setelah batch inti; nama dipakai kartu lamaran/
      // klaim, jadi tetap ditunggu sebelum halaman tampil.
      const namesMap = await fetchProfileNames(profs.map((p) => p.id))
      setNames(namesMap)
      setPhotos(new Map(profs.map((p) => [p.id, p.photo_url ?? null])))
      setProvinceNames(provMap)
      setRegencyNames(regMap)
      // K13: hitung pengguna lewat helper bersama (lib/counts.ts) supaya
      // angka yang sama di Beranda admin, Analitik, dan halaman ini
      // didefinisikan satu kali.
      const roleCounts = countUsersByRole(profs)
      setCounts({
        users: roleCounts.total,
        siswa: roleCounts.siswa,
        mentor: roleCounts.mentor,
        admin: roleCounts.admin,
        courses: courseList.length,
        enrollments: enrCount ?? 0,
        pendingApps: appData.filter((a) => a.status === 'pending').length,
        openReports: (repData ?? []).length,
      })
      setApps(appData)
      setSchoolSubs(subData)
      setClaims((claimData ?? []) as CourseClaim[])
      setCourses(courseList)
      setProposals((propData ?? []) as CommunityProposal[])
      setCommunities((commData ?? []) as { id: string; name: string }[])
      setAnnouncements((annData ?? []) as Announcement[])
      setMentors(profs.filter((p) => p.role === 'mentor').map((p) => ({ id: p.id, name: p.name })))
    } catch (err) {
      setError(friendlyError(err, 'Gagal memuat Panel Admin.'))
    } finally {
      setLoading(false)
    }
  }

  // Email Management (Fase 5): dimuat terpisah; bila migrasi 069 belum
  // diterapkan, seksi menampilkan pesan jujur, bukan angka 0.
  async function loadEmail() {
    try {
      const [templates, logs, attachments] = await Promise.all([
        fetchTemplates(),
        fetchLogs(50),
        fetchAttachments('welcome_mentor'),
      ])
      setEmailTemplates(templates)
      setEmailDrafts(Object.fromEntries(templates.map((t) => [t.key, { subject: t.subject, body_html: t.body_html, is_active: t.is_active }])))
      setEmailLogs(logs)
      setEmailAttachments(attachments)
      setEmailUnavailable(false)
    } catch {
      setEmailUnavailable(true)
    } finally {
      setEmailLoading(false)
    }
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    void loadEmail()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Ringkasan grup mentor dimuat terpisah dan TIDAK boleh merusak panel:
  // bila migrasi 060/061 belum ada, kartu menampilkan pesan jujur.
  useEffect(() => {
    if (!user) return
    let cancelled = false
    fetchMentorGroupSummary(user.id)
      .then((s) => {
        if (!cancelled) setGroupSummary(s)
      })
      .catch(() => {
        if (!cancelled) setGroupSummaryFailed(true)
      })
    return () => {
      cancelled = true
    }
  }, [user?.id])

  // Lompat ke section bila dibuka lewat tautan hash dari Beranda admin
  // (mis. /admin#lamaran-mentor) — setelah data selesai dimuat.
  // Bila targetnya <details> yang masih tertutup (mis. #komunitas),
  // buka dulu supaya isinya terlihat, baru gulir ke sana.
  useEffect(() => {
    if (loading || !location.hash) return
    const el = document.querySelector(location.hash)
    if (!el) return
    if (el instanceof HTMLDetailsElement) el.open = true
    el.scrollIntoView()
  }, [loading, location.hash])

  // Daftar provinsi untuk filter direktori sekolah (di-cache).
  useEffect(() => {
    let cancelled = false
    void fetchProvinces().then((rows) => { if (!cancelled) setProvinces(rows) })
    return () => { cancelled = true }
  }, [])

  // Daftar kab/kota mengikuti provinsi yang dipilih di filter.
  useEffect(() => {
    if (!schoolProvince) {
      setRegencies([])
      return
    }
    let cancelled = false
    void fetchRegencies(schoolProvince).then((rows) => { if (!cancelled) setRegencies(rows) })
    return () => { cancelled = true }
  }, [schoolProvince])

  // Pencarian sekolah (nama/NPSN) didebounce 300 ms supaya tiap ketikan
  // tidak langsung menembak database.
  useEffect(() => {
    const t = setTimeout(() => setSchoolSearchDebounced(schoolSearch), 300)
    return () => clearTimeout(t)
  }, [schoolSearch])

  // Direktori sekolah: difilter di server + dipaginasi. Berjalan tiap
  // filter/halaman berubah; provinsi dan kab/kota difilter berdasarkan
  // NAMA referensi yang tersimpan di schools.province / schools.regency.
  useEffect(() => {
    let cancelled = false
    setSchoolLoading(true)
    setSchoolError(null)
    // Daftar dimuat ulang (filter/halaman berubah) — konfirmasi
    // "Batalkan Verifikasi" yang masih terbuka ikut dibatalkan.
    setConfirmUnverifyId(null)
    const provinceName = provinces.find((p) => p.code === schoolProvince)?.name
    const regencyName = regencies.find((r) => r.code === schoolRegency)?.name
    const buildSchoolQuery = (withJenjang: boolean) => {
      let query = supabase.from('schools').select('*', { count: 'exact' })
      if (provinceName) query = query.eq('province', provinceName)
      if (regencyName) query = query.eq('regency', regencyName)
      if (schoolStatus !== 'all') query = query.eq('is_verified', schoolStatus === 'verified')
      if (withJenjang && schoolJenjang !== 'all') {
        query =
          schoolJenjang === 'belum'
            ? query.is('jenjang', null)
            : query.eq('jenjang', schoolJenjang)
      }
      const q = schoolSearchDebounced.trim()
      if (q.length > 0) {
        const safe = q.replace(/[%(),]/g, '')
        const npsnQ = q.replace(/\D/g, '')
        const orParts = [`name.ilike.%${safe}%`]
        if (npsnQ) orParts.push(`npsn.eq.${npsnQ}`)
        query = query.or(orParts.join(','))
      }
      return query
        .order('name')
        .range(schoolPage * SCHOOL_PAGE_SIZE, schoolPage * SCHOOL_PAGE_SIZE + SCHOOL_PAGE_SIZE - 1)
    }
    void (async () => {
      let { data, count, error: qErr } = await buildSchoolQuery(true)
      // Migrasi 090 belum diterapkan: kolom jenjang belum ada — ulangi
      // tanpa filter jenjang, direktori tetap jalan seperti sebelumnya.
      if (qErr && schoolJenjang !== 'all' && isMissingColumnError(qErr)) {
        if (!cancelled) setSchoolJenjangReady(false)
        ;({ data, count, error: qErr } = await buildSchoolQuery(false))
      } else if (!qErr && !cancelled) {
        setSchoolJenjangReady(true)
      }
      if (cancelled) return
      if (qErr) setSchoolError(friendlyError(qErr, 'Gagal memuat daftar sekolah.', { context: true }))
      else {
        setSchoolRows((data ?? []) as School[])
        setSchoolTotal(count ?? 0)
      }
      setSchoolLoading(false)
    })()
    return () => { cancelled = true }
  }, [provinces, regencies, schoolProvince, schoolRegency, schoolStatus, schoolJenjang, schoolSearchDebounced, schoolPage])

  // Ringkasan jumlah sekolah per status — mengikuti filter provinsi /
  // kab-kota / pencarian yang aktif, tanpa filter status. Dua query
  // hitung (head) supaya tidak memuat baris.
  useEffect(() => {
    let cancelled = false
    const provinceName = provinces.find((p) => p.code === schoolProvince)?.name
    const regencyName = regencies.find((r) => r.code === schoolRegency)?.name
    const buildCountQuery = (verified: boolean, withJenjang: boolean) => {
      let q = supabase.from('schools').select('*', { count: 'exact', head: true }).eq('is_verified', verified)
      if (provinceName) q = q.eq('province', provinceName)
      if (regencyName) q = q.eq('regency', regencyName)
      if (withJenjang && schoolJenjang !== 'all') {
        q = schoolJenjang === 'belum' ? q.is('jenjang', null) : q.eq('jenjang', schoolJenjang)
      }
      const s = schoolSearchDebounced.trim()
      if (s.length > 0) {
        const safe = s.replace(/[%(),]/g, '')
        const npsnQ = s.replace(/\D/g, '')
        const orParts = [`name.ilike.%${safe}%`]
        if (npsnQ) orParts.push(`npsn.eq.${npsnQ}`)
        q = q.or(orParts.join(','))
      }
      return q
    }
    void (async () => {
      let [vRes, uRes] = await Promise.all([buildCountQuery(true, true), buildCountQuery(false, true)])
      if (
        schoolJenjang !== 'all' &&
        ((vRes.error && isMissingColumnError(vRes.error)) ||
          (uRes.error && isMissingColumnError(uRes.error)))
      ) {
        ;[vRes, uRes] = await Promise.all([buildCountQuery(true, false), buildCountQuery(false, false)])
      }
      if (cancelled) return
      if (vRes.error || uRes.error) return
      const verified = vRes.count ?? 0
      const unverified = uRes.count ?? 0
      setSchoolCounts({
        total: verified + unverified,
        verified,
        unverified,
        filterKey: `${provinceName ?? ''}|${regencyName ?? ''}|${schoolSearchDebounced.trim()}|${schoolJenjang}`,
      })
    })()
    return () => { cancelled = true }
  }, [provinces, regencies, schoolProvince, schoolRegency, schoolJenjang, schoolSearchDebounced])

  // Penyesuaian otomatis filter status sekolah — HANYA selama admin
  // belum memilih filter status sendiri dan hitungan yang dipakai
  // adalah hitungan tanpa filter lain (filterKey '||', bukan hitungan
  // hasil pencarian/provinsi). Default "Belum terverifikasi" menjaga
  // sekolah yang menunggu tidak terkubur di antara 26 ribuan sekolah;
  // tetapi bila yang belum terverifikasi sudah 0, daftar kosong itu
  // membingungkan, jadi beralih ke "Semua Status". Sebaliknya, bila
  // kemudian ada lagi yang belum terverifikasi (mis. verifikasi
  // dibatalkan), kembali ke "Belum terverifikasi" supaya tidak terkubur.
  useEffect(() => {
    if (schoolStatusTouched || !schoolCounts || schoolCounts.filterKey !== '|||all') return
    if (schoolCounts.unverified === 0 && schoolCounts.total > 0 && schoolStatus === 'unverified') {
      setSchoolStatus('all')
      setSchoolPage(0)
    } else if (schoolCounts.unverified > 0 && schoolStatus === 'all') {
      setSchoolStatus('unverified')
      setSchoolPage(0)
    }
  }, [schoolCounts, schoolStatus, schoolStatusTouched])

  if (profile?.role !== 'admin') {
    return (
      <div className="page">
        <h1>Panel Admin</h1>
        <p className="empty">Halaman ini hanya untuk admin.</p>
      </div>
    )
  }
  if (loading) {
    // Kerangka halaman lebih dulu (header + kartu ringkasan) supaya
    // admin tidak menatap halaman kosong selama data inti dimuat.
    return (
      <div className="page" aria-busy="true">
        <PageHeader
          icon="admin"
          title="Panel Admin"
          subtitle="Kelola pengguna, mentor, sekolah, kursus, komunitas, acara, dan platform."
        />
        <p className="muted" role="status">Memuat Panel Admin…</p>
        <div className="stat-grid" aria-hidden="true">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="stat-card admin-skeleton-card" />
          ))}
        </div>
      </div>
    )
  }
  if (error) return <div className="page"><p className="error-box">{error}</p></div>

  async function decideApp(
    app: MentorApplication,
    decision: 'approved' | 'rejected' | 'revision_required',
    note = '',
  ) {
    if (!user) return
    // Penjaga persetujuan (pertahanan berlapis, selain tombol nonaktif):
    // alasan kosong / sukarela belum disetujui tidak boleh lolos walau
    // handler dipanggil dari jalur lain. Tolak/revisi tetap boleh.
    if (decision === 'approved') {
      const block = mentorApprovalBlock(app)
      if (block) {
        setNotice(block)
        return
      }
    }
    // B65: tolak pemanggilan kedua selagi satu keputusan masih berjalan.
    const key = `app-${app.id}-${decision}`
    if (busyKey) return
    setBusyKey(key)
    try {
      // Hanya status + catatan yang diubah dari client. Trigger
      // promote_mentor_on_approval di database yang mengubah profiles.role
      // menjadi 'mentor' saat lamaran disetujui.
      try {
        await decideMentorApplication(app, decision, note, user.id)
      } catch (err) {
        setNotice(friendlyError(err, 'Gagal menyimpan keputusan. Coba lagi.'))
        return
      }
      const action =
        decision === 'approved'
          ? 'mentor_application.approved'
          : decision === 'rejected'
            ? 'mentor_application.rejected'
            : 'mentor_application.revision_required'
      await logAudit(action, 'mentor_applications', app.id, { user_id: app.user_id })
      // Fase 5 (fallback jalur 2): trigger database sudah mengantre email
      // sambutan/penolakan; pemanggilan ini memastikan email terkirim walau
      // pg_net belum dikonfigurasi. Best-effort: kegagalan email TIDAK
      // BOLEH mengubah hasil keputusan lamaran — hanya dicatat di notice.
      let emailNote = ''
      if (decision === 'approved' || decision === 'rejected') {
        try {
          const sent = await invokeWelcomeEmailForUser(
            decision === 'approved' ? 'welcome_mentor' : 'mentor_rejected',
            app.user_id,
          )
          if (sent.deduped) emailNote = ' Email sambutan sudah pernah terkirim sebelumnya.'
          else if (sent.status === 'sent') emailNote = ' Email sambutan terkirim.'
        } catch (err) {
          emailNote = ` Email sambutan gagal dikirim (${friendlyError(err, 'kesalahan layanan email')}) — cek Email History atau kirim ulang dari sana.`
        }
      }
      setNotice(
        decision === 'approved'
          ? `Lamaran mentor disetujui. Peran pengguna kini mentor.${emailNote}`
          : decision === 'rejected'
            ? `Lamaran mentor ditolak. Alasan tersimpan dan terlihat oleh pelamar.${emailNote}`
            : 'Lamaran diminta revisi. Catatan tersimpan dan terlihat oleh pelamar.',
      )
      setAppAction(null)
      setAppNote('')
      // Muat ulang panel dan email independen — paralel, bukan berurutan.
      await Promise.all([load(), loadEmail()])
    } finally {
      setBusyKey(null)
    }
  }

  // ---- Email Management (Fase 5) ----
  async function handleSaveEmailTemplate(key: EmailTemplateKey) {
    const draft = emailDrafts[key]
    if (!draft || !user) return
    setBusyKey(`email-tpl-${key}`)
    try {
      await updateTemplate(key, draft)
      setEmailNotice(`Template ${emailTemplateLabel(key)} disimpan.`)
      await loadEmail()
    } catch (err) {
      setEmailNotice(friendlyError(err, 'Gagal menyimpan template.'))
    } finally {
      setBusyKey(null)
    }
  }

  async function handleSendTestEmail() {
    if (!user) return
    setBusyKey('email-test')
    try {
      const res = await sendTestEmail(testTemplate, testEmail.trim())
      setEmailNotice(
        res.status === 'sent'
          ? `Test email ${emailTemplateLabel(testTemplate)} terkirim ke ${testEmail.trim()}.`
          : `Test email gagal (${res.status ?? 'tidak diketahui'}). Cek Email History untuk detail error.`,
      )
      await loadEmail()
    } catch (err) {
      setEmailNotice(friendlyError(err, 'Gagal mengirim test email.'))
    } finally {
      setBusyKey(null)
    }
  }

  async function handleUploadEmailAttachment() {
    if (!user || !uploadFile) return
    setBusyKey('email-upload')
    try {
      await uploadAttachment('welcome_mentor', uploadFile, uploadCourse || null, user.id)
      setEmailNotice(`Lampiran ${uploadFile.name} diunggah${uploadCourse ? ' untuk kursus yang dipilih' : ' sebagai dokumen default'}.`)
      setUploadFile(null)
      await loadEmail()
    } catch (err) {
      setEmailNotice(friendlyError(err, 'Gagal mengunggah lampiran.'))
    } finally {
      setBusyKey(null)
    }
  }

  async function handleDeleteEmailAttachment(att: EmailAttachment) {
    if (!window.confirm(`Hapus lampiran "${att.file_name}"? Email sambutan mentor berikutnya tidak akan menyertakannya.`)) return
    setBusyKey(`email-att-${att.id}`)
    try {
      await deleteAttachment(att.id)
      setEmailNotice(`Lampiran ${att.file_name} dihapus.`)
      await loadEmail()
    } catch (err) {
      setEmailNotice(friendlyError(err, 'Gagal menghapus lampiran.'))
    } finally {
      setBusyKey(null)
    }
  }

  async function handleResendEmail(log: EmailLog) {
    setBusyKey(`email-resend-${log.id}`)
    try {
      const res = await resendEmail(log.id)
      setEmailNotice(
        res.deduped
          ? 'Email ini sudah berstatus terkirim — tidak dikirim ulang.'
          : res.status === 'sent'
            ? `Email ke ${log.recipient_email} terkirim ulang.`
            : `Kirim ulang gagal (${res.status ?? 'tidak diketahui'}).`,
      )
      await loadEmail()
    } catch (err) {
      setEmailNotice(friendlyError(err, 'Gagal mengirim ulang.'))
    } finally {
      setBusyKey(null)
    }
  }

  async function handleProcessQueuedEmails() {
    setBusyKey('email-process-queue')
    try {
      const res = await processQueuedEmails()
      setEmailNotice(`Antrean diproses: ${res.processed ?? 0} email.`)
      await loadEmail()
    } catch (err) {
      setEmailNotice(friendlyError(err, 'Gagal memproses antrean.'))
    } finally {
      setBusyKey(null)
    }
  }

  /** Pratinjau template: ganti token dengan contoh supaya admin melihat hasil akhirnya. */
  function emailPreviewHtml(t: EmailTemplate): string {
    return t.body_html
      .replaceAll('{Nama Siswa}', 'Nama Contoh')
      .replaceAll('{Nama Mentor}', 'Nama Contoh')
      .replaceAll('{Nama}', 'Nama Contoh')
      .replaceAll('{{NAMA}}', 'Nama Contoh')
      .replaceAll('{{CTA_URL}}', '#')
  }

  async function decideSub(sub: SchoolSubmission, decision: 'approved' | 'rejected', note = '') {
    if (!user) return
    // B65: kunci busy per baris keputusan.
    const key = `sub-${sub.id}-${decision}`
    if (busyKey) return
    setBusyKey(key)
    try {
      // Setujui: sekolah dibuat (bila belum ada yang cocok) lalu ditautkan
      // ke pengajuan + profil pengaju. Tolak: alasan tersimpan.
      try {
        await decideSchoolSubmission(sub, decision, note, user.id)
      } catch (err) {
        setNotice(friendlyError(err, 'Gagal menyimpan keputusan. Coba lagi.'))
        return
      }
      await logAudit(
        decision === 'approved' ? 'school_submission.approved' : 'school_submission.rejected',
        'school_submissions',
        sub.id,
        { user_id: sub.user_id },
      )
      setNotice(
        decision === 'approved'
          ? 'Pengajuan sekolah disetujui — sekolah ditambahkan dan ditautkan ke pengaju.'
          : 'Pengajuan sekolah ditolak. Alasan tersimpan dan terlihat oleh pengaju.',
      )
      setRejectingSubId(null)
      setSubNote('')
      await load()
    } finally {
      setBusyKey(null)
    }
  }

  /**
   * Beri tahu pendaftar waitlist bahwa course sudah memiliki mentor dan
   * bisa mulai dikerjakan (best-effort; gagal kirim tidak membatalkan
   * penetapan mentor).
   */
  async function notifyWaitlist(courseId: string, courseTitle: string) {
    try {
      const { data } = await supabase.from('waitlist').select('user_id').eq('course_id', courseId)
      const rows = (data ?? []) as { user_id: string }[]
      await Promise.all(rows.map((w) =>
        sendNotification(
          w.user_id,
          'mentor_assigned',
          `Mentor ditugaskan: ${courseTitle}`,
          `Kursus "${courseTitle}" sudah memiliki mentor dan bisa mulai dikerjakan.`,
          { course_id: courseId },
        ).catch(() => undefined),
      ))
    } catch {
      // Best-effort saja.
    }
  }

  async function decideClaim(claim: CourseClaim, approve: boolean, note?: string) {
    // P74: klaim tidak bisa disetujui bila course sudah bermentor atau
    // pengaju bukan mentor — jangan tandai "Disetujui" tanpa penetapan.
    if (approve) {
      const targetCourse = courses.find((x) => x.id === claim.course_id)
      const applicantIsMentor = mentors.some((m) => m.id === claim.mentor_id)
      if (targetCourse?.mentor_id || !applicantIsMentor) {
        setNotice(
          'Klaim ini tidak bisa disetujui: ' +
            (targetCourse?.mentor_id
              ? 'kursus sudah memiliki mentor.'
              : 'pengaju bukan mentor.'),
        )
        return
      }
    }
    // B65: kunci busy per baris klaim.
    const key = `claim-${claim.id}-${approve ? 'approved' : 'rejected'}`
    if (busyKey) return
    setBusyKey(key)
    try {
      const reason = (note ?? '').trim()
      const { error: updErr } = await supabase
        .from('course_claims')
        .update({
          status: approve ? 'approved' : 'rejected',
          decided_by: user?.id ?? null,
          // Alasan penolakan tersimpan (migrasi 022) dan terlihat oleh mentor.
          decision_note: approve ? null : (reason || null),
        })
        .eq('id', claim.id)
      if (updErr) {
        setNotice(friendlyError(updErr, 'Gagal menyimpan keputusan klaim.', { context: true }))
        return
      }
      await logAudit(approve ? 'course_claim.approved' : 'course_claim.rejected', 'course_claims', claim.id, { course_id: claim.course_id, mentor_id: claim.mentor_id })
      if (approve) {
        // Belt-and-braces di samping trigger migrasi 022: tetapkan mentor
        // langsung dari client juga — tapi dengan dua syarat yang sama
        // seperti trigger: pengaju harus ber-peran mentor, dan course
        // masih tanpa mentor (update bersyarat .is('mentor_id', null)).
        // Notifikasi persetujuan + notifikasi waitlist dikirim oleh
        // trigger database, jadi client TIDAK mengirimnya lagi
        // (menghindari notifikasi ganda).
        const course = courses.find((x) => x.id === claim.course_id)
        const isMentorClaim = mentors.some((m) => m.id === claim.mentor_id)
        if (course && isMentorClaim && !course.mentor_id) {
          const { error: assignErr } = await supabase
            .from('courses')
            .update({ mentor_id: claim.mentor_id })
            .eq('id', claim.course_id)
            .is('mentor_id', null)
          if (assignErr) {
            setNotice(friendlyError(assignErr, 'Klaim disetujui, tetapi penetapan mentor gagal.', { context: true }) + ' Tetapkan manual di "Pembagian Mentor Kurikulum" di bawah.')
          } else {
            invalidateCatalogCache()
            setNotice('Klaim mengampu disetujui. Mentor otomatis ditetapkan untuk kursus ini.')
          }
        } else if (course?.mentor_id) {
          setNotice('Klaim disetujui, tetapi kursus ini sudah memiliki mentor — penetapan tidak diubah.')
        } else {
          setNotice('Klaim disetujui, tetapi pengaju bukan mentor — kursus tetap tanpa mentor.')
        }
      } else {
        // Penolakan tidak disentuh trigger: client yang memberi tahu mentor.
        await sendNotification(
          claim.mentor_id,
          'claim_rejected',
          'Pengajuan mengampu ditolak',
          reason ? `Alasan: ${reason}` : 'Pengajuan mengampu kamu ditolak admin.',
          { course_id: claim.course_id, claim_id: claim.id },
        ).catch(() => undefined)
        setNotice('Klaim mengampu ditolak.' + (reason ? ' Alasan tersimpan dan terlihat oleh mentor.' : ''))
      }
      setRejectingClaimId(null)
      setRejectReason('')
      await load()
    } finally {
      setBusyKey(null)
    }
  }

  async function handleAssignMentor(e: FormEvent) {
    e.preventDefault()
    if (!assignCourse) return
    const { error: updErr } = await supabase
      .from('courses')
      .update({ mentor_id: assignMentor || null })
      .eq('id', assignCourse)
    if (updErr) setNotice(friendlyError(updErr, 'Gagal menetapkan mentor kursus.', { context: true }))
    else {
      await logAudit('course.mentor_assigned', 'courses', assignCourse, { mentor_id: assignMentor || null })
      invalidateCatalogCache()
      if (assignMentor) {
        const assignedCourse = courses.find((x) => x.id === assignCourse)
        if (assignedCourse) await notifyWaitlist(assignCourse, assignedCourse.title)
      }
      setNotice(assignMentor ? 'Mentor ditetapkan untuk kursus ini.' : 'Mentor dilepas — kursus kembali tanpa mentor.')
      setAssignCourse('')
      setAssignMentor('')
      await load()
    }
  }

  async function handleCreateCourse(e: FormEvent) {
    e.preventDefault()
    if (!newCourseTitle.trim()) return
    if (newCourseJenjang.length === 0) {
      setNotice('Pilih minimal satu jenjang untuk kursus baru.')
      return
    }
    // LB10: mentor + level ikut tersimpan saat buat (bukan lagi "tanpa
    // mentor" saja); durasi tidak ada kolomnya di tabel courses — isi
    // konten/durasi diatur dari Course Builder setelah course dibuat.
    const row: Record<string, unknown> = {
      title: newCourseTitle.trim(),
      description: newCourseDesc.trim() || null,
      category: newCourseCategory.trim() || null,
      mentor_id: newCourseMentor || null,
      level: newCourseLevel || null,
      jenjang: newCourseJenjang,
    }
    let { data, error: insErr } = await supabase.from('courses').insert(row).select('id').single()
    // Migrasi 090 belum diterapkan: kolom jenjang belum ada — ulangi
    // tanpa jenjang (kursus baru tetap Sineas Muda seperti sekarang).
    if (insErr && isMissingColumnError(insErr)) {
      delete row['jenjang']
      ;({ data, error: insErr } = await supabase.from('courses').insert(row).select('id').single())
    }
    if (insErr) setNotice(friendlyError(insErr, 'Gagal menambah kursus.', { context: true }))
    else {
      invalidateCatalogCache()
      const newId = (data as { id: string } | null)?.id ?? null
      setCreatedCourseId(newId)
      setNotice(
        newCourseMentor
          ? 'Kursus baru dibuat dengan mentor. Lengkapi bagian, pelajaran, dan durasi dari Penyusun Kursus.'
          : 'Kursus baru dibuat (tanpa mentor — mentor bisa mengajukan lewat "Ajukan untuk Mengampu"). Lengkapi konten dari Penyusun Kursus.',
      )
      setNewCourseTitle('')
      setNewCourseDesc('')
      setNewCourseCategory('')
      setNewCourseMentor('')
      setNewCourseLevel('')
      setNewCourseJenjang(['sma', 'smk'])
      await load()
    }
  }

  async function handleVerifySchool(school: School, verify: boolean) {
    // "Batalkan Verifikasi" dikonfirmasi dua langkah di dalam halaman
    // (bukan window.confirm — dialog bawaan browser tidak muncul di
    // semua lingkungan dan tidak enak di HP). Verifikasi biasa tetap
    // langsung. Bila baris terakhir di halaman ini keluar dari filter,
    // turun satu halaman supaya halaman tidak kosong.
    setConfirmUnverifyId(null)
    const { error: updErr } = await supabase.from('schools').update({ is_verified: verify }).eq('id', school.id)
    if (updErr) setNotice(friendlyError(updErr, 'Gagal mengubah status verifikasi sekolah.', { context: true }))
    else {
      await logAudit(verify ? 'school.verified' : 'school.unverified', 'schools', school.id, {})
      // Perbarui baris di tempat — tanpa memuat ulang seluruh Admin
      // Panel. Bila status baru tidak lagi cocok dengan filter status
      // yang aktif, baris keluar dari daftar (total ikut berkurang).
      const stillMatches = schoolStatus === 'all' || (schoolStatus === 'verified') === verify
      if (stillMatches) {
        setSchoolRows((rows) => rows.map((r) => (r.id === school.id ? { ...r, is_verified: verify } : r)))
      } else {
        const remaining = schoolRows.filter((r) => r.id !== school.id)
        setSchoolRows(remaining)
        setSchoolTotal((t) => Math.max(0, t - 1))
        if (remaining.length === 0 && schoolPage > 0) setSchoolPage((p) => Math.max(0, p - 1))
      }
      // Hitungan per status ikut diperbarui di tempat (baris ini berada
      // di dalam filter aktif, jadi penyesuaiannya tepat) — tanpa ini
      // angka "Belum terverifikasi" basi dan penyesuaian otomatis
      // filter status tidak pernah terpicu setelah verifikasi terakhir.
      if (school.is_verified !== verify) {
        setSchoolCounts((prev) =>
          prev
            ? {
                ...prev,
                verified: Math.max(0, prev.verified + (verify ? 1 : -1)),
                unverified: Math.max(0, prev.unverified + (verify ? -1 : 1)),
              }
            : prev,
        )
      }
      setNotice(`Sekolah ${school.name} ${verify ? 'diverifikasi' : 'batal diverifikasi'}.`)
    }
  }

  async function decideProposal(p: CommunityProposal, approve: boolean) {
    // K11: tolak pemanggilan kedua selagi satu keputusan masih berjalan,
    // dan hanya putuskan usulan yang masih pending (pengaman lintas tab).
    if (decidingProposalId) return
    setDecidingProposalId(p.id)
    try {
      const { data: updated, error: updErr } = await supabase
        .from('community_proposals')
        .update({ status: approve ? 'approved' : 'rejected', decided_by: user?.id ?? null })
        .eq('id', p.id)
        .eq('status', 'pending')
        .select('id')
      if (updErr) {
        setNotice(friendlyError(updErr, 'Gagal menyimpan keputusan usulan komunitas.', { context: true }))
        return
      }
      if (!updated || updated.length === 0) {
        setNotice('Usulan ini sudah diputuskan sebelumnya.')
        return
      }
      if (approve) {
        // Persetujuan membuat komunitas + menggabungkan pengusul.
        const { data: comm, error: cErr } = await supabase
          .from('communities')
          .insert({ name: p.name, description: p.description, created_by: p.proposer_id, is_approved: true })
          .select()
          .single()
        if (cErr) {
          setNotice(friendlyError(cErr, 'Gagal membuat komunitas.', { context: true }))
          return
        }
        // K11: kegagalan insert anggota JANGAN ditelan — komunitas setengah
        // jadi harus dilaporkan keras, bukan dibiarkan tanpa anggota.
        const { error: mErr } = await supabase.from('community_members').insert({
          community_id: (comm as { id: string }).id,
          user_id: p.proposer_id,
          role: 'member',
        })
        if (mErr) {
          setNotice(
            friendlyError(mErr, `Komunitas "${p.name}" berhasil dibuat, tetapi pengusul gagal ditambahkan sebagai anggota.`, { context: true }) + ' Tambahkan pengusul dari halaman komunitas atau hapus komunitas ini dan putuskan ulang usulannya.',
          )
          await load()
          return
        }
        await logAudit('community_proposal.approved', 'community_proposals', p.id, { community_id: (comm as { id: string }).id })
        setNotice(`Komunitas "${p.name}" dibuat dan pengusul langsung menjadi anggotanya.`)
      } else {
        setNotice('Usulan komunitas ditolak.')
      }
      await load()
    } finally {
      setDecidingProposalId(null)
    }
  }

  async function handleDeleteCommunity(id: string, name: string) {
    const { error: delErr } = await supabase.from('communities').delete().eq('id', id)
    setConfirmDeleteCommunityId(null)
    if (delErr) setNotice(friendlyError(delErr, 'Gagal menghapus komunitas.', { context: true }))
    else {
      await logAudit('community.deleted', 'communities', id, { name })
      invalidateCatalogCache()
      setNotice(`Komunitas "${name}" dihapus.`)
      await load()
    }
  }

  function resetAnnouncementForm() {
    setAnnTitle('')
    setAnnBody('')
    setAnnTarget('all')
    setAnnCourse('')
    setAnnPublishAt('')
    setAnnPinned(false)
    setAnnFile(null)
    setAnnRemoveAttachment(false)
    setEditingAnn(null)
  }

  /** Simpan pengumuman (buat baru atau edit) — draf atau terbitkan. */
  async function handleSaveAnnouncement(e: { preventDefault: () => void }, action: 'draft' | 'publish') {
    e.preventDefault()
    if (!user || !annTitle.trim()) return
    if (announcementTargetNeedsCourse(annTarget) && !annCourse) {
      setNotice('Pilih kursus dulu untuk target ini.')
      return
    }
    const publishAtIso = annPublishAt ? new Date(annPublishAt).toISOString() : null
    try {
      if (editingAnn) {
        const updated = await updateAnnouncement(editingAnn.id, user.id, {
          title: annTitle,
          body: annBody,
          target: annTarget,
          courseId: annCourse || null,
          file: annFile,
          removeAttachment: annRemoveAttachment && !annFile,
          publishAt: publishAtIso,
          publishAtTouched: true,
          isPinned: annPinned,
          action,
        })
        await logAudit(
          action === 'publish' ? 'announcement.published' : 'announcement.updated',
          'announcements',
          updated.id,
          { target: updated.target ?? null, status: updated.status ?? null },
        )
        setNotice(action === 'publish' ? 'Pengumuman diperbarui dan diterbitkan.' : 'Pengumuman diperbarui sebagai draf.')
      } else {
        const created = await createAnnouncement({
          userId: user.id,
          title: annTitle,
          body: annBody,
          target: annTarget,
          courseId: annCourse || null,
          file: annFile,
          publishAt: publishAtIso,
          isPinned: annPinned,
          action,
        })
        await logAudit(
          action === 'publish' ? 'announcement.published' : 'announcement.created',
          'announcements',
          created.id,
          { target: created.target ?? null, status: created.status ?? null },
        )
        setNotice(
          action === 'publish'
            ? (created.status === 'scheduled' ? 'Pengumuman terjadwal — akan terbit pada waktunya.' : 'Pengumuman diterbitkan.')
            : 'Pengumuman disimpan sebagai draf.',
        )
      }
      resetAnnouncementForm()
      await load()
    } catch (err) {
      setNotice(friendlyError(err, 'Gagal menyimpan pengumuman.'))
    }
  }

  function handleEditAnnouncement(a: Announcement) {
    setEditingAnn(a)
    setAnnTitle(a.title)
    setAnnBody(a.body ?? '')
    setAnnTarget((a.target as AnnouncementTarget) ?? 'all')
    setAnnCourse(a.course_id ?? '')
    setAnnPublishAt(a.publish_at ? toLocalInputValue(a.publish_at) : '')
    setAnnPinned(a.is_pinned ?? false)
    setAnnFile(null)
    setAnnRemoveAttachment(false)
    document.getElementById('pengumuman')?.scrollIntoView({ behavior: 'smooth' })
  }

  async function handleDeleteAnnouncement(id: string) {
    // B65: kunci busy per pengumuman.
    const key = `ann-${id}`
    if (busyKey) return
    setBusyKey(key)
    try {
      await deleteAnnouncement(id)
      await logAudit('announcement.deleted', 'announcements', id, {})
      setNotice('Pengumuman dihapus.')
      await load()
    } catch (err) {
      setNotice(friendlyError(err, 'Gagal menghapus pengumuman.'))
    } finally {
      setBusyKey(null)
    }
  }

  // Pengumuman hanya diubah penulisnya (migrasi 128). Admin boleh
  // menurunkan pengumuman siapa pun demi keselamatan; tercatat audit.
  async function handleUnpublishAnnouncement(a: Announcement) {
    const key = `ann-${a.id}`
    if (busyKey) return
    if (!window.confirm(`Turunkan pengumuman "${a.title}" demi keselamatan? Isinya tidak diubah dan tindakan ini tercatat.`)) return
    setBusyKey(key)
    try {
      const { error } = await supabase
        .from('announcements')
        .update({ status: 'draft' })
        .eq('id', a.id)
      if (error) throw error
      setNotice('Pengumuman diturunkan (draf). Penulisnya yang dapat menerbitkan kembali.')
      await load()
    } catch (err) {
      setNotice(friendlyError(err, 'Gagal menurunkan pengumuman.'))
    } finally {
      setBusyKey(null)
    }
  }

  // Admin menerbitkan/menurunkan kursus (draf mentor, migrasi 128).
  async function handleToggleCoursePublished(c: Course) {
    const key = `course-pub-${c.id}`
    if (busyKey) return
    const next = c.is_published === false
    if (!window.confirm(next
      ? `Terbitkan kursus "${c.title}"? Kursus akan terlihat siswa jenjangnya.`
      : `Turunkan kursus "${c.title}" dari tayang?`)) return
    setBusyKey(key)
    try {
      const { error } = await supabase
        .from('courses')
        .update({ is_published: next })
        .eq('id', c.id)
      if (error) throw error
      invalidateCatalogCache()
      setNotice(next ? `Kursus "${c.title}" diterbitkan.` : `Kursus "${c.title}" diturunkan.`)
      await load()
    } catch (err) {
      setNotice(friendlyError(err, 'Gagal mengubah status tayang kursus.'))
    } finally {
      setBusyKey(null)
    }
  }

  async function handleOpenAnnouncementAttachment(a: Announcement) {
    if (!a.attachment_path) return
    try {
      const url = await signedAnnouncementUrl(a.attachment_path)
      window.open(url, '_blank', 'noopener,noreferrer')
    } catch (err) {
      setNotice(friendlyError(err, 'Lampiran tidak bisa dibuka saat ini.'))
    }
  }

  // Jumlah lamaran per status (asli dari apps) + daftar yang tampil di tab aktif.
  const appTabCounts = {
    all: apps.length,
    pending: apps.filter((a) => a.status === 'pending').length,
    revision_required: apps.filter((a) => a.status === 'revision_required').length,
    approved: apps.filter((a) => a.status === 'approved').length,
    rejected: apps.filter((a) => a.status === 'rejected').length,
  }
  const visibleApps = appTab === 'all' ? apps : apps.filter((a) => a.status === appTab)

  // Antrean yang masih menunggu aksi — untuk kartu "Perlu Tindakan".
  // proposals hanya memuat yang berstatus pending (query .eq('status',
  // 'pending') di load()), jadi proposals.length = jumlah yang menunggu.
  const pendingClaims = claims.filter((c) => c.status === 'pending').length
  const pendingSchoolSubs = schoolSubs.filter((s) => s.status === 'pending').length
  const pendingProposals = proposals.length
  const unverifiedSchools = schoolCounts?.unverified ?? null
  const actionTotal =
    counts.pendingApps + pendingClaims + pendingSchoolSubs + pendingProposals + (unverifiedSchools ?? 0)
  // schoolCounts dimuat terpisah dan bisa null sesaat — selama belum
  // diketahui, jangan tampilkan "semua sudah ditangani".
  const allClear = schoolCounts !== null && actionTotal === 0

  return (
    <div className="page">
      <PageHeader
        icon="admin"
        title="Panel Admin"
        subtitle="Kelola pengguna, mentor, sekolah, kursus, komunitas, acara, dan platform."
      />
      {notice && <p className="notice-box">{notice}</p>}

      <section className="section" id="ringkasan">
        <div className="dash-section-head"><h2>Ringkasan</h2><Link className="dash-more" to="/admin/pengguna">Lihat Semua →</Link></div>
        <div className="stat-grid">
          <div className="stat-card">
            <span className="stat-num">{counts.users}</span>
            <span className="stat-label">Pengguna</span>
            <span className="muted" style={{ display: 'block', fontSize: '0.85rem' }}>Siswa {counts.siswa} · Mentor {counts.mentor} · Admin {counts.admin}</span>
            <Link to="/admin/pengguna">Lihat pengguna →</Link>
          </div>
          <div className="stat-card">
            <span className="stat-num">{counts.courses}</span>
            <span className="stat-label">Kursus</span>
            <Link to="/admin/sections">Kelola bagian &amp; pelajaran →</Link>
          </div>
          <div className="stat-card">
            <span className="stat-num">{counts.enrollments}</span>
            <span className="stat-label">Pendaftaran (terdaftar)</span>
            <Link to="/admin/enrollment">Lihat pendaftaran →</Link>
          </div>
          <div className="stat-card">
            <span className="stat-num">{counts.pendingApps}</span>
            <span className="stat-label">Lamaran mentor menunggu</span>
            <Link to="/admin#lamaran-mentor">Lihat lamaran →</Link>
          </div>
          <div className="stat-card">
            <span className="stat-num">{counts.openReports}</span>
            <span className="stat-label">Laporan diskusi terbuka</span>
            <Link to="/admin/moderasi">Moderasi →</Link>
          </div>
        </div>
      </section>

      {/* Perlu Tindakan: hanya antrean yang masih menunggu aksi — angka
          + nama + tautan ke detailnya. Bila kosong, dasbor menyatakan
          semua sudah ditangani (bukan menampilkan daftar kosong). */}
      <section className="section" id="perlu-tindakan">
        <div className="dash-section-head"><h2>Perlu Tindakan</h2></div>
        {allClear ? (
          <p className="empty">Semua sudah ditangani — tidak ada lamaran, klaim, pengajuan, usulan, atau verifikasi sekolah yang menunggu.</p>
        ) : (
          <ul className="list">
            {counts.pendingApps > 0 && (
              <li className="list-row">
                <div className="list-row-main">
                  <p className="list-row-title">Lamaran Mentor — {counts.pendingApps} menunggu keputusan</p>
                  <p className="muted">{apps.filter((a) => a.status === 'pending').slice(0, 3).map((a) => names.get(a.user_id) ?? 'Pelamar').join(', ')}{counts.pendingApps > 3 ? ` +${counts.pendingApps - 3} lagi` : ''}</p>
                </div>
                <Link className="btn btn-primary btn-small list-row-action" to="/admin#lamaran-mentor">Lihat →</Link>
              </li>
            )}
            {pendingClaims > 0 && (
              <li className="list-row">
                <div className="list-row-main">
                  <p className="list-row-title">Pengajuan Mengampu — {pendingClaims} menunggu keputusan</p>
                  <p className="muted">{claims.filter((c) => c.status === 'pending').slice(0, 3).map((c) => courses.find((x) => x.id === c.course_id)?.title ?? 'Kursus').join(', ')}{pendingClaims > 3 ? ` +${pendingClaims - 3} lagi` : ''}</p>
                </div>
                <Link className="btn btn-primary btn-small list-row-action" to="/admin#klaim-mengampu">Lihat →</Link>
              </li>
            )}
            {pendingSchoolSubs > 0 && (
              <li className="list-row">
                <div className="list-row-main">
                  <p className="list-row-title">Pengajuan Sekolah Manual — {pendingSchoolSubs} menunggu keputusan</p>
                  <p className="muted">{schoolSubs.filter((s) => s.status === 'pending').slice(0, 3).map((s) => s.name).join(', ')}{pendingSchoolSubs > 3 ? ` +${pendingSchoolSubs - 3} lagi` : ''}</p>
                </div>
                <Link className="btn btn-primary btn-small list-row-action" to="/admin#pengajuan-sekolah">Lihat →</Link>
              </li>
            )}
            {(unverifiedSchools === null || unverifiedSchools > 0) && (
              <li className="list-row">
                <div className="list-row-main">
                  <p className="list-row-title">Verifikasi Sekolah — {unverifiedSchools === null ? '…' : unverifiedSchools.toLocaleString('id-ID')} belum terverifikasi</p>
                  <p className="muted">Jumlah mengikuti filter direktori yang aktif.</p>
                </div>
                <Link className="btn btn-primary btn-small list-row-action" to="/admin#verifikasi-sekolah">Lihat →</Link>
              </li>
            )}
            {pendingProposals > 0 && (
              <li className="list-row">
                <div className="list-row-main">
                  <p className="list-row-title">Usulan Komunitas — {pendingProposals} menunggu keputusan</p>
                  <p className="muted">{proposals.slice(0, 3).map((p) => p.name).join(', ')}{pendingProposals > 3 ? ` +${pendingProposals - 3} lagi` : ''}</p>
                </div>
                <Link className="btn btn-primary btn-small list-row-action" to="/admin#komunitas">Lihat →</Link>
              </li>
            )}
          </ul>
        )}
      </section>

      {/* Ruang Komunikasi Mentor (Fase 1, migrasi 060/061) — grup resmi
          admin + mentor; ringkasan unread + pesan terakhir. Tertutup
          secara default supaya dasbor tetap ringkas. */}
      <details className="bagian builder-details">
        <summary>
          Ruang Komunikasi Mentor
          {groupSummary && groupSummary.unread > 0 ? ` (${groupSummary.unread} belum dibaca)` : ''}
        </summary>
        {groupSummaryFailed ? (
          <p className="muted">
            Ringkasan grup belum bisa dimuat — grup chat mentor belum aktif di server.
          </p>
        ) : !groupSummary ? (
          <p className="muted">Memuat ringkasan grup…</p>
        ) : (
          <>
            <p>
              {groupSummary.unread > 0
                ? `${groupSummary.unread} pesan belum dibaca.`
                : 'Semua pesan sudah dibaca.'}
            </p>
            {/* Pesan dipotong 120 karakter — title menyimpan teks
                lengkap supaya tetap bisa dibaca penuh. */}
            {groupSummary.latest ? (
              <p className="muted" title={groupSummary.latest.body}>
                Terakhir dari {groupSummary.latest.senderName} ·{' '}
                {fmtDate(groupSummary.latest.createdAt)}: {groupSummary.latest.body.slice(0, 120)}
                {groupSummary.latest.body.length > 120 ? '…' : ''}
              </p>
            ) : (
              <p className="muted">Belum ada pesan di grup.</p>
            )}
          </>
        )}
        <p>
          <Link to="/komunitas-mentor" className="btn btn-primary">
            Buka Ruang Komunikasi Mentor
          </Link>
        </p>
      </details>

      <section className="section" id="lamaran-mentor">
        <div className="dash-section-head"><h2>Lamaran Mentor</h2></div>
        <div className="pill-tabs" role="tablist" aria-label="Filter lamaran mentor">
          <button type="button" className={appTab === 'all' ? 'pill-tab active' : 'pill-tab'} onClick={() => setAppTab('all')}>Semua ({appTabCounts.all})</button>
          <button type="button" className={appTab === 'pending' ? 'pill-tab active' : 'pill-tab'} onClick={() => setAppTab('pending')}>Menunggu ({appTabCounts.pending})</button>
          <button type="button" className={appTab === 'revision_required' ? 'pill-tab active' : 'pill-tab'} onClick={() => setAppTab('revision_required')}>Revisi ({appTabCounts.revision_required})</button>
          <button type="button" className={appTab === 'approved' ? 'pill-tab active' : 'pill-tab'} onClick={() => setAppTab('approved')}>Disetujui ({appTabCounts.approved})</button>
          <button type="button" className={appTab === 'rejected' ? 'pill-tab active' : 'pill-tab'} onClick={() => setAppTab('rejected')}>Ditolak ({appTabCounts.rejected})</button>
        </div>
        {visibleApps.length === 0 ? <p className="empty">{appTab === 'all' ? 'Belum ada lamaran mentor.' : 'Tidak ada lamaran mentor dengan status ini.'}</p> : (
          <ul className="list">
            {visibleApps.map((a) => {
              const applicantName = names.get(a.user_id) ?? 'Pelamar'
              const approvalBlock = a.status === 'pending' ? mentorApprovalBlock(a) : null
              const metaLine = [a.profession, (a.expertise ?? []).join(', ')].filter(Boolean).join(' · ')
              const statusPillClass = a.status === 'approved' ? 'pill-active' : a.status === 'rejected' ? 'task-deadline' : a.status === 'revision_required' ? 'task-deadline soon' : 'chip'
              return (
              <li key={a.id} className="post-card">
                <div className="post-head">
                  {photos.get(a.user_id) ? (
                    <SignedImg className="post-avatar" src={photos.get(a.user_id) as string} alt={applicantName} />
                  ) : (
                    <div className="post-avatar">{applicantName.charAt(0).toUpperCase()}</div>
                  )}
                  <div>
                    <p className="post-name">{applicantName}</p>
                    <p className="post-time">{metaLine || '—'} · {fmtDate(a.created_at)}</p>
                  </div>
                  <span className={statusPillClass} style={{ marginLeft: 'auto' }}>{mentorStatusLabel(a.status)}</span>
                </div>
                <div className="post-body">
                  <p>Pengalaman: {a.experience ?? '—'}</p>
                  {a.affiliation && <p>Sekolah/institusi afiliasi: {a.affiliation}</p>}
                  {a.portfolio_link && <p><a href={a.portfolio_link} target="_blank" rel="noreferrer">Portofolio</a></p>}
                  <p>Alasan: {a.reason ?? '—'}</p>
                  <p>Sukarela: {a.volunteer_agreed ? 'Ya, menyetujui pernyataan sukarela' : 'Belum menyetujui'}</p>
                  {a.detail && Object.keys(a.detail).length > 0 && (
                    <details>
                      <summary>Formulir lengkap (A–I)</summary>
                      {Object.entries(a.detail).map(([k, v]) => (
                        <p key={k}><strong>{k.replaceAll('_', ' ')}:</strong> {Array.isArray(v) ? v.join(', ') : v || '—'}</p>
                      ))}
                    </details>
                  )}
                  {a.decided_at && (
                    <p className="muted">
                      Diputuskan {fmtDate(a.decided_at)}
                      {a.decided_by ? ` oleh ${names.get(a.decided_by) ?? 'admin'}` : ''}
                      {a.decision_note ? ` — ${a.decision_note}` : ''}
                    </p>
                  )}
                </div>
                {a.status === 'pending' && (
                  <div className="form-actions">
                    <button type="button" className="btn btn-primary btn-small" disabled={busyKey !== null || approvalBlock !== null} title={approvalBlock ?? undefined} onClick={() => void decideApp(a, 'approved')}>{busyKey === `app-${a.id}-approved` ? 'Memproses…' : 'Setujui'}</button>{' '}
                    {approvalBlock && (
                      <p className="muted" style={{ flex: '1 1 100%', margin: 0 }}>{approvalBlock}</p>
                    )}
                    {appAction?.id === a.id && appAction.kind === 'reject' ? (
                      <>
                        {/* B70: label textarea mengambil baris penuh sendiri
                            (flex 1 1 100%) supaya tidak terjepit di samping tombol. */}
                        <label style={{ flex: '1 1 100%' }}>
                          Alasan penolakan (wajib)
                          <textarea value={appNote} onChange={(e) => setAppNote(e.target.value)} rows={2} placeholder="Tulis alasan penolakan — terlihat oleh pelamar." />
                        </label>{' '}
                        <button type="button" className="btn btn-primary btn-small" disabled={!appNote.trim() || busyKey !== null} onClick={() => void decideApp(a, 'rejected', appNote)}>{busyKey === `app-${a.id}-rejected` ? 'Memproses…' : 'Konfirmasi Tolak'}</button>{' '}
                        <button type="button" className="btn btn-ghost btn-small" onClick={() => { setAppAction(null); setAppNote('') }}>Batal</button>
                      </>
                    ) : (
                      <button type="button" className="btn btn-ghost btn-small" disabled={busyKey !== null} onClick={() => { setAppAction({ id: a.id, kind: 'reject' }); setAppNote('') }}>Tolak</button>
                    )}{' '}
                    {appAction?.id === a.id && appAction.kind === 'revision' ? (
                      <>
                        {/* B70: label textarea mengambil baris penuh sendiri. */}
                        <label style={{ flex: '1 1 100%' }}>
                          Catatan revisi (wajib)
                          <textarea value={appNote} onChange={(e) => setAppNote(e.target.value)} rows={2} placeholder="Tulis yang perlu diperbaiki pelamar — terlihat oleh pelamar." />
                        </label>{' '}
                        <button type="button" className="btn btn-primary btn-small" disabled={!appNote.trim() || busyKey !== null} onClick={() => void decideApp(a, 'revision_required', appNote)}>{busyKey === `app-${a.id}-revision_required` ? 'Memproses…' : 'Konfirmasi Minta Revisi'}</button>{' '}
                        <button type="button" className="btn btn-ghost btn-small" onClick={() => { setAppAction(null); setAppNote('') }}>Batal</button>
                      </>
                    ) : (
                      <button type="button" className="btn btn-ghost btn-small" disabled={busyKey !== null} onClick={() => { setAppAction({ id: a.id, kind: 'revision' }); setAppNote('') }}>Minta Revisi</button>
                    )}
                  </div>
                )}
              </li>
              )
            })}
          </ul>
        )}
      </section>

      <section className="section" id="pengajuan-sekolah">
        <div className="dash-section-head"><h2>Pengajuan Sekolah Manual ({schoolSubs.filter((s) => s.status === 'pending').length} menunggu)</h2></div>
        {schoolSubs.length === 0 ? <p className="empty">Tidak ada pengajuan sekolah.</p> : (
          <ul className="discussion-list">
            {schoolSubs.map((s) => (
              <li key={s.id} className="discussion-item">
                <p><strong>{s.name}</strong>{s.npsn ? ` — NPSN ${s.npsn}` : ''}</p>
                <p>Jenjang: {s.jenjang ? jenjangLabel(s.jenjang) : 'Belum ditandai'}</p>
                <p>
                  Wilayah: {s.province ? provinceNames.get(s.province) ?? s.province : '—'}
                  {' / '}
                  {s.regency ? regencyNames.get(s.regency) ?? s.regency : '—'}
                </p>
                <p>Pengaju: {names.get(s.user_id) ?? '—'}</p>
                <p>Status: {schoolSubmissionStatusLabel(s.status)}{s.decision_note ? ` — ${s.decision_note}` : ''}</p>
                {s.decided_at && (
                  <p className="muted">
                    Diputuskan {fmtDate(s.decided_at)}
                    {s.decided_by ? ` oleh ${names.get(s.decided_by) ?? 'admin'}` : ''}
                  </p>
                )}
                {s.status === 'pending' && (
                  <div className="form-actions">
                    <button type="button" className="btn btn-primary btn-small" disabled={busyKey !== null} onClick={() => void decideSub(s, 'approved')}>{busyKey === `sub-${s.id}-approved` ? 'Memproses…' : 'Setujui & Tambah Sekolah'}</button>{' '}
                    {rejectingSubId === s.id ? (
                      <>
                        {/* B70: label textarea mengambil baris penuh sendiri. */}
                        <label style={{ flex: '1 1 100%' }}>
                          Alasan penolakan (wajib)
                          <textarea value={subNote} onChange={(e) => setSubNote(e.target.value)} rows={2} placeholder="Tulis alasan penolakan — terlihat oleh pengaju." />
                        </label>{' '}
                        <button type="button" className="btn btn-primary btn-small" disabled={!subNote.trim() || busyKey !== null} onClick={() => void decideSub(s, 'rejected', subNote)}>{busyKey === `sub-${s.id}-rejected` ? 'Memproses…' : 'Konfirmasi Tolak'}</button>{' '}
                        <button type="button" className="btn btn-ghost btn-small" onClick={() => { setRejectingSubId(null); setSubNote('') }}>Batal</button>
                      </>
                    ) : (
                      <button type="button" className="btn btn-ghost btn-small" disabled={busyKey !== null} onClick={() => { setRejectingSubId(s.id); setSubNote('') }}>Tolak</button>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="section" id="klaim-mengampu">
        <div className="dash-section-head"><h2>Pengajuan Mengampu ({claims.filter((c) => c.status === 'pending').length} menunggu)</h2></div>
        {claims.filter((c) => c.status === 'pending').length === 0 ? <p className="empty">Tidak ada pengajuan mengampu yang menunggu.</p> : (
          <ul className="list">
            {claims.filter((c) => c.status === 'pending').map((c) => {
              const claimedCourse = courses.find((x) => x.id === c.course_id)
              const isMentorClaim = mentors.some((m) => m.id === c.mentor_id)
              // P74: tombol Setujui nonaktif bila klaim tidak bisa
              // disetujui (course sudah bermentor / pengaju bukan mentor).
              const cannotApprove = Boolean(claimedCourse?.mentor_id) || !isMentorClaim
              return (
              <li key={c.id}>
                <p>
                  {claimedCourse?.title ?? 'Kursus'} — {names.get(c.mentor_id) ?? 'Mentor'}{' '}
                  {claimedCourse?.mentor_id && <span className="muted">(kursus ini sudah memiliki mentor — klaim tidak bisa disetujui)</span>}{' '}
                  {!isMentorClaim && <span className="muted">(pengaju bukan mentor — klaim tidak bisa disetujui)</span>}{' '}
                  {c.decision_note && <span className="muted">(sebelumnya ditolak: {c.decision_note})</span>}
                </p>
                <div className="form-actions">
                  <button type="button" className="btn btn-primary btn-small" disabled={busyKey !== null || cannotApprove} onClick={() => void decideClaim(c, true)}>{busyKey === `claim-${c.id}-approved` ? 'Memproses…' : 'Setujui'}</button>
                  {rejectingClaimId === c.id ? (
                    <>
                      {/* B70: label textarea mengambil baris penuh sendiri. */}
                      <label style={{ flex: '1 1 100%' }}>
                        Alasan penolakan
                        <textarea value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} rows={2} placeholder="Tulis alasan penolakan — terlihat oleh mentor." />
                      </label>
                      <button type="button" className="btn btn-primary btn-small" disabled={busyKey !== null} onClick={() => void decideClaim(c, false, rejectReason)}>{busyKey === `claim-${c.id}-rejected` ? 'Memproses…' : 'Konfirmasi Tolak'}</button>
                      <button type="button" className="btn btn-ghost btn-small" onClick={() => { setRejectingClaimId(null); setRejectReason('') }}>Batal</button>
                    </>
                  ) : (
                    <button type="button" className="btn btn-ghost btn-small" disabled={busyKey !== null} onClick={() => { setRejectingClaimId(c.id); setRejectReason('') }}>Tolak</button>
                  )}
                </div>
              </li>
              )
            })}
          </ul>
        )}
        {(() => {
          // Riwayat keputusan klaim dikelompokkan per mentor supaya
          // sekilas terlihat siapa mengampu apa. Ini catatan sejarah —
          // penugasan mentor saat ini tidak diubah di sini.
          const decided = claims.filter((c) => c.status !== 'pending')
          if (decided.length === 0) return null
          const groups: { mentorId: string; mentorName: string; items: CourseClaim[] }[] = []
          for (const c of decided) {
            const mentorName = names.get(c.mentor_id) ?? 'Mentor'
            const g = groups.find((x) => x.mentorId === c.mentor_id)
            if (g) g.items.push(c)
            else groups.push({ mentorId: c.mentor_id, mentorName, items: [c] })
          }
          return (
            <details className="builder-details" style={{ marginTop: '1rem' }}>
              <summary>Riwayat Keputusan Klaim ({decided.length})</summary>
              {groups.map((g) => {
                const deciders = [...new Set(g.items.map((c) => (c.decided_by ? (names.get(c.decided_by) ?? 'admin') : 'admin')))]
                return (
                  <div key={g.mentorId}>
                    <h4>{g.mentorName} — {g.items.length} kursus</h4>
                    <div className="grade-table-wrap">
                      <table className="grade-table">
                        <thead>
                          <tr>
                            <th>Kursus</th>
                            <th>Keputusan</th>
                          </tr>
                        </thead>
                        <tbody>
                          {g.items.map((c) => (
                            <tr key={c.id}>
                              <td>
                                {courses.find((x) => x.id === c.course_id)?.title ?? 'Kursus'}
                                {c.decision_note ? <><br /><span className="muted">{c.decision_note}</span></> : null}
                              </td>
                              <td>
                                <span className={c.status === 'approved' ? 'pill-active' : 'pill-danger'}>
                                  {c.status === 'approved' ? 'Disetujui' : 'Ditolak'}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <p className="muted">Diputuskan oleh {deciders.join(', ')}</p>
                  </div>
                )
              })}
            </details>
          )
        })()}
      </section>

      {/* LC11: dulu satu heading memadatkan dua fungsi tak terkait —
          kini dua seksi dengan heading sendiri. */}
      <details className="bagian builder-details" id="pembagian-mentor">
        <summary>Pembagian Mentor Kurikulum</summary>
        <form className="form" onSubmit={handleAssignMentor}>
          <label>
            Kursus
            <select value={assignCourse} onChange={(e) => setAssignCourse(e.target.value)} required style={{ fontFamily: 'inherit', padding: '0.65rem 0.8rem', borderRadius: 8, border: '1px solid var(--light-grey)' }}>
              <option value="">— Pilih kursus —</option>
              {courses.map((c) => <option key={c.id} value={c.id}>{c.title} ({jenjangListLabel(courseJenjang(c))}) {c.mentor_id ? `(mentor: ${names.get(c.mentor_id) ?? ''})` : '(tanpa mentor)'}</option>)}
            </select>
          </label>
          <label>
            Mentor (kosong = lepas mentor)
            <select value={assignMentor} onChange={(e) => setAssignMentor(e.target.value)} style={{ fontFamily: 'inherit', padding: '0.65rem 0.8rem', borderRadius: 8, border: '1px solid var(--light-grey)' }}>
              <option value="">— Tanpa mentor —</option>
              {mentors.map((m) => <option key={m.id} value={m.id}>{m.name ?? 'Mentor'}</option>)}
            </select>
          </label>
          <button type="submit" className="btn btn-primary">Tetapkan Mentor</button>
        </form>
      </details>

      <details className="bagian builder-details" id="terbit-kursus">
        <summary>Terbitkan Kursus ({courses.filter((c) => c.is_published === false).length} draf)</summary>
        <p className="muted">
          Draf kursus mentor belum terlihat siswa. Admin menerbitkan setelah memeriksa
          mutu dan jenjang; kursus jalur/jenjang baru hanya diterbitkan Founder.
        </p>
        <ul className="list">
          {courses.map((c) => (
            <li key={c.id}>
              {c.title} ({jenjangListLabel(courseJenjang(c))})
              {c.mentor_id ? ` · mentor: ${names.get(c.mentor_id) ?? ''}` : ' · tanpa mentor'}
              {' · '}{c.is_published === false ? 'DRAF' : 'Tayang'}{' '}
              <button
                type="button"
                className="btn btn-ghost btn-small"
                disabled={busyKey === `course-pub-${c.id}`}
                onClick={() => void handleToggleCoursePublished(c)}
              >
                {c.is_published === false ? 'Terbitkan' : 'Turunkan'}
              </button>
            </li>
          ))}
        </ul>
      </details>

      <details className="bagian builder-details" id="buat-course">
        <summary>Buat Kursus</summary>
        <form className="form" onSubmit={handleCreateCourse}>
          <label>Judul kursus baru<input value={newCourseTitle} onChange={(e) => setNewCourseTitle(e.target.value)} required /></label>
          <label>Deskripsi<textarea value={newCourseDesc} onChange={(e) => setNewCourseDesc(e.target.value)} rows={2} /></label>
          <label>Kategori<input value={newCourseCategory} onChange={(e) => setNewCourseCategory(e.target.value)} placeholder="Mis. Penyutradaraan" /></label>
          {/* LB10: mentor + level langsung di form buat course. */}
          <label>
            Mentor (kosong = tanpa mentor)
            <select value={newCourseMentor} onChange={(e) => setNewCourseMentor(e.target.value)} style={{ fontFamily: 'inherit', padding: '0.65rem 0.8rem', borderRadius: 8, border: '1px solid var(--light-grey)' }}>
              <option value="">— Tanpa mentor —</option>
              {mentors.map((m) => <option key={m.id} value={m.id}>{m.name ?? 'Mentor'}</option>)}
            </select>
          </label>
          <label>
            Level
            <select value={newCourseLevel} onChange={(e) => setNewCourseLevel(e.target.value)} style={{ fontFamily: 'inherit', padding: '0.65rem 0.8rem', borderRadius: 8, border: '1px solid var(--light-grey)' }}>
              <option value="">— Semua level —</option>
              <option value="Pemula">Pemula</option>
              <option value="Menengah">Menengah</option>
              <option value="Lanjutan">Lanjutan</option>
            </select>
          </label>
          <fieldset>
            <legend>Jenjang kursus</legend>
            <p className="muted">Siswa hanya melihat kursus jenjangnya. Bawaan SMA + SMK seperti kurikulum sekarang.</p>
            {JENJANG_OPTIONS.map((o) => (
              <label key={o.value} className="checkbox-item">
                <input
                  type="checkbox"
                  checked={newCourseJenjang.includes(o.value)}
                  onChange={(e) =>
                    setNewCourseJenjang((prev) =>
                      e.target.checked ? [...prev, o.value] : prev.filter((v) => v !== o.value),
                    )
                  }
                />
                <span>{o.label}</span>
              </label>
            ))}
          </fieldset>
          <button type="submit" className="btn btn-primary">Buat Kursus</button>
          {createdCourseId && (
            <p className="notice-box">
              Kursus dibuat. Lengkapi bagian, pelajaran, dan kontennya di{' '}
              <Link to={`/mentor/course/${createdCourseId}`}>Penyusun Kursus →</Link>
            </p>
          )}
        </form>
      </details>

      <section className="section" id="verifikasi-sekolah">
        <div className="dash-section-head"><h2>Verifikasi Sekolah</h2></div>
        <div className="filter-bar">
          <input
            className="search-input"
            value={schoolSearch}
            onChange={(e) => { setSchoolSearch(e.target.value); setSchoolPage(0) }}
            placeholder="Cari nama sekolah atau NPSN…"
            aria-label="Cari sekolah berdasarkan nama atau NPSN"
          />
          <select
            value={schoolProvince}
            onChange={(e) => { setSchoolProvince(e.target.value); setSchoolRegency(''); setSchoolPage(0) }}
            aria-label="Filter provinsi"
          >
            <option value="">Semua Provinsi</option>
            {provinces.map((p) => <option key={p.code} value={p.code}>{p.name}</option>)}
          </select>
          <select
            value={schoolRegency}
            onChange={(e) => { setSchoolRegency(e.target.value); setSchoolPage(0) }}
            disabled={!schoolProvince}
            aria-label="Filter kabupaten atau kota"
          >
            <option value="">Semua Kab/Kota</option>
            {regencies.map((r) => <option key={r.code} value={r.code}>{r.name}</option>)}
          </select>
          <select
            value={schoolStatus}
            onChange={(e) => { setSchoolStatusTouched(true); setSchoolStatus(e.target.value as 'all' | 'verified' | 'unverified'); setSchoolPage(0) }}
            aria-label="Filter status verifikasi"
          >
            <option value="all">Semua Status</option>
            <option value="verified">Terverifikasi</option>
            <option value="unverified">Belum terverifikasi</option>
          </select>
          <select
            value={schoolJenjang}
            onChange={(e) => { setSchoolJenjang(e.target.value as 'all' | Jenjang | 'belum'); setSchoolPage(0) }}
            aria-label="Filter jenjang sekolah"
          >
            <option value="all">Semua Jenjang</option>
            {JENJANG_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
            <option value="belum">Belum Ditandai</option>
          </select>
        </div>
        {!schoolJenjangReady && (
          <p className="notice-box">Penanda jenjang belum aktif di server (migrasi 090 belum diterapkan) — filter jenjang akan bekerja setelah migrasi dijalankan.</p>
        )}
        {schoolCounts && (
          <p className="muted">
            Total {schoolCounts.total.toLocaleString('id-ID')} sekolah · Terverifikasi {schoolCounts.verified.toLocaleString('id-ID')} · Belum terverifikasi {schoolCounts.unverified.toLocaleString('id-ID')}
          </p>
        )}
        {/* Baris status hanya untuk memuat/menampilkan rentang; pesan
            kosong cukup satu kali di kotak .empty di bawah. */}
        {(schoolLoading || schoolTotal > 0) && (
          <p className="muted">
            {schoolLoading
              ? 'Memuat sekolah…'
              : `Menampilkan ${schoolPage * SCHOOL_PAGE_SIZE + 1}–${Math.min(schoolTotal, (schoolPage + 1) * SCHOOL_PAGE_SIZE)} dari ${schoolTotal.toLocaleString('id-ID')} sekolah`}
          </p>
        )}
        {schoolError ? (
          <p className="error-box">{schoolError}</p>
        ) : schoolRows.length === 0 && !schoolLoading ? (
          <p className="empty">Tidak ada sekolah yang cocok dengan filter.</p>
        ) : (
          <div className="grade-table-wrap">
            <table className="grade-table">
              <thead>
                <tr>
                  <th>Nama Sekolah</th>
                  <th>Jenjang</th>
                  <th>NPSN</th>
                  <th>Alamat</th>
                  <th>Kab/Kota</th>
                  <th>Provinsi</th>
                  <th>Status</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {schoolRows.map((s) => {
                  const regencyParts = [s.city && s.city !== s.regency ? s.city : null, s.regency].filter(Boolean)
                  return (
                    <tr key={s.id}>
                      <td>{toTitleCaseName(s.name)}</td>
                      <td>{s.jenjang ? jenjangLabel(s.jenjang) : 'Belum ditandai'}</td>
                      <td>{s.npsn ?? '—'}</td>
                      <td>{s.address?.trim() ? s.address : 'Alamat belum tersedia'}</td>
                      <td>{regencyParts.length > 0 ? regencyParts.join(', ') : '—'}</td>
                      <td>{s.province ?? '—'}</td>
                      <td>
                        <span className={s.is_verified ? 'pill-active' : 'pill-waiting'}>
                          {s.is_verified ? 'Terverifikasi' : 'Belum terverifikasi'}
                        </span>
                      </td>
                      <td>
                        {s.is_verified ? (
                          confirmUnverifyId === s.id ? (
                            <span className="form-actions">
                              <button type="button" className="btn btn-danger btn-small" onClick={() => void handleVerifySchool(s, false)}>Ya, batalkan</button>
                              <button type="button" className="btn btn-ghost btn-small" onClick={() => setConfirmUnverifyId(null)}>Batal</button>
                            </span>
                          ) : (
                            <button type="button" className="btn btn-ghost btn-small" onClick={() => setConfirmUnverifyId(s.id)}>Batalkan Verifikasi</button>
                          )
                        ) : (
                          <button type="button" className="btn btn-primary btn-small" onClick={() => void handleVerifySchool(s, true)}>Verifikasi</button>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="form-actions">
          <button type="button" className="btn btn-ghost btn-small" disabled={schoolPage === 0 || schoolLoading} onClick={() => setSchoolPage((p) => Math.max(0, p - 1))}>← Sebelumnya</button>
          <span className="muted">Halaman {schoolPage + 1} dari {Math.max(1, Math.ceil(schoolTotal / SCHOOL_PAGE_SIZE))}</span>
          <button type="button" className="btn btn-ghost btn-small" disabled={(schoolPage + 1) * SCHOOL_PAGE_SIZE >= schoolTotal || schoolLoading} onClick={() => setSchoolPage((p) => p + 1)}>Berikutnya →</button>
        </div>
      </section>

      <details className="bagian builder-details" id="komunitas">
        <summary>Usulan Komunitas ({proposals.length} menunggu)</summary>
        {proposals.length === 0 ? <p className="empty">Tidak ada usulan komunitas yang menunggu.</p> : (
          <ul className="list">
            {proposals.map((p) => (
              <li key={p.id}>
                <strong>{p.name}</strong> — {p.description ?? ''} (pengusul: {names.get(p.proposer_id) ?? '—'})
                <div className="form-actions">
                  <button type="button" className="btn btn-primary btn-small" disabled={decidingProposalId === p.id} onClick={() => void decideProposal(p, true)}>{decidingProposalId === p.id ? 'Memproses…' : 'Setujui & Buat'}</button>
                  <button type="button" className="btn btn-ghost btn-small" disabled={decidingProposalId === p.id} onClick={() => void decideProposal(p, false)}>Tolak</button>
                </div>
              </li>
            ))}
          </ul>
        )}
        <h3>Semua Komunitas</h3>
        <ul className="list">
          {communities.map((c) => (
            <li key={c.id} className="list-row">
              <div className="list-row-main">
                <p className="list-row-title">{c.name}</p>
              </div>
              {confirmDeleteCommunityId === c.id ? (
                <div className="form-actions list-row-action">
                  <button type="button" className="btn btn-danger btn-small" onClick={() => void handleDeleteCommunity(c.id, c.name)}>Ya, hapus</button>
                  <button type="button" className="btn btn-ghost btn-small" onClick={() => setConfirmDeleteCommunityId(null)}>Batal</button>
                </div>
              ) : (
                <button type="button" className="btn btn-ghost btn-small list-row-action" onClick={() => setConfirmDeleteCommunityId(c.id)}>Hapus Komunitas</button>
              )}
            </li>
          ))}
        </ul>
      </details>

      <details className="bagian builder-details" id="pengumuman">
        <summary>Pengumuman{announcements.length > 0 ? ` (${announcements.length})` : ''}</summary>
        {editingAnn && (
          <p className="notice-box">
            Mengedit pengumuman “{editingAnn.title}”.{' '}
            <button type="button" className="btn btn-ghost btn-small" onClick={resetAnnouncementForm}>Batal Edit</button>
          </p>
        )}
        <form className="form" onSubmit={(e) => void handleSaveAnnouncement(e, 'publish')}>
          <label>Judul<input value={annTitle} onChange={(e) => setAnnTitle(e.target.value)} required /></label>
          <label>Isi<textarea value={annBody} onChange={(e) => setAnnBody(e.target.value)} rows={3} /></label>
          <label>
            Target
            <select
              value={annTarget}
              onChange={(e) => setAnnTarget(e.target.value as AnnouncementTarget)}
              style={{ fontFamily: 'inherit', padding: '0.65rem 0.8rem', borderRadius: 8, border: '1px solid var(--light-grey)' }}
            >
              {ANNOUNCEMENT_TARGETS.map((t) => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
            </select>
          </label>
          {announcementTargetNeedsCourse(annTarget) && (
            <label>
              Kursus
              <select value={annCourse} onChange={(e) => setAnnCourse(e.target.value)} required style={{ fontFamily: 'inherit', padding: '0.65rem 0.8rem', borderRadius: 8, border: '1px solid var(--light-grey)' }}>
                <option value="">— Pilih kursus —</option>
                {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
              </select>
            </label>
          )}
          <label>
            Jadwal terbit (kosong = terbit langsung)
            <input
              type="datetime-local"
              value={annPublishAt}
              onChange={(e) => setAnnPublishAt(e.target.value)}
              style={{ fontFamily: 'inherit', padding: '0.65rem 0.8rem', borderRadius: 8, border: '1px solid var(--light-grey)' }}
            />
          </label>
          <label>
            Lampiran (opsional — gambar atau PDF, maks 10 MB)
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif,application/pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt"
              onChange={(e) => {
                setAnnFile(e.target.files?.[0] ?? null)
                setAnnRemoveAttachment(false)
              }}
              style={{ fontFamily: 'inherit', padding: '0.65rem 0.8rem', borderRadius: 8, border: '1px solid var(--light-grey)' }}
            />
          </label>
          {annFile && <p className="muted">Lampiran: {annFile.name} ({Math.round(annFile.size / 1024)} KB)</p>}
          {editingAnn?.attachment_name && !annFile && (
            <p className="muted">
              Lampiran saat ini: {editingAnn.attachment_name}{' '}
              <button type="button" className="btn btn-ghost btn-small" onClick={() => void handleOpenAnnouncementAttachment(editingAnn)}>Buka Lampiran</button>{' '}
              <label style={{ display: 'inline-flex', gap: '0.35rem', alignItems: 'center' }}>
                <input type="checkbox" checked={annRemoveAttachment} onChange={(e) => setAnnRemoveAttachment(e.target.checked)} />
                Hapus lampiran
              </label>
            </p>
          )}
          <label style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
            <input type="checkbox" checked={annPinned} onChange={(e) => setAnnPinned(e.target.checked)} />
            Sematkan di atas daftar pengumuman
          </label>
          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            <button type="submit" className="btn btn-primary">{editingAnn ? 'Simpan & Terbitkan' : 'Terbitkan'}</button>
            <button type="button" className="btn btn-secondary" onClick={(e) => void handleSaveAnnouncement(e, 'draft')}>Simpan Draf</button>
          </div>
        </form>
        <ul className="list">
          {announcements.map((a) => (
            <li key={a.id}>
              {a.title} ({announcementStatusLabel(a.status)} · {announcementTargetLabel(a.target)}
              {a.course_id ? ` · ${(courses.find((c) => c.id === a.course_id)?.title ?? 'Kursus')}` : ''}
              {a.publish_at ? ` · Terbit ${fmtDate(a.publish_at)}` : ''}{a.is_pinned ? ' · 📌 Disematkan' : ''}){' '}
              {a.attachment_name && (
                <>
                  <button type="button" className="btn btn-ghost btn-small" onClick={() => void handleOpenAnnouncementAttachment(a)}>📎 {a.attachment_name}</button>{' '}
                </>
              )}
              {a.created_by === user?.id ? (
                <>
                  <button type="button" className="btn btn-ghost btn-small" onClick={() => handleEditAnnouncement(a)}>Edit</button>{' '}
                  <button type="button" className="btn btn-ghost btn-small" disabled={busyKey === `ann-${a.id}`} onClick={() => void handleDeleteAnnouncement(a.id)}>{busyKey === `ann-${a.id}` ? 'Menghapus…' : 'Hapus'}</button>
                </>
              ) : (
                <>
                  <span className="muted">Pengumuman penulis lain (Founder/admin lain) — hanya penulisnya yang mengubah. </span>
                  {a.status !== 'draft' && (
                    <button type="button" className="btn btn-ghost btn-small" disabled={busyKey === `ann-${a.id}`} onClick={() => void handleUnpublishAnnouncement(a)}>
                      {busyKey === `ann-${a.id}` ? 'Menurunkan…' : 'Turunkan demi Keselamatan'}
                    </button>
                  )}
                </>
              )}
            </li>
          ))}
        </ul>
      </details>

      <details className="bagian builder-details" id="email-management">
        <summary>Manajemen Email</summary>
        {emailLoading ? (
          <p className="muted">Memuat template email…</p>
        ) : emailUnavailable ? (
          <p className="notice-box">Tabel email belum tersedia — terapkan migrasi 069 dulu, lalu muat ulang halaman ini.</p>
        ) : (
          <>
            {emailNotice && <p className="notice-box">{emailNotice}</p>}
            <details className="builder-details" style={{ marginBottom: '0.75rem' }}>
              <summary>Cara memakai token</summary>
              <ul className="list">
                <li>{'{Nama}'}, {'{Nama Siswa}'}, {'{Nama Mentor}'} — diganti nama penerima saat email dikirim.</li>
                <li>{'{{CTA_URL}}'} — tautan tombol masuk di dalam email.</li>
                <li>Email sambutan siswa tidak memakai lampiran.</li>
                <li>Email sambutan mentor wajib menyertakan RPS + Kode Etik Mentor — bila lampiran belum diunggah, pengiriman dihentikan dan dicatat sebagai gagal.</li>
              </ul>
            </details>
            {emailTemplates.map((t) => {
              const draft = emailDrafts[t.key] ?? { subject: t.subject, body_html: t.body_html, is_active: t.is_active }
              const previewMode = emailPreview[t.key] ?? null
              return (
                <details key={t.key} style={{ border: '1px solid var(--light-grey)', borderRadius: 8, padding: '0.75rem', marginBottom: '0.75rem' }}>
                  <summary style={{ cursor: 'pointer' }}>
                    <strong>{emailTemplateLabel(t.key)}</strong>{' '}
                    <span className="muted">({t.is_active ? 'Aktif' : 'Nonaktif'})</span>
                    <br />
                    <span className="muted" style={{ overflowWrap: 'break-word' }}>Subjek: {draft.subject}</span>
                  </summary>
                  <label>Subjek<input value={draft.subject} onChange={(e) => setEmailDrafts((d) => ({ ...d, [t.key]: { ...draft, subject: e.target.value } }))} /></label>
                  <label>Isi (HTML)<textarea value={draft.body_html} onChange={(e) => setEmailDrafts((d) => ({ ...d, [t.key]: { ...draft, body_html: e.target.value } }))} rows={6} style={{ fontFamily: 'monospace', fontSize: '0.8rem' }} /></label>
                  <p className="muted">Isi email ditulis sebagai kode HTML — lihat hasil akhirnya lewat tombol Pratinjau di bawah.</p>
                  <label style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                    <input type="checkbox" checked={draft.is_active} onChange={(e) => setEmailDrafts((d) => ({ ...d, [t.key]: { ...draft, is_active: e.target.checked } }))} />
                    Template aktif
                  </label>
                  <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.5rem' }}>
                    <button type="button" className="btn btn-primary btn-small" disabled={busyKey === `email-tpl-${t.key}`} onClick={() => void handleSaveEmailTemplate(t.key)}>
                      {busyKey === `email-tpl-${t.key}` ? 'Menyimpan…' : 'Simpan Template'}
                    </button>
                    <button type="button" className="btn btn-secondary btn-small" onClick={() => setEmailPreview((p) => ({ ...p, [t.key]: p[t.key] === 'desktop' ? null : 'desktop' }))}>
                      Pratinjau Desktop
                    </button>
                    <button type="button" className="btn btn-secondary btn-small" onClick={() => setEmailPreview((p) => ({ ...p, [t.key]: p[t.key] === 'mobile' ? null : 'mobile' }))}>
                      Pratinjau Mobile
                    </button>
                  </div>
                  {previewMode && (
                    <div style={{ marginTop: '0.75rem', border: '1px solid var(--light-grey)', borderRadius: 8, padding: '1rem', maxWidth: previewMode === 'mobile' ? 360 : 600, background: '#F5F7FA' }}>
                      <div style={{ background: '#172438', color: '#fff', textAlign: 'center', padding: '0.75rem', borderRadius: 6, fontWeight: 800, letterSpacing: 2 }}>SINEVERSE</div>
                      <div style={{ background: '#fff', padding: '1rem', marginTop: '0.5rem', borderRadius: 6 }} dangerouslySetInnerHTML={{ __html: emailPreviewHtml(t) }} />
                    </div>
                  )}
                </details>
              )
            })}

            <div className="dash-section-head" style={{ marginTop: '1rem' }}><h2>Lampiran Mentor (RPS + Kode Etik)</h2></div>
            {emailAttachments.length === 0 ? (
              <p className="empty">Belum ada lampiran. Unggah RPS_Mentor_SINEVERSE.pdf dan Kode_Etik_Mentor_SINEVERSE.pdf — tanpa keduanya, email sambutan mentor tidak akan terkirim.</p>
            ) : (
              <ul className="list">
                {emailAttachments.map((a) => (
                  <li key={a.id}>
                    {a.file_name} ({a.course_id ? (courses.find((c) => c.id === a.course_id)?.title ?? 'Kursus') : 'Default'}
                    {a.file_size ? ` · ${Math.round(a.file_size / 1024)} KB` : ''}){' '}
                    <button type="button" className="btn btn-ghost btn-small" disabled={busyKey === `email-att-${a.id}`} onClick={() => void handleDeleteEmailAttachment(a)}>
                      {busyKey === `email-att-${a.id}` ? 'Menghapus…' : 'Hapus'}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <form className="form" onSubmit={(e) => { e.preventDefault(); void handleUploadEmailAttachment() }}>
              <label>
                Dokumen per kursus (kosong = dokumen default untuk semua mentor)
                <select value={uploadCourse} onChange={(e) => setUploadCourse(e.target.value)} style={{ fontFamily: 'inherit', padding: '0.65rem 0.8rem', borderRadius: 8, border: '1px solid var(--light-grey)' }}>
                  <option value="">— Default (semua mentor) —</option>
                  {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
                </select>
              </label>
              <label>
                File PDF (maks 10 MB)
                <input type="file" accept="application/pdf,.pdf" onChange={(e) => setUploadFile(e.target.files?.[0] ?? null)} style={{ fontFamily: 'inherit', padding: '0.65rem 0.8rem', borderRadius: 8, border: '1px solid var(--light-grey)' }} />
              </label>
              {uploadFile && <p className="muted">Dipilih: {uploadFile.name} ({Math.round(uploadFile.size / 1024)} KB)</p>}
              <div><button type="submit" className="btn btn-primary btn-small" disabled={!uploadFile || busyKey === 'email-upload'}>{busyKey === 'email-upload' ? 'Mengunggah…' : 'Unggah Lampiran'}</button></div>
            </form>

            <div className="dash-section-head" style={{ marginTop: '1rem' }}><h2>Test Email</h2></div>
            <form className="form" onSubmit={(e) => { e.preventDefault(); void handleSendTestEmail() }}>
              <label>
                Template
                <select value={testTemplate} onChange={(e) => setTestTemplate(e.target.value as EmailTemplateKey)} style={{ fontFamily: 'inherit', padding: '0.65rem 0.8rem', borderRadius: 8, border: '1px solid var(--light-grey)' }}>
                  {emailTemplates.map((t) => <option key={t.key} value={t.key}>{emailTemplateLabel(t.key)}</option>)}
                </select>
              </label>
              <label>Kirim ke<input type="email" value={testEmail} onChange={(e) => setTestEmail(e.target.value)} required /></label>
              <div><button type="submit" className="btn btn-secondary btn-small" disabled={busyKey === 'email-test'}>{busyKey === 'email-test' ? 'Mengirim…' : 'Kirim Test Email'}</button></div>
            </form>

            <div className="dash-section-head" style={{ marginTop: '1rem' }}><h2>Email History</h2></div>
            <div style={{ marginBottom: '0.5rem' }}>
              <button type="button" className="btn btn-secondary btn-small" disabled={busyKey === 'email-process-queue'} onClick={() => void handleProcessQueuedEmails()}>
                {busyKey === 'email-process-queue' ? 'Memproses…' : 'Proses Antrean Tertunda'}
              </button>{' '}
              <button type="button" className="btn btn-ghost btn-small" onClick={() => void loadEmail()}>Muat Ulang Riwayat</button>
            </div>
            {emailLogs.length === 0 ? (
              <p className="empty">Belum ada email tercatat.</p>
            ) : (
              <div className="grade-table-wrap">
                <table className="grade-table">
                  <thead><tr><th>Penerima</th><th>Jenis</th><th>Waktu</th><th>Status</th><th>Message ID</th><th>Error</th><th></th></tr></thead>
                  <tbody>
                    {emailLogs.map((log) => (
                      <tr key={log.id}>
                        <td>{log.recipient_email}</td>
                        <td>{emailTemplateLabel(log.template_key)}</td>
                        <td>{fmtDate(log.created_at)}</td>
                        <td>{emailStatusLabel(log.status)}{log.attempts > 0 ? ` (${log.attempts}x)` : ''}</td>
                        <td>{log.provider_message_id ?? '—'}</td>
                        <td>{log.error ?? '—'}</td>
                        <td>
                          {(log.status === 'failed' || log.status === 'retrying' || log.status === 'queued') && (
                            <button type="button" className="btn btn-ghost btn-small" disabled={busyKey === `email-resend-${log.id}`} onClick={() => void handleResendEmail(log)}>
                              {busyKey === `email-resend-${log.id}` ? 'Mengirim…' : 'Kirim Ulang'}
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </details>

      <details className="bagian builder-details">
        <summary>Progres Lengkap Siswa</summary>
        {secondaryError && <p className="error-box">{secondaryError}</p>}
        {progress.length === 0 ? (
          <p className="empty">{secondaryLoading ? 'Memuat progres siswa…' : 'Belum ada siswa.'}</p>
        ) : (
          <div className="grade-table-wrap">
            <table className="grade-table">
              <thead><tr><th>Siswa</th><th>Kursus Diambil</th><th>Pelajaran Selesai</th><th>Sedang Berjalan</th></tr></thead>
              <tbody>
                {progress.map((p) => (
                  <tr key={p.userId}>
                    <td>{p.name}</td>
                    <td>{p.courses}</td>
                    <td>{p.completed}</td>
                    <td>{p.inProgress}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </details>

      <details className="bagian builder-details">
        <summary>Beban Mentor</summary>
        {secondaryError && <p className="error-box">{secondaryError}</p>}
        {mentorLoad.length === 0 ? (
          <p className="empty">{secondaryLoading ? 'Memuat beban mentor…' : 'Belum ada mentor.'}</p>
        ) : (
          <ul className="list">
            {mentorLoad.map((m) => (
              <li key={m.name}>{m.name} — {m.courses} kursus · {m.pending} pengumpulan menunggu penilaian</li>
            ))}
          </ul>
        )}
      </details>
    </div>
  )
}
