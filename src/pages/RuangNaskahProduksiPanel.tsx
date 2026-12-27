// Panel Produksi & Kolaborasi Ruang Naskah (28 Des 2026):
// menulis bareng real-time (Sineas Muda), breakdown, jadwal, anggaran,
// call sheet, shot list/storyboard, revisi berwarna. Bentuk mockup v5
// tidak diubah: panel ini hidup di modal dari drawer Menu & Alat.

import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { friendlyError } from '../lib/friendlyError'
import {
  buildScriptPdf,
  downloadBlob,
  safeFilename,
  uid,
  type PaperSize,
  type Screenplay,
} from '../lib/ruangNaskah'
import {
  BREAKDOWN_CATEGORIES,
  REVISION_COLORS,
  SHOT_ANGLES,
  SHOT_MOVEMENTS,
  SHOT_TYPES,
  autoBreakdown,
  autoSchedule,
  budgetTotal,
  buildCallSheetPdf,
  buildProductionPdf,
  buildShotListPdf,
  changedElementIds,
  diffRevisions,
  normalizeProduction,
  revisionColor,
  rupiah,
  scenesOf,
  type ProductionData,
  type RevisionSnapshot,
  type ShotItem,
} from '../lib/ruangNaskahProduksi'

export type ProduksiTab = 'kolaborasi' | 'breakdown' | 'jadwal' | 'callsheet' | 'shot' | 'revisi'

interface Collaborator {
  id: string
  screenplay_id: string
  user_id: string
  permission: 'view' | 'edit'
  display_name: string
  role_label: string
  created_at: string
}

interface Candidate {
  id: string
  name: string
  role: string
  jenjang: string | null
}

interface Props {
  draft: Screenplay
  author: string
  paper: PaperSize
  isOwner: boolean
  canEdit: boolean
  cilik: boolean
  presenceNames: string[]
  activeSceneLabel?: string
  onPatch: (patch: Partial<Screenplay>) => void
  say: (msg: string, err?: boolean) => void
}

export default function RuangNaskahProduksiPanel({
  draft,
  author,
  paper,
  isOwner,
  canEdit,
  cilik,
  presenceNames,
  activeSceneLabel,
  onPatch,
  say,
}: Props) {
  const [tab, setTab] = useState<ProduksiTab>('kolaborasi')
  const production = useMemo(() => normalizeProduction(draft.production), [draft.production])
  const shots = useMemo(
    () => (Array.isArray(draft.shots) ? (draft.shots as ShotItem[]) : []),
    [draft.shots],
  )
  const revisions = useMemo(
    () => (Array.isArray(draft.revisions) ? (draft.revisions as RevisionSnapshot[]) : []),
    [draft.revisions],
  )
  const scenes = useMemo(() => scenesOf(draft.elements), [draft.elements])

  const patchProduction = (patch: Partial<ProductionData>) =>
    onPatch({ production: { ...production, ...patch } })
  const patchShots = (next: ShotItem[]) => onPatch({ shots: next })

  // ---------------------------------------------------------- kolaborasi
  const [collabs, setCollabs] = useState<Collaborator[]>([])
  const [query, setQuery] = useState('')
  const [candidates, setCandidates] = useState<Candidate[]>([])
  const [invitePerm, setInvitePerm] = useState<'view' | 'edit'>('edit')
  const [busy, setBusy] = useState(false)

  const loadCollabs = useCallback(async () => {
    if (draft.id.startsWith('local-')) return
    const { data } = await supabase
      .from('screenplay_collaborators')
      .select('*')
      .eq('screenplay_id', draft.id)
      .order('created_at')
    setCollabs((data ?? []) as Collaborator[])
  }, [draft.id])

  useEffect(() => {
    void loadCollabs()
  }, [loadCollabs])

  async function searchCandidates() {
    if (query.trim().length < 3) {
      say('Ketik minimal 3 huruf nama atau email calon kolaborator.', true)
      return
    }
    setBusy(true)
    const { data, error } = await supabase.rpc('search_screenplay_collaborators', {
      p_query: query.trim(),
    })
    setBusy(false)
    if (error) {
      say(friendlyError(error, 'Pencarian kolaborator gagal.'), true)
      return
    }
    setCandidates((data ?? []) as Candidate[])
    if (!data?.length) say('Tidak ditemukan siswa Sineas Muda / mentor dengan kata itu.')
  }

  async function invite(c: Candidate) {
    if (!isOwner) { say('Hanya pemilik naskah yang bisa mengundang kolaborator.', true); return }
    setBusy(true)
    const { data: auth } = await supabase.auth.getUser()
    const { error } = await supabase.from('screenplay_collaborators').insert({
      screenplay_id: draft.id,
      user_id: c.id,
      permission: invitePerm,
      display_name: c.name,
      role_label: c.role === 'mentor' ? 'Mentor Sineas' : c.role === 'siswa' ? 'Siswa Sineas Muda' : c.role,
      invited_by: auth.user?.id,
    })
    setBusy(false)
    if (error) {
      say(friendlyError(error, 'Undangan kolaborator gagal. Mungkin sudah terdaftar.'), true)
      return
    }
    say(`${c.name} sekarang bisa ${invitePerm === 'edit' ? 'ikut menyunting' : 'melihat'} naskah ini.`)
    setCandidates([])
    setQuery('')
    void loadCollabs()
  }

  async function changePerm(c: Collaborator, permission: 'view' | 'edit') {
    if (!isOwner) { say('Hanya pemilik naskah yang bisa mengubah izin kolaborator.', true); return }
    const { error } = await supabase
      .from('screenplay_collaborators')
      .update({ permission })
      .eq('id', c.id)
    if (error) {
      say(friendlyError(error, 'Izin kolaborator gagal diubah.'), true)
      return
    }
    setCollabs((all) => all.map((x) => (x.id === c.id ? { ...x, permission } : x)))
  }

  async function revoke(c: Collaborator) {
    if (!isOwner) { say('Hanya pemilik naskah yang bisa mencabut akses kolaborator.', true); return }
    const { error } = await supabase.from('screenplay_collaborators').delete().eq('id', c.id)
    if (error) {
      say(friendlyError(error, 'Akses kolaborator gagal dicabut.'), true)
      return
    }
    setCollabs((all) => all.filter((x) => x.id !== c.id))
    say(`Akses ${c.display_name || 'kolaborator'} dicabut.`)
  }

  // ------------------------------------------------------------- revisi
  // Semantik untuk pelajar: "Tandai" MEMBEKUKAN set sekarang sebagai
  // pembanding, lalu membuka set warna berikutnya. Baris yang berubah
  // sesudah tanda masuk set berikutnya itu dan ekspor berbintang memakai
  // warna set berikutnya (Putih = naskah awal tanpa bintang, perubahan
  // pertama berbintang Biru, dst.).
  const [compareId, setCompareId] = useState('')
  const lastRevision = revisions[revisions.length - 1] ?? null
  const changedNow = useMemo(
    () => changedElementIds(draft.elements, lastRevision?.elements ?? null),
    [draft.elements, lastRevision],
  )
  const compareTarget = revisions.find((r) => r.id === compareId) ?? lastRevision
  const diff = useMemo(
    () => (compareTarget ? diffRevisions(compareTarget.elements, draft.elements) : null),
    [compareTarget, draft.elements],
  )
  const diffVsLast = useMemo(
    () => (lastRevision ? diffRevisions(lastRevision.elements, draft.elements) : null),
    [lastRevision, draft.elements],
  )
  const removedCount = diffVsLast?.removed.length ?? 0
  const changedTotal = changedNow.size + removedCount
  const nextColorAfter = (key: string) => {
    const idx = REVISION_COLORS.findIndex((c) => c.key === key)
    return REVISION_COLORS[Math.min(idx + 1, REVISION_COLORS.length - 1)]
  }
  const openSetColor = lastRevision ? nextColorAfter(lastRevision.color) : null
  const freezeColor = lastRevision ? openSetColor : REVISION_COLORS[0]

  function markRevision() {
    if (!draft.elements.some((e) => e.text.trim())) {
      say('Naskah masih kosong, belum ada set revisi yang bisa dibekukan. Tulis isinya dulu.', true)
      return
    }
    if (revisions.length >= 10 && !window.confirm(
      'Batas 10 set revisi tercapai. Set tertua akan dibuang supaya set baru bisa disimpan. Lanjutkan?',
    )) return
    const color = freezeColor ?? REVISION_COLORS[0]
    const snap: RevisionSnapshot = {
      id: uid(),
      color: color.key,
      label: `Revisi ${color.label}`,
      note: '',
      created_at: new Date().toISOString(),
      elements: draft.elements.map((e) => ({ ...e })),
      cards: draft.cards.map((c) => ({ ...c })),
    }
    onPatch({ revisions: [...revisions.slice(-9), snap] })
    const following = nextColorAfter(color.key)
    say(
      color.key === 'hijau'
        ? 'Set Hijau dibekukan. Hijau warna terakhir urutan resmi, perubahan sesudah ini tetap berbintang Hijau.'
        : `Set ${color.label} dibekukan sebagai pembanding. Perubahan sesudah ini masuk Revisi ${following.label} dan akan berbintang ${following.label.toLowerCase()} di ekspor.`,
    )
  }

  function exportRevisionPdf() {
    if (!draft.elements.some((e) => e.text.trim())) {
      say('Naskah masih kosong, belum ada isi yang bisa diekspor.', true)
      return
    }
    if (!lastRevision || !openSetColor) {
      // Belum ada set revisi: ekspor biasa, TANPA label Putih berbintang.
      downloadBlob(
        buildScriptPdf(draft.title, author, draft.elements, paper),
        `${safeFilename(draft.title)}.pdf`,
      )
      say('Belum ada set revisi yang dibekukan, jadi ini ekspor naskah biasa tanpa bintang. Tekan "Bekukan Set Putih" dulu, lalu perubahanmu berbintang Biru.')
      return
    }
    const color = openSetColor
    const date = new Date().toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    })
    downloadBlob(
      buildScriptPdf(draft.title, author, draft.elements, paper, {
        label: `Revisi ${color.label} - ${date}`,
        hex: color.hex === '#FFFFFF' ? '#5C6C80' : color.hex,
        changedIds: changedNow,
      }),
      `${safeFilename(draft.title)}-revisi-${color.key}.pdf`,
    )
    say(
      `PDF Revisi ${color.label} terunduh: ${changedNow.size} baris baru/berubah berbintang` +
        (removedCount ? `, ${removedCount} baris dihapus sejak set ${revisionColor(lastRevision.color).label} (baris terhapus tidak bisa berbintang, tapi dihitung berubah).` : '.'),
    )
  }

  // ------------------------------------------------------------ shot img
  function onShotImage(shotId: string, file: File | null) {
    if (!file) return
    if (file.size > 400_000) {
      say('Gambar storyboard maksimal 400 KB supaya naskah tetap ringan.', true)
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      patchShots(
        shots.map((s) => (s.id === shotId ? { ...s, image: String(reader.result) } : s)),
      )
    }
    reader.readAsDataURL(file)
  }

  const tabs: { key: ProduksiTab; label: string }[] = [
    { key: 'kolaborasi', label: 'Menulis Bareng' },
    { key: 'breakdown', label: 'Breakdown' },
    { key: 'jadwal', label: 'Jadwal & Anggaran' },
    { key: 'callsheet', label: 'Call Sheet' },
    { key: 'shot', label: 'Shot List' },
    { key: 'revisi', label: 'Revisi Berwarna' },
  ]

  return (
    <div className="rn-prod">
      <div className="rn-prod-tabs" role="tablist" aria-label="Produksi dan kolaborasi">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            className={`rn-prod-tab ${tab === t.key ? 'on' : ''}`}
            onClick={() => setTab(t.key)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'kolaborasi' && (
        <div>
          <p className="rn-muted">
            Undang teman Sineas Muda atau Mentor Sineas untuk melihat atau ikut menyunting
            naskah ini secara langsung. Perubahan tersinkron real-time; kalau dua orang
            mengubah bersamaan, kamu diberi pilihan, tidak ditimpa diam-diam.
          </p>
          <p className="rn-prod-presence" aria-live="polite">
            <span className="rn-prod-dot" /> Sedang membuka:{' '}
            {presenceNames.length ? presenceNames.join(', ') : 'kamu'}
          </p>
          {cilik || draft.mode === 'cilik' ? (
            <p className="rn-ai-note-box">
              Menulis bareng tidak tersedia untuk Sineas Cilik. Di Cilik, bantuan tetap lewat
              catatan Mentor Sineas yang terikat baris naskah.
            </p>
          ) : draft.id.startsWith('local-') ? (
            <p className="rn-muted">Tunggu naskah tersimpan ke server dulu, lalu undang kolaborator.</p>
          ) : (
            <>
              {isOwner && (
                <div className="rn-prod-invite">
                  <input
                    className="rn-input"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Cari nama / email siswa Muda atau mentor…"
                    aria-label="Cari kolaborator"
                  />
                  <select
                    className="rn-select"
                    value={invitePerm}
                    onChange={(e) => setInvitePerm(e.target.value as 'view' | 'edit')}
                    aria-label="Izin kolaborator"
                  >
                    <option value="edit">Boleh menyunting</option>
                    <option value="view">Hanya melihat</option>
                  </select>
                  <button type="button" className="rn-btn rn-btn-g" disabled={busy} onClick={() => void searchCandidates()}>
                    Cari
                  </button>
                </div>
              )}
              {candidates.length > 0 && (
                <div className="rn-list" style={{ marginTop: 10 }}>
                  {candidates.map((c) => (
                    <div key={c.id} className="rn-list-item rn-prod-row">
                      <span>
                        <b>{c.name}</b>
                        <small>{c.role === 'mentor' ? 'Mentor Sineas' : `Siswa ${c.jenjang?.toUpperCase() ?? ''}`}</small>
                      </span>
                      <button type="button" className="rn-btn rn-btn-g sm" disabled={busy} onClick={() => void invite(c)}>
                        Undang
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <h3>Kolaborator naskah ini</h3>
              {collabs.length === 0 && <p className="rn-muted">Belum ada kolaborator.</p>}
              <div className="rn-list">
                {collabs.map((c) => (
                  <div key={c.id} className="rn-list-item rn-prod-row">
                    <span>
                      <b>{c.display_name || 'Kolaborator'}</b>
                      <small>
                        {c.role_label} · {c.permission === 'edit' ? 'boleh menyunting' : 'hanya melihat'}
                      </small>
                    </span>
                    {isOwner && (
                      <span className="rn-card-actions">
                        <button
                          type="button"
                          className="rn-btn rn-btn-w sm"
                          onClick={() => void changePerm(c, c.permission === 'edit' ? 'view' : 'edit')}
                        >
                          {c.permission === 'edit' ? 'Jadikan lihat saja' : 'Izinkan menyunting'}
                        </button>
                        <button type="button" className="rn-btn rn-btn-w sm danger" onClick={() => void revoke(c)}>
                          Cabut akses
                        </button>
                      </span>
                    )}
                  </div>
                ))}
              </div>
              {!isOwner && (
                <p className="rn-muted">
                  Kamu kolaborator naskah ini ({canEdit ? 'boleh menyunting' : 'hanya melihat'}).
                  Pengaturan pemilik tetap di tangan pemilik naskah.
                </p>
              )}
            </>
          )}
        </div>
      )}

      {tab === 'breakdown' && (
        <div>
          <p className="rn-muted">
            Kebutuhan tiap adegan: tokoh dan lokasi terdeteksi dari naskah, properti/kostum/
            peralatan kamu tandai sendiri.
          </p>
          <div className="rn-card-actions" style={{ marginBottom: 10 }}>
            <button
              type="button"
              className="rn-btn rn-btn-g"
              disabled={!canEdit}
              onClick={() => {
                if (production.breakdown.length > 0 && !window.confirm(
                  'Breakdown yang ada (termasuk kebutuhan manualmu) akan diganti hasil otomatis dari naskah. Lanjutkan?',
                )) return
                patchProduction({ breakdown: autoBreakdown(draft.elements) })
                say('Breakdown dibuat dari tokoh dan lokasi di naskah. Tambahkan properti dan kostum manual.')
              }}
            >
              Buat dari Naskah
            </button>
            <button
              type="button"
              className="rn-btn rn-btn-w"
              disabled={!canEdit}
              onClick={() =>
                patchProduction({
                  breakdown: [
                    ...production.breakdown,
                    { id: uid(), scene: scenes[0] ? `1. ${scenes[0].heading}` : '', category: 'Properti', item: '', note: '' },
                  ],
                })
              }
            >
              + Kebutuhan
            </button>
          </div>
          <div className="rn-prod-table">
            {production.breakdown.map((b) => (
              <div key={b.id} className="rn-prod-grid rn-prod-grid-bd">
                <input className="rn-input" value={b.scene} disabled={!canEdit} aria-label="Adegan"
                  onChange={(e) => patchProduction({ breakdown: production.breakdown.map((x) => x.id === b.id ? { ...x, scene: e.target.value } : x) })} />
                <select className="rn-select" value={b.category} disabled={!canEdit} aria-label="Kategori"
                  onChange={(e) => patchProduction({ breakdown: production.breakdown.map((x) => x.id === b.id ? { ...x, category: e.target.value } : x) })}>
                  {BREAKDOWN_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                </select>
                <input className="rn-input" value={b.item} disabled={!canEdit} placeholder="Kebutuhan" aria-label="Kebutuhan"
                  onChange={(e) => patchProduction({ breakdown: production.breakdown.map((x) => x.id === b.id ? { ...x, item: e.target.value } : x) })} />
                <input className="rn-input" value={b.note} disabled={!canEdit} placeholder="Catatan" aria-label="Catatan"
                  onChange={(e) => patchProduction({ breakdown: production.breakdown.map((x) => x.id === b.id ? { ...x, note: e.target.value } : x) })} />
                {canEdit && (
                  <button type="button" className="rn-btn rn-btn-w sm danger" aria-label="Hapus kebutuhan"
                    onClick={() => patchProduction({ breakdown: production.breakdown.filter((x) => x.id !== b.id) })}>✕</button>
                )}
              </div>
            ))}
            {production.breakdown.length === 0 && <p className="rn-muted">Belum ada breakdown. Tekan “Buat dari Naskah”.</p>}
          </div>
        </div>
      )}

      {tab === 'jadwal' && (
        <div>
          <h3>Jadwal Syuting</h3>
          <div className="rn-card-actions" style={{ marginBottom: 10 }}>
            <button type="button" className="rn-btn rn-btn-g" disabled={!canEdit}
              onClick={() => {
                if (production.schedule.length > 0 && !window.confirm(
                  'Jadwal yang ada (termasuk tanggal/jam manualmu) akan diganti jadwal otomatis per lokasi. Lanjutkan?',
                )) return
                patchProduction({ schedule: autoSchedule(draft.elements) })
                say('Jadwal awal dibuat per lokasi. Atur tanggal dan jam kumpulnya.')
              }}>
              Buat per Lokasi
            </button>
            <button type="button" className="rn-btn rn-btn-w" disabled={!canEdit}
              onClick={() => patchProduction({ schedule: [...production.schedule, { id: uid(), day: `Hari ${production.schedule.length + 1}`, date: '', location: '', scenes: '', callTime: '07.00', note: '' }] })}>
              + Hari Syuting
            </button>
          </div>
          {production.schedule.map((s) => (
            <div key={s.id} className="rn-prod-grid rn-prod-grid-sch">
              {(['day', 'date', 'location', 'scenes', 'callTime', 'note'] as const).map((field) => (
                <input key={field} className="rn-input" value={s[field]} disabled={!canEdit}
                  type={field === 'date' ? 'date' : 'text'}
                  placeholder={{ day: 'Hari', date: 'Tanggal', location: 'Lokasi', scenes: 'Adegan', callTime: 'Jam kumpul', note: 'Catatan' }[field]}
                  aria-label={field}
                  onChange={(e) => patchProduction({ schedule: production.schedule.map((x) => x.id === s.id ? { ...x, [field]: e.target.value } : x) })} />
              ))}
              {canEdit && (
                <button type="button" className="rn-btn rn-btn-w sm danger" aria-label="Hapus hari"
                  onClick={() => patchProduction({ schedule: production.schedule.filter((x) => x.id !== s.id) })}>✕</button>
              )}
            </div>
          ))}
          <h3 style={{ marginTop: 18 }}>Anggaran Sederhana</h3>
          <p className="rn-muted">
            Tulis Rp0 untuk yang pinjam/gratis supaya jelas tidak ada biaya tersembunyi.
            Total saat ini <b>{rupiah(budgetTotal(production.budget))}</b>, cadangan 10%{' '}
            {rupiah(budgetTotal(production.budget) * 0.1)}, total + cadangan{' '}
            <b>{rupiah(budgetTotal(production.budget) * 1.1)}</b>.
          </p>
          {production.budget.map((b) => (
            <div key={b.id} className="rn-prod-grid rn-prod-grid-bud">
              <input className="rn-input" value={b.item} disabled={!canEdit} placeholder="Item (mis. konsumsi, transport)" aria-label="Item anggaran"
                onChange={(e) => patchProduction({ budget: production.budget.map((x) => x.id === b.id ? { ...x, item: e.target.value } : x) })} />
              <input className="rn-input" type="number" min={0} value={b.qty} disabled={!canEdit} aria-label="Jumlah"
                onChange={(e) => patchProduction({ budget: production.budget.map((x) => x.id === b.id ? { ...x, qty: Math.max(0, Number(e.target.value) || 0) } : x) })} />
              <input className="rn-input" type="number" min={0} value={b.price} disabled={!canEdit} aria-label="Harga satuan"
                onChange={(e) => patchProduction({ budget: production.budget.map((x) => x.id === b.id ? { ...x, price: Math.max(0, Number(e.target.value) || 0) } : x) })} />
              <input className="rn-input" value={b.note ?? ''} disabled={!canEdit} placeholder="Catatan (mis. pinjam sekolah)" aria-label="Catatan anggaran"
                onChange={(e) => patchProduction({ budget: production.budget.map((x) => x.id === b.id ? { ...x, note: e.target.value } : x) })} />
              <span className="rn-prod-subtotal">{rupiah(Math.max(0, Number(b.qty) || 0) * Math.max(0, Number(b.price) || 0))}</span>
              {canEdit && (
                <button type="button" className="rn-btn rn-btn-w sm danger" aria-label="Hapus item"
                  onClick={() => patchProduction({ budget: production.budget.filter((x) => x.id !== b.id) })}>✕</button>
              )}
            </div>
          ))}
          <div className="rn-card-actions" style={{ marginTop: 10 }}>
            <button type="button" className="rn-btn rn-btn-w" disabled={!canEdit}
              onClick={() => patchProduction({ budget: [...production.budget, { id: uid(), item: '', qty: 1, price: 0, note: '' }] })}>
              + Item Anggaran
            </button>
            <button type="button" className="rn-btn rn-btn-g"
              onClick={() => { downloadBlob(buildProductionPdf(draft.title, author, production), `${safeFilename(draft.title)}-breakdown-produksi.pdf`); say('PDF breakdown, jadwal, dan anggaran terunduh.') }}>
              Ekspor PDF Produksi
            </button>
          </div>
        </div>
      )}

      {tab === 'callsheet' && (
        <div>
          <p className="rn-muted">
            Lembar panggilan hari syuting untuk kru dan pemeran. Demi privasi, kontak cukup
            penanggung jawab/guru, bukan nomor semua siswa.
          </p>
          {(
            [
              ['date', 'Tanggal syuting', 'date'],
              ['callTime', 'Jam kumpul', 'text'],
              ['location', 'Lokasi kumpul', 'text'],
              ['contact', 'Kontak penanggung jawab', 'text'],
              ['notes', 'Catatan (bawa apa, aturan lokasi)', 'text'],
            ] as const
          ).map(([field, label, type]) => (
            <div key={field}>
              <label className="rn-label">{label}</label>
              <input className="rn-input" type={type} value={production.callSheet[field]} disabled={!canEdit}
                onChange={(e) => patchProduction({ callSheet: { ...production.callSheet, [field]: e.target.value } })} />
            </div>
          ))}
          <button type="button" className="rn-btn rn-btn-g" style={{ marginTop: 14 }}
            onClick={() => { downloadBlob(buildCallSheetPdf(draft.title, author, production), `${safeFilename(draft.title)}-call-sheet.pdf`); say('Call sheet PDF terunduh.') }}>
            Ekspor Call Sheet PDF
          </button>
        </div>
      )}

      {tab === 'shot' && (
        <div>
          <p className="rn-muted">
            Daftar shot per adegan dengan istilah asli: Long Shot, Medium Shot, Close Up.
            Kartu storyboard teks; gambar boleh unggahanmu sendiri (maks 400 KB).
          </p>
          <div className="rn-card-actions" style={{ marginBottom: 10 }}>
            <button type="button" className="rn-btn rn-btn-g" disabled={!canEdit}
              onClick={() => {
                const scene = scenes[0]
                patchShots([...shots, {
                  id: uid(),
                  scene: activeSceneLabel || (scene ? `${scene.number}. ${scene.heading}` : ''),
                  number: `${shots.length + 1}`,
                  type: 'Medium Shot', angle: 'Eye Level', movement: 'Statis',
                  duration: '5', note: '',
                }])
              }}>
              + Shot
            </button>
            <button type="button" className="rn-btn rn-btn-w"
              onClick={() => { downloadBlob(buildShotListPdf(draft.title, author, shots), `${safeFilename(draft.title)}-shot-list.pdf`); say('Shot list PDF terunduh.') }}>
              Ekspor Shot List PDF
            </button>
            <span className="rn-muted">
              {shots.length} shot · perkiraan {shots.reduce((s, x) => s + Math.max(0, parseFloat(x.duration) || 0), 0)} detik
            </span>
          </div>
          <div className="rn-prod-shots">
            {shots.map((s, idx) => (
              <div key={s.id} className="rn-prod-shot">
                {s.image ? (
                  <img src={s.image} alt={`Storyboard shot ${s.number}`} className="rn-prod-shot-img" />
                ) : (
                  <div className="rn-prod-shot-empty">{s.type}</div>
                )}
                <div className="rn-prod-grid rn-prod-grid-shot">
                  <input className="rn-input" value={s.scene} disabled={!canEdit} placeholder="Adegan" aria-label="Adegan shot"
                    onChange={(e) => patchShots(shots.map((x) => x.id === s.id ? { ...x, scene: e.target.value } : x))} />
                  <input className="rn-input" value={s.number} disabled={!canEdit} placeholder="No" aria-label="Nomor shot"
                    onChange={(e) => patchShots(shots.map((x) => x.id === s.id ? { ...x, number: e.target.value } : x))} />
                  <select className="rn-select" value={s.type} disabled={!canEdit} aria-label="Jenis shot"
                    onChange={(e) => patchShots(shots.map((x) => x.id === s.id ? { ...x, type: e.target.value } : x))}>
                    {SHOT_TYPES.map((t) => <option key={t}>{t}</option>)}
                  </select>
                  <select className="rn-select" value={s.angle} disabled={!canEdit} aria-label="Sudut kamera"
                    onChange={(e) => patchShots(shots.map((x) => x.id === s.id ? { ...x, angle: e.target.value } : x))}>
                    {SHOT_ANGLES.map((t) => <option key={t}>{t}</option>)}
                  </select>
                  <select className="rn-select" value={s.movement} disabled={!canEdit} aria-label="Gerakan kamera"
                    onChange={(e) => patchShots(shots.map((x) => x.id === s.id ? { ...x, movement: e.target.value } : x))}>
                    {SHOT_MOVEMENTS.map((t) => <option key={t}>{t}</option>)}
                  </select>
                  <input className="rn-input" type="number" min={0} value={s.duration} disabled={!canEdit} placeholder="Detik" aria-label="Durasi detik"
                    onChange={(e) => patchShots(shots.map((x) => x.id === s.id ? { ...x, duration: e.target.value === '' ? '' : String(Math.max(0, Number(e.target.value) || 0)) } : x))} />
                </div>
                <textarea className="rn-input" value={s.note} disabled={!canEdit} rows={2}
                  placeholder="Catatan visual: apa yang terlihat di frame ini?"
                  aria-label="Catatan visual"
                  onChange={(e) => patchShots(shots.map((x) => x.id === s.id ? { ...x, note: e.target.value } : x))} />
                {canEdit && (
                  <div className="rn-card-actions">
                    <button type="button" className="rn-btn rn-btn-w sm" disabled={idx === 0}
                      onClick={() => { const next = [...shots]; [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]]; patchShots(next) }}>↑ Naik</button>
                    <button type="button" className="rn-btn rn-btn-w sm" disabled={idx === shots.length - 1}
                      onClick={() => { const next = [...shots]; [next[idx + 1], next[idx]] = [next[idx], next[idx + 1]]; patchShots(next) }}>↓ Turun</button>
                    <label className="rn-btn rn-btn-w sm rn-prod-upload">
                      Gambar storyboard
                      <input type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif" hidden
                        onChange={(e) => onShotImage(s.id, e.target.files?.[0] ?? null)} />
                    </label>
                    <button type="button" className="rn-btn rn-btn-w sm danger"
                      onClick={() => patchShots(shots.filter((x) => x.id !== s.id))}>Hapus shot</button>
                  </div>
                )}
              </div>
            ))}
            {shots.length === 0 && <p className="rn-muted">Belum ada shot. Tambahkan shot pertama adegan pembuka.</p>}
          </div>
        </div>
      )}

      {tab === 'revisi' && (
        <div>
          <p className="rn-muted">
            Set revisi berwarna ala produksi, urutan resmi Putih → Biru → Pink → Kuning →
            Hijau. Caranya: <b>bekukan</b> set sekarang sebagai pembanding, lalu perubahan
            sesudahnya masuk set warna <b>berikutnya</b> dan berbintang warna itu di ekspor
            PDF. Contoh: bekukan Putih, ubah dialog, ekspor jadi Revisi Biru berbintang.
            Maksimal 10 set tersimpan; set tertua dibuang bila kamu membekukan set ke-11.
          </p>
          <div className="rn-prod-revcolors">
            {REVISION_COLORS.map((c) => (
              <span key={c.key} className="rn-prod-revchip" style={{ background: c.soft }}>
                <i style={{ background: c.hex }} /> {c.label}
                {lastRevision?.color === c.key ? ' · dibekukan' : openSetColor?.key === c.key ? ' · set berjalan' : ''}
              </span>
            ))}
          </div>
          <div className="rn-card-actions" style={{ margin: '10px 0' }}>
            <button type="button" className="rn-btn rn-btn-g" disabled={!canEdit} onClick={markRevision}>
              Bekukan Set {(freezeColor ?? REVISION_COLORS[0]).label}
              {freezeColor && freezeColor.key !== 'hijau' ? ` · mulai ${nextColorAfter(freezeColor.key).label}` : ''}
            </button>
            <button type="button" className="rn-btn rn-btn-w" onClick={exportRevisionPdf}>
              {openSetColor ? `Ekspor PDF Revisi ${openSetColor.label} Berbintang` : 'Ekspor PDF (belum ada revisi)'}
            </button>
            <span className="rn-muted">
              {lastRevision
                ? `${changedTotal} baris berubah sejak set ${revisionColor(lastRevision.color).label} dibekukan (${changedNow.size} baru/berubah + ${removedCount} dihapus)`
                : 'Belum ada set dibekukan: ekspor masih naskah biasa tanpa bintang.'}
            </span>
          </div>
          {revisions.length > 0 && (
            <>
              <label className="rn-label">Bandingkan naskah sekarang dengan revisi</label>
              <select className="rn-select" value={compareTarget?.id ?? ''}
                onChange={(e) => setCompareId(e.target.value)} aria-label="Revisi pembanding">
                {revisions.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label} — {new Date(r.created_at).toLocaleString('id-ID')}
                  </option>
                ))}
              </select>
              {diff && (
                <div className="rn-prod-diff">
                  <p>
                    <b>{diff.added.length}</b> baris baru · <b>{diff.changed.length}</b> baris
                    berubah · <b>{diff.removed.length}</b> baris dihapus
                  </p>
                  {diff.added.slice(0, 8).map((e) => (
                    <p key={e.id} className="rn-prod-diff-add">+ {e.text}</p>
                  ))}
                  {diff.changed.slice(0, 8).map(({ before, after }) => (
                    <p key={after.id}>
                      <span className="rn-prod-diff-del">{before.text}</span>
                      <br />
                      <span className="rn-prod-diff-add">→ {after.text}</span>
                    </p>
                  ))}
                  {diff.removed.slice(0, 8).map((e) => (
                    <p key={e.id} className="rn-prod-diff-del">− {e.text}</p>
                  ))}
                </div>
              )}
              <h3>Riwayat set revisi</h3>
              <div className="rn-list">
                {[...revisions].reverse().map((r) => (
                  <div key={r.id} className="rn-list-item rn-prod-row">
                    <span>
                      <b>{r.label}</b>
                      <small>{new Date(r.created_at).toLocaleString('id-ID')} · {r.elements.length} elemen</small>
                    </span>
                    {canEdit && (
                      <button type="button" className="rn-btn rn-btn-w sm"
                        onClick={() => {
                          if (window.confirm(`Kembalikan isi naskah ke ${r.label}? Isi sekarang diganti snapshot revisi itu.`)) {
                            onPatch({ elements: r.elements.map((e) => ({ ...e })), cards: r.cards.map((c) => ({ ...c })) })
                            say(`Naskah dikembalikan ke ${r.label}.`)
                          }
                        }}>
                        Kembalikan
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  )
}
