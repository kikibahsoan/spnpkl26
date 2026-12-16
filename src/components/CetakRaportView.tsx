import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  FileStack,
  FileText,
  GraduationCap,
  Loader2,
  Lock,
  Printer,
  Save,
  Sparkles,
  UserCheck,
  Users,
} from 'lucide-react';
import { AuthSession, FullAppData, NavSection, RaportBundle } from '../types/pkl';
import { callApi } from '../services/api';
import {
  DEFAULT_TEKS_TP,
  generateAutoDeskripsi,
  getPredikat,
  roundDisplay,
} from '../utils/grading';
import {
  DokumenNilaiA,
  DokumenNilaiB,
  DokumenNilaiC,
  DokumenRekapAkhir,
} from './OfficialDocuments';
import { exportSheetsToLegalPdf } from '../utils/pdfExport';

const AI_CATATAN_STORAGE_KEY = 'pkl_ai_catatan_raport_v1';

function loadCachedAiCatatan(): Record<string, string> {
  try {
    const raw = sessionStorage.getItem(AI_CATATAN_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveCachedAiCatatan(map: Record<string, string>) {
  try {
    sessionStorage.setItem(AI_CATATAN_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota issues
  }
}

function stripNum(text: string | undefined | null): string {
  return String(text || '').replace(/^\s*\d+\s*[.)\-:]\s*/, '').trim();
}

function getBundleAiKey(b: RaportBundle): string {
  return JSON.stringify([
    b.penempatan.id,
    b.rekap.tp1_akhir,
    b.rekap.tp2_akhir,
    b.rekap.tp3_akhir,
    b.rekap.tp4_akhir,
    b.rekap.nilai_akhir,
    b.nilaiA?.desk_1 || '',
    b.nilaiA?.desk_2 || '',
    b.nilaiA?.desk_3 || '',
    b.nilaiA?.desk_4 || '',
    b.nilaiB?.desk_1 || '',
    b.nilaiB?.desk_2 || '',
    b.nilaiB?.desk_3 || '',
    b.nilaiB?.desk_4 || '',
    b.nilaiC?.desk_1 || '',
    b.nilaiC?.desk_2 || '',
    b.nilaiC?.desk_3 || '',
    b.nilaiC?.desk_4 || '',
    b.nilaiA?.sakit ?? b.nilaiB?.sakit ?? 0,
    b.nilaiA?.ijin ?? b.nilaiB?.ijin ?? 0,
    b.nilaiA?.alpa ?? b.nilaiB?.alpa ?? 0,
  ]);
}

interface CetakRaportViewProps {
  data: FullAppData;
  session: AuthSession;
  selectedProgram: string;
  initialPenempatanId?: string;
  initialDocMode?: 'rekap' | 'paket' | 'massal';
  onDataUpdated: (next: FullAppData) => void;
  onNavigate: (section: NavSection, context?: { penempatanId?: string; tabNilai?: 'A' | 'B' | 'C' }) => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

type DocSelection = 'rekap' | 'A' | 'B' | 'C' | 'paket' | 'massal_rekap' | 'massal_paket';
type RekapPrintScope = 'siswa' | 'dudi' | 'kelas' | 'bimbingan';

export const CetakRaportView: React.FC<CetakRaportViewProps> = ({
  data,
  session,
  selectedProgram,
  initialPenempatanId,
  initialDocMode,
  onDataUpdated,
  onNavigate,
  onNotify,
}) => {
  const [docMode, setDocMode] = useState<DocSelection>(
    initialDocMode === 'massal'
      ? 'massal_rekap'
      : initialDocMode === 'paket'
        ? 'paket'
        : 'rekap'
  );
  const [rekapScope, setRekapScope] = useState<RekapPrintScope>('siswa');
  const [filterKelas, setFilterKelas] = useState('');
  const [filterDudi, setFilterDudi] = useState('');
  const [filterGuruId, setFilterGuruId] = useState('');
  const [selectedPenId, setSelectedPenId] = useState(initialPenempatanId || '');
  const [locking, setLocking] = useState(false);
  const [nipInstrukturInput, setNipInstrukturInput] = useState('');
  const [savingInstrukturNip, setSavingInstrukturNip] = useState(false);
  const [aiCatatanMap, setAiCatatanMap] = useState<Record<string, string>>(() =>
    loadCachedAiCatatan()
  );
  const [aiLoadingKey, setAiLoadingKey] = useState<string | null>(null);
  const [aiBatchLoading, setAiBatchLoading] = useState(false);
  const [aiBatchProgress, setAiBatchProgress] = useState('');
  const [exportingPdf, setExportingPdf] = useState(false);
  const [pdfProgress, setPdfProgress] = useState('');
  const autoAttemptedRef = useRef<Set<string>>(new Set());
  const printContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (initialPenempatanId) setSelectedPenId(initialPenempatanId);
  }, [initialPenempatanId]);

  useEffect(() => {
    if (initialDocMode === 'massal') setDocMode('massal_rekap');
    else if (initialDocMode === 'paket') setDocMode('paket');
    else if (initialDocMode === 'rekap') setDocMode('rekap');
  }, [initialDocMode]);

  // Seluruh bundle aktif pada cakupan program saat ini (sebelum filter kelas/DUDI/bimbingan)
  const programBundles = useMemo<RaportBundle[]>(() => {
    return data.penempatans
      .map((p) => {
        const siswa = data.siswas.find((s) => s.id === p.siswa_id);
        const dudika = data.dudikas.find((d) => d.id === p.dudika_id);
        const guru = data.gurus.find((g) => g.id === p.guru_id) || null;
        const program = data.programs.find((pr) => pr.kode === siswa?.program_kode);
        const rekap = data.rekaps.find((r) => r.penempatan_id === p.id);
        if (!siswa || !siswa.aktif || !dudika || !program || !rekap) return null;
        if (selectedProgram && siswa.program_kode !== selectedProgram) return null;

        const tps = data.tps
          .filter((t) => t.program_kode === siswa.program_kode)
          .sort((a, b) => a.urutan - b.urutan);
        const nilaiA = data.nilaiA.find((n) => n.penempatan_id === p.id) || null;
        const nilaiB = data.nilaiB.find((n) => n.penempatan_id === p.id) || null;
        const nilaiC = data.nilaiC.find((n) => n.penempatan_id === p.id) || null;

        return {
          penempatan: p,
          siswa,
          dudika,
          guru,
          program,
          tps,
          nilaiA,
          nilaiB,
          nilaiC,
          rekap,
          setting: data.setting,
        } as RaportBundle;
      })
      .filter((x): x is RaportBundle => x !== null)
      .sort((a, b) => a.siswa.nama.localeCompare(b.siswa.nama));
  }, [data, selectedProgram]);

  const kelasOptions = useMemo(() => {
    const counts = new Map<string, number>();
    programBundles.forEach((b) => {
      counts.set(b.siswa.kelas, (counts.get(b.siswa.kelas) || 0) + 1);
    });
    return Array.from(counts.entries())
      .map(([nama, count]) => ({ nama, count }))
      .sort((a, b) => a.nama.localeCompare(b.nama));
  }, [programBundles]);

  const dudiOptions = useMemo(() => {
    const counts = new Map<string, number>();
    programBundles.forEach((b) => {
      const nm = b.dudika.nama_tempat.trim();
      counts.set(nm, (counts.get(nm) || 0) + 1);
    });
    return Array.from(counts.entries())
      .map(([nama, count]) => ({ nama, count }))
      .sort((a, b) => a.nama.localeCompare(b.nama));
  }, [programBundles]);

  const guruOptions = useMemo(() => {
    const map = new Map<string, { id: string; nama: string; count: number }>();
    programBundles.forEach((b) => {
      const id = b.guru?.id || '__NONE__';
      const nama = b.guru?.nama || 'Belum Ada Guru Pembimbing';
      const cur = map.get(id);
      if (cur) cur.count += 1;
      else map.set(id, { id, nama, count: 1 });
    });
    return Array.from(map.values()).sort((a, b) => a.nama.localeCompare(b.nama));
  }, [programBundles]);

  // Auto-pilih item pertama saat beralih ke Per DUDI / Per Kelas / Per Bimbingan
  useEffect(() => {
    if (docMode !== 'rekap') return;
    if (rekapScope === 'dudi' && (!filterDudi || !dudiOptions.some((d) => d.nama === filterDudi))) {
      if (dudiOptions.length > 0) setFilterDudi(dudiOptions[0].nama);
    } else if (
      rekapScope === 'kelas' &&
      (!filterKelas || !kelasOptions.some((k) => k.nama === filterKelas))
    ) {
      if (kelasOptions.length > 0) setFilterKelas(kelasOptions[0].nama);
    } else if (
      rekapScope === 'bimbingan' &&
      (!filterGuruId || !guruOptions.some((g) => g.id === filterGuruId))
    ) {
      if (guruOptions.length > 0) setFilterGuruId(guruOptions[0].id);
    }
  }, [docMode, rekapScope, filterDudi, filterKelas, filterGuruId, dudiOptions, kelasOptions, guruOptions]);

  const isRekapGroup = docMode === 'rekap' && rekapScope !== 'siswa';

  const bundles = useMemo<RaportBundle[]>(() => {
    if (docMode === 'rekap') {
      if (rekapScope === 'dudi') {
        return filterDudi
          ? programBundles.filter((b) => b.dudika.nama_tempat.trim() === filterDudi)
          : programBundles;
      }
      if (rekapScope === 'kelas') {
        return filterKelas
          ? programBundles.filter((b) => b.siswa.kelas === filterKelas)
          : programBundles;
      }
      if (rekapScope === 'bimbingan') {
        if (!filterGuruId) return programBundles;
        return programBundles.filter((b) => (b.guru?.id || '__NONE__') === filterGuruId);
      }
    }
    return programBundles.filter((b) => {
      if (filterKelas && b.siswa.kelas !== filterKelas) return false;
      if ((docMode === 'massal_rekap' || docMode === 'massal_paket') && filterDudi) {
        if (b.dudika.nama_tempat.trim() !== filterDudi) return false;
      }
      if ((docMode === 'massal_rekap' || docMode === 'massal_paket') && filterGuruId) {
        if ((b.guru?.id || '__NONE__') !== filterGuruId) return false;
      }
      return true;
    });
  }, [programBundles, docMode, rekapScope, filterKelas, filterDudi, filterGuruId]);

  useEffect(() => {
    if (bundles.length === 0) {
      setSelectedPenId('');
      return;
    }
    if (!bundles.some((b) => b.penempatan.id === selectedPenId)) {
      setSelectedPenId(bundles[0].penempatan.id);
    }
  }, [bundles, selectedPenId]);

  const activeBundle = useMemo(
    () => bundles.find((b) => b.penempatan.id === selectedPenId) || null,
    [bundles, selectedPenId]
  );

  const generateAiCatatanForBundle = useCallback(
    async (bundle: RaportBundle, silentOnError: boolean): Promise<boolean> => {
      if (!bundle.rekap.lengkap) return false;
      const cacheKey = getBundleAiKey(bundle);
      setAiLoadingKey(cacheKey);

      const tpItems = [0, 1, 2, 3].map((idx) => {
        const tujuan = stripNum(bundle.tps[idx]?.teks_tp || DEFAULT_TEKS_TP[idx]);
        const akhir = [
          bundle.rekap.tp1_akhir,
          bundle.rekap.tp2_akhir,
          bundle.rekap.tp3_akhir,
          bundle.rekap.tp4_akhir,
        ][idx];
        const aDesk = [
          bundle.nilaiA?.desk_1,
          bundle.nilaiA?.desk_2,
          bundle.nilaiA?.desk_3,
          bundle.nilaiA?.desk_4,
        ][idx]?.trim();
        const bDesk = [
          bundle.nilaiB?.desk_1,
          bundle.nilaiB?.desk_2,
          bundle.nilaiB?.desk_3,
          bundle.nilaiB?.desk_4,
        ][idx]?.trim();
        const cDesk = [
          bundle.nilaiC?.desk_1,
          bundle.nilaiC?.desk_2,
          bundle.nilaiC?.desk_3,
          bundle.nilaiC?.desk_4,
        ][idx]?.trim();
        const deskripsi =
          aDesk ||
          bDesk ||
          cDesk ||
          (akhir !== null ? generateAutoDeskripsi(akhir, tujuan, bundle.setting) : '');
        return {
          tujuan,
          skor: roundDisplay(akhir),
          deskripsi,
        };
      });

      const pred = getPredikat(bundle.rekap.nilai_akhir);

      try {
        const resp = await fetch('/api/gemini/catatan-raport', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            namaSiswa: bundle.siswa.nama,
            kelas: bundle.siswa.kelas,
            programKeahlian: bundle.program.nama_dicetak,
            tempatPkl: bundle.dudika.nama_tempat,
            proyek: bundle.penempatan.proyek || bundle.dudika.bidang_usaha || '',
            nilaiAkhir: roundDisplay(bundle.rekap.nilai_akhir),
            predikat: pred.huruf ? `${pred.huruf} - ${pred.kategori}` : '',
            tpItems,
            kehadiran: {
              sakit: bundle.nilaiA?.sakit ?? bundle.nilaiB?.sakit ?? 0,
              ijin: bundle.nilaiA?.ijin ?? bundle.nilaiB?.ijin ?? 0,
              alpa: bundle.nilaiA?.alpa ?? bundle.nilaiB?.alpa ?? 0,
            },
          }),
        });

        const contentType = resp.headers.get('content-type') || '';
        if (!contentType.includes('application/json')) {
          if (!silentOnError) {
            onNotify(
              'error',
              'Layanan AI Catatan Raport hanya tersedia pada server aplikasi aktif.'
            );
          }
          return false;
        }

        const json = (await resp.json()) as {
          ok?: boolean;
          catatan?: string;
          message?: string;
        };

        if (!resp.ok || !json.ok || !json.catatan) {
          if (!silentOnError) {
            onNotify('error', json.message || 'Gagal membuat catatan raport AI.');
          }
          return false;
        }

        const catatan = json.catatan.trim();
        setAiCatatanMap((prev) => {
          const next = { ...prev, [cacheKey]: catatan };
          saveCachedAiCatatan(next);
          return next;
        });
        return true;
      } catch {
        if (!silentOnError) {
          onNotify('error', 'Tidak dapat terhubung ke layanan AI Catatan Raport.');
        }
        return false;
      } finally {
        setAiLoadingKey((prev) => (prev === cacheKey ? null : prev));
      }
    },
    [onNotify]
  );

  // Auto-generate Catatan AI saat membuka Raport PKL (1 siswa) dengan nilai lengkap
  useEffect(() => {
    const showSingleRekap = (docMode === 'rekap' && rekapScope === 'siswa') || docMode === 'paket';
    if (!showSingleRekap || !activeBundle || !activeBundle.rekap.lengkap) return;
    const key = getBundleAiKey(activeBundle);
    if (aiCatatanMap[key] || autoAttemptedRef.current.has(key)) return;
    autoAttemptedRef.current.add(key);
    void generateAiCatatanForBundle(activeBundle, true);
  }, [docMode, rekapScope, activeBundle, aiCatatanMap, generateAiCatatanForBundle]);

  const handleRegenerateActiveCatatan = async () => {
    if (!activeBundle) return;
    const ok = await generateAiCatatanForBundle(activeBundle, false);
    if (ok) {
      onNotify('success', 'Catatan Raport PKL berhasil diperbarui oleh AI.');
    }
  };

  const handleGenerateMassalCatatan = async () => {
    const targets = bundles.filter((b) => b.rekap.lengkap && !aiCatatanMap[getBundleAiKey(b)]);
    if (targets.length === 0) {
      onNotify('info', 'Seluruh siswa dengan nilai lengkap sudah memiliki Catatan AI.');
      return;
    }
    setAiBatchLoading(true);
    let done = 0;
    for (const b of targets) {
      setAiBatchProgress(`Menyusun Catatan AI (${done + 1}/${targets.length}): ${b.siswa.nama}`);
      const ok = await generateAiCatatanForBundle(b, done > 0);
      if (!ok && done === 0) {
        setAiBatchLoading(false);
        setAiBatchProgress('');
        return;
      }
      if (ok) done++;
    }
    setAiBatchLoading(false);
    setAiBatchProgress('');
    onNotify('success', `Catatan AI selesai disusun untuk ${done} peserta didik.`);
  };

  useEffect(() => {
    setNipInstrukturInput(activeBundle?.dudika.instruktur_nip || '');
  }, [activeBundle?.dudika.id, activeBundle?.dudika.instruktur_nip]);

  const handleSaveInstrukturNip = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBundle) return;
    const cleanNip = nipInstrukturInput.trim();
    setSavingInstrukturNip(true);

    let res = await callApi<FullAppData>(
      'updateInstrukturDudika',
      {
        dudika_id: activeBundle.dudika.id,
        instruktur_nip: cleanNip,
      },
      session.token
    );

    if (!res.ok && res.message?.toLowerCase().includes('tidak dikenal')) {
      if (session.user.peran === 'admin') {
        res = await callApi<FullAppData>(
          'saveDudika',
          {
            ...activeBundle.dudika,
            instruktur_nip: cleanNip,
          } as Record<string, unknown>,
          session.token
        );
      } else {
        setSavingInstrukturNip(false);
        onNotify(
          'error',
          'Server Apps Script perlu diperbarui terlebih dahulu. Minta Admin menyalin & deploy ulang Code.gs terbaru dari menu Pengaturan.'
        );
        return;
      }
    }

    setSavingInstrukturNip(false);
    if (!res.ok) {
      onNotify('error', res.message || 'Gagal menyimpan NIP Instruktur DUDI.');
      return;
    }

    if (res.data) {
      onDataUpdated(res.data);
    } else {
      onDataUpdated({
        ...data,
        dudikas: data.dudikas.map((d) =>
          d.id === activeBundle.dudika.id ? { ...d, instruktur_nip: cleanNip } : d
        ),
      });
    }
    onNotify(
      'success',
      cleanNip
        ? 'NIP Instruktur DUDI berhasil disimpan dan tampil di Raport PKL serta Panel Admin.'
        : 'NIP Instruktur DUDI telah dikosongkan dan diperbarui.'
    );
  };

  const handleLockAllForStudent = async () => {
    if (!activeBundle) return;
    setLocking(true);
    const res = await callApi<FullAppData>(
      'lockNilai',
      { penempatan_id: activeBundle.penempatan.id, tipe: 'ALL', locked: true },
      session.token
    );
    setLocking(false);
    if (!res.ok) {
      onNotify('error', res.message || 'Gagal mengunci nilai.');
      return;
    }
    if (res.data) onDataUpdated(res.data);
    onNotify('success', 'Nilai A, B, dan C telah dikunci final.');
  };

  const isMassal = docMode === 'massal_rekap' || docMode === 'massal_paket';
  const isMultiPreview = isMassal || isRekapGroup;

  const selectedGuruLabel = useMemo(
    () => guruOptions.find((g) => g.id === filterGuruId)?.nama || '',
    [guruOptions, filterGuruId]
  );

  const printButtonLabel = useMemo(() => {
    if (exportingPdf) {
      return pdfProgress || 'Menyiapkan PDF Legal...';
    }
    if (docMode === 'massal_rekap') return `Cetak Raport Massal PDF Legal (${bundles.length} Siswa)`;
    if (docMode === 'massal_paket') return `Cetak Paket Massal PDF Legal (${bundles.length} Siswa × 4 Hal)`;
    if (docMode === 'paket') return 'Cetak Paket Lengkap PDF (Legal)';
    if (docMode === 'rekap' && rekapScope === 'dudi') {
      return `Cetak Per DUDI PDF Legal (${bundles.length} Siswa)`;
    }
    if (docMode === 'rekap' && rekapScope === 'kelas') {
      return `Cetak Per Kelas PDF Legal (${bundles.length} Siswa)`;
    }
    if (docMode === 'rekap' && rekapScope === 'bimbingan') {
      return `Cetak Per Bimbingan PDF Legal (${bundles.length} Siswa)`;
    }
    return 'Cetak / Unduh PDF (Legal)';
  }, [exportingPdf, pdfProgress, docMode, rekapScope, bundles.length]);

  const buildPdfFilename = (): string => {
    const namaSiswa = activeBundle?.siswa.nama || 'Peserta_Didik';
    if (docMode === 'massal_rekap') {
      return `Raport_PKL_Massal_${bundles.length}_Siswa_Legal.pdf`;
    }
    if (docMode === 'massal_paket') {
      return `Paket_PKL_Massal_${bundles.length}_Siswa_Legal.pdf`;
    }
    if (docMode === 'paket') {
      return `Paket_PKL_4_Dokumen_${namaSiswa}_Legal.pdf`;
    }
    if (docMode === 'A') return `Nilai_A_DUDI_${namaSiswa}_Legal.pdf`;
    if (docMode === 'B') return `Nilai_B_Observasi_${namaSiswa}_Legal.pdf`;
    if (docMode === 'C') return `Nilai_C_Presentasi_${namaSiswa}_Legal.pdf`;
    if (rekapScope === 'dudi') {
      return `Raport_PKL_DUDI_${filterDudi || 'Semua'}_Legal.pdf`;
    }
    if (rekapScope === 'kelas') {
      return `Raport_PKL_Kelas_${filterKelas || 'Semua'}_Legal.pdf`;
    }
    if (rekapScope === 'bimbingan') {
      return `Raport_PKL_Bimbingan_${selectedGuruLabel || 'Semua'}_Legal.pdf`;
    }
    return `Raport_PKL_${namaSiswa}_Legal.pdf`;
  };

  const handleDownloadLegalPdf = async () => {
    if (!printContainerRef.current || bundles.length === 0 || exportingPdf) return;
    setExportingPdf(true);
    setPdfProgress('Menyiapkan PDF Legal...');
    try {
      const filename = buildPdfFilename();
      const totalPages = await exportSheetsToLegalPdf(
        printContainerRef.current,
        filename,
        (current, total) => {
          setPdfProgress(
            total > 1
              ? `Mengunduh PDF Legal (${current}/${total} hal)...`
              : 'Menyiapkan PDF Legal...'
          );
        }
      );
      onNotify(
        'success',
        `Berkas PDF ukuran Legal (${totalPages} halaman) berhasil diunduh.`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal membuat berkas PDF Legal.';
      onNotify('error', msg);
    } finally {
      setExportingPdf(false);
      setPdfProgress('');
    }
  };

  return (
    <div className="space-y-5">
      {/* Control Header (Hidden on Print) */}
      <div className="no-print space-y-4">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              Raport PKL &amp; Cetak 4 Dokumen Resmi
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Pratinjau kertas Legal portrait (Times New Roman 12pt) sesuai format resmi SMK Negeri
              2 Gorontalo.
            </p>
          </div>

          <button
            type="button"
            onClick={handleDownloadLegalPdf}
            disabled={bundles.length === 0 || exportingPdf}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#0F4C81] hover:bg-[#0B3B66] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap self-start md:self-auto"
          >
            {exportingPdf ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Printer className="w-4 h-4" />
            )}
            <span>{printButtonLabel}</span>
          </button>
        </div>

        {/* Selector Toolbar */}
        <section className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(
              [
                { id: 'rekap', label: 'Raport PKL (Rekap Akhir)', icon: FileText },
                { id: 'A', label: 'Nilai A (DUDI)', icon: FileText },
                { id: 'B', label: 'Nilai B (Observasi)', icon: FileText },
                { id: 'C', label: 'Nilai C (Presentasi)', icon: FileText },
                { id: 'paket', label: 'Paket Lengkap 1 Siswa (4 Dok)', icon: FileStack },
                { id: 'massal_rekap', label: 'Cetak Massal Raport', icon: Users },
                { id: 'massal_paket', label: 'Cetak Massal Paket 4 Dok', icon: Users },
              ] as const
            ).map((btn) => {
              const Icon = btn.icon;
              return (
                <button
                  key={btn.id}
                  type="button"
                  onClick={() => setDocMode(btn.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    docMode === btn.id
                      ? 'bg-white text-[#0F4C81] shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{btn.label}</span>
                </button>
              );
            })}
          </div>

          {/* Mode Cetak Khusus Raport PKL (Rekap Akhir): Per Siswa / Per DUDI / Per Kelas / Per Bimbingan */}
          {docMode === 'rekap' && session.user.peran !== 'siswa' && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100">
              <span className="text-xs font-semibold text-slate-600">
                Mode Cetak Raport PKL:
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'siswa', label: 'Per Siswa', icon: FileText },
                    { id: 'dudi', label: 'Cetak Per DUDI', icon: Building2 },
                    { id: 'kelas', label: 'Cetak Per Kelas', icon: GraduationCap },
                    { id: 'bimbingan', label: 'Cetak Per Bimbingan', icon: UserCheck },
                  ] as const
                ).map((sc) => {
                  const Icon = sc.icon;
                  const active = rekapScope === sc.id;
                  return (
                    <button
                      key={sc.id}
                      type="button"
                      onClick={() => setRekapScope(sc.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#0F4C81] text-white border-[#0F4C81]'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span>{sc.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Filter & Selector Area */}
          {isRekapGroup ? (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
              {rekapScope === 'dudi' && (
                <div className="md:col-span-6">
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Pilih Tempat PKL (DUDI)
                  </label>
                  <select
                    value={filterDudi}
                    onChange={(e) => setFilterDudi(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg font-medium"
                  >
                    <option value="">Semua DUDI ({programBundles.length} siswa)</option>
                    {dudiOptions.map((d) => (
                      <option key={d.nama} value={d.nama}>
                        {d.nama} ({d.count} siswa)
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {rekapScope === 'kelas' && (
                <div className="md:col-span-6">
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Pilih Kelas
                  </label>
                  <select
                    value={filterKelas}
                    onChange={(e) => setFilterKelas(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg font-medium"
                  >
                    <option value="">Semua Kelas ({programBundles.length} siswa)</option>
                    {kelasOptions.map((k) => (
                      <option key={k.nama} value={k.nama}>
                        {k.nama} ({k.count} siswa)
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {rekapScope === 'bimbingan' && (
                <div className="md:col-span-6">
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Pilih Guru Pembimbing
                  </label>
                  <select
                    value={filterGuruId}
                    onChange={(e) => setFilterGuruId(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg font-medium"
                  >
                    <option value="">Semua Bimbingan ({programBundles.length} siswa)</option>
                    {guruOptions.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.nama} ({g.count} siswa)
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="md:col-span-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="text-xs text-slate-600">
                  Menampilkan <strong>{bundles.length} Raport PKL</strong>{' '}
                  {rekapScope === 'dudi' && filterDudi
                    ? `untuk DUDI ${filterDudi}`
                    : rekapScope === 'kelas' && filterKelas
                      ? `untuk kelas ${filterKelas}`
                      : rekapScope === 'bimbingan' && selectedGuruLabel
                        ? `bimbingan ${selectedGuruLabel}`
                        : '(semua siswa)'}
                  , otomatis pisah halaman Legal.
                  {aiBatchProgress && (
                    <span className="block text-[#0F4C81] font-medium mt-0.5">
                      {aiBatchProgress}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  disabled={aiBatchLoading || bundles.length === 0}
                  onClick={handleGenerateMassalCatatan}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#0F4C81] bg-sky-50 border border-sky-200 hover:bg-sky-100 disabled:opacity-60 rounded-lg whitespace-nowrap shrink-0"
                >
                  {aiBatchLoading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  <span>{aiBatchLoading ? 'Menyusun...' : 'Generate Catatan AI'}</span>
                </button>
              </div>
            </div>
          ) : isMassal ? (
            <div className="space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Filter DUDI
                  </label>
                  <select
                    value={filterDudi}
                    onChange={(e) => setFilterDudi(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                  >
                    <option value="">Semua DUDI</option>
                    {dudiOptions.map((d) => (
                      <option key={d.nama} value={d.nama}>
                        {d.nama} ({d.count})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Filter Kelas
                  </label>
                  <select
                    value={filterKelas}
                    onChange={(e) => setFilterKelas(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                  >
                    <option value="">Semua Kelas</option>
                    {kelasOptions.map((k) => (
                      <option key={k.nama} value={k.nama}>
                        {k.nama} ({k.count})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Filter Guru Pembimbing
                  </label>
                  <select
                    value={filterGuruId}
                    onChange={(e) => setFilterGuruId(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                  >
                    <option value="">Semua Bimbingan</option>
                    {guruOptions.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.nama} ({g.count})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="text-xs text-slate-600">
                  Cetak massal akan menampilkan <strong>{bundles.length} peserta didik</strong>{' '}
                  secara berurutan (<span className="font-mono">page-break</span> otomatis).
                  {aiBatchProgress && (
                    <span className="block text-[#0F4C81] font-medium mt-0.5">
                      {aiBatchProgress}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  disabled={aiBatchLoading || bundles.length === 0}
                  onClick={handleGenerateMassalCatatan}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0F4C81] bg-sky-50 border border-sky-200 hover:bg-sky-100 disabled:opacity-60 rounded-lg whitespace-nowrap self-start sm:self-auto"
                >
                  {aiBatchLoading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  <span>{aiBatchLoading ? 'Menyusun...' : 'Generate Catatan AI Massal'}</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
              <div className="md:col-span-4">
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Filter Kelas
                </label>
                <select
                  value={filterKelas}
                  onChange={(e) => setFilterKelas(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                >
                  <option value="">Semua Kelas ({programBundles.length} siswa)</option>
                  {kelasOptions.map((k) => (
                    <option key={k.nama} value={k.nama}>
                      {k.nama} ({k.count} siswa)
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-8">
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Pilih Peserta Didik
                </label>
                <select
                  value={selectedPenId}
                  onChange={(e) => setSelectedPenId(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg font-medium"
                >
                  {bundles.map((b) => (
                    <option key={b.penempatan.id} value={b.penempatan.id}>
                      {b.rekap.lengkap ? '[Lengkap] ' : '[DRAFT] '}
                      {b.siswa.nama} — {b.siswa.kelas} ({b.dudika.nama_tempat})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {/* Input NIP Instruktur DUDI (Jika ada) untuk Guru / Kaprog / Admin */}
          {!isMultiPreview && activeBundle && session.user.peran !== 'siswa' && (
            <form
              onSubmit={handleSaveInstrukturNip}
              className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg flex flex-col lg:flex-row lg:items-end justify-between gap-3"
            >
              <div className="flex-1 min-w-0">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  NIP Instruktur DUDI (Jika ada)
                </label>
                <p className="text-[11px] text-slate-500 mb-2">
                  Instruktur:{' '}
                  <span className="font-semibold text-slate-800">
                    {activeBundle.dudika.instruktur_nama || 'Belum diisi'}
                  </span>{' '}
                  · {activeBundle.dudika.nama_tempat} (otomatis tersimpan ke Panel Admin &amp; Raport)
                </p>
                <input
                  type="text"
                  value={nipInstrukturInput}
                  onChange={(e) => setNipInstrukturInput(e.target.value)}
                  placeholder="Kosongkan jika instruktur tidak memiliki NIP"
                  className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/25 focus:border-[#0F4C81]"
                />
              </div>
              <button
                type="submit"
                disabled={savingInstrukturNip}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0F4C81] hover:bg-[#0B3B66] disabled:opacity-60 rounded-lg whitespace-nowrap shrink-0 h-[38px]"
              >
                {savingInstrukturNip ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                <span>{savingInstrukturNip ? 'Menyimpan...' : 'Simpan NIP Instruktur'}</span>
              </button>
            </form>
          )}

          {/* Missing component warning with direct input links (Section 8.5) */}
          {!isMultiPreview && activeBundle && !activeBundle.rekap.lengkap && (
            <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 text-xs text-amber-950">
                <AlertTriangle className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
                <div>
                  <p className="font-semibold">
                    Dokumen bertanda watermark DRAFT karena komponen nilai belum lengkap:{' '}
                    {activeBundle.rekap.kurang.join(', ')}.
                  </p>
                  <p className="mt-0.5 text-amber-800">
                    Lengkapi seluruh komponen Nilai A, B, dan C agar Raport PKL dapat dicetak final
                    tanpa watermark DRAFT.
                  </p>
                </div>
              </div>
              {session.user.peran !== 'siswa' && (
                <div className="flex items-center gap-1.5 shrink-0">
                  {activeBundle.rekap.kurang.map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() =>
                        onNavigate('nilai', {
                          penempatanId: activeBundle.penempatan.id,
                          tabNilai: k,
                        })
                      }
                      className="px-2.5 py-1.5 text-xs font-semibold text-amber-950 bg-white border border-amber-300 hover:bg-amber-100 rounded-md whitespace-nowrap"
                    >
                      Input Nilai {k}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Bar Catatan AI Otomatis & Kunci Final saat nilai lengkap */}
          {!isMultiPreview && activeBundle && activeBundle.rekap.lengkap && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-emerald-900">
              <span>
                {aiLoadingKey === getBundleAiKey(activeBundle)
                  ? 'Sedang menyusun Catatan Raport AI otomatis berdasarkan nilai dan rangkuman deskripsi...'
                  : 'Seluruh nilai A, B, dan C lengkap — Catatan Raport otomatis dirangkum AI sesuai nilai & deskripsi.'}
              </span>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {(docMode === 'rekap' || docMode === 'paket') && (
                  <button
                    type="button"
                    disabled={aiLoadingKey === getBundleAiKey(activeBundle)}
                    onClick={handleRegenerateActiveCatatan}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 font-semibold bg-white border border-sky-300 text-[#0F4C81] hover:bg-sky-50 disabled:opacity-60 rounded-md whitespace-nowrap"
                  >
                    {aiLoadingKey === getBundleAiKey(activeBundle) ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" />
                    )}
                    <span>Generate Ulang Catatan AI</span>
                  </button>
                )}
                {!activeBundle.rekap.all_locked &&
                  (session.user.peran === 'admin' || session.user.peran === 'guru') && (
                    <button
                      type="button"
                      disabled={locking}
                      onClick={handleLockAllForStudent}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 font-semibold bg-white border border-emerald-300 text-emerald-900 hover:bg-emerald-100 rounded-md whitespace-nowrap"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      <span>Kunci Final Nilai A, B, C</span>
                    </button>
                  )}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Legal Document Stage (Printable & PDF Export Container) */}
      <div
        ref={printContainerRef}
        className="print-only-container bg-slate-200/70 border border-slate-300 rounded-xl p-4 sm:p-6 overflow-x-auto"
      >
        {bundles.length === 0 ? (
          <div className="bg-white rounded-lg p-12 text-center text-sm text-slate-500">
            Belum ada data peserta didik yang siap dicetak pada filter ini.
          </div>
        ) : (
          <div className="space-y-6 print:space-y-0">
            {docMode === 'rekap' && rekapScope === 'siswa' && activeBundle && (
              <DokumenRekapAkhir
                bundle={activeBundle}
                aiCatatan={aiCatatanMap[getBundleAiKey(activeBundle)]}
                aiCatatanLoading={aiLoadingKey === getBundleAiKey(activeBundle)}
              />
            )}
            {docMode === 'rekap' &&
              rekapScope !== 'siswa' &&
              bundles.map((b) => (
                <DokumenRekapAkhir
                  key={b.penempatan.id}
                  bundle={b}
                  aiCatatan={aiCatatanMap[getBundleAiKey(b)]}
                  aiCatatanLoading={aiLoadingKey === getBundleAiKey(b)}
                />
              ))}
            {docMode === 'A' && activeBundle && <DokumenNilaiA bundle={activeBundle} />}
            {docMode === 'B' && activeBundle && <DokumenNilaiB bundle={activeBundle} />}
            {docMode === 'C' && activeBundle && <DokumenNilaiC bundle={activeBundle} />}
            {docMode === 'paket' && activeBundle && (
              <>
                <DokumenRekapAkhir
                  bundle={activeBundle}
                  aiCatatan={aiCatatanMap[getBundleAiKey(activeBundle)]}
                  aiCatatanLoading={aiLoadingKey === getBundleAiKey(activeBundle)}
                />
                <DokumenNilaiA bundle={activeBundle} />
                <DokumenNilaiB bundle={activeBundle} />
                <DokumenNilaiC bundle={activeBundle} />
              </>
            )}
            {docMode === 'massal_rekap' &&
              bundles.map((b) => (
                <DokumenRekapAkhir
                  key={b.penempatan.id}
                  bundle={b}
                  aiCatatan={aiCatatanMap[getBundleAiKey(b)]}
                  aiCatatanLoading={aiLoadingKey === getBundleAiKey(b)}
                />
              ))}
            {docMode === 'massal_paket' &&
              bundles.map((b) => (
                <React.Fragment key={b.penempatan.id}>
                  <DokumenRekapAkhir
                    bundle={b}
                    aiCatatan={aiCatatanMap[getBundleAiKey(b)]}
                    aiCatatanLoading={aiLoadingKey === getBundleAiKey(b)}
                  />
                  <DokumenNilaiA bundle={b} />
                  <DokumenNilaiB bundle={b} />
                  <DokumenNilaiC bundle={b} />
                </React.Fragment>
              ))}
          </div>
        )}
      </div>
    </div>
  );
};
