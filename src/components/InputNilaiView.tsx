import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  FileSpreadsheet,
  FileText,
  Loader2,
  Lock,
  Printer,
  RefreshCw,
  Save,
  Sparkles,
  Unlock,
} from 'lucide-react';
import { AuthSession, FullAppData, NavSection, NilaiAB, NilaiC } from '../types/pkl';
import { callApi } from '../services/api';
import {
  calcRataNilai,
  computeRekap,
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

function buildDraftFromRecord(record: NilaiAB | NilaiC | null): FormDraft {
  if (!record) return EMPTY_DRAFT;
  const recAB = record as NilaiAB;
  return {
    skor_1: record.skor_1 !== null && record.skor_1 !== undefined ? String(record.skor_1) : '',
    skor_2: record.skor_2 !== null && record.skor_2 !== undefined ? String(record.skor_2) : '',
    skor_3: record.skor_3 !== null && record.skor_3 !== undefined ? String(record.skor_3) : '',
    skor_4: record.skor_4 !== null && record.skor_4 !== undefined ? String(record.skor_4) : '',
    desk_1: record.desk_1 || '',
    desk_2: record.desk_2 || '',
    desk_3: record.desk_3 || '',
    desk_4: record.desk_4 || '',
    manualDesk: [
      Boolean(record.desk_1),
      Boolean(record.desk_2),
      Boolean(record.desk_3),
      Boolean(record.desk_4),
    ],
    sakit: String(recAB.sakit ?? 0),
    ijin: String(recAB.ijin ?? 0),
    alpa: String(recAB.alpa ?? 0),
    keterangan: recAB.keterangan || '',
  };
}

function getRecordFingerprint(record: NilaiAB | NilaiC | null): string {
  if (!record) return 'EMPTY';
  const recAB = record as NilaiAB;
  return JSON.stringify([
    record.penempatan_id,
    record.skor_1,
    record.skor_2,
    record.skor_3,
    record.skor_4,
    record.desk_1,
    record.desk_2,
    record.desk_3,
    record.desk_4,
    recAB.sakit ?? 0,
    recAB.ijin ?? 0,
    recAB.alpa ?? 0,
    recAB.keterangan ?? '',
    Boolean(record.locked),
    record.tgl_input ?? '',
  ]);
}

function hasValidScores(rec?: NilaiAB | NilaiC | null): boolean {
  if (!rec) return false;
  return (
    isValidScore(rec.skor_1) &&
    isValidScore(rec.skor_2) &&
    isValidScore(rec.skor_3) &&
    isValidScore(rec.skor_4)
  );
}

function mergeSavedRecordIntoData(
  prev: FullAppData,
  tab: 'A' | 'B' | 'C',
  penempatanId: string,
  payload: Record<string, unknown>,
  actorName: string
): FullAppData {
  const s1 = Number(payload.skor_1);
  const s2 = Number(payload.skor_2);
  const s3 = Number(payload.skor_3);
  const s4 = Number(payload.skor_4);
  const rata = calcRataNilai(s1, s2, s3, s4);
  const now = new Date().toISOString();

  const existingList = tab === 'A' ? prev.nilaiA : tab === 'B' ? prev.nilaiB : prev.nilaiC;
  const existing = existingList.find((n) => n.penempatan_id === penempatanId);

  const nextRec: NilaiAB | NilaiC =
    tab === 'C'
      ? {
          id: existing?.id || `NC-${penempatanId}`,
          penempatan_id: penempatanId,
          skor_1: s1,
          skor_2: s2,
          skor_3: s3,
          skor_4: s4,
          desk_1: String(payload.desk_1 || ''),
          desk_2: String(payload.desk_2 || ''),
          desk_3: String(payload.desk_3 || ''),
          desk_4: String(payload.desk_4 || ''),
          rata_rata: rata,
          locked: Boolean(existing?.locked),
          tgl_input: now,
          input_oleh: actorName,
        }
      : {
          id: existing?.id || `N${tab}-${penempatanId}`,
          penempatan_id: penempatanId,
          skor_1: s1,
          skor_2: s2,
          skor_3: s3,
          skor_4: s4,
          desk_1: String(payload.desk_1 || ''),
          desk_2: String(payload.desk_2 || ''),
          desk_3: String(payload.desk_3 || ''),
          desk_4: String(payload.desk_4 || ''),
          rata_rata: rata,
          sakit: Math.max(0, Number(payload.sakit ?? (existing as NilaiAB | undefined)?.sakit ?? 0)),
          ijin: Math.max(0, Number(payload.ijin ?? (existing as NilaiAB | undefined)?.ijin ?? 0)),
          alpa: Math.max(0, Number(payload.alpa ?? (existing as NilaiAB | undefined)?.alpa ?? 0)),
          keterangan: String(payload.keterangan ?? (existing as NilaiAB | undefined)?.keterangan ?? ''),
          locked: Boolean(existing?.locked),
          tgl_input: now,
          input_oleh: actorName,
        };

  const upsertList = <T extends { penempatan_id: string }>(arr: T[], item: T): T[] => {
    const exists = arr.some((x) => x.penempatan_id === item.penempatan_id);
    return exists
      ? arr.map((x) => (x.penempatan_id === item.penempatan_id ? item : x))
      : [...arr, item];
  };

  const nextA = tab === 'A' ? upsertList(prev.nilaiA, nextRec as NilaiAB) : prev.nilaiA;
  const nextB = tab === 'B' ? upsertList(prev.nilaiB, nextRec as NilaiAB) : prev.nilaiB;
  const nextC = tab === 'C' ? upsertList(prev.nilaiC, nextRec as NilaiC) : prev.nilaiC;

  const updatedRekap = computeRekap(
    penempatanId,
    nextA.find((x) => x.penempatan_id === penempatanId),
    nextB.find((x) => x.penempatan_id === penempatanId),
    nextC.find((x) => x.penempatan_id === penempatanId),
    prev.setting
  );

  const nextRekaps = upsertList(prev.rekaps, updatedRekap);

  return {
    ...prev,
    nilaiA: nextA,
    nilaiB: nextB,
    nilaiC: nextC,
    rekaps: nextRekaps,
  };
}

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
  const defaultTab: 'A' | 'B' | 'C' =
    initialTab || (role === 'guru' && data.setting.instruktur_login_aktif ? 'B' : 'A');

  const [tab, setTab] = useState<'A' | 'B' | 'C'>(defaultTab);
  const [mode, setMode] = useState<'form' | 'grid'>('form');
  const [filterKelas, setFilterKelas] = useState('');
  const [selectedPenId, setSelectedPenId] = useState(initialPenempatanId || '');
  const [draft, setDraft] = useState<FormDraft>(EMPTY_DRAFT);
  const [isDirty, setIsDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [generatingAi, setGeneratingAi] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');

  // Quick spreadsheet grid state: penempatan_id -> [s1, s2, s3, s4]
  const [gridEdits, setGridEdits] = useState<Record<string, [string, string, string, string]>>({});

  const formSectionRef = useRef<HTMLDivElement | null>(null);
  const aiReqIdRef = useRef(0);
  const lastSyncRef = useRef<{ penId: string; tab: 'A' | 'B' | 'C'; fp: string }>({
    penId: '',
    tab: defaultTab,
    fp: '',
  });

  useEffect(() => {
    if (initialTab) setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (initialPenempatanId) setSelectedPenId(initialPenempatanId);
  }, [initialPenempatanId]);

  // Fast lookup maps for A, B, C records
  const nilaiAMap = useMemo(
    () => new Map(data.nilaiA.map((n) => [n.penempatan_id, n])),
    [data.nilaiA]
  );
  const nilaiBMap = useMemo(
    () => new Map(data.nilaiB.map((n) => [n.penempatan_id, n])),
    [data.nilaiB]
  );
  const nilaiCMap = useMemo(
    () => new Map(data.nilaiC.map((n) => [n.penempatan_id, n])),
    [data.nilaiC]
  );

  // Scoped placements
  const placementList = useMemo(() => {
    return data.penempatans
      .map((p) => {
        const siswa = data.siswas.find((s) => s.id === p.siswa_id);
        const dudika = data.dudikas.find((d) => d.id === p.dudika_id);
        const guru = data.gurus.find((g) => g.id === p.guru_id);
        const rekap = data.rekaps.find((r) => r.penempatan_id === p.id);
        const recA = nilaiAMap.get(p.id) || null;
        const recB = nilaiBMap.get(p.id) || null;
        const recC = nilaiCMap.get(p.id) || null;
        return { p, siswa, dudika, guru, rekap, recA, recB, recC };
      })
      .filter(({ siswa }) => {
        if (!siswa || !siswa.aktif) return false;
        if (selectedProgram && siswa.program_kode !== selectedProgram) return false;
        if (filterKelas && siswa.kelas !== filterKelas) return false;
        return true;
      })
      .sort((a, b) => (a.siswa?.nama || '').localeCompare(b.siswa?.nama || ''));
  }, [data, selectedProgram, filterKelas, nilaiAMap, nilaiBMap, nilaiCMap]);

  // Count filled records per component for tab badges
  const filledCounts = useMemo(() => {
    let a = 0;
    let b = 0;
    let c = 0;
    placementList.forEach(({ recA, recB, recC }) => {
      if (hasValidScores(recA)) a++;
      if (hasValidScores(recB)) b++;
      if (hasValidScores(recC)) c++;
    });
    return { A: a, B: b, C: c, total: placementList.length };
  }, [placementList]);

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
    if (tab === 'A') return nilaiAMap.get(selectedPenId) || null;
    if (tab === 'B') return nilaiBMap.get(selectedPenId) || null;
    return nilaiCMap.get(selectedPenId) || null;
  }, [nilaiAMap, nilaiBMap, nilaiCMap, selectedPenId, tab]);

  const recordFingerprint = useMemo(() => getRecordFingerprint(existingRecord), [existingRecord]);

  // Sinkronisasi aman ke form draft:
  // - Selalu muat ulang saat ganti siswa atau ganti tab (A/B/C)
  // - Saat polling realtime 15 detik berjalan di latar belakang, JANGAN hapus ketikan guru yang belum disimpan!
  useEffect(() => {
    const contextChanged =
      lastSyncRef.current.penId !== selectedPenId || lastSyncRef.current.tab !== tab;
    const dataChanged = lastSyncRef.current.fp !== recordFingerprint;

    if (contextChanged) {
      aiReqIdRef.current += 1;
      setGeneratingAi(false);
      setSavedNotice('');
      setIsDirty(false);
      setDraft(buildDraftFromRecord(existingRecord));
      lastSyncRef.current = { penId: selectedPenId, tab, fp: recordFingerprint };
      return;
    }

    if (dataChanged && !isDirty) {
      setDraft(buildDraftFromRecord(existingRecord));
      lastSyncRef.current = { penId: selectedPenId, tab, fp: recordFingerprint };
    }
  }, [existingRecord, recordFingerprint, selectedPenId, tab, isDirty]);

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

    setIsDirty(true);
    setSavedNotice('');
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
    setIsDirty(true);
    setSavedNotice('');
    setDraft((prev) => {
      const manual: [boolean, boolean, boolean, boolean] = [...prev.manualDesk];
      manual[idx] = value.trim().length > 0;
      return { ...prev, [deskKey]: value, manualDesk: manual };
    });
  };

  const regenerateAllDescriptions = () => {
    setIsDirty(true);
    setSavedNotice('');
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

  const handleGenerateKeteranganAi = async () => {
    if (!currentItem || (tab !== 'A' && tab !== 'B')) return;

    const scores = [draft.skor_1, draft.skor_2, draft.skor_3, draft.skor_4].map((v) =>
      v === '' ? null : Number(v)
    );
    const hasAnyValidScore = scores.some((s) => isValidScore(s));
    if (!hasAnyValidScore) {
      onNotify(
        'error',
        'Isi minimal satu skor elemen (0–100) terlebih dahulu agar AI dapat menyusun keterangan berdasarkan nilai dan kehadiran.'
      );
      return;
    }

    const reqId = ++aiReqIdRef.current;
    const program = data.programs.find((pr) => pr.kode === currentItem.siswa?.program_kode);

    setGeneratingAi(true);
    try {
      const response = await fetch('/api/gemini/keterangan-pkl', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          namaSiswa: currentItem.siswa?.nama || '',
          kelas: currentItem.siswa?.kelas || '',
          programKeahlian: program?.nama || currentItem.siswa?.program_kode || '',
          tempatPkl: currentItem.dudika?.nama_tempat || '',
          komponen: tab,
          elemen: [0, 1, 2, 3].map((idx) => ({
            label: elementLabels[idx],
            skor: isValidScore(scores[idx]) ? scores[idx] : null,
          })),
          rataRata: liveRata,
          predikat: livePredikat.huruf
            ? `${livePredikat.huruf} - ${livePredikat.kategori}`
            : '',
          kehadiran: {
            sakit: Math.max(0, Number(draft.sakit || 0)),
            ijin: Math.max(0, Number(draft.ijin || 0)),
            alpa: Math.max(0, Number(draft.alpa || 0)),
          },
        }),
      });

      if (aiReqIdRef.current !== reqId) return;

      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        onNotify(
          'error',
          'Layanan Generate AI tidak tersedia di server ini. Pastikan aplikasi dijalankan melalui server aktif.'
        );
        return;
      }

      const result = (await response.json()) as {
        ok?: boolean;
        keterangan?: string;
        message?: string;
      };

      if (!response.ok || !result.ok || !result.keterangan) {
        onNotify('error', result.message || 'Gagal membuat keterangan tambahan dengan AI.');
        return;
      }

      setIsDirty(true);
      setSavedNotice('');
      setDraft((prev) => ({ ...prev, keterangan: result.keterangan || '' }));
      onNotify(
        'success',
        'Keterangan tambahan berhasil dibuat AI. Silakan tinjau lalu klik Simpan.'
      );
    } catch {
      if (aiReqIdRef.current !== reqId) return;
      onNotify(
        'error',
        'Tidak dapat terhubung ke layanan Generate AI. Periksa koneksi internet atau server aplikasi.'
      );
    } finally {
      if (aiReqIdRef.current === reqId) {
        setGeneratingAi(false);
      }
    }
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

    setIsDirty(false);
    if (res.data && Array.isArray(res.data.siswas)) {
      onDataUpdated(res.data);
    } else {
      onDataUpdated(
        mergeSavedRecordIntoData(data, tab, selectedPenId, payload, session.user.nama)
      );
    }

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
    if (res.data && Array.isArray(res.data.siswas)) onDataUpdated(res.data);
    onNotify('success', nextLocked ? `Nilai ${tab} berhasil dikunci.` : `Kunci Nilai ${tab} dibuka.`);
  };

  const handleJumpToStudent = (penId: string, targetTab?: 'A' | 'B' | 'C') => {
    if (targetTab) setTab(targetTab);
    setSelectedPenId(penId);
    setMode('form');
    formSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  /* ===== QUICK SPREADSHEET GRID HELPERS ===== */
  const getGridRowScores = (penId: string): [string, string, string, string] => {
    if (gridEdits[penId]) return gridEdits[penId];
    const rec =
      tab === 'A'
        ? nilaiAMap.get(penId)
        : tab === 'B'
          ? nilaiBMap.get(penId)
          : nilaiCMap.get(penId);
    if (!rec) return ['', '', '', ''];
    return [
      rec.skor_1 !== null && rec.skor_1 !== undefined ? String(rec.skor_1) : '',
      rec.skor_2 !== null && rec.skor_2 !== undefined ? String(rec.skor_2) : '',
      rec.skor_3 !== null && rec.skor_3 !== undefined ? String(rec.skor_3) : '',
      rec.skor_4 !== null && rec.skor_4 !== undefined ? String(rec.skor_4) : '',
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
        ? nilaiAMap.get(penId)
        : tab === 'B'
          ? nilaiBMap.get(penId)
          : nilaiCMap.get(penId);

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
    if (res.data && Array.isArray(res.data.siswas)) {
      onDataUpdated(res.data);
    } else {
      onDataUpdated(mergeSavedRecordIntoData(data, tab, penId, payload, session.user.nama));
    }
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
            Input Nilai DUDIKA (A), Observasi (B), dan Presentasi &amp; Analisis Peluang Wirausaha
            (C). Bobot aktif: {data.setting.bobot_A}% A + {data.setting.bobot_B}% B +{' '}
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

      {/* Component Tabs: A, B, C dengan indikator jumlah terisi */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
          {(
            [
              {
                id: 'A' as const,
                label: `Nilai A — DUDIKA (${data.setting.bobot_A}%)`,
                count: filledCounts.A,
              },
              {
                id: 'B' as const,
                label: `Nilai B — Observasi (${data.setting.bobot_B}%)`,
                count: filledCounts.B,
              },
              {
                id: 'C' as const,
                label: `Nilai C — Presentasi (${data.setting.bobot_C}%)`,
                count: filledCounts.C,
              },
            ]
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTab(item.id);
                setGridEdits({});
              }}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === item.id
                  ? 'bg-white text-[#0F4C81] shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span>{item.label}</span>
              <span
                className={`text-[11px] font-mono tabular-nums px-1.5 py-0.5 rounded ${
                  item.count > 0
                    ? 'bg-emerald-50 text-emerald-700 font-semibold'
                    : 'bg-slate-200/70 text-slate-500'
                }`}
              >
                {item.count}/{filledCounts.total}
              </span>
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
        <div ref={formSectionRef} className="space-y-5">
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
                {placementList.map(({ p, siswa, dudika, recA, recB, recC }) => {
                  const activeRec = tab === 'A' ? recA : tab === 'B' ? recB : recC;
                  const done = hasValidScores(activeRec);
                  const scoreText =
                    done && activeRec?.rata_rata !== null && activeRec?.rata_rata !== undefined
                      ? `[Sudah: ${roundDisplay(activeRec.rata_rata)}] `
                      : '[Belum] ';
                  return (
                    <option key={p.id} value={p.id}>
                      {scoreText}
                      {siswa?.nama} — {siswa?.kelas} ({dudika?.nama_tempat || '—'})
                    </option>
                  );
                })}
              </select>

              {currentItem && (
                <div className="mt-2.5 space-y-2">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                    <span className="font-mono">NISN: {currentItem.siswa?.nisn}</span>
                    <span>·</span>
                    <span>Tempat PKL: {currentItem.dudika?.nama_tempat}</span>
                    <span>·</span>
                    <span>Instruktur: {currentItem.dudika?.instruktur_nama || '—'}</span>
                    <span>·</span>
                    <span>Pembimbing: {currentItem.guru?.nama || '—'}</span>
                  </div>

                  {/* Ringkasan cepat nilai A, B, C siswa terpilih agar guru langsung lihat nilai tersimpan */}
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    {(
                      [
                        { id: 'A' as const, label: 'Nilai A', rec: currentItem.recA },
                        { id: 'B' as const, label: 'Nilai B', rec: currentItem.recB },
                        { id: 'C' as const, label: 'Nilai C', rec: currentItem.recC },
                      ]
                    ).map((item) => {
                      const filled = hasValidScores(item.rec);
                      const isCurrent = tab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setTab(item.id)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs rounded-md border transition-colors ${
                            isCurrent
                              ? 'border-[#0F4C81] bg-sky-50 text-[#0F4C81] font-semibold'
                              : filled
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                                : 'border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100'
                          }`}
                        >
                          <span>{item.label}:</span>
                          <span className="font-mono tabular-nums font-semibold">
                            {filled && item.rec?.rata_rata !== null && item.rec?.rata_rata !== undefined
                              ? roundDisplay(item.rec.rata_rata)
                              : 'Belum'}
                          </span>
                        </button>
                      );
                    })}
                    {currentItem.rekap?.lengkap && currentItem.rekap.nilai_akhir !== null && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-md bg-slate-900 text-white font-mono tabular-nums">
                        Akhir: {roundDisplay(currentItem.rekap.nilai_akhir)} (
                        {currentItem.rekap.predikat})
                      </span>
                    )}
                  </div>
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
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-slate-900">
                  Elemen Penilaian —{' '}
                  {tab === 'A'
                    ? 'Daftar Nilai dari DUDI (A)'
                    : tab === 'B'
                      ? 'Daftar Nilai Observasi (B)'
                      : 'Penilaian Ujian Presentasi & Analisis Peluang Wirausaha (C)'}
                </h2>
                {hasValidScores(existingRecord) && !isDirty && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 rounded">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>Tersimpan</span>
                  </span>
                )}
                {isDirty && (
                  <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 rounded">
                    Belum disimpan
                  </span>
                )}
              </div>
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
                        Deskripsi (Otomatis &amp; Dapat Diedit)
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
                        onChange={(e) => {
                          setIsDirty(true);
                          setSavedNotice('');
                          setDraft({ ...draft, sakit: e.target.value });
                        }}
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
                        onChange={(e) => {
                          setIsDirty(true);
                          setSavedNotice('');
                          setDraft({ ...draft, ijin: e.target.value });
                        }}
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
                        onChange={(e) => {
                          setIsDirty(true);
                          setSavedNotice('');
                          setDraft({ ...draft, alpa: e.target.value });
                        }}
                        className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg disabled:bg-slate-100"
                      />
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-7">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <label className="block text-xs font-semibold text-slate-700">
                      Keterangan Tambahan
                    </label>
                    {canEdit && (
                      <button
                        type="button"
                        disabled={generatingAi || saving}
                        onClick={handleGenerateKeteranganAi}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-[#0F4C81] bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-md transition-colors disabled:opacity-60 whitespace-nowrap"
                      >
                        {generatingAi ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>Menyusun AI...</span>
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>Generate AI</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                  <textarea
                    rows={3}
                    disabled={!canEdit || generatingAi}
                    value={draft.keterangan}
                    onChange={(e) => {
                      setIsDirty(true);
                      setSavedNotice('');
                      setDraft({ ...draft, keterangan: e.target.value });
                    }}
                    placeholder="Catatan singkat pembimbing / instruktur (atau klik Generate AI berdasarkan nilai & kehadiran)..."
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg disabled:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20"
                  />
                  {canEdit && (
                    <p className="mt-1 text-[11px] text-slate-500">
                      Generate AI menyusun catatan otomatis dari skor 4 elemen dan data kehadiran
                      (Sakit, Ijin, Tanpa Keterangan), dan tetap bisa diedit sebelum disimpan.
                    </p>
                  )}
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
                  <span className="inline-flex items-center gap-1.5 text-emerald-700 font-medium">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>
                      Tersimpan pada {formatDateTimeID(existingRecord.tgl_input)} oleh{' '}
                      {existingRecord.input_oleh}
                    </span>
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
                    <span>{saving ? 'Menyimpan...' : 'Simpan'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleSaveForm(true)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-[#0F4C81] hover:bg-[#0B3B66] rounded-lg disabled:opacity-60 whitespace-nowrap"
                  >
                    <span>Simpan &amp; Lanjut Siswa Berikutnya</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          </section>

          {/* Daftar Nilai PKL yang Sudah Diinput — selalu terlihat di bawah formulir */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Daftar Nilai PKL Siswa ({placementList.length} siswa)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Seluruh nilai yang sudah disimpan tampil langsung di sini. Klik angka nilai A, B,
                  atau C untuk melihat atau mengubah rinciannya.
                </p>
              </div>
              <div className="flex items-center gap-2 text-xs font-mono">
                <span className="px-2 py-1 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                  A: {filledCounts.A}/{filledCounts.total}
                </span>
                <span className="px-2 py-1 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                  B: {filledCounts.B}/{filledCounts.total}
                </span>
                <span className="px-2 py-1 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                  C: {filledCounts.C}/{filledCounts.total}
                </span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-4 py-3 w-12 text-center">No</th>
                    <th className="px-4 py-3">Peserta Didik</th>
                    <th className="px-4 py-3">Tempat PKL</th>
                    <th className="px-3 py-3 text-center">Nilai A</th>
                    <th className="px-3 py-3 text-center">Nilai B</th>
                    <th className="px-3 py-3 text-center">Nilai C</th>
                    <th className="px-3 py-3 text-center">Nilai Akhir</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {placementList.map(({ p, siswa, dudika, rekap, recA, recB, recC }, idx) => {
                    const isSelected = p.id === selectedPenId;
                    const renderScoreBtn = (
                      targetTab: 'A' | 'B' | 'C',
                      rec: NilaiAB | NilaiC | null
                    ) => {
                      const filled = hasValidScores(rec);
                      const activeCell = isSelected && tab === targetTab;
                      return (
                        <button
                          type="button"
                          onClick={() => handleJumpToStudent(p.id, targetTab)}
                          title={
                            filled
                              ? `Klik untuk melihat/mengubah Nilai ${targetTab} (Skor: ${rec?.skor_1}, ${rec?.skor_2}, ${rec?.skor_3}, ${rec?.skor_4})`
                              : `Klik untuk menginput Nilai ${targetTab}`
                          }
                          className={`inline-flex items-center justify-center min-w-[64px] px-2.5 py-1 text-xs font-mono tabular-nums rounded-md border transition-colors ${
                            activeCell
                              ? 'border-[#0F4C81] bg-[#0F4C81] text-white font-semibold'
                              : filled
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-800 font-semibold hover:bg-emerald-100'
                                : 'border-slate-200 bg-white text-slate-400 hover:bg-slate-50 hover:text-slate-600'
                          }`}
                        >
                          {filled && rec?.rata_rata !== null && rec?.rata_rata !== undefined
                            ? roundDisplay(rec.rata_rata)
                            : '—'}
                        </button>
                      );
                    };

                    return (
                      <tr
                        key={p.id}
                        className={isSelected ? 'bg-sky-50/70' : 'hover:bg-slate-50/70'}
                      >
                        <td className="px-4 py-2.5 text-center text-xs font-mono text-slate-500">
                          {idx + 1}
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="font-medium text-slate-900">{siswa?.nama}</div>
                          <div className="text-xs text-slate-500 font-mono">
                            {siswa?.kelas} · {siswa?.nisn}
                          </div>
                        </td>
                        <td className="px-4 py-2.5 text-xs text-slate-700">
                          {dudika?.nama_tempat || '—'}
                        </td>
                        <td className="px-3 py-2.5 text-center">{renderScoreBtn('A', recA)}</td>
                        <td className="px-3 py-2.5 text-center">{renderScoreBtn('B', recB)}</td>
                        <td className="px-3 py-2.5 text-center">{renderScoreBtn('C', recC)}</td>
                        <td className="px-3 py-2.5 text-center font-mono tabular-nums text-xs">
                          {rekap?.lengkap && rekap.nilai_akhir !== null ? (
                            <span className="font-bold text-slate-900">
                              {roundDisplay(rekap.nilai_akhir)} ({rekap.predikat})
                            </span>
                          ) : (
                            <span className="text-slate-400">Belum lengkap</span>
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => handleJumpToStudent(p.id)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md border whitespace-nowrap ${
                              isSelected
                                ? 'bg-[#0F4C81] text-white border-[#0F4C81]'
                                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                            }`}
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>{isSelected ? 'Sedang Dibuka' : 'Lihat / Edit'}</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      ) : (
        /* ==================== MODE TABEL CEPAT (SPREADSHEET) ==================== */
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-slate-600">
              Ketik skor 0–100 dan tekan <strong className="font-mono">Tab</strong> untuk berpindah
              kolom dengan cepat. Deskripsi otomatis dibuat sesuai predikat skor.
            </p>
            <span className="text-xs font-mono text-emerald-700 font-semibold">
              Terisi Nilai {tab}: {filledCounts[tab]}/{filledCounts.total} siswa
            </span>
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
                  <th className="px-3 py-3 text-right w-28">Rata-rata</th>
                  <th className="px-4 py-3 text-right w-28">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {placementList.map(({ p, siswa, recA, recB, recC }) => {
                  const vals = getGridRowScores(p.id);
                  const existing = tab === 'A' ? recA : tab === 'B' ? recB : recC;
                  const saved = hasValidScores(existing);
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
                  const isDirtyRow = Boolean(gridEdits[p.id]);

                  return (
                    <tr
                      key={p.id}
                      className={saved && !isDirtyRow ? 'bg-emerald-50/30 hover:bg-emerald-50/60' : 'hover:bg-slate-50/60'}
                    >
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-slate-900">{siswa?.nama}</span>
                          {saved && !isDirtyRow && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">
                              <CheckCircle2 className="w-3 h-3" />
                              <span>Tersimpan</span>
                            </span>
                          )}
                        </div>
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
                            isDirtyRow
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
