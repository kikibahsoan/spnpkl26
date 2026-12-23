import { ApiResponse } from '../types/pkl';
import { executeLocalAction } from './localEngine';

// URL Web App Google Apps Script resmi SMK Negeri 2 Gorontalo (aktif otomatis di semua perangkat)
export const DEFAULT_GAS_URL =
  'https://script.google.com/macros/s/AKfycbzN_awaDmCdLl8BivE5LOpP4aRoS9AkzdfTAxe0v8TVEPBEN0hbWW007YzH-0Nyx3qUcw/exec';

const GAS_URL_STORAGE_KEY = 'smkn2_pkl_gas_url';
const ACTIVE_SESSION_STORAGE_KEY = 'smkn2_pkl_active_session';

// Aksi mutasi yang di frontend mengharapkan payload FullAppData terbaru setelah berhasil
const FULL_DATA_MUTATION_ACTIONS = new Set([
  'saveSiswa',
  'deleteSiswa',
  'manageGuru',
  'manageUser',
  'saveDudika',
  'updateInstrukturDudika',
  'deleteDudika',
  'savePenempatan',
  'batchPenempatan',
  'deletePenempatan',
  'saveProgram',
  'saveTP',
  'saveSetting',
  'saveNilaiA',
  'saveNilaiB',
  'saveNilaiC',
  'lockNilai',
  'seedSampleData',
  'clearSampleData',
  'seedDataDKV',
  'archiveYear',
]);

const BULAN_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

function normalizeTanggalCetak(raw: unknown): string {
  const str = String(raw || '').trim();
  if (!str) return 'Desember 2026';
  // Jika Google Sheets otomatis mengonversi "Desember 2026" menjadi Date string
  if (/^(Mon|Tue|Wed|Thu|Fri|Sat|Sun)\s+/i.test(str) || /^\d{4}-\d{2}-\d{2}T/.test(str)) {
    const dt = new Date(str);
    if (!Number.isNaN(dt.getTime())) {
      const wita = new Date(dt.getTime() + 8 * 60 * 60 * 1000);
      return `${BULAN_ID[wita.getUTCMonth()]} ${wita.getUTCFullYear()}`;
    }
  }
  return str;
}

function toStr(v: unknown): string {
  if (v === null || v === undefined) return '';
  return String(v);
}

function toBool(v: unknown, defaultVal = true): boolean {
  if (v === '' || v === null || v === undefined) return defaultVal;
  if (typeof v === 'boolean') return v;
  return String(v).trim().toUpperCase() === 'TRUE';
}

function toPkBool(v: unknown): boolean {
  if (v === true || v === 1) return true;
  if (v === false || v === 0 || v === null || v === undefined) return false;
  const s = String(v).trim().toUpperCase();
  return (
    s === 'TRUE' ||
    s === 'YA' ||
    s === 'YES' ||
    s === '1' ||
    s === 'V' ||
    s === '✓' ||
    s === 'SUDAH' ||
    s === 'OK' ||
    s === 'LULUS' ||
    s === 'LENGKAP'
  );
}

function toNonNegInt(v: unknown): number {
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.round(n);
}

function normalizeNisn(v: unknown): string {
  const s = toStr(v).trim().replace(/^'+/, '');
  // Google Sheets menghilangkan nol di depan pada NISN 10 digit seperti 0085241238 -> 85241238
  if (/^\d{8,9}$/.test(s)) return s.padStart(10, '0');
  return s;
}

function normalizeIsoDateToYmd(v: unknown): string {
  const s = toStr(v).trim();
  if (!s) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  if (/^\d{4}-\d{2}-\d{2}T/.test(s) || /^(Mon|Tue|Wed|Thu|Fri|Sat|Sun)\s+/i.test(s)) {
    const dt = new Date(s);
    if (!Number.isNaN(dt.getTime())) {
      // Geser ke WITA (UTC+8, Gorontalo) agar tanggal tidak mundur 1 hari
      const wita = new Date(dt.getTime() + 8 * 60 * 60 * 1000);
      const y = wita.getUTCFullYear();
      const m = String(wita.getUTCMonth() + 1).padStart(2, '0');
      const d = String(wita.getUTCDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }
  }
  return s;
}

function normalizeServerData<T>(data: T): T {
  if (!data || typeof data !== 'object') return data;
  const obj = data as Record<string, unknown>;

  if (obj.setting && typeof obj.setting === 'object') {
    const setting = obj.setting as Record<string, unknown>;
    if ('tanggal_cetak' in setting) {
      setting.tanggal_cetak = normalizeTanggalCetak(setting.tanggal_cetak);
    }
  }

  if (Array.isArray(obj.guruList)) {
    obj.guruList = obj.guruList.map((g: Record<string, unknown>) => ({
      ...g,
      id: toStr(g.id),
      nama: toStr(g.nama),
      program_kode: toStr(g.program_kode),
    }));
  }

  if (Array.isArray(obj.siswas)) {
    obj.siswas = obj.siswas.map((s: Record<string, unknown>) => ({
      ...s,
      id: toStr(s.id),
      nisn: normalizeNisn(s.nisn),
      nama: toStr(s.nama),
      kelas: toStr(s.kelas),
      program_kode: toStr(s.program_kode),
      tahun_ajaran: toStr(s.tahun_ajaran),
      jenis_kelamin: toStr(s.jenis_kelamin),
      aktif: toBool(s.aktif, true),
    }));
  }

  if (Array.isArray(obj.gurus)) {
    obj.gurus = obj.gurus.map((g: Record<string, unknown>) => ({
      ...g,
      id: toStr(g.id),
      nama: toStr(g.nama),
      nip: toStr(g.nip),
      program_kode: toStr(g.program_kode),
      aktif: toBool(g.aktif, true),
      wajib_ganti: toBool(g.wajib_ganti, false),
    }));
  }

  if (Array.isArray(obj.dudikas)) {
    obj.dudikas = obj.dudikas.map((d: Record<string, unknown>) => ({
      ...d,
      id: toStr(d.id),
      nama_tempat: toStr(d.nama_tempat),
      alamat: toStr(d.alamat),
      bidang_usaha: toStr(d.bidang_usaha),
      instruktur_nama: toStr(d.instruktur_nama),
      instruktur_nip: toStr(d.instruktur_nip),
      instruktur_jabatan: toStr(d.instruktur_jabatan),
      instruktur_telp: toStr(d.instruktur_telp),
      aktif: toBool(d.aktif, true),
    }));
  }

  if (Array.isArray(obj.programs)) {
    obj.programs = obj.programs.map((p: Record<string, unknown>) => ({
      ...p,
      kode: toStr(p.kode),
      nama: toStr(p.nama),
      nama_dicetak: toStr(p.nama_dicetak),
      kaprog_nama: toStr(p.kaprog_nama),
      kaprog_nip: toStr(p.kaprog_nip),
      aktif: toBool(p.aktif, true),
    }));
  }

  if (Array.isArray(obj.penempatans)) {
    obj.penempatans = obj.penempatans.map((p: Record<string, unknown>) => ({
      ...p,
      id: toStr(p.id),
      siswa_id: toStr(p.siswa_id),
      dudika_id: toStr(p.dudika_id),
      guru_id: toStr(p.guru_id),
      tgl_mulai: normalizeIsoDateToYmd(p.tgl_mulai),
      tgl_selesai: normalizeIsoDateToYmd(p.tgl_selesai),
      tahun_ajaran: toStr(p.tahun_ajaran),
      semester: toStr(p.semester),
      kota_kab: toStr(p.kota_kab),
      proyek: toStr(p.proyek),
      keterangan_status: toStr(p.keterangan_status),
    }));
  }

  if (Array.isArray(obj.users)) {
    obj.users = obj.users.map((u: Record<string, unknown>) => ({
      ...u,
      id: toStr(u.id),
      username: toStr(u.username),
      nama: toStr(u.nama),
      peran: toStr(u.peran),
      program_kode: toStr(u.program_kode),
      nip: toStr(u.nip),
      aktif: toBool(u.aktif, true),
    }));
  }

function toScoreOrNull(v: unknown): number | null {
  if (v === '' || v === null || v === undefined) return null;
  const n = Number(v);
  return Number.isNaN(n) ? null : n;
}

function normalizeNilaiRow(row: Record<string, unknown>, hasKehadiran: boolean) {
  const base: Record<string, unknown> = {
    ...row,
    id: toStr(row.id),
    penempatan_id: toStr(row.penempatan_id),
    skor_1: toScoreOrNull(row.skor_1),
    skor_2: toScoreOrNull(row.skor_2),
    skor_3: toScoreOrNull(row.skor_3),
    skor_4: toScoreOrNull(row.skor_4),
    desk_1: toStr(row.desk_1),
    desk_2: toStr(row.desk_2),
    desk_3: toStr(row.desk_3),
    desk_4: toStr(row.desk_4),
    rata_rata: toScoreOrNull(row.rata_rata),
    locked: toBool(row.locked, false),
    tgl_input: toStr(row.tgl_input),
    input_oleh: toStr(row.input_oleh),
  };
  if (hasKehadiran) {
    base.sakit = Math.max(0, Number(row.sakit || 0));
    base.ijin = Math.max(0, Number(row.ijin || 0));
    base.alpa = Math.max(0, Number(row.alpa || 0));
    base.keterangan = toStr(row.keterangan);
  }
  return base;
}

  if (Array.isArray(obj.nilaiA)) {
    obj.nilaiA = obj.nilaiA.map((n: Record<string, unknown>) => normalizeNilaiRow(n, true));
  }
  if (Array.isArray(obj.nilaiB)) {
    obj.nilaiB = obj.nilaiB.map((n: Record<string, unknown>) => normalizeNilaiRow(n, true));
  }
  if (Array.isArray(obj.nilaiC)) {
    obj.nilaiC = obj.nilaiC.map((n: Record<string, unknown>) => normalizeNilaiRow(n, false));
  }
  if (Array.isArray(obj.rekaps)) {
    obj.rekaps = obj.rekaps.map((r: Record<string, unknown>) => ({
      ...r,
      penempatan_id: toStr(r.penempatan_id),
      A_rata: toScoreOrNull(r.A_rata),
      B_rata: toScoreOrNull(r.B_rata),
      C_rata: toScoreOrNull(r.C_rata),
      nilai_akhir: toScoreOrNull(r.nilai_akhir),
      predikat: toStr(r.predikat),
      status_kelengkapan: toStr(r.status_kelengkapan),
      lengkap: toBool(r.lengkap, false),
      all_locked: toBool(r.all_locked, false),
    }));
  }

  if (obj.pendaftaranSummary && typeof obj.pendaftaranSummary === 'object') {
    const sum = obj.pendaftaranSummary as Record<string, unknown>;
    const ps = (sum.perSyarat && typeof sum.perSyarat === 'object'
      ? sum.perSyarat
      : {}) as Record<string, unknown>;
    obj.pendaftaranSummary = {
      totalSiswa: toNonNegInt(sum.totalSiswa),
      terdaftar: toNonNegInt(sum.terdaftar),
      lulus: toNonNegInt(sum.lulus),
      bisaTerimaRaport: toNonNegInt(sum.bisaTerimaRaport),
      belumLengkap: toNonNegInt(sum.belumLengkap),
      belumDiperiksa: toNonNegInt(sum.belumDiperiksa),
      perSyarat: {
        laporan_lengkap: toNonNegInt(ps.laporan_lengkap),
        jurnal_lengkap: toNonNegInt(ps.jurnal_lengkap),
        nilai_eraport_masuk: toNonNegInt(ps.nilai_eraport_masuk),
        lulus_penampilan: toNonNegInt(ps.lulus_penampilan),
        lulus_atribut: toNonNegInt(ps.lulus_atribut),
        bawa_atk: toNonNegInt(ps.bawa_atk),
      },
    };
  }

  if (Array.isArray(obj.pendaftaranKembali)) {
    obj.pendaftaranKembali = obj.pendaftaranKembali.map((r: Record<string, unknown>) => {
      const checks = [
        toPkBool(r.laporan_lengkap),
        toPkBool(r.jurnal_lengkap),
        toPkBool(r.nilai_eraport_masuk),
        toPkBool(r.lulus_penampilan),
        toPkBool(r.lulus_atribut),
        toPkBool(r.bawa_atk),
      ];
      const count = checks.filter(Boolean).length;
      const skor = Math.round((count / 6) * 100);
      const status =
        count === 6 ? 'LULUS' : count > 0 || toStr(r.catatan).trim() ? 'BELUM_LENGKAP' : 'BELUM_DIPERIKSA';
      return {
        siswa_id: toStr(r.siswa_id).trim(),
        laporan_lengkap: checks[0],
        jurnal_lengkap: checks[1],
        nilai_eraport_masuk: checks[2],
        lulus_penampilan: checks[3],
        lulus_atribut: checks[4],
        bawa_atk: checks[5],
        skor,
        status,
        catatan: toStr(r.catatan),
        penilai: toStr(r.penilai),
        tgl_penilaian: toStr(r.tgl_penilaian),
      };
    });
  }

  if (Array.isArray(obj.logs)) {
    obj.logs = obj.logs.map((l: Record<string, unknown>) => ({
      ...l,
      id: toStr(l.id),
      waktu: toStr(l.waktu),
      user: toStr(l.user),
      aksi: toStr(l.aksi),
      target: toStr(l.target),
      keterangan: toStr(l.keterangan),
    }));
  }

  return data;
}

function isFullAppDataShape(val: unknown): boolean {
  if (!val || typeof val !== 'object') return false;
  const o = val as Record<string, unknown>;
  return Array.isArray(o.siswas) && Array.isArray(o.penempatans) && Boolean(o.setting);
}

export function getGasUrl(): string {
  const custom = localStorage.getItem(GAS_URL_STORAGE_KEY);
  if (custom && custom.trim()) return custom.trim();
  return DEFAULT_GAS_URL;
}

export function setGasUrl(url: string) {
  const cleaned = url.trim();
  if (!cleaned || cleaned === DEFAULT_GAS_URL) {
    localStorage.removeItem(GAS_URL_STORAGE_KEY);
  } else {
    localStorage.setItem(GAS_URL_STORAGE_KEY, cleaned);
  }
}

export function isGasConnected(): boolean {
  const url = getGasUrl();
  return Boolean(url && /^https:\/\/script\.google\.com\/macros\/s\/.+\/exec/.test(url));
}

export function getStoredSessionRaw(): string | null {
  return localStorage.getItem(ACTIVE_SESSION_STORAGE_KEY);
}

export function setStoredSessionRaw(raw: string | null) {
  if (!raw) localStorage.removeItem(ACTIVE_SESSION_STORAGE_KEY);
  else localStorage.setItem(ACTIVE_SESSION_STORAGE_KEY, raw);
}

async function postToGas<T>(
  gasUrl: string,
  action: string,
  payload: Record<string, unknown>,
  token: string
): Promise<ApiResponse<T>> {
  const response = await fetch(gasUrl, {
    method: 'POST',
    redirect: 'follow',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify({ action, payload, token }),
  });

  if (!response.ok) {
    return {
      ok: false,
      message: `Gagal terhubung ke Google Apps Script (HTTP ${response.status}). Periksa koneksi internet Anda.`,
    };
  }

  const json = (await response.json()) as ApiResponse<T>;
  if (json.data) {
    json.data = normalizeServerData(json.data);
  }
  return json;
}

export async function callApi<T = unknown>(
  action: string,
  payload: Record<string, unknown> = {},
  token = '',
  options?: { skipRefresh?: boolean }
): Promise<ApiResponse<T>> {
  const gasUrl = getGasUrl();

  if (gasUrl && /^https:\/\/script\.google\.com\//.test(gasUrl)) {
    try {
      const json = await postToGas<T>(gasUrl, action, payload, token);

      // Pastikan seluruh aksi mutasi GAS selalu mengembalikan FullAppData terbaru
      if (
        json.ok &&
        token &&
        !options?.skipRefresh &&
        FULL_DATA_MUTATION_ACTIONS.has(action) &&
        !isFullAppDataShape(json.data)
      ) {
        const fresh = await postToGas<T>(gasUrl, 'getMaster', {}, token);
        if (fresh.ok && fresh.data) {
          return {
            ok: true,
            data: fresh.data,
            message: json.message,
          };
        }
        return {
          ok: true,
          message: json.message,
        };
      }

      return json;
    } catch (err) {
      return {
        ok: false,
        message:
          err instanceof Error
            ? `Koneksi ke server Google Spreadsheet gagal: ${err.message}. Silakan coba lagi.`
            : 'Koneksi ke server Google Spreadsheet gagal. Silakan coba lagi.',
      };
    }
  }

  return executeLocalAction(action, payload, token) as Promise<ApiResponse<T>>;
}

export async function testGasConnection(url: string): Promise<ApiResponse> {
  const cleaned = url.trim();
  if (!/^https:\/\/script\.google\.com\/macros\/s\/.+\/exec/.test(cleaned)) {
    return {
      ok: false,
      message:
        'Format URL tidak valid. URL Web App harus diawali https://script.google.com/macros/s/... dan diakhiri /exec.',
    };
  }
  try {
    const res = await fetch(cleaned, { method: 'GET', redirect: 'follow' });
    if (!res.ok) {
      return { ok: false, message: `Server merespons status HTTP ${res.status}.` };
    }
    const data = await res.json();
    if (data && data.ok) {
      return {
        ok: true,
        message: 'Koneksi ke Google Apps Script & Spreadsheet berhasil diverifikasi!',
      };
    }
    return { ok: false, message: data?.message || 'Respons server tidak sesuai format API PKL.' };
  } catch {
    return {
      ok: false,
      message:
        'Tidak dapat menghubungi URL Web App. Pastikan akses deployment disetel ke "Siapa saja (Anyone)".',
    };
  }
}
