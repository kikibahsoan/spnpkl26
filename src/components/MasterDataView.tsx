import React, { useMemo, useState } from 'react';
import {
  Building2,
  Database,
  FileSpreadsheet,
  GraduationCap,
  KeyRound,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Upload,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import {
  AuthSession,
  Dudika,
  FullAppData,
  GuruPembimbing,
  ProgramKeahlian,
  Siswa,
  TujuanPembelajaran,
  UserAccount,
  UserRole,
} from '../types/pkl';
import { callApi } from '../services/api';
import { syncDkvDataToBackend } from '../services/syncDkv';
import { ConfirmDialog } from './FeedbackUI';

interface MasterDataViewProps {
  data: FullAppData;
  session: AuthSession;
  selectedProgram: string;
  onDataUpdated: (next: FullAppData) => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

export const MasterDataView: React.FC<MasterDataViewProps> = ({
  data,
  session,
  selectedProgram,
  onDataUpdated,
  onNotify,
}) => {
  const isAdmin = session.user.peran === 'admin';
  const [tab, setTab] = useState<'siswa' | 'guru' | 'dudika' | 'program'>('siswa');
  const [search, setSearch] = useState('');
  const [filterKelas, setFilterKelas] = useState('');
  const [busy, setBusy] = useState(false);
  const [syncDkvMsg, setSyncDkvMsg] = useState('');

  // Confirm modal
  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    message: string;
    danger?: boolean;
    action?: () => Promise<void>;
  }>({ open: false, title: '', message: '' });

  // Siswa modal
  const [siswaModal, setSiswaModal] = useState<Partial<Siswa> | null>(null);
  // Import modal
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState('');
  const [importDefaultProg, setImportDefaultProg] = useState(selectedProgram || 'DKV');

  // Guru modal
  const [guruModal, setGuruModal] = useState<Partial<GuruPembimbing> | null>(null);
  // User modal
  const [userModal, setUserModal] = useState<(Partial<UserAccount> & { password?: string }) | null>(null);
  // Dudika modal
  const [dudikaModal, setDudikaModal] = useState<Partial<Dudika> | null>(null);
  // Program & TP editing
  const [editProgram, setEditProgram] = useState<ProgramKeahlian | null>(null);
  const [tpProgramKode, setTpProgramKode] = useState<string>(selectedProgram || 'DKV');
  const [editTp, setEditTp] = useState<TujuanPembelajaran | null>(null);

  const kelasOptions = useMemo(() => {
    const set = new Set<string>();
    data.siswas.forEach((s) => {
      if (!selectedProgram || s.program_kode === selectedProgram) {
        if (s.kelas) set.add(s.kelas);
      }
    });
    return Array.from(set).sort();
  }, [data.siswas, selectedProgram]);

  const filteredSiswas = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.siswas.filter((s) => {
      if (selectedProgram && s.program_kode !== selectedProgram) return false;
      if (filterKelas && s.kelas !== filterKelas) return false;
      if (!q) return true;
      return (
        String(s.nama || '').toLowerCase().includes(q) ||
        String(s.nisn || '').includes(q) ||
        String(s.kelas || '').toLowerCase().includes(q)
      );
    });
  }, [data.siswas, selectedProgram, filterKelas, search]);

  const filteredGurus = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.gurus.filter((g) => {
      if (selectedProgram && g.program_kode !== selectedProgram) return false;
      if (!q) return true;
      return String(g.nama || '').toLowerCase().includes(q) || String(g.nip || '').includes(q);
    });
  }, [data.gurus, selectedProgram, search]);

  const filteredDudikas = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.dudikas.filter((d) => {
      if (!q) return true;
      return (
        String(d.nama_tempat || '').toLowerCase().includes(q) ||
        String(d.alamat || '').toLowerCase().includes(q) ||
        String(d.instruktur_nama || '').toLowerCase().includes(q) ||
        String(d.instruktur_nip || '').toLowerCase().includes(q) ||
        String(d.bidang_usaha || '').toLowerCase().includes(q)
      );
    });
  }, [data.dudikas, search]);

  const selectedTps = useMemo(() => {
    return data.tps
      .filter((t) => t.program_kode === tpProgramKode)
      .sort((a, b) => a.urutan - b.urutan);
  }, [data.tps, tpProgramKode]);

  /* ===== HANDLERS ===== */

  const handleSaveSiswa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!siswaModal) return;
    setBusy(true);
    const res = await callApi<FullAppData>('saveSiswa', siswaModal as Record<string, unknown>, session.token);
    setBusy(false);
    if (!res.ok || !res.data) {
      onNotify('error', res.message || 'Gagal menyimpan siswa.');
      return;
    }
    onDataUpdated(res.data);
    setSiswaModal(null);
    onNotify('success', res.message || 'Data siswa tersimpan.');
  };

  const handleImportSubmit = async () => {
    const lines = importText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) {
      onNotify('error', 'Tempel data siswa atau unggah berkas CSV terlebih dahulu.');
      return;
    }
    const rows = lines
      .map((line) => {
        const cols = line.includes('\t')
          ? line.split('\t')
          : line.includes(';')
            ? line.split(';')
            : line.split(',');
        return {
          nisn: (cols[0] || '').replace(/"/g, '').trim(),
          nama: (cols[1] || '').replace(/"/g, '').trim(),
          kelas: (cols[2] || '').replace(/"/g, '').trim(),
          program_kode: ((cols[3] || importDefaultProg).replace(/"/g, '').trim() || importDefaultProg).toUpperCase(),
        };
      })
      .filter((r) => r.nisn.toLowerCase() !== 'nisn');

    setBusy(true);
    const res = await callApi<{ full: FullAppData; added: number; skipped: string[] }>(
      'importSiswa',
      { rows },
      session.token
    );
    setBusy(false);
    if (!res.ok) {
      onNotify('error', res.message || 'Gagal mengimpor data siswa.');
      return;
    }
    if (res.data?.full) {
      onDataUpdated(res.data.full);
    } else {
      const refresh = await callApi<FullAppData>('getMaster', {}, session.token);
      if (refresh.ok && refresh.data) onDataUpdated(refresh.data);
    }
    setImportOpen(false);
    setImportText('');
    onNotify('success', res.message || 'Impor siswa selesai.');
  };

  const handleCsvFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setImportText(String(reader.result || ''));
    };
    reader.readAsText(file);
  };

  const handleSaveGuru = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!guruModal) return;
    setBusy(true);
    const res = await callApi<FullAppData>('manageGuru', guruModal as Record<string, unknown>, session.token);
    setBusy(false);
    if (!res.ok) {
      onNotify('error', res.message || 'Gagal menyimpan guru.');
      return;
    }
    if (res.data) onDataUpdated(res.data);
    else {
      const ref = await callApi<FullAppData>('getMaster', {}, session.token);
      if (ref.ok && ref.data) onDataUpdated(ref.data);
    }
    setGuruModal(null);
    onNotify('success', res.message || 'Data guru pembimbing tersimpan.');
  };

  const handleResetPasswordGuru = (guru: GuruPembimbing) => {
    setConfirmState({
      open: true,
      title: 'Reset Password Guru Pembimbing',
      message: `Reset password "${guru.nama}" ke password awal (${data.setting.password_awal_guru || 'PKL26'}) dan buka kunci login jika terkunci?`,
      action: async () => {
        const res = await callApi('resetPasswordGuru', { guru_id: guru.id }, session.token);
        if (!res.ok) {
          onNotify('error', res.message || 'Gagal mereset password.');
          return;
        }
        const ref = await callApi<FullAppData>('getMaster', {}, session.token);
        if (ref.ok && ref.data) onDataUpdated(ref.data);
        onNotify('success', res.message || 'Password guru direset.');
      },
    });
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userModal) return;
    setBusy(true);
    const res = await callApi<FullAppData>('manageUser', userModal as Record<string, unknown>, session.token);
    setBusy(false);
    if (!res.ok) {
      onNotify('error', res.message || 'Gagal menyimpan akun pengguna.');
      return;
    }
    if (res.data) onDataUpdated(res.data);
    else {
      const ref = await callApi<FullAppData>('getMaster', {}, session.token);
      if (ref.ok && ref.data) onDataUpdated(ref.data);
    }
    setUserModal(null);
    onNotify('success', res.message || 'Akun pengguna tersimpan.');
  };

  const handleSaveDudika = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dudikaModal) return;
    setBusy(true);
    const res = await callApi<FullAppData>('saveDudika', dudikaModal as Record<string, unknown>, session.token);
    setBusy(false);
    if (!res.ok) {
      onNotify('error', res.message || 'Gagal menyimpan DUDIKA.');
      return;
    }
    if (res.data) onDataUpdated(res.data);
    else {
      const ref = await callApi<FullAppData>('getMaster', {}, session.token);
      if (ref.ok && ref.data) onDataUpdated(ref.data);
    }
    setDudikaModal(null);
    onNotify('success', res.message || 'Data DUDIKA tersimpan.');
  };

  const handleSaveProgram = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editProgram) return;
    setBusy(true);
    const res = await callApi<FullAppData>('saveProgram', editProgram as unknown as Record<string, unknown>, session.token);
    setBusy(false);
    if (!res.ok) {
      onNotify('error', res.message || 'Gagal menyimpan program keahlian.');
      return;
    }
    if (res.data) onDataUpdated(res.data);
    setEditProgram(null);
    onNotify('success', res.message || 'Program keahlian diperbarui.');
  };

  const handleSaveTp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTp) return;
    setBusy(true);
    const res = await callApi<FullAppData>('saveTP', editTp as unknown as Record<string, unknown>, session.token);
    setBusy(false);
    if (!res.ok) {
      onNotify('error', res.message || 'Gagal menyimpan Tujuan Pembelajaran.');
      return;
    }
    if (res.data) onDataUpdated(res.data);
    setEditTp(null);
    onNotify('success', res.message || 'Tujuan Pembelajaran diperbarui.');
  };

  const dkvCount = data.siswas.filter((s) => s.program_kode === 'DKV').length;

  const handleSyncDkv = async () => {
    setBusy(true);
    setSyncDkvMsg('Menyinkronkan data DKV...');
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
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Data Master PKL</h1>
          <p className="text-sm text-slate-600 mt-1">
            Kelola data peserta didik, guru pembimbing, akun pengguna, DUDIKA, program keahlian, dan
            Tujuan Pembelajaran.
          </p>
        </div>

        {isAdmin && dkvCount < 72 && (
          <div className="flex flex-col items-end gap-1">
            <button
              type="button"
              disabled={busy}
              onClick={handleSyncDkv}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F4C81] hover:bg-[#0B3B66] rounded-lg disabled:opacity-60 whitespace-nowrap"
            >
              {syncDkvMsg ? <Loader2 className="w-4 h-4 animate-spin" /> : <Database className="w-4 h-4" />}
              <span>{syncDkvMsg ? 'Menyinkronkan DKV...' : 'Muat Data PKL DKV (72 Siswa)'}</span>
            </button>
            {syncDkvMsg && <span className="text-[11px] text-[#0F4C81]">{syncDkvMsg}</span>}
          </div>
        )}
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
        {(
          [
            { id: 'siswa', label: 'Peserta Didik', icon: Users },
            { id: 'guru', label: 'Guru & Pengguna', icon: UserCog },
            { id: 'dudika', label: 'Tempat PKL (DUDIKA)', icon: Building2 },
            { id: 'program', label: 'Program & TP', icon: GraduationCap },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTab(item.id);
                setSearch('');
              }}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === item.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* ==================== TAB 1: SISWA ==================== */}
      {tab === 'siswa' && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 flex-1">
              <div className="relative flex-1 min-w-[200px] max-w-xs">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari nama, NISN, atau kelas..."
                  className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/25 focus:border-[#0F4C81]"
                />
              </div>
              <select
                value={filterKelas}
                onChange={(e) => setFilterKelas(e.target.value)}
                className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-700"
              >
                <option value="">Semua Kelas</option>
                {kelasOptions.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            </div>

            {isAdmin && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setImportOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg whitespace-nowrap"
                >
                  <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
                  <span>Impor Excel / CSV</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setSiswaModal({
                      nisn: '',
                      nama: '',
                      kelas: '',
                      program_kode: selectedProgram || 'DKV',
                      tahun_ajaran: data.setting.tahun_ajaran,
                      aktif: true,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F4C81] hover:bg-[#0B3B66] rounded-lg whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  <span>Tambah Siswa</span>
                </button>
              </div>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3 w-12">No</th>
                  <th className="px-4 py-3">NISN</th>
                  <th className="px-4 py-3">Nama Peserta Didik</th>
                  <th className="px-4 py-3">Kelas</th>
                  <th className="px-4 py-3">Program</th>
                  <th className="px-4 py-3">Status</th>
                  {isAdmin && <th className="px-4 py-3 text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredSiswas.length === 0 ? (
                  <tr>
                    <td colSpan={isAdmin ? 7 : 6} className="px-4 py-10 text-center text-slate-500">
                      Belum ada data peserta didik yang sesuai filter.
                    </td>
                  </tr>
                ) : (
                  filteredSiswas.map((s, idx) => (
                    <tr key={s.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono tabular-nums text-slate-500">{idx + 1}</td>
                      <td className="px-4 py-3 font-mono tabular-nums text-slate-800">
                        {s.nisn}
                        {s.nisn.length !== 10 && (
                          <span className="block text-[11px] text-amber-700">
                            (Bukan 10 digit)
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900">
                        {s.nama}
                        {s.jenis_kelamin && (
                          <span className="ml-1.5 text-xs font-mono text-slate-500">
                            ({s.jenis_kelamin})
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-700">{s.kelas}</td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-700">
                        {s.program_kode}
                      </td>
                      <td className="px-4 py-3 text-xs font-medium">
                        <span className={s.aktif ? 'text-emerald-700' : 'text-slate-400'}>
                          {s.aktif ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </td>
                      {isAdmin && (
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setSiswaModal({ ...s })}
                              className="p-1.5 text-slate-600 hover:text-[#0F4C81] hover:bg-sky-50 rounded-md"
                              title="Ubah siswa"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmState({
                                  open: true,
                                  title: s.aktif ? 'Nonaktifkan / Hapus Siswa' : 'Aktifkan Siswa',
                                  message: s.aktif
                                    ? `Hapus atau nonaktifkan "${s.nama}"? Jika siswa sudah memiliki nilai PKL, akun akan dinonaktifkan agar riwayat nilai aman.`
                                    : `Aktifkan kembali "${s.nama}"?`,
                                  danger: s.aktif,
                                  action: async () => {
                                    const res = await callApi<FullAppData>(
                                      'deleteSiswa',
                                      { id: s.id, mode: s.aktif ? 'delete' : 'deactivate' },
                                      session.token
                                    );
                                    if (!res.ok) {
                                      // Coba nonaktifkan otomatis jika ditolak karena punya nilai
                                      if (res.message?.includes('Nonaktifkan')) {
                                        const res2 = await callApi<FullAppData>(
                                          'deleteSiswa',
                                          { id: s.id, mode: 'deactivate' },
                                          session.token
                                        );
                                        if (res2.ok && res2.data) {
                                          onDataUpdated(res2.data);
                                          onNotify(
                                            'info',
                                            'Siswa memiliki nilai PKL sehingga dinonaktifkan (bukan dihapus).'
                                          );
                                          return;
                                        }
                                      }
                                      onNotify('error', res.message || 'Gagal memproses siswa.');
                                      return;
                                    }
                                    if (res.data) onDataUpdated(res.data);
                                    onNotify('success', res.message || 'Data siswa diperbarui.');
                                  },
                                })
                              }
                              className="p-1.5 text-slate-600 hover:text-red-600 hover:bg-red-50 rounded-md"
                              title="Hapus / Nonaktifkan"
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

      {/* ==================== TAB 2: GURU & USERS ==================== */}
      {tab === 'guru' && (
        <div className="space-y-6">
          {/* GURU PEMBIMBING */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Daftar Guru Pembimbing (Sheet GURU)
                </h2>
                <p className="text-xs text-slate-500">
                  Guru masuk menggunakan Nama + NIP + Password awal ({data.setting.password_awal_guru || 'PKL26'}).
                </p>
              </div>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() =>
                    setGuruModal({
                      nama: '',
                      nip: '',
                      program_kode: selectedProgram || 'DKV',
                      aktif: true,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F4C81] hover:bg-[#0B3B66] rounded-lg whitespace-nowrap self-start sm:self-auto"
                >
                  <Plus className="w-4 h-4" />
                  <span>Tambah Guru Pembimbing</span>
                </button>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Nama Guru Pembimbing</th>
                    <th className="px-4 py-3">NIP</th>
                    <th className="px-4 py-3">Program</th>
                    <th className="px-4 py-3">Status Password</th>
                    {isAdmin && <th className="px-4 py-3 text-right">Aksi</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredGurus.map((g) => {
                    const isLocked =
                      Boolean(g.terkunci_sampai) &&
                      new Date(g.terkunci_sampai).getTime() > Date.now();
                    return (
                      <tr key={g.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-medium text-slate-900">{g.nama}</td>
                        <td className="px-4 py-3 font-mono tabular-nums text-slate-700">{g.nip}</td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-700">
                          {g.program_kode}
                        </td>
                        <td className="px-4 py-3 text-xs">
                          {isLocked ? (
                            <span className="text-red-700 font-semibold">Terkunci (5x gagal)</span>
                          ) : g.wajib_ganti ? (
                            <span className="text-amber-700">Masih password awal (PKL26)</span>
                          ) : (
                            <span className="text-emerald-700">Sudah diperbarui</span>
                          )}
                        </td>
                        {isAdmin && (
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setGuruModal({ ...g })}
                                className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md whitespace-nowrap"
                              >
                                Ubah
                              </button>
                              <button
                                type="button"
                                onClick={() => handleResetPasswordGuru(g)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-amber-800 bg-amber-50 hover:bg-amber-100 rounded-md whitespace-nowrap"
                                title="Reset password ke PKL26"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span>Reset PKL26</span>
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* AKUN PENGGUNA LAIN (ADMIN / KAPROG / INSTRUKTUR) */}
          {isAdmin && (
            <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Akun Admin, Kaprog & Instruktur DUDIKA (Sheet USERS)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Password disimpan terenkripsi menggunakan SHA-256 + salt.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setUserModal({
                      username: '',
                      nama: '',
                      peran: 'kaprog',
                      program_kode: 'DKV',
                      nip: '',
                      password: '',
                      aktif: true,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F4C81] hover:bg-[#0B3B66] rounded-lg whitespace-nowrap self-start sm:self-auto"
                >
                  <KeyRound className="w-4 h-4" />
                  <span>Tambah Akun</span>
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <tr>
                      <th className="px-4 py-3">Username</th>
                      <th className="px-4 py-3">Nama Lengkap</th>
                      <th className="px-4 py-3">Peran</th>
                      <th className="px-4 py-3">Program</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.users.map((u) => (
                      <tr key={u.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-mono text-slate-800">{u.username}</td>
                        <td className="px-4 py-3 font-medium text-slate-900">{u.nama}</td>
                        <td className="px-4 py-3 capitalize text-slate-700">{u.peran}</td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-600">
                          {u.program_kode || '—'}
                        </td>
                        <td className="px-4 py-3 text-xs">
                          <span className={u.aktif ? 'text-emerald-700 font-medium' : 'text-slate-400'}>
                            {u.aktif ? 'Aktif' : 'Nonaktif'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => setUserModal({ ...u, password: '' })}
                            className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md"
                          >
                            Ubah / Reset
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>
      )}

      {/* ==================== TAB 3: DUDIKA ==================== */}
      {tab === 'dudika' && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-xs">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari tempat PKL atau instruktur..."
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/25"
              />
            </div>
            {isAdmin && (
              <button
                type="button"
                onClick={() =>
                  setDudikaModal({
                    nama_tempat: '',
                    alamat: '',
                    bidang_usaha: '',
                    instruktur_nama: '',
                    instruktur_nip: '',
                    instruktur_jabatan: '',
                    instruktur_telp: '',
                    aktif: true,
                  })
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F4C81] hover:bg-[#0B3B66] rounded-lg whitespace-nowrap self-start sm:self-auto"
              >
                <Plus className="w-4 h-4" />
                <span>Tambah DUDIKA</span>
              </button>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">Nama Tempat / Lokasi PKL</th>
                  <th className="px-4 py-3">Bidang Usaha</th>
                  <th className="px-4 py-3">Instruktur Dunia Kerja</th>
                  <th className="px-4 py-3">Siswa</th>
                  <th className="px-4 py-3">Status</th>
                  {isAdmin && <th className="px-4 py-3 text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredDudikas.map((d) => {
                  const jmlSiswa = data.penempatans.filter((p) => p.dudika_id === d.id).length;
                  return (
                    <tr key={d.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">{d.nama_tempat}</div>
                        <div className="text-xs text-slate-500">{d.alamat || 'Alamat belum diisi'}</div>
                      </td>
                      <td className="px-4 py-3 text-slate-700">{d.bidang_usaha || '—'}</td>
                      <td className="px-4 py-3">
                        <div className="text-slate-900">{d.instruktur_nama || '—'}</div>
                        {d.instruktur_nip && (
                          <div className="text-xs font-mono text-slate-600">
                            NIP. {d.instruktur_nip}
                          </div>
                        )}
                        {(d.instruktur_jabatan || d.instruktur_telp) && (
                          <div className="text-xs text-slate-500">
                            {[d.instruktur_jabatan, d.instruktur_telp].filter(Boolean).join(' · ')}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums text-xs text-slate-700">
                        {jmlSiswa} siswa
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <span className={d.aktif !== false ? 'text-emerald-700 font-medium' : 'text-slate-400'}>
                          {d.aktif !== false ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </td>
                      {isAdmin && (
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setDudikaModal({ ...d })}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#0F4C81] bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-md whitespace-nowrap"
                              title="Ubah tempat & lokasi PKL"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              <span>Ubah Lokasi</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmState({
                                  open: true,
                                  title: 'Hapus / Nonaktifkan DUDIKA',
                                  message: `Proses data "${d.nama_tempat}"? Jika sudah memiliki nilai PKL, status akan diubah menjadi nonaktif.`,
                                  danger: true,
                                  action: async () => {
                                    const res = await callApi<FullAppData>(
                                      'deleteDudika',
                                      { id: d.id, mode: 'delete' },
                                      session.token
                                    );
                                    if (!res.ok) {
                                      const res2 = await callApi<FullAppData>(
                                        'deleteDudika',
                                        { id: d.id, mode: 'deactivate' },
                                        session.token
                                      );
                                      if (res2.ok && res2.data) {
                                        onDataUpdated(res2.data);
                                        onNotify('info', 'DUDIKA memiliki nilai PKL sehingga dinonaktifkan.');
                                        return;
                                      }
                                      onNotify('error', res.message || 'Gagal menghapus DUDIKA.');
                                      return;
                                    }
                                    if (res.data) onDataUpdated(res.data);
                                    onNotify('success', 'Data DUDIKA diperbarui.');
                                  },
                                })
                              }
                              className="p-1.5 text-slate-600 hover:text-red-600 hover:bg-red-50 rounded-md"
                              title="Hapus / Nonaktifkan DUDIKA"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* ==================== TAB 4: PROGRAM KEAHLIAN & TP ==================== */}
      {tab === 'program' && (
        <div className="space-y-6">
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-4 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">
                Program Keahlian DKV & Ketua Jurusan
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Nama program dicetak pada kop/identitas dokumen, dan data Ketua Jurusan tampil pada blok
                tanda tangan Rekap Akhir.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Kode</th>
                    <th className="px-4 py-3">Nama Singkat</th>
                    <th className="px-4 py-3">Nama Dicetak di Dokumen</th>
                    <th className="px-4 py-3">Ketua Program Keahlian</th>
                    <th className="px-4 py-3">NIP Kaprog</th>
                    {isAdmin && <th className="px-4 py-3 text-right">Aksi</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.programs
                    .filter((p) => p.kode === 'DKV')
                    .map((p) => (
                    <tr key={p.kode} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono font-semibold text-[#0F4C81]">{p.kode}</td>
                      <td className="px-4 py-3 text-slate-800">{p.nama}</td>
                      <td className="px-4 py-3 font-medium text-slate-900">{p.nama_dicetak}</td>
                      <td className="px-4 py-3 text-slate-800">{p.kaprog_nama}</td>
                      <td className="px-4 py-3 font-mono tabular-nums text-xs text-slate-700">
                        {p.kaprog_nip}
                      </td>
                      {isAdmin && (
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => setEditProgram({ ...p })}
                            className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md"
                          >
                            Ubah
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* TUJUAN PEMBELAJARAN PER PROGRAM */}
          <section className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Tujuan Pembelajaran (TP) & Pemetaan Elemen A / B / C
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Setiap program keahlian memiliki 4 baris Tujuan Pembelajaran yang dapat disesuaikan
                  admin.
                </p>
              </div>
              <select
                value={tpProgramKode}
                onChange={(e) => setTpProgramKode(e.target.value)}
                className="px-3.5 py-2 text-sm font-medium border border-slate-300 rounded-lg bg-white text-slate-800"
              >
                {data.programs.map((p) => (
                  <option key={p.kode} value={p.kode}>
                    {p.kode} — {p.nama_dicetak}
                  </option>
                ))}
              </select>
            </div>

            <div className="mt-4 divide-y divide-slate-200">
              {selectedTps.map((tp) => (
                <div key={tp.id} className="py-4 flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div className="space-y-2 flex-1">
                    <div className="text-xs font-semibold text-[#0F4C81]">
                      Tujuan Pembelajaran {tp.urutan}
                    </div>
                    <p className="text-sm text-slate-900 leading-relaxed">{tp.teks_tp}</p>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2 pt-1 text-xs text-slate-600">
                      <div>
                        <span className="font-semibold text-slate-700">Elemen A:</span>{' '}
                        {tp.label_elemen_A}
                      </div>
                      <div>
                        <span className="font-semibold text-slate-700">Elemen B:</span>{' '}
                        {tp.label_elemen_B}
                      </div>
                      <div>
                        <span className="font-semibold text-slate-700">Elemen C:</span>{' '}
                        {tp.label_elemen_C}
                      </div>
                    </div>
                  </div>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => setEditTp({ ...tp })}
                      className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md whitespace-nowrap self-start"
                    >
                      Edit TP {tp.urutan}
                    </button>
                  )}
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* ==================== MODALS ==================== */}

      {/* Modal Tambah/Edit Siswa */}
      {siswaModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveSiswa}
            className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {siswaModal.id ? 'Ubah Data Peserta Didik' : 'Tambah Peserta Didik'}
              </h3>
              <button type="button" onClick={() => setSiswaModal(null)} className="text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">NISN (Angka)</label>
              <input
                type="text"
                required
                value={siswaModal.nisn || ''}
                onChange={(e) => setSiswaModal({ ...siswaModal, nisn: e.target.value })}
                placeholder="10 digit angka, contoh: 0084512099"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
              {siswaModal.nisn && siswaModal.nisn.length !== 10 && (
                <p className="mt-1 text-xs text-amber-700">
                  Peringatan: NISN standar terdiri dari 10 digit angka.
                </p>
              )}
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Lengkap</label>
              <input
                type="text"
                required
                value={siswaModal.nama || ''}
                onChange={(e) => setSiswaModal({ ...siswaModal, nama: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Program Keahlian
                </label>
                <select
                  value={siswaModal.program_kode || 'DKV'}
                  onChange={(e) => setSiswaModal({ ...siswaModal, program_kode: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {data.programs
                    .filter((p) => p.kode === 'DKV')
                    .map((p) => (
                      <option key={p.kode} value={p.kode}>
                        {p.kode} — {p.nama}
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Kelas</label>
                <input
                  type="text"
                  required
                  value={siswaModal.kelas || ''}
                  onChange={(e) => setSiswaModal({ ...siswaModal, kelas: e.target.value })}
                  placeholder="XII DKV 1"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSiswaModal(null)}
                className="px-4 py-2 text-sm text-slate-700 border border-slate-300 rounded-lg"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 text-sm font-semibold text-white bg-[#0F4C81] rounded-lg disabled:opacity-60"
              >
                Simpan
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Impor Siswa Excel/CSV */}
      {importOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-xl w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                Impor Peserta Didik (Tempel dari Excel / Unggah CSV)
              </h3>
              <button type="button" onClick={() => setImportOpen(false)} className="text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Format kolom per baris (dipisahkan Tab dari Excel, koma, atau titik koma):{' '}
              <strong className="font-mono">NISN, Nama Lengkap, Kelas, Kode Program</strong>{' '}
              (DKV).
            </p>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-300 rounded-lg cursor-pointer hover:bg-slate-100">
                <Upload className="w-4 h-4" />
                <span>Pilih Berkas CSV</span>
                <input type="file" accept=".csv,.txt" onChange={handleCsvFileUpload} className="hidden" />
              </label>
              <div className="flex items-center gap-2 text-xs">
                <span className="text-slate-600">Program default:</span>
                <select
                  value={importDefaultProg}
                  onChange={(e) => setImportDefaultProg(e.target.value)}
                  className="px-2.5 py-1.5 border border-slate-300 rounded-md bg-white"
                >
                  {data.programs
                    .filter((p) => p.kode === 'DKV')
                    .map((p) => (
                      <option key={p.kode} value={p.kode}>
                        {p.kode}
                      </option>
                    ))}
                </select>
              </div>
            </div>
            <textarea
              rows={7}
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder={`0085200001\tAbd. Gani Poiyo\tXII DKV 2\tDKV\n0085200002\tFirawaty Idrus\tXII DKV 1\tDKV`}
              className="w-full p-3 text-xs font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/25"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setImportOpen(false)}
                className="px-4 py-2 text-sm text-slate-700 border border-slate-300 rounded-lg"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleImportSubmit}
                className="px-4 py-2 text-sm font-semibold text-white bg-[#0F4C81] rounded-lg disabled:opacity-60"
              >
                Impor Sekarang
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Guru */}
      {guruModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveGuru}
            className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {guruModal.id ? 'Ubah Guru Pembimbing' : 'Tambah Guru Pembimbing'}
              </h3>
              <button type="button" onClick={() => setGuruModal(null)} className="text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nama Lengkap & Gelar
              </label>
              <input
                type="text"
                required
                value={guruModal.nama || ''}
                onChange={(e) => setGuruModal({ ...guruModal, nama: e.target.value })}
                placeholder="Nikma Yahya, S.Pd"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">NIP</label>
              <input
                type="text"
                required
                value={guruModal.nip || ''}
                onChange={(e) => setGuruModal({ ...guruModal, nip: e.target.value })}
                placeholder="198405122009012004"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Program Keahlian
              </label>
              <select
                value={guruModal.program_kode || 'DKV'}
                onChange={(e) => setGuruModal({ ...guruModal, program_kode: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {data.programs
                  .filter((p) => p.kode === 'DKV')
                  .map((p) => (
                    <option key={p.kode} value={p.kode}>
                      {p.kode} — {p.nama_dicetak}
                    </option>
                  ))}
              </select>
            </div>
            {!guruModal.id && (
              <p className="text-xs text-slate-500">
                Password awal otomatis disetel ke{' '}
                <strong className="font-mono text-slate-800">
                  {data.setting.password_awal_guru || 'PKL26'}
                </strong>{' '}
                (tersimpan dalam bentuk hash SHA-256).
              </p>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setGuruModal(null)}
                className="px-4 py-2 text-sm text-slate-700 border border-slate-300 rounded-lg"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 text-sm font-semibold text-white bg-[#0F4C81] rounded-lg"
              >
                Simpan
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal User Account */}
      {userModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveUser}
            className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {userModal.id ? 'Ubah Akun Pengguna' : 'Tambah Akun Pengguna'}
              </h3>
              <button type="button" onClick={() => setUserModal(null)} className="text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Username</label>
                <input
                  type="text"
                  required
                  value={userModal.username || ''}
                  onChange={(e) => setUserModal({ ...userModal, username: e.target.value })}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Peran</label>
                <select
                  value={userModal.peran || 'kaprog'}
                  onChange={(e) =>
                    setUserModal({ ...userModal, peran: e.target.value as UserRole })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="admin">Admin</option>
                  <option value="kaprog">Kaprog</option>
                  <option value="instruktur">Instruktur DUDIKA</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Lengkap</label>
              <input
                type="text"
                required
                value={userModal.nama || ''}
                onChange={(e) => setUserModal({ ...userModal, nama: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Program</label>
                <select
                  value={userModal.program_kode || ''}
                  onChange={(e) => setUserModal({ ...userModal, program_kode: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="">Semua / Umum</option>
                  {data.programs.map((p) => (
                    <option key={p.kode} value={p.kode}>
                      {p.kode}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Password {userModal.id ? '(opsional)' : '(wajib)'}
                </label>
                <input
                  type="password"
                  required={!userModal.id}
                  value={userModal.password || ''}
                  onChange={(e) => setUserModal({ ...userModal, password: e.target.value })}
                  placeholder={userModal.id ? 'Kosongkan jika tetap' : 'Min. 5 karakter'}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setUserModal(null)}
                className="px-4 py-2 text-sm text-slate-700 border border-slate-300 rounded-lg"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 text-sm font-semibold text-white bg-[#0F4C81] rounded-lg"
              >
                Simpan
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal DUDIKA */}
      {dudikaModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveDudika}
            className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {dudikaModal.id ? 'Ubah Data DUDIKA' : 'Tambah Tempat PKL (DUDIKA)'}
              </h3>
              <button type="button" onClick={() => setDudikaModal(null)} className="text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nama Tempat PKL / Perusahaan
              </label>
              <input
                type="text"
                required
                value={dudikaModal.nama_tempat || ''}
                onChange={(e) => setDudikaModal({ ...dudikaModal, nama_tempat: e.target.value })}
                placeholder="Khass Umi Bakery"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Bidang Usaha</label>
                <input
                  type="text"
                  value={dudikaModal.bidang_usaha || ''}
                  onChange={(e) => setDudikaModal({ ...dudikaModal, bidang_usaha: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Alamat / Lokasi PKL
                </label>
                <input
                  type="text"
                  value={dudikaModal.alamat || ''}
                  onChange={(e) => setDudikaModal({ ...dudikaModal, alamat: e.target.value })}
                  placeholder="Kota Gorontalo / Limboto / Alamat lengkap"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Instruktur (Opsional)
                </label>
                <input
                  type="text"
                  value={dudikaModal.instruktur_nama || ''}
                  onChange={(e) =>
                    setDudikaModal({ ...dudikaModal, instruktur_nama: e.target.value })
                  }
                  placeholder="Nama instruktur DUDIKA"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  NIP Instruktur DUDI (Jika ada)
                </label>
                <input
                  type="text"
                  value={dudikaModal.instruktur_nip || ''}
                  onChange={(e) =>
                    setDudikaModal({ ...dudikaModal, instruktur_nip: e.target.value })
                  }
                  placeholder="Kosongkan jika tidak ada"
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Jabatan</label>
                <input
                  type="text"
                  value={dudikaModal.instruktur_jabatan || ''}
                  onChange={(e) =>
                    setDudikaModal({ ...dudikaModal, instruktur_jabatan: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Telepon</label>
                <input
                  type="text"
                  value={dudikaModal.instruktur_telp || ''}
                  onChange={(e) =>
                    setDudikaModal({ ...dudikaModal, instruktur_telp: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDudikaModal(null)}
                className="px-4 py-2 text-sm text-slate-700 border border-slate-300 rounded-lg"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 text-sm font-semibold text-white bg-[#0F4C81] rounded-lg"
              >
                Simpan
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Edit Program */}
      {editProgram && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveProgram}
            className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                Ubah Program Keahlian ({editProgram.kode})
              </h3>
              <button type="button" onClick={() => setEditProgram(null)} className="text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Singkat</label>
              <input
                type="text"
                required
                value={editProgram.nama}
                onChange={(e) => setEditProgram({ ...editProgram, nama: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nama Program Lengkap (Dicetak di Dokumen)
              </label>
              <input
                type="text"
                required
                value={editProgram.nama_dicetak}
                onChange={(e) => setEditProgram({ ...editProgram, nama_dicetak: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nama Ketua Program Keahlian (Kaprog)
              </label>
              <input
                type="text"
                required
                value={editProgram.kaprog_nama}
                onChange={(e) => setEditProgram({ ...editProgram, kaprog_nama: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">NIP Kaprog</label>
              <input
                type="text"
                required
                value={editProgram.kaprog_nip}
                onChange={(e) => setEditProgram({ ...editProgram, kaprog_nip: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditProgram(null)}
                className="px-4 py-2 text-sm text-slate-700 border border-slate-300 rounded-lg"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 text-sm font-semibold text-white bg-[#0F4C81] rounded-lg"
              >
                Simpan
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Edit TP */}
      {editTp && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveTp}
            className="bg-white border border-slate-200 rounded-xl max-w-xl w-full p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                Ubah Tujuan Pembelajaran #{editTp.urutan} ({editTp.program_kode})
              </h3>
              <button type="button" onClick={() => setEditTp(null)} className="text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Teks Tujuan Pembelajaran (Dokumen Rekap Akhir)
              </label>
              <textarea
                rows={4}
                required
                value={editTp.teks_tp}
                onChange={(e) => setEditTp({ ...editTp, teks_tp: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Label Elemen Dokumen A (DUDIKA)
              </label>
              <input
                type="text"
                required
                value={editTp.label_elemen_A}
                onChange={(e) => setEditTp({ ...editTp, label_elemen_A: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Label Elemen Dokumen B (Observasi)
              </label>
              <input
                type="text"
                required
                value={editTp.label_elemen_B}
                onChange={(e) => setEditTp({ ...editTp, label_elemen_B: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Label Elemen Dokumen C (Presentasi)
              </label>
              <input
                type="text"
                required
                value={editTp.label_elemen_C}
                onChange={(e) => setEditTp({ ...editTp, label_elemen_C: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditTp(null)}
                className="px-4 py-2 text-sm text-slate-700 border border-slate-300 rounded-lg"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 text-sm font-semibold text-white bg-[#0F4C81] rounded-lg"
              >
                Simpan
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={confirmState.open}
        title={confirmState.title}
        message={confirmState.message}
        danger={confirmState.danger}
        onCancel={() => setConfirmState({ open: false, title: '', message: '' })}
        onConfirm={async () => {
          const fn = confirmState.action;
          setConfirmState({ open: false, title: '', message: '' });
          if (fn) await fn();
        }}
      />
    </div>
  );
};
