import {
  ApiResponse,
  AuthSession,
  Dudika,
  FullAppData,
  GuruPembimbing,
  LogEntry,
  NilaiAB,
  NilaiC,
  Penempatan,
  PendaftaranKembaliRecord,
  ProgramKeahlian,
  PublicMasterData,
  RaportBundle,
  SchoolSetting,
  Siswa,
  TujuanPembelajaran,
  UserAccount,
} from '../types/pkl';
import {
  calcRataNilai,
  computeRekap,
  createDefaultTPsForPrograms,
  DEFAULT_PROGRAMS,
  DEFAULT_SETTING,
  generateAutoDeskripsi,
  isValidScore,
} from '../utils/grading';
import {
  DKV_GURU_LIST,
  DKV_RAW_RECORDS,
  getERaportDudisForGuru,
  getOfficialDkvNisn,
  isAbdulRahmanBahsoan,
  makeDudiKey,
  normalizeDudiBaseName,
} from '../data/dkvData';

const STORAGE_KEY = 'smkn2_pkl_db_v1';
const SESSION_KEY = 'smkn2_pkl_sessions_v1';
const MAX_LOGIN_FAIL = 5;
const LOCK_DURATION_MS = 5 * 60 * 1000; // 5 menit
const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 jam

interface LocalDB {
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
  pendaftaranKembali?: PendaftaranKembaliRecord[];
  logs: LogEntry[];
  archives?: Array<{ label: string; created_at: string; count_penempatan: number }>;
  dkv_loaded?: boolean;
  dkv_nisn_synced_v1?: boolean;
}

function generateSalt(): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function hashPassword(password: string, salt: string): Promise<string> {
  const data = new TextEncoder().encode(`${salt}:${password}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function createInitialDB(): Promise<LocalDB> {
  const now = new Date().toISOString();
  const setting: SchoolSetting = { ...DEFAULT_SETTING };
  const programs = DEFAULT_PROGRAMS.map((p) => ({ ...p, created_at: now, updated_at: now, updated_by: 'system' }));
  const tps = createDefaultTPsForPrograms(programs);

  // Admin + Kaprog DKV accounts (SHA-256 + salt)
  const adminSalt = generateSalt();
  const adminHash = await hashPassword('admin123', adminSalt);

  const kaprogDkvSalt = generateSalt();
  const kaprogDkvHash = await hashPassword('kaprog123', kaprogDkvSalt);

  const users: UserAccount[] = [
    {
      id: 'USR-ADMIN-1',
      username: 'admin',
      password_hash: adminHash,
      salt: adminSalt,
      nama: 'Administrator PKL',
      peran: 'admin',
      program_kode: 'DKV',
      nip: '197901012006041001',
      aktif: true,
      created_at: now,
      updated_at: now,
      updated_by: 'system',
    },
    {
      id: 'USR-KAPROG-DKV',
      username: 'kaprog.dkv',
      password_hash: kaprogDkvHash,
      salt: kaprogDkvSalt,
      nama: 'Abdul Rahman Bahsoan',
      peran: 'kaprog',
      program_kode: 'DKV',
      nip: '',
      aktif: true,
      created_at: now,
      updated_at: now,
      updated_by: 'system',
    },
  ];

  const db: LocalDB = {
    setting,
    programs,
    tps,
    users,
    gurus: [],
    siswas: [],
    dudikas: [],
    penempatans: [],
    nilaiA: [],
    nilaiB: [],
    nilaiC: [],
    logs: [
      {
        id: 'LOG-INIT',
        waktu: now,
        user: 'Sistem',
        aksi: 'INISIALISASI',
        target: 'DB_PKL_SMKN2_GORONTALO',
        keterangan: 'Basis data awal SMK Negeri 2 Gorontalo (T.P 2026/2027 Semester Ganjil) siap digunakan.',
      },
    ],
    archives: [],
  };

  await populateDkvData(db, 'Sistem');
  return db;
}

async function populateDkvData(db: LocalDB, actor: string) {
  const now = new Date().toISOString();
  const defaultPwd = db.setting.password_awal_guru || 'PKL26';

  // Bersihkan 2 data contoh fiktif DKV agar data DKV murni dari DATA_PKL_DKV
  const dummyDkvIds = new Set(['SIS-SMP-12', 'SIS-SMP-13']);
  const dummyPenIds = new Set(
    db.penempatans.filter((p) => dummyDkvIds.has(p.siswa_id)).map((p) => p.id)
  );
  db.siswas = db.siswas.filter((s) => !dummyDkvIds.has(s.id));
  db.penempatans = db.penempatans.filter((p) => !dummyPenIds.has(p.id));
  db.nilaiA = db.nilaiA.filter((n) => !dummyPenIds.has(n.penempatan_id));
  db.nilaiB = db.nilaiB.filter((n) => !dummyPenIds.has(n.penempatan_id));
  db.nilaiC = db.nilaiC.filter((n) => !dummyPenIds.has(n.penempatan_id));

  // Pastikan akun Kaprog DKV tersedia
  if (!db.users.some((u) => u.username === 'kaprog.dkv')) {
    const kSalt = generateSalt();
    const kHash = await hashPassword('kaprog123', kSalt);
    db.users.push({
      id: 'USR-KAPROG-DKV',
      username: 'kaprog.dkv',
      password_hash: kHash,
      salt: kSalt,
      nama: 'Abdul Rahman Bahsoan',
      peran: 'kaprog',
      program_kode: 'DKV',
      nip: '',
      aktif: true,
      created_at: now,
      updated_at: now,
      updated_by: actor,
    });
  }

  // 1. Guru Pembimbing Khusus DKV (14 guru)
  const guruByName = new Map<string, string>();
  for (const g of DKV_GURU_LIST) {
    const existing = db.gurus.find(
      (x) => x.id === g.id || x.nama.trim().toUpperCase() === g.nama.trim().toUpperCase()
    );
    if (existing) {
      guruByName.set(g.nama.trim().toUpperCase(), existing.id);
    } else {
      const salt = generateSalt();
      const hash = await hashPassword(defaultPwd, salt);
      db.gurus.push({
        id: g.id,
        nama: g.nama,
        nip: g.nip,
        program_kode: 'DKV',
        password_hash: hash,
        salt,
        wajib_ganti: true,
        gagal_login: 0,
        terkunci_sampai: '',
        aktif: true,
        created_at: now,
        updated_at: now,
        updated_by: actor,
      });
      guruByName.set(g.nama.trim().toUpperCase(), g.id);
    }
  }

  // 2. DUDIKA Khusus DKV unik per pasangan (nama_tempat, pembimbing_dudi)
  const dudikaByPair = new Map<string, string>();
  const usedDudIds = new Set<string>();
  let dudIdx = db.dudikas.length + 1;
  for (const row of DKV_RAW_RECORDS) {
    const instName = row.pembimbing_dudi.trim();
    const pairKey = makeDudiKey(row.dudi, instName);
    if (dudikaByPair.has(pairKey)) continue;
    const exact = db.dudikas.find(
      (d) => makeDudiKey(d.nama_tempat, d.instruktur_nama || '') === pairKey
    );
    if (exact) {
      dudikaByPair.set(pairKey, exact.id);
      usedDudIds.add(exact.id);
      continue;
    }
    const legacy = db.dudikas.find(
      (d) =>
        !usedDudIds.has(d.id) &&
        (d.nama_tempat.trim().toUpperCase() === row.dudi.trim().toUpperCase() ||
          (row.dudi.trim().toUpperCase() === 'RENDER PRODUCTION' &&
            d.nama_tempat.trim().toUpperCase() === 'PERC. RENDER'))
    );
    if (legacy) {
      legacy.nama_tempat = row.dudi.trim();
      legacy.instruktur_nama = instName;
      legacy.bidang_usaha = row.proyek;
      legacy.updated_at = now;
      legacy.updated_by = actor;
      dudikaByPair.set(pairKey, legacy.id);
      usedDudIds.add(legacy.id);
    } else {
      const id = `DUD-DKV-${String(dudIdx++).padStart(2, '0')}`;
      db.dudikas.push({
        id,
        nama_tempat: row.dudi.trim(),
        alamat: `${row.kota_kab}, Gorontalo`,
        bidang_usaha: row.proyek,
        instruktur_nama: instName,
        instruktur_nip: '',
        instruktur_jabatan: 'Instruktur Dunia Kerja',
        instruktur_telp: '',
        aktif: true,
        is_sample: false,
        created_at: now,
        updated_at: now,
        updated_by: actor,
      });
      dudikaByPair.set(pairKey, id);
      usedDudIds.add(id);
    }
  }

  // 3. Peserta Didik & Penempatan Khusus DKV (72 siswa)
  for (let i = 0; i < DKV_RAW_RECORDS.length; i++) {
    const row = DKV_RAW_RECORDS[i];
    const sisId = `SIS-DKV-${String(row.no).padStart(2, '0')}`;
    const nisn = getOfficialDkvNisn(row.nama, row.no);
    const isDO = row.keterangan.trim().toUpperCase() === 'DO';

    const existingSiswa = db.siswas.find(
      (s) =>
        s.id === sisId ||
        s.nisn === nisn ||
        (s.program_kode === 'DKV' && s.nama.trim().toUpperCase() === row.nama.trim().toUpperCase())
    );
    if (!existingSiswa) {
      db.siswas.push({
        id: sisId,
        nisn,
        nama: row.nama,
        kelas: row.kelas,
        program_kode: 'DKV',
        tahun_ajaran: db.setting.tahun_ajaran,
        aktif: !isDO,
        jenis_kelamin: row.jk,
        is_sample: false,
        created_at: now,
        updated_at: now,
        updated_by: actor,
      });
    } else {
      existingSiswa.aktif = !isDO;
      if (nisn && existingSiswa.nisn !== nisn) {
        existingSiswa.nisn = nisn;
        existingSiswa.updated_at = now;
        existingSiswa.updated_by = actor;
      }
    }

    const penId = `PEN-DKV-${String(row.no).padStart(2, '0')}`;
    const targetSiswaId = existingSiswa?.id || sisId;
    const targetDudikaId = dudikaByPair.get(makeDudiKey(row.dudi, row.pembimbing_dudi)) || '';
    const targetGuruId = guruByName.get(row.pembimbing.trim().toUpperCase()) || '';
    const existingPen = db.penempatans.find((p) => p.id === penId || p.siswa_id === targetSiswaId);
    if (!existingPen) {
      db.penempatans.push({
        id: penId,
        siswa_id: targetSiswaId,
        dudika_id: targetDudikaId,
        guru_id: targetGuruId,
        tgl_mulai: '2026-07-13',
        tgl_selesai: '2026-12-04',
        tahun_ajaran: db.setting.tahun_ajaran,
        semester: db.setting.semester,
        kota_kab: row.kota_kab,
        proyek: row.proyek,
        keterangan_status: row.keterangan,
        is_sample: false,
        created_at: now,
        updated_at: now,
        updated_by: actor,
      });
    } else {
      existingPen.dudika_id = targetDudikaId;
      existingPen.guru_id = targetGuruId;
      existingPen.kota_kab = row.kota_kab;
      existingPen.proyek = row.proyek;
      existingPen.keterangan_status = row.keterangan;
      existingPen.updated_at = now;
      existingPen.updated_by = actor;
    }
  }

  db.dkv_loaded = true;
  db.dkv_nisn_synced_v1 = true;
  pushLog(
    db,
    actor,
    'MUAT_DATA_DKV',
    'PROGRAM DKV',
    `${DKV_RAW_RECORDS.length} siswa DKV, ${DKV_GURU_LIST.length} guru pembimbing, dan ${dudikaByPair.size} entri DUDIKA DKV disinkronkan.`
  );
}

async function populateSampleData(db: LocalDB, actor: string) {
  const now = new Date().toISOString();
  const defaultPwd = db.setting.password_awal_guru || 'PKL26';

  const sampleGurusSpec = [
    { id: 'GRU-SMP-6', nama: 'Arif Rahman Djafar, S.Kom', nip: '198907212015031004', program_kode: 'DKV' },
  ];

  for (const g of sampleGurusSpec) {
    if (!db.gurus.some((x) => x.id === g.id)) {
      const salt = generateSalt();
      const hash = await hashPassword(defaultPwd, salt);
      db.gurus.push({
        ...g,
        password_hash: hash,
        salt,
        wajib_ganti: true,
        gagal_login: 0,
        terkunci_sampai: '',
        aktif: true,
        created_at: now,
        updated_at: now,
        updated_by: actor,
      });
    }
  }

  const sampleDudikas: Dudika[] = [
    {
      id: 'DUD-SMP-1',
      nama_tempat: 'Khass Umi Bakery',
      alamat: 'Jl. Nani Wartabone, Kel. Ipilo, Kota Gorontalo',
      bidang_usaha: 'Bakery & Pengolahan Pangan',
      instruktur_nama: 'Yoce Pateda, SE',
      instruktur_jabatan: 'Pimpinan / Instruktur',
      instruktur_telp: '081244001122',
      user_id_instruktur: 'USR-INSTR-1',
      aktif: true,
      is_sample: true,
      created_at: now,
      updated_at: now,
      updated_by: actor,
    },
    {
      id: 'DUD-SMP-2',
      nama_tempat: 'Aston Gorontalo Hotel & Villas',
      alamat: 'Jl. Manggis No. 88, Kec. Dungingi, Kota Gorontalo',
      bidang_usaha: 'Perhotelan & Tata Boga',
      instruktur_nama: 'Hendra Wijaya, S.Tr.Par',
      instruktur_jabatan: 'Executive Chef & HR Trainer',
      instruktur_telp: '081340119988',
      aktif: true,
      is_sample: true,
      created_at: now,
      updated_at: now,
      updated_by: actor,
    },
    {
      id: 'DUD-SMP-3',
      nama_tempat: 'Rumah Mode Karawo Gorontalo',
      alamat: 'Jl. Prof. Dr. HB Jassin, Kota Gorontalo',
      bidang_usaha: 'Butik & Sulaman Karawo',
      instruktur_nama: 'Hj. Maryam Lahabu',
      instruktur_jabatan: 'Desainer Utama',
      instruktur_telp: '085240887766',
      aktif: true,
      is_sample: true,
      created_at: now,
      updated_at: now,
      updated_by: actor,
    },
    {
      id: 'DUD-SMP-4',
      nama_tempat: 'Pesona Salon & Spa Gorontalo',
      alamat: 'Jl. Jend. Sudirman, Kota Gorontalo',
      bidang_usaha: 'Tata Kecantikan Kulit & Rambut',
      instruktur_nama: 'Fitriani Botutihe',
      instruktur_jabatan: 'Senior Beautician',
      instruktur_telp: '082190223344',
      aktif: true,
      is_sample: true,
      created_at: now,
      updated_at: now,
      updated_by: actor,
    },
    {
      id: 'DUD-SMP-5',
      nama_tempat: 'Kreativa Studio & Percetakan Digital',
      alamat: 'Jl. John Ario Katili, Kota Gorontalo',
      bidang_usaha: 'Desain Grafis & Multimedia',
      instruktur_nama: 'Fadli Nusi, S.Ds',
      instruktur_jabatan: 'Creative Director',
      instruktur_telp: '081143225566',
      aktif: true,
      is_sample: true,
      created_at: now,
      updated_at: now,
      updated_by: actor,
    },
  ];

  for (const d of sampleDudikas) {
    if (!db.dudikas.some((x) => x.id === d.id)) {
      db.dudikas.push(d);
    }
  }

  // Siswa contoh khusus program DKV
  const sampleSiswas: Array<{
    id: string;
    nisn: string;
    nama: string;
    kelas: string;
    program_kode: string;
    dudika_id: string;
    guru_id: string;
    scoresA?: [number, number, number, number];
    scoresB?: [number, number, number, number];
    scoresC?: [number, number, number, number];
    locked?: boolean;
  }> = [
    {
      id: 'SIS-SMP-12',
      nisn: '0084512012',
      nama: 'Fajar Ramadhan Lahay',
      kelas: 'XII DKV 1',
      program_kode: 'DKV',
      dudika_id: 'DUD-SMP-5',
      guru_id: 'GRU-SMP-6',
      scoresA: [94, 92, 95, 91],
      scoresB: [91, 90, 93, 90],
      scoresC: [93, 92, 94, 91],
      locked: true,
    },
    {
      id: 'SIS-SMP-13',
      nisn: '0084512013',
      nama: 'Ilham Saputra Nggilu',
      kelas: 'XII DKV 2',
      program_kode: 'DKV',
      dudika_id: 'DUD-SMP-5',
      guru_id: 'GRU-SMP-6',
      scoresA: [68, 70, 69, 67],
      scoresB: [70, 68, 69, 68],
      scoresC: [71, 69, 68, 70],
    },
  ];

  for (let i = 0; i < sampleSiswas.length; i++) {
    const s = sampleSiswas[i];
    if (!db.siswas.some((x) => x.id === s.id)) {
      db.siswas.push({
        id: s.id,
        nisn: s.nisn,
        nama: s.nama,
        kelas: s.kelas,
        program_kode: s.program_kode,
        tahun_ajaran: db.setting.tahun_ajaran,
        aktif: true,
        is_sample: true,
        created_at: now,
        updated_at: now,
        updated_by: actor,
      });
    }

    const penId = `PEN-SMP-${String(i + 1).padStart(2, '0')}`;
    if (!db.penempatans.some((p) => p.id === penId)) {
      db.penempatans.push({
        id: penId,
        siswa_id: s.id,
        dudika_id: s.dudika_id,
        guru_id: s.guru_id,
        tgl_mulai: '2026-07-13',
        tgl_selesai: '2026-12-04',
        tahun_ajaran: db.setting.tahun_ajaran,
        semester: db.setting.semester,
        is_sample: true,
        created_at: now,
        updated_at: now,
        updated_by: actor,
      });
    }

    const progTps = db.tps
      .filter((t) => t.program_kode === s.program_kode)
      .sort((a, b) => a.urutan - b.urutan);

    if (s.scoresA && !db.nilaiA.some((n) => n.penempatan_id === penId)) {
      const [s1, s2, s3, s4] = s.scoresA;
      db.nilaiA.push({
        id: `NA-${penId}`,
        penempatan_id: penId,
        skor_1: s1,
        skor_2: s2,
        skor_3: s3,
        skor_4: s4,
        desk_1: generateAutoDeskripsi(s1, progTps[0]?.label_elemen_A || '', db.setting),
        desk_2: generateAutoDeskripsi(s2, progTps[1]?.label_elemen_A || '', db.setting),
        desk_3: generateAutoDeskripsi(s3, progTps[2]?.label_elemen_A || '', db.setting),
        desk_4: generateAutoDeskripsi(s4, progTps[3]?.label_elemen_A || '', db.setting),
        rata_rata: calcRataNilai(s1, s2, s3, s4),
        sakit: i % 3 === 0 ? 1 : 0,
        ijin: i % 4 === 0 ? 1 : 0,
        alpa: 0,
        keterangan: 'Menunjukkan disiplin dan tanggung jawab yang baik selama pelaksanaan PKL.',
        locked: Boolean(s.locked),
        tgl_input: now,
        input_oleh: actor,
      });
    }

    if (s.scoresB && !db.nilaiB.some((n) => n.penempatan_id === penId)) {
      const [s1, s2, s3, s4] = s.scoresB;
      db.nilaiB.push({
        id: `NB-${penId}`,
        penempatan_id: penId,
        skor_1: s1,
        skor_2: s2,
        skor_3: s3,
        skor_4: s4,
        desk_1: generateAutoDeskripsi(s1, progTps[0]?.label_elemen_B || '', db.setting),
        desk_2: generateAutoDeskripsi(s2, progTps[1]?.label_elemen_B || '', db.setting),
        desk_3: generateAutoDeskripsi(s3, progTps[2]?.label_elemen_B || '', db.setting),
        desk_4: generateAutoDeskripsi(s4, progTps[3]?.label_elemen_B || '', db.setting),
        rata_rata: calcRataNilai(s1, s2, s3, s4),
        sakit: i % 3 === 0 ? 1 : 0,
        ijin: i % 4 === 0 ? 1 : 0,
        alpa: 0,
        keterangan: 'Hasil observasi langsung di tempat PKL berjalan sesuai target kompetensi.',
        locked: Boolean(s.locked),
        tgl_input: now,
        input_oleh: actor,
      });
    }

    if (s.scoresC && !db.nilaiC.some((n) => n.penempatan_id === penId)) {
      const [s1, s2, s3, s4] = s.scoresC;
      db.nilaiC.push({
        id: `NC-${penId}`,
        penempatan_id: penId,
        skor_1: s1,
        skor_2: s2,
        skor_3: s3,
        skor_4: s4,
        desk_1: generateAutoDeskripsi(s1, progTps[0]?.label_elemen_C || '', db.setting),
        desk_2: generateAutoDeskripsi(s2, progTps[1]?.label_elemen_C || '', db.setting),
        desk_3: generateAutoDeskripsi(s3, progTps[2]?.label_elemen_C || '', db.setting),
        desk_4: generateAutoDeskripsi(s4, progTps[3]?.label_elemen_C || '', db.setting),
        rata_rata: calcRataNilai(s1, s2, s3, s4),
        locked: Boolean(s.locked),
        tgl_input: now,
        input_oleh: actor,
      });
    }
  }
}

async function loadDB(): Promise<LocalDB> {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as LocalDB;
      let dirty = false;
      // Pastikan 2 logo resmi terpasang otomatis bila belum diisi custom URL
      if (!parsed.setting.logo_sekolah_url) {
        parsed.setting.logo_sekolah_url = DEFAULT_SETTING.logo_sekolah_url;
        dirty = true;
      }
      if (!parsed.setting.logo_provinsi_url) {
        parsed.setting.logo_provinsi_url = DEFAULT_SETTING.logo_provinsi_url;
        dirty = true;
      }
      // Migrasi otomatis 72 data khusus DKV & bersihkan program selain DKV
      if (!parsed.dkv_loaded) {
        await populateDkvData(parsed, 'Sistem');
        dirty = true;
      }
      if (parsed.programs.some((p) => p.kode !== 'DKV')) {
        parsed.programs = DEFAULT_PROGRAMS.map((p) => ({
          ...p,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          updated_by: 'system',
        }));
        parsed.siswas = parsed.siswas.filter((s) => s.program_kode === 'DKV');
        parsed.gurus = parsed.gurus.filter((g) => g.program_kode === 'DKV');
        parsed.tps = parsed.tps.filter((t) => t.program_kode === 'DKV');
        parsed.users = parsed.users.filter((u) => u.peran === 'admin' || u.program_kode === 'DKV');
        dirty = true;
      }
      if (!parsed.dkv_nisn_synced_v1) {
        let updatedNisnCount = 0;
        const nowIso = new Date().toISOString();
        parsed.siswas.forEach((s) => {
          if (s.program_kode !== 'DKV') return;
          const official = getOfficialDkvNisn(s.nama);
          if (official && s.nisn !== official) {
            s.nisn = official;
            s.updated_at = nowIso;
            s.updated_by = 'Sistem (Update NISN)';
            updatedNisnCount++;
          }
        });
        parsed.dkv_nisn_synced_v1 = true;
        if (updatedNisnCount > 0) {
          pushLog(
            parsed,
            'Sistem',
            'UPDATE_NISN_DKV',
            'SISWA',
            `${updatedNisnCount} NISN siswa DKV diperbarui sesuai daftar resmi.`
          );
        }
        dirty = true;
      }
      if (!parsed.setting.siswa_login_aktif) {
        parsed.setting.siswa_login_aktif = true;
        dirty = true;
      }
      if (dirty) saveDB(parsed);
      return parsed;
    } catch {
      // reset if corrupt
    }
  }
  const initial = await createInitialDB();
  saveDB(initial);
  return initial;
}

function saveDB(db: LocalDB) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
}

function saveSession(session: AuthSession) {
  const mapRaw = localStorage.getItem(SESSION_KEY);
  const map: Record<string, AuthSession> = mapRaw ? JSON.parse(mapRaw) : {};
  map[session.token] = session;
  localStorage.setItem(SESSION_KEY, JSON.stringify(map));
}

function getSessionByToken(token: string): AuthSession | null {
  if (!token) return null;
  const mapRaw = localStorage.getItem(SESSION_KEY);
  if (!mapRaw) return null;
  try {
    const map: Record<string, AuthSession> = JSON.parse(mapRaw);
    const ses = map[token];
    if (!ses) return null;
    if (new Date(ses.expires_at).getTime() < Date.now()) {
      delete map[token];
      localStorage.setItem(SESSION_KEY, JSON.stringify(map));
      return null;
    }
    return ses;
  } catch {
    return null;
  }
}

function createTokenSession(user: AuthSession['user']): AuthSession {
  const token = `TOK-${Date.now()}-${generateSalt()}`;
  const expires_at = new Date(Date.now() + SESSION_TTL_MS).toISOString();
  const session: AuthSession = { token, expires_at, user };
  saveSession(session);
  return session;
}

function pushLog(db: LocalDB, user: string, aksi: string, target: string, keterangan: string) {
  db.logs.unshift({
    id: `LOG-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    waktu: new Date().toISOString(),
    user,
    aksi,
    target,
    keterangan,
  });
  if (db.logs.length > 500) db.logs = db.logs.slice(0, 500);
}

function sanitizeUser(u: UserAccount): UserAccount {
  const { password_hash: _p, salt: _s, ...rest } = u;
  return rest;
}

function sanitizeGuru(g: GuruPembimbing): GuruPembimbing {
  const { password_hash: _p, salt: _s, ...rest } = g;
  return rest;
}

function buildFilteredData(db: LocalDB, session: AuthSession): FullAppData {
  let siswas = [...db.siswas];
  let penempatans = [...db.penempatans];
  const role = session.user.peran;

  if (role === 'kaprog') {
    siswas = siswas.filter((s) => s.program_kode === session.user.program_kode);
    const sIds = new Set(siswas.map((s) => s.id));
    penempatans = penempatans.filter((p) => sIds.has(p.siswa_id));
  } else if (role === 'guru') {
    penempatans = penempatans.filter((p) => p.guru_id === session.user.guru_id);
    const sIds = new Set(penempatans.map((p) => p.siswa_id));
    siswas = siswas.filter((s) => sIds.has(s.id));
  } else if (role === 'instruktur') {
    penempatans = penempatans.filter((p) => p.dudika_id === session.user.dudika_id);
    const sIds = new Set(penempatans.map((p) => p.siswa_id));
    siswas = siswas.filter((s) => sIds.has(s.id));
  } else if (role === 'siswa') {
    siswas = siswas.filter((s) => s.id === session.user.siswa_id);
    penempatans = penempatans.filter((p) => p.siswa_id === session.user.siswa_id);
  }

  const pIds = new Set(penempatans.map((p) => p.id));
  const nilaiA = db.nilaiA.filter((n) => pIds.has(n.penempatan_id));
  const nilaiB = db.nilaiB.filter((n) => pIds.has(n.penempatan_id));
  const nilaiC = db.nilaiC.filter((n) => pIds.has(n.penempatan_id));

  const rekaps = penempatans.map((p) => {
    const a = nilaiA.find((x) => x.penempatan_id === p.id);
    const b = nilaiB.find((x) => x.penempatan_id === p.id);
    const c = nilaiC.find((x) => x.penempatan_id === p.id);
    return computeRekap(p.id, a, b, c, db.setting);
  });

  const programs = db.programs.filter((p) => p.kode === 'DKV');
  const pendaftaranKembali =
    role === 'siswa'
      ? (db.pendaftaranKembali || []).filter((r) => r.siswa_id === session.user.siswa_id)
      : role === 'admin' || isAbdulRahmanBahsoan(session.user)
        ? [...(db.pendaftaranKembali || [])]
        : [];

  return {
    setting: { ...db.setting },
    programs,
    tps: [...db.tps].filter((t) => t.program_kode === 'DKV'),
    users: role === 'admin' ? db.users.map(sanitizeUser) : [],
    gurus: db.gurus.map(sanitizeGuru),
    siswas,
    dudikas: [...db.dudikas],
    penempatans,
    nilaiA: role === 'siswa' ? [] : nilaiA,
    nilaiB: role === 'siswa' ? [] : nilaiB,
    nilaiC: role === 'siswa' ? [] : nilaiC,
    rekaps:
      role === 'siswa'
        ? rekaps.map((r) => ({
            ...r,
            A_rata: null,
            B_rata: null,
            C_rata: null,
            nilai_akhir: null,
            predikat: '',
            tp1_A: null, tp1_B: null, tp1_C: null, tp1_akhir: null,
            tp2_A: null, tp2_B: null, tp2_C: null, tp2_akhir: null,
            tp3_A: null, tp3_B: null, tp3_C: null, tp3_akhir: null,
            tp4_A: null, tp4_B: null, tp4_C: null, tp4_akhir: null,
            status_kelengkapan: r.lengkap ? 'Sudah Lengkap' : 'Belum Lengkap',
          }))
        : rekaps,
    pendaftaranKembali,
    logs: role === 'admin' ? [...db.logs] : [],
  };
}

function buildERaportData(db: LocalDB, session: AuthSession): ApiResponse<FullAppData> {
  if (session.user.peran !== 'guru') {
    return {
      ok: false,
      message: 'Halaman Guru e-Raport hanya dapat diakses oleh akun Guru pada daftar Guru e-Raport.',
    };
  }
  const assignedDudis = getERaportDudisForGuru(session.user.guru_id, session.user.nama);
  if (assignedDudis.length === 0) {
    return {
      ok: false,
      message: 'Akun Guru Anda tidak terdaftar pada pembagian DUDI Guru e-Raport.',
    };
  }

  const assignedSet = new Set(assignedDudis.map(normalizeDudiBaseName));
  const matchedDudikaIds = new Set(
    db.dudikas
      .filter((d) => assignedSet.has(normalizeDudiBaseName(d.nama_tempat)))
      .map((d) => d.id)
  );

  const penempatans = db.penempatans.filter((p) => matchedDudikaIds.has(p.dudika_id));
  const sIds = new Set(penempatans.map((p) => p.siswa_id));
  const siswas = db.siswas.filter((s) => sIds.has(s.id));
  const pIds = new Set(penempatans.map((p) => p.id));
  const nilaiA = db.nilaiA.filter((n) => pIds.has(n.penempatan_id));
  const nilaiB = db.nilaiB.filter((n) => pIds.has(n.penempatan_id));
  const nilaiC = db.nilaiC.filter((n) => pIds.has(n.penempatan_id));
  const rekaps = penempatans.map((p) => {
    const a = nilaiA.find((x) => x.penempatan_id === p.id);
    const b = nilaiB.find((x) => x.penempatan_id === p.id);
    const c = nilaiC.find((x) => x.penempatan_id === p.id);
    return computeRekap(p.id, a, b, c, db.setting);
  });

  return {
    ok: true,
    data: {
      setting: { ...db.setting },
      programs: [...db.programs],
      tps: [...db.tps],
      users: [],
      gurus: db.gurus.map(sanitizeGuru),
      siswas,
      dudikas: [...db.dudikas],
      penempatans,
      nilaiA,
      nilaiB,
      nilaiC,
      rekaps,
      logs: [],
    },
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function executeLocalAction(action: string, payload: any = {}, token = ''): Promise<ApiResponse<any>> {
  const db = await loadDB();

  if (action === 'getPublicMaster') {
    const dkvSiswas = db.siswas.filter(
      (s) => String(s.program_kode || '').trim().toUpperCase() === 'DKV' && s.aktif
    );
    const totalSiswa = dkvSiswas.length;
    const activeIds = new Set(dkvSiswas.map((s) => String(s.id || '').trim()).filter(Boolean));
    const nisnToId = new Map<string, string>();
    dkvSiswas.forEach((s) => {
      const sid = String(s.id || '').trim();
      const normN = String(s.nisn || '').trim().replace(/^'+/, '').replace(/^0+/, '');
      if (sid && normN) nisnToId.set(normN, sid);
    });

    const latestBySiswa = new Map<string, PendaftaranKembaliRecord>();
    (db.pendaftaranKembali || []).forEach((r) => {
      const rawSid = String(r.siswa_id || '').trim();
      const normSid = rawSid.replace(/^'+/, '').replace(/^0+/, '');
      const canonicalId = activeIds.has(rawSid) ? rawSid : nisnToId.get(normSid) || '';
      if (!canonicalId) return;
      latestBySiswa.set(canonicalId, r);
    });

    let lulus = 0;
    let belumLengkap = 0;
    let bisaTerimaRaport = 0;
    const perSyarat = {
      laporan_lengkap: 0,
      jurnal_lengkap: 0,
      nilai_eraport_masuk: 0,
      lulus_penampilan: 0,
      lulus_atribut: 0,
      bawa_atk: 0,
    };

    latestBySiswa.forEach((r) => {
      if (r.laporan_lengkap) perSyarat.laporan_lengkap++;
      if (r.jurnal_lengkap) perSyarat.jurnal_lengkap++;
      if (r.nilai_eraport_masuk) perSyarat.nilai_eraport_masuk++;
      if (r.lulus_penampilan) perSyarat.lulus_penampilan++;
      if (r.lulus_atribut) perSyarat.lulus_atribut++;
      if (r.bawa_atk) perSyarat.bawa_atk++;

      if (r.laporan_lengkap && r.jurnal_lengkap && r.nilai_eraport_masuk) {
        bisaTerimaRaport++;
      }

      const metCount = [
        r.laporan_lengkap,
        r.jurnal_lengkap,
        r.nilai_eraport_masuk,
        r.lulus_penampilan,
        r.lulus_atribut,
        r.bawa_atk,
      ].filter(Boolean).length;

      if (metCount === 6) lulus++;
      else if (metCount > 0 || (r.catatan && r.catatan.trim())) belumLengkap++;
    });

    const terdaftar = lulus + belumLengkap;
    const belumDiperiksa = Math.max(0, totalSiswa - terdaftar);

    const data: PublicMasterData = {
      setting: { ...db.setting },
      guruList: db.gurus
        .filter((g) => g.aktif !== false)
        .map((g) => ({ id: g.id, nama: g.nama, program_kode: g.program_kode })),
      programs: db.programs.filter((p) => p.aktif),
      pendaftaranSummary: {
        totalSiswa,
        terdaftar,
        lulus,
        bisaTerimaRaport,
        belumLengkap,
        belumDiperiksa,
        perSyarat,
      },
    };
    return { ok: true, data };
  }

  if (action === 'loginGuru') {
    const guruId = String(payload.guru_id || '');
    const nama = String(payload.nama || '').trim();
    const nip = String(payload.nip || '').replace(/\s+/g, '');
    const password = String(payload.password || '');

    const guru = db.gurus.find(
      (g) =>
        (guruId && g.id === guruId) ||
        g.nama.trim().toLowerCase() === nama.toLowerCase()
    );
    if (!guru || guru.aktif === false) {
      return { ok: false, message: 'Nama guru tidak ditemukan.' };
    }

    if (guru.terkunci_sampai && new Date(guru.terkunci_sampai).getTime() > Date.now()) {
      const sisa = Math.ceil((new Date(guru.terkunci_sampai).getTime() - Date.now()) / 60000);
      return {
        ok: false,
        message: `Akun terkunci sementara karena 5 kali gagal login. Coba lagi dalam ${sisa} menit.`,
      };
    }

    const recordFail = () => {
      guru.gagal_login = (guru.gagal_login || 0) + 1;
      if (guru.gagal_login >= MAX_LOGIN_FAIL) {
        guru.terkunci_sampai = new Date(Date.now() + LOCK_DURATION_MS).toISOString();
        guru.gagal_login = 0;
      }
      saveDB(db);
    };

    const computedHash = await hashPassword(password, guru.salt || '');
    if (computedHash !== guru.password_hash) {
      recordFail();
      return { ok: false, message: 'Password salah.' };
    }

    // NIP tidak memblokir login — disimpan sebagai inputan untuk Laporan dan Raport PKL
    if (nip) {
      guru.nip = nip;
    }
    guru.gagal_login = 0;
    guru.terkunci_sampai = '';
    pushLog(db, guru.nama, 'LOGIN_GURU', guru.id, 'Login guru pembimbing berhasil');
    saveDB(db);

    const session = createTokenSession({
      id: guru.user_id || guru.id,
      username: guru.nip || guru.nama,
      nama: guru.nama,
      peran: 'guru',
      program_kode: guru.program_kode,
      nip: guru.nip || '',
      guru_id: guru.id,
      wajib_ganti: guru.wajib_ganti,
    });
    return { ok: true, data: session, message: 'Login berhasil.' };
  }

  if (action === 'login') {
    const username = String(payload.username || '').trim();
    const password = String(payload.password || '');
    const mode = String(payload.mode || 'user');

    if (mode === 'siswa') {
      const normalizedNisn = username.replace(/\s+/g, '');
      const normalizedPwd = password.trim().replace(/\s+/g, '');
      const siswa = db.siswas.find((s) => {
        if (!s.aktif || s.program_kode !== 'DKV') return false;
        const sNisn = String(s.nisn || '').trim();
        return sNisn === normalizedNisn || sNisn.replace(/^0+/, '') === normalizedNisn.replace(/^0+/, '');
      });
      if (!siswa) return { ok: false, message: 'NISN siswa DKV tidak ditemukan.' };
      const sNisn = String(siswa.nisn || '').trim();
      if (normalizedPwd !== sNisn && normalizedPwd.replace(/^0+/, '') !== sNisn.replace(/^0+/, '')) {
        return { ok: false, message: 'Password siswa tidak sesuai (gunakan NISN Anda).' };
      }
      const session = createTokenSession({
        id: siswa.id,
        username: siswa.nisn,
        nama: siswa.nama,
        peran: 'siswa',
        program_kode: siswa.program_kode,
        nip: '',
        siswa_id: siswa.id,
      });
      return { ok: true, data: session, message: 'Login siswa berhasil.' };
    }

    const user = db.users.find((u) => u.username.toLowerCase() === username.toLowerCase());
    if (!user) return { ok: false, message: 'Username tidak ditemukan.' };
    if (!user.aktif) return { ok: false, message: 'Akun ini telah dinonaktifkan.' };
    if (user.peran === 'instruktur' && !db.setting.instruktur_login_aktif) {
      return { ok: false, message: 'Login Instruktur DUDIKA sedang dinonaktifkan oleh Admin.' };
    }

    const computed = await hashPassword(password, user.salt || '');
    if (computed !== user.password_hash) {
      return { ok: false, message: 'Password salah.' };
    }

    user.last_login = new Date().toISOString();
    pushLog(db, user.nama, 'LOGIN', user.username, `Login sebagai ${user.peran}`);
    saveDB(db);

    const dudika = db.dudikas.find((d) => d.user_id_instruktur === user.id);
    const session = createTokenSession({
      id: user.id,
      username: user.username,
      nama: user.nama,
      peran: user.peran,
      program_kode: user.program_kode,
      nip: user.nip,
      dudika_id: dudika?.id,
    });
    return { ok: true, data: session, message: 'Login berhasil.' };
  }

  // Protected routes
  const session = getSessionByToken(token);
  if (!session) {
    return { ok: false, message: 'Sesi login telah berakhir. Silakan masuk kembali.' };
  }

  const actor = session.user.nama;
  const role = session.user.peran;
  const now = new Date().toISOString();

  switch (action) {
    case 'getMaster':
    case 'getDashboard':
    case 'getRekap': {
      return { ok: true, data: buildFilteredData(db, session) };
    }

    case 'getERaportData': {
      return buildERaportData(db, session);
    }

    case 'getPendaftaranKembaliDkv': {
      if (!isAbdulRahmanBahsoan(session.user) && role !== 'admin') {
        return {
          ok: false,
          message:
            'Penilaian Pendaftaran Kembali XII DKV hanya dapat diakses oleh Ketua Jurusan DKV (Abdul Rahman Bahsoan).',
        };
      }
      const siswas = db.siswas.filter((s) => s.program_kode === 'DKV' && s.aktif);
      const sIds = new Set(siswas.map((s) => s.id));
      const penempatans = db.penempatans.filter((p) => sIds.has(p.siswa_id));
      const pIds = new Set(penempatans.map((p) => p.id));
      const nilaiA = db.nilaiA.filter((n) => pIds.has(n.penempatan_id));
      const nilaiB = db.nilaiB.filter((n) => pIds.has(n.penempatan_id));
      const nilaiC = db.nilaiC.filter((n) => pIds.has(n.penempatan_id));
      const rekaps = penempatans.map((p) => {
        const a = nilaiA.find((x) => x.penempatan_id === p.id);
        const b = nilaiB.find((x) => x.penempatan_id === p.id);
        const c = nilaiC.find((x) => x.penempatan_id === p.id);
        return computeRekap(p.id, a, b, c, db.setting);
      });
      return {
        ok: true,
        data: {
          setting: { ...db.setting },
          programs: [...db.programs],
          tps: [...db.tps],
          users: [],
          gurus: db.gurus.map(sanitizeGuru),
          siswas,
          dudikas: [...db.dudikas],
          penempatans,
          nilaiA,
          nilaiB,
          nilaiC,
          rekaps,
          pendaftaranKembali: [...(db.pendaftaranKembali || [])],
          logs: [],
        },
      };
    }

    case 'savePendaftaranKembali': {
      if (!isAbdulRahmanBahsoan(session.user) && role !== 'admin') {
        return {
          ok: false,
          message:
            'Hanya Ketua Jurusan DKV (Abdul Rahman Bahsoan) yang dapat menyimpan penilaian Pendaftaran Kembali.',
        };
      }
      const siswaId = String(payload.siswa_id || '').trim();
      if (!siswaId) return { ok: false, message: 'ID Siswa wajib diisi.' };
      const checks = [
        Boolean(payload.laporan_lengkap),
        Boolean(payload.jurnal_lengkap),
        Boolean(payload.nilai_eraport_masuk),
        Boolean(payload.lulus_penampilan),
        Boolean(payload.lulus_atribut),
        Boolean(payload.bawa_atk),
      ];
      const count = checks.filter(Boolean).length;
      const catatan = String(payload.catatan || '').trim();
      const status: PendaftaranKembaliRecord['status'] =
        count === 6 ? 'LULUS' : count > 0 || catatan ? 'BELUM_LENGKAP' : 'BELUM_DIPERIKSA';
      const rec: PendaftaranKembaliRecord = {
        siswa_id: siswaId,
        laporan_lengkap: checks[0],
        jurnal_lengkap: checks[1],
        nilai_eraport_masuk: checks[2],
        lulus_penampilan: checks[3],
        lulus_atribut: checks[4],
        bawa_atk: checks[5],
        skor: Math.round((count / 6) * 100),
        status,
        catatan,
        penilai: actor,
        tgl_penilaian: now,
      };
      if (!db.pendaftaranKembali) db.pendaftaranKembali = [];
      const idx = db.pendaftaranKembali.findIndex((r) => r.siswa_id === siswaId);
      if (idx >= 0) db.pendaftaranKembali[idx] = rec;
      else db.pendaftaranKembali.push(rec);
      pushLog(
        db,
        actor,
        'PENILAIAN_PENDAFTARAN_KEMBALI',
        siswaId,
        `Kajur DKV: ${count}/6 syarat terpenuhi (${status})`
      );
      saveDB(db);
      return { ok: true, data: rec, message: 'Penilaian pendaftaran kembali tersimpan.' };
    }

    case 'getRaport': {
      const full = buildFilteredData(db, session);
      const pen = full.penempatans.find((p) => p.id === payload.penempatan_id);
      if (!pen) return { ok: false, message: 'Penempatan tidak ditemukan.' };
      const siswa = full.siswas.find((s) => s.id === pen.siswa_id);
      const dudika = full.dudikas.find((d) => d.id === pen.dudika_id);
      const guru = full.gurus.find((g) => g.id === pen.guru_id) || null;
      const program = full.programs.find((p) => p.kode === siswa?.program_kode);
      if (!siswa || !dudika || !program) {
        return { ok: false, message: 'Data referensi raport belum lengkap.' };
      }
      const tps = full.tps
        .filter((t) => t.program_kode === siswa.program_kode)
        .sort((a, b) => a.urutan - b.urutan);
      const nilaiA = full.nilaiA.find((n) => n.penempatan_id === pen.id) || null;
      const nilaiB = full.nilaiB.find((n) => n.penempatan_id === pen.id) || null;
      const nilaiC = full.nilaiC.find((n) => n.penempatan_id === pen.id) || null;
      const rekap = full.rekaps.find((r) => r.penempatan_id === pen.id)!;
      const bundle: RaportBundle = {
        penempatan: pen,
        siswa,
        dudika,
        guru,
        program,
        tps,
        nilaiA,
        nilaiB,
        nilaiC,
        rekap,
        setting: full.setting,
      };
      return { ok: true, data: bundle };
    }

    case 'updateProfilGuru': {
      const nextNama =
        payload.nama !== undefined
          ? String(payload.nama || '').trim()
          : String(session.user.nama || '').trim();
      const nextNip =
        payload.nip !== undefined
          ? String(payload.nip || '').trim()
          : String(session.user.nip || '').trim();

      if (nextNama.length < 2) {
        return { ok: false, message: 'Nama lengkap minimal 2 karakter.' };
      }

      if (role === 'guru' && session.user.guru_id) {
        const guru = db.gurus.find((g) => g.id === session.user.guru_id);
        if (!guru) return { ok: false, message: 'Data guru tidak ditemukan.' };
        const duplicate = db.gurus.find(
          (g) =>
            g.id !== guru.id &&
            g.aktif &&
            g.nama.trim().toLowerCase() === nextNama.toLowerCase()
        );
        if (duplicate) {
          return { ok: false, message: `Nama guru "${nextNama}" sudah digunakan oleh akun guru lain.` };
        }
        guru.nama = nextNama;
        guru.nip = nextNip;
        guru.updated_at = now;
        guru.updated_by = nextNama;
        session.user.nama = nextNama;
        session.user.nip = nextNip;
        session.user.username = nextNip || nextNama;
        saveSession(session);
        pushLog(db, nextNama, 'UBAH_PROFIL', guru.id, `Profil diperbarui: Nama=${nextNama}, NIP=${nextNip || '(kosong)'}`);
        saveDB(db);
        return { ok: true, data: { nama: nextNama, nip: nextNip }, message: 'Nama dan NIP berhasil disimpan.' };
      }
      const user = db.users.find((u) => u.id === session.user.id);
      if (user) {
        user.nama = nextNama;
        user.nip = nextNip;
        user.updated_at = now;
        user.updated_by = nextNama;
        session.user.nama = nextNama;
        session.user.nip = nextNip;
        saveSession(session);
        pushLog(db, nextNama, 'UBAH_PROFIL', user.id, `Profil diperbarui: Nama=${nextNama}, NIP=${nextNip || '(kosong)'}`);
        saveDB(db);
      }
      return { ok: true, data: { nama: nextNama, nip: nextNip }, message: 'Profil berhasil disimpan.' };
    }

    case 'gantiPassword': {
      const oldPass = String(payload.old_password || '');
      const newPass = String(payload.new_password || '');
      if (newPass.length < 5) return { ok: false, message: 'Password baru minimal 5 karakter.' };

      if (role === 'guru' && session.user.guru_id) {
        const guru = db.gurus.find((g) => g.id === session.user.guru_id);
        if (!guru) return { ok: false, message: 'Data guru tidak ditemukan.' };
        const oldHash = await hashPassword(oldPass, guru.salt || '');
        if (oldHash !== guru.password_hash) return { ok: false, message: 'Password lama salah.' };
        const newSalt = generateSalt();
        guru.salt = newSalt;
        guru.password_hash = await hashPassword(newPass, newSalt);
        guru.wajib_ganti = false;
        guru.updated_at = now;
        guru.updated_by = actor;
        pushLog(db, actor, 'GANTI_PASSWORD', guru.id, 'Guru mengganti password akun');
        saveDB(db);
        // Update active session flag
        session.user.wajib_ganti = false;
        saveSession(session);
        return { ok: true, message: 'Password berhasil diperbarui.' };
      }

      const user = db.users.find((u) => u.id === session.user.id);
      if (!user) return { ok: false, message: 'Akun tidak ditemukan.' };
      const oldHash = await hashPassword(oldPass, user.salt || '');
      if (oldHash !== user.password_hash) return { ok: false, message: 'Password lama salah.' };
      const newSalt = generateSalt();
      user.salt = newSalt;
      user.password_hash = await hashPassword(newPass, newSalt);
      user.updated_at = now;
      user.updated_by = actor;
      pushLog(db, actor, 'GANTI_PASSWORD', user.username, 'Pengguna mengganti password akun');
      saveDB(db);
      return { ok: true, message: 'Password berhasil diperbarui.' };
    }

    case 'resetPasswordGuru': {
      if (role !== 'admin') return { ok: false, message: 'Hanya Admin yang dapat mereset password.' };
      const guru = db.gurus.find((g) => g.id === payload.guru_id);
      if (!guru) return { ok: false, message: 'Guru tidak ditemukan.' };
      const defPwd = db.setting.password_awal_guru || 'PKL26';
      const salt = generateSalt();
      guru.salt = salt;
      guru.password_hash = await hashPassword(defPwd, salt);
      guru.wajib_ganti = true;
      guru.gagal_login = 0;
      guru.terkunci_sampai = '';
      guru.updated_at = now;
      guru.updated_by = actor;
      pushLog(db, actor, 'RESET_PASSWORD_GURU', guru.nama, `Password direset ke ${defPwd}`);
      saveDB(db);
      return { ok: true, message: `Password ${guru.nama} direset ke ${defPwd} dan akun dibuka.` };
    }

    case 'saveNilaiA':
    case 'saveNilaiB':
    case 'saveNilaiC': {
      const tipe = action === 'saveNilaiA' ? 'A' : action === 'saveNilaiB' ? 'B' : 'C';
      const pen = db.penempatans.find((p) => p.id === payload.penempatan_id);
      if (!pen) return { ok: false, message: 'Data penempatan tidak ditemukan.' };
      const siswa = db.siswas.find((s) => s.id === pen.siswa_id);

      // Server-side RBAC check
      if (role === 'siswa') return { ok: false, message: 'Siswa hanya memiliki akses baca.' };
      if (role === 'kaprog' && !db.setting.kaprog_bisa_edit) {
        return { ok: false, message: 'Kaprog tidak memiliki izin mengubah nilai.' };
      }
      if (role === 'guru') {
        if (pen.guru_id !== session.user.guru_id) {
          return { ok: false, message: 'Anda hanya dapat menilai siswa bimbingan Anda.' };
        }
        if (tipe === 'A' && db.setting.instruktur_login_aktif) {
          return { ok: false, message: 'Nilai A dikelola oleh Instruktur DUDIKA.' };
        }
      }
      if (role === 'instruktur') {
        if (tipe !== 'A' || pen.dudika_id !== session.user.dudika_id) {
          return { ok: false, message: 'Instruktur hanya dapat mengisi Nilai A siswa di DUDIKA-nya.' };
        }
      }

      const list = tipe === 'A' ? db.nilaiA : tipe === 'B' ? db.nilaiB : db.nilaiC;
      const existing = list.find((x) => x.penempatan_id === pen.id);
      if (existing?.locked && role !== 'admin') {
        return { ok: false, message: `Nilai ${tipe} sudah dikunci. Hubungi Admin untuk membuka kunci.` };
      }

      const scores = [payload.skor_1, payload.skor_2, payload.skor_3, payload.skor_4];
      for (let i = 0; i < 4; i++) {
        if (!isValidScore(scores[i])) {
          return { ok: false, message: `Skor elemen ${i + 1} wajib berupa angka 0 sampai 100.` };
        }
      }
      const [s1, s2, s3, s4] = scores.map(Number);
      const rata = calcRataNilai(s1, s2, s3, s4);
      const oldSummary = existing
        ? `[${existing.skor_1},${existing.skor_2},${existing.skor_3},${existing.skor_4}] rata ${existing.rata_rata}`
        : 'kosong';

      if (tipe === 'C') {
        const rec: NilaiC = {
          id: existing?.id || `NC-${pen.id}`,
          penempatan_id: pen.id,
          skor_1: s1,
          skor_2: s2,
          skor_3: s3,
          skor_4: s4,
          desk_1: String(payload.desk_1 || ''),
          desk_2: String(payload.desk_2 || ''),
          desk_3: String(payload.desk_3 || ''),
          desk_4: String(payload.desk_4 || ''),
          rata_rata: rata,
          locked: existing ? existing.locked : false,
          tgl_input: now,
          input_oleh: actor,
          created_at: existing?.created_at || now,
          updated_at: now,
          updated_by: actor,
        };
        const idx = db.nilaiC.findIndex((x) => x.penempatan_id === pen.id);
        if (idx >= 0) db.nilaiC[idx] = rec;
        else db.nilaiC.push(rec);
      } else {
        const rec: NilaiAB = {
          id: existing?.id || `N${tipe}-${pen.id}`,
          penempatan_id: pen.id,
          skor_1: s1,
          skor_2: s2,
          skor_3: s3,
          skor_4: s4,
          desk_1: String(payload.desk_1 || ''),
          desk_2: String(payload.desk_2 || ''),
          desk_3: String(payload.desk_3 || ''),
          desk_4: String(payload.desk_4 || ''),
          rata_rata: rata,
          sakit: Math.max(0, Number(payload.sakit || 0)),
          ijin: Math.max(0, Number(payload.ijin || 0)),
          alpa: Math.max(0, Number(payload.alpa || 0)),
          keterangan: String(payload.keterangan || ''),
          locked: existing ? existing.locked : false,
          tgl_input: now,
          input_oleh: actor,
          created_at: existing?.created_at || now,
          updated_at: now,
          updated_by: actor,
        };
        const targetArr = tipe === 'A' ? db.nilaiA : db.nilaiB;
        const idx = targetArr.findIndex((x) => x.penempatan_id === pen.id);
        if (idx >= 0) targetArr[idx] = rec;
        else targetArr.push(rec);
      }

      pushLog(
        db,
        actor,
        `SIMPAN_NILAI_${tipe}`,
        siswa ? `${siswa.nama} (${siswa.kelas})` : pen.id,
        `${oldSummary} → [${s1},${s2},${s3},${s4}] rata ${rata}`
      );
      saveDB(db);
      return { ok: true, data: buildFilteredData(db, session), message: `Nilai ${tipe} berhasil disimpan.` };
    }

    case 'lockNilai': {
      const tipe = payload.tipe as 'A' | 'B' | 'C' | 'ALL';
      const locked = Boolean(payload.locked);
      if (!locked && role !== 'admin') {
        return { ok: false, message: 'Hanya Admin yang dapat membuka kunci nilai.' };
      }
      if (role !== 'admin' && role !== 'guru') {
        return { ok: false, message: 'Anda tidak memiliki hak mengunci nilai.' };
      }
      const pen = db.penempatans.find((p) => p.id === payload.penempatan_id);
      if (!pen) return { ok: false, message: 'Penempatan tidak ditemukan.' };
      if (role === 'guru' && pen.guru_id !== session.user.guru_id) {
        return { ok: false, message: 'Bukan siswa bimbingan Anda.' };
      }
      const siswa = db.siswas.find((s) => s.id === pen.siswa_id);
      const types: ('A' | 'B' | 'C')[] = tipe === 'ALL' ? ['A', 'B', 'C'] : [tipe];
      let updated = 0;
      for (const t of types) {
        const arr = t === 'A' ? db.nilaiA : t === 'B' ? db.nilaiB : db.nilaiC;
        const item = arr.find((x) => x.penempatan_id === pen.id);
        if (item) {
          item.locked = locked;
          item.updated_at = now;
          item.updated_by = actor;
          updated++;
        }
      }
      if (updated === 0) return { ok: false, message: 'Belum ada nilai yang dapat dikunci.' };
      pushLog(
        db,
        actor,
        locked ? 'KUNCI_NILAI' : 'BUKA_KUNCI',
        siswa ? siswa.nama : pen.id,
        `Komponen: ${types.join(', ')}`
      );
      saveDB(db);
      return {
        ok: true,
        data: buildFilteredData(db, session),
        message: locked ? 'Nilai berhasil dikunci.' : 'Kunci nilai berhasil dibuka.',
      };
    }

    case 'saveSiswa': {
      if (role !== 'admin') return { ok: false, message: 'Hanya Admin yang dapat mengelola data siswa.' };
      const nisn = String(payload.nisn || '').trim();
      if (!/^\d+$/.test(nisn)) return { ok: false, message: 'NISN hanya boleh berisi angka.' };
      const dup = db.siswas.find((s) => s.nisn === nisn && s.id !== payload.id);
      if (dup) return { ok: false, message: `NISN ${nisn} sudah digunakan oleh ${dup.nama}.` };
      if (!String(payload.nama || '').trim()) return { ok: false, message: 'Nama siswa wajib diisi.' };

      const id = payload.id || `SIS-${Date.now()}`;
      const idx = db.siswas.findIndex((s) => s.id === id);
      const rec: Siswa = {
        id,
        nisn,
        nama: String(payload.nama).trim(),
        kelas: String(payload.kelas || '').trim(),
        program_kode: String(payload.program_kode || 'DKV'),
        tahun_ajaran: String(payload.tahun_ajaran || db.setting.tahun_ajaran),
        aktif: payload.aktif !== false,
        created_at: idx >= 0 ? db.siswas[idx].created_at : now,
        updated_at: now,
        updated_by: actor,
      };
      if (idx >= 0) db.siswas[idx] = rec;
      else db.siswas.push(rec);
      pushLog(db, actor, 'SIMPAN_SISWA', rec.nama, `NISN ${rec.nisn} - ${rec.kelas}`);
      saveDB(db);
      return { ok: true, data: buildFilteredData(db, session), message: 'Data siswa tersimpan.' };
    }

    case 'deleteSiswa': {
      if (role !== 'admin') return { ok: false, message: 'Akses ditolak.' };
      const siswa = db.siswas.find((s) => s.id === payload.id);
      if (!siswa) return { ok: false, message: 'Siswa tidak ditemukan.' };
      const pens = db.penempatans.filter((p) => p.siswa_id === siswa.id);
      const hasNilai = pens.some(
        (p) =>
          db.nilaiA.some((n) => n.penempatan_id === p.id) ||
          db.nilaiB.some((n) => n.penempatan_id === p.id) ||
          db.nilaiC.some((n) => n.penempatan_id === p.id)
      );
      if (hasNilai && payload.mode === 'delete') {
        return {
          ok: false,
          message: 'Siswa sudah memiliki data nilai PKL sehingga tidak dapat dihapus. Gunakan tombol Nonaktifkan.',
        };
      }
      if (payload.mode === 'deactivate' || hasNilai) {
        siswa.aktif = !siswa.aktif;
        siswa.updated_at = now;
        siswa.updated_by = actor;
        pushLog(db, actor, siswa.aktif ? 'AKTIFKAN_SISWA' : 'NONAKTIFKAN_SISWA', siswa.nama, siswa.nisn);
      } else {
        db.siswas = db.siswas.filter((s) => s.id !== siswa.id);
        db.penempatans = db.penempatans.filter((p) => p.siswa_id !== siswa.id);
        pushLog(db, actor, 'HAPUS_SISWA', siswa.nama, siswa.nisn);
      }
      saveDB(db);
      return {
        ok: true,
        data: buildFilteredData(db, session),
        message: hasNilai ? 'Status aktif siswa diperbarui.' : 'Data siswa dihapus.',
      };
    }

    case 'importSiswa': {
      if (role !== 'admin') return { ok: false, message: 'Akses ditolak.' };
      const rows = (payload.rows || []) as Array<{
        nisn: string;
        nama: string;
        kelas: string;
        program_kode: string;
      }>;
      const existingNisns = new Set(db.siswas.map((s) => s.nisn));
      let added = 0;
      const skipped: string[] = [];

      rows.forEach((r, idx) => {
        const nisn = String(r.nisn || '').trim();
        const nama = String(r.nama || '').trim();
        if (!/^\d+$/.test(nisn) || !nama || existingNisns.has(nisn)) {
          skipped.push(`${nisn || 'Tanpa NISN'} (${nama || `Baris ${idx + 1}`})`);
          return;
        }
        existingNisns.add(nisn);
        db.siswas.push({
          id: `SIS-${Date.now()}-${idx}`,
          nisn,
          nama,
          kelas: String(r.kelas || '').trim(),
          program_kode: String(r.program_kode || 'DKV').toUpperCase(),
          tahun_ajaran: db.setting.tahun_ajaran,
          aktif: true,
          created_at: now,
          updated_at: now,
          updated_by: actor,
        });
        added++;
      });
      pushLog(db, actor, 'IMPOR_SISWA', `${added} siswa`, `Dilewati: ${skipped.length}`);
      saveDB(db);
      return {
        ok: true,
        data: { full: buildFilteredData(db, session), added, skipped },
        message: `${added} siswa berhasil diimpor${skipped.length ? `, ${skipped.length} baris dilewati.` : '.'}`,
      };
    }

    case 'saveDudika': {
      if (role !== 'admin') return { ok: false, message: 'Akses ditolak.' };
      if (!String(payload.nama_tempat || '').trim()) {
        return { ok: false, message: 'Nama tempat PKL wajib diisi.' };
      }
      const id = payload.id || `DUD-${Date.now()}`;
      const idx = db.dudikas.findIndex((d) => d.id === id);
      const prevDud = idx >= 0 ? db.dudikas[idx] : null;
      const rec: Dudika = {
        id,
        nama_tempat: String(payload.nama_tempat).trim(),
        alamat: String(payload.alamat || '').trim(),
        bidang_usaha: String(payload.bidang_usaha || '').trim(),
        instruktur_nama: String(payload.instruktur_nama || '').trim(),
        instruktur_nip:
          payload.instruktur_nip !== undefined
            ? String(payload.instruktur_nip || '').trim()
            : prevDud?.instruktur_nip || '',
        instruktur_jabatan: String(payload.instruktur_jabatan || '').trim(),
        instruktur_telp: String(payload.instruktur_telp || '').trim(),
        user_id_instruktur: String(payload.user_id_instruktur || ''),
        aktif: payload.aktif !== false,
        created_at: prevDud ? prevDud.created_at : now,
        updated_at: now,
        updated_by: actor,
      };
      if (idx >= 0) db.dudikas[idx] = rec;
      else db.dudikas.push(rec);
      pushLog(db, actor, 'SIMPAN_DUDIKA', rec.nama_tempat, rec.instruktur_nama);
      saveDB(db);
      return { ok: true, data: buildFilteredData(db, session), message: 'Data DUDIKA tersimpan.' };
    }

    case 'updateInstrukturDudika': {
      if (role === 'siswa') return { ok: false, message: 'Akses ditolak.' };
      const dudikaId = String(payload.dudika_id || '').trim();
      const dud = db.dudikas.find((d) => d.id === dudikaId);
      if (!dud) return { ok: false, message: 'Data tempat PKL (DUDIKA) tidak ditemukan.' };
      if (role === 'guru' && session.user.guru_id) {
        const allowed = db.penempatans.some(
          (p) => p.dudika_id === dudikaId && p.guru_id === session.user.guru_id
        );
        if (!allowed) {
          return {
            ok: false,
            message: 'Anda hanya dapat memperbarui NIP Instruktur untuk tempat PKL siswa bimbingan Anda.',
          };
        }
      }
      const nextNip = String(payload.instruktur_nip || '').trim();
      dud.instruktur_nip = nextNip;
      if (payload.instruktur_nama !== undefined && String(payload.instruktur_nama).trim()) {
        dud.instruktur_nama = String(payload.instruktur_nama).trim();
      }
      dud.updated_at = now;
      dud.updated_by = actor;
      pushLog(db, actor, 'UBAH_NIP_INSTRUKTUR', dud.nama_tempat, `NIP Instruktur: ${nextNip || '(kosong)'}`);
      saveDB(db);
      return {
        ok: true,
        data: buildFilteredData(db, session),
        message: 'NIP Instruktur DUDI berhasil disimpan dan tersinkron ke panel Admin.',
      };
    }

    case 'deleteDudika': {
      if (role !== 'admin') return { ok: false, message: 'Akses ditolak.' };
      const dud = db.dudikas.find((d) => d.id === payload.id);
      if (!dud) return { ok: false, message: 'DUDIKA tidak ditemukan.' };
      const pens = db.penempatans.filter((p) => p.dudika_id === dud.id);
      const hasNilai = pens.some(
        (p) =>
          db.nilaiA.some((n) => n.penempatan_id === p.id) ||
          db.nilaiB.some((n) => n.penempatan_id === p.id) ||
          db.nilaiC.some((n) => n.penempatan_id === p.id)
      );
      if (hasNilai && payload.mode === 'delete') {
        return {
          ok: false,
          message: 'DUDIKA ini sudah memiliki riwayat nilai PKL. Gunakan tombol Nonaktifkan.',
        };
      }
      if (payload.mode === 'deactivate' || hasNilai) {
        dud.aktif = dud.aktif === false ? true : false;
        dud.updated_at = now;
        dud.updated_by = actor;
      } else {
        db.dudikas = db.dudikas.filter((d) => d.id !== dud.id);
      }
      pushLog(db, actor, 'UBAH_DUDIKA', dud.nama_tempat, hasNilai ? 'Status aktif diubah' : 'Dihapus');
      saveDB(db);
      return { ok: true, data: buildFilteredData(db, session), message: 'Data DUDIKA diperbarui.' };
    }

    case 'savePenempatan': {
      if (role !== 'admin') return { ok: false, message: 'Akses ditolak.' };
      if (!payload.siswa_id || !payload.dudika_id) {
        return { ok: false, message: 'Siswa dan Tempat PKL (DUDIKA) wajib dipilih.' };
      }
      if (payload.tgl_mulai && payload.tgl_selesai && payload.tgl_selesai < payload.tgl_mulai) {
        return { ok: false, message: 'Tanggal selesai tidak boleh sebelum tanggal mulai.' };
      }
      const ta = payload.tahun_ajaran || db.setting.tahun_ajaran;
      const sem = payload.semester || db.setting.semester;
      const dup = db.penempatans.find(
        (p) =>
          p.siswa_id === payload.siswa_id &&
          p.tahun_ajaran === ta &&
          p.semester === sem &&
          p.id !== payload.id
      );
      if (dup) {
        return { ok: false, message: 'Siswa ini sudah memiliki penempatan aktif pada periode ini.' };
      }
      const id = payload.id || `PEN-${Date.now()}`;
      const idx = db.penempatans.findIndex((p) => p.id === id);
      const prevRec = idx >= 0 ? db.penempatans[idx] : null;
      const rec: Penempatan = {
        id,
        siswa_id: payload.siswa_id,
        dudika_id: payload.dudika_id,
        guru_id: payload.guru_id || '',
        tgl_mulai: payload.tgl_mulai || '',
        tgl_selesai: payload.tgl_selesai || '',
        tahun_ajaran: ta,
        semester: sem,
        kota_kab:
          payload.kota_kab !== undefined
            ? String(payload.kota_kab || '').trim()
            : prevRec?.kota_kab || '',
        proyek:
          payload.proyek !== undefined
            ? String(payload.proyek || '').trim()
            : prevRec?.proyek || '',
        keterangan_status:
          payload.keterangan_status !== undefined
            ? String(payload.keterangan_status || '').trim()
            : prevRec?.keterangan_status || '',
        created_at: prevRec ? prevRec.created_at : now,
        updated_at: now,
        updated_by: actor,
      };
      if (idx >= 0) db.penempatans[idx] = rec;
      else db.penempatans.push(rec);
      pushLog(db, actor, 'SIMPAN_PENEMPATAN', rec.id, `Siswa ${rec.siswa_id} → DUDIKA ${rec.dudika_id}`);
      saveDB(db);
      return { ok: true, data: buildFilteredData(db, session), message: 'Penempatan PKL tersimpan.' };
    }

    case 'batchPenempatan': {
      if (role !== 'admin') return { ok: false, message: 'Akses ditolak.' };
      const siswaIds: string[] = payload.siswa_ids || [];
      if (siswaIds.length === 0) return { ok: false, message: 'Pilih minimal 1 siswa.' };
      if (payload.tgl_mulai && payload.tgl_selesai && payload.tgl_selesai < payload.tgl_mulai) {
        return { ok: false, message: 'Tanggal selesai tidak boleh sebelum tanggal mulai.' };
      }
      const ta = db.setting.tahun_ajaran;
      const sem = db.setting.semester;
      let count = 0;
      siswaIds.forEach((sid, idx) => {
        const exists = db.penempatans.some(
          (p) => p.siswa_id === sid && p.tahun_ajaran === ta && p.semester === sem
        );
        if (!exists) {
          db.penempatans.push({
            id: `PEN-${Date.now()}-${idx}`,
            siswa_id: sid,
            dudika_id: payload.dudika_id,
            guru_id: payload.guru_id || '',
            tgl_mulai: payload.tgl_mulai || '',
            tgl_selesai: payload.tgl_selesai || '',
            tahun_ajaran: ta,
            semester: sem,
            created_at: now,
            updated_at: now,
            updated_by: actor,
          });
          count++;
        }
      });
      pushLog(db, actor, 'PENEMPATAN_MASSAL', `${count} siswa`, `DUDIKA ${payload.dudika_id}`);
      saveDB(db);
      return {
        ok: true,
        data: buildFilteredData(db, session),
        message: `${count} siswa berhasil ditempatkan.`,
      };
    }

    case 'deletePenempatan': {
      if (role !== 'admin') return { ok: false, message: 'Akses ditolak.' };
      const hasNilai =
        db.nilaiA.some((n) => n.penempatan_id === payload.id) ||
        db.nilaiB.some((n) => n.penempatan_id === payload.id) ||
        db.nilaiC.some((n) => n.penempatan_id === payload.id);
      if (hasNilai) {
        return { ok: false, message: 'Penempatan yang sudah memiliki nilai tidak dapat dihapus.' };
      }
      db.penempatans = db.penempatans.filter((p) => p.id !== payload.id);
      pushLog(db, actor, 'HAPUS_PENEMPATAN', payload.id, 'Penempatan dihapus');
      saveDB(db);
      return { ok: true, data: buildFilteredData(db, session), message: 'Penempatan dihapus.' };
    }

    case 'manageGuru': {
      if (role !== 'admin') return { ok: false, message: 'Akses ditolak.' };
      if (!String(payload.nama || '').trim() || !String(payload.nip || '').trim()) {
        return { ok: false, message: 'Nama dan NIP guru pembimbing wajib diisi.' };
      }
      const id = payload.id || `GRU-${Date.now()}`;
      const idx = db.gurus.findIndex((g) => g.id === id);
      if (idx >= 0) {
        db.gurus[idx] = {
          ...db.gurus[idx],
          nama: String(payload.nama).trim(),
          nip: String(payload.nip).replace(/\s+/g, ''),
          program_kode: String(payload.program_kode || 'DKV'),
          aktif: payload.aktif !== false,
          updated_at: now,
          updated_by: actor,
        };
      } else {
        const salt = generateSalt();
        const defPwd = db.setting.password_awal_guru || 'PKL26';
        db.gurus.push({
          id,
          nama: String(payload.nama).trim(),
          nip: String(payload.nip).replace(/\s+/g, ''),
          program_kode: String(payload.program_kode || 'DKV'),
          password_hash: await hashPassword(defPwd, salt),
          salt,
          wajib_ganti: true,
          gagal_login: 0,
          terkunci_sampai: '',
          aktif: true,
          created_at: now,
          updated_at: now,
          updated_by: actor,
        });
      }
      pushLog(db, actor, 'SIMPAN_GURU', payload.nama, `NIP ${payload.nip}`);
      saveDB(db);
      return { ok: true, data: buildFilteredData(db, session), message: 'Data guru pembimbing tersimpan.' };
    }

    case 'manageUser': {
      if (role !== 'admin') return { ok: false, message: 'Akses ditolak.' };
      const username = String(payload.username || '').trim();
      if (!username || !String(payload.nama || '').trim()) {
        return { ok: false, message: 'Username dan Nama lengkap wajib diisi.' };
      }
      const dup = db.users.find(
        (u) => u.username.toLowerCase() === username.toLowerCase() && u.id !== payload.id
      );
      if (dup) return { ok: false, message: `Username "${username}" sudah digunakan.` };

      const id = payload.id || `USR-${Date.now()}`;
      const idx = db.users.findIndex((u) => u.id === id);
      if (idx >= 0) {
        const updated: UserAccount = {
          ...db.users[idx],
          username,
          nama: String(payload.nama).trim(),
          peran: payload.peran,
          program_kode: String(payload.program_kode || ''),
          nip: String(payload.nip || ''),
          aktif: payload.aktif !== false,
          updated_at: now,
          updated_by: actor,
        };
        if (payload.password) {
          const salt = generateSalt();
          updated.salt = salt;
          updated.password_hash = await hashPassword(String(payload.password), salt);
        }
        db.users[idx] = updated;
      } else {
        if (!payload.password) return { ok: false, message: 'Password wajib diisi untuk akun baru.' };
        const salt = generateSalt();
        db.users.push({
          id,
          username,
          password_hash: await hashPassword(String(payload.password), salt),
          salt,
          nama: String(payload.nama).trim(),
          peran: payload.peran,
          program_kode: String(payload.program_kode || ''),
          nip: String(payload.nip || ''),
          aktif: true,
          created_at: now,
          updated_at: now,
          updated_by: actor,
        });
      }
      pushLog(db, actor, 'SIMPAN_USER', username, `Peran: ${payload.peran}`);
      saveDB(db);
      return { ok: true, data: buildFilteredData(db, session), message: 'Akun pengguna tersimpan.' };
    }

    case 'saveProgram': {
      if (role !== 'admin') return { ok: false, message: 'Akses ditolak.' };
      const idx = db.programs.findIndex((p) => p.kode === payload.kode);
      if (idx >= 0) {
        db.programs[idx] = { ...db.programs[idx], ...payload, updated_at: now, updated_by: actor };
      } else {
        db.programs.push({ ...payload, created_at: now, updated_at: now, updated_by: actor });
      }
      pushLog(db, actor, 'UBAH_PROGRAM', payload.kode, payload.nama_dicetak);
      saveDB(db);
      return { ok: true, data: buildFilteredData(db, session), message: 'Program keahlian diperbarui.' };
    }

    case 'saveTP': {
      if (role !== 'admin') return { ok: false, message: 'Akses ditolak.' };
      const idx = db.tps.findIndex((t) => t.id === payload.id);
      if (idx >= 0) {
        db.tps[idx] = { ...db.tps[idx], ...payload, updated_at: now, updated_by: actor };
      } else {
        db.tps.push({ ...payload, created_at: now, updated_at: now, updated_by: actor });
      }
      pushLog(db, actor, 'UBAH_TP', payload.id, `Program ${payload.program_kode} TP #${payload.urutan}`);
      saveDB(db);
      return { ok: true, data: buildFilteredData(db, session), message: 'Tujuan Pembelajaran tersimpan.' };
    }

    case 'saveSetting': {
      if (role !== 'admin') return { ok: false, message: 'Akses ditolak.' };
      const total = Number(payload.bobot_A) + Number(payload.bobot_B) + Number(payload.bobot_C);
      if (total !== 100) {
        return { ok: false, message: `Total bobot A + B + C harus tepat 100% (saat ini ${total}%).` };
      }
      db.setting = {
        ...db.setting,
        ...payload,
        bobot_A: Number(payload.bobot_A),
        bobot_B: Number(payload.bobot_B),
        bobot_C: Number(payload.bobot_C),
      };
      pushLog(db, actor, 'UBAH_PENGATURAN', 'SETTING', `T.P ${db.setting.tahun_ajaran} (${db.setting.semester})`);
      saveDB(db);
      return { ok: true, data: buildFilteredData(db, session), message: 'Pengaturan sekolah tersimpan.' };
    }

    case 'seedDataDKV': {
      if (role !== 'admin') return { ok: false, message: 'Akses ditolak.' };
      await populateDkvData(db, actor);
      saveDB(db);
      return {
        ok: true,
        data: buildFilteredData(db, session),
        message: '72 data peserta didik DKV, 14 guru pembimbing DKV, dan 22 DUDIKA DKV berhasil dimuat.',
      };
    }

    case 'seedSampleData': {
      if (role !== 'admin') return { ok: false, message: 'Akses ditolak.' };
      await populateSampleData(db, actor);
      pushLog(db, actor, 'ISI_DATA_CONTOH', 'SEMUA_SHEET', 'Data contoh DKV ditambahkan');
      saveDB(db);
      return {
        ok: true,
        data: buildFilteredData(db, session),
        message: 'Data contoh DKV berhasil ditambahkan.',
      };
    }

    case 'clearSampleData': {
      if (role !== 'admin') return { ok: false, message: 'Akses ditolak.' };
      const samplePenIds = new Set(db.penempatans.filter((p) => p.is_sample).map((p) => p.id));
      db.nilaiA = db.nilaiA.filter((n) => !samplePenIds.has(n.penempatan_id));
      db.nilaiB = db.nilaiB.filter((n) => !samplePenIds.has(n.penempatan_id));
      db.nilaiC = db.nilaiC.filter((n) => !samplePenIds.has(n.penempatan_id));
      db.penempatans = db.penempatans.filter((p) => !p.is_sample);
      db.siswas = db.siswas.filter((s) => !s.is_sample);
      db.dudikas = db.dudikas.filter((d) => !d.is_sample);
      pushLog(db, actor, 'HAPUS_DATA_CONTOH', 'SEMUA_SHEET', 'Seluruh data contoh dihapus');
      saveDB(db);
      return { ok: true, data: buildFilteredData(db, session), message: 'Seluruh data contoh berhasil dihapus.' };
    }

    case 'backupSpreadsheet': {
      if (role !== 'admin') return { ok: false, message: 'Akses ditolak.' };
      const jsonBlob = JSON.stringify(db, null, 2);
      pushLog(db, actor, 'CADANGAN_DATA', 'JSON_EXPORT', 'Ekspor cadangan seluruh basis data');
      saveDB(db);
      return {
        ok: true,
        data: { json: jsonBlob, filename: `BACKUP_DB_PKL_SMKN2_${new Date().toISOString().slice(0, 10)}.json` },
        message: 'Berkas cadangan data siap diunduh.',
      };
    }

    case 'archiveYear': {
      if (role !== 'admin') return { ok: false, message: 'Akses ditolak.' };
      const label = `${db.setting.tahun_ajaran} (${db.setting.semester})`;
      db.archives = db.archives || [];
      db.archives.push({
        label,
        created_at: now,
        count_penempatan: db.penempatans.length,
      });
      db.penempatans = [];
      db.nilaiA = [];
      db.nilaiB = [];
      db.nilaiC = [];
      if (payload.tahun_ajaran_baru) db.setting.tahun_ajaran = String(payload.tahun_ajaran_baru);
      if (payload.semester_baru) db.setting.semester = String(payload.semester_baru);
      pushLog(
        db,
        actor,
        'TUTUP_TAHUN_AJARAN',
        label,
        `Diarsipkan. Periode baru: ${db.setting.tahun_ajaran} (${db.setting.semester})`
      );
      saveDB(db);
      return {
        ok: true,
        data: buildFilteredData(db, session),
        message: `Periode ${label} berhasil diarsipkan. Sistem siap untuk ${db.setting.tahun_ajaran}.`,
      };
    }

    default:
      return { ok: false, message: `Aksi tidak dikenal: ${action}` };
  }
}
