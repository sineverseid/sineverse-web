// SINEVERSE — Drawer "Course Index" (D24.13, pola Mentari).
// Panel samping: judul "Course Index" + tombol X hijau SINEVERSE,
// daftar "General" + "Pertemuan 1..N", masing-masing dengan chevron
// expand yang membuka daftar 10 langkah pertemuan itu. Klik baris
// melompat ke seksi/lesson yang bersangkutan; klik langkah melompat
// ke langkah itu. Pertemuan aktif di-highlight abu-abu. Tanpa biru.
import { useState } from 'react'
import Icon from './icons'

/** Satu langkah Indeks: label sama dengan kartu di halaman pertemuan,
 * stepIndex = indeks internal langkah (0-9) untuk lompat ke kartunya.
 * Nomor tampil di drawer adalah urutan 1..N langkah yang benar-benar
 * ada di pertemuan itu, sama dengan nomor kartu. */
export interface CourseIndexStep {
  label: string
  stepIndex: number
}

/** Daftar bawaan bila langkah per pertemuan belum termuat: langkah
 * yang selalu ada di pertemuan materi, tanpa Tautan Kelas Daring
 * (hanya tampil bila dijadwalkan, lewat steps per item). */
export const COURSE_INDEX_STEPS: CourseIndexStep[] = [
  { label: 'Pretest', stepIndex: 0 },
  { label: 'Materi Inti SINEVERSE', stepIndex: 1 },
  { label: 'Video Ajar', stepIndex: 2 },
  { label: 'Presentasi', stepIndex: 3 },
  { label: 'Referensi Bacaan', stepIndex: 4 },
  { label: 'Pendukung Lainnya', stepIndex: 5 },
  { label: 'Penugasan Terstruktur', stepIndex: 6 },
  { label: 'Forum Diskusi', stepIndex: 8 },
  { label: 'Posttest', stepIndex: 9 },
]

export interface CourseIndexItem {
  /** id lesson (atau id unik lain yang dikenali pemanggil). */
  id: string
  meetingNumber: number | null
  title: string
  /** Langkah yang benar-benar ada di pertemuan ini; kosong = bawaan. */
  steps?: CourseIndexStep[]
}

interface CourseIndexDrawerProps {
  open: boolean
  onClose: () => void
  courseTitle: string
  items: CourseIndexItem[]
  /** id item yang sedang aktif (lesson yang dibuka / seksi yang dipilih). */
  activeId: string | null
  onSelectGeneral: () => void
  onSelectItem: (item: CourseIndexItem) => void
  onSelectStep: (item: CourseIndexItem, stepIndex: number) => void
}

export default function CourseIndexDrawer({
  open,
  onClose,
  courseTitle,
  items,
  activeId,
  onSelectGeneral,
  onSelectItem,
  onSelectStep,
}: CourseIndexDrawerProps) {
  const [expanded, setExpanded] = useState<Set<string>>(new Set())
  if (!open) return null
  const toggleExpand = (itemId: string) => {
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(itemId)) next.delete(itemId)
      else next.add(itemId)
      return next
    })
  }
  return (
    <>
      <div className="course-index-overlay" onClick={onClose} aria-hidden="true" />
      <aside className="course-index-drawer" aria-label={`Indeks Kursus — ${courseTitle}`}>
        <div className="course-index-head">
          <h2>Indeks Kursus</h2>
          <button type="button" className="btn btn-primary btn-small" onClick={onClose} aria-label="Tutup Indeks Kursus">
            ✕
          </button>
        </div>
        <button
          type="button"
          className="course-index-row"
          onClick={() => {
            onSelectGeneral()
            onClose()
          }}
        >
          <span aria-hidden="true">☰</span>
          <span className="course-index-row-label">Umum</span>
        </button>
        {items.map((item) => {
          const isActive = item.id === activeId
          const isExpanded = expanded.has(item.id)
          return (
            <div key={item.id}>
              <div className={`course-index-row${isActive ? ' active' : ''}`}>
                <button
                  type="button"
                  className="course-index-row-main"
                  onClick={() => {
                    onSelectItem(item)
                    onClose()
                  }}
                >
                  <span aria-hidden="true">☰</span>
                  <span className="course-index-row-label">
                    {item.meetingNumber !== null ? `Pertemuan ${item.meetingNumber}` : item.title}
                  </span>
                </button>
                <button
                  type="button"
                  className="course-index-chevron"
                  onClick={() => toggleExpand(item.id)}
                  aria-label={isExpanded ? 'Tutup langkah' : 'Buka langkah'}
                  aria-expanded={isExpanded}
                >
                  <span
                    style={{
                      display: 'inline-block',
                      transform: isExpanded ? 'rotate(90deg)' : 'none',
                      transition: 'transform 0.15s ease',
                    }}
                  >
                    <Icon name="chevronRight" size={16} />
                  </span>
                </button>
              </div>
              {isExpanded && (
                <ul className="course-index-steps">
                  {(item.steps ?? COURSE_INDEX_STEPS).map((step, i) => (
                    <li key={step.stepIndex}>
                      <button
                        type="button"
                        className="link-button"
                        onClick={() => {
                          onSelectStep(item, step.stepIndex)
                          onClose()
                        }}
                      >
                        {i + 1}. {step.label}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )
        })}
      </aside>
    </>
  )
}
