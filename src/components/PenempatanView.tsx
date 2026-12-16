import React, { useMemo, useState } from 'react';
import {
  Building2,
  Calendar,
  Database,
  Layers,
  List,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { AuthSession, Dudika, FullAppData, Penempatan } from '../types/pkl';
import { callApi } from '../services/api';
import { syncDkvDataToBackend } from '../services/syncDkv';
import { formatTanggalID } from '../utils/grading';
import { ConfirmDialog } from './FeedbackUI';

interface PenempatanViewProps {
  data: FullAppData;
  session: AuthSession;
  selectedProgram: string;
  onDataUpdated: (next: FullAppData) => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

export const PenempatanView: React.FC<PenempatanViewProps> = ({
  data,
  session,
  selectedProgram,
  onDataUpdated,
  onNotify,
}) => {
  const isAdmin = session.user.peran === 'admin';
  const [viewMode, setViewMode] = useState<'table' | 'grouped'>('table');
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [syncDkvMsg, setSyncDkvMsg] = useState('');

  // Single modal
  const [modalPen, setModalPen] = useState<Partial<Penempatan> | null>(null);
  // Inline new DUDIKA creation inside single placement modal
  const [addingNewLocation, setAddingNewLocation] = useState(false);
  const [newLocNama, setNewLocNama] = useState('');
  const [newLocAlamat, setNewLocAlamat] = useState('');
  const [newLocInstruktur, setNewLocInstruktur] = useState('');
  const [newLocInstrukturNip, setNewLocInstrukturNip] = useState('');

  // Direct DUDIKA location edit modal (from Grouped view)
  const [dudikaEditModal, setDudikaEditModal] = useState<Partial<Dudika> | null>(null);

  // Batch modal
  const [batchOpen, setBatchOpen] = useState(false);
  const [batchSiswaIds, setBatchSiswaIds] = useState<string[]>([]);
  const [batchDudikaId, setBatchDudikaId] = useState('');
  const [batchGuruId, setBatchGuruId] = useState('');
  const [batchMulai, setBatchMulai] = useState('2026-07-13');
  const [batchSelesai, setBatchSelesai] = useState('2026-12-04');

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const enriched = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.penempatans
      .map((p) => {
        const siswa = data.siswas.find((s) => s.id === p.siswa_id);
        const dudika = data.dudikas.find((d) => d.id === p.dudika_id);
        const guru = data.gurus.find((g) => g.id === p.guru_id);
        return { p, siswa, dudika, guru };
      })
      .filter(({ p, siswa, dudika, guru }) => {
        if (!siswa) return false;
        if (selectedProgram && siswa.program_kode !== selectedProgram) return false;
        if (!q) return true;
        return (
          siswa.nama.toLowerCase().includes(q) ||
          siswa.kelas.toLowerCase().includes(q) ||
          (dudika?.nama_tempat.toLowerCase().includes(q) ?? false) ||
          (dudika?.instruktur_nama.toLowerCase().includes(q) ?? false) ||
          (dudika?.instruktur_nip?.toLowerCase().includes(q) ?? false) ||
          (guru?.nama.toLowerCase().includes(q) ?? false) ||
          (p.proyek?.toLowerCase().includes(q) ?? false) ||
          (p.kota_kab?.toLowerCase().includes(q) ?? false)
        );
      });
  }, [data, selectedProgram, search]);

  const unplacedSiswas = useMemo(() => {
    const placed = new Set(
      data.penempatans
        .filter(
          (p) =>
            p.tahun_ajaran === data.setting.tahun_ajaran &&
            p.semester === data.setting.semester
        )
        .map((p) => p.siswa_id)
    );
    return data.siswas.filter(
      (s) =>
        s.aktif &&
        !placed.has(s.id) &&
        (!selectedProgram || s.program_kode === selectedProgram)
    );
  }, [data, selectedProgram]);

  const groupedByDudika = useMemo(() => {
    const map = new Map<
      string,
      {
        dudika: Dudika | null;
        dudikaName: string;
        alamat: string;
        instruktur: string;
        instrukturNip: string;
        items: typeof enriched;
      }
    >();
    enriched.forEach((row) => {
      const key = row.p.dudika_id || 'NONE';
      if (!map.has(key)) {
        map.set(key, {
          dudika: row.dudika || null,
          dudikaName: row.dudika?.nama_tempat || 'Belum Ditentukan',
          alamat: row.dudika?.alamat || '',
          instruktur: row.dudika?.instruktur_nama || '—',
          instrukturNip: row.dudika?.instruktur_nip || '',
          items: [],
        });
      }
      map.get(key)!.items.push(row);
    });
    return Array.from(map.entries());
  }, [enriched]);

  const openPlacementModal = (initial: Partial<Penempatan>) => {
    setAddingNewLocation(false);
    setNewLocNama('');
    setNewLocAlamat('');
    setNewLocInstruktur('');
    setNewLocInstrukturNip('');
    setModalPen({
      ...initial,
      tgl_mulai: initial.tgl_mulai || '2026-07-13',
      tgl_selesai: initial.tgl_selesai || '2026-12-04',
    });
  };

  const handleSaveSingle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalPen) return;
    if (modalPen.tgl_mulai && modalPen.tgl_selesai && modalPen.tgl_selesai < modalPen.tgl_mulai) {
      onNotify('error', 'Tanggal selesai tidak boleh sebelum tanggal mulai.');
      return;
    }

    let targetDudikaId = modalPen.dudika_id || '';
    setBusy(true);

    if (addingNewLocation) {
      const cleanName = newLocNama.trim();
      if (!cleanName) {
        setBusy(false);
        onNotify('error', 'Nama tempat lokasi PKL baru wajib diisi.');
        return;
      }
      const createdId = `DUD-${Date.now()}`;
      const createRes = await callApi<FullAppData>(
        'saveDudika',
        {
          id: createdId,
          nama_tempat: cleanName,
          alamat: newLocAlamat.trim(),
          bidang_usaha: '',
          instruktur_nama: newLocInstruktur.trim(),
          instruktur_nip: newLocInstrukturNip.trim(),
          instruktur_jabatan: '',
          instruktur_telp: '',
          aktif: true,
        },
        session.token
      );
      if (!createRes.ok) {
        setBusy(false);
        onNotify('error', createRes.message || 'Gagal menambahkan lokasi PKL baru.');
        return;
      }
      targetDudikaId = createdId;
    }

    if (!targetDudikaId) {
      setBusy(false);
      onNotify('error', 'Pilih tempat lokasi PKL (DUDIKA) terlebih dahulu.');
      return;
    }

    const res = await callApi<FullAppData>(
      'savePenempatan',
      {
        ...(modalPen as Record<string, unknown>),
        dudika_id: targetDudikaId,
      },
      session.token
    );
    setBusy(false);
    if (!res.ok || !res.data) {
      onNotify('error', res.message || 'Gagal menyimpan penempatan.');
      return;
    }
    onDataUpdated(res.data);
    setModalPen(null);
    setAddingNewLocation(false);
    onNotify('success', 'Tempat lokasi PKL dan penempatan berhasil diperbarui.');
  };

  const handleSaveDudikaDetail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dudikaEditModal) return;
    if (!String(dudikaEditModal.nama_tempat || '').trim()) {
      onNotify('error', 'Nama tempat PKL wajib diisi.');
      return;
    }
    setBusy(true);
    const res = await callApi<FullAppData>(
      'saveDudika',
      dudikaEditModal as Record<string, unknown>,
      session.token
    );
    setBusy(false);
    if (!res.ok || !res.data) {
      onNotify('error', res.message || 'Gagal memperbarui lokasi PKL.');
      return;
    }
    onDataUpdated(res.data);
    setDudikaEditModal(null);
    onNotify('success', 'Detail tempat lokasi PKL berhasil diperbarui.');
  };

  const handleSaveBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (batchSiswaIds.length === 0) {
      onNotify('error', 'Pilih minimal 1 siswa untuk penempatan massal.');
      return;
    }
    if (!batchDudikaId) {
      onNotify('error', 'Pilih tempat PKL (DUDIKA).');
      return;
    }
    if (batchSelesai < batchMulai) {
      onNotify('error', 'Tanggal selesai tidak boleh sebelum tanggal mulai.');
      return;
    }
    setBusy(true);
    const res = await callApi<FullAppData>(
      'batchPenempatan',
      {
        siswa_ids: batchSiswaIds,
        dudika_id: batchDudikaId,
        guru_id: batchGuruId,
        tgl_mulai: batchMulai,
        tgl_selesai: batchSelesai,
      },
      session.token
    );
    setBusy(false);
    if (!res.ok || !res.data) {
      onNotify('error', res.message || 'Gagal melakukan penempatan massal.');
      return;
    }
    onDataUpdated(res.data);
    setBatchOpen(false);
    setBatchSiswaIds([]);
    onNotify('success', res.message || 'Penempatan massal selesai.');
  };

  const handleDelete = async (id: string) => {
    setBusy(true);
    const res = await callApi<FullAppData>('deletePenempatan', { id }, session.token);
    setBusy(false);
    if (!res.ok || !res.data) {
      onNotify('error', res.message || 'Gagal menghapus penempatan.');
      return;
    }
    onDataUpdated(res.data);
    onNotify('success', 'Penempatan dihapus.');
  };

  const dkvPlacedCount = data.penempatans.filter((p) => {
    const s = data.siswas.find((x) => x.id === p.siswa_id);
    return s?.program_kode === 'DKV';
  }).length;

  const handleSyncDkv = async () => {
    setBusy(true);
    setSyncDkvMsg('Menyinkronkan penempatan DKV...');
    const res = await syncDkvDataToBackend(data, session.token, (m) => setSyncDkvMsg(m));
    setBusy(false);
    setSyncDkvMsg('');
    if (!res.ok) {
      onNotify('error', res.message);
      return;
    }
    if (res.data) onDataUpdated(res.data);
    onNotify('success', res.message);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Penempatan PKL</h1>
          <p className="text-sm text-slate-600 mt-1">
            Atur penempatan peserta didik ke DUDIKA dan guru pembimbing · Periode{' '}
            {data.setting.tahun_ajaran} ({data.setting.semester}) ·{' '}
            <span className="font-mono tabular-nums">{unplacedSiswas.length}</span> siswa belum
            ditempatkan.
          </p>
        </div>

        {isAdmin && (
          <div className="flex flex-wrap items-center gap-2">
            {dkvPlacedCount < 72 && (
              <button
                type="button"
                disabled={busy}
                onClick={handleSyncDkv}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0F4C81] bg-blue-50 border border-blue-200 hover:bg-blue-100 rounded-lg whitespace-nowrap disabled:opacity-60"
              >
                {syncDkvMsg ? <Loader2 className="w-4 h-4 animate-spin" /> : <Database className="w-4 h-4" />}
                <span>{syncDkvMsg ? 'Menyinkronkan...' : 'Sinkronkan 72 Data DKV'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setBatchDudikaId(data.dudikas[0]?.id || '');
                setBatchGuruId(data.gurus[0]?.id || '');
                setBatchSiswaIds([]);
                setBatchOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg whitespace-nowrap"
            >
              <Users className="w-4 h-4 text-[#0F4C81]" />
              <span>Penempatan Massal</span>
            </button>
            <button
              type="button"
              onClick={() =>
                openPlacementModal({
                  siswa_id: unplacedSiswas[0]?.id || '',
                  dudika_id: data.dudikas[0]?.id || '',
                  guru_id: data.gurus[0]?.id || '',
                  tgl_mulai: '2026-07-13',
                  tgl_selesai: '2026-12-04',
                  tahun_ajaran: data.setting.tahun_ajaran,
                  semester: data.setting.semester,
                })
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F4C81] hover:bg-[#0B3B66] rounded-lg whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Penempatan</span>
            </button>
          </div>
        )}
      </div>
      {syncDkvMsg && (
        <div className="px-4 py-2.5 bg-blue-50 border border-blue-200 rounded-lg text-xs text-[#0F4C81] font-medium flex items-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin shrink-0" />
          <span>{syncDkvMsg}</span>
        </div>
      )}

      {/* Toolbar: Search + View Mode Switch */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari siswa, DUDIKA, atau guru pembimbing..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/25"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
          <button
            type="button"
            onClick={() => setViewMode('table')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              viewMode === 'table'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <List className="w-3.5 h-3.5" />
            <span>Daftar Tabel</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('grouped')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              viewMode === 'grouped'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Kelompok per DUDIKA</span>
          </button>
        </div>
      </div>

      {/* TABLE VIEW */}
      {viewMode === 'table' && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">Peserta Didik</th>
                  <th className="px-4 py-3">Tempat PKL (DUDIKA)</th>
                  <th className="px-4 py-3">Guru Pembimbing</th>
                  <th className="px-4 py-3">Proyek / Wilayah</th>
                  <th className="px-4 py-3">Tanggal PKL</th>
                  {isAdmin && <th className="px-4 py-3 text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {enriched.length === 0 ? (
                  <tr>
                    <td colSpan={isAdmin ? 6 : 5} className="px-4 py-10 text-center text-slate-500">
                      Belum ada data penempatan PKL.
                    </td>
                  </tr>
                ) : (
                  enriched.map(({ p, siswa, dudika, guru }) => (
                    <tr key={p.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">
                          {siswa?.nama}
                          {siswa?.jenis_kelamin && (
                            <span className="ml-1.5 text-xs font-mono text-slate-500">
                              ({siswa.jenis_kelamin})
                            </span>
                          )}
                          {p.keterangan_status && (
                            <span className="ml-1.5 text-xs font-semibold text-red-700">
                              · {p.keterangan_status}
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500 font-mono tabular-nums">
                          {siswa?.nisn} · {siswa?.kelas}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-slate-900">{dudika?.nama_tempat || '—'}</div>
                        <div className="text-xs text-slate-500">
                          Instruktur: {dudika?.instruktur_nama || '—'}
                          {dudika?.instruktur_nip ? ` · NIP. ${dudika.instruktur_nip}` : ''}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-800">
                        {guru ? (
                          guru.nama
                        ) : (
                          <span className="text-amber-700 text-xs font-medium">
                            Belum ada guru pembimbing
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-xs text-slate-800">{p.proyek || '—'}</div>
                        {p.kota_kab && (
                          <div className="text-[11px] text-slate-500">{p.kota_kab}</div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700 tabular-nums whitespace-nowrap">
                        {p.tgl_mulai && p.tgl_selesai ? (
                          <span>
                            {formatTanggalID(p.tgl_mulai)} s.d. {formatTanggalID(p.tgl_selesai)}
                          </span>
                        ) : (
                          <span className="text-amber-700 font-medium">Tanggal belum diisi</span>
                        )}
                      </td>
                      {isAdmin && (
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openPlacementModal({ ...p })}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#0F4C81] bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-md whitespace-nowrap"
                              title="Ubah tempat lokasi PKL, pembimbing, atau tanggal"
                            >
                              <MapPin className="w-3.5 h-3.5" />
                              <span>Ubah Lokasi</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(p.id)}
                              className="p-1.5 text-slate-600 hover:text-red-600 hover:bg-red-50 rounded-md"
                              title="Hapus penempatan"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* GROUPED BY DUDIKA VIEW */}
      {viewMode === 'grouped' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {groupedByDudika.map(([key, group]) => (
            <section
              key={key}
              className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col"
            >
              <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-[#0F4C81] shrink-0" />
                    <span className="truncate">{group.dudikaName}</span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Instruktur: {group.instruktur}
                    {group.instrukturNip ? ` (NIP. ${group.instrukturNip})` : ''}
                    {group.alamat ? ` · ${group.alamat}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-xs font-mono tabular-nums font-semibold text-slate-700">
                    {group.items.length} siswa
                  </span>
                  {isAdmin && group.dudika && (
                    <button
                      type="button"
                      onClick={() => setDudikaEditModal({ ...group.dudika! })}
                      className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-[#0F4C81] bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-md whitespace-nowrap"
                      title="Ubah nama atau alamat lokasi PKL ini"
                    >
                      <Pencil className="w-3 h-3" />
                      <span>Edit Lokasi</span>
                    </button>
                  )}
                </div>
              </div>

              <ul className="mt-3 divide-y divide-slate-100 text-sm">
                {group.items.map(({ p, siswa, guru }) => (
                  <li key={p.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900 truncate">{siswa?.nama}</p>
                      <p className="text-xs text-slate-500 truncate">
                        {siswa?.kelas} · Pembimbing: {guru?.nama || 'Belum ditentukan'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <div className="text-[11px] text-slate-500 font-mono tabular-nums whitespace-nowrap hidden sm:flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        <span>{p.tgl_mulai}</span>
                      </div>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => openPlacementModal({ ...p })}
                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-700 bg-slate-50 hover:bg-sky-50 hover:text-[#0F4C81] border border-slate-200 rounded-md whitespace-nowrap"
                          title="Pindah lokasi PKL siswa ini"
                        >
                          <MapPin className="w-3 h-3" />
                          <span>Pindah</span>
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      {/* SINGLE PLACEMENT MODAL */}
      {modalPen && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveSingle}
            className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 shadow-xl space-y-4 max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {modalPen.id ? 'Ubah Tempat Lokasi & Penempatan PKL' : 'Tambah Penempatan PKL'}
              </h3>
              <button type="button" onClick={() => setModalPen(null)} className="text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Peserta Didik</label>
              <select
                required
                disabled={Boolean(modalPen.id)}
                value={modalPen.siswa_id || ''}
                onChange={(e) => setModalPen({ ...modalPen, siswa_id: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white disabled:bg-slate-100"
              >
                <option value="">-- Pilih Siswa --</option>
                {(modalPen.id ? data.siswas : unplacedSiswas).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nama} ({s.kelas})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label className="block text-xs font-semibold text-slate-700">
                  Tempat Lokasi PKL (DUDIKA)
                </label>
                <button
                  type="button"
                  onClick={() => setAddingNewLocation((v) => !v)}
                  className="text-xs font-semibold text-[#0F4C81] hover:underline"
                >
                  {addingNewLocation ? 'Pilih dari daftar yang ada' : '+ Buat Lokasi PKL Baru'}
                </button>
              </div>

              {!addingNewLocation ? (
                <select
                  required
                  value={modalPen.dudika_id || ''}
                  onChange={(e) => setModalPen({ ...modalPen, dudika_id: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="">-- Pilih Tempat Lokasi PKL --</option>
                  {data.dudikas
                    .filter((d) => d.aktif !== false || d.id === modalPen.dudika_id)
                    .map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.nama_tempat}
                        {d.alamat ? ` — ${d.alamat}` : d.instruktur_nama ? ` (${d.instruktur_nama})` : ''}
                      </option>
                    ))}
                </select>
              ) : (
                <div className="p-3 bg-sky-50/70 border border-sky-200 rounded-lg space-y-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Nama Tempat PKL Baru *
                    </label>
                    <input
                      type="text"
                      required
                      value={newLocNama}
                      onChange={(e) => setNewLocNama(e.target.value)}
                      placeholder="Contoh: Studio Kreatif Gorontalo"
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Alamat / Lokasi (Opsional)
                      </label>
                      <input
                        type="text"
                        value={newLocAlamat}
                        onChange={(e) => setNewLocAlamat(e.target.value)}
                        placeholder="Kota Gorontalo / Alamat"
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Nama Instruktur (Opsional)
                      </label>
                      <input
                        type="text"
                        value={newLocInstruktur}
                        onChange={(e) => setNewLocInstruktur(e.target.value)}
                        placeholder="Nama instruktur DUDIKA"
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      NIP Instruktur DUDI (Jika ada)
                    </label>
                    <input
                      type="text"
                      value={newLocInstrukturNip}
                      onChange={(e) => setNewLocInstrukturNip(e.target.value)}
                      placeholder="Kosongkan jika tidak ada"
                      className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Wilayah / Kota-Kabupaten
                </label>
                <input
                  type="text"
                  value={modalPen.kota_kab || ''}
                  onChange={(e) => setModalPen({ ...modalPen, kota_kab: e.target.value })}
                  placeholder="Contoh: KOTA, LIMBOTO, BONE BOLANGO"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Proyek / Bidang PKL
                </label>
                <input
                  type="text"
                  value={modalPen.proyek || ''}
                  onChange={(e) => setModalPen({ ...modalPen, proyek: e.target.value })}
                  placeholder="Contoh: DESAIN DAN PRODUKSI BALIHO"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Guru Pembimbing
              </label>
              <select
                required
                value={modalPen.guru_id || ''}
                onChange={(e) => setModalPen({ ...modalPen, guru_id: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="">-- Pilih Guru Pembimbing --</option>
                {data.gurus
                  .filter((g) => g.aktif !== false || g.id === modalPen.guru_id)
                  .map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.nama} ({g.program_kode})
                    </option>
                  ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tanggal Mulai
                </label>
                <input
                  type="date"
                  required
                  value={modalPen.tgl_mulai || ''}
                  onChange={(e) => setModalPen({ ...modalPen, tgl_mulai: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tanggal Selesai
                </label>
                <input
                  type="date"
                  required
                  value={modalPen.tgl_selesai || ''}
                  onChange={(e) => setModalPen({ ...modalPen, tgl_selesai: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Keterangan Status (Opsional)
              </label>
              <input
                type="text"
                value={modalPen.keterangan_status || ''}
                onChange={(e) => setModalPen({ ...modalPen, keterangan_status: e.target.value })}
                placeholder="Kosongkan jika aktif normal (contoh: Pindah Lokasi / DO)"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalPen(null)}
                className="px-4 py-2 text-sm text-slate-700 border border-slate-300 rounded-lg"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 text-sm font-semibold text-white bg-[#0F4C81] hover:bg-[#0B3B66] rounded-lg disabled:opacity-60"
              >
                {busy ? 'Menyimpan...' : 'Simpan Perubahan'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* DIRECT EDIT DUDIKA LOCATION MODAL */}
      {dudikaEditModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveDudikaDetail}
            className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Ubah Detail Tempat Lokasi PKL</h3>
              <button
                type="button"
                onClick={() => setDudikaEditModal(null)}
                className="text-slate-400"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nama Tempat PKL (DUDIKA)
              </label>
              <input
                type="text"
                required
                value={dudikaEditModal.nama_tempat || ''}
                onChange={(e) =>
                  setDudikaEditModal({ ...dudikaEditModal, nama_tempat: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Alamat / Lokasi PKL
              </label>
              <input
                type="text"
                value={dudikaEditModal.alamat || ''}
                onChange={(e) =>
                  setDudikaEditModal({ ...dudikaEditModal, alamat: e.target.value })
                }
                placeholder="Kota Gorontalo / Alamat lengkap"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Bidang Usaha
                </label>
                <input
                  type="text"
                  value={dudikaEditModal.bidang_usaha || ''}
                  onChange={(e) =>
                    setDudikaEditModal({ ...dudikaEditModal, bidang_usaha: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Instruktur
                </label>
                <input
                  type="text"
                  value={dudikaEditModal.instruktur_nama || ''}
                  onChange={(e) =>
                    setDudikaEditModal({ ...dudikaEditModal, instruktur_nama: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                NIP Instruktur DUDI (Jika ada)
              </label>
              <input
                type="text"
                value={dudikaEditModal.instruktur_nip || ''}
                onChange={(e) =>
                  setDudikaEditModal({ ...dudikaEditModal, instruktur_nip: e.target.value })
                }
                placeholder="Kosongkan jika instruktur tidak memiliki NIP"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDudikaEditModal(null)}
                className="px-4 py-2 text-sm text-slate-700 border border-slate-300 rounded-lg"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 text-sm font-semibold text-white bg-[#0F4C81] hover:bg-[#0B3B66] rounded-lg disabled:opacity-60"
              >
                {busy ? 'Menyimpan...' : 'Simpan Lokasi'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* BATCH PLACEMENT MODAL */}
      {batchOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveBatch}
            className="bg-white border border-slate-200 rounded-xl max-w-xl w-full p-6 shadow-xl space-y-4 max-h-[90vh] flex flex-col"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Penempatan Massal Peserta PKL</h3>
              <button type="button" onClick={() => setBatchOpen(false)} className="text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tempat PKL (DUDIKA)
                </label>
                <select
                  required
                  value={batchDudikaId}
                  onChange={(e) => setBatchDudikaId(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="">-- Pilih DUDIKA --</option>
                  {data.dudikas
                    .filter((d) => d.aktif !== false)
                    .map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.nama_tempat}
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Guru Pembimbing
                </label>
                <select
                  required
                  value={batchGuruId}
                  onChange={(e) => setBatchGuruId(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="">-- Pilih Guru --</option>
                  {data.gurus
                    .filter((g) => g.aktif !== false)
                    .map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.nama} ({g.program_kode})
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tanggal Mulai
                </label>
                <input
                  type="date"
                  required
                  value={batchMulai}
                  onChange={(e) => setBatchMulai(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tanggal Selesai
                </label>
                <input
                  type="date"
                  required
                  value={batchSelesai}
                  onChange={(e) => setBatchSelesai(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto border border-slate-200 rounded-lg p-3">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-700">
                  Pilih Siswa Belum Ditempatkan ({batchSiswaIds.length} dipilih)
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setBatchSiswaIds(
                      batchSiswaIds.length === unplacedSiswas.length
                        ? []
                        : unplacedSiswas.map((s) => s.id)
                    )
                  }
                  className="text-xs font-medium text-[#0F4C81] hover:underline"
                >
                  {batchSiswaIds.length === unplacedSiswas.length ? 'Batal Semua' : 'Pilih Semua'}
                </button>
              </div>
              {unplacedSiswas.length === 0 ? (
                <p className="text-xs text-slate-500 py-4 text-center">
                  Semua siswa aktif pada cakupan ini sudah memiliki penempatan.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {unplacedSiswas.map((s) => {
                    const checked = batchSiswaIds.includes(s.id);
                    return (
                      <label
                        key={s.id}
                        className="flex items-center gap-2.5 p-2 rounded-md hover:bg-slate-50 cursor-pointer text-sm"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setBatchSiswaIds((prev) =>
                              checked ? prev.filter((x) => x !== s.id) : [...prev, s.id]
                            )
                          }
                          className="rounded border-slate-300 text-[#0F4C81]"
                        />
                        <span className="font-medium text-slate-900">{s.nama}</span>
                        <span className="text-xs text-slate-500 font-mono">
                          {s.kelas} · {s.nisn}
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setBatchOpen(false)}
                className="px-4 py-2 text-sm text-slate-700 border border-slate-300 rounded-lg"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={busy || batchSiswaIds.length === 0}
                className="px-4 py-2 text-sm font-semibold text-white bg-[#0F4C81] rounded-lg disabled:opacity-50"
              >
                Tempatkan {batchSiswaIds.length} Siswa
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmDeleteId)}
        title="Hapus Penempatan PKL"
        message="Yakin ingin menghapus penempatan ini? Penempatan yang sudah memiliki nilai PKL tidak dapat dihapus."
        danger
        confirmLabel="Hapus"
        onCancel={() => setConfirmDeleteId(null)}
        onConfirm={async () => {
          const id = confirmDeleteId;
          setConfirmDeleteId(null);
          if (id) await handleDelete(id);
        }}
      />
    </div>
  );
};
