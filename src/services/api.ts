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
      return `${BULAN_ID[dt.getMonth()]} ${dt.getFullYear()}`;
    }
  }
  return str;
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
