// SINEVERSE — tabel keaktifan + daftar teguran, dipakai bersama oleh
// halaman admin Keaktifan & Teguran (dengan klik baris -> detail) dan
// panel baca-saja Founder (tanpa klik, tanpa form).
import {
  fmtDurasi,
  fmtWib,
  presenceRoleLabel,
  warningEmailStatusLabel,
  type AdminWarning,
  type PresenceOverviewRow,
} from '../lib/presence'

export function PresenceStatus({ online }: { online: boolean }) {
  return (
    <span className={`presence-status${online ? ' is-online' : ''}`}>
      <span className="presence-dot" aria-hidden="true" />
      {online ? 'Online' : 'Offline'}
    </span>
  )
}

export function PresenceTable({
  rows,
  selectedId,
  onSelect,
}: {
  rows: PresenceOverviewRow[]
  selectedId?: string | null
  /** Bila ada, baris bisa diklik untuk membuka detail orang itu. */
  onSelect?: (row: PresenceOverviewRow) => void
}) {
  return (
    <div className="grade-table-wrap presence-table-wrap">
      <table className="grade-table presence-table">
        <thead>
          <tr>
            <th>Nama</th>
            <th>Status</th>
            <th>Terakhir login</th>
            <th>Terakhir keluar</th>
            <th>Hari ini</th>
            <th>7 hari</th>
            <th>30 hari</th>
            {onSelect && <th>Aksi</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={row.id}
              className={
                `${onSelect ? 'presence-row-clickable' : ''}` +
                `${selectedId === row.id ? ' presence-row-selected' : ''}`
              }
              onClick={onSelect ? () => onSelect(row) : undefined}
            >
              <td>
                <strong>{row.nama ?? 'Tanpa nama'}</strong>
                <span className="presence-sub">
                  {presenceRoleLabel(row.role, row.jenjang)}
                </span>
              </td>
              <td>
                <PresenceStatus online={row.online} />
              </td>
              <td>{fmtWib(row.terakhir_login)}</td>
              <td>{row.online ? '— (sedang online)' : fmtWib(row.terakhir_keluar)}</td>
              <td>{fmtDurasi(row.durasi_hari_ini_detik)}</td>
              <td>{fmtDurasi(row.durasi_7_hari_detik)}</td>
              <td>{fmtDurasi(row.durasi_30_hari_detik)}</td>
              {onSelect && (
                <td>
                  <button
                    type="button"
                    className="btn btn-small"
                    onClick={(e) => {
                      e.stopPropagation()
                      onSelect(row)
                    }}
                  >
                    Detail
                  </button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** Daftar teguran (riwayat). showTarget=false bila sudah di konteks orangnya. */
export function WarningList({
  warnings,
  showTarget = true,
}: {
  warnings: AdminWarning[]
  showTarget?: boolean
}) {
  if (warnings.length === 0) {
    return <p className="muted">Belum ada teguran tercatat.</p>
  }
  return (
    <ul className="presence-warning-list">
      {warnings.map((w) => (
        <li key={w.id} className="presence-warning">
          <div className="presence-warning-head">
            <strong>{w.title}</strong>
            <span className="presence-sub">{fmtWib(w.created_at)}</span>
          </div>
          <p className="presence-warning-body">{w.body}</p>
          <p className="presence-sub">
            {showTarget && <>Untuk {w.target_nama ?? 'Tanpa nama'} · </>}
            oleh {w.admin_nama ?? 'Admin'} · {warningEmailStatusLabel(w.email_status)}
          </p>
        </li>
      ))}
    </ul>
  )
}
