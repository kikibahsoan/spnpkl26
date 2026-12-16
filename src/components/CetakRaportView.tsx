import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  FileStack,
  FileText,
  Loader2,
  Lock,
  Printer,
  Save,
  Users,
} from 'lucide-react';
import { AuthSession, FullAppData, NavSection, RaportBundle } from '../types/pkl';
import { callApi } from '../services/api';
import {
  DokumenNilaiA,
  DokumenNilaiB,
  DokumenNilaiC,
  DokumenRekapAkhir,
} from './OfficialDocuments';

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
  const [filterKelas, setFilterKelas] = useState('');
  const [selectedPenId, setSelectedPenId] = useState(initialPenempatanId || '');
  const [locking, setLocking] = useState(false);
  const [nipInstrukturInput, setNipInstrukturInput] = useState('');
  const [savingInstrukturNip, setSavingInstrukturNip] = useState(false);

  useEffect(() => {
    if (initialPenempatanId) setSelectedPenId(initialPenempatanId);
  }, [initialPenempatanId]);

  useEffect(() => {
    if (initialDocMode === 'massal') setDocMode('massal_rekap');
    else if (initialDocMode === 'paket') setDocMode('paket');
    else if (initialDocMode === 'rekap') setDocMode('rekap');
  }, [initialDocMode]);

  const bundles = useMemo<RaportBundle[]>(() => {
    return data.penempatans
      .map((p) => {
        const siswa = data.siswas.find((s) => s.id === p.siswa_id);
        const dudika = data.dudikas.find((d) => d.id === p.dudika_id);
        const guru = data.gurus.find((g) => g.id === p.guru_id) || null;
        const program = data.programs.find((pr) => pr.kode === siswa?.program_kode);
        const rekap = data.rekaps.find((r) => r.penempatan_id === p.id);
        if (!siswa || !siswa.aktif || !dudika || !program || !rekap) return null;
        if (selectedProgram && siswa.program_kode !== selectedProgram) return null;
        if (filterKelas && siswa.kelas !== filterKelas) return null;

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
  }, [data, selectedProgram, filterKelas]);

  const kelasOptions = useMemo(() => {
    const s = new Set<string>();
    data.siswas.forEach((x) => {
      if (x.aktif && (!selectedProgram || x.program_kode === selectedProgram)) s.add(x.kelas);
    });
    return Array.from(s).sort();
  }, [data.siswas, selectedProgram]);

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
              Pratinjau kertas A4 portrait (Times New Roman 12pt) sesuai format resmi SMK Negeri 2
              Gorontalo.
            </p>
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            disabled={bundles.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#0F4C81] hover:bg-[#0B3B66] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap self-start md:self-auto"
          >
            <Printer className="w-4 h-4" />
            <span>
              {docMode === 'massal_rekap'
                ? `Cetak Raport Massal (${bundles.length} Siswa)`
                : docMode === 'massal_paket'
                  ? `Cetak Paket Massal (${bundles.length} Siswa × 4 Hal)`
                  : docMode === 'paket'
                    ? 'Cetak Paket Lengkap (4 Dokumen)'
                    : 'Cetak / Simpan PDF (A4)'}
            </span>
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
                <option value="">Semua Kelas ({bundles.length} siswa)</option>
                {kelasOptions.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            </div>

            {!isMassal && (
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
            )}

            {isMassal && (
              <div className="md:col-span-8 text-xs text-slate-600 pt-4">
                Cetak massal akan menampilkan <strong>{bundles.length} peserta didik</strong> secara
                berurutan, masing-masing mulai pada halaman A4 baru (
                <span className="font-mono">page-break</span> otomatis).
              </div>
            )}
          </div>

          {/* Input NIP Instruktur DUDI (Jika ada) untuk Guru / Kaprog / Admin */}
          {!isMassal && activeBundle && session.user.peran !== 'siswa' && (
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
          {!isMassal && activeBundle && !activeBundle.rekap.lengkap && (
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

          {/* Optional Lock Final CTA when complete & not locked yet */}
          {!isMassal &&
            activeBundle &&
            activeBundle.rekap.lengkap &&
            !activeBundle.rekap.all_locked &&
            (session.user.peran === 'admin' || session.user.peran === 'guru') && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-emerald-900">
                <span>
                  Seluruh nilai A, B, dan C sudah lengkap dan siap dicetak final tanpa watermark
                  DRAFT.
                </span>
                <button
                  type="button"
                  disabled={locking}
                  onClick={handleLockAllForStudent}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 font-semibold bg-white border border-emerald-300 text-emerald-900 hover:bg-emerald-100 rounded-md whitespace-nowrap self-start sm:self-auto"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>Kunci Final Nilai A, B, C</span>
                </button>
              </div>
            )}
        </section>
      </div>

      {/* A4 Document Stage (Printable Container) */}
      <div className="print-only-container bg-slate-200/70 border border-slate-300 rounded-xl p-4 sm:p-6 overflow-x-auto">
        {bundles.length === 0 ? (
          <div className="bg-white rounded-lg p-12 text-center text-sm text-slate-500">
            Belum ada data peserta didik yang siap dicetak pada filter ini.
          </div>
        ) : (
          <div className="space-y-6 print:space-y-0">
            {docMode === 'rekap' && activeBundle && <DokumenRekapAkhir bundle={activeBundle} />}
            {docMode === 'A' && activeBundle && <DokumenNilaiA bundle={activeBundle} />}
            {docMode === 'B' && activeBundle && <DokumenNilaiB bundle={activeBundle} />}
            {docMode === 'C' && activeBundle && <DokumenNilaiC bundle={activeBundle} />}
            {docMode === 'paket' && activeBundle && (
              <>
                <DokumenRekapAkhir bundle={activeBundle} />
                <DokumenNilaiA bundle={activeBundle} />
                <DokumenNilaiB bundle={activeBundle} />
                <DokumenNilaiC bundle={activeBundle} />
              </>
            )}
            {docMode === 'massal_rekap' &&
              bundles.map((b) => <DokumenRekapAkhir key={b.penempatan.id} bundle={b} />)}
            {docMode === 'massal_paket' &&
              bundles.map((b) => (
                <React.Fragment key={b.penempatan.id}>
                  <DokumenRekapAkhir bundle={b} />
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
