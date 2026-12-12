// SINEVERSE — Panel Admin Keamanan SMP (Fase 2, migrasi 091):
// status persetujuan orang tua per siswa SMP, kirim ulang / tautan
// manual / tarik persetujuan, verifikasi mentor moderator, antrean
// pra-moderasi komentar SMP, dan laporan terbuka.
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import PageHeader from '../components/PageHeader'
import { useAuth } from '../context/AuthContext'
import { fmtDate } from '../lib/guarded'
import {
  adminConsentLink,
  adminRevokeConsent,
  consentStatusLabel,
  decideGuardianTeacher,
  ensureSmpSchoolCommunity,
  fetchAllConsents,
  fetchGuardianTeachers,
  fetchOpenReports,
  fetchPendingModeration,
  moderateSmpContent,
  resolveReport,
  sendConsentEmail,
} from '../lib/childSafety'
import type {
  GuardianTeacher,
  ParentConsent,
  PendingModerationItem,
  SmpReport,
} from '../lib/childSafety'
import { targetTypeLabel } from '../lib/moderation'

export default function AdminSmpSafetyPage() {
  const { user } = useAuth()
  const [consents, setConsents] = useState<ParentConsent[] | null>(null)
  const [guardians, setGuardians] = useState<GuardianTeacher[] | null>(null)
  const [pending, setPending] = useState<PendingModerationItem[] | null>(null)
  const [reports, setReports] = useState<SmpReport[] | null>(null)
  const [loading, setLoading] = useState(true)
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [c, g, p, r] = await Promise.all([
        fetchAllConsents(),
        fetchGuardianTeachers(),
        fetchPendingModeration(),
        fetchOpenReports(),
      ])
      setConsents(c)
      setGuardians(g)
      setPending(p)
      setReports(r)
    } catch {
      setError('Data keamanan SMP gagal dimuat. Coba muat ulang halaman ini.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  async function act(id: string, fn: () => Promise<string>) {
    if (busyId) return
    setBusyId(id)
    setError(null)
    try {
      setNotice(await fn())
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Tindakan gagal. Coba lagi.')
    } finally {
      setBusyId(null)
    }
  }

  const notActive = consents === null && guardians === null && pending === null

  return (
        <div className="page">
          <PageHeader
            icon="school"
            title="Keamanan SMP"
            subtitle="Persetujuan orang tua/wali, mentor moderator, pra-moderasi komentar, dan laporan jalur SMP."
          />
          {notice && <p className="notice-box">{notice}</p>}
          {error && <p className="error-box">{error}</p>}
          {loading ? (
            <p className="muted">Memuat…</p>
          ) : notActive ? (
            <p className="notice-box">
              Fitur keamanan SMP belum aktif di server — migrasi 091 belum diterapkan.
              Jalankan migrasi 089, 090, lalu 091 di Supabase SQL Editor, dan deploy Edge
              Function send-parent-consent-email.
            </p>
          ) : (
            <>
              <section className="section">
                <h2>Persetujuan Orang Tua/Wali ({consents?.length ?? 0})</h2>
                {(consents ?? []).length === 0 ? (
                  <p className="empty">Belum ada permintaan persetujuan.</p>
                ) : (
                  <ul className="discussion-list">
                    {(consents ?? []).map((c) => (
                      <li key={c.id} className="discussion-item">
                        <p className="discussion-meta">
                          {c.student_name} · {c.scope === 'akun' ? 'Akun SMP' : 'Tampil publik karya'} ·{' '}
                          {consentStatusLabel(c.status)} · diminta {fmtDate(c.requested_at)}
                        </p>
                        <p>
                          Orang tua/wali: {c.guardian_name} ({c.guardian_relation}) ·{' '}
                          {c.guardian_email}
                          {c.guardian_phone ? ` · ${c.guardian_phone}` : ''} · Email:{' '}
                          {c.email_status}
                          {c.email_error ? ` (${c.email_error})` : ''}
                        </p>
                        <p style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                          {c.status === 'menunggu' && (
                            <>
                              <button
                                type="button"
                                className="btn btn-ghost btn-small"
                                disabled={busyId === c.id}
                                onClick={() =>
                                  void act(c.id, async () => {
                                    const result = await sendConsentEmail(c.id)
                                    return result.ok
                                      ? `Tautan terkirim ulang ke ${c.guardian_email}.`
                                      : result.error ?? 'Email belum terkirim.'
                                  })
                                }
                              >
                                Kirim Ulang Email
                              </button>
                              <button
                                type="button"
                                className="btn btn-ghost btn-small"
                                disabled={busyId === c.id}
                                onClick={() =>
                                  void act(c.id, async () => {
                                    const link = await adminConsentLink(c.id)
                                    await navigator.clipboard.writeText(link).catch(() => undefined)
                                    return `Tautan manual dibuat dan disalin: ${link}`
                                  })
                                }
                              >
                                Buat Tautan Manual
                              </button>
                            </>
                          )}
                          {c.status !== 'dicabut' && (
                            <button
                              type="button"
                              className="btn btn-ghost btn-small"
                              disabled={busyId === c.id}
                              onClick={() => {
                                if (!window.confirm('Tarik persetujuan ini? Akses terkait dihentikan.')) return
                                void act(c.id, async () => {
                                  await adminRevokeConsent(c.id)
                                  return 'Persetujuan ditarik oleh admin.'
                                })
                              }}
                            >
                              Tarik Persetujuan
                            </button>
                          )}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="section">
                <h2>Mentor Moderator Terdaftar ({guardians?.length ?? 0})</h2>
                {(guardians ?? []).length === 0 ? (
                  <p className="empty">Belum ada pengajuan mentor moderator.</p>
                ) : (
                  <ul className="discussion-list">
                    {(guardians ?? []).map((g) => (
                      <li key={g.id} className="discussion-item">
                        <p className="discussion-meta">
                          {g.profile_name} · {g.school_name} · {g.status} ·{' '}
                          {fmtDate(g.created_at)}
                        </p>
                        {g.note && <p>{g.note}</p>}
                        <p style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                          {g.status === 'menunggu' && user && (
                            <>
                              <button
                                type="button"
                                className="btn btn-primary btn-small"
                                disabled={busyId === g.id}
                                onClick={() =>
                                  void act(g.id, async () => {
                                    await decideGuardianTeacher(g.id, 'disetujui', user.id)
                                    return 'Mentor moderator terverifikasi.'
                                  })
                                }
                              >
                                Verifikasi
                              </button>
                              <button
                                type="button"
                                className="btn btn-ghost btn-small"
                                disabled={busyId === g.id}
                                onClick={() =>
                                  void act(g.id, async () => {
                                    await decideGuardianTeacher(g.id, 'ditolak', user.id)
                                    return 'Pengajuan mentor moderator ditolak.'
                                  })
                                }
                              >
                                Tolak
                              </button>
                            </>
                          )}
                          {g.status === 'disetujui' && (
                            <>
                              <button
                                type="button"
                                className="btn btn-ghost btn-small"
                                disabled={busyId === g.id}
                                onClick={() =>
                                  void act(g.id, async () => {
                                    const communityId = await ensureSmpSchoolCommunity(g.school_id)
                                    return `Komunitas sekolah tertutup siap (${communityId}).`
                                  })
                                }
                              >
                                Siapkan Komunitas Pelajar SMP
                              </button>
                              {user && (
                                <button
                                  type="button"
                                  className="btn btn-ghost btn-small"
                                  disabled={busyId === g.id}
                                  onClick={() =>
                                    void act(g.id, async () => {
                                      await decideGuardianTeacher(g.id, 'dicabut', user.id)
                                      return 'Status mentor moderator dicabut.'
                                    })
                                  }
                                >
                                  Cabut
                                </button>
                              )}
                            </>
                          )}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="section">
                <h2>Antrean Pra-Moderasi Komentar SMP ({pending?.length ?? 0})</h2>
                {(pending ?? []).length === 0 ? (
                  <p className="empty">Tidak ada komentar menunggu moderasi.</p>
                ) : (
                  <ul className="discussion-list">
                    {(pending ?? []).map((item) => (
                      <li key={`${item.targetType}-${item.id}`} className="discussion-item">
                        <p className="discussion-meta">
                          {item.authorName} · {item.context} · {fmtDate(item.createdAt)}
                        </p>
                        <p>{item.body}</p>
                        <p style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            className="btn btn-primary btn-small"
                            disabled={busyId === item.id}
                            onClick={() =>
                              void act(item.id, async () => {
                                await moderateSmpContent(item.targetType, item.id, 'setujui')
                                return 'Komentar disetujui dan tampil.'
                              })
                            }
                          >
                            Setujui
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-small"
                            disabled={busyId === item.id}
                            onClick={() =>
                              void act(item.id, async () => {
                                await moderateSmpContent(item.targetType, item.id, 'tolak')
                                return 'Komentar ditolak dan disembunyikan.'
                              })
                            }
                          >
                            Tolak
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-small"
                            disabled={busyId === item.id}
                            onClick={() => {
                              if (!window.confirm('Hapus konten ini permanen?')) return
                              void act(item.id, async () => {
                                await moderateSmpContent(item.targetType, item.id, 'hapus')
                                return 'Konten dihapus.'
                              })
                            }}
                          >
                            Hapus
                          </button>
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="section">
                <h2>Laporan Terbuka ({reports?.length ?? 0})</h2>
                {(reports ?? []).length === 0 ? (
                  <p className="empty">Tidak ada laporan terbuka.</p>
                ) : (
                  <ul className="discussion-list">
                    {(reports ?? []).map((r) => (
                      <li key={r.id} className="discussion-item">
                        <p className="discussion-meta">
                          {targetTypeLabel(r.target_type)} · dilaporkan {r.reporter_name} ·{' '}
                          {fmtDate(r.created_at)}
                        </p>
                        <p>{r.reason || 'Tanpa alasan tertulis.'}</p>
                        <p style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                          {r.target_id &&
                            ['community_post', 'community_reply', 'discussion', 'film'].includes(
                              r.target_type,
                            ) && (
                              <button
                                type="button"
                                className="btn btn-ghost btn-small"
                                disabled={busyId === r.id}
                                onClick={() =>
                                  void act(r.id, async () => {
                                    await moderateSmpContent(
                                      r.target_type,
                                      r.target_id as string,
                                      r.target_type === 'discussion' ? 'tolak' : 'sembunyikan',
                                      r.reason ?? undefined,
                                    )
                                    if (user) await resolveReport(r.id, 'resolved', user.id)
                                    return 'Konten disembunyikan/ditolak dan laporan diselesaikan.'
                                  })
                                }
                              >
                                Sembunyikan Konten + Selesaikan
                              </button>
                            )}
                          {user && (
                            <>
                              <button
                                type="button"
                                className="btn btn-ghost btn-small"
                                disabled={busyId === r.id}
                                onClick={() =>
                                  void act(r.id, async () => {
                                    await resolveReport(r.id, 'resolved', user.id)
                                    return 'Laporan ditandai selesai.'
                                  })
                                }
                              >
                                Selesai
                              </button>
                              <button
                                type="button"
                                className="btn btn-ghost btn-small"
                                disabled={busyId === r.id}
                                onClick={() =>
                                  void act(r.id, async () => {
                                    await resolveReport(r.id, 'dismissed', user.id)
                                    return 'Laporan diabaikan.'
                                  })
                                }
                              >
                                Abaikan
                              </button>
                            </>
                          )}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
                <p>
                  <Link to="/panduan-guru-pendamping">Panduan Moderator/Mentor</Link> ·{' '}
                  <Link to="/kebijakan-perlindungan-anak">Kebijakan Perlindungan Anak</Link>
                </p>
              </section>
            </>
          )}
        </div>
  )
}
