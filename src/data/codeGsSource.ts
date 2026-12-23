import { DKV_GURU_LIST, DKV_RAW_RECORDS } from './dkvData';

const DKV_GURU_JSON = JSON.stringify(DKV_GURU_LIST);
const DKV_RECORDS_JSON = JSON.stringify(DKV_RAW_RECORDS);

export const CODE_GS_SOURCE = `/**
 * ============================================================================
 * SISTEM PENGELOLAAN PKL — SMK NEGERI 2 GORONTALO
 * Backend Google Apps Script Web App (Code.gs)
 * Database: Google Spreadsheet (DB_PKL_SMKN2_GORONTALO)
 * Tahun Pelajaran Default: 2026/2027, Semester Ganjil
 * ============================================================================
 * PETUNJUK SINGKAT:
 * 1. Buat Google Spreadsheet baru bernama "DB_PKL_SMKN2_GORONTALO".
 * 2. Buka menu Ekstensi -> Apps Script.
 * 3. Hapus isi editor, tempel seluruh kode ini, lalu Simpan (Ctrl+S).
 * 4. Pilih fungsi "setupSpreadsheet" di toolbar atas, lalu klik Jalankan (Run).
 * 5. Klik Terapkan (Deploy) -> Deployment baru -> Aplikasi web:
 *    - Jalankan sebagai: Saya (Me)
 *    - Yang memiliki akses: Siapa saja (Anyone)
 * 6. Salin URL Web App yang muncul dan tempel di halaman Pengaturan aplikasi.
 * ============================================================================
 */

var SESSION_TTL_SEC = 8 * 60 * 60; // 8 jam
var MAX_LOGIN_FAIL = 5;
var LOCK_DURATION_MS = 5 * 60 * 1000; // 5 menit

var SHEETS = {
  SETTING: ['key', 'value', 'created_at', 'updated_at', 'updated_by'],
  PROGRAM: ['kode', 'nama', 'nama_dicetak', 'kaprog_nama', 'kaprog_nip', 'aktif', 'created_at', 'updated_at', 'updated_by'],
  TP: ['id', 'program_kode', 'urutan', 'teks_tp', 'label_elemen_A', 'label_elemen_B', 'label_elemen_C', 'created_at', 'updated_at', 'updated_by'],
  USERS: ['id', 'username', 'password_hash', 'salt', 'nama', 'peran', 'program_kode', 'nip', 'aktif', 'last_login', 'created_at', 'updated_at', 'updated_by'],
  GURU: ['id', 'nama', 'nip', 'program_kode', 'password_hash', 'salt', 'wajib_ganti', 'gagal_login', 'terkunci_sampai', 'user_id', 'aktif', 'created_at', 'updated_at', 'updated_by'],
  SISWA: ['id', 'nisn', 'nama', 'kelas', 'program_kode', 'tahun_ajaran', 'aktif', 'jenis_kelamin', 'is_sample', 'created_at', 'updated_at', 'updated_by'],
  DUDIKA: ['id', 'nama_tempat', 'alamat', 'bidang_usaha', 'instruktur_nama', 'instruktur_jabatan', 'instruktur_telp', 'user_id_instruktur', 'aktif', 'is_sample', 'created_at', 'updated_at', 'updated_by', 'instruktur_nip'],
  PENEMPATAN: ['id', 'siswa_id', 'dudika_id', 'guru_id', 'tgl_mulai', 'tgl_selesai', 'tahun_ajaran', 'semester', 'kota_kab', 'proyek', 'keterangan_status', 'is_sample', 'created_at', 'updated_at', 'updated_by'],
  NILAI_A: ['id', 'penempatan_id', 'skor_1', 'skor_2', 'skor_3', 'skor_4', 'desk_1', 'desk_2', 'desk_3', 'desk_4', 'rata_rata', 'sakit', 'ijin', 'alpa', 'keterangan', 'locked', 'tgl_input', 'input_oleh', 'created_at', 'updated_at', 'updated_by'],
  NILAI_B: ['id', 'penempatan_id', 'skor_1', 'skor_2', 'skor_3', 'skor_4', 'desk_1', 'desk_2', 'desk_3', 'desk_4', 'rata_rata', 'sakit', 'ijin', 'alpa', 'keterangan', 'locked', 'tgl_input', 'input_oleh', 'created_at', 'updated_at', 'updated_by'],
  NILAI_C: ['id', 'penempatan_id', 'skor_1', 'skor_2', 'skor_3', 'skor_4', 'desk_1', 'desk_2', 'desk_3', 'desk_4', 'rata_rata', 'locked', 'tgl_input', 'input_oleh', 'created_at', 'updated_at', 'updated_by'],
  REKAP: ['penempatan_id', 'A_rata', 'B_rata', 'C_rata', 'nilai_akhir', 'predikat', 'status_kelengkapan', 'tgl_hitung', 'tp1_A', 'tp1_B', 'tp1_C', 'tp1_akhir', 'tp2_A', 'tp2_B', 'tp2_C', 'tp2_akhir', 'tp3_A', 'tp3_B', 'tp3_C', 'tp3_akhir', 'tp4_A', 'tp4_B', 'tp4_C', 'tp4_akhir', 'created_at', 'updated_at', 'updated_by'],
  PENDAFTARAN_KEMBALI: ['siswa_id', 'laporan_lengkap', 'jurnal_lengkap', 'nilai_eraport_masuk', 'lulus_penampilan', 'lulus_atribut', 'bawa_atk', 'skor', 'status', 'catatan', 'penilai', 'tgl_penilaian', 'created_at', 'updated_at', 'updated_by'],
  LOG: ['id', 'waktu', 'user', 'aksi', 'target', 'keterangan', 'created_at', 'updated_at', 'updated_by']
};

/**
 * Jalankan fungsi ini PERTAMA KALI untuk membuat seluruh sheet, header,
 * pengaturan sekolah default, 6 program keahlian, TP standar, dan akun Admin awal.
 */
function setupSpreadsheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var now = new Date().toISOString();

  Object.keys(SHEETS).forEach(function (name) {
    var sheet = ss.getSheetByName(name);
    if (!sheet) {
      sheet = ss.insertSheet(name);
    }
    if (sheet.getLastRow() === 0) {
      sheet.appendRow(SHEETS[name]);
      sheet.getRange(1, 1, 1, SHEETS[name].length).setFontWeight('bold').setBackground('#e2e8f0');
      sheet.setFrozenRows(1);
    }
  });

  // 1. Seed SETTING jika kosong
  var settingSheet = ss.getSheetByName('SETTING');
  if (settingSheet.getLastRow() <= 1) {
    var defaults = [
      ['nama_sekolah', 'SMK NEGERI 2 GORONTALO'],
      ['pemerintah', 'PEMERINTAH PROVINSI GORONTALO'],
      ['dinas', 'DINAS PENDIDIKAN DAN KEBUDAYAAN'],
      ['alamat', 'Jl. Drs. Achmad Nadjamudin, Kel. Limba U2, Kec. Kota Selatan'],
      ['email', 'smknduagorontalo@gmail.com'],
      ['kota', 'KOTA GORONTALO'],
      ['kota_ttd', 'Gorontalo'],
      ['tahun_ajaran', '2026/2027'],
      ['semester', 'Ganjil'],
      ['tanggal_cetak', "'Desember 2026"],
      ['logo_sekolah_url', ''],
      ['logo_provinsi_url', ''],
      ['bobot_A', '60'],
      ['bobot_B', '20'],
      ['bobot_C', '20'],
      ['instruktur_login_aktif', 'FALSE'],
      ['siswa_login_aktif', 'TRUE'],
      ['kaprog_bisa_edit', 'FALSE'],
      ['password_awal_guru', 'PKL26'],
      ['template_desk_A', 'Sangat baik dalam {elemen}.'],
      ['template_desk_B', 'Baik dalam {elemen}.'],
      ['template_desk_C', 'Cukup dalam {elemen}, perlu ditingkatkan.'],
      ['template_desk_D', 'Kurang dalam {elemen}, perlu bimbingan lebih lanjut.']
    ];
    defaults.forEach(function (pair) {
      settingSheet.appendRow([pair[0], pair[1], now, now, 'system']);
    });
  }

  // 2. Seed PROGRAM jika kosong
  var progSheet = ss.getSheetByName('PROGRAM');
  var programs = [
    ['DKV', 'DKV', 'Desain Komunikasi Visual', 'Abdul Rahman Bahsoan', '', true]
  ];
  if (progSheet.getLastRow() <= 1) {
    programs.forEach(function (p) {
      progSheet.appendRow([p[0], p[1], p[2], p[3], p[4], p[5], now, now, 'system']);
    });
  }

  // 3. Seed TP jika kosong
  var tpSheet = ss.getSheetByName('TP');
  if (tpSheet.getLastRow() <= 1) {
    var teksTp = [
      'Peserta didik mampu menerapkan etika berkomunikasi secara lisan atau tulisan, integritas (antara lain jujur, disiplin, komitmen, dan tanggungjawab) etos kerja, bekerja secara mandiri dan/atau secara tim, kepedulian social dan lingkungan, serta ketaatan terhadap norma, K3LH, dan POS yang berlaku didunia kerja',
      'Peserta didik mampu menerapkan kompetensi teknis pada pekerjaan sesuai POS yang berlaku di dunia kerja',
      'Peserta didik mampu menerapkan kompetensi teknis baru/atau kompetensi teknis yang belum tuntas dipelajari disatuan sesuai konsentrasi keahlian',
      'Peserta didik mampu melakukan analisis usaha terkait dunia kerja secara mandiri'
    ];
    var elA = [
      'Menerapkan soft skills yang dibutuhkan dalam dunia kerja (tempat PKL)',
      'Menerapkan norma, POS dan K3LH yang ada pada dunia kerja (tempat PKL)',
      'Menerapkan kompetensi teknis yang sudah dipelajari di sekolah dan/atau baru dipelajari pada dunia kerja (tempat PKL)',
      'Memahami alur bisnis dunia kerja tempat PKL'
    ];
    var elB = [
      'Internalisasi dan penerapan soft skills',
      'Penerapan Hard Skills',
      'Peningkatan dan pengembangan hard skills',
      'Penyiapan kemandirian Berwirausaha/ Memahami alur bisnis dunia kerja tempat PKL'
    ];
    var elC = [
      'Sikap/Penampilan',
      'Penguasaan Teori',
      'Sistematika penulisan dan isi laporan',
      'Penjelasan analisis kewirausahaan'
    ];
    programs.forEach(function (p) {
      for (var i = 0; i < 4; i++) {
        tpSheet.appendRow(['TP-' + p[0] + '-' + (i + 1), p[0], i + 1, teksTp[i], elA[i], elB[i], elC[i], now, now, 'system']);
      }
    });
  }

  // 4. Seed USERS Admin pertama (admin / admin123) jika kosong
  var usersSheet = ss.getSheetByName('USERS');
  if (usersSheet.getLastRow() <= 1) {
    var salt = generateSalt_();
    var hash = hashPassword_('admin123', salt);
    usersSheet.appendRow(['USR-ADMIN-1', 'admin', hash, salt, 'Administrator PKL', 'admin', '', '', true, '', now, now, 'system']);
  }

  return 'Setup Spreadsheet DB_PKL_SMKN2_GORONTALO berhasil diselesaikan.';
}

/* ==================== HTTP ENTRYPOINTS ==================== */

function doGet(e) {
  return jsonOut_({
    ok: true,
    data: {
      app: 'Sistem Pengelolaan PKL SMK Negeri 2 Gorontalo',
      status: 'ready',
      timestamp: new Date().toISOString()
    },
    message: 'API aktif'
  });
}

function doPost(e) {
  try {
    var body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var action = body.action || '';
    var payload = body.payload || {};
    var token = body.token || '';

    if (action === 'getPublicMaster') return jsonOut_(handleGetPublicMaster_());
    if (action === 'loginGuru') return jsonOut_(handleLoginGuru_(payload));
    if (action === 'login') return jsonOut_(handleLogin_(payload));

    var session = verifySession_(token);
    if (!session) {
      return jsonOut_({ ok: false, message: 'Sesi login telah berakhir. Silakan login kembali.' });
    }

    var lock = LockService.getScriptLock();
    var writeActions = [
      'gantiPassword', 'updateProfilGuru', 'resetPasswordGuru', 'saveSiswa', 'deleteSiswa', 'importSiswa',
      'saveDudika', 'updateInstrukturDudika', 'deleteDudika', 'savePenempatan', 'batchPenempatan', 'deletePenempatan',
      'saveNilaiA', 'saveNilaiB', 'saveNilaiC', 'lockNilai', 'saveSetting',
      'saveProgram', 'saveTP', 'manageUser', 'manageGuru', 'savePendaftaranKembali',
      'seedSampleData', 'seedDataDKV', 'clearSampleData', 'archiveYear'
    ];
    var needsLock = writeActions.indexOf(action) !== -1;
    if (needsLock) {
      lock.waitLock(15000);
    }

    try {
      switch (action) {
        case 'getMaster':
        case 'getDashboard':
        case 'getRekap':
          return jsonOut_(handleGetFullData_(session));
        case 'getERaportData':
          return jsonOut_(handleGetERaportData_(session));
        case 'getPendaftaranKembaliDkv':
          return jsonOut_(handleGetPendaftaranKembaliDkv_(session));
        case 'savePendaftaranKembali':
          return jsonOut_(handleSavePendaftaranKembali_(session, payload));
        case 'getRaport':
          return jsonOut_(handleGetRaport_(session, payload));
        case 'gantiPassword':
          return jsonOut_(handleGantiPassword_(session, payload));
        case 'updateProfilGuru':
          return jsonOut_(handleUpdateProfilGuru_(session, payload));
        case 'resetPasswordGuru':
          return jsonOut_(handleResetPasswordGuru_(session, payload));
        case 'saveSiswa':
          return jsonOut_(handleSaveSiswa_(session, payload));
        case 'deleteSiswa':
          return jsonOut_(handleDeleteSiswa_(session, payload));
        case 'importSiswa':
          return jsonOut_(handleImportSiswa_(session, payload));
        case 'saveDudika':
          return jsonOut_(handleSaveDudika_(session, payload));
        case 'updateInstrukturDudika':
          return jsonOut_(handleUpdateInstrukturDudika_(session, payload));
        case 'deleteDudika':
          return jsonOut_(handleDeleteDudika_(session, payload));
        case 'savePenempatan':
          return jsonOut_(handleSavePenempatan_(session, payload));
        case 'batchPenempatan':
          return jsonOut_(handleBatchPenempatan_(session, payload));
        case 'deletePenempatan':
          return jsonOut_(handleDeletePenempatan_(session, payload));
        case 'saveNilaiA':
          return jsonOut_(handleSaveNilai_(session, 'A', payload));
        case 'saveNilaiB':
          return jsonOut_(handleSaveNilai_(session, 'B', payload));
        case 'saveNilaiC':
          return jsonOut_(handleSaveNilai_(session, 'C', payload));
        case 'lockNilai':
          return jsonOut_(handleLockNilai_(session, payload));
        case 'saveSetting':
          return jsonOut_(handleSaveSetting_(session, payload));
        case 'saveProgram':
          return jsonOut_(handleSaveProgram_(session, payload));
        case 'saveTP':
          return jsonOut_(handleSaveTP_(session, payload));
        case 'manageUser':
          return jsonOut_(handleManageUser_(session, payload));
        case 'manageGuru':
          return jsonOut_(handleManageGuru_(session, payload));
        case 'seedSampleData':
          return jsonOut_(handleSeedSampleData_(session));
        case 'seedDataDKV':
          return jsonOut_(handleSeedDataDKV_(session));
        case 'clearSampleData':
          return jsonOut_(handleClearSampleData_(session));
        case 'backupSpreadsheet':
          return jsonOut_(handleBackupSpreadsheet_(session));
        case 'archiveYear':
          return jsonOut_(handleArchiveYear_(session, payload));
        default:
          return jsonOut_({ ok: false, message: 'Aksi API tidak dikenal: ' + action });
      }
    } finally {
      if (needsLock) lock.releaseLock();
    }
  } catch (err) {
    return jsonOut_({ ok: false, message: 'Kesalahan server: ' + err.message });
  }
}

/* ==================== CRYPTO & SESSION HELPERS ==================== */

function jsonOut_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function generateSalt_() {
  return Utilities.getUuid().replace(/-/g, '').substring(0, 16);
}

function hashPassword_(password, salt) {
  var raw = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(salt) + ':' + String(password), Utilities.Charset.UTF_8);
  return raw.map(function (b) {
    var v = (b < 0 ? b + 256 : b).toString(16);
    return v.length === 1 ? '0' + v : v;
  }).join('');
}

function createSession_(userObj) {
  var token = Utilities.getUuid() + '-' + Utilities.getUuid().substring(0, 8);
  var expiresAt = new Date(Date.now() + SESSION_TTL_SEC * 1000).toISOString();
  var session = { token: token, expires_at: expiresAt, user: userObj };
  CacheService.getScriptCache().put('SES_' + token, JSON.stringify(session), SESSION_TTL_SEC);
  return session;
}

function verifySession_(token) {
  if (!token) return null;
  var raw = CacheService.getScriptCache().get('SES_' + token);
  if (!raw) return null;
  try {
    var session = JSON.parse(raw);
    if (new Date(session.expires_at).getTime() < Date.now()) return null;
    return session;
  } catch (e) {
    return null;
  }
}

/* ==================== SHEET HELPERS ==================== */

function getRows_(sheetName) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet || sheet.getLastRow() <= 1) return [];
  var values = sheet.getDataRange().getValues();
  var headers = values[0];
  var out = [];
  for (var i = 1; i < values.length; i++) {
    var obj = { _row: i + 1 };
    for (var j = 0; j < headers.length; j++) {
      var hKey = String(headers[j] || '').trim();
      if (hKey) obj[hKey] = values[i][j];
    }
    out.push(obj);
  }
  return out;
}

function toPkBool_(v) {
  if (v === true || v === 1) return true;
  if (v === false || v === 0 || v === null || v === undefined) return false;
  var s = String(v).trim().toUpperCase();
  return s === 'TRUE' || s === 'YA' || s === 'YES' || s === '1' || s === 'V' || s === '✓' || s === 'SUDAH' || s === 'OK' || s === 'LULUS' || s === 'LENGKAP';
}

function normPkNisn_(v) {
  var s = String(v || '').trim().replace(/^'+/, '');
  if (/^\\d{8,9}$/.test(s)) return ('00' + s).slice(-10);
  return s;
}

function normRowKeys_(row) {
  var out = {};
  Object.keys(row || {}).forEach(function (k) {
    out[String(k || '').trim().toLowerCase()] = row[k];
  });
  return out;
}

function getSettingMap_() {
  var rows = getRows_('SETTING');
  var map = {};
  rows.forEach(function (r) { map[r.key] = r.value; });
  return {
    nama_sekolah: String(map.nama_sekolah || 'SMK NEGERI 2 GORONTALO'),
    pemerintah: String(map.pemerintah || 'PEMERINTAH PROVINSI GORONTALO'),
    dinas: String(map.dinas || 'DINAS PENDIDIKAN DAN KEBUDAYAAN'),
    alamat: String(map.alamat || ''),
    email: String(map.email || ''),
    kota: String(map.kota || 'KOTA GORONTALO'),
    kota_ttd: String(map.kota_ttd || 'Gorontalo'),
    tahun_ajaran: String(map.tahun_ajaran || '2026/2027'),
    semester: String(map.semester || 'Ganjil'),
    tanggal_cetak: String(map.tanggal_cetak || 'Desember 2026'),
    logo_sekolah_url: String(map.logo_sekolah_url || ''),
    logo_provinsi_url: String(map.logo_provinsi_url || ''),
    bobot_A: Number(map.bobot_A || 60),
    bobot_B: Number(map.bobot_B || 20),
    bobot_C: Number(map.bobot_C || 20),
    instruktur_login_aktif: String(map.instruktur_login_aktif).toUpperCase() === 'TRUE',
    siswa_login_aktif: String(map.siswa_login_aktif).toUpperCase() === 'TRUE',
    kaprog_bisa_edit: String(map.kaprog_bisa_edit).toUpperCase() === 'TRUE',
    password_awal_guru: String(map.password_awal_guru || 'PKL26'),
    template_desk_A: String(map.template_desk_A || 'Sangat baik dalam {elemen}.'),
    template_desk_B: String(map.template_desk_B || 'Baik dalam {elemen}.'),
    template_desk_C: String(map.template_desk_C || 'Cukup dalam {elemen}, perlu ditingkatkan.'),
    template_desk_D: String(map.template_desk_D || 'Kurang dalam {elemen}, perlu bimbingan lebih lanjut.')
  };
}

function upsertRow_(sheetName, keyCol, keyVal, dataObj, actor) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(sheetName);
  var headers = SHEETS[sheetName];
  var lastCol = sheet.getLastColumn();
  if (lastCol > 0 && lastCol < headers.length) {
    var missingHeaders = headers.slice(lastCol);
    sheet.getRange(1, lastCol + 1, 1, missingHeaders.length).setValues([missingHeaders]).setFontWeight('bold').setBackground('#e2e8f0');
  }
  var rows = getRows_(sheetName);
  var now = new Date().toISOString();
  var existing = null;
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i][keyCol]) === String(keyVal)) {
      existing = rows[i];
      break;
    }
  }
  var rowValues = headers.map(function (h) {
    if (h === 'created_at') return existing ? (existing.created_at || now) : now;
    if (h === 'updated_at') return now;
    if (h === 'updated_by') return actor || 'system';
    if (dataObj[h] !== undefined) return dataObj[h];
    return existing ? (existing[h] !== undefined ? existing[h] : '') : '';
  });
  if (existing) {
    sheet.getRange(existing._row, 1, 1, headers.length).setValues([rowValues]);
  } else {
    sheet.appendRow(rowValues);
  }
}

function appendLog_(actor, aksi, target, keterangan) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('LOG');
  var now = new Date().toISOString();
  sheet.appendRow(['LOG-' + Date.now(), now, actor, aksi, target, keterangan, now, now, actor]);
}

/* ==================== AUTH HANDLERS ==================== */

function handleGetPublicMaster_() {
  var setting = getSettingMap_();
  var gurus = getRows_('GURU').filter(function (g) { return g.aktif !== false && String(g.aktif).toUpperCase() !== 'FALSE'; })
    .map(function (g) { return { id: g.id, nama: g.nama, program_kode: g.program_kode }; });
  var programs = getRows_('PROGRAM');

  var pendaftaranSummary = {
    totalSiswa: 0,
    terdaftar: 0,
    lulus: 0,
    bisaTerimaRaport: 0,
    belumLengkap: 0,
    belumDiperiksa: 0,
    perSyarat: {
      laporan_lengkap: 0,
      jurnal_lengkap: 0,
      nilai_eraport_masuk: 0,
      lulus_penampilan: 0,
      lulus_atribut: 0,
      bawa_atk: 0
    }
  };

  try {
    var dkvSiswas = getRows_('SISWA').filter(function (s) {
      return String(s.program_kode || '').trim().toUpperCase() === 'DKV' &&
             s.aktif !== false && String(s.aktif).trim().toUpperCase() !== 'FALSE';
    });
    var activeMap = {};
    var nisnToId = {};
    dkvSiswas.forEach(function (s) {
      var sid = String(s.id || '').trim();
      if (!sid) return;
      activeMap[sid] = true;
      var n = normPkNisn_(s.nisn);
      if (n) nisnToId[n] = sid;
    });
    pendaftaranSummary.totalSiswa = dkvSiswas.length;

    // Deduplikasi baris PENDAFTARAN_KEMBALI per siswa_id (baris terbaru yang digunakan)
    var latestBySiswa = {};
    var pkRows = getRows_('PENDAFTARAN_KEMBALI');
    pkRows.forEach(function (rawRow) {
      var r = normRowKeys_(rawRow);
      var rawSid = String(r.siswa_id || '').trim();
      var canonicalId = '';
      if (rawSid && activeMap[rawSid]) {
        canonicalId = rawSid;
      } else if (rawSid && nisnToId[normPkNisn_(rawSid)]) {
        canonicalId = nisnToId[normPkNisn_(rawSid)];
      } else if (r.nisn && nisnToId[normPkNisn_(r.nisn)]) {
        canonicalId = nisnToId[normPkNisn_(r.nisn)];
      }
      if (!canonicalId) return;
      latestBySiswa[canonicalId] = r;
    });

    Object.keys(latestBySiswa).forEach(function (sid) {
      var r = latestBySiswa[sid];
      var c1 = toPkBool_(r.laporan_lengkap);
      var c2 = toPkBool_(r.jurnal_lengkap);
      var c3 = toPkBool_(r.nilai_eraport_masuk);
      var c4 = toPkBool_(r.lulus_penampilan);
      var c5 = toPkBool_(r.lulus_atribut);
      var c6 = toPkBool_(r.bawa_atk);

      if (c1) pendaftaranSummary.perSyarat.laporan_lengkap++;
      if (c2) pendaftaranSummary.perSyarat.jurnal_lengkap++;
      if (c3) pendaftaranSummary.perSyarat.nilai_eraport_masuk++;
      if (c4) pendaftaranSummary.perSyarat.lulus_penampilan++;
      if (c5) pendaftaranSummary.perSyarat.lulus_atribut++;
      if (c6) pendaftaranSummary.perSyarat.bawa_atk++;

      if (c1 && c2 && c3) pendaftaranSummary.bisaTerimaRaport++;

      var metCount = (c1 ? 1 : 0) + (c2 ? 1 : 0) + (c3 ? 1 : 0) + (c4 ? 1 : 0) + (c5 ? 1 : 0) + (c6 ? 1 : 0);
      var hasNote = String(r.catatan || '').trim().length > 0;
      if (metCount === 6) pendaftaranSummary.lulus++;
      else if (metCount > 0 || hasNote) pendaftaranSummary.belumLengkap++;
    });

    pendaftaranSummary.terdaftar = pendaftaranSummary.lulus + pendaftaranSummary.belumLengkap;
    pendaftaranSummary.belumDiperiksa = Math.max(0, pendaftaranSummary.totalSiswa - pendaftaranSummary.terdaftar);
  } catch (e) {
    // Abaikan jika sheet PENDAFTARAN_KEMBALI belum dibuat
  }

  return {
    ok: true,
    data: {
      setting: setting,
      guruList: gurus,
      programs: programs,
      pendaftaranSummary: pendaftaranSummary
    }
  };
}

function handleLoginGuru_(payload) {
  var guruId = payload.guru_id || '';
  var nama = String(payload.nama || '').trim();
  var nip = String(payload.nip || '').replace(/\\s+/g, '');
  var password = String(payload.password || '');

  var gurus = getRows_('GURU');
  var guru = null;
  for (var i = 0; i < gurus.length; i++) {
    if ((guruId && gurus[i].id === guruId) || String(gurus[i].nama).trim().toLowerCase() === nama.toLowerCase()) {
      guru = gurus[i];
      break;
    }
  }
  if (!guru) return { ok: false, message: 'Nama guru tidak ditemukan.' };

  if (guru.terkunci_sampai && new Date(guru.terkunci_sampai).getTime() > Date.now()) {
    var sisa = Math.ceil((new Date(guru.terkunci_sampai).getTime() - Date.now()) / 60000);
    return { ok: false, message: 'Akun terkunci sementara karena 5 kali gagal login. Coba lagi dalam ' + sisa + ' menit.' };
  }

  var hash = hashPassword_(password, guru.salt);
  if (hash !== guru.password_hash) {
    recordGuruFail_(guru);
    return { ok: false, message: 'Password salah.' };
  }

  // NIP tidak memblokir login; disimpan otomatis sebagai inputan Laporan & Raport PKL
  var finalNip = nip ? nip : String(guru.nip || '');
  upsertRow_('GURU', 'id', guru.id, { nip: finalNip, gagal_login: 0, terkunci_sampai: '' }, guru.nama);
  appendLog_(guru.nama, 'LOGIN_GURU', guru.id, 'Login berhasil');

  var session = createSession_({
    id: guru.user_id || guru.id,
    username: finalNip || guru.nama,
    nama: guru.nama,
    peran: 'guru',
    program_kode: guru.program_kode,
    nip: finalNip,
    guru_id: guru.id,
    wajib_ganti: guru.wajib_ganti === true || String(guru.wajib_ganti).toUpperCase() === 'TRUE'
  });
  return { ok: true, data: session, message: 'Login berhasil.' };
}

function handleUpdateProfilGuru_(session, payload) {
  var nextNama = payload.nama !== undefined ? String(payload.nama || '').trim() : String(session.user.nama || '').trim();
  var nextNip = payload.nip !== undefined ? String(payload.nip || '').trim() : String(session.user.nip || '').trim();
  if (nextNama.length < 2) {
    return { ok: false, message: 'Nama lengkap minimal 2 karakter.' };
  }

  if (session.user.peran === 'guru' && session.user.guru_id) {
    var gurus = getRows_('GURU');
    var dup = gurus.filter(function (g) {
      return g.id !== session.user.guru_id &&
        g.aktif !== false &&
        String(g.aktif).toUpperCase() !== 'FALSE' &&
        String(g.nama || '').trim().toLowerCase() === nextNama.toLowerCase();
    })[0];
    if (dup) {
      return { ok: false, message: 'Nama guru "' + nextNama + '" sudah digunakan oleh akun guru lain.' };
    }
    upsertRow_('GURU', 'id', session.user.guru_id, { nama: nextNama, nip: nextNip }, nextNama);
    session.user.nama = nextNama;
    session.user.nip = nextNip;
    session.user.username = nextNip || nextNama;
  } else {
    upsertRow_('USERS', 'id', session.user.id, { nama: nextNama, nip: nextNip }, nextNama);
    session.user.nama = nextNama;
    session.user.nip = nextNip;
  }

  if (session.token) {
    CacheService.getScriptCache().put('SES_' + session.token, JSON.stringify(session), SESSION_TTL_SEC);
  }

  appendLog_(nextNama, 'UBAH_PROFIL', session.user.guru_id || session.user.id, 'Profil diperbarui: Nama=' + nextNama + ', NIP=' + (nextNip || '(kosong)'));
  return { ok: true, data: { nama: nextNama, nip: nextNip }, message: 'Nama dan NIP berhasil disimpan.' };
}

function recordGuruFail_(guru) {
  var fails = Number(guru.gagal_login || 0) + 1;
  var lockUntil = '';
  if (fails >= MAX_LOGIN_FAIL) {
    lockUntil = new Date(Date.now() + LOCK_DURATION_MS).toISOString();
    fails = 0;
  }
  upsertRow_('GURU', 'id', guru.id, { gagal_login: fails, terkunci_sampai: lockUntil }, 'system');
}

function handleLogin_(payload) {
  var username = String(payload.username || '').trim();
  var password = String(payload.password || '');
  var mode = String(payload.mode || 'user');
  var setting = getSettingMap_();

  if (mode === 'siswa') {
    var normNisn = username.replace(/\s+/g, '');
    var normPwd = password.trim().replace(/\s+/g, '');
    var siswas = getRows_('SISWA');
    var siswa = siswas.filter(function (s) {
      if (s.aktif === false || String(s.aktif).toUpperCase() === 'FALSE') return false;
      if (String(s.program_kode || '').toUpperCase() !== 'DKV') return false;
      var sNisn = String(s.nisn || '').trim();
      return sNisn === normNisn || sNisn.replace(/^0+/, '') === normNisn.replace(/^0+/, '');
    })[0];
    if (!siswa) return { ok: false, message: 'NISN siswa DKV tidak ditemukan.' };
    var targetNisn = String(siswa.nisn || '').trim();
    if (normPwd !== targetNisn && normPwd.replace(/^0+/, '') !== targetNisn.replace(/^0+/, '')) {
      return { ok: false, message: 'Password siswa salah (gunakan NISN Anda).' };
    }
    var sesSiswa = createSession_({
      id: siswa.id,
      username: siswa.nisn,
      nama: siswa.nama,
      peran: 'siswa',
      program_kode: siswa.program_kode,
      nip: '',
      siswa_id: siswa.id
    });
    return { ok: true, data: sesSiswa };
  }

  var users = getRows_('USERS');
  var user = users.filter(function (u) { return String(u.username).toLowerCase() === username.toLowerCase(); })[0];
  if (!user) return { ok: false, message: 'Username tidak ditemukan.' };
  if (user.aktif === false || String(user.aktif).toUpperCase() === 'FALSE') {
    return { ok: false, message: 'Akun dinonaktifkan.' };
  }
  if (user.peran === 'instruktur' && !setting.instruktur_login_aktif) {
    return { ok: false, message: 'Login Instruktur DUDIKA sedang dinonaktifkan oleh Admin.' };
  }
  if (hashPassword_(password, user.salt) !== user.password_hash) {
    return { ok: false, message: 'Password salah.' };
  }

  upsertRow_('USERS', 'id', user.id, { last_login: new Date().toISOString() }, user.nama);
  var dudika = getRows_('DUDIKA').filter(function (d) { return d.user_id_instruktur === user.id; })[0];
  var session = createSession_({
    id: user.id,
    username: user.username,
    nama: user.nama,
    peran: user.peran,
    program_kode: user.program_kode || '',
    nip: user.nip || '',
    dudika_id: dudika ? dudika.id : ''
  });
  return { ok: true, data: session };
}

function handleGantiPassword_(session, payload) {
  var oldPass = String(payload.old_password || '');
  var newPass = String(payload.new_password || '');
  if (newPass.length < 5) return { ok: false, message: 'Password baru minimal 5 karakter.' };

  if (session.user.peran === 'guru' && session.user.guru_id) {
    var guru = getRows_('GURU').filter(function (g) { return g.id === session.user.guru_id; })[0];
    if (!guru) return { ok: false, message: 'Data guru tidak ditemukan.' };
    if (hashPassword_(oldPass, guru.salt) !== guru.password_hash) {
      return { ok: false, message: 'Password lama salah.' };
    }
    var newSalt = generateSalt_();
    upsertRow_('GURU', 'id', guru.id, {
      password_hash: hashPassword_(newPass, newSalt),
      salt: newSalt,
      wajib_ganti: false
    }, session.user.nama);
    appendLog_(session.user.nama, 'GANTI_PASSWORD', guru.id, 'Guru mengganti password');
    return { ok: true, message: 'Password berhasil diperbarui.' };
  }

  var user = getRows_('USERS').filter(function (u) { return u.id === session.user.id; })[0];
  if (!user) return { ok: false, message: 'Akun tidak ditemukan.' };
  if (hashPassword_(oldPass, user.salt) !== user.password_hash) {
    return { ok: false, message: 'Password lama salah.' };
  }
  var salt = generateSalt_();
  upsertRow_('USERS', 'id', user.id, { password_hash: hashPassword_(newPass, salt), salt: salt }, session.user.nama);
  appendLog_(session.user.nama, 'GANTI_PASSWORD', user.id, 'Pengguna mengganti password');
  return { ok: true, message: 'Password berhasil diperbarui.' };
}

function handleResetPasswordGuru_(session, payload) {
  if (session.user.peran !== 'admin') return { ok: false, message: 'Hanya Admin yang dapat mereset password.' };
  var setting = getSettingMap_();
  var defaultPwd = setting.password_awal_guru || 'PKL26';
  var salt = generateSalt_();
  upsertRow_('GURU', 'id', payload.guru_id, {
    password_hash: hashPassword_(defaultPwd, salt),
    salt: salt,
    wajib_ganti: true,
    gagal_login: 0,
    terkunci_sampai: ''
  }, session.user.nama);
  appendLog_(session.user.nama, 'RESET_PASSWORD_GURU', payload.guru_id, 'Password direset ke ' + defaultPwd);
  return { ok: true, message: 'Password guru berhasil direset ke ' + defaultPwd };
}

/* ==================== DATA READ & COMPUTE ==================== */

function handleGetFullData_(session) {
  var setting = getSettingMap_();
  var programs = getRows_('PROGRAM');
  var tps = getRows_('TP');
  var users = session.user.peran === 'admin' ? getRows_('USERS').map(sanitizeUser_) : [];
  var gurus = getRows_('GURU').map(sanitizeGuru_);
  var siswas = getRows_('SISWA');
  var dudikas = getRows_('DUDIKA');
  var penempatans = getRows_('PENEMPATAN');
  var nilaiA = getRows_('NILAI_A');
  var nilaiB = getRows_('NILAI_B');
  var nilaiC = getRows_('NILAI_C');
  var logs = session.user.peran === 'admin' ? getRows_('LOG').slice(-200).reverse() : [];

  // Filter berdasarkan peran
  if (session.user.peran === 'kaprog') {
    siswas = siswas.filter(function (s) { return s.program_kode === session.user.program_kode; });
    var sIds = siswas.map(function (s) { return s.id; });
    penempatans = penempatans.filter(function (p) { return sIds.indexOf(p.siswa_id) !== -1; });
  } else if (session.user.peran === 'guru') {
    penempatans = penempatans.filter(function (p) { return p.guru_id === session.user.guru_id; });
    var gIds = penempatans.map(function (p) { return p.siswa_id; });
    siswas = siswas.filter(function (s) { return gIds.indexOf(s.id) !== -1; });
  } else if (session.user.peran === 'instruktur') {
    penempatans = penempatans.filter(function (p) { return p.dudika_id === session.user.dudika_id; });
    var iIds = penempatans.map(function (p) { return p.siswa_id; });
    siswas = siswas.filter(function (s) { return iIds.indexOf(s.id) !== -1; });
  } else if (session.user.peran === 'siswa') {
    siswas = siswas.filter(function (s) { return s.id === session.user.siswa_id; });
    penempatans = penempatans.filter(function (p) { return p.siswa_id === session.user.siswa_id; });
  }

  var rekaps = penempatans.map(function (p) {
    var a = nilaiA.filter(function (x) { return x.penempatan_id === p.id; })[0];
    var b = nilaiB.filter(function (x) { return x.penempatan_id === p.id; })[0];
    var c = nilaiC.filter(function (x) { return x.penempatan_id === p.id; })[0];
    return computeRekapServer_(p.id, a, b, c, setting);
  });

  var pendaftaranKembali = [];
  if (session.user.peran === 'siswa') {
    try {
      ensurePendaftaranKembaliSheet_();
      pendaftaranKembali = getRows_('PENDAFTARAN_KEMBALI').filter(function (r) {
        return String(r.siswa_id) === String(session.user.siswa_id);
      });
    } catch (e) {
      pendaftaranKembali = [];
    }
  }

  var isSiswaRole = session.user.peran === 'siswa';
  programs = programs.filter(function (p) { return String(p.kode || '').toUpperCase() === 'DKV'; });

  return {
    ok: true,
    data: {
      setting: setting,
      programs: programs,
      tps: tps,
      users: users,
      gurus: gurus,
      siswas: siswas,
      dudikas: dudikas,
      penempatans: penempatans,
      nilaiA: isSiswaRole ? [] : nilaiA,
      nilaiB: isSiswaRole ? [] : nilaiB,
      nilaiC: isSiswaRole ? [] : nilaiC,
      rekaps: isSiswaRole
        ? rekaps.map(function (r) {
            return {
              penempatan_id: r.penempatan_id,
              A_rata: null,
              B_rata: null,
              C_rata: null,
              nilai_akhir: null,
              predikat: '',
              status_kelengkapan: r.lengkap ? 'Sudah Lengkap' : 'Belum Lengkap',
              lengkap: Boolean(r.lengkap),
              kurang: [],
              tgl_hitung: r.tgl_hitung || '',
              tp1_A: null, tp1_B: null, tp1_C: null, tp1_akhir: null,
              tp2_A: null, tp2_B: null, tp2_C: null, tp2_akhir: null,
              tp3_A: null, tp3_B: null, tp3_C: null, tp3_akhir: null,
              tp4_A: null, tp4_B: null, tp4_C: null, tp4_akhir: null,
              all_locked: Boolean(r.all_locked)
            };
          })
        : rekaps,
      pendaftaranKembali: pendaftaranKembali,
      logs: logs
    }
  };
}

function getERaportDudisServer_(guruId, guruNama) {
  var map = [
    { guru_id: 'GRU-DKV-01', guru_nama: 'ABD.AZIS LABANGA', dudi_list: ['CAHAYA BALIHO'] },
    { guru_id: 'GRU-DKV-02', guru_nama: 'ABDUL RAHMAN BAHSOAN', dudi_list: ['GALAXY GO PRODUCTION', 'ICA KOMPUTER', 'RENDER PRODUCTION'] },
    { guru_id: 'GRU-DKV-03', guru_nama: 'AYUNITA TULIYABU', dudi_list: ['OTANAHA SCREEN & PRINT'] },
    { guru_id: 'GRU-DKV-04', guru_nama: 'FATRAH MIOLO', dudi_list: ['DUNIA BALIHO', 'GORONTALO POST/ANDALAS PRINTING'] },
    { guru_id: 'GRU-DKV-05', guru_nama: 'IRFAN S BASRI', dudi_list: ['CV. MATAHARI PROMOSINDO', 'YULIA HOTEL'] },
    { guru_id: 'GRU-DKV-06', guru_nama: 'NURLELA DODA', dudi_list: ['MUFIDAH', 'PERC. SULTHAN', 'PT. BANG DESAIN'] },
    { guru_id: 'GRU-DKV-07', guru_nama: 'PATRIA WUMU', dudi_list: ['PERC. RISUKA'] },
    { guru_id: 'GRU-DKV-08', guru_nama: 'PUTRI VERONIKA', dudi_list: ['MAZTER DIGITAL PRINT & ADVERTISING'] },
    { guru_id: 'GRU-DKV-10', guru_nama: 'RIZAL ABDUL', dudi_list: ['MAKUTA CREATIV'] },
    { guru_id: 'GRU-DKV-11', guru_nama: 'SARIFIN AHMAD', dudi_list: ['PERC. RAIHKOM', 'RRI', 'TVRI'] },
    { guru_id: 'GRU-DKV-12', guru_nama: 'SRI MAGDALANA MAHMUD', dudi_list: ['BEST PRINTING'] },
    { guru_id: 'GRU-DKV-13', guru_nama: 'SYAHRUL RAMDHAN', dudi_list: ['PERC. AMANAH', 'SAS.ID'] },
    { guru_id: 'GRU-DKV-14', guru_nama: 'WAHAB ALI', dudi_list: ['PERCETAKAN 72'] }
  ];
  var cleanId = String(guruId || '').trim();
  for (var i = 0; i < map.length; i++) {
    if (cleanId && map[i].guru_id === cleanId) return map[i].dudi_list;
  }
  function normPerson(s) {
    return String(s || '').toUpperCase().replace(/\\b(DRS|DRA|DR|HJ|H|IR|PROF)\\.?\\s+/g, '').replace(/,.*$/g, '').replace(/[^A-Z0-9]+/g, ' ').trim();
  }
  var normIn = normPerson(guruNama);
  if (!normIn) return [];
  for (var j = 0; j < map.length; j++) {
    var target = normPerson(map[j].guru_nama);
    if (normIn === target || normIn.indexOf(target) !== -1 || target.indexOf(normIn) !== -1) {
      return map[j].dudi_list;
    }
  }
  return [];
}

function normDudiBaseServer_(name) {
  var cleaned = String(name || '').trim().toUpperCase().replace(/\\s+/g, ' ').replace(/\\s+[1-9]$/, '');
  if (cleaned === 'PERC. RENDER') return 'RENDER PRODUCTION';
  return cleaned;
}

function handleGetERaportData_(session) {
  if (session.user.peran !== 'guru') {
    return { ok: false, message: 'Halaman Guru e-Raport hanya dapat diakses oleh akun Guru pada daftar Guru e-Raport.' };
  }
  var assigned = getERaportDudisServer_(session.user.guru_id, session.user.nama);
  if (!assigned || assigned.length === 0) {
    return { ok: false, message: 'Akun Guru Anda tidak terdaftar pada pembagian DUDI Guru e-Raport.' };
  }
  var assignedNorm = assigned.map(normDudiBaseServer_);
  var setting = getSettingMap_();
  var programs = getRows_('PROGRAM');
  var tps = getRows_('TP');
  var gurus = getRows_('GURU').map(sanitizeGuru_);
  var allSiswas = getRows_('SISWA');
  var dudikas = getRows_('DUDIKA');
  var allPenempatans = getRows_('PENEMPATAN');
  var allNilaiA = getRows_('NILAI_A');
  var allNilaiB = getRows_('NILAI_B');
  var allNilaiC = getRows_('NILAI_C');

  var matchedDudikaIds = {};
  dudikas.forEach(function (d) {
    if (assignedNorm.indexOf(normDudiBaseServer_(d.nama_tempat)) !== -1) {
      matchedDudikaIds[d.id] = true;
    }
  });

  var penempatans = allPenempatans.filter(function (p) { return Boolean(matchedDudikaIds[p.dudika_id]); });
  var sIds = {};
  var pIds = {};
  penempatans.forEach(function (p) {
    sIds[p.siswa_id] = true;
    pIds[p.id] = true;
  });
  var siswas = allSiswas.filter(function (s) { return Boolean(sIds[s.id]); });
  var nilaiA = allNilaiA.filter(function (n) { return Boolean(pIds[n.penempatan_id]); });
  var nilaiB = allNilaiB.filter(function (n) { return Boolean(pIds[n.penempatan_id]); });
  var nilaiC = allNilaiC.filter(function (n) { return Boolean(pIds[n.penempatan_id]); });

  var rekaps = penempatans.map(function (p) {
    var a = nilaiA.filter(function (x) { return x.penempatan_id === p.id; })[0];
    var b = nilaiB.filter(function (x) { return x.penempatan_id === p.id; })[0];
    var c = nilaiC.filter(function (x) { return x.penempatan_id === p.id; })[0];
    return computeRekapServer_(p.id, a, b, c, setting);
  });

  return {
    ok: true,
    data: {
      setting: setting,
      programs: programs,
      tps: tps,
      users: [],
      gurus: gurus,
      siswas: siswas,
      dudikas: dudikas,
      penempatans: penempatans,
      nilaiA: nilaiA,
      nilaiB: nilaiB,
      nilaiC: nilaiC,
      rekaps: rekaps,
      logs: []
    }
  };
}

function isAbdulRahmanBahsoanServer_(user) {
  if (!user) return false;
  if (String(user.guru_id || '').trim() === 'GRU-DKV-02') return true;
  var norm = String(user.nama || '').toUpperCase().replace(/,.*$/g, '').replace(/[^A-Z0-9]+/g, ' ').trim();
  return norm.indexOf('ABDUL RAHMAN BAHSOAN') !== -1;
}

function ensurePendaftaranKembaliSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('PENDAFTARAN_KEMBALI');
  if (!sheet) {
    sheet = ss.insertSheet('PENDAFTARAN_KEMBALI');
    sheet.appendRow(SHEETS.PENDAFTARAN_KEMBALI);
    sheet.getRange(1, 1, 1, SHEETS.PENDAFTARAN_KEMBALI.length).setFontWeight('bold').setBackground('#e2e8f0');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function handleGetPendaftaranKembaliDkv_(session) {
  if (!isAbdulRahmanBahsoanServer_(session.user) && session.user.peran !== 'admin') {
    return { ok: false, message: 'Hanya Ketua Jurusan DKV (Abdul Rahman Bahsoan) yang dapat mengakses data ini.' };
  }
  ensurePendaftaranKembaliSheet_();
  var setting = getSettingMap_();
  var programs = getRows_('PROGRAM');
  var tps = getRows_('TP');
  var gurus = getRows_('GURU').map(sanitizeGuru_);
  var siswas = getRows_('SISWA').filter(function (s) {
    return String(s.program_kode || '').trim().toUpperCase() === 'DKV' && s.aktif !== false && String(s.aktif).trim().toUpperCase() !== 'FALSE';
  });
  var sIds = {};
  siswas.forEach(function (s) { sIds[String(s.id || '').trim()] = true; });
  var dudikas = getRows_('DUDIKA');
  var penempatans = getRows_('PENEMPATAN').filter(function (p) { return Boolean(sIds[String(p.siswa_id || '').trim()]); });
  var pIds = {};
  penempatans.forEach(function (p) { pIds[p.id] = true; });
  var nilaiA = getRows_('NILAI_A').filter(function (n) { return Boolean(pIds[n.penempatan_id]); });
  var nilaiB = getRows_('NILAI_B').filter(function (n) { return Boolean(pIds[n.penempatan_id]); });
  var nilaiC = getRows_('NILAI_C').filter(function (n) { return Boolean(pIds[n.penempatan_id]); });
  var rekaps = penempatans.map(function (p) {
    var a = nilaiA.filter(function (x) { return x.penempatan_id === p.id; })[0];
    var b = nilaiB.filter(function (x) { return x.penempatan_id === p.id; })[0];
    var c = nilaiC.filter(function (x) { return x.penempatan_id === p.id; })[0];
    return computeRekapServer_(p.id, a, b, c, setting);
  });
  var pendaftaranKembali = getRows_('PENDAFTARAN_KEMBALI');
  return {
    ok: true,
    data: {
      setting: setting,
      programs: programs,
      tps: tps,
      users: [],
      gurus: gurus,
      siswas: siswas,
      dudikas: dudikas,
      penempatans: penempatans,
      nilaiA: nilaiA,
      nilaiB: nilaiB,
      nilaiC: nilaiC,
      rekaps: rekaps,
      pendaftaranKembali: pendaftaranKembali,
      logs: []
    }
  };
}

function handleSavePendaftaranKembali_(session, payload) {
  if (!isAbdulRahmanBahsoanServer_(session.user) && session.user.peran !== 'admin') {
    return { ok: false, message: 'Akses ditolak. Hanya Abdul Rahman Bahsoan (Kajur DKV) yang berhak menilai.' };
  }
  ensurePendaftaranKembaliSheet_();
  var siswaId = String(payload.siswa_id || '').trim();
  if (!siswaId) return { ok: false, message: 'ID Siswa wajib diisi.' };
  var c1 = toPkBool_(payload.laporan_lengkap);
  var c2 = toPkBool_(payload.jurnal_lengkap);
  var c3 = toPkBool_(payload.nilai_eraport_masuk);
  var c4 = toPkBool_(payload.lulus_penampilan);
  var c5 = toPkBool_(payload.lulus_atribut);
  var c6 = toPkBool_(payload.bawa_atk);
  var count = (c1 ? 1 : 0) + (c2 ? 1 : 0) + (c3 ? 1 : 0) + (c4 ? 1 : 0) + (c5 ? 1 : 0) + (c6 ? 1 : 0);
  var catatan = String(payload.catatan || '').trim();
  var status = count === 6 ? 'LULUS' : ((count > 0 || catatan) ? 'BELUM_LENGKAP' : 'BELUM_DIPERIKSA');
  var now = new Date().toISOString();
  var rec = {
    siswa_id: siswaId,
    laporan_lengkap: c1,
    jurnal_lengkap: c2,
    nilai_eraport_masuk: c3,
    lulus_penampilan: c4,
    lulus_atribut: c5,
    bawa_atk: c6,
    skor: Math.round((count / 6) * 100),
    status: status,
    catatan: catatan,
    penilai: session.user.nama,
    tgl_penilaian: now
  };
  upsertRow_('PENDAFTARAN_KEMBALI', 'siswa_id', siswaId, rec, session.user.nama);
  appendLog_(session.user.nama, 'PENILAIAN_PENDAFTARAN_KEMBALI', siswaId, count + '/6 syarat (' + status + ')');
  return { ok: true, data: rec, message: 'Penilaian pendaftaran kembali tersimpan ke Spreadsheet.' };
}

function sanitizeUser_(u) {
  var copy = Object.assign({}, u);
  delete copy.password_hash;
  delete copy.salt;
  return copy;
}

function sanitizeGuru_(g) {
  var copy = Object.assign({}, g);
  delete copy.password_hash;
  delete copy.salt;
  return copy;
}

function computeRekapServer_(penempatanId, a, b, c, setting) {
  var wA = Number(setting.bobot_A || 60) / 100;
  var wB = Number(setting.bobot_B || 20) / 100;
  var wC = Number(setting.bobot_C || 20) / 100;
  var okScore = function (v) { return v !== '' && v !== null && v !== undefined && !isNaN(Number(v)) && Number(v) >= 0 && Number(v) <= 100; };
  var hasA = a && okScore(a.skor_1) && okScore(a.skor_2) && okScore(a.skor_3) && okScore(a.skor_4);
  var hasB = b && okScore(b.skor_1) && okScore(b.skor_2) && okScore(b.skor_3) && okScore(b.skor_4);
  var hasC = c && okScore(c.skor_1) && okScore(c.skor_2) && okScore(c.skor_3) && okScore(c.skor_4);
  var r2 = function (n) { return Math.round(n * 100) / 100; };

  var A_rata = hasA ? r2((Number(a.skor_1) + Number(a.skor_2) + Number(a.skor_3) + Number(a.skor_4)) / 4) : null;
  var B_rata = hasB ? r2((Number(b.skor_1) + Number(b.skor_2) + Number(b.skor_3) + Number(b.skor_4)) / 4) : null;
  var C_rata = hasC ? r2((Number(c.skor_1) + Number(c.skor_2) + Number(c.skor_3) + Number(c.skor_4)) / 4) : null;

  var kurang = [];
  if (!hasA) kurang.push('A');
  if (!hasB) kurang.push('B');
  if (!hasC) kurang.push('C');
  var lengkap = kurang.length === 0;

  var tpAkhir = function (idx) {
    if (!lengkap) return null;
    return r2(wA * Number(a['skor_' + idx]) + wB * Number(b['skor_' + idx]) + wC * Number(c['skor_' + idx]));
  };
  var t1 = tpAkhir(1), t2 = tpAkhir(2), t3 = tpAkhir(3), t4 = tpAkhir(4);
  var nilai_akhir = lengkap ? r2((t1 + t2 + t3 + t4) / 4) : null;
  var predikat = '';
  if (lengkap) {
    var rd = Math.round(nilai_akhir);
    predikat = rd >= 86 ? 'A' : (rd >= 71 ? 'B' : (rd >= 56 ? 'C' : 'D'));
  }

  return {
    penempatan_id: penempatanId,
    A_rata: A_rata, B_rata: B_rata, C_rata: C_rata,
    nilai_akhir: nilai_akhir, predikat: predikat,
    status_kelengkapan: lengkap ? 'Lengkap' : (kurang.length === 3 ? 'Belum ada nilai' : 'Belum lengkap (kurang: ' + kurang.join(', ') + ')'),
    lengkap: lengkap, kurang: kurang,
    tgl_hitung: new Date().toISOString(),
    tp1_A: hasA ? Number(a.skor_1) : null, tp1_B: hasB ? Number(b.skor_1) : null, tp1_C: hasC ? Number(c.skor_1) : null, tp1_akhir: t1,
    tp2_A: hasA ? Number(a.skor_2) : null, tp2_B: hasB ? Number(b.skor_2) : null, tp2_C: hasC ? Number(c.skor_2) : null, tp2_akhir: t2,
    tp3_A: hasA ? Number(a.skor_3) : null, tp3_B: hasB ? Number(b.skor_3) : null, tp3_C: hasC ? Number(c.skor_3) : null, tp3_akhir: t3,
    tp4_A: hasA ? Number(a.skor_4) : null, tp4_B: hasB ? Number(b.skor_4) : null, tp4_C: hasC ? Number(c.skor_4) : null, tp4_akhir: t4,
    all_locked: Boolean(lengkap && a.locked && b.locked && c.locked)
  };
}

function handleGetRaport_(session, payload) {
  var full = handleGetFullData_(session).data;
  var p = full.penempatans.filter(function (x) { return x.id === payload.penempatan_id; })[0];
  if (!p) return { ok: false, message: 'Data penempatan tidak ditemukan.' };
  var siswa = full.siswas.filter(function (s) { return s.id === p.siswa_id; })[0];
  var dudika = full.dudikas.filter(function (d) { return d.id === p.dudika_id; })[0];
  var guru = full.gurus.filter(function (g) { return g.id === p.guru_id; })[0] || null;
  var program = full.programs.filter(function (pr) { return pr.kode === siswa.program_kode; })[0];
  var tps = full.tps.filter(function (t) { return t.program_kode === siswa.program_kode; }).sort(function (x, y) { return x.urutan - y.urutan; });
  var a = full.nilaiA.filter(function (x) { return x.penempatan_id === p.id; })[0] || null;
  var b = full.nilaiB.filter(function (x) { return x.penempatan_id === p.id; })[0] || null;
  var c = full.nilaiC.filter(function (x) { return x.penempatan_id === p.id; })[0] || null;
  var rekap = full.rekaps.filter(function (x) { return x.penempatan_id === p.id; })[0];
  return { ok: true, data: { penempatan: p, siswa: siswa, dudika: dudika, guru: guru, program: program, tps: tps, nilaiA: a, nilaiB: b, nilaiC: c, rekap: rekap, setting: full.setting } };
}

/* ==================== WRITE HANDLERS ==================== */

function handleSaveNilai_(session, tipe, payload) {
  var setting = getSettingMap_();
  var penempatan = getRows_('PENEMPATAN').filter(function (p) { return p.id === payload.penempatan_id; })[0];
  if (!penempatan) return { ok: false, message: 'Penempatan tidak ditemukan.' };

  // Validasi hak akses
  var role = session.user.peran;
  if (role === 'siswa') return { ok: false, message: 'Siswa tidak diizinkan mengubah nilai.' };
  if (role === 'kaprog' && !setting.kaprog_bisa_edit) return { ok: false, message: 'Kaprog hanya memiliki akses lihat.' };
  if (role === 'guru') {
    if (penempatan.guru_id !== session.user.guru_id) return { ok: false, message: 'Bukan siswa bimbingan Anda.' };
    if (tipe === 'A' && setting.instruktur_login_aktif) return { ok: false, message: 'Nilai A hanya dapat diisi oleh Instruktur DUDIKA.' };
  }
  if (role === 'instruktur') {
    if (tipe !== 'A' || penempatan.dudika_id !== session.user.dudika_id) return { ok: false, message: 'Instruktur hanya dapat mengisi Nilai A siswa DUDIKA sendiri.' };
  }

  var sheetName = 'NILAI_' + tipe;
  var existing = getRows_(sheetName).filter(function (x) { return x.penempatan_id === payload.penempatan_id; })[0];
  if (existing && (existing.locked === true || String(existing.locked).toUpperCase() === 'TRUE') && role !== 'admin') {
    return { ok: false, message: 'Nilai ' + tipe + ' sudah dikunci. Hubungi Admin untuk membuka kunci.' };
  }

  var scores = [payload.skor_1, payload.skor_2, payload.skor_3, payload.skor_4].map(Number);
  for (var i = 0; i < 4; i++) {
    if (isNaN(scores[i]) || scores[i] < 0 || scores[i] > 100) {
      return { ok: false, message: 'Skor elemen ' + (i + 1) + ' harus berada pada rentang 0 - 100.' };
    }
  }

  var rata = Math.round(((scores[0] + scores[1] + scores[2] + scores[3]) / 4) * 100) / 100;
  var id = existing ? existing.id : ('N' + tipe + '-' + payload.penempatan_id);
  var record = {
    id: id,
    penempatan_id: payload.penempatan_id,
    skor_1: scores[0], skor_2: scores[1], skor_3: scores[2], skor_4: scores[3],
    desk_1: String(payload.desk_1 || ''), desk_2: String(payload.desk_2 || ''),
    desk_3: String(payload.desk_3 || ''), desk_4: String(payload.desk_4 || ''),
    rata_rata: rata,
    locked: existing ? existing.locked : false,
    tgl_input: new Date().toISOString(),
    input_oleh: session.user.nama
  };
  if (tipe === 'A' || tipe === 'B') {
    record.sakit = Math.max(0, Number(payload.sakit || 0));
    record.ijin = Math.max(0, Number(payload.ijin || 0));
    record.alpa = Math.max(0, Number(payload.alpa || 0));
    record.keterangan = String(payload.keterangan || '');
  }

  var oldSummary = existing ? ('rata ' + existing.rata_rata) : 'kosong';
  upsertRow_(sheetName, 'penempatan_id', payload.penempatan_id, record, session.user.nama);
  appendLog_(session.user.nama, 'SIMPAN_NILAI_' + tipe, payload.penempatan_id, oldSummary + ' -> rata ' + rata);

  // Refresh REKAP sheet
  var a = getRows_('NILAI_A').filter(function (x) { return x.penempatan_id === payload.penempatan_id; })[0];
  var b = getRows_('NILAI_B').filter(function (x) { return x.penempatan_id === payload.penempatan_id; })[0];
  var c = getRows_('NILAI_C').filter(function (x) { return x.penempatan_id === payload.penempatan_id; })[0];
  var rekap = computeRekapServer_(payload.penempatan_id, a, b, c, setting);
  upsertRow_('REKAP', 'penempatan_id', payload.penempatan_id, rekap, session.user.nama);

  return { ok: true, data: { record: record, rekap: rekap }, message: 'Nilai ' + tipe + ' berhasil disimpan.' };
}

function handleLockNilai_(session, payload) {
  var locked = Boolean(payload.locked);
  if (!locked && session.user.peran !== 'admin') {
    return { ok: false, message: 'Hanya Admin yang dapat membuka kunci nilai.' };
  }
  var sheetName = 'NILAI_' + payload.tipe;
  var existing = getRows_(sheetName).filter(function (x) { return x.penempatan_id === payload.penempatan_id; })[0];
  if (!existing) return { ok: false, message: 'Nilai belum diinput.' };
  upsertRow_(sheetName, 'penempatan_id', payload.penempatan_id, { locked: locked }, session.user.nama);
  appendLog_(session.user.nama, locked ? 'KUNCI_NILAI' : 'BUKA_KUNCI', payload.penempatan_id, 'Nilai ' + payload.tipe);
  return { ok: true, message: locked ? 'Nilai dikunci.' : 'Kunci nilai dibuka.' };
}

function handleSaveSiswa_(session, payload) {
  if (session.user.peran !== 'admin') return { ok: false, message: 'Akses ditolak.' };
  var nisn = String(payload.nisn || '').trim().replace(/^'+/, '');
  if (!/^\\d+$/.test(nisn)) return { ok: false, message: 'NISN hanya boleh berisi angka.' };
  var all = getRows_('SISWA');
  var dup = all.filter(function (s) {
    var existing = String(s.nisn || '').trim().replace(/^'+/, '');
    return existing === nisn && s.id !== payload.id;
  })[0];
  if (dup) return { ok: false, message: 'NISN ' + nisn + ' sudah terdaftar atas nama ' + dup.nama };
  var id = payload.id || ('SIS-' + Date.now());
  var safeNisn = nisn.charAt(0) === '0' ? ("'" + nisn) : nisn;
  upsertRow_('SISWA', 'id', id, {
    id: id, nisn: safeNisn, nama: payload.nama, kelas: payload.kelas,
    program_kode: payload.program_kode, tahun_ajaran: payload.tahun_ajaran || getSettingMap_().tahun_ajaran,
    aktif: payload.aktif !== false, jenis_kelamin: payload.jenis_kelamin || ''
  }, session.user.nama);
  return { ok: true, message: 'Data siswa tersimpan.' };
}

function handleDeleteSiswa_(session, payload) {
  if (session.user.peran !== 'admin') return { ok: false, message: 'Akses ditolak.' };
  var pens = getRows_('PENEMPATAN').filter(function (p) { return p.siswa_id === payload.id; });
  var hasNilai = pens.some(function (p) {
    return getRows_('NILAI_A').some(function (n) { return n.penempatan_id === p.id; }) ||
           getRows_('NILAI_B').some(function (n) { return n.penempatan_id === p.id; }) ||
           getRows_('NILAI_C').some(function (n) { return n.penempatan_id === p.id; });
  });
  if (hasNilai) return { ok: false, message: 'Siswa sudah memiliki nilai PKL. Gunakan tombol Nonaktifkan.' };
  upsertRow_('SISWA', 'id', payload.id, { aktif: false }, session.user.nama);
  return { ok: true, message: 'Siswa dinonaktifkan.' };
}

function handleImportSiswa_(session, payload) {
  if (session.user.peran !== 'admin') return { ok: false, message: 'Akses ditolak.' };
  var rows = payload.rows || [];
  var existingNisn = {};
  getRows_('SISWA').forEach(function (s) {
    existingNisn[String(s.nisn || '').trim().replace(/^'+/, '')] = true;
  });
  var added = 0;
  var skipped = [];
  var ta = getSettingMap_().tahun_ajaran;
  rows.forEach(function (r, idx) {
    var nisn = String(r.nisn || '').trim().replace(/^'+/, '');
    if (!/^\\d+$/.test(nisn) || existingNisn[nisn]) {
      skipped.push(nisn || ('Baris ' + (idx + 1)));
      return;
    }
    existingNisn[nisn] = true;
    var safeNisn = nisn.charAt(0) === '0' ? ("'" + nisn) : nisn;
    upsertRow_('SISWA', 'id', 'SIS-' + Date.now() + '-' + idx, {
      id: 'SIS-' + Date.now() + '-' + idx, nisn: safeNisn, nama: r.nama, kelas: r.kelas,
      program_kode: r.program_kode, tahun_ajaran: ta, aktif: true, jenis_kelamin: r.jenis_kelamin || ''
    }, session.user.nama);
    added++;
  });
  return { ok: true, data: { added: added, skipped: skipped }, message: added + ' siswa berhasil diimpor.' };
}

function handleSaveDudika_(session, payload) {
  if (session.user.peran !== 'admin') return { ok: false, message: 'Akses ditolak.' };
  var id = payload.id || ('DUD-' + Date.now());
  upsertRow_('DUDIKA', 'id', id, {
    id: id, nama_tempat: payload.nama_tempat, alamat: payload.alamat || '',
    bidang_usaha: payload.bidang_usaha || '', instruktur_nama: payload.instruktur_nama || '',
    instruktur_nip: String(payload.instruktur_nip || '').trim(),
    instruktur_jabatan: payload.instruktur_jabatan || '', instruktur_telp: payload.instruktur_telp || '',
    user_id_instruktur: payload.user_id_instruktur || '', aktif: payload.aktif !== false
  }, session.user.nama);
  return { ok: true, message: 'Data DUDIKA tersimpan.' };
}

function handleUpdateInstrukturDudika_(session, payload) {
  if (session.user.peran === 'siswa') return { ok: false, message: 'Akses ditolak.' };
  var dudikaId = String(payload.dudika_id || '').trim();
  if (!dudikaId) return { ok: false, message: 'ID DUDIKA wajib diisi.' };
  var dudika = getRows_('DUDIKA').filter(function (d) { return d.id === dudikaId; })[0];
  if (!dudika) return { ok: false, message: 'Data tempat PKL (DUDIKA) tidak ditemukan.' };
  if (session.user.peran === 'guru' && session.user.guru_id) {
    var allowed = getRows_('PENEMPATAN').some(function (p) {
      return p.dudika_id === dudikaId && p.guru_id === session.user.guru_id;
    });
    if (!allowed) return { ok: false, message: 'Anda hanya dapat memperbarui NIP Instruktur untuk tempat PKL siswa bimbingan Anda.' };
  }
  var nextNip = String(payload.instruktur_nip || '').trim();
  var patch = { instruktur_nip: nextNip };
  if (payload.instruktur_nama !== undefined && String(payload.instruktur_nama).trim()) {
    patch.instruktur_nama = String(payload.instruktur_nama).trim();
  }
  upsertRow_('DUDIKA', 'id', dudikaId, patch, session.user.nama);
  appendLog_(session.user.nama, 'UBAH_NIP_INSTRUKTUR', dudika.nama_tempat, 'NIP Instruktur: ' + (nextNip || '(kosong)'));
  return { ok: true, message: 'NIP Instruktur DUDI berhasil disimpan dan tersinkron ke panel Admin.' };
}

function handleDeleteDudika_(session, payload) {
  if (session.user.peran !== 'admin') return { ok: false, message: 'Akses ditolak.' };
  upsertRow_('DUDIKA', 'id', payload.id, { aktif: false }, session.user.nama);
  return { ok: true, message: 'DUDIKA dinonaktifkan.' };
}

function handleSavePenempatan_(session, payload) {
  if (session.user.peran !== 'admin') return { ok: false, message: 'Akses ditolak.' };
  if (payload.tgl_selesai < payload.tgl_mulai) return { ok: false, message: 'Tanggal selesai tidak boleh sebelum tanggal mulai.' };
  var setting = getSettingMap_();
  var ta = payload.tahun_ajaran || setting.tahun_ajaran;
  var sem = payload.semester || setting.semester;
  var dup = getRows_('PENEMPATAN').filter(function (p) {
    return p.siswa_id === payload.siswa_id && p.tahun_ajaran === ta && p.semester === sem && p.id !== payload.id;
  })[0];
  if (dup) return { ok: false, message: 'Siswa ini sudah memiliki penempatan aktif pada periode ini.' };
  var id = payload.id || ('PEN-' + Date.now());
  upsertRow_('PENEMPATAN', 'id', id, {
    id: id, siswa_id: payload.siswa_id, dudika_id: payload.dudika_id, guru_id: payload.guru_id,
    tgl_mulai: payload.tgl_mulai, tgl_selesai: payload.tgl_selesai, tahun_ajaran: ta, semester: sem,
    kota_kab: payload.kota_kab || '', proyek: payload.proyek || '', keterangan_status: payload.keterangan_status || ''
  }, session.user.nama);
  return { ok: true, message: 'Penempatan tersimpan.' };
}

function handleBatchPenempatan_(session, payload) {
  if (session.user.peran !== 'admin') return { ok: false, message: 'Akses ditolak.' };
  if (payload.tgl_selesai < payload.tgl_mulai) return { ok: false, message: 'Tanggal selesai tidak boleh sebelum tanggal mulai.' };
  var setting = getSettingMap_();
  var count = 0;
  (payload.siswa_ids || []).forEach(function (sid, idx) {
    var res = handleSavePenempatan_(session, {
      id: 'PEN-' + Date.now() + '-' + idx,
      siswa_id: sid, dudika_id: payload.dudika_id, guru_id: payload.guru_id,
      tgl_mulai: payload.tgl_mulai, tgl_selesai: payload.tgl_selesai,
      tahun_ajaran: setting.tahun_ajaran, semester: setting.semester
    });
    if (res.ok) count++;
  });
  return { ok: true, message: count + ' siswa berhasil ditempatkan.' };
}

function handleDeletePenempatan_(session, payload) {
  if (session.user.peran !== 'admin') return { ok: false, message: 'Akses ditolak.' };
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('PENEMPATAN');
  var rows = getRows_('PENEMPATAN');
  var target = rows.filter(function (r) { return r.id === payload.id; })[0];
  if (target) sheet.deleteRow(target._row);
  return { ok: true, message: 'Penempatan dihapus.' };
}

function handleSaveSetting_(session, payload) {
  if (session.user.peran !== 'admin') return { ok: false, message: 'Akses ditolak.' };
  var totalBobot = Number(payload.bobot_A) + Number(payload.bobot_B) + Number(payload.bobot_C);
  if (totalBobot !== 100) return { ok: false, message: 'Total bobot A + B + C harus tepat 100%.' };
  Object.keys(payload).forEach(function (k) {
    var val = typeof payload[k] === 'boolean' ? (payload[k] ? 'TRUE' : 'FALSE') : String(payload[k]);
    upsertRow_('SETTING', 'key', k, { key: k, value: val }, session.user.nama);
  });
  appendLog_(session.user.nama, 'UBAH_SETTING', 'SETTING', 'Pengaturan sekolah diperbarui');
  return { ok: true, message: 'Pengaturan tersimpan.' };
}

function handleSaveProgram_(session, payload) {
  if (session.user.peran !== 'admin') return { ok: false, message: 'Akses ditolak.' };
  upsertRow_('PROGRAM', 'kode', payload.kode, payload, session.user.nama);
  return { ok: true, message: 'Program keahlian tersimpan.' };
}

function handleSaveTP_(session, payload) {
  if (session.user.peran !== 'admin') return { ok: false, message: 'Akses ditolak.' };
  upsertRow_('TP', 'id', payload.id, payload, session.user.nama);
  return { ok: true, message: 'Tujuan Pembelajaran tersimpan.' };
}

function handleManageUser_(session, payload) {
  if (session.user.peran !== 'admin') return { ok: false, message: 'Akses ditolak.' };
  var id = payload.id || ('USR-' + Date.now());
  var data = {
    id: id, username: payload.username, nama: payload.nama, peran: payload.peran,
    program_kode: payload.program_kode || '', nip: payload.nip || '', aktif: payload.aktif !== false
  };
  if (payload.password) {
    var salt = generateSalt_();
    data.salt = salt;
    data.password_hash = hashPassword_(payload.password, salt);
  }
  upsertRow_('USERS', 'id', id, data, session.user.nama);
  return { ok: true, message: 'Akun pengguna tersimpan.' };
}

function handleManageGuru_(session, payload) {
  if (session.user.peran !== 'admin') return { ok: false, message: 'Akses ditolak.' };
  var setting = getSettingMap_();
  var id = payload.id || ('GRU-' + Date.now());
  var existing = getRows_('GURU').filter(function (g) { return g.id === id; })[0];
  var data = {
    id: id, nama: payload.nama, nip: payload.nip, program_kode: payload.program_kode,
    aktif: payload.aktif !== false
  };
  if (!existing) {
    var salt = generateSalt_();
    data.salt = salt;
    data.password_hash = hashPassword_(setting.password_awal_guru || 'PKL26', salt);
    data.wajib_ganti = true;
    data.gagal_login = 0;
    data.terkunci_sampai = '';
  }
  upsertRow_('GURU', 'id', id, data, session.user.nama);
  return { ok: true, message: 'Data guru pembimbing tersimpan.' };
}

function handleSeedSampleData_(session) {
  if (session.user.peran !== 'admin') return { ok: false, message: 'Akses ditolak.' };
  var setting = getSettingMap_();
  var salt = generateSalt_();
  var hash = hashPassword_(setting.password_awal_guru || 'PKL26', salt);

  // Guru contoh DKV
  upsertRow_('GURU', 'id', 'GRU-SAMPLE-1', {
    id: 'GRU-SAMPLE-1', nama: 'Arif Rahman Djafar, S.Kom', nip: '198907212015031004',
    program_kode: 'DKV', password_hash: hash, salt: salt, wajib_ganti: true,
    gagal_login: 0, terkunci_sampai: '', aktif: true
  }, session.user.nama);

  // DUDIKA contoh
  upsertRow_('DUDIKA', 'id', 'DUD-SAMPLE-1', {
    id: 'DUD-SAMPLE-1', nama_tempat: 'Studio Kreatif Gorontalo',
    alamat: 'Jl. Nani Wartabone, Kota Gorontalo', bidang_usaha: 'Desain Grafis & Percetakan',
    instruktur_nama: 'Instruktur DUDI', instruktur_jabatan: 'Pimpinan / Instruktur',
    instruktur_telp: '081244001122', aktif: true, is_sample: true
  }, session.user.nama);

  // Siswa contoh khusus DKV
  var samples = [
    ['SIS-SMP-7', '0081234507', 'Fajar Ramadhan Lahay', 'XII DKV 1', 'DKV']
  ];
  samples.forEach(function (s, idx) {
    upsertRow_('SISWA', 'id', s[0], {
      id: s[0], nisn: s[1], nama: s[2], kelas: s[3], program_kode: s[4],
      tahun_ajaran: setting.tahun_ajaran, aktif: true, is_sample: true
    }, session.user.nama);
    upsertRow_('PENEMPATAN', 'id', 'PEN-SMP-' + (idx + 1), {
      id: 'PEN-SMP-' + (idx + 1), siswa_id: s[0], dudika_id: 'DUD-SAMPLE-1',
      guru_id: 'GRU-SAMPLE-1', tgl_mulai: '2026-07-13', tgl_selesai: '2026-12-04',
      tahun_ajaran: setting.tahun_ajaran, semester: setting.semester, is_sample: true
    }, session.user.nama);
  });
  appendLog_(session.user.nama, 'ISI_DATA_CONTOH', 'ALL', 'Data contoh berhasil ditambahkan');
  return { ok: true, message: 'Data contoh berhasil ditambahkan ke Spreadsheet.' };
}

function handleSeedDataDKV_(session) {
  if (session.user.peran !== 'admin') return { ok: false, message: 'Akses ditolak.' };
  var setting = getSettingMap_();
  var defaultPwd = setting.password_awal_guru || 'PKL26';
  var dkvGurus = ${DKV_GURU_JSON};
  var dkvRecords = ${DKV_RECORDS_JSON};

  // 1. Guru Pembimbing DKV (14 guru)
  var existingGurus = getRows_('GURU');
  var guruByName = {};
  existingGurus.forEach(function (g) {
    guruByName[String(g.nama || '').trim().toUpperCase()] = g.id;
  });
  dkvGurus.forEach(function (g) {
    var key = String(g.nama || '').trim().toUpperCase();
    if (!guruByName[key]) {
      var salt = generateSalt_();
      var hash = hashPassword_(defaultPwd, salt);
      upsertRow_('GURU', 'id', g.id, {
        id: g.id, nama: g.nama, nip: g.nip || '', program_kode: 'DKV',
        password_hash: hash, salt: salt, wajib_ganti: true,
        gagal_login: 0, terkunci_sampai: '', aktif: true
      }, session.user.nama);
      guruByName[key] = g.id;
    }
  });

  // 2. DUDIKA DKV unik per pasangan (nama_tempat, pembimbing_dudi)
  var existingDudis = getRows_('DUDIKA');
  var makeKey = function (n, inst) {
    return String(n || '').trim().toUpperCase() + '||' + String(inst || '').trim().toUpperCase();
  };
  var dudByPair = {};
  var usedDudIds = {};
  existingDudis.forEach(function (d) {
    dudByPair[makeKey(d.nama_tempat, d.instruktur_nama)] = d.id;
  });
  var dudIdx = existingDudis.length + 1;
  dkvRecords.forEach(function (r) {
    var instName = String(r.pembimbing_dudi || ('Instruktur ' + r.dudi)).trim();
    var pKey = makeKey(r.dudi, instName);
    if (!dudByPair[pKey]) {
      var legacy = existingDudis.filter(function (d) {
        if (usedDudIds[d.id]) return false;
        var dn = String(d.nama_tempat || '').trim().toUpperCase();
        var rn = String(r.dudi || '').trim().toUpperCase();
        return dn === rn || (rn === 'RENDER PRODUCTION' && dn === 'PERC. RENDER');
      })[0];
      var did = legacy ? legacy.id : ('DUD-DKV-' + String(dudIdx < 10 ? '0' + dudIdx : dudIdx));
      if (!legacy) dudIdx++;
      usedDudIds[did] = true;
      upsertRow_('DUDIKA', 'id', did, {
        id: did, nama_tempat: r.dudi.trim(), alamat: (legacy && legacy.alamat) || ((r.kota_kab || 'KOTA') + ', Gorontalo'),
        bidang_usaha: r.proyek || '', instruktur_nama: instName,
        instruktur_nip: (legacy && legacy.instruktur_nip) || '',
        instruktur_jabatan: (legacy && legacy.instruktur_jabatan) || 'Instruktur Dunia Kerja',
        instruktur_telp: (legacy && legacy.instruktur_telp) || '',
        aktif: true, is_sample: false
      }, session.user.nama);
      dudByPair[pKey] = did;
    } else {
      usedDudIds[dudByPair[pKey]] = true;
    }
  });

  // 3. Siswa DKV (72 siswa) & Penempatan PKL DKV (72 penempatan)
  var existingSiswas = getRows_('SISWA');
  var siswaByKey = {};
  existingSiswas.forEach(function (s) {
    if (String(s.program_kode) === 'DKV') {
      siswaByKey[String(s.nama || '').trim().toUpperCase()] = s.id;
    }
  });
  var existingPens = getRows_('PENEMPATAN');
  var penBySiswa = {};
  existingPens.forEach(function (p) { penBySiswa[p.siswa_id] = p; });

  dkvRecords.forEach(function (r) {
    var noPad = String(r.no < 10 ? '00' + r.no : (r.no < 100 ? '0' + r.no : r.no));
    var nameKey = String(r.nama || '').trim().toUpperCase();
    var targetNisn = String(r.nisn || ('0085200' + noPad)).trim();
    var safeNisn = targetNisn.charAt(0) === '0' ? ("'" + targetNisn) : targetNisn;
    var sid = siswaByKey[nameKey];
    if (!sid) {
      sid = 'SIS-DKV-' + noPad;
      upsertRow_('SISWA', 'id', sid, {
        id: sid, nisn: safeNisn, nama: r.nama, kelas: r.kelas,
        program_kode: 'DKV', tahun_ajaran: setting.tahun_ajaran,
        aktif: true, jenis_kelamin: r.jk || '', is_sample: false
      }, session.user.nama);
      siswaByKey[nameKey] = sid;
    } else if (r.nisn) {
      upsertRow_('SISWA', 'id', sid, { nisn: safeNisn }, session.user.nama);
    }
    var exPen = penBySiswa[sid];
    var pid = exPen ? exPen.id : ('PEN-DKV-' + noPad);
    var instName = String(r.pembimbing_dudi || ('Instruktur ' + r.dudi)).trim();
    upsertRow_('PENEMPATAN', 'id', pid, {
      id: pid, siswa_id: sid,
      dudika_id: dudByPair[makeKey(r.dudi, instName)] || '',
      guru_id: guruByName[String(r.pembimbing || '').trim().toUpperCase()] || '',
      tgl_mulai: (exPen && exPen.tgl_mulai) || '2026-07-13',
      tgl_selesai: (exPen && exPen.tgl_selesai) || '2026-12-04',
      tahun_ajaran: (exPen && exPen.tahun_ajaran) || setting.tahun_ajaran,
      semester: (exPen && exPen.semester) || setting.semester,
      kota_kab: r.kota_kab || '', proyek: r.proyek || '',
      keterangan_status: r.keterangan || '', is_sample: false
    }, session.user.nama);
  });

  appendLog_(session.user.nama, 'SEED_DATA_DKV', 'DKV', '72 data siswa, tempat PKL, instruktur DUDI, pekerjaan/proyek & pembimbing DKV disinkronkan');
  return { ok: true, message: '72 data PKL DKV beserta nama instruktur DUDI dan pekerjaan/proyek berhasil disinkronkan ke Spreadsheet.' };
}

function handleClearSampleData_(session) {
  if (session.user.peran !== 'admin') return { ok: false, message: 'Akses ditolak.' };
  ['SISWA', 'DUDIKA', 'PENEMPATAN'].forEach(function (name) {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(name);
    var rows = getRows_(name).reverse();
    rows.forEach(function (r) {
      if (r.is_sample === true || String(r.is_sample).toUpperCase() === 'TRUE') {
        sheet.deleteRow(r._row);
      }
    });
  });
  return { ok: true, message: 'Data contoh berhasil dihapus.' };
}

function handleBackupSpreadsheet_(session) {
  if (session.user.peran !== 'admin') return { ok: false, message: 'Akses ditolak.' };
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var stamp = Utilities.formatDate(new Date(), 'Asia/Makassar', 'yyyyMMdd_HHmm');
  var copy = DriveApp.getFileById(ss.getId()).makeCopy(ss.getName() + '_BACKUP_' + stamp);
  appendLog_(session.user.nama, 'BACKUP_DRIVE', copy.getId(), copy.getUrl());
  return { ok: true, data: { url: copy.getUrl(), name: copy.getName() }, message: 'Cadangan Spreadsheet berhasil dibuat di Google Drive.' };
}

function handleArchiveYear_(session, payload) {
  if (session.user.peran !== 'admin') return { ok: false, message: 'Akses ditolak.' };
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var label = String(payload.tahun_ajaran_lama || 'ARSIP').replace(/[^a-zA-Z0-9]/g, '_');
  ['PENEMPATAN', 'NILAI_A', 'NILAI_B', 'NILAI_C', 'REKAP'].forEach(function (name) {
    var src = ss.getSheetByName(name);
    if (src && src.getLastRow() > 1) {
      var dst = ss.insertSheet('ARSIP_' + label + '_' + name);
      src.getDataRange().copyTo(dst.getRange(1, 1));
      src.deleteRows(2, src.getLastRow() - 1);
    }
  });
  if (payload.tahun_ajaran_baru) {
    upsertRow_('SETTING', 'key', 'tahun_ajaran', { key: 'tahun_ajaran', value: payload.tahun_ajaran_baru }, session.user.nama);
  }
  appendLog_(session.user.nama, 'TUTUP_TAHUN_AJARAN', label, 'Data diarsipkan untuk periode baru');
  return { ok: true, message: 'Arsip selesai dan periode baru siap digunakan.' };
}
`;
