// SINEVERSE — KPI sertifikat mentor (migrasi 127).
// Angka dihitung server dari data nyata; klien hanya menampilkan.
// Penerbitan/pencabutan sertifikat mentor hanya Founder; admin memantau.
import { friendlyError } from './friendlyError'
import { supabase } from './supabase'

export interface MentorKpi {
  is_main: boolean
  is_co_mentor: boolean
  started_at: string | null
  months: number | null
  period_start: string | null
  period_end: string
  graduates: number
  enrolled_students: number
  active_students: number
  submissions_total: number
  submissions_graded: number
  graded_pct: number | null
  graded_late: number
  graded_unknown_timing: number
  overdue_ungraded: number
  rating_count: number
  rating_avg: number | null
  rating_no_data: boolean
  violations: number
  open_reports: number
  syarat: {
    masa_mengampu: boolean
    siswa_aktif: boolean
    tugas_dinilai: boolean
    rating: boolean
    tanpa_pelanggaran: boolean
  }
  eligible: boolean
}

export interface MentorKpiCertificate {
  id: string
  serial: string
  status: 'valid' | 'revoked' | 'inactive'
  issued_at: string
  period_start: string | null
  period_end: string | null
  mentor_kpi: MentorKpi | null
  revoked_at: string | null
  revocation_reason: string | null
}

export interface MentorKpiRow {
  mentor_id: string
  mentor_name: string
  course_id: string
  course_title: string
  jenjang: string[] | null
  kpi: MentorKpi
  certificate: MentorKpiCertificate | null
}

export interface MentorKpiPanelData {
  can_issue: boolean
  rows: MentorKpiRow[]
}

/** Panel KPI mentor: Founder penuh, admin pantau baca-saja (server yang
 *  menentukan can_issue dari peran pemanggil). */
export async function getMentorKpiPanel(): Promise<MentorKpiPanelData> {
  const { data, error } = await supabase.rpc('get_mentor_kpi_panel')
  if (error) throw new Error(friendlyError(error, 'Panel KPI mentor gagal dimuat.'))
  const panel = (data ?? { can_issue: false, rows: [] }) as MentorKpiPanelData
  return { can_issue: panel.can_issue === true, rows: panel.rows ?? [] }
}
