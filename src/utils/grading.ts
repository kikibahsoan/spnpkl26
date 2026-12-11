import {
  NilaiAB,
  NilaiC,
  ProgramKeahlian,
  RekapItem,
  SchoolSetting,
  TujuanPembelajaran,
} from '../types/pkl';

export const DEFAULT_SETTING: SchoolSetting = {
  nama_sekolah: 'SMK NEGERI 2 GORONTALO',
  pemerintah: 'PEMERINTAH PROVINSI GORONTALO',
  dinas: 'DINAS PENDIDIKAN DAN KEBUDAYAAN',
  alamat: 'Jl. Drs. Achmad Nadjamudin, Kel. Limba U2, Kec. Kota Selatan',
  email: 'smknduagorontalo@gmail.com',
  kota: 'KOTA GORONTALO',
  kota_ttd: 'Gorontalo',
  tahun_ajaran: '2026/2027',
  semester: 'Ganjil',
  tanggal_cetak: 'Desember 2026',
  logo_sekolah_url: './assets/aistudio/logo_new_smk2_5b44968e.png',
  logo_provinsi_url: './assets/aistudio/PROV_GORONTALO_PNG_08adbe2b.png',
  bobot_A: 60,
  bobot_B: 20,
  bobot_C: 20,
  instruktur_login_aktif: false,
  siswa_login_aktif: false,
  kaprog_bisa_edit: false,
  password_awal_guru: 'PKL26',
  template_desk_A: 'Sangat baik dalam {elemen}.',
  template_desk_B: 'Baik dalam {elemen}.',
  template_desk_C: 'Cukup dalam {elemen}, perlu ditingkatkan.',
  template_desk_D: 'Kurang dalam {elemen}, perlu bimbingan lebih lanjut.',
};

export const DEFAULT_PROGRAMS: ProgramKeahlian[] = [
  {
    kode: 'KUL',
    nama: 'Kuliner',
    nama_dicetak: 'Kuliner',
    kaprog_nama: 'Hj. Rahmawati Hasan, S.Pd',
    kaprog_nip: '197804122005012011',
    aktif: true,
  },
  {
    kode: 'BUS',
    nama: 'Busana',
    nama_dicetak: 'Busana',
    kaprog_nama: 'Dra. Sri Wahyuni Mokodompit',
    kaprog_nip: '197509182003122006',
    aktif: true,
  },
  {
    kode: 'KEC',
    nama: 'Kecantikan',
    nama_dicetak: 'Kecantikan',
    kaprog_nama: 'Nurlaila Pakaya, S.Pd',
    kaprog_nip: '198106252006042014',
    aktif: true,
  },
  {
    kode: 'HOT',
    nama: 'Perhotelan',
    nama_dicetak: 'Perhotelan',
    kaprog_nama: 'Ismail Daud, S.Par, M.Pd',
    kaprog_nip: '198002142008011009',
    aktif: true,
  },
  {
    kode: 'APHP',
    nama: 'APHP',
    nama_dicetak: 'Agribisnis Pengolahan Hasil Pertanian',
    kaprog_nama: 'Ir. Hj. Fatmawati Yunus, M.P',
    kaprog_nip: '197611032005012008',
    aktif: true,
  },
  {
    kode: 'DKV',
    nama: 'DKV',
    nama_dicetak: 'Desain Komunikasi Visual',
    kaprog_nama: 'Rizaldy Ibrahim, S.Kom, M.Pd',
    kaprog_nip: '198508192010011007',
    aktif: true,
  },
];

export const DEFAULT_ELEMEN_A: [string, string, string, string] = [
  'Menerapkan soft skills yang dibutuhkan dalam dunia kerja (tempat PKL)',
  'Menerapkan norma, POS dan K3LH yang ada pada dunia kerja (tempat PKL)',
  'Menerapkan kompetensi teknis yang sudah dipelajari di sekolah dan/atau baru dipelajari pada dunia kerja (tempat PKL)',
  'Memahami alur bisnis dunia kerja tempat PKL',
];

export const DEFAULT_ELEMEN_B: [string, string, string, string] = [
  'Internalisasi dan penerapan soft skills',
  'Penerapan Hard Skills',
  'Peningkatan dan pengembangan hard skills',
  'Penyiapan kemandirian Berwirausaha/ Memahami alur bisnis dunia kerja tempat PKL',
];

export const DEFAULT_ELEMEN_C: [string, string, string, string] = [
  'Sikap/Penampilan',
  'Penguasaan Teori',
  'Sistematika penulisan dan isi laporan',
  'Penjelasan analisis kewirausahaan',
];

export const DEFAULT_TEKS_TP: [string, string, string, string] = [
  'Peserta didik mampu menerapkan etika berkomunikasi secara lisan atau tulisan, integritas (antara lain jujur, disiplin, komitmen, dan tanggungjawab) etos kerja, bekerja secara mandiri dan/atau secara tim, kepedulian social dan lingkungan, serta ketaatan terhadap norma, K3LH, dan POS yang berlaku didunia kerja',
  'Peserta didik mampu menerapkan kompetensi teknis pada pekerjaan sesuai POS yang berlaku di dunia kerja',
  'Peserta didik mampu menerapkan kompetensi teknis baru/atau kompetensi teknis yang belum tuntas dipelajari disatuan sesuai konsentrasi keahlian',
  'Peserta didik mampu melakukan analisis usaha terkait dunia kerja secara mandiri',
];

export function createDefaultTPsForPrograms(programs: ProgramKeahlian[]): TujuanPembelajaran[] {
  const result: TujuanPembelajaran[] = [];
  for (const prog of programs) {
    ([1, 2, 3, 4] as const).forEach((urutan, idx) => {
      result.push({
        id: `TP-${prog.kode}-${urutan}`,
        program_kode: prog.kode,
        urutan,
        teks_tp: DEFAULT_TEKS_TP[idx],
        label_elemen_A: DEFAULT_ELEMEN_A[idx],
        label_elemen_B: DEFAULT_ELEMEN_B[idx],
        label_elemen_C: DEFAULT_ELEMEN_C[idx],
      });
    });
  }
  return result;
}

export function round2(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

export function roundDisplay(val: number | null | undefined): number | null {
  if (val === null || val === undefined || Number.isNaN(val)) return null;
  return Math.round(val);
}

export function getPredikat(score: number | null | undefined): {
  huruf: 'A' | 'B' | 'C' | 'D' | '';
  kategori: string;
} {
  if (score === null || score === undefined || Number.isNaN(score)) {
    return { huruf: '', kategori: '' };
  }
  const rounded = Math.round(score);
  if (rounded >= 86) return { huruf: 'A', kategori: 'Memuaskan' };
  if (rounded >= 71) return { huruf: 'B', kategori: 'Baik' };
  if (rounded >= 56) return { huruf: 'C', kategori: 'Cukup' };
  return { huruf: 'D', kategori: 'Kurang' };
}

export function generateAutoDeskripsi(
  score: number | null | undefined,
  elemenText: string,
  setting: SchoolSetting
): string {
  if (score === null || score === undefined || Number.isNaN(score)) return '';
  const { huruf } = getPredikat(score);
  const templateMap: Record<string, string> = {
    A: setting.template_desk_A || DEFAULT_SETTING.template_desk_A,
    B: setting.template_desk_B || DEFAULT_SETTING.template_desk_B,
    C: setting.template_desk_C || DEFAULT_SETTING.template_desk_C,
    D: setting.template_desk_D || DEFAULT_SETTING.template_desk_D,
  };
  const tpl = templateMap[huruf] || '';
  return tpl.replace(/\{elemen\}/gi, elemenText);
}

export function isValidScore(val: unknown): val is number {
  if (val === null || val === undefined || val === '') return false;
  const num = Number(val);
  return !Number.isNaN(num) && num >= 0 && num <= 100;
}

export function calcRataNilai(
  s1: number | null,
  s2: number | null,
  s3: number | null,
  s4: number | null
): number | null {
  if (!isValidScore(s1) || !isValidScore(s2) || !isValidScore(s3) || !isValidScore(s4)) {
    return null;
  }
  return round2((Number(s1) + Number(s2) + Number(s3) + Number(s4)) / 4);
}

export function computeRekap(
  penempatanId: string,
  a: NilaiAB | null | undefined,
  b: NilaiAB | null | undefined,
  c: NilaiC | null | undefined,
  setting: SchoolSetting
): RekapItem {
  const wA = (Number(setting.bobot_A) || 60) / 100;
  const wB = (Number(setting.bobot_B) || 20) / 100;
  const wC = (Number(setting.bobot_C) || 20) / 100;

  const hasA = Boolean(
    a &&
      isValidScore(a.skor_1) &&
      isValidScore(a.skor_2) &&
      isValidScore(a.skor_3) &&
      isValidScore(a.skor_4)
  );
  const hasB = Boolean(
    b &&
      isValidScore(b.skor_1) &&
      isValidScore(b.skor_2) &&
      isValidScore(b.skor_3) &&
      isValidScore(b.skor_4)
  );
  const hasC = Boolean(
    c &&
      isValidScore(c.skor_1) &&
      isValidScore(c.skor_2) &&
      isValidScore(c.skor_3) &&
      isValidScore(c.skor_4)
  );

  const A_rata = hasA && a ? calcRataNilai(a.skor_1, a.skor_2, a.skor_3, a.skor_4) : null;
  const B_rata = hasB && b ? calcRataNilai(b.skor_1, b.skor_2, b.skor_3, b.skor_4) : null;
  const C_rata = hasC && c ? calcRataNilai(c.skor_1, c.skor_2, c.skor_3, c.skor_4) : null;

  const kurang: ('A' | 'B' | 'C')[] = [];
  if (!hasA) kurang.push('A');
  if (!hasB) kurang.push('B');
  if (!hasC) kurang.push('C');

  const lengkap = kurang.length === 0;
  let status_kelengkapan = 'Lengkap';
  if (kurang.length === 3) {
    status_kelengkapan = 'Belum ada nilai';
  } else if (kurang.length > 0) {
    status_kelengkapan = `Belum lengkap (kurang: ${kurang.join(', ')})`;
  }

  const calcTp = (
    va: number | null | undefined,
    vb: number | null | undefined,
    vc: number | null | undefined
  ): number | null => {
    if (!lengkap) return null;
    if (!isValidScore(va) || !isValidScore(vb) || !isValidScore(vc)) return null;
    return round2(wA * Number(va) + wB * Number(vb) + wC * Number(vc));
  };

  const tp1_A = hasA && a ? Number(a.skor_1) : null;
  const tp2_A = hasA && a ? Number(a.skor_2) : null;
  const tp3_A = hasA && a ? Number(a.skor_3) : null;
  const tp4_A = hasA && a ? Number(a.skor_4) : null;

  const tp1_B = hasB && b ? Number(b.skor_1) : null;
  const tp2_B = hasB && b ? Number(b.skor_2) : null;
  const tp3_B = hasB && b ? Number(b.skor_3) : null;
  const tp4_B = hasB && b ? Number(b.skor_4) : null;

  const tp1_C = hasC && c ? Number(c.skor_1) : null;
  const tp2_C = hasC && c ? Number(c.skor_2) : null;
  const tp3_C = hasC && c ? Number(c.skor_3) : null;
  const tp4_C = hasC && c ? Number(c.skor_4) : null;

  const tp1_akhir = calcTp(tp1_A, tp1_B, tp1_C);
  const tp2_akhir = calcTp(tp2_A, tp2_B, tp2_C);
  const tp3_akhir = calcTp(tp3_A, tp3_B, tp3_C);
  const tp4_akhir = calcTp(tp4_A, tp4_B, tp4_C);

  const nilai_akhir =
    lengkap &&
    tp1_akhir !== null &&
    tp2_akhir !== null &&
    tp3_akhir !== null &&
    tp4_akhir !== null
      ? round2((tp1_akhir + tp2_akhir + tp3_akhir + tp4_akhir) / 4)
      : null;

  const predikat = lengkap ? getPredikat(nilai_akhir).huruf : '';
  const all_locked = Boolean(lengkap && a?.locked && b?.locked && c?.locked);

  return {
    penempatan_id: penempatanId,
    A_rata,
    B_rata,
    C_rata,
    nilai_akhir,
    predikat,
    status_kelengkapan,
    lengkap,
    kurang,
    tgl_hitung: new Date().toISOString(),
    tp1_A,
    tp1_B,
    tp1_C,
    tp1_akhir,
    tp2_A,
    tp2_B,
    tp2_C,
    tp2_akhir,
    tp3_A,
    tp3_B,
    tp3_C,
    tp3_akhir,
    tp4_A,
    tp4_B,
    tp4_C,
    tp4_akhir,
    all_locked,
  };
}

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

export function formatTanggalID(isoDate: string | undefined | null): string {
  if (!isoDate) return '—';
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate.trim());
  if (!match) return isoDate;
  const year = Number(match[1]);
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  if (monthIdx < 0 || monthIdx > 11) return isoDate;
  return `${day} ${BULAN_ID[monthIdx]} ${year}`;
}

export function formatDateTimeID(iso: string | undefined | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${d.getDate()} ${BULAN_ID[d.getMonth()]} ${d.getFullYear()} ${String(
    d.getHours()
  ).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export const PROGRAM_META: Record<
  string,
  { color: string; bgSoft: string; textColor: string; barColor: string }
> = {
  KUL: {
    color: '#C2410C',
    bgSoft: 'bg-orange-50',
    textColor: 'text-orange-700',
    barColor: 'bg-orange-600',
  },
  BUS: {
    color: '#BE185D',
    bgSoft: 'bg-pink-50',
    textColor: 'text-pink-700',
    barColor: 'bg-pink-600',
  },
  KEC: {
    color: '#7E22CE',
    bgSoft: 'bg-purple-50',
    textColor: 'text-purple-700',
    barColor: 'bg-purple-600',
  },
  HOT: {
    color: '#0369A1',
    bgSoft: 'bg-sky-50',
    textColor: 'text-sky-700',
    barColor: 'bg-sky-600',
  },
  APHP: {
    color: '#15803D',
    bgSoft: 'bg-emerald-50',
    textColor: 'text-emerald-700',
    barColor: 'bg-emerald-600',
  },
  DKV: {
    color: '#1D4ED8',
    bgSoft: 'bg-blue-50',
    textColor: 'text-blue-700',
    barColor: 'bg-blue-600',
  },
};

export function exportRowsToCSV(filename: string, headers: string[], rows: (string | number)[][]) {
  const escapeCell = (cell: string | number | null | undefined): string => {
    const str = cell === null || cell === undefined ? '' : String(cell);
    if (/[",\n\r;]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvContent =
    '\uFEFF' +
    [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join(
      '\r\n'
    );
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
