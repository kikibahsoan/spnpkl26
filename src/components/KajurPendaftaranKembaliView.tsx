import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Award,
  Check,
  CheckCheck,
  CheckCircle2,
  ClipboardList,
  Download,
  FileEdit,
  Loader2,
  Printer,
  RefreshCw,
  Save,
  Search,
  X,
} from 'lucide-react';
import {
  AuthSession,
  FullAppData,
  PendaftaranKembaliData,
  PendaftaranKembaliRecord,
  Siswa,
} from '../types/pkl';
import { callApi } from '../services/api';
import {
  DKV_GURU_LIST,
  DKV_RAW_RECORDS,
  getOfficialDkvNisn,
  SYARAT_PENDAFTARAN_KEMBALI_DKV,
  SyaratPendaftaranKembaliItem,
} from '../data/dkvData';
import { exportRowsToCSV, formatDateTimeID } from '../utils/grading';
import { exportSheetsToLegalPdf } from '../utils/pdfExport';
import { LogoProvinsi, LogoSekolah } from './SchoolEmblems';

const LOCAL_BACKUP_KEY = 'smkn2_pkl_kajur_pendaftaran_kembali_v1';

function loadLocalBackup(): Record<string, PendaftaranKembaliRecord> {
  try {
    const raw = localStorage.getItem(LOCAL_BACKUP_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveLocalBackup(map: Record<string, PendaftaranKembaliRecord>) {
  try {
    localStorage.setItem(LOCAL_BACKUP_KEY, JSON.stringify(map));
  } catch {
    // ignore storage error
  }
}

type SyaratKey = SyaratPendaftaranKembaliItem['key'];

function buildEmptyRecord(siswaId: string): PendaftaranKembaliRecord {
  return {
    siswa_id: siswaId,
    laporan_lengkap: false,
    jurnal_lengkap: false,
    nilai_eraport_masuk: false,
    lulus_penampilan: false,
    lulus_atribut: false,
    bawa_atk: false,
    skor: 0,
    status: 'BELUM_DIPERIKSA',
    catatan: '',
    penilai: '',
    tgl_penilaian: '',
  };
}

function recomputeRecord(rec: PendaftaranKembaliRecord, penilai: string): PendaftaranKembaliRecord {
  const count = SYARAT_PENDAFTARAN_KEMBALI_DKV.filter((s) => Boolean(rec[s.key])).length;
  const catatan = (rec.catatan || '').trim();
  const status: PendaftaranKembaliRecord['status'] =
    count === 6 ? 'LULUS' : count > 0 || catatan ? 'BELUM_LENGKAP' : 'BELUM_DIPERIKSA';
  return {
    ...rec,
    skor: Math.round((count / 6) * 100),
    status,
    catatan,
    penilai,
    tgl_penilaian: new Date().toISOString(),
  };
}

interface KajurPendaftaranKembaliViewProps {
  data: FullAppData;
  session: AuthSession;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

interface DkvStudentRow {
  siswa: Siswa;
  dudiNama: string;
  guruNama: string;
  eRaportLengkap: boolean | null;
  eRaportKurang: string[];
  record: PendaftaranKembaliRecord;
  metCount: number;
}

export const KajurPendaftaranKembaliView: React.FC<KajurPendaftaranKembaliViewProps> = ({
  data,
  session,
  onNotify,
}) => {
  const [serverData, setServerData] = useState<PendaftaranKembaliData | null>(null);
  const [recordMap, setRecordMap] = useState<Record<string, PendaftaranKembaliRecord>>(() =>
    loadLocalBackup()
  );
  const [loading, setLoading] = useState(true);
  const [needsServerUpdate, setNeedsServerUpdate] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [filterKelas, setFilterKelas] = useState('');
  const [filterStatus, setFilterStatus] = useState<
    '' | 'LULUS' | 'BELUM_LENGKAP' | 'BELUM_DIPERIKSA'
  >('');

  const [editingRow, setEditingRow] = useState<DkvStudentRow | null>(null);
  const [modalDraft, setModalDraft] = useState<PendaftaranKembaliRecord | null>(null);

  const [showPrintPreview, setShowPrintPreview] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const printRef = useRef<HTMLDivElement | null>(null);

  const fetchKajurData = useCallback(async () => {
    setLoading(true);
    const res = await callApi<PendaftaranKembaliData>('getPendaftaranKembaliDkv', {}, session.token);
    setLoading(false);

    if (res.ok && res.data) {
      setServerData(res.data);
      setNeedsServerUpdate(false);
      const nextMap: Record<string, PendaftaranKembaliRecord> = { ...loadLocalBackup() };
      (res.data.pendaftaranKembali || []).forEach((rec) => {
        if (rec.siswa_id) {
          nextMap[rec.siswa_id] = rec;
        }
      });
      setRecordMap(nextMap);
      saveLocalBackup(nextMap);
    } else {
      setServerData(null);
      if (res.message?.toLowerCase().includes('tidak dikenal')) {
        setNeedsServerUpdate(true);
      }
    }
  }, [session.token]);

  useEffect(() => {
    void fetchKajurData();
  }, [fetchKajurData]);

  const effectiveSource = serverData || data;

  // Gabungkan daftar seluruh siswa XII DKV dari server (atau fallback 72 DKV lengkap jika server belum diupdate)
  const studentRows = useMemo<DkvStudentRow[]>(() => {
    const serverDkvSiswas = effectiveSource.siswas.filter(
      (s) => s.program_kode === 'DKV' && s.aktif
    );
    const shouldUseSeedFallback =
      !serverData && serverDkvSiswas.length < DKV_RAW_RECORDS.length;

    const baseSiswas: Siswa[] = shouldUseSeedFallback
      ? DKV_RAW_RECORDS.filter((r) => r.keterangan.trim().toUpperCase() !== 'DO').map((r) => {
          const pad = String(r.no).padStart(2, '0');
          const nisn = getOfficialDkvNisn(r.nama, r.no);
          const fromServer = serverDkvSiswas.find(
            (s) => s.nisn === nisn || s.nama.trim().toUpperCase() === r.nama.trim().toUpperCase()
          );
          if (fromServer) return fromServer;
          return {
            id: `SIS-DKV-${pad}`,
            nisn,
            nama: r.nama,
            kelas: r.kelas,
            program_kode: 'DKV',
            tahun_ajaran: effectiveSource.setting.tahun_ajaran,
            aktif: true,
            jenis_kelamin: r.jk,
          };
        })
      : serverDkvSiswas;

    return baseSiswas
      .map((siswa) => {
        const pen = effectiveSource.penempatans.find((p) => p.siswa_id === siswa.id);
        const dudika = pen
          ? effectiveSource.dudikas.find((d) => d.id === pen.dudika_id)
          : undefined;
        const guru = pen
          ? effectiveSource.gurus.find((g) => g.id === pen.guru_id)
          : undefined;
        const rekap = pen
          ? effectiveSource.rekaps.find((r) => r.penempatan_id === pen.id)
          : undefined;

        const rawFallback = DKV_RAW_RECORDS.find(
          (r) => r.nama.trim().toUpperCase() === siswa.nama.trim().toUpperCase()
        );
        const guruFallback = rawFallback
          ? DKV_GURU_LIST.find(
              (g) => g.nama.trim().toUpperCase() === rawFallback.pembimbing.trim().toUpperCase()
            )?.nama || rawFallback.pembimbing
          : '';

        const rec = recordMap[siswa.id] || buildEmptyRecord(siswa.id);
        const metCount = SYARAT_PENDAFTARAN_KEMBALI_DKV.filter((s) => Boolean(rec[s.key])).length;

        return {
          siswa,
          dudiNama: dudika?.nama_tempat || rawFallback?.dudi || '—',
          guruNama: guru?.nama || guruFallback || '—',
          eRaportLengkap: rekap ? rekap.lengkap : null,
          eRaportKurang: rekap ? rekap.kurang : [],
          record: rec,
          metCount,
        };
      })
      .sort((a, b) => {
        const kelasCmp = a.siswa.kelas.localeCompare(b.siswa.kelas);
        if (kelasCmp !== 0) return kelasCmp;
        return a.siswa.nama.localeCompare(b.siswa.nama);
      });
  }, [effectiveSource, serverData, recordMap]);

  const kelasOptions = useMemo(() => {
    return Array.from(new Set(studentRows.map((r) => r.siswa.kelas))).sort();
  }, [studentRows]);

  const stats = useMemo(() => {
    const total = studentRows.length;
    const lulus = studentRows.filter((r) => r.record.status === 'LULUS').length;
    const belumLengkap = studentRows.filter((r) => r.record.status === 'BELUM_LENGKAP').length;
    const belumDiperiksa = total - lulus - belumLengkap;
    return { total, lulus, belumLengkap, belumDiperiksa };
  }, [studentRows]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return studentRows.filter((r) => {
      if (filterKelas && r.siswa.kelas !== filterKelas) return false;
      if (filterStatus && r.record.status !== filterStatus) return false;
      if (
        q &&
        !r.siswa.nama.toLowerCase().includes(q) &&
        !r.siswa.nisn.toLowerCase().includes(q) &&
        !r.dudiNama.toLowerCase().includes(q) &&
        !r.guruNama.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [studentRows, search, filterKelas, filterStatus]);

  const persistRecord = async (
    nextDraft: PendaftaranKembaliRecord,
    showSuccessToast = true
  ) => {
    const computed = recomputeRecord(nextDraft, session.user.nama);
    setSavingId(computed.siswa_id);

    // Simpan ke cache lokal dulu agar UI responsif
    setRecordMap((prev) => {
      const next = { ...prev, [computed.siswa_id]: computed };
      saveLocalBackup(next);
      return next;
    });

    const res = await callApi<PendaftaranKembaliRecord>(
      'savePendaftaranKembali',
      computed as unknown as Record<string, unknown>,
      session.token
    );
    setSavingId(null);

    if (res.ok && res.data) {
      setRecordMap((prev) => {
        const next = { ...prev, [computed.siswa_id]: res.data! };
        saveLocalBackup(next);
        return next;
      });
      if (showSuccessToast) {
        onNotify('success', 'Penilaian Pendaftaran Kembali tersimpan ke Spreadsheet.');
      }
      return;
    }

    if (res.message?.toLowerCase().includes('tidak dikenal')) {
      setNeedsServerUpdate(true);
      if (showSuccessToast) {
        onNotify(
          'info',
          'Tersimpan di perangkat ini. Perbarui & deploy Code.gs terbaru agar tersinkron ke Spreadsheet.'
        );
      }
      return;
    }

    if (!res.ok) {
      onNotify('error', res.message || 'Gagal menyimpan ke server, perubahan disimpan sementara.');
    }
  };

  const handleToggleSyarat = (row: DkvStudentRow, key: SyaratKey) => {
    const next: PendaftaranKembaliRecord = {
      ...row.record,
      siswa_id: row.siswa.id,
      [key]: !row.record[key],
    };
    void persistRecord(next, false);
  };

  const handleMarkAllLulus = (row: DkvStudentRow) => {
    const allChecked = row.metCount === 6;
    const next: PendaftaranKembaliRecord = {
      ...row.record,
      siswa_id: row.siswa.id,
      laporan_lengkap: !allChecked,
      jurnal_lengkap: !allChecked,
      nilai_eraport_masuk: !allChecked,
      lulus_penampilan: !allChecked,
      lulus_atribut: !allChecked,
      bawa_atk: !allChecked,
    };
    void persistRecord(next, true);
  };

  const openEditModal = (row: DkvStudentRow) => {
    setEditingRow(row);
    setModalDraft({ ...row.record, siswa_id: row.siswa.id });
  };

  const handleSaveModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalDraft) return;
    await persistRecord(modalDraft, true);
    setEditingRow(null);
    setModalDraft(null);
  };

  const handleExportCsv = () => {
    const headers = [
      'No',
      'NISN',
      'Nama Peserta Didik',
      'Kelas',
      'Tempat PKL',
      'Guru Pembimbing',
      '1. Laporan TTD & Jilid',
      '2. Jurnal TTD Cap DUDI',
      '3. Nilai Masuk e-Raport',
      '4. Uji Penampilan',
      '5. Uji Atribut',
      '6. Alat Tulis (Tas/Buku/Bolpoin)',
      'Terpenuhi',
      'Skor (%)',
      'Status Pendaftaran Kembali',
      'Catatan Kajur',
    ];
    const rows = filteredRows.map((r, idx) => [
      idx + 1,
      r.siswa.nisn,
      r.siswa.nama,
      r.siswa.kelas,
      r.dudiNama,
      r.guruNama,
      r.record.laporan_lengkap ? 'YA' : 'BELUM',
      r.record.jurnal_lengkap ? 'YA' : 'BELUM',
      r.record.nilai_eraport_masuk ? 'YA' : 'BELUM',
      r.record.lulus_penampilan ? 'YA' : 'BELUM',
      r.record.lulus_atribut ? 'YA' : 'BELUM',
      r.record.bawa_atk ? 'YA' : 'BELUM',
      `${r.metCount}/6`,
      r.record.skor,
      r.record.status === 'LULUS'
        ? 'MEMENUHI SYARAT'
        : r.record.status === 'BELUM_LENGKAP'
          ? 'BELUM MEMENUHI SYARAT'
          : 'BELUM DIPERIKSA',
      r.record.catatan || '',
    ]);
    exportRowsToCSV(
      `Penilaian_Pendaftaran_Kembali_XII_DKV_${filterKelas || 'Semua'}.csv`,
      headers,
      rows
    );
    onNotify('success', 'Data Penilaian Pendaftaran Kembali XII DKV berhasil diekspor ke CSV.');
  };

  const handleDownloadPdfLegal = async () => {
    if (exportingPdf) return;
    if (!showPrintPreview) {
      setShowPrintPreview(true);
      await new Promise((r) => setTimeout(r, 180));
    }
    if (!printRef.current) return;
    setExportingPdf(true);
    try {
      const totalPages = await exportSheetsToLegalPdf(
        printRef.current,
        `Penilaian_Pendaftaran_Kembali_XII_DKV_${filterKelas || 'Semua'}_Legal.pdf`
      );
      onNotify(
        'success',
        `PDF Daftar Penilaian Pendaftaran Kembali XII DKV (${totalPages} halaman Legal) berhasil diunduh.`
      );
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Gagal membuat berkas PDF Legal.'
      );
    } finally {
      setExportingPdf(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="no-print flex flex-col lg:flex-row lg:items-end justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F4C81] mb-1">
            <Award className="w-4 h-4" />
            <span>Ketua Jurusan Desain Komunikasi Visual (DKV)</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Penilaian Pendaftaran Kembali Kelas XII DKV
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Penilai: <span className="font-semibold text-slate-900">{session.user.nama}</span> ·
            Verifikasi 6 syarat wajib pendaftaran kembali seluruh peserta didik Kelas XII DKV.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
          <button
            type="button"
            onClick={() => void fetchKajurData()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Sinkronkan</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Ekspor CSV</span>
          </button>
          <button
            type="button"
            onClick={() => void handleDownloadPdfLegal()}
            disabled={exportingPdf || filteredRows.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0F4C81] hover:bg-[#0B3B66] disabled:opacity-50 rounded-lg"
          >
            {exportingPdf ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Printer className="w-3.5 h-3.5" />
            )}
            <span>{exportingPdf ? 'Menyiapkan PDF...' : 'Cetak Rekap PDF (Legal)'}</span>
          </button>
        </div>
      </div>

      {/* Warning jika Apps Script backend belum diperbarui */}
      {needsServerUpdate && (
        <div className="no-print p-3.5 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-2.5 text-xs text-amber-950">
          <AlertCircle className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
          <div>
            <p className="font-semibold">
              Server Google Apps Script perlu diperbarui agar penilaian tersimpan langsung ke sheet
              PENDAFTARAN_KEMBALI.
            </p>
            <p className="mt-0.5 text-amber-800">
              Sementara waktu perubahan tetap tersimpan aman pada perangkat ini. Minta Admin
              menyalin &amp; deploy ulang <strong>Code.gs terbaru</strong> dari menu Pengaturan.
            </p>
          </div>
        </div>
      )}

      {/* KPI Ringkas */}
      <section className="no-print grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Total Siswa XII DKV</div>
          <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{stats.total}</div>
        </div>
        <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-4">
          <div className="text-xs font-medium text-emerald-800">Memenuhi Semua Syarat (6/6)</div>
          <div className="text-2xl font-bold text-emerald-900 mt-1 tabular-nums">{stats.lulus}</div>
        </div>
        <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-4">
          <div className="text-xs font-medium text-amber-800">Belum Memenuhi Syarat</div>
          <div className="text-2xl font-bold text-amber-900 mt-1 tabular-nums">
            {stats.belumLengkap}
          </div>
        </div>
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-600">Belum Diperiksa</div>
          <div className="text-2xl font-bold text-slate-800 mt-1 tabular-nums">
            {stats.belumDiperiksa}
          </div>
        </div>
      </section>

      {/* Kartu Referensi 6 Hal Wajib Dipenuhi */}
      <section className="no-print bg-white border border-slate-200 rounded-xl p-4">
        <div className="flex items-center gap-2 mb-3">
          <ClipboardList className="w-4 h-4 text-[#0F4C81]" />
          <h2 className="text-sm font-bold text-slate-900">
            6 Hal Wajib Dipenuhi — Pendaftaran Kembali Kelas XII DKV
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {SYARAT_PENDAFTARAN_KEMBALI_DKV.map((item) => (
            <div
              key={item.key}
              className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs flex items-start gap-2"
            >
              <span className="w-5 h-5 rounded bg-[#0F4C81] text-white font-bold flex items-center justify-center shrink-0 text-[11px]">
                {item.no}
              </span>
              <div className="min-w-0">
                <div className="font-semibold text-slate-900">{item.title}</div>
                <div className="text-slate-600 leading-snug mt-0.5">{item.detail}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Filter Toolbar & Tabel Penilaian */}
      <section className="no-print bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama siswa, NISN, DUDI, atau guru pembimbing..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/25 focus:border-[#0F4C81]"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={filterKelas}
              onChange={(e) => setFilterKelas(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg font-medium"
            >
              <option value="">Semua Kelas XII DKV ({stats.total})</option>
              {kelasOptions.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-4">
            <select
              value={filterStatus}
              onChange={(e) =>
                setFilterStatus(
                  e.target.value as '' | 'LULUS' | 'BELUM_LENGKAP' | 'BELUM_DIPERIKSA'
                )
              }
              className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg font-medium"
            >
              <option value="">Semua Status Penilaian</option>
              <option value="LULUS">Memenuhi Syarat (6/6)</option>
              <option value="BELUM_LENGKAP">Belum Memenuhi Syarat</option>
              <option value="BELUM_DIPERIKSA">Belum Diperiksa</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                <th className="px-3 py-3 w-10 text-center">No</th>
                <th className="px-3 py-3 min-w-[200px]">Peserta Didik</th>
                <th className="px-3 py-3 min-w-[165px]">Pembimbing &amp; e-Raport</th>
                {SYARAT_PENDAFTARAN_KEMBALI_DKV.map((s) => (
                  <th
                    key={s.key}
                    className="px-2 py-3 text-center whitespace-nowrap"
                    title={`${s.no}. ${s.title} — ${s.detail}`}
                  >
                    <div>{s.no}. {s.shortLabel}</div>
                  </th>
                ))}
                <th className="px-3 py-3 text-center whitespace-nowrap">Skor</th>
                <th className="px-3 py-3 text-center whitespace-nowrap">Status</th>
                <th className="px-3 py-3 text-right whitespace-nowrap">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={12} className="px-4 py-10 text-center text-slate-500">
                    Tidak ada peserta didik XII DKV yang sesuai dengan filter pencarian.
                  </td>
                </tr>
              ) : (
                filteredRows.map((row, idx) => {
                  const isLulus = row.record.status === 'LULUS';
                  const isIncomplete = row.record.status === 'BELUM_LENGKAP';
                  const isSaving = savingId === row.siswa.id;

                  return (
                    <tr
                      key={row.siswa.id}
                      className={
                        isLulus
                          ? 'bg-emerald-50/35'
                          : isIncomplete
                            ? 'bg-amber-50/35'
                            : 'bg-white'
                      }
                    >
                      <td className="px-3 py-2.5 text-center font-mono text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="font-semibold text-slate-900">{row.siswa.nama}</div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          {row.siswa.nisn} · {row.siswa.kelas}
                        </div>
                        {row.record.catatan && (
                          <div className="text-[11px] text-[#0F4C81] mt-0.5 italic line-clamp-1">
                            Catatan: {row.record.catatan}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="text-slate-800 font-medium">{row.guruNama}</div>
                        <div className="text-[11px] text-slate-500 truncate max-w-[175px]">
                          {row.dudiNama}
                        </div>
                        {row.eRaportLengkap === true ? (
                          <span className="inline-block mt-0.5 px-1.5 py-0.5 text-[10px] font-semibold bg-emerald-100 text-emerald-800 rounded">
                            Nilai e-Raport Lengkap
                          </span>
                        ) : row.eRaportLengkap === false ? (
                          <span className="inline-block mt-0.5 px-1.5 py-0.5 text-[10px] font-semibold bg-amber-100 text-amber-800 rounded">
                            {row.eRaportKurang.length === 3
                              ? 'Nilai e-Raport Belum Diinput'
                              : `Kurang Nilai ${row.eRaportKurang.join(', ')}`}
                          </span>
                        ) : null}
                      </td>

                      {SYARAT_PENDAFTARAN_KEMBALI_DKV.map((s) => {
                        const checked = Boolean(row.record[s.key]);
                        return (
                          <td key={s.key} className="px-2 py-2.5 text-center">
                            <button
                              type="button"
                              onClick={() => handleToggleSyarat(row, s.key)}
                              title={`${s.title}: ${checked ? 'Terpenuhi' : 'Belum'} (klik untuk ubah)`}
                              className={`w-7 h-7 rounded-md border inline-flex items-center justify-center transition-colors ${
                                checked
                                  ? 'bg-emerald-600 border-emerald-600 text-white hover:bg-emerald-700'
                                  : 'bg-white border-slate-300 text-slate-400 hover:border-[#0F4C81] hover:text-[#0F4C81]'
                              }`}
                            >
                              {checked ? (
                                <Check className="w-4 h-4" />
                              ) : (
                                <span className="text-[10px] font-semibold">{s.no}</span>
                              )}
                            </button>
                          </td>
                        );
                      })}

                      <td className="px-3 py-2.5 text-center whitespace-nowrap">
                        <div className="font-bold text-slate-900 tabular-nums">
                          {row.record.skor}
                        </div>
                        <div className="text-[10px] text-slate-500 tabular-nums">
                          {row.metCount}/6 syarat
                        </div>
                      </td>

                      <td className="px-3 py-2.5 text-center whitespace-nowrap">
                        {isLulus ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold bg-emerald-100 text-emerald-800 rounded">
                            <CheckCircle2 className="w-3 h-3" />
                            Memenuhi Syarat
                          </span>
                        ) : isIncomplete ? (
                          <span className="inline-block px-2 py-0.5 text-[11px] font-semibold bg-amber-100 text-amber-900 rounded">
                            Belum Lengkap
                          </span>
                        ) : (
                          <span className="inline-block px-2 py-0.5 text-[11px] font-semibold bg-slate-100 text-slate-600 rounded">
                            Belum Diperiksa
                          </span>
                        )}
                      </td>

                      <td className="px-3 py-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleMarkAllLulus(row)}
                            disabled={isSaving}
                            title={
                              isLulus
                                ? 'Reset semua centang syarat'
                                : 'Tandai seluruh 6 syarat terpenuhi'
                            }
                            className={`px-2 py-1 text-[11px] font-semibold rounded border transition-colors ${
                              isLulus
                                ? 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                                : 'bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700'
                            }`}
                          >
                            <CheckCheck className="w-3.5 h-3.5 inline mr-1" />
                            {isLulus ? 'Reset' : 'Lulus 6/6'}
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(row)}
                            className="px-2 py-1 text-[11px] font-semibold bg-white text-[#0F4C81] border border-slate-300 hover:bg-sky-50 rounded"
                          >
                            <FileEdit className="w-3.5 h-3.5 inline mr-1" />
                            Detail
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          <span>
            Menampilkan <strong>{filteredRows.length}</strong> dari {stats.total} peserta didik XII
            DKV.
          </span>
          <button
            type="button"
            onClick={() => setShowPrintPreview((v) => !v)}
            className="font-semibold text-[#0F4C81] hover:underline"
          >
            {showPrintPreview ? 'Sembunyikan Pratinjau Cetak Legal' : 'Tampilkan Pratinjau Cetak Legal'}
          </button>
        </div>
      </section>

      {/* Pratinjau & Container Export PDF Legal */}
      {showPrintPreview && (
        <div
          ref={printRef}
          className="print-only-container bg-slate-200/70 border border-slate-300 rounded-xl p-4 sm:p-6 overflow-x-auto"
        >
          <article className="doc-sheet mx-auto shadow-sm border border-slate-200">
            <div className="mb-3">
              <div className="flex items-center justify-between gap-3 pb-2 border-b-[3px] border-black">
                <div className="w-[74px] flex justify-center shrink-0">
                  <LogoProvinsi url={effectiveSource.setting.logo_provinsi_url} size={68} />
                </div>
                <div className="flex-1 text-center leading-tight">
                  <div style={{ fontSize: '11.5pt' }}>
                    {effectiveSource.setting.pemerintah}
                  </div>
                  <div style={{ fontSize: '12.5pt', fontWeight: 700 }}>
                    {effectiveSource.setting.dinas}
                  </div>
                  <div style={{ fontSize: '14pt', fontWeight: 700 }}>
                    {effectiveSource.setting.nama_sekolah}
                  </div>
                  <div style={{ fontSize: '9pt', marginTop: '2px' }}>
                    {effectiveSource.setting.alamat} &nbsp;&nbsp; posel {effectiveSource.setting.email}
                  </div>
                  <div style={{ fontSize: '11.5pt', fontWeight: 700, marginTop: '1px' }}>
                    {effectiveSource.setting.kota}
                  </div>
                </div>
                <div className="w-[74px] flex justify-center shrink-0">
                  <LogoSekolah url={effectiveSource.setting.logo_sekolah_url} size={68} />
                </div>
              </div>
              <div className="border-b border-black mt-[2px]" />
            </div>

            <div className="text-center font-bold mb-3" style={{ fontSize: '11.5pt', lineHeight: 1.3 }}>
              <div>REKAP PENILAIAN PENDAFTARAN KEMBALI KELAS XII</div>
              <div>PROGRAM KEAHLIAN DESAIN KOMUNIKASI VISUAL</div>
              <div>
                TAHUN PELAJARAN {effectiveSource.setting.tahun_ajaran}
                {filterKelas ? ` · ${filterKelas}` : ''}
              </div>
            </div>

            <table className="doc-table mb-3" style={{ fontSize: '9pt' }}>
              <thead>
                <tr style={{ backgroundColor: '#d9d9d9' }}>
                  <th style={{ width: '4%', textAlign: 'center' }}>No</th>
                  <th style={{ width: '24%', textAlign: 'left' }}>Nama Peserta Didik</th>
                  <th style={{ width: '11%', textAlign: 'left' }}>Kelas</th>
                  <th style={{ width: '7%', textAlign: 'center' }}>Lap</th>
                  <th style={{ width: '7%', textAlign: 'center' }}>Jur</th>
                  <th style={{ width: '7%', textAlign: 'center' }}>eRap</th>
                  <th style={{ width: '7%', textAlign: 'center' }}>Pnp</th>
                  <th style={{ width: '7%', textAlign: 'center' }}>Atr</th>
                  <th style={{ width: '7%', textAlign: 'center' }}>ATK</th>
                  <th style={{ width: '7%', textAlign: 'center' }}>Skor</th>
                  <th style={{ width: '12%', textAlign: 'left' }}>Status</th>
                </tr>
              </thead>
              <tbody>
                {filteredRows.map((row, i) => (
                  <tr key={row.siswa.id}>
                    <td style={{ textAlign: 'center' }}>{i + 1}</td>
                    <td>{row.siswa.nama}</td>
                    <td>{row.siswa.kelas}</td>
                    <td style={{ textAlign: 'center' }}>{row.record.laporan_lengkap ? '✓' : '—'}</td>
                    <td style={{ textAlign: 'center' }}>{row.record.jurnal_lengkap ? '✓' : '—'}</td>
                    <td style={{ textAlign: 'center' }}>
                      {row.record.nilai_eraport_masuk ? '✓' : '—'}
                    </td>
                    <td style={{ textAlign: 'center' }}>{row.record.lulus_penampilan ? '✓' : '—'}</td>
                    <td style={{ textAlign: 'center' }}>{row.record.lulus_atribut ? '✓' : '—'}</td>
                    <td style={{ textAlign: 'center' }}>{row.record.bawa_atk ? '✓' : '—'}</td>
                    <td style={{ textAlign: 'center', fontWeight: 700 }}>{row.record.skor}</td>
                    <td>
                      {row.record.status === 'LULUS'
                        ? 'Memenuhi'
                        : row.record.status === 'BELUM_LENGKAP'
                          ? 'Belum Lengkap'
                          : 'Belum Cek'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="text-[8.5pt] mb-4">
              <strong>Keterangan Kolom Wajib:</strong> Lap = Laporan (TTD &amp; Jilid), Jur =
              Jurnal (TTD &amp; Cap DUDI), eRap = Nilai Masuk e-Raport, Pnp = Uji Penampilan, Atr
              = Uji Atribut, ATK = Alat Tulis (Tas, Buku, Bolpoin).
            </div>

            <div className="flex justify-end text-center" style={{ fontSize: '10.5pt' }}>
              <div className="min-w-[260px]">
                <div>
                  {effectiveSource.setting.kota_ttd}, {effectiveSource.setting.tanggal_cetak}
                </div>
                <div>Ketua Jurusan Program Keahlian DKV</div>
                <div style={{ height: '54px' }} />
                <div className="font-bold underline">{session.user.nama}</div>
                {session.user.nip && <div>NIP. {session.user.nip}</div>}
              </div>
            </div>
          </article>
        </div>
      )}

      {/* Modal Detail Penilaian 6 Syarat per Siswa */}
      {editingRow && modalDraft && (
        <div
          className="no-print fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveModal}
            className="bg-white border border-slate-200 rounded-xl shadow-xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Verifikasi Pendaftaran Kembali — {editingRow.siswa.nama}
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  NISN {editingRow.siswa.nisn} · {editingRow.siswa.kelas} · Pembimbing:{' '}
                  <span className="font-semibold text-slate-800">{editingRow.guruNama}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingRow(null);
                  setModalDraft(null);
                }}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-md"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-3">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                <span className="text-xs font-semibold text-slate-700">
                  Centang seluruh persyaratan wajib yang telah dipenuhi peserta didik:
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setModalDraft((prev) =>
                      prev
                        ? {
                            ...prev,
                            laporan_lengkap: true,
                            jurnal_lengkap: true,
                            nilai_eraport_masuk: true,
                            lulus_penampilan: true,
                            lulus_atribut: true,
                            bawa_atk: true,
                          }
                        : prev
                    )
                  }
                  className="text-xs font-semibold text-[#0F4C81] hover:underline whitespace-nowrap"
                >
                  Centang Semua 6 Syarat
                </button>
              </div>

              <div className="space-y-2">
                {SYARAT_PENDAFTARAN_KEMBALI_DKV.map((item) => {
                  const checked = Boolean(modalDraft[item.key]);
                  return (
                    <label
                      key={item.key}
                      className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                        checked
                          ? 'bg-emerald-50/70 border-emerald-300'
                          : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) =>
                          setModalDraft((prev) =>
                            prev ? { ...prev, [item.key]: e.target.checked } : prev
                          )
                        }
                        className="mt-1 h-4 w-4 rounded border-slate-300 text-[#0F4C81] focus:ring-[#0F4C81]"
                      />
                      <div className="flex-1 min-w-0 text-xs">
                        <div className="font-semibold text-slate-900">
                          {item.no}. {item.title}
                        </div>
                        <div className="text-slate-600 mt-0.5">{item.detail}</div>
                        {item.key === 'nilai_eraport_masuk' &&
                          editingRow.eRaportLengkap !== null && (
                            <div className="mt-1 text-[11px] font-medium">
                              Info sistem e-Raport:{' '}
                              {editingRow.eRaportLengkap ? (
                                <span className="text-emerald-700">
                                  Nilai A, B, dan C sudah lengkap di sistem.
                                </span>
                              ) : (
                                <span className="text-amber-800">
                                  Belum lengkap (kurang komponen{' '}
                                  {editingRow.eRaportKurang.join(', ')}) — silakan konfirmasi ke{' '}
                                  {editingRow.guruNama}.
                                </span>
                              )}
                            </div>
                          )}
                      </div>
                    </label>
                  );
                })}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Catatan Ketua Jurusan DKV (Opsional)
                </label>
                <textarea
                  rows={2}
                  value={modalDraft.catatan}
                  onChange={(e) =>
                    setModalDraft((prev) =>
                      prev ? { ...prev, catatan: e.target.value } : prev
                    )
                  }
                  placeholder="Contoh: Kurang tanda tangan instruktur DUDI pada halaman pengesahan laporan / rambut perlu dirapikan..."
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/25 focus:border-[#0F4C81]"
                />
              </div>

              {modalDraft.tgl_penilaian && (
                <div className="text-[11px] text-slate-500">
                  Terakhir dinilai oleh {modalDraft.penilai || session.user.nama} pada{' '}
                  {formatDateTimeID(modalDraft.tgl_penilaian)}.
                </div>
              )}
            </div>

            <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditingRow(null);
                  setModalDraft(null);
                }}
                className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={savingId === editingRow.siswa.id}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0F4C81] hover:bg-[#0B3B66] disabled:opacity-60 rounded-lg"
              >
                {savingId === editingRow.siswa.id ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                <span>Simpan Penilaian</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
