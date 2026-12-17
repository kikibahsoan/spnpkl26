import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpenCheck,
  Building2,
  CheckCircle2,
  FileStack,
  FileText,
  Loader2,
  Printer,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { AuthSession, FullAppData, RaportBundle } from '../types/pkl';
import { callApi } from '../services/api';
import {
  getERaportAssignmentForGuru,
  normalizeDudiBaseName,
} from '../data/dkvData';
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
    // ignore storage quota errors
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

interface GuruERaportViewProps {
  data: FullAppData;
  session: AuthSession;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

export const GuruERaportView: React.FC<GuruERaportViewProps> = ({
  data,
  session,
  onNotify,
}) => {
  const assignment = useMemo(
    () => getERaportAssignmentForGuru(session.user.guru_id, session.user.nama),
    [session.user.guru_id, session.user.nama]
  );

  const assignedDudis = useMemo(() => assignment?.dudi_list || [], [assignment]);

  const [eRaportData, setERaportData] = useState<FullAppData | null>(null);
  const [loadingERaport, setLoadingERaport] = useState(true);
  const [needsServerUpdate, setNeedsServerUpdate] = useState(false);

  const [selectedDudi, setSelectedDudi] = useState<string>(() => assignedDudis[0] || '');
  const [selectedPenId, setSelectedPenId] = useState<string>(''); // '' = semua siswa di DUDI terpilih
  const [docMode, setDocMode] = useState<'rekap' | 'paket'>('rekap');

  const [aiCatatanMap, setAiCatatanMap] = useState<Record<string, string>>(() =>
    loadCachedAiCatatan()
  );
  const [aiLoadingKey, setAiLoadingKey] = useState<string | null>(null);
  const [aiBatchLoading, setAiBatchLoading] = useState(false);
  const [aiBatchProgress, setAiBatchProgress] = useState('');

  const [exportingPdf, setExportingPdf] = useState(false);
  const [pdfProgress, setPdfProgress] = useState('');
  const [pendingQuickPrintDudi, setPendingQuickPrintDudi] = useState<string | null>(null);
  const printContainerRef = useRef<HTMLDivElement | null>(null);

  const fetchERaportData = useCallback(async () => {
    setLoadingERaport(true);
    const res = await callApi<FullAppData>('getERaportData', {}, session.token);
    setLoadingERaport(false);
    if (res.ok && res.data) {
      setERaportData(res.data);
      setNeedsServerUpdate(false);
    } else {
      setERaportData(null);
      if (res.message?.toLowerCase().includes('tidak dikenal')) {
        setNeedsServerUpdate(true);
      }
    }
  }, [session.token]);

  useEffect(() => {
    void fetchERaportData();
  }, [fetchERaportData]);

  useEffect(() => {
    if (assignedDudis.length > 0 && !assignedDudis.includes(selectedDudi)) {
      setSelectedDudi(assignedDudis[0]);
    }
  }, [assignedDudis, selectedDudi]);

  const effectiveData = eRaportData || data;

  // Semua bundle siswa pada seluruh DUDI yang menjadi tanggung jawab Guru e-Raport ini
  const allAssignedBundles = useMemo<RaportBundle[]>(() => {
    const assignedNormSet = new Set(assignedDudis.map(normalizeDudiBaseName));
    if (assignedNormSet.size === 0) return [];

    return effectiveData.penempatans
      .map((p) => {
        const siswa = effectiveData.siswas.find((s) => s.id === p.siswa_id);
        const dudika = effectiveData.dudikas.find((d) => d.id === p.dudika_id);
        const guru = effectiveData.gurus.find((g) => g.id === p.guru_id) || null;
        const program = effectiveData.programs.find((pr) => pr.kode === siswa?.program_kode);
        const rekap = effectiveData.rekaps.find((r) => r.penempatan_id === p.id);
        if (!siswa || !siswa.aktif || !dudika || !program || !rekap) return null;
        if (!assignedNormSet.has(normalizeDudiBaseName(dudika.nama_tempat))) return null;

        const tps = effectiveData.tps
          .filter((t) => t.program_kode === siswa.program_kode)
          .sort((a, b) => a.urutan - b.urutan);
        const nilaiA = effectiveData.nilaiA.find((n) => n.penempatan_id === p.id) || null;
        const nilaiB = effectiveData.nilaiB.find((n) => n.penempatan_id === p.id) || null;
        const nilaiC = effectiveData.nilaiC.find((n) => n.penempatan_id === p.id) || null;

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
          setting: effectiveData.setting,
        } as RaportBundle;
      })
      .filter((x): x is RaportBundle => x !== null)
      .sort((a, b) => {
        const dudiCmp = normalizeDudiBaseName(a.dudika.nama_tempat).localeCompare(
          normalizeDudiBaseName(b.dudika.nama_tempat)
        );
        if (dudiCmp !== 0) return dudiCmp;
        return a.siswa.nama.localeCompare(b.siswa.nama);
      });
  }, [effectiveData, assignedDudis]);

  // Statistik per DUDI yang ditugaskan
  const dudiCards = useMemo(() => {
    return assignedDudis.map((dudiName) => {
      const normTarget = normalizeDudiBaseName(dudiName);
      const list = allAssignedBundles.filter(
        (b) => normalizeDudiBaseName(b.dudika.nama_tempat) === normTarget
      );
      const lengkapCount = list.filter((b) => b.rekap.lengkap).length;
      const belumSamaSekali = list.filter(
        (b) => b.rekap.A_rata === null && b.rekap.B_rata === null && b.rekap.C_rata === null
      ).length;
      return {
        dudiName,
        bundles: list,
        total: list.length,
        lengkapCount,
        belumSamaSekali,
      };
    });
  }, [assignedDudis, allAssignedBundles]);

  // Bundle siswa untuk DUDI yang sedang dipilih
  const selectedDudiBundles = useMemo(() => {
    if (!selectedDudi) return allAssignedBundles;
    const norm = normalizeDudiBaseName(selectedDudi);
    return allAssignedBundles.filter(
      (b) => normalizeDudiBaseName(b.dudika.nama_tempat) === norm
    );
  }, [allAssignedBundles, selectedDudi]);

  // Reset pilihan 1 siswa jika berpindah DUDI
  useEffect(() => {
    setSelectedPenId('');
  }, [selectedDudi]);

  // Bundle yang akan dicetak / dipratinjau
  const printBundles = useMemo(() => {
    if (!selectedPenId) return selectedDudiBundles;
    const found = selectedDudiBundles.find((b) => b.penempatan.id === selectedPenId);
    return found ? [found] : selectedDudiBundles;
  }, [selectedDudiBundles, selectedPenId]);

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

  const handleGenerateBatchAi = async () => {
    const targets = printBundles.filter(
      (b) => b.rekap.lengkap && !aiCatatanMap[getBundleAiKey(b)]
    );
    if (targets.length === 0) {
      onNotify('info', 'Seluruh siswa dengan nilai lengkap pada pilihan ini sudah memiliki Catatan AI.');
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

  const runDownloadLegalPdf = useCallback(
    async (labelDudi: string, targetBundles: RaportBundle[]) => {
      if (!printContainerRef.current || targetBundles.length === 0 || exportingPdf) return;
      setExportingPdf(true);
      setPdfProgress('Menyiapkan PDF Legal...');
      try {
        const suffix =
          targetBundles.length === 1 && selectedPenId
            ? targetBundles[0].siswa.nama
            : labelDudi || 'DUDI';
        const prefix = docMode === 'paket' ? 'Paket_eRaport_PKL' : 'Raport_eRaport_PKL';
        const filename = `${prefix}_${suffix}_Legal.pdf`;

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
          `PDF ukuran Legal untuk ${suffix} (${totalPages} halaman) berhasil diunduh.`
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Gagal membuat berkas PDF Legal.';
        onNotify('error', msg);
      } finally {
        setExportingPdf(false);
        setPdfProgress('');
      }
    },
    [docMode, exportingPdf, onNotify, selectedPenId]
  );

  // Trigger otomatis saat tombol "Cetak PDF" langsung pada kartu DUDI diklik
  useEffect(() => {
    if (!pendingQuickPrintDudi) return;
    if (selectedDudi !== pendingQuickPrintDudi || selectedPenId !== '') return;
    const timer = window.setTimeout(() => {
      const target = pendingQuickPrintDudi;
      setPendingQuickPrintDudi(null);
      void runDownloadLegalPdf(target, selectedDudiBundles);
    }, 150);
    return () => window.clearTimeout(timer);
  }, [pendingQuickPrintDudi, selectedDudi, selectedPenId, selectedDudiBundles, runDownloadLegalPdf]);

  const handleQuickPrintDudi = (dudiName: string) => {
    if (exportingPdf) return;
    if (selectedDudi === dudiName && selectedPenId === '') {
      void runDownloadLegalPdf(dudiName, selectedDudiBundles);
      return;
    }
    setSelectedDudi(dudiName);
    setSelectedPenId('');
    setPendingQuickPrintDudi(dudiName);
  };

  if (!assignment || assignedDudis.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-2">
        <BookOpenCheck className="w-8 h-8 text-slate-400 mx-auto" />
        <h2 className="text-base font-bold text-slate-900">
          Tidak Ada Penugasan Guru e-Raport
        </h2>
        <p className="text-sm text-slate-600 max-w-md mx-auto">
          Akun Guru Anda tidak terdaftar pada pembagian DUDI halaman Guru e-Raport saat ini.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header & Controls (No Print) */}
      <div className="no-print space-y-4">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F4C81] mb-1">
              <BookOpenCheck className="w-4 h-4" />
              <span>Khusus Akun Guru e-Raport · DKV</span>
            </div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              Guru e-Raport — Cetak Siswa Per DUDI
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Guru e-Raport:{' '}
              <span className="font-semibold text-slate-900">{session.user.nama}</span> ·{' '}
              {assignedDudis.length} DUDI penugasan ({allAssignedBundles.length} peserta didik
              aktif).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
            <button
              type="button"
              onClick={() => void fetchERaportData()}
              disabled={loadingERaport}
              className="inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingERaport ? 'animate-spin' : ''}`} />
              <span>Muat Ulang</span>
            </button>
            <button
              type="button"
              onClick={() => void runDownloadLegalPdf(selectedDudi, printBundles)}
              disabled={printBundles.length === 0 || exportingPdf}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#0F4C81] hover:bg-[#0B3B66] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
            >
              {exportingPdf ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Printer className="w-4 h-4" />
              )}
              <span>
                {exportingPdf
                  ? pdfProgress || 'Menyiapkan PDF Legal...'
                  : selectedPenId
                    ? `Cetak PDF Legal (1 Siswa)`
                    : `Cetak PDF Legal — ${selectedDudi} (${printBundles.length} Siswa)`}
              </span>
            </button>
          </div>
        </div>

        {/* Info jika GAS belum di-deploy ulang */}
        {needsServerUpdate && (
          <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-2.5 text-xs text-amber-950">
            <AlertCircle className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
            <div>
              <p className="font-semibold">
                Server Google Apps Script belum diperbarui untuk lintas guru pembimbing.
              </p>
              <p className="mt-0.5 text-amber-800">
                Saat ini hanya menampilkan siswa bimbingan Anda pada DUDI penugasan. Agar seluruh
                siswa lintas pembimbing di DUDI e-Raport Anda tampil lengkap, minta Admin menyalin
                &amp; deploy ulang <strong>Code.gs terbaru</strong> dari menu Pengaturan.
              </p>
            </div>
          </div>
        )}

        {/* Kartu Daftar DUDI Penugasan Guru e-Raport */}
        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {dudiCards.map((card) => {
            const isSelected = selectedDudi === card.dudiName;
            return (
              <div
                key={card.dudiName}
                onClick={() => {
                  setSelectedDudi(card.dudiName);
                  setSelectedPenId('');
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedDudi(card.dudiName);
                    setSelectedPenId('');
                  }
                }}
                className={`p-4 rounded-xl border transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                  isSelected
                    ? 'bg-sky-50/70 border-[#0F4C81] ring-1 ring-[#0F4C81]'
                    : 'bg-white border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0F4C81]">
                      <Building2 className="w-3.5 h-3.5 shrink-0" />
                      <span>Tempat PKL / DUDI</span>
                    </div>
                    <h2 className="text-sm font-bold text-slate-900 mt-0.5 leading-snug">
                      {card.dudiName}
                    </h2>
                  </div>
                  <span className="px-2 py-0.5 text-xs font-bold bg-slate-100 text-slate-800 rounded-md shrink-0 tabular-nums">
                    {card.total} Siswa
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/70">
                  <div className="text-xs text-slate-600 tabular-nums">
                    <span className="font-semibold text-emerald-700">
                      {card.lengkapCount}/{card.total}
                    </span>{' '}
                    nilai lengkap
                  </div>
                  <button
                    type="button"
                    disabled={card.total === 0 || exportingPdf}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleQuickPrintDudi(card.dudiName);
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-white bg-[#0F4C81] hover:bg-[#0B3B66] disabled:opacity-50 rounded-md transition-colors whitespace-nowrap"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Cetak PDF</span>
                  </button>
                </div>
              </div>
            );
          })}
        </section>

        {/* Tabel Siswa e-Raport Pada DUDI Terpilih */}
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3.5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Daftar Peserta Didik — {selectedDudi}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Menampilkan seluruh siswa yang ditempatkan di {selectedDudi} beserta status
                kelengkapan nilainya.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => setDocMode('rekap')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                    docMode === 'rekap'
                      ? 'bg-white text-[#0F4C81] shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Raport PKL</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDocMode('paket')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                    docMode === 'paket'
                      ? 'bg-white text-[#0F4C81] shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <FileStack className="w-3.5 h-3.5" />
                  <span>Paket 4 Dok</span>
                </button>
              </div>

              <button
                type="button"
                disabled={aiBatchLoading || printBundles.length === 0}
                onClick={handleGenerateBatchAi}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0F4C81] bg-sky-50 border border-sky-200 hover:bg-sky-100 disabled:opacity-60 rounded-lg whitespace-nowrap"
              >
                {aiBatchLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                <span>{aiBatchLoading ? 'Menyusun AI...' : 'Generate Catatan AI'}</span>
              </button>
            </div>
          </div>

          {aiBatchProgress && (
            <div className="px-4 py-2 bg-sky-50 border-b border-sky-100 text-xs text-[#0F4C81] font-medium">
              {aiBatchProgress}
            </div>
          )}

          {loadingERaport && allAssignedBundles.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-[#0F4C81]" />
              <span>Memuat daftar siswa Guru e-Raport...</span>
            </div>
          ) : selectedDudiBundles.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Belum ada data siswa aktif pada DUDI {selectedDudi}.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                    <th className="px-3 py-2.5 w-10 text-center">No</th>
                    <th className="px-3 py-2.5">NISN</th>
                    <th className="px-3 py-2.5">Nama Peserta Didik</th>
                    <th className="px-3 py-2.5">Kelas</th>
                    <th className="px-3 py-2.5">Tempat PKL</th>
                    <th className="px-3 py-2.5">Guru Pembimbing</th>
                    <th className="px-3 py-2.5 text-center">Status Nilai</th>
                    <th className="px-3 py-2.5 text-center">Nilai Akhir</th>
                    <th className="px-3 py-2.5 text-right">Pratinjau</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {selectedDudiBundles.map((b, idx) => {
                    const noNilai =
                      b.rekap.A_rata === null &&
                      b.rekap.B_rata === null &&
                      b.rekap.C_rata === null;
                    const rowTint = b.rekap.lengkap
                      ? 'bg-white'
                      : noNilai
                        ? 'bg-rose-50/60'
                        : 'bg-amber-50/60';
                    const isFocused = selectedPenId === b.penempatan.id;
                    return (
                      <tr
                        key={b.penempatan.id}
                        className={`${rowTint} ${isFocused ? 'ring-1 ring-inset ring-[#0F4C81]' : ''}`}
                      >
                        <td className="px-3 py-2.5 text-center font-mono text-slate-500">
                          {idx + 1}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-slate-700 whitespace-nowrap">
                          {b.siswa.nisn}
                        </td>
                        <td className="px-3 py-2.5 font-semibold text-slate-900">
                          {b.siswa.nama}
                        </td>
                        <td className="px-3 py-2.5 text-slate-700 whitespace-nowrap">
                          {b.siswa.kelas}
                        </td>
                        <td className="px-3 py-2.5 text-slate-700">{b.dudika.nama_tempat}</td>
                        <td className="px-3 py-2.5 text-slate-700">
                          {b.guru?.nama || '-'}
                        </td>
                        <td className="px-3 py-2.5 text-center whitespace-nowrap">
                          {b.rekap.lengkap ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold bg-emerald-100 text-emerald-800 rounded">
                              <CheckCircle2 className="w-3 h-3" />
                              Lengkap
                            </span>
                          ) : noNilai ? (
                            <span className="inline-block px-2 py-0.5 text-[11px] font-semibold bg-rose-100 text-rose-800 rounded">
                              Belum Ada Nilai
                            </span>
                          ) : (
                            <span className="inline-block px-2 py-0.5 text-[11px] font-semibold bg-amber-100 text-amber-900 rounded">
                              Kurang {b.rekap.kurang.join(', ')}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-center font-mono font-bold text-slate-900 tabular-nums">
                          {b.rekap.nilai_akhir !== null ? roundDisplay(b.rekap.nilai_akhir) : '-'}
                        </td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedPenId((prev) =>
                                prev === b.penempatan.id ? '' : b.penempatan.id
                              )
                            }
                            className={`px-2.5 py-1 text-[11px] font-semibold rounded border transition-colors ${
                              isFocused
                                ? 'bg-[#0F4C81] text-white border-[#0F4C81]'
                                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                            }`}
                          >
                            {isFocused ? 'Tampilkan Semua' : '1 Siswa Ini'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Legend & Filter Reset Bar */}
          <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-amber-200 border border-amber-300" />
                Baris kuning = nilai belum lengkap
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-rose-200 border border-rose-300" />
                Baris merah muda = belum ada nilai sama sekali
              </span>
            </div>
            {selectedPenId && (
              <button
                type="button"
                onClick={() => setSelectedPenId('')}
                className="text-xs font-semibold text-[#0F4C81] hover:underline"
              >
                Tampilkan kembali seluruh {selectedDudiBundles.length} siswa di {selectedDudi}
              </button>
            )}
          </div>
        </section>
      </div>

      {/* Legal-Size Document Preview & PDF Export Container */}
      <div
        ref={printContainerRef}
        className="print-only-container bg-slate-200/70 border border-slate-300 rounded-xl p-4 sm:p-6 overflow-x-auto"
      >
        {printBundles.length === 0 ? (
          <div className="bg-white rounded-lg p-12 text-center text-sm text-slate-500">
            Belum ada lembar Raport PKL yang siap dicetak pada DUDI {selectedDudi}.
          </div>
        ) : (
          <div className="space-y-6 print:space-y-0">
            {printBundles.map((b) =>
              docMode === 'paket' ? (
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
              ) : (
                <DokumenRekapAkhir
                  key={b.penempatan.id}
                  bundle={b}
                  aiCatatan={aiCatatanMap[getBundleAiKey(b)]}
                  aiCatatanLoading={aiLoadingKey === getBundleAiKey(b)}
                />
              )
            )}
          </div>
        )}
      </div>
    </div>
  );
};
