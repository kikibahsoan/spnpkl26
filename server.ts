import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT || 3000);

interface ElemenInput {
  label: string;
  skor: number | null;
  deskripsi?: string;
}

interface KeteranganPklRequest {
  namaSiswa?: string;
  kelas?: string;
  programKeahlian?: string;
  tempatPkl?: string;
  komponen?: 'A' | 'B';
  elemen?: ElemenInput[];
  rataRata?: number | null;
  predikat?: string;
  kehadiran?: {
    sakit?: number;
    ijin?: number;
    alpa?: number;
  };
}

let cachedAi: GoogleGenAI | null = null;
function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  if (!cachedAi) {
    cachedAi = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return cachedAi;
}

function sanitizeText(value: unknown, maxLen = 180): string {
  return String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function sanitizeNonNegInt(value: unknown): number {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(365, Math.floor(n));
}

function sanitizeScore(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0 || n > 100) return null;
  return Math.round(n * 100) / 100;
}

async function generateKeteranganWithRetry(
  ai: GoogleGenAI,
  systemInstruction: string,
  userPrompt: string
): Promise<string> {
  const maxAttempts = 2;
  let lastError: unknown = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-3.5-flash-lite',
        system_instruction: systemInstruction,
        input: userPrompt,
        store: false,
      });

      const text = (interaction.output_text ?? '')
        .replace(/^(berikut\s+(adalah|ini)\b[^:\n]*:\s*)/i, '')
        .replace(/^(catatan|keterangan)\s*:\s*/i, '')
        .replace(/^["'“”]+|["'“”]+$/g, '')
        .replace(/\s+/g, ' ')
        .trim();

      if (!text) {
        throw new Error('Model tidak mengembalikan teks keterangan.');
      }
      return text;
    } catch (err) {
      lastError = err;
      const status =
        typeof err === 'object' && err !== null && 'status' in err
          ? Number((err as { status?: unknown }).status)
          : typeof err === 'object' && err !== null && 'statusCode' in err
            ? Number((err as { statusCode?: unknown }).statusCode)
            : 0;
      const isTransient = status === 0 || status >= 500;
      if (attempt < maxAttempts && isTransient) {
        await new Promise((resolve) => setTimeout(resolve, 600 * attempt));
        continue;
      }
      throw err;
    }
  }

  throw lastError;
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

  app.post('/api/gemini/keterangan-pkl', async (req, res) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        ok: false,
        message:
          'GEMINI_API_KEY belum terkonfigurasi pada server. Silakan periksa pengaturan API key di Settings > Secrets.',
      });
      return;
    }

    const body = (req.body || {}) as KeteranganPklRequest;
    const komponen = body.komponen === 'B' ? 'B' : 'A';
    const namaSiswa = sanitizeText(body.namaSiswa, 120) || 'Peserta Didik';
    const kelas = sanitizeText(body.kelas, 40);
    const programKeahlian = sanitizeText(body.programKeahlian, 100);
    const tempatPkl = sanitizeText(body.tempatPkl, 120);
    const predikat = sanitizeText(body.predikat, 40);

    const rawElemen = Array.isArray(body.elemen) ? body.elemen.slice(0, 4) : [];
    const elemen = rawElemen.map((el, idx) => ({
      label: sanitizeText(el?.label, 160) || `Elemen ${idx + 1}`,
      skor: sanitizeScore(el?.skor),
    }));

    const validScores = elemen
      .map((e) => e.skor)
      .filter((s): s is number => s !== null);

    if (validScores.length === 0) {
      res.status(400).json({
        ok: false,
        message:
          'Masukkan minimal satu skor elemen (0–100) sebelum menggunakan Generate AI.',
      });
      return;
    }

    const rataRata =
      sanitizeScore(body.rataRata) ??
      Math.round((validScores.reduce((sum, v) => sum + v, 0) / validScores.length) * 100) /
        100;

    const sakit = sanitizeNonNegInt(body.kehadiran?.sakit);
    const ijin = sanitizeNonNegInt(body.kehadiran?.ijin);
    const alpa = sanitizeNonNegInt(body.kehadiran?.alpa);
    const totalAbsen = sakit + ijin + alpa;

    const sumberPenilaian =
      komponen === 'A'
        ? 'Penilaian Instruktur DUDIKA (Nilai A)'
        : 'Penilaian Observasi Guru Pembimbing (Nilai B)';

    const elemenLines = elemen
      .map(
        (e, i) =>
          `${i + 1}. ${e.label}: ${e.skor !== null ? e.skor : 'belum diisi'}`
      )
      .join('\n');

    const systemInstruction = [
      'Anda adalah guru pembimbing/instruktur PKL SMK di Indonesia yang menulis "Keterangan Tambahan" resmi pada lembar penilaian Praktik Kerja Lapangan (PKL).',
      'Aturan penulisan:',
      '- Tulis dalam Bahasa Indonesia yang formal, objektif, santun, dan konstruktif.',
      '- Panjang tepat 2 sampai 3 kalimat ringkas (sekitar 35–65 kata) dalam satu paragraf utuh.',
      '- Jangan gunakan bullet point, penomoran, markdown, tanda bintang, tanda kutip, atau awalan seperti "Keterangan:".',
      '- Kaitkan secara spesifik dengan capaian nilai (termasuk aspek yang menonjol atau perlu ditingkatkan) dan kondisi kehadiran (Sakit, Ijin, Tanpa Keterangan/Alpa).',
      '- Jika Sakit=0, Ijin=0, dan Tanpa Keterangan=0, apresiasi kedisiplinan dan kehadiran penuh peserta didik.',
      '- Jika ada Tanpa Keterangan (Alpa > 0), berikan catatan pembinaan kedisiplinan secara bijak dan membangun.',
      '- Jika hanya ada Sakit atau Ijin (Alpa = 0), catat kehadiran secara proporsional tanpa menyalahkan.',
    ].join('\n');

    const userPrompt = [
      `Susun Keterangan Tambahan untuk ${sumberPenilaian} berdasarkan data berikut:`,
      `Nama Peserta Didik: ${namaSiswa}`,
      kelas ? `Kelas: ${kelas}` : '',
      programKeahlian ? `Program Keahlian: ${programKeahlian}` : '',
      tempatPkl ? `Tempat PKL (DUDIKA): ${tempatPkl}` : '',
      `Rincian Skor Elemen:\n${elemenLines}`,
      `Rata-rata Skor: ${rataRata}${predikat ? ` (${predikat})` : ''}`,
      `Kehadiran: Sakit ${sakit} hari, Ijin ${ijin} hari, Tanpa Keterangan (Alpa) ${alpa} hari (Total ketidakhadiran: ${totalAbsen} hari).`,
    ]
      .filter(Boolean)
      .join('\n');

    try {
      const keterangan = await generateKeteranganWithRetry(
        ai,
        systemInstruction,
        userPrompt
      );
      res.json({ ok: true, keterangan });
    } catch (err: unknown) {
      const status =
        typeof err === 'object' && err !== null && 'status' in err
          ? Number((err as { status?: unknown }).status)
          : 500;
      const errMsg =
        err instanceof Error ? err.message : 'Terjadi kesalahan saat memanggil layanan AI.';

      if (status === 400 || status === 403) {
        res.status(status).json({
          ok: false,
          message:
            'Akses Gemini API ditolak atau API key tidak valid. Periksa API key pada Settings > Secrets.',
        });
        return;
      }
      if (status === 429) {
        res.status(429).json({
          ok: false,
          message:
            'Kuota Gemini API sedang penuh (rate limit). Silakan coba beberapa saat lagi.',
        });
        return;
      }
      res.status(502).json({
        ok: false,
        message: `Gagal membuat keterangan AI: ${errMsg}`,
      });
    }
  });

  app.post('/api/gemini/catatan-raport', async (req, res) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        ok: false,
        message:
          'GEMINI_API_KEY belum terkonfigurasi pada server. Silakan periksa pengaturan API key di Settings > Secrets.',
      });
      return;
    }

    const body = (req.body || {}) as {
      namaSiswa?: string;
      kelas?: string;
      programKeahlian?: string;
      tempatPkl?: string;
      proyek?: string;
      nilaiAkhir?: number | null;
      predikat?: string;
      tpItems?: Array<{ tujuan?: string; skor?: number | null; deskripsi?: string }>;
      kehadiran?: { sakit?: number; ijin?: number; alpa?: number };
    };

    const namaSiswa = sanitizeText(body.namaSiswa, 120) || 'Peserta Didik';
    const kelas = sanitizeText(body.kelas, 40);
    const programKeahlian = sanitizeText(body.programKeahlian, 100);
    const tempatPkl = sanitizeText(body.tempatPkl, 120);
    const proyek = sanitizeText(body.proyek, 140);
    const predikat = sanitizeText(body.predikat, 50);

    const rawItems = Array.isArray(body.tpItems) ? body.tpItems.slice(0, 4) : [];
    const tpItems = rawItems.map((item, idx) => ({
      tujuan: sanitizeText(item?.tujuan, 220) || `Tujuan Pembelajaran ${idx + 1}`,
      skor: sanitizeScore(item?.skor),
      deskripsi: sanitizeText(item?.deskripsi, 260),
    }));

    const validScores = tpItems
      .map((t) => t.skor)
      .filter((s): s is number => s !== null);
    const nilaiAkhir =
      sanitizeScore(body.nilaiAkhir) ??
      (validScores.length > 0
        ? Math.round((validScores.reduce((a, b) => a + b, 0) / validScores.length) * 100) / 100
        : null);

    if (nilaiAkhir === null && validScores.length === 0) {
      res.status(400).json({
        ok: false,
        message: 'Nilai raport belum lengkap untuk membuat catatan AI.',
      });
      return;
    }

    const sakit = sanitizeNonNegInt(body.kehadiran?.sakit);
    const ijin = sanitizeNonNegInt(body.kehadiran?.ijin);
    const alpa = sanitizeNonNegInt(body.kehadiran?.alpa);

    const tpSummary = tpItems
      .map(
        (t, i) =>
          `${i + 1}. ${t.tujuan} | Skor Akhir: ${t.skor ?? '-'} | Deskripsi: ${t.deskripsi || '-'}`
      )
      .join('\n');

    const systemInstruction = [
      'Anda adalah tim pembimbing PKL SMK di Indonesia yang menulis "Catatan" resmi pada dokumen Rekap Akhir Penilaian PKL (Raport PKL).',
      'Aturan penulisan:',
      '- Tulis dalam Bahasa Indonesia yang formal, objektif, memotivasi, dan profesional.',
      '- Panjang tepat 2 sampai 3 kalimat ringkas (sekitar 30–60 kata) dalam satu paragraf utuh.',
      '- Rangkum capaian keseluruhan peserta didik berdasarkan nilai akhir (60% DUDI + 20% Observasi + 20% Presentasi), deskripsi keempat Tujuan Pembelajaran, serta kondisi kehadiran.',
      '- Berikan arahan pengembangan soft skills, hard skills, atau kesiapan kerja/wirausaha yang selaras dengan capaian nilai peserta didik.',
      '- Langsung tulis isi paragraf catatan saja. Jangan gunakan kalimat pengantar (seperti "Berikut adalah..."), bullet point, penomoran, markdown, tanda bintang, tanda kutip, atau awalan "Catatan:".',
    ].join('\n');

    const userPrompt = [
      'Susun Catatan Raport PKL berdasarkan rangkuman penilaian akhir berikut:',
      `Nama Peserta Didik: ${namaSiswa}`,
      kelas ? `Kelas: ${kelas}` : '',
      programKeahlian ? `Program Keahlian: ${programKeahlian}` : '',
      tempatPkl ? `Tempat PKL: ${tempatPkl}` : '',
      proyek ? `Pekerjaan / Proyek: ${proyek}` : '',
      `Rincian Tujuan Pembelajaran, Skor Raport, dan Deskripsi:\n${tpSummary}`,
      `Nilai Akhir Keseluruhan: ${nilaiAkhir ?? '-'}${predikat ? ` (${predikat})` : ''}`,
      `Kehadiran: Sakit ${sakit} hari, Ijin ${ijin} hari, Alpa ${alpa} hari.`,
    ]
      .filter(Boolean)
      .join('\n');

    try {
      const catatan = await generateKeteranganWithRetry(
        ai,
        systemInstruction,
        userPrompt
      );
      res.json({ ok: true, catatan });
    } catch (err: unknown) {
      const status =
        typeof err === 'object' && err !== null && 'status' in err
          ? Number((err as { status?: unknown }).status)
          : 500;
      const errMsg =
        err instanceof Error ? err.message : 'Terjadi kesalahan saat memanggil layanan AI.';

      if (status === 400 || status === 403) {
        res.status(status).json({
          ok: false,
          message:
            'Akses Gemini API ditolak atau API key tidak valid. Periksa API key pada Settings > Secrets.',
        });
        return;
      }
      if (status === 429) {
        res.status(429).json({
          ok: false,
          message:
            'Kuota Gemini API sedang penuh (rate limit). Silakan coba beberapa saat lagi.',
        });
        return;
      }
      res.status(502).json({
        ok: false,
        message: `Gagal membuat catatan raport AI: ${errMsg}`,
      });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(__dirname, 'dist');

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
