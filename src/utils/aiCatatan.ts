import { RaportBundle } from '../types/pkl';
import {
  DEFAULT_TEKS_TP,
  generateAutoDeskripsi,
  getPredikat,
  roundDisplay,
} from './grading';

function stripNum(text: string | undefined | null): string {
  return String(text || '').replace(/^\s*\d+\s*[.)\-:]\s*/, '').trim();
}

export function getBundleAiKey(b: RaportBundle): string {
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

function summarizeTpFocus(tujuan: string, idx: number): string {
  const lower = tujuan.toLowerCase();
  if (lower.includes('etika') || lower.includes('soft skill') || idx === 0) {
    return 'penerapan etika komunikasi, disiplin, serta K3LH dan POS dunia kerja';
  }
  if (lower.includes('baru') || lower.includes('tuntas') || idx === 2) {
    return 'penguasaan kompetensi teknis baru sesuai konsentrasi keahlian';
  }
  if (lower.includes('analisis usaha') || lower.includes('wirausaha') || idx === 3) {
    return 'kemampuan analisis usaha dan kemandirian kerja';
  }
  return 'penerapan kompetensi teknis sesuai standar kerja DUDI';
}

function computePartialTpScore(bundle: RaportBundle, idx: number): number | null {
  const a = [bundle.nilaiA?.skor_1, bundle.nilaiA?.skor_2, bundle.nilaiA?.skor_3, bundle.nilaiA?.skor_4][idx];
  const b = [bundle.nilaiB?.skor_1, bundle.nilaiB?.skor_2, bundle.nilaiB?.skor_3, bundle.nilaiB?.skor_4][idx];
  const c = [bundle.nilaiC?.skor_1, bundle.nilaiC?.skor_2, bundle.nilaiC?.skor_3, bundle.nilaiC?.skor_4][idx];
  const pairs: Array<{ val: number; weight: number }> = [];
  if (typeof a === 'number' && !Number.isNaN(a)) pairs.push({ val: a, weight: 60 });
  if (typeof b === 'number' && !Number.isNaN(b)) pairs.push({ val: b, weight: 20 });
  if (typeof c === 'number' && !Number.isNaN(c)) pairs.push({ val: c, weight: 20 });
  if (pairs.length === 0) return null;
  const totalW = pairs.reduce((s, p) => s + p.weight, 0);
  const sum = pairs.reduce((s, p) => s + p.val * p.weight, 0);
  return Math.round((sum / totalW) * 100) / 100;
}

export function buildLocalCatatanRaport(bundle: RaportBundle): string {
  const nama = bundle.siswa.nama.trim();
  const tempat = bundle.dudika.nama_tempat.trim() || 'tempat PKL';
  const proyek = (bundle.penempatan.proyek || bundle.dudika.bidang_usaha || '').trim();
  const sakit = Math.max(0, bundle.nilaiA?.sakit ?? bundle.nilaiB?.sakit ?? 0);
  const ijin = Math.max(0, bundle.nilaiA?.ijin ?? bundle.nilaiB?.ijin ?? 0);
  const alpa = Math.max(0, bundle.nilaiA?.alpa ?? bundle.nilaiB?.alpa ?? 0);

  const tpScores = [0, 1, 2, 3].map((idx) => {
    const akhir = [
      bundle.rekap.tp1_akhir,
      bundle.rekap.tp2_akhir,
      bundle.rekap.tp3_akhir,
      bundle.rekap.tp4_akhir,
    ][idx];
    const skor = akhir !== null ? akhir : computePartialTpScore(bundle, idx);
    const tujuan = stripNum(bundle.tps[idx]?.teks_tp || DEFAULT_TEKS_TP[idx]);
    return { idx, skor, focus: summarizeTpFocus(tujuan, idx) };
  });

  const validTps = tpScores.filter((t): t is { idx: number; skor: number; focus: string } => t.skor !== null);
  const avgScore =
    bundle.rekap.nilai_akhir !== null
      ? bundle.rekap.nilai_akhir
      : validTps.length > 0
        ? Math.round((validTps.reduce((s, t) => s + t.skor, 0) / validTps.length) * 100) / 100
        : null;

  const pred = getPredikat(avgScore);
  const roundedAkhir = roundDisplay(avgScore);

  const sorted = [...validTps].sort((a, b) => b.skor - a.skor);
  const bestTp = sorted[0];
  const lowTp = sorted[sorted.length - 1];

  const proyekPhrase = proyek ? ` pada bidang ${proyek.toLowerCase()}` : '';
  const nilaiPhrase =
    roundedAkhir !== null && pred.huruf
      ? `dengan nilai akhir ${roundedAkhir} (${pred.kategori})`
      : 'dengan hasil evaluasi yang baik';

  let kalimat1 = `${nama} menunjukkan capaian kompetensi PKL ${nilaiPhrase} selama melaksanakan praktik di ${tempat}${proyekPhrase}.`;
  if (bestTp && lowTp && bestTp.idx !== lowTp.idx && bestTp.skor - lowTp.skor >= 3) {
    kalimat1 = `${nama} meraih capaian ${nilaiPhrase} di ${tempat}${proyekPhrase}, terutama menonjol dalam ${bestTp.focus}, sementara ${lowTp.focus} tetap dapat terus diasah.`;
  } else if (bestTp) {
    kalimat1 = `${nama} menunjukkan performa yang konsisten ${nilaiPhrase} selama PKL di ${tempat}${proyekPhrase}, khususnya dalam ${bestTp.focus}.`;
  }

  let kalimat2 = '';
  if (sakit === 0 && ijin === 0 && alpa === 0) {
    kalimat2 =
      'Tingkat kehadiran dan kedisiplinan tercatat sangat baik tanpa ketidakhadiran selama kegiatan berlangsung.';
  } else if (alpa > 0) {
    kalimat2 = `Tercatat ketidakhadiran tanpa keterangan sebanyak ${alpa} hari sehingga kedisiplinan dan manajemen waktu kerja perlu menjadi perhatian utama ke depan.`;
  } else {
    const ketArr: string[] = [];
    if (sakit > 0) ketArr.push(`${sakit} hari sakit`);
    if (ijin > 0) ketArr.push(`${ijin} hari ijin`);
    kalimat2 = `Kehadiran secara umum terjaga dengan baik dengan catatan ${ketArr.join(' dan ')} tanpa alpa.`;
  }

  let kalimat3 = '';
  if (roundedAkhir !== null && roundedAkhir >= 86) {
    kalimat3 =
      'Pertahankan etos kerja profesional, inisiatif kolaborasi, serta penguasaan keterampilan teknis dan kewirausahaan sebagai bekal memasuki dunia industri maupun wirausaha mandiri.';
  } else if (roundedAkhir !== null && roundedAkhir >= 71) {
    kalimat3 =
      'Terus tingkatkan ketelitian kerja, kemandirian teknis, dan kepercayaan diri dalam menyelesaikan proyek agar semakin siap bersaing di dunia kerja.';
  } else {
    kalimat3 =
      'Disarankan untuk terus berlatih menguatkan kompetensi teknis inti dan kedisiplinan kerja dengan bimbingan intensif guna meningkatkan kesiapan kerja.';
  }

  return `${kalimat1} ${kalimat2} ${kalimat3}`.replace(/\s+/g, ' ').trim();
}

export async function generateCatatanRaportSmart(
  bundle: RaportBundle
): Promise<{ ok: boolean; catatan?: string; source?: 'gemini' | 'local'; message?: string }> {
  const tpItems = [0, 1, 2, 3].map((idx) => {
    const tujuan = stripNum(bundle.tps[idx]?.teks_tp || DEFAULT_TEKS_TP[idx]);
    const akhir = [
      bundle.rekap.tp1_akhir,
      bundle.rekap.tp2_akhir,
      bundle.rekap.tp3_akhir,
      bundle.rekap.tp4_akhir,
    ][idx];
    const effectiveScore = akhir !== null ? akhir : computePartialTpScore(bundle, idx);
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
      (effectiveScore !== null ? generateAutoDeskripsi(effectiveScore, tujuan, bundle.setting) : '');
    return {
      tujuan,
      skor: roundDisplay(effectiveScore),
      deskripsi,
    };
  });

  const validScores = tpItems.map((t) => t.skor).filter((s): s is number => s !== null);
  const effectiveNilaiAkhir =
    roundDisplay(bundle.rekap.nilai_akhir) ??
    (validScores.length > 0
      ? Math.round(validScores.reduce((a, b) => a + b, 0) / validScores.length)
      : null);

  if (effectiveNilaiAkhir === null && validScores.length === 0) {
    return {
      ok: false,
      message: 'Belum ada nilai A, B, atau C yang terisi untuk peserta didik ini.',
    };
  }

  const pred = getPredikat(effectiveNilaiAkhir);

  // 1. Coba endpoint Gemini Server Aplikatif (bila berjalan pada server Node/Express)
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 12000);
    const resp = await fetch('/api/gemini/catatan-raport', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        namaSiswa: bundle.siswa.nama,
        kelas: bundle.siswa.kelas,
        programKeahlian: bundle.program.nama_dicetak,
        tempatPkl: bundle.dudika.nama_tempat,
        proyek: bundle.penempatan.proyek || bundle.dudika.bidang_usaha || '',
        nilaiAkhir: effectiveNilaiAkhir,
        predikat: pred.huruf ? `${pred.huruf} - ${pred.kategori}` : '',
        tpItems,
        kehadiran: {
          sakit: bundle.nilaiA?.sakit ?? bundle.nilaiB?.sakit ?? 0,
          ijin: bundle.nilaiA?.ijin ?? bundle.nilaiB?.ijin ?? 0,
          alpa: bundle.nilaiA?.alpa ?? bundle.nilaiB?.alpa ?? 0,
        },
      }),
    });
    window.clearTimeout(timer);

    const contentType = resp.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const json = (await resp.json()) as {
        ok?: boolean;
        catatan?: string;
      };
      if (resp.ok && json.ok && json.catatan && json.catatan.trim()) {
        return { ok: true, catatan: json.catatan.trim(), source: 'gemini' };
      }
    }
  } catch {
    // Fallback otomatis ke generator cerdas bawaan untuk GitHub Pages / non-server
  }

  // 2. Fallback otomatis agar SEMUA guru di server/GitHub Pages/offline tetap bisa generate Catatan AI
  const localCatatan = buildLocalCatatanRaport(bundle);
  return { ok: true, catatan: localCatatan, source: 'local' };
}

export async function generateKeteranganPklSmart(payload: {
  namaSiswa: string;
  kelas: string;
  programKeahlian: string;
  tempatPkl: string;
  komponen: 'A' | 'B';
  elemen: Array<{ label: string; skor: number | null }>;
  rataRata: number | null;
  predikat: string;
  kehadiran: { sakit: number; ijin: number; alpa: number };
}): Promise<{ ok: boolean; keterangan?: string; source?: 'gemini' | 'local'; message?: string }> {
  const validEls = payload.elemen.filter(
    (e): e is { label: string; skor: number } => e.skor !== null && !Number.isNaN(e.skor)
  );
  if (validEls.length === 0) {
    return {
      ok: false,
      message: 'Masukkan minimal satu skor elemen (0–100) terlebih dahulu.',
    };
  }

  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 12000);
    const response = await fetch('/api/gemini/keterangan-pkl', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify(payload),
    });
    window.clearTimeout(timer);

    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const result = (await response.json()) as {
        ok?: boolean;
        keterangan?: string;
      };
      if (response.ok && result.ok && result.keterangan && result.keterangan.trim()) {
        return { ok: true, keterangan: result.keterangan.trim(), source: 'gemini' };
      }
    }
  } catch {
    // Fallback otomatis untuk hosting statis
  }

  const rata =
    payload.rataRata ??
    Math.round(validEls.reduce((s, e) => s + e.skor, 0) / validEls.length);
  const topEl = [...validEls].sort((a, b) => b.skor - a.skor)[0];
  const { sakit, ijin, alpa } = payload.kehadiran;
  const peranPenilai = payload.komponen === 'A' ? 'penilaian DUDIKA' : 'observasi pembimbing';

  const k1 = `Berdasarkan hasil ${peranPenilai} di ${payload.tempatPkl || 'tempat PKL'}, ${payload.namaSiswa || 'peserta didik'} memperoleh rata-rata skor ${Math.round(rata)}${payload.predikat ? ` (${payload.predikat})` : ''} dengan capaian terbaik pada aspek ${topEl.label.toLowerCase()}.`;
  let k2 = '';
  if (sakit === 0 && ijin === 0 && alpa === 0) {
    k2 =
      'Kedisiplinan dan kehadiran sangat baik karena mengikuti kegiatan PKL secara penuh tanpa ketidakhadiran.';
  } else if (alpa > 0) {
    k2 = `Terdapat ${alpa} hari tanpa keterangan (alpa) sehingga kedisiplinan kehadiran perlu dibina agar tanggung jawab kerja semakin optimal.`;
  } else {
    const parts: string[] = [];
    if (sakit > 0) parts.push(`${sakit} hari sakit`);
    if (ijin > 0) parts.push(`${ijin} hari ijin`);
    k2 = `Kehadiran tercatat baik dengan keterangan ${parts.join(' dan ')} tanpa ketidakhadiran alpa.`;
  }

  return {
    ok: true,
    keterangan: `${k1} ${k2}`.replace(/\s+/g, ' ').trim(),
    source: 'local',
  };
}
