import { Link } from 'react-router-dom'
import type { ReactNode } from 'react'
import { useAuth } from '../context/AuthContext'

/** Founder hanya memantau (13 Des 2026): halaman peserta (tugas, kuis,
 *  ujian, nilai, tenggat, sertifikat saya, kru, jam kantor, karya/proyek
 *  SMP, portofolio saya, chat proyek, growth) tidak dibuka sebagai
 *  peserta. Pratinjau kursus/pelajaran tetap boleh lewat Akademi. */
export default function FounderViewOnly({ children }: { children: ReactNode }) {
  const { profile, loading } = useAuth()
  if (loading) return <>{children}</>
  if (profile?.role !== 'founder') return <>{children}</>
  return (
    <div className="page">
      <h1>Mode lihat saja</h1>
      <p className="empty">
        Kamu masuk sebagai Founder. Founder hanya memantau platform dan tidak
        mengikuti kursus, mengerjakan tugas/kuis, ikut komunitas/proyek/
        sekolah, atau beraksi sebagai peserta di halaman ini. Formulir aksi
        peserta disembunyikan supaya tidak ada tindakan yang pasti ditolak
        server. Pratinjau kursus dan pelajaran tetap bisa dibuka dari Akademi.
      </p>
      <p>
        <Link to="/founder" className="btn btn-primary">Ke Dashboard Founder</Link>{' '}
        <Link to="/akademi" className="btn btn-secondary">Pratinjau Akademi</Link>
      </p>
    </div>
  )
}
