import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  Lock,
  Printer,
  RefreshCw,
  Save,
  Unlock,
} from 'lucide-react';
import { AuthSession, FullAppData, NavSection, NilaiAB, NilaiC } from '../types/pkl';
import { callApi } from '../services/api';
import {
  calcRataNilai,
  DEFAULT_ELEMEN_A,
  DEFAULT_ELEMEN_B,
  DEFAULT_ELEMEN_C,
  formatDateTimeID,
  generateAutoDeskripsi,
  getPredikat,
  isValidScore,
  roundDisplay,
} from '../utils/grading';

interface InputNilaiViewProps {
  data: FullAppData;
  session: AuthSession;
  selectedProgram: string;
  initialPenempatanId?: string;
  initialTab?: 'A' | 'B' | 'C';
  onDataUpdated: (next: FullAppData) => void;
  onNavigate: (section: NavSection, context?: { penempatanId?: string }) => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

interface FormDraft {
  skor_1: string;
  skor_2: string;
  skor_3: string;
  skor_4: string;
  desk_1: string;
  desk_2: string;
  desk_3: string;
  desk_4: string;
  manualDesk: [boolean, boolean, boolean, boolean];
  sakit: string;
  ijin: string;
  alpa: string;
  keterangan: string;
}

const EMPTY_DRAFT: FormDraft = {
  skor_1: '',
  skor_2: '',
  skor_3: '',
  skor_4: '',
  desk_1: '',
  desk_2: '',
  desk_3: '',
  desk_4: '',
  manualDesk: [false, false, false, false],
  sakit: '0',
  ijin: '0',
  alpa: '0',
  keterangan: '',
};

export const InputNilaiView: React.FC<InputNilaiViewProps> = ({
  data,
  session,
  selectedProgram,
  initialPenempatanId,
  initialTab,
  onDataUpdated,
  onNavigate,
  onNotify,
}) => {
  const role = session.user.peran;
  const [tab, setTab] = useState<'A' | 'B' | 'C'>(
    initialTab || (role === 'instruktur' ? 'A' : 'B')
  );
  const [mode, setMode] = useState<'form' | 'grid'>('form');
  const [filterKelas, setFilterKelas] = useState('');
  const [selectedPenId, setSelectedPenId] = useState(initialPenempatanId || '');
  const [draft, setDraft] = useState<FormDraft>(EMPTY_DRAFT);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');

  // Quick spreadsheet grid state: penempatan_id -> [s1, s2, s3, s4]
  const [gridEdits, setGridEdits] = useState<Record<string, [string, string, string, string]>>({});

  useEffect(() => {
    if (initialTab) setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (initialPenempatanId) setSelectedPenId(initialPenempatanId);
  }, [initialPenempatanId]);

  // Scoped placements
  const placementList = useMemo(() => {
    return data.penempatans
      .map((p) => {
        const siswa = data.siswas.find((s) => s.id === p.siswa_id);
        const dudika = data.dudikas.find((d) => d.id === p.dudika_id);
        const guru = data.gurus.find((g) => g.id === p.guru_id);
        const rekap = data.rekaps.find((r) => r.penempatan_id === p.id);
        return { p, siswa, dudika, guru, rekap };
      })
      .filter(({ siswa }) => {
        if (!siswa || !siswa.aktif) return false;
        if (selectedProgram && siswa.program_kode !== selectedProgram) return false;
        if (filterKelas && siswa.kelas !== filterKelas) return false;
        return true;
      })
      .sort((a, b) => (a.siswa?.nama || '').localeCompare(b.siswa?.nama || ''));
  }, [data, selectedProgram, filterKelas]);

  const kelasOptions = useMemo(() => {
    const set = new Set<string>();
    data.siswas.forEach((s) => {
      if (s.aktif && (!selectedProgram || s.program_kode === selectedProgram)) {
        set.add(s.kelas);
      }
    });
    return Array.from(set).sort();
  }, [data.siswas, selectedProgram]);

  // Ensure a valid selected placement
  useEffect(() => {
    if (placementList.length === 0) {
      setSelectedPenId('');
      return;
    }
    if (!placementList.some((item) => item.p.id === selectedPenId)) {
      setSelectedPenId(placementList[0].p.id);
    }
  }, [placementList, selectedPenId]);

  const currentItem = useMemo(
    () => placementList.find((x) => x.p.id === selectedPenId) || null,
    [placementList, selectedPenId]
  );

  // Element labels for current student's program
  const elementLabels = useMemo<[string, string, string, string]>(() => {
    const fallback =
      tab === 'A' ? DEFAULT_ELEMEN_A : tab === 'B' ? DEFAULT_ELEMEN_B : DEFAULT_ELEMEN_C;
    if (!currentItem?.siswa) return fallback;
    const tps = data.tps
      .filter((t) => t.program_kode === currentItem.siswa!.program_kode)
      .sort((a, b) => a.urutan - b.urutan);
    if (tps.length < 4) return fallback;
    return [0, 1, 2, 3].map((i) =>
      tab === 'A'
        ? tps[i].label_elemen_A
        : tab === 'B'
          ? tps[i].label_elemen_B
          : tps[i].label_elemen_C
    ) as [string, string, string, string];
  }, [currentItem, data.tps, tab]);

  const existingRecord = useMemo<NilaiAB | NilaiC | null>(() => {
    if (!selectedPenId) return null;
    if (tab === 'A') return data.nilaiA.find((n) => n.penempatan_id === selectedPenId) || null;
    if (tab === 'B') return data.nilaiB.find((n) => n.penempatan_id === selectedPenId) || null;
    return data.nilaiC.find((n) => n.penempatan_id === selectedPenId) || null;
  }, [data.nilaiA, data.nilaiB, data.nilaiC, selectedPenId, tab]);

  // Load record into form draft when switching student or tab
  useEffect(() => {
    setSavedNotice('');
    if (!existingRecord) {
      setDraft(EMPTY_DRAFT);
      return;
    }
    const recAB = existingRecord as NilaiAB;
    setDraft({
      skor_1: existingRecord.skor_1 !== null ? String(existingRecord.skor_1) : '',
      skor_2: existingRecord.skor_2 !== null ? String(existingRecord.skor_2) : '',
      skor_3: existingRecord.skor_3 !== null ? String(existingRecord.skor_3) : '',
      skor_4: existingRecord.skor_4 !== null ? String(existingRecord.skor_4) : '',
      desk_1: existingRecord.desk_1 || '',
      desk_2: existingRecord.desk_2 || '',
      desk_3: existingRecord.desk_3 || '',
      desk_4: existingRecord.desk_4 || '',
      manualDesk: [
        Boolean(existingRecord.desk_1),
        Boolean(existingRecord.desk_2),
        Boolean(existingRecord.desk_3),
        Boolean(existingRecord.desk_4),
      ],
      sakit: String(recAB.sakit ?? 0),
      ijin: String(recAB.ijin ?? 0),
      alpa: String(recAB.alpa ?? 0),
      keterangan: recAB.keterangan || '',
    });
  }, [existingRecord, selectedPenId, tab]);

  // Check edit permission
  const canEdit = useMemo(() => {
    if (role === 'siswa') return false;
    if (existingRecord?.locked && role !== 'admin') return false;
    if (role === 'admin') return true;
    if (role === 'kaprog') return Boolean(data.setting.kaprog_bisa_edit);
    if (role === 'instruktur') return tab === 'A';
    if (role === 'guru') {
      if (tab === 'A' && data.setting.instruktur_login_aktif) return false;
      return true;
    }
    return false;
  }, [role, existingRecord, data.setting, tab]);

  const readOnlyReason = useMemo(() => {
    if (existingRecord?.locked && role !== 'admin') {
      return 'Nilai ini sudah dikunci. Hubungi Admin untuk membuka kunci.';
    }
    if (role === 'siswa') return 'Mode baca saja untuk Peserta Didik.';
    if (role === 'kaprog' && !data.setting.kaprog_bisa_edit) {
      return 'Kaprog hanya melihat data penilaian (dapat diaktifkan oleh Admin di Pengaturan).';
    }
    if (role === 'guru' && tab === 'A' && data.setting.instruktur_login_aktif) {
      return 'Login Instruktur DUDIKA sedang aktif sehingga Nilai A diisi oleh Instruktur.';
    }
    if (role === 'instruktur' && tab !== 'A') {
      return 'Instruktur DUDIKA hanya dapat mengisi Nilai A (DUDIKA).';
    }
    return '';
  }, [existingRecord, role, data.setting, tab]);

  // Live average & predikat
  const liveRata = useMemo(() => {
    return calcRataNilai(
      draft.skor_1 === '' ? null : Number(draft.skor_1),
      draft.skor_2 === '' ? null : Number(draft.skor_2),
      draft.skor_3 === '' ? null : Number(draft.skor_3),
      draft.skor_4 === '' ? null : Number(draft.skor_4)
    );
  }, [draft.skor_1, draft.skor_2, draft.skor_3, draft.skor_4]);

  const livePredikat = getPredikat(liveRata);

  const handleScoreChange = (idx: 0 | 1 | 2 | 3, value: string) => {
    const scoreKey = `skor_${idx + 1}` as 'skor_1' | 'skor_2' | 'skor_3' | 'skor_4';
    const deskKey = `desk_${idx + 1}` as 'desk_1' | 'desk_2' | 'desk_3' | 'desk_4';

    setDraft((prev) => {
      const next = { ...prev, [scoreKey]: value };
      const num = value === '' ? null : Number(value);
      if (!prev.manualDesk[idx] && isValidScore(num)) {
        next[deskKey] = generateAutoDeskripsi(num, elementLabels[idx], data.setting);
      }
      return next;
    });
  };

  const handleDeskChange = (idx: 0 | 1 | 2 | 3, value: string) => {
    const deskKey = `desk_${idx + 1}` as 'desk_1' | 'desk_2' | 'desk_3' | 'desk_4';
    setDraft((prev) => {
      const manual: [boolean, boolean, boolean, boolean] = [...prev.manualDesk];
      manual[idx] = value.trim().length > 0;
      return { ...prev, [deskKey]: value, manualDesk: manual };
    });
  };

  const regenerateAllDescriptions = () => {
    setDraft((prev) => {
      const scores = [prev.skor_1, prev.skor_2, prev.skor_3, prev.skor_4];
      return {
        ...prev,
        desk_1: isValidScore(scores[0])
          ? generateAutoDeskripsi(Number(scores[0]), elementLabels[0], data.setting)
          : prev.desk_1,
        desk_2: isValidScore(scores[1])
          ? generateAutoDeskripsi(Number(scores[1]), elementLabels[1], data.setting)
          : prev.desk_2,
        desk_3: isValidScore(scores[2])
          ? generateAutoDeskripsi(Number(scores[2]), elementLabels[2], data.setting)
          : prev.desk_3,
        desk_4: isValidScore(scores[3])
          ? generateAutoDeskripsi(Number(scores[3]), elementLabels[3], data.setting)
          : prev.desk_4,
        manualDesk: [false, false, false, false],
      };
    });
    onNotify('info', 'Deskripsi otomatis diperbarui sesuai template.');
  };

  const handleSaveForm = async (goNext: boolean) => {
    if (!selectedPenId) return;
    const rawScores = [draft.skor_1, draft.skor_2, draft.skor_3, draft.skor_4];
    for (let i = 0; i < 4; i++) {
      if (!isValidScore(rawScores[i])) {
        onNotify('error', `Skor elemen ${i + 1} wajib diisi dengan angka antara 0 hingga 100.`);
        return;
      }
    }

    const payload: Record<string, unknown> = {
      penempatan_id: selectedPenId,
      skor_1: Number(draft.skor_1),
      skor_2: Number(draft.skor_2),
      skor_3: Number(draft.skor_3),
      skor_4: Number(draft.skor_4),
      desk_1:
        draft.desk_1.trim() ||
        generateAutoDeskripsi(Number(draft.skor_1), elementLabels[0], data.setting),
      desk_2:
        draft.desk_2.trim() ||
        generateAutoDeskripsi(Number(draft.skor_2), elementLabels[1], data.setting),
      desk_3:
        draft.desk_3.trim() ||
        generateAutoDeskripsi(Number(draft.skor_3), elementLabels[2], data.setting),
      desk_4:
        draft.desk_4.trim() ||
        generateAutoDeskripsi(Number(draft.skor_4), elementLabels[3], data.setting),
    };

    if (tab === 'A' || tab === 'B') {
      payload.sakit = Math.max(0, Number(draft.sakit || 0));
      payload.ijin = Math.max(0, Number(draft.ijin || 0));
      payload.alpa = Math.max(0, Number(draft.alpa || 0));
      payload.keterangan = draft.keterangan.trim();
    }

    setSaving(true);
    const res = await callApi<FullAppData>(`saveNilai${tab}`, payload, session.token);
    setSaving(false);

    if (!res.ok) {
      // Preserve draft data on failure
      onNotify('error', res.message || 'Gagal menyimpan nilai. Data ketikan Anda tetap aman.');
      return;
    }

    if (res.data) onDataUpdated(res.data);
    setSavedNotice(`Tersimpan pada ${new Date().toLocaleTimeString('id-ID')}`);
    onNotify('success', `Nilai ${tab} untuk ${currentItem?.siswa?.nama} berhasil disimpan.`);

    if (goNext) {
      const idx = placementList.findIndex((x) => x.p.id === selectedPenId);
      if (idx >= 0 && idx + 1 < placementList.length) {
        setSelectedPenId(placementList[idx + 1].p.id);
      } else {
        onNotify('info', 'Sudah berada di peserta didik terakhir pada daftar ini.');
      }
    }
  };

  const handleToggleLock = async () => {
    if (!selectedPenId || !existingRecord) return;
    const nextLocked = !existingRecord.locked;
    setSaving(true);
    const res = await callApi<FullAppData>(
      'lockNilai',
      { penempatan_id: selectedPenId, tipe: tab, locked: nextLocked },
      session.token
    );
    setSaving(false);
    if (!res.ok) {
      onNotify('error', res.message || 'Gagal mengubah status kunci nilai.');
      return;
    }
    if (res.data) onDataUpdated(res.data);
    onNotify('success', nextLocked ? `Nilai ${tab} berhasil dikunci.` : `Kunci Nilai ${tab} dibuka.`);
  };

  /* ===== QUICK SPREADSHEET GRID HELPERS ===== */
  const getGridRowScores = (penId: string): [string, string, string, string] => {
    if (gridEdits[penId]) return gridEdits[penId];
    const rec =
      tab === 'A'
        ? data.nilaiA.find((n) => n.penempatan_id === penId)
        : tab === 'B'
          ? data.nilaiB.find((n) => n.penempatan_id === penId)
          : data.nilaiC.find((n) => n.penempatan_id === penId);
    if (!rec) return ['', '', '', ''];
    return [
      rec.skor_1 !== null ? String(rec.skor_1) : '',
      rec.skor_2 !== null ? String(rec.skor_2) : '',
      rec.skor_3 !== null ? String(rec.skor_3) : '',
      rec.skor_4 !== null ? String(rec.skor_4) : '',
    ];
  };

  const handleGridCellChange = (penId: string, colIdx: 0 | 1 | 2 | 3, val: string) => {
    const cur = [...getGridRowScores(penId)] as [string, string, string, string];
    cur[colIdx] = val;
    setGridEdits((prev) => ({ ...prev, [penId]: cur }));
  };

  const handleSaveGridRow = async (penId: string, progKode: string) => {
    const vals = getGridRowScores(penId);
    for (let i = 0; i < 4; i++) {
      if (!isValidScore(vals[i])) {
        onNotify('error', `Skor ${i + 1} harus angka 0–100.`);
        return;
      }
    }
    const progTps = data.tps
      .filter((t) => t.program_kode === progKode)
      .sort((a, b) => a.urutan - b.urutan);
    const getLabel = (i: number) =>
      tab === 'A'
        ? progTps[i]?.label_elemen_A || DEFAULT_ELEMEN_A[i]
        : tab === 'B'
          ? progTps[i]?.label_elemen_B || DEFAULT_ELEMEN_B[i]
          : progTps[i]?.label_elemen_C || DEFAULT_ELEMEN_C[i];

    const existing =
      tab === 'A'
        ? data.nilaiA.find((n) => n.penempatan_id === penId)
        : tab === 'B'
          ? data.nilaiB.find((n) => n.penempatan_id === penId)
          : data.nilaiC.find((n) => n.penempatan_id === penId);

    const payload: Record<string, unknown> = {
      penempatan_id: penId,
      skor_1: Number(vals[0]),
      skor_2: Number(vals[1]),
      skor_3: Number(vals[2]),
      skor_4: Number(vals[3]),
      desk_1: existing?.desk_1 || generateAutoDeskripsi(Number(vals[0]), getLabel(0), data.setting),
      desk_2: existing?.desk_2 || generateAutoDeskripsi(Number(vals[1]), getLabel(1), data.setting),
      desk_3: existing?.desk_3 || generateAutoDeskripsi(Number(vals[2]), getLabel(2), data.setting),
      desk_4: existing?.desk_4 || generateAutoDeskripsi(Number(vals[3]), getLabel(3), data.setting),
    };
    if (tab === 'A' || tab === 'B') {
      const exAB = existing as NilaiAB | undefined;
      payload.sakit = exAB?.sakit ?? 0;
      payload.ijin = exAB?.ijin ?? 0;
      payload.alpa = exAB?.alpa ?? 0;
      payload.keterangan = exAB?.keterangan ?? '';
    }

    setSaving(true);
    const res = await callApi<FullAppData>(`saveNilai${tab}`, payload, session.token);
    setSaving(false);
    if (!res.ok) {
      onNotify('error', res.message || 'Gagal menyimpan baris.');
      return;
    }
    if (res.data) onDataUpdated(res.data);
    setGridEdits((prev) => {
      const next = { ...prev };
      delete next[penId];
      return next;
    });
    onNotify('success', `Nilai ${tab} tersimpan.`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Input Nilai PKL</h1>
          <p className="text-sm text-slate-600 mt-1">
            Input Nilai DUDIKA (A), Observasi (B), dan Presentasi & Analisis Peluang Wirausaha (C).
            Bobot aktif: {data.setting.bobot_A}% A + {data.setting.bobot_B}% B +{' '}
            {data.setting.bobot_C}% C.
          </p>
        </div>

        {/* Mode toggle: Form Detail vs Spreadsheet Tabel Cepat */}
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
          <button
            type="button"
            onClick={() => setMode('form')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              mode === 'form'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Formulir Lengkap</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('grid')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              mode === 'grid'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Tabel Cepat</span>
          </button>
        </div>
      </div>

      {/* Component Tabs: A, B, C */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
          {(
            [
              { id: 'A', label: `Nilai A — DUDIKA (${data.setting.bobot_A}%)` },
              { id: 'B', label: `Nilai B — Observasi (${data.setting.bobot_B}%)` },
              { id: 'C', label: `Nilai C — Presentasi (${data.setting.bobot_C}%)` },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTab(item.id);
                setGridEdits({});
              }}
              className={`px-3.5 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === item.id
                  ? 'bg-white text-[#0F4C81] shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <select
          value={filterKelas}
          onChange={(e) => setFilterKelas(e.target.value)}
          className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-700"
        >
          <option value="">Semua Kelas</option>
          {kelasOptions.map((k) => (
            <option key={k} value={k}>
              {k}
            </option>
          ))}
        </select>
      </div>

      {placementList.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-slate-500 text-sm">
          Belum ada peserta didik yang ditempatkan pada filter ini.
        </div>
      ) : mode === 'form' ? (
        /* ==================== MODE FORMULIR LENGKAP ==================== */
        <div className="space-y-5">
          {/* Student selector bar */}
          <section className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex-1 min-w-0">
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                Pilih Peserta Didik ({placementList.length} siswa)
              </label>
              <select
                value={selectedPenId}
                onChange={(e) => setSelectedPenId(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm font-medium bg-white border border-slate-300 rounded-lg text-slate-900"
              >
                {placementList.map(({ p, siswa, dudika, rekap }) => {
                  const done =
                    (tab === 'A' && rekap?.A_rata !== null) ||
                    (tab === 'B' && rekap?.B_rata !== null) ||
                    (tab === 'C' && rekap?.C_rata !== null);
                  return (
                    <option key={p.id} value={p.id}>
                      {done ? '[Sudah] ' : '[Belum] '}
                      {siswa?.nama} — {siswa?.kelas} ({dudika?.nama_tempat || '—'})
                    </option>
                  );
                })}
              </select>
              {currentItem && (
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                  <span className="font-mono">NISN: {currentItem.siswa?.nisn}</span>
                  <span>·</span>
                  <span>Tempat PKL: {currentItem.dudika?.nama_tempat}</span>
                  <span>·</span>
                  <span>Instruktur: {currentItem.dudika?.instruktur_nama || '—'}</span>
                  <span>·</span>
                  <span>Pembimbing: {currentItem.guru?.nama || '—'}</span>
                </div>
              )}
            </div>

            {/* Live summary & lock controls */}
            <div className="flex flex-wrap items-center gap-4 shrink-0 pt-3 lg:pt-0 border-t lg:border-t-0 border-slate-100">
              <div className="text-right">
                <div className="text-xs text-slate-500">Rata-rata Nilai {tab}</div>
                <div className="text-2xl font-bold font-mono tabular-nums text-slate-900">
                  {liveRata !== null ? roundDisplay(liveRata) : '—'}
                  {livePredikat.huruf && (
                    <span className="ml-1.5 text-sm font-semibold text-[#0F4C81]">
                      {livePredikat.huruf} ({livePredikat.kategori})
                    </span>
                  )}
                </div>
              </div>

              {existingRecord && (role === 'admin' || (role === 'guru' && !existingRecord.locked)) && (
                <button
                  type="button"
                  onClick={handleToggleLock}
                  disabled={saving}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                    existingRecord.locked
                      ? 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {existingRecord.locked ? (
                    <>
                      <Unlock className="w-3.5 h-3.5" />
                      <span>Buka Kunci</span>
                    </>
                  ) : (
                    <>
                      <Lock className="w-3.5 h-3.5" />
                      <span>Kunci Nilai {tab}</span>
                    </>
                  )}
                </button>
              )}

              {currentItem && (
                <button
                  type="button"
                  onClick={() => onNavigate('cetak', { penempatanId: currentItem.p.id })}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg whitespace-nowrap"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Lihat Raport</span>
                </button>
              )}
            </div>
          </section>

          {readOnlyReason && (
            <div className="px-4 py-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 font-medium">
              {readOnlyReason}
            </div>
          )}

          {/* 4 Element Score & Description Table */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900">
                Elemen Penilaian —{' '}
                {tab === 'A'
                  ? 'Daftar Nilai dari DUDI (A)'
                  : tab === 'B'
                    ? 'Daftar Nilai Observasi (B)'
                    : 'Penilaian Ujian Presentasi & Analisis Peluang Wirausaha (C)'}
              </h2>
              {canEdit && (
                <button
                  type="button"
                  onClick={regenerateAllDescriptions}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-[#0F4C81] hover:bg-sky-50 rounded-md"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Reset Deskripsi Otomatis</span>
                </button>
              )}
            </div>

            <div className="divide-y divide-slate-200">
              {([0, 1, 2, 3] as const).map((idx) => {
                const scoreKey = `skor_${idx + 1}` as 'skor_1' | 'skor_2' | 'skor_3' | 'skor_4';
                const deskKey = `desk_${idx + 1}` as 'desk_1' | 'desk_2' | 'desk_3' | 'desk_4';
                const val = draft[scoreKey];
                const num = val === '' ? null : Number(val);
                const invalid = val !== '' && !isValidScore(num);
                const pred = isValidScore(num) ? getPredikat(num) : { huruf: '', kategori: '' };

                return (
                  <div
                    key={idx}
                    className="p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-4 items-start"
                  >
                    <div className="lg:col-span-5">
                      <span className="text-xs font-mono font-semibold text-slate-500">
                        Elemen {idx + 1}
                      </span>
                      <p className="mt-1 text-sm font-medium text-slate-900 leading-relaxed">
                        {elementLabels[idx]}
                      </p>
                    </div>

                    <div className="lg:col-span-2">
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Skor (0–100)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step="0.5"
                        disabled={!canEdit}
                        value={val}
                        onChange={(e) => handleScoreChange(idx, e.target.value)}
                        placeholder="0–100"
                        className={`w-full px-3 py-2 text-sm font-mono tabular-nums font-semibold rounded-lg border disabled:bg-slate-100 ${
                          invalid
                            ? 'border-red-400 bg-red-50 text-red-900'
                            : 'border-slate-300 bg-white text-slate-900 focus:border-[#0F4C81] focus:ring-2 focus:ring-[#0F4C81]/20'
                        }`}
                      />
                      {invalid ? (
                        <p className="mt-1 text-[11px] text-red-600">Harus 0–100</p>
                      ) : pred.huruf ? (
                        <p className="mt-1 text-xs text-slate-500">
                          Predikat: <strong className="text-slate-800">{pred.huruf}</strong> (
                          {pred.kategori})
                        </p>
                      ) : null}
                    </div>

                    <div className="lg:col-span-5">
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Deskripsi (Otomatis & Dapat Diedit)
                      </label>
                      <textarea
                        rows={2}
                        disabled={!canEdit}
                        value={draft[deskKey]}
                        onChange={(e) => handleDeskChange(idx, e.target.value)}
                        placeholder="Deskripsi otomatis terisi saat skor dimasukkan..."
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white disabled:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20"
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Kehadiran & Keterangan for Nilai A and B ONLY */}
            {(tab === 'A' || tab === 'B') && (
              <div className="p-5 bg-slate-50/70 border-t border-slate-200 grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-5">
                  <h3 className="text-xs font-semibold text-slate-700 mb-2.5">
                    Kehadiran Peserta Didik (Satuan: Hari)
                  </h3>
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">Sakit</label>
                      <input
                        type="number"
                        min={0}
                        disabled={!canEdit}
                        value={draft.sakit}
                        onChange={(e) => setDraft({ ...draft, sakit: e.target.value })}
                        className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg disabled:bg-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">Ijin</label>
                      <input
                        type="number"
                        min={0}
                        disabled={!canEdit}
                        value={draft.ijin}
                        onChange={(e) => setDraft({ ...draft, ijin: e.target.value })}
                        className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg disabled:bg-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">Tanpa Ket.</label>
                      <input
                        type="number"
                        min={0}
                        disabled={!canEdit}
                        value={draft.alpa}
                        onChange={(e) => setDraft({ ...draft, alpa: e.target.value })}
                        className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg disabled:bg-slate-100"
                      />
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-7">
                  <label className="block text-xs font-semibold text-slate-700 mb-2.5">
                    Keterangan Tambahan
                  </label>
                  <textarea
                    rows={2}
                    disabled={!canEdit}
                    value={draft.keterangan}
                    onChange={(e) => setDraft({ ...draft, keterangan: e.target.value })}
                    placeholder="Catatan singkat pembimbing / instruktur (opsional)..."
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg disabled:bg-slate-100"
                  />
                </div>
              </div>
            )}

            {/* Action Footer */}
            <div className="px-5 py-4 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white">
              <div className="text-xs text-slate-500">
                {savedNotice ? (
                  <span className="inline-flex items-center gap-1.5 text-emerald-700 font-medium">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{savedNotice}</span>
                  </span>
                ) : existingRecord?.tgl_input ? (
                  <span>
                    Terakhir disimpan: {formatDateTimeID(existingRecord.tgl_input)} oleh{' '}
                    {existingRecord.input_oleh}
                  </span>
                ) : (
                  <span>Nilai {tab} untuk siswa ini belum disimpan.</span>
                )}
              </div>

              {canEdit && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleSaveForm(false)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg disabled:opacity-60 whitespace-nowrap"
                  >
                    <Save className="w-4 h-4" />
                    <span>Simpan</span>
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleSaveForm(true)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-[#0F4C81] hover:bg-[#0B3B66] rounded-lg disabled:opacity-60 whitespace-nowrap"
                  >
                    <span>Simpan & Lanjut Siswa Berikutnya</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          </section>
        </div>
      ) : (
        /* ==================== MODE TABEL CEPAT (SPREADSHEET) ==================== */
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-2">
            <p className="text-xs text-slate-600">
              Ketik skor 0–100 dan tekan <strong className="font-mono">Tab</strong> untuk berpindah
              kolom dengan cepat. Deskripsi otomatis dibuat sesuai predikat skor.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">Peserta Didik</th>
                  <th className="px-2 py-3 text-center w-24">Elemen 1</th>
                  <th className="px-2 py-3 text-center w-24">Elemen 2</th>
                  <th className="px-2 py-3 text-center w-24">Elemen 3</th>
                  <th className="px-2 py-3 text-center w-24">Elemen 4</th>
                  <th className="px-3 py-3 text-right w-24">Rata-rata</th>
                  <th className="px-4 py-3 text-right w-28">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {placementList.map(({ p, siswa }) => {
                  const vals = getGridRowScores(p.id);
                  const existing =
                    tab === 'A'
                      ? data.nilaiA.find((n) => n.penempatan_id === p.id)
                      : tab === 'B'
                        ? data.nilaiB.find((n) => n.penempatan_id === p.id)
                        : data.nilaiC.find((n) => n.penempatan_id === p.id);
                  const locked = Boolean(existing?.locked && role !== 'admin');
                  const rowEditable =
                    !locked &&
                    role !== 'siswa' &&
                    !(role === 'kaprog' && !data.setting.kaprog_bisa_edit) &&
                    !(role === 'guru' && tab === 'A' && data.setting.instruktur_login_aktif) &&
                    !(role === 'instruktur' && tab !== 'A');
                  const rata = calcRataNilai(
                    vals[0] === '' ? null : Number(vals[0]),
                    vals[1] === '' ? null : Number(vals[1]),
                    vals[2] === '' ? null : Number(vals[2]),
                    vals[3] === '' ? null : Number(vals[3])
                  );
                  const isDirty = Boolean(gridEdits[p.id]);

                  return (
                    <tr key={p.id} className="hover:bg-slate-50/60">
                      <td className="px-4 py-2.5">
                        <div className="font-medium text-slate-900">{siswa?.nama}</div>
                        <div className="text-xs text-slate-500 font-mono">
                          {siswa?.kelas}
                          {existing?.locked && ' · Terkunci'}
                        </div>
                      </td>
                      {([0, 1, 2, 3] as const).map((col) => (
                        <td key={col} className="px-2 py-2">
                          <input
                            type="number"
                            min={0}
                            max={100}
                            disabled={!rowEditable}
                            value={vals[col]}
                            onChange={(e) => handleGridCellChange(p.id, col, e.target.value)}
                            className="w-full px-2 py-1.5 text-center text-sm font-mono tabular-nums border border-slate-300 rounded-md bg-white disabled:bg-slate-100 focus:border-[#0F4C81] focus:outline-none"
                          />
                        </td>
                      ))}
                      <td className="px-3 py-2 text-right font-mono tabular-nums font-semibold text-slate-900">
                        {rata !== null ? `${roundDisplay(rata)} (${getPredikat(rata).huruf})` : '—'}
                      </td>
                      <td className="px-4 py-2 text-right">
                        <button
                          type="button"
                          disabled={!rowEditable || saving}
                          onClick={() => handleSaveGridRow(p.id, siswa?.program_kode || 'APHP')}
                          className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap transition-colors ${
                            isDirty
                              ? 'bg-[#0F4C81] text-white hover:bg-[#0B3B66]'
                              : 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-50'
                          } disabled:opacity-40`}
                        >
                          Simpan
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};
