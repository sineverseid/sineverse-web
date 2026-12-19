-- 168: Audit Mentor/Admin/Founder (19 Des 2026).
-- Suara pengusul usulan (Suara Siswa & Mentor) sudah terhitung 1 di
-- tampilan (1 + jumlah vote). Pengusul yang ikut voting usulannya
-- sendiri membuat suaranya terhitung dobel. Klien kini menonaktifkan
-- tombol untuk usulan sendiri; kebijakan ini menutup jalur API-nya.
-- Vote sendiri yang sudah terlanjur ada tidak dihapus di sini
-- (keputusan pembersihan data ada di koordinator/Founder).
drop policy if exists feature_votes_own on public.feature_request_votes;
create policy feature_votes_own on public.feature_request_votes for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid()
    and exists (select 1 from public.profiles p
                 where p.id = auth.uid() and p.role in ('siswa','mentor'))
    and exists (select 1 from public.feature_requests fr
                 where fr.id = feature_request_votes.request_id
                   and fr.created_by <> auth.uid()));
