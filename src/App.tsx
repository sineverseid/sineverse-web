// SINEVERSE — routing (HashRouter: GitHub Pages has no server fallback,
// so BrowserRouter would 404 on refresh).
import { HashRouter, Link, Navigate, Route, Routes, useParams } from 'react-router-dom'
import { Suspense, lazy } from 'react'
import ErrorBoundary from './components/ErrorBoundary'
import Layout from './components/Layout'
import ProtectedRoute, { RoleRoute } from './components/ProtectedRoute'
import FounderViewOnly from './components/FounderViewOnly'
import SmpConsentGate from './components/SmpConsentGate'
import { AuthProvider } from './context/AuthContext'
import HomePage from './pages/HomePage'

// Code-splitting: halaman dimuat sesuai rute yang dibuka, bukan
// semuanya di depan — bundle awal jadi kecil, muat ulang < 1 detik.
const FounderHome = lazy(() => import('./components/FounderHome'))
const LoginPage = lazy(() => import('./pages/LoginPage'))
const RegisterPage = lazy(() => import('./pages/RegisterPage'))
const AdminAnalyticsPage = lazy(() => import('./pages/AdminAnalyticsPage'))
const AdminAssignmentsPage = lazy(() => import('./pages/AdminAssignmentsPage'))
const AdminCertificatesPage = lazy(() => import('./pages/AdminCertificatesPage'))
const IssueCourseCertificatePage = lazy(() => import('./pages/AdminCertificatesPage').then((m) => ({ default: m.IssueCourseCertificatePage })))
const AdminEnrollmentsPage = lazy(() => import('./pages/AdminEnrollmentsPage'))
const AdminEventsPage = lazy(() => import('./pages/AdminEventsPage'))
const AdminLibraryPage = lazy(() => import('./pages/AdminLibraryPage'))
const AdminPage = lazy(() => import('./pages/AdminPage'))
const AdminQuizzesPage = lazy(() => import('./pages/AdminQuizzesPage'))
const AdminResourcesPage = lazy(() => import('./pages/AdminResourcesPage'))
const AdminSectionsPage = lazy(() => import('./pages/AdminSectionsPage'))
const AdminSettingsPage = lazy(() => import('./pages/AdminSettingsPage'))
const AdminSinebotPage = lazy(() => import('./pages/AdminSinebotPage'))
const AdminTicketsPage = lazy(() => import('./pages/AdminTicketsPage'))
const AdminUsersPage = lazy(() => import('./pages/AdminUsersPage'))
const AdminPresencePage = lazy(() => import('./pages/AdminPresencePage'))
const AdminWebinarsPage = lazy(() => import('./pages/AdminWebinarsPage'))
const AdminCourseReviewsPage = lazy(() => import('./pages/AdminCourseReviewsPage'))
const TelegramSettingsPage = lazy(() => import('./pages/TelegramSettingsPage'))
const WebinarsPage = lazy(() => import('./pages/WebinarsPage'))
const AboutPage = lazy(() => import('./pages/AboutPage'))
const AkademiPage = lazy(() => import('./pages/AkademiPage'))
const AnnouncementsPage = lazy(() => import('./pages/AnnouncementsPage'))
const AssignmentPage = lazy(() => import('./pages/AssignmentPage'))
const CertificatesPage = lazy(() => import('./pages/CertificatesPage').then((m) => ({ default: m.CertificatesPage })))
const VerifyCertificatePage = lazy(() => import('./pages/CertificatesPage').then((m) => ({ default: m.VerifyCertificatePage })))
const CommunitiesPage = lazy(() => import('./pages/CommunitiesPage'))
const CommunityDetailPage = lazy(() => import('./pages/CommunityDetailPage'))
const CourseBuilderPage = lazy(() => import('./pages/CourseBuilderPage'))
const CourseDetailPage = lazy(() => import('./pages/CourseDetailPage'))
const CourseGradeBookPage = lazy(() => import('./pages/CourseGradeBookPage'))
const CrewFinderPage = lazy(() => import('./pages/CrewFinderPage'))
const DeadlinesPage = lazy(() => import('./pages/DeadlinesPage'))
const EditProfilePage = lazy(() => import('./pages/EditProfilePage'))
const EventDetailPage = lazy(() => import('./pages/EventsPage').then((m) => ({ default: m.EventDetailPage })))
const EventsPage = lazy(() => import('./pages/EventsPage').then((m) => ({ default: m.EventsPage })))
const CompetitionDetailPage = lazy(() => import('./pages/CompetitionsPage').then((m) => ({ default: m.CompetitionDetailPage })))
const CompetitionsPage = lazy(() => import('./pages/CompetitionsPage').then((m) => ({ default: m.CompetitionsPage })))
const ExamPage = lazy(() => import('./pages/ExamsPage').then((m) => ({ default: m.ExamPage })))
const ExamsPage = lazy(() => import('./pages/ExamsPage').then((m) => ({ default: m.ExamsPage })))
const FilmDetailPage = lazy(() => import('./pages/FilmDetailPage'))
const FinalProjectDetailPage = lazy(() => import('./pages/FinalProjectDetailPage'))
const FinalProjectsPage = lazy(() => import('./pages/FinalProjectsPage'))
const GradebookPage = lazy(() => import('./pages/GradebookPage'))
const GradingQueuePage = lazy(() => import('./pages/GradingQueuePage'))
const GrowthPage = lazy(() => import('./pages/GrowthPage'))
const HelpCenterPage = lazy(() => import('./pages/HelpCenterPage'))
const LessonDetailPage = lazy(() => import('./pages/LessonDetailPage'))
const LibraryDetailPage = lazy(() => import('./pages/LibraryPage').then((m) => ({ default: m.LibraryDetailPage })))
const LibraryPage = lazy(() => import('./pages/LibraryPage').then((m) => ({ default: m.LibraryPage })))
const SuaraSiswaPage = lazy(() => import('./pages/SuaraSiswaPage'))
const MentorAnnouncementsPage = lazy(() => import('./pages/MentorAnnouncementsPage'))
const MentorMaterialsPage = lazy(() => import('./pages/MentorMaterialsPage'))
const MentorPage = lazy(() => import('./pages/MentorPage'))
const MentorQuizzesPage = lazy(() => import('./pages/MentorQuizzesPage'))
const MentorRubricsPage = lazy(() => import('./pages/MentorRubricsPage'))
const MentorVideosPage = lazy(() => import('./pages/MentorVideosPage'))
const MentorAnalyticsPage = lazy(() => import('./pages/MentorAnalyticsPage'))
const MentorCourseBuilderPage = lazy(() => import('./pages/MentorCourseBuilderPage'))
const MentorKelolaMateriPage = lazy(() => import('./pages/MentorKelolaMateriPage'))
const MentorDiscussionsPage = lazy(() => import('./pages/MentorDiscussionsPage'))
const MentorGroupPage = lazy(() => import('./pages/MentorGroupPage'))
const MentorStudentsPage = lazy(() => import('./pages/MentorStudentsPage'))
const MentorsPage = lazy(() => import('./pages/MentorsPage'))
const ModerationPage = lazy(() => import('./pages/ModerationPage'))
const NotificationPrefsPage = lazy(() => import('./pages/NotificationPrefsPage'))
const NotificationsPage = lazy(() => import('./pages/NotificationsPage'))
const OfficeHoursPage = lazy(() => import('./pages/OfficeHoursPage'))
const PortfolioPage = lazy(() => import('./pages/PortfolioPage'))
const PublicPortfolioPage = lazy(() => import('./pages/PublicPortfolioPage'))
const ProfilePage = lazy(() => import('./pages/ProfilePage'))
const ProjectChatPage = lazy(() => import('./pages/ProjectChatPage'))
const ProjectDetailPage = lazy(() => import('./pages/ProjectDetailPage'))
const ProjectsPage = lazy(() => import('./pages/ProjectsPage'))
const QuizPage = lazy(() => import('./pages/QuizPage'))
const RpsEditorPage = lazy(() => import('./pages/RpsEditorPage'))
const RpsPage = lazy(() => import('./pages/RpsPage'))
const RuangNaskahPage = lazy(() => import('./pages/RuangNaskahPage'))
const SchoolsPage = lazy(() => import('./pages/SchoolsPage'))
const ShowcasePage = lazy(() => import('./pages/ShowcasePage'))
const SmpKaryaPage = lazy(() => import('./pages/SmpKaryaPage'))
const SmpProyekPage = lazy(() => import('./pages/SmpProyekPage'))
// Halaman perkenalan fitur (publik, untuk guest): named export dari
// FeatureIntroPage, pola lazy yang sama seperti CertificatesPage.
const IntroAcademyPage = lazy(() => import('./pages/FeatureIntroPage').then((m) => ({ default: m.IntroAcademyPage })))
const IntroCommunityPage = lazy(() => import('./pages/FeatureIntroPage').then((m) => ({ default: m.IntroCommunityPage })))
const IntroProjectsPage = lazy(() => import('./pages/FeatureIntroPage').then((m) => ({ default: m.IntroProjectsPage })))
const IntroShowcasePage = lazy(() => import('./pages/FeatureIntroPage').then((m) => ({ default: m.IntroShowcasePage })))
// Jurnal publik "Catatan dari SINEVERSE" (9 Des 2026): artikel Panduan/
// Bacaan statis dari materi pustaka — bisa dibaca tamu tanpa login.
// Glosarium (18 Des 2026) khusus pengguna yang sudah punya akun: dijangkau
// dari menu akun (/profil), rutenya Protected.
const JurnalPage = lazy(() => import('./pages/JurnalPage').then((m) => ({ default: m.JurnalPage })))
const JurnalArticlePage = lazy(() => import('./pages/JurnalPage').then((m) => ({ default: m.JurnalArticlePage })))
const GlosariumPage = lazy(() => import('./pages/JurnalPage').then((m) => ({ default: m.GlosariumPage })))
const GlosariumArticlePage = lazy(() => import('./pages/JurnalPage').then((m) => ({ default: m.GlosariumArticlePage })))
// Halaman detail course PUBLIK (10 Des 2026): data statis dari seed — bisa
// dibaca tamu tanpa login. Route /kursus/:slug (bukan /course/:slug supaya
// tidak bentrok dengan /course/:id yang butuh login).
const CoursePublicPage = lazy(() => import('./pages/CoursePublicPage').then((m) => ({ default: m.CoursePublicPage })))
// Fase 2 Sineas Cilik (migrasi 091): persetujuan orang tua publik,
// halaman kebijakan anak, panel keamanan SMP, mentor moderator.
const ParentConsentPage = lazy(() => import('./pages/ParentConsentPage'))
const ChildSafetyPolicyPage = lazy(() => import('./pages/ChildSafetyPolicyPage'))
const AdminSmpSafetyPage = lazy(() => import('./pages/AdminSmpSafetyPage'))
const GuardianTeacherPage = lazy(() => import('./pages/GuardianTeacherPage'))
// Fase 6/7 Sineas Cilik: halaman publik Sineas Cilik terbuka nasional +
// panel admin arsip minat sekolah (model lama, bukan syarat).
const SmpPublicPage = lazy(() => import('./pages/SmpPublicPage'))
const SmaPublicPage = lazy(() => import('./pages/SmaPublicPage'))
const FounderToolPage = lazy(() => import('./pages/FounderToolPage'))
const FounderMenuPage = lazy(() => import('./pages/FounderMenuPage'))
const DokumenPage = lazy(() => import('./pages/DokumenPage'))
const AdminSchoolInterestsPage = lazy(() => import('./pages/AdminSchoolInterestsPage'))
const AdminRecordsPage = lazy(() => import('./pages/AdminRecordsPage'))

function NotFoundPage() {
  return (
    <div className="page">
      <h1>Halaman tidak ditemukan</h1>
      <p className="muted">Alamat yang kamu buka tidak ada di SINEVERSE.</p>
      <Link to="/" className="btn btn-primary">
        Kembali ke Beranda
      </Link>
    </div>
  )
}

function Protected({ children }: { children: React.ReactNode }) {
  return <ProtectedRoute>{children}</ProtectedRoute>
}

// Portofolio: slug = halaman publik siswa (migrasi 221, tanpa akun);
// UUID = portofolio internal lama (Crew Finder), tetap terproteksi.
function PortfolioRoute() {
  const { slug } = useParams<{ slug: string }>()
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(slug ?? '')
  if (isUuid) {
    return (
      <Protected>
        <FounderViewOnly>
          <PortfolioPage />
        </FounderViewOnly>
      </Protected>
    )
  }
  return <PublicPortfolioPage />
}

export default function App() {
  return (
    <AuthProvider>
      <HashRouter>
        <ErrorBoundary>
        <Suspense fallback={<div className="page"><p className="muted">Memuat halaman…</p></div>}>
        <Routes>
          {/* Ruang Naskah: shell mockup sendiri (sidebar/topbar sendiri),
              di luar Layout platform — tanpa header/footer/FAB/nav bawah.
              Gerbang izin SMP + Protected + FounderViewOnly tetap membungkus. */}
          <Route path="ruang-naskah" element={<Protected><SmpConsentGate><FounderViewOnly><RuangNaskahPage /></FounderViewOnly></SmpConsentGate></Protected>} />
          <Route element={<Layout />}>
            <Route index element={<HomePage />} />
            <Route
              path="founder"
              element={
                <RoleRoute roles={['founder']}>
                  <div className="page"><FounderHome profileName="Founder" /></div>
                </RoleRoute>
              }
            />
            {/* Halaman khusus tombol aksi cepat Founder (bukan scroll). */}
            <Route path="founder/pengumuman" element={<RoleRoute roles={['founder']}><FounderToolPage tool="pengumuman" /></RoleRoute>} />
            <Route path="founder/catatan" element={<RoleRoute roles={['founder']}><FounderToolPage tool="catatan" /></RoleRoute>} />
            <Route path="founder/peralatan" element={<RoleRoute roles={['founder']}><FounderToolPage tool="peralatan" /></RoleRoute>} />
            {/* Menu Founder lengkap 18 menu A–E (13 Des 2026). */}
            <Route path="founder/menu" element={<RoleRoute roles={['founder']}><FounderMenuPage /></RoleRoute>} />
            <Route path="founder/menu/:slug" element={<RoleRoute roles={['founder']}><FounderMenuPage /></RoleRoute>} />
            <Route path="telegram-notifikasi" element={<RoleRoute roles={['founder', 'admin']}><TelegramSettingsPage /></RoleRoute>} />
            <Route path="founder/dokumen" element={<RoleRoute roles={['founder']}><DokumenPage role="founder" /></RoleRoute>} />
            <Route path="admin/dokumen" element={<RoleRoute roles={['admin']}><DokumenPage role="admin" /></RoleRoute>} />
            <Route path="login" element={<LoginPage />} />
            <Route path="register" element={<RegisterPage />} />
            <Route path="tentang" element={<AboutPage section="tentang" />} />
            {/* Ruang Founder dihapus atas perintah Founder 13 Des 2026: rute lama ke Beranda. */}
            <Route path="ruang-founder" element={<Navigate to="/" replace />} />
            <Route path="persetujuan-orang-tua/:token" element={<ParentConsentPage />} />
            <Route path="kebijakan-perlindungan-anak" element={<AboutPage section="perlindungan-anak" />} />
            <Route path="aturan-komunitas-smp" element={<ChildSafetyPolicyPage section="aturan-komunitas-smp" />} />
            <Route path="panduan-orang-tua" element={<ChildSafetyPolicyPage section="panduan-orang-tua" />} />
            <Route path="panduan-guru-pendamping" element={<ChildSafetyPolicyPage section="panduan-guru-pendamping" />} />
            {/* Halaman publik Sineas Cilik terbuka nasional (Fase 7),
                dibaca tamu tanpa login. */}
            <Route path="sineas-cilik" element={<SmpPublicPage />} />
            <Route path="smp" element={<Navigate to="/sineas-cilik" replace />} />
            <Route path="sineas-muda" element={<SmaPublicPage />} />
            <Route path="privasi" element={<AboutPage section="privasi" />} />
            <Route path="syarat" element={<AboutPage section="syarat" />} />
            <Route path="refund" element={<AboutPage section="refund" />} />
            <Route path="legalitas" element={<AboutPage section="legalitas" />} />
            <Route path="jurnal" element={<JurnalPage />} />
            <Route path="jurnal/:slug" element={<JurnalArticlePage />} />
            {/* Detail course publik (10 Des 2026) — statis, tanpa login. */}
            <Route path="kursus/:slug" element={<CoursePublicPage />} />
            {/* Pusat Bantuan / SINEBOT (Tahap 2) — publik, bukan Protected. */}
            <Route path="bantuan" element={<HelpCenterPage />} />
            {/* Halaman perkenalan fitur (publik) — tepat di atas rute fitur. */}
            <Route path="akademi/perkenalan" element={<IntroAcademyPage />} />
            <Route path="akademi" element={<AkademiPage />} />
            <Route path="course/:id" element={<Protected><CourseDetailPage /></Protected>} />
            {/* Grade Book per course (D25, pola Mentari) — rekap per aktivitas. */}
            <Route
              path="course/:id/gradebook"
              element={<Protected><CourseGradeBookPage /></Protected>}
            />
            <Route path="lesson/:id" element={<Protected><LessonDetailPage /></Protected>} />
            {/* RPS — kini dijangkau dari Admin Panel (Editor RPS) dan
                Mentor Workspace (tautan di Overview), bukan menu utama. */}
            <Route path="rps" element={<RpsPage />} />
            <Route path="pengumuman" element={<AnnouncementsPage />} />
            {/* Showcase / Library / Events / Competitions: public read */}
            <Route path="showcase/perkenalan" element={<IntroShowcasePage />} />
            <Route path="showcase" element={<ShowcasePage />} />
            <Route path="showcase/:id" element={<FilmDetailPage />} />
            {/* Fase 4 SMP: halaman Karya + Etalase SMP dan Proyek Film Solo SMP. */}
            <Route path="karya-smp" element={<Protected><FounderViewOnly><SmpKaryaPage /></FounderViewOnly></Protected>} />
            <Route path="proyek-smp" element={<Protected><FounderViewOnly><SmpProyekPage /></FounderViewOnly></Protected>} />
            <Route path="pustaka" element={<LibraryPage />} />
            <Route path="pustaka/:id" element={<LibraryDetailPage />} />
            <Route path="acara" element={<EventsPage />} />
            {/* Webinar umum berbayar (migrasi 133) — publik tanpa akun. */}
            <Route path="webinar" element={<WebinarsPage />} />
            <Route path="webinar/:id" element={<WebinarsPage />} />
            <Route path="webinar/:id/daftar" element={<WebinarsPage />} />
            <Route path="acara/:id" element={<EventDetailPage />} />
            <Route path="growth" element={<Protected><FounderViewOnly><GrowthPage /></FounderViewOnly></Protected>} />
            {/* Kompetisi & Sertifikat kini tab di dalam halaman Events (/acara);
                rute lama tetap ada agar tautan/bookmark lama tidak putus. */}
            <Route path="kompetisi" element={<CompetitionsPage />} />
            <Route path="kompetisi/:id" element={<CompetitionDetailPage />} />
            <Route path="sertifikat/verifikasi" element={<VerifyCertificatePage />} />
            {/* Assessment (Fase B) */}
            <Route path="kuis/:id" element={<Protected><FounderViewOnly><QuizPage /></FounderViewOnly></Protected>} />
            <Route path="tugas/:id" element={<Protected><FounderViewOnly><AssignmentPage /></FounderViewOnly></Protected>} />
            <Route path="ujian" element={<Protected><FounderViewOnly><ExamsPage /></FounderViewOnly></Protected>} />
            <Route path="ujian/:id" element={<Protected><FounderViewOnly><ExamPage /></FounderViewOnly></Protected>} />
            {/* Notifications (Fase B) — kini lonceng di header, bukan menu utama. */}
            <Route path="notifikasi" element={<Protected><NotificationsPage /></Protected>} />
            <Route path="notifikasi/pengaturan" element={<Protected><NotificationPrefsPage /></Protected>} />
            {/* Community / Schools / Clubs (Fase C) */}
            <Route path="komunitas/perkenalan" element={<IntroCommunityPage />} />
            <Route path="komunitas" element={<Protected><FounderViewOnly><CommunitiesPage /></FounderViewOnly></Protected>} />
            <Route path="komunitas/:id" element={<Protected><FounderViewOnly><CommunityDetailPage /></FounderViewOnly></Protected>} />
            {/* Mentor Community (Fase 1, migrasi 060/061) — grup resmi admin +
                mentor; RoleRoute menampilkan "Akses terbatas" di tempat
                untuk peran lain (siswa/mentor pending). */}
            <Route
              path="komunitas-mentor"
              element={
                <RoleRoute roles={['mentor', 'admin']}>
                  <MentorGroupPage />
                </RoleRoute>
              }
            />
            <Route path="sekolah" element={<Protected><FounderViewOnly><SchoolsPage /></FounderViewOnly></Protected>} />
            {/* Projects / Crew Finder (Fase C) */}
            <Route path="proyek/perkenalan" element={<IntroProjectsPage />} />
            <Route path="proyek" element={<Protected><FounderViewOnly><ProjectsPage /></FounderViewOnly></Protected>} />
            <Route path="proyek/:id" element={<Protected><FounderViewOnly><ProjectDetailPage /></FounderViewOnly></Protected>} />
            {/* Project Team Chat (Fase 3, migrasi 068) — chat privat anggota proyek. */}
            <Route path="proyek/:id/chat" element={<Protected><FounderViewOnly><ProjectChatPage /></FounderViewOnly></Protected>} />
            <Route path="proyek-akhir" element={<FinalProjectsPage />} />
            <Route path="proyek-akhir/:id" element={<Protected><FinalProjectDetailPage /></Protected>} />
            <Route path="kru" element={<Protected><FounderViewOnly><CrewFinderPage /></FounderViewOnly></Protected>} />
            {/* Portfolio (Fase C) */}
            <Route path="portofolio" element={<Protected><FounderViewOnly><PortfolioPage /></FounderViewOnly></Protected>} />
            <Route path="portofolio/:slug" element={<PortfolioRoute />} />
            {/* Direktori Mentor (SINEVERSE Mentors) */}
            <Route path="mentors" element={<Protected><MentorsPage /></Protected>} />
            {/* Certificates (Fase D) — kini tab "Sertifikat Saya" di /acara;
                rute tetap ada agar tautan lama tidak putus. */}
            <Route path="sertifikat" element={<Protected><FounderViewOnly><CertificatesPage /></FounderViewOnly></Protected>} />
            {/* Office hours (Fase D) */}
            <Route path="jam-kantor" element={<Protected><FounderViewOnly><OfficeHoursPage /></FounderViewOnly></Protected>} />
            {/* Nilai / Tenggat / Ujian — kini dijangkau dari Academy & Growth,
                bukan menu utama; rute tetap ada. */}
            <Route path="nilai" element={<Protected><FounderViewOnly><GradebookPage /></FounderViewOnly></Protected>} />
            <Route path="tenggat" element={<Protected><FounderViewOnly><DeadlinesPage /></FounderViewOnly></Protected>} />
            {/* Profil — kini dijangkau dari header & Portofolio, bukan menu utama;
                rute tetap ada. */}
            <Route path="profil" element={<Protected><ProfilePage /></Protected>} />
            <Route path="profil/edit" element={<Protected><EditProfilePage /></Protected>} />
            {/* Glosarium menu akun (18 Des 2026) — hanya pengguna login. */}
            <Route path="glosarium" element={<Protected><GlosariumPage /></Protected>} />
            <Route path="suara-siswa" element={<Protected><FounderViewOnly><SuaraSiswaPage /></FounderViewOnly></Protected>} />
            <Route path="glosarium/:slug" element={<Protected><GlosariumArticlePage /></Protected>} />
            {/* Mentor Workspace (Fase D) — hanya mentor & admin. Siswa tidak
                bisa mendaftar sebagai mentor dari akun siswa (24 Nov 2026):
                pendaftaran mentor hanya lewat formulir pendaftaran
                (/register?role=mentor). */}
            <Route
              path="mentor"
              element={
                <RoleRoute roles={['mentor', 'admin']}>
                  <MentorPage />
                </RoleRoute>
              }
            />
            <Route
              path="mentor/course-builder"
              element={
                <RoleRoute roles={['mentor', 'admin']}>
                  <MentorCourseBuilderPage />
                </RoleRoute>
              }
            />
            <Route
              path="mentor/kelola-materi"
              element={
                <RoleRoute roles={['mentor', 'admin']}>
                  <MentorKelolaMateriPage />
                </RoleRoute>
              }
            />
            <Route
              path="mentor/course/:id"
              element={
                <RoleRoute roles={['mentor', 'admin']}>
                  <CourseBuilderPage />
                </RoleRoute>
              }
            />
            <Route
              path="mentor/penilaian"
              element={
                <RoleRoute roles={['mentor', 'admin']}>
                  <GradingQueuePage />
                </RoleRoute>
              }
            />
            <Route
              path="mentor/diskusi"
              element={
                <RoleRoute roles={['mentor', 'admin']}>
                  <MentorDiscussionsPage />
                </RoleRoute>
              }
            />
            <Route
              path="mentor/siswa"
              element={
                <RoleRoute roles={['mentor', 'admin']}>
                  <MentorStudentsPage />
                </RoleRoute>
              }
            />
            <Route
              path="mentor/analitik"
              element={
                <RoleRoute roles={['mentor', 'admin']}>
                  <MentorAnalyticsPage />
                </RoleRoute>
              }
            />
            <Route
              path="mentor/materi"
              element={
                <RoleRoute roles={['mentor', 'admin']}>
                  <MentorMaterialsPage />
                </RoleRoute>
              }
            />
            <Route
              path="mentor/video"
              element={
                <RoleRoute roles={['mentor', 'admin']}>
                  <MentorVideosPage />
                </RoleRoute>
              }
            />
            <Route
              path="mentor/kuis"
              element={
                <RoleRoute roles={['mentor', 'admin']}>
                  <MentorQuizzesPage />
                </RoleRoute>
              }
            />
            <Route
              path="mentor/rubrik"
              element={
                <RoleRoute roles={['mentor', 'admin']}>
                  <MentorRubricsPage />
                </RoleRoute>
              }
            />
            <Route
              path="mentor/pendamping-smp"
              element={
                <RoleRoute roles={['mentor', 'admin']}>
                  <GuardianTeacherPage />
                </RoleRoute>
              }
            />
            <Route
              path="mentor/pengumuman"
              element={
                <RoleRoute roles={['mentor', 'admin']}>
                  <MentorAnnouncementsPage />
                </RoleRoute>
              }
            />
            {/* Admin Panel (Fase D) */}
            <Route
              path="admin"
              element={
                <RoleRoute roles={['admin']}>
                  <AdminPage />
                </RoleRoute>
              }
            />
            <Route
              path="admin/ulasan"
              element={
                <RoleRoute roles={['admin', 'founder']}>
                  <AdminCourseReviewsPage />
                </RoleRoute>
              }
            />
            <Route
              path="admin/moderasi"
              element={
                <RoleRoute roles={['admin', 'founder']}>
                  <ModerationPage />
                </RoleRoute>
              }
            />
            <Route
              path="admin/keamanan-smp"
              element={
                <RoleRoute roles={['admin']}>
                  <AdminSmpSafetyPage />
                </RoleRoute>
              }
            />
            <Route
              path="admin/minat-sekolah"
              element={
                <RoleRoute roles={['admin']}>
                  <AdminSchoolInterestsPage />
                </RoleRoute>
              }
            />
            <Route
              path="admin/catatan-operasional"
              element={
                <RoleRoute roles={['admin']}>
                  <AdminRecordsPage />
                </RoleRoute>
              }
            />
            <Route
              path="admin/tiket"
              element={
                <RoleRoute roles={['admin']}>
                  <AdminTicketsPage />
                </RoleRoute>
              }
            />
            <Route
              path="admin/sinebot"
              element={
                <RoleRoute roles={['admin']}>
                  <AdminSinebotPage />
                </RoleRoute>
              }
            />
            <Route
              path="admin/rps"
              element={
                <RoleRoute roles={['admin', 'founder']}>
                  <RpsEditorPage />
                </RoleRoute>
              }
            />
            <Route
              path="admin/pengguna"
              element={
                <RoleRoute roles={['admin']}>
                  <AdminUsersPage />
                </RoleRoute>
              }
            />
            {/* Keaktifan & Teguran (migrasi 129): kehadiran mentor/siswa
                + teguran admin. Founder membaca versi baca-saja di menu
                Mentor & Kualitas, bukan di sini. */}
            <Route
              path="admin/keaktifan"
              element={
                <RoleRoute roles={['admin']}>
                  <AdminPresencePage />
                </RoleRoute>
              }
            />
            <Route
              path="admin/acara"
              element={
                <RoleRoute roles={['admin']}>
                  <AdminEventsPage />
                </RoleRoute>
              }
            />
            <Route
              path="admin/webinar"
              element={
                <RoleRoute roles={['admin']}>
                  <AdminWebinarsPage />
                </RoleRoute>
              }
            />
            <Route
              path="admin/pustaka"
              element={
                <RoleRoute roles={['admin']}>
                  <AdminLibraryPage />
                </RoleRoute>
              }
            />
            <Route
              path="admin/pengaturan"
              element={
                <RoleRoute roles={['admin']}>
                  <AdminSettingsPage />
                </RoleRoute>
              }
            />
            <Route
              path="admin/sections"
              element={
                <RoleRoute roles={['admin']}>
                  <AdminSectionsPage />
                </RoleRoute>
              }
            />
            <Route
              path="admin/enrollment"
              element={
                <RoleRoute roles={['admin']}>
                  <AdminEnrollmentsPage />
                </RoleRoute>
              }
            />
            <Route
              path="admin/tugas"
              element={
                <RoleRoute roles={['admin']}>
                  <AdminAssignmentsPage />
                </RoleRoute>
              }
            />
            <Route
              path="admin/kuis"
              element={
                <RoleRoute roles={['admin']}>
                  <AdminQuizzesPage />
                </RoleRoute>
              }
            />
            <Route
              path="admin/sertifikat"
              element={
                <RoleRoute roles={['admin']}>
                  <AdminCertificatesPage />
                </RoleRoute>
              }
            />
            {/* Terbitkan sertifikat — 10 Des 2026, opsi 1 Founder: route
                lama tetap membuka form terbitan untuk admin + mentor
                (komponen tab yang sama), sementara /admin/sertifikat
                (daftar + tab) tetap khusus admin. */}
            <Route
              path="admin/sertifikat/terbitkan"
              element={
                <RoleRoute roles={['admin', 'mentor']}>
                  <IssueCourseCertificatePage />
                </RoleRoute>
              }
            />
            <Route
              path="admin/materi"
              element={
                <RoleRoute roles={['admin']}>
                  <AdminResourcesPage />
                </RoleRoute>
              }
            />
            <Route
              path="admin/analitik"
              element={
                <RoleRoute roles={['admin']}>
                  <AdminAnalyticsPage />
                </RoleRoute>
              }
            />
            {/* Analitik Akademi kini tab di /admin/analitik
                (10 Des 2026, refactor panel Admin) — rute lama tetap ada
                agar tautan/bookmark lama tidak putus. */}
            <Route
              path="admin/analitik-akademi"
              element={
                <RoleRoute roles={['admin']}>
                  <Navigate to="/admin/analitik?tab=akademi" replace />
                </RoleRoute>
              }
            />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
        </Suspense>
        </ErrorBoundary>
      </HashRouter>
    </AuthProvider>
  )
}
