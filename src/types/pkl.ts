export type UserRole = 'admin' | 'kaprog' | 'guru' | 'instruktur' | 'siswa';

export type ProgramKode = 'DKV' | string;

export interface SchoolSetting {
  nama_sekolah: string;
  pemerintah: string;
  dinas: string;
  alamat: string;
  email: string;
  kota: string;
  kota_ttd: string;
  tahun_ajaran: string;
  semester: string;
  tanggal_cetak: string;
  logo_sekolah_url: string;
  logo_provinsi_url: string;
  bobot_A: number;
  bobot_B: number;
  bobot_C: number;
  instruktur_login_aktif: boolean;
  siswa_login_aktif: boolean;
  kaprog_bisa_edit: boolean;
  password_awal_guru: string;
  template_desk_A: string;
  template_desk_B: string;
  template_desk_C: string;
  template_desk_D: string;
}

export interface ProgramKeahlian {
  kode: string;
  nama: string;
  nama_dicetak: string;
  kaprog_nama: string;
  kaprog_nip: string;
  aktif: boolean;
  created_at?: string;
  updated_at?: string;
  updated_by?: string;
}

export interface TujuanPembelajaran {
  id: string;
  program_kode: string;
  urutan: 1 | 2 | 3 | 4;
  teks_tp: string;
  label_elemen_A: string;
  label_elemen_B: string;
  label_elemen_C: string;
  created_at?: string;
  updated_at?: string;
  updated_by?: string;
}

export interface UserAccount {
  id: string;
  username: string;
  password_hash?: string;
  salt?: string;
  nama: string;
  peran: UserRole;
  program_kode: string;
  nip: string;
  aktif: boolean;
  last_login?: string;
  created_at?: string;
  updated_at?: string;
  updated_by?: string;
}

export interface GuruPembimbing {
  id: string;
  nama: string;
  nip: string;
  program_kode: string;
  password_hash?: string;
  salt?: string;
  wajib_ganti: boolean;
  gagal_login: number;
  terkunci_sampai: string;
  user_id?: string;
  aktif?: boolean;
  created_at?: string;
  updated_at?: string;
  updated_by?: string;
}

export interface Siswa {
  id: string;
  nisn: string;
  nama: string;
  kelas: string;
  program_kode: string;
  tahun_ajaran: string;
  aktif: boolean;
  jenis_kelamin?: 'L' | 'P';
  is_sample?: boolean;
  created_at?: string;
  updated_at?: string;
  updated_by?: string;
}

export interface Dudika {
  id: string;
  nama_tempat: string;
  alamat: string;
  bidang_usaha: string;
  instruktur_nama: string;
  instruktur_nip?: string;
  instruktur_jabatan: string;
  instruktur_telp: string;
  user_id_instruktur?: string;
  aktif?: boolean;
  is_sample?: boolean;
  created_at?: string;
  updated_at?: string;
  updated_by?: string;
}

export interface Penempatan {
  id: string;
  siswa_id: string;
  dudika_id: string;
  guru_id: string;
  tgl_mulai: string; // YYYY-MM-DD
  tgl_selesai: string; // YYYY-MM-DD
  tahun_ajaran: string;
  semester: string;
  kota_kab?: string;
  proyek?: string;
  keterangan_status?: string;
  is_sample?: boolean;
  created_at?: string;
  updated_at?: string;
  updated_by?: string;
}

export interface NilaiAB {
  id: string;
  penempatan_id: string;
  skor_1: number | null;
  skor_2: number | null;
  skor_3: number | null;
  skor_4: number | null;
  desk_1: string;
  desk_2: string;
  desk_3: string;
  desk_4: string;
  rata_rata: number | null;
  sakit: number;
  ijin: number;
  alpa: number;
  keterangan: string;
  locked: boolean;
  tgl_input: string;
  input_oleh: string;
  created_at?: string;
  updated_at?: string;
  updated_by?: string;
}

export interface NilaiC {
  id: string;
  penempatan_id: string;
  skor_1: number | null;
  skor_2: number | null;
  skor_3: number | null;
  skor_4: number | null;
  desk_1: string;
  desk_2: string;
  desk_3: string;
  desk_4: string;
  rata_rata: number | null;
  locked: boolean;
  tgl_input: string;
  input_oleh: string;
  created_at?: string;
  updated_at?: string;
  updated_by?: string;
}

export interface RekapItem {
  penempatan_id: string;
  A_rata: number | null;
  B_rata: number | null;
  C_rata: number | null;
  nilai_akhir: number | null;
  predikat: 'A' | 'B' | 'C' | 'D' | '';
  status_kelengkapan: string;
  lengkap: boolean;
  kurang: ('A' | 'B' | 'C')[];
  tgl_hitung: string;
  tp1_A: number | null;
  tp1_B: number | null;
  tp1_C: number | null;
  tp1_akhir: number | null;
  tp2_A: number | null;
  tp2_B: number | null;
  tp2_C: number | null;
  tp2_akhir: number | null;
  tp3_A: number | null;
  tp3_B: number | null;
  tp3_C: number | null;
  tp3_akhir: number | null;
  tp4_A: number | null;
  tp4_B: number | null;
  tp4_C: number | null;
  tp4_akhir: number | null;
  all_locked: boolean;
}

export interface LogEntry {
  id: string;
  waktu: string;
  user: string;
  aksi: string;
  target: string;
  keterangan: string;
}

export interface AuthSession {
  token: string;
  expires_at: string;
  user: {
    id: string;
    username: string;
    nama: string;
    peran: UserRole;
    program_kode: string;
    nip: string;
    guru_id?: string;
    dudika_id?: string;
    siswa_id?: string;
    wajib_ganti?: boolean;
  };
}

export interface PendaftaranKembaliSummary {
  totalSiswa: number;
  terdaftar: number;
  lulus: number;
  bisaTerimaRaport: number;
  belumLengkap: number;
  belumDiperiksa: number;
  perSyarat: {
    laporan_lengkap: number;
    jurnal_lengkap: number;
    nilai_eraport_masuk: number;
    lulus_penampilan: number;
    lulus_atribut: number;
    bawa_atk: number;
  };
}

export interface PublicMasterData {
  setting: SchoolSetting;
  guruList: Array<{ id: string; nama: string; program_kode: string }>;
  programs: ProgramKeahlian[];
  pendaftaranSummary?: PendaftaranKembaliSummary;
}

export interface FullAppData {
  setting: SchoolSetting;
  programs: ProgramKeahlian[];
  tps: TujuanPembelajaran[];
  users: UserAccount[];
  gurus: GuruPembimbing[];
  siswas: Siswa[];
  dudikas: Dudika[];
  penempatans: Penempatan[];
  nilaiA: NilaiAB[];
  nilaiB: NilaiAB[];
  nilaiC: NilaiC[];
  rekaps: RekapItem[];
  pendaftaranKembali?: PendaftaranKembaliRecord[];
  logs: LogEntry[];
}

export interface ApiResponse<T = unknown> {
  ok: boolean;
  data?: T;
  message?: string;
}

export interface RaportBundle {
  penempatan: Penempatan;
  siswa: Siswa;
  dudika: Dudika;
  guru: GuruPembimbing | null;
  program: ProgramKeahlian;
  tps: TujuanPembelajaran[];
  nilaiA: NilaiAB | null;
  nilaiB: NilaiAB | null;
  nilaiC: NilaiC | null;
  rekap: RekapItem;
  setting: SchoolSetting;
}

export interface PendaftaranKembaliRecord {
  siswa_id: string;
  laporan_lengkap: boolean;
  jurnal_lengkap: boolean;
  nilai_eraport_masuk: boolean;
  lulus_penampilan: boolean;
  lulus_atribut: boolean;
  bawa_atk: boolean;
  skor: number;
  status: 'LULUS' | 'BELUM_LENGKAP' | 'BELUM_DIPERIKSA';
  catatan: string;
  penilai: string;
  tgl_penilaian: string;
}

export interface PendaftaranKembaliData extends FullAppData {
  pendaftaranKembali: PendaftaranKembaliRecord[];
}

export type NavSection =
  | 'dashboard'
  | 'hasil_tka'
  | 'master'
  | 'penempatan'
  | 'nilai'
  | 'rekap'
  | 'cetak'
  | 'guru_eraport'
  | 'kajur_pendaftaran'
  | 'profil'
  | 'pengaturan';
