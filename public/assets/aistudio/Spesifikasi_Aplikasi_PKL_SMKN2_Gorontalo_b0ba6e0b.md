# SPESIFIKASI APLIKASI PENGELOLAAN PKL — SMK NEGERI 2 GORONTALO

> Dokumen ini adalah **prompt/spesifikasi lengkap** untuk dimasukkan ke **Google AI Studio (Build)**.
> Penyimpanan data: **Google Spreadsheet** (melalui Google Apps Script Web App sebagai penghubung).
> Tahun Pelajaran default: **2026/2027, Semester Ganjil**.

---

## 1. TUJUAN APLIKASI

Bangun aplikasi web **Pengelolaan PKL (Praktik Kerja Lapangan)** untuk SMK Negeri 2 Gorontalo yang:

1. Mengelola data peserta didik, guru pembimbing, tempat PKL (DUDIKA), dan penempatan PKL.
2. Menginput **tiga komponen nilai PKL**: **A (DUDIKA)**, **B (Observasi)**, **C (Presentasi & Analisis Peluang Wirausaha)**.
3. Menghitung otomatis **Rekap Akhir Penilaian PKL** dengan rumus **60% × A + 20% × B + 20% × C**.
4. Mencetak **4 dokumen resmi** (format sama persis dengan dokumen sekolah) per peserta didik: Nilai A, Nilai B, Nilai C, dan Rekap Akhir.
5. Melayani **6 Program Keahlian**: **Kuliner, Busana, Kecantikan, Perhotelan, APHP, DKV**.
6. Semua data tersimpan di **Google Spreadsheet**.

Bahasa antarmuka: **Bahasa Indonesia**. Tampilan modern, bersih, responsif (nyaman di HP, laptop, dan Papan Interaktif Digital).

---

## 2. ENAM PROGRAM KEAHLIAN

Aplikasi harus mendukung enam program keahlian berikut. Nama lengkap dipakai di kop dokumen dan tanda tangan; singkatan dipakai di nama kelas dan filter.

| Kode | Nama Program Keahlian (dicetak di dokumen) | Contoh Kelas |
|---|---|---|
| KUL | Kuliner | XII Kuliner 1, XII Kuliner 2 |
| BUS | Busana | XII Busana 1 |
| KEC | Kecantikan | XII Kecantikan 1 |
| HOT | Perhotelan | XII Perhotelan 1 |
| APHP | Agribisnis Pengolahan Hasil Pertanian | XII APHP 1, XII APHP 2 |
| DKV | Desain Komunikasi Visual | XII DKV 1, XII DKV 2, XII DKV 3 |

Aturan:
- Daftar program keahlian disimpan di sheet `PROGRAM` sehingga bisa diubah admin tanpa mengubah kode.
- Setiap program punya **Ketua Program Keahlian** sendiri (nama + NIP) untuk tanda tangan di Rekap Akhir.
- Setiap program punya **Tujuan Pembelajaran (TP)** sendiri yang bisa diedit (lihat bagian 6). Default isi TP sama untuk semua program (teks standar di bagian 6), lalu admin dapat menyesuaikan per program.
- Seluruh dashboard, filter, laporan, dan cetak massal dapat difilter per program keahlian.

---

## 3. PERAN PENGGUNA (LOGIN)

| Peran | Hak Akses |
|---|---|
| **Admin** | Kelola semua: pengaturan sekolah, tahun ajaran, program keahlian, TP, pengguna, siswa, DUDIKA, penempatan. Lihat & cetak semua data. Kunci/buka kunci nilai. |
| **Ketua Program Keahlian (Kaprog)** | Lihat seluruh siswa & nilai **di program keahliannya**, pantau progres penilaian, cetak dokumen & rekap program. Tidak mengubah nilai kecuali diberi izin admin. |
| **Guru Pembimbing** | Lihat siswa bimbingannya. Input **Nilai B (Observasi)** dan **Nilai C (Presentasi)**. Input/verifikasi **Nilai A (DUDIKA)** atas lembar yang diisi instruktur. Cetak dokumen siswa bimbingannya. |
| **Instruktur DUDIKA** *(opsional, bisa diaktifkan admin)* | Login dengan akun sendiri, hanya melihat siswa yang ditempatkan di perusahaannya, dan mengisi **Nilai A**. Jika fitur ini dimatikan, Guru Pembimbing yang menginput Nilai A dari lembar kertas. |
| **Siswa** *(opsional)* | Login dengan NISN, hanya **melihat** status nilai & rekap miliknya (read-only), tanpa bisa mengubah. |

### 3.1 Halaman Login Guru Pembimbing (WAJIB)

Halaman depan aplikasi memiliki **kartu login Guru Pembimbing** dengan tiga isian:

| Isian | Keterangan |
|---|---|
| **Nama Guru** | Pilihan dropdown berisi nama guru dari sheet `GURU` (bisa diketik untuk mencari). |
| **NIP Guru** | Diketik manual; harus **cocok** dengan NIP milik guru yang dipilih. |
| **Password** | **Password awal untuk semua guru pembimbing: `PKL26`.** |

Aturan:
- Login berhasil hanya jika **Nama + NIP + Password** semuanya cocok.
- Password awal `PKL26` **disimpan sebagai hash** (bukan teks biasa) saat `setupSpreadsheet()` / saat guru ditambahkan. Admin dapat mengubah password awal default lewat Pengaturan.
- Setelah login pertama, tampilkan ajakan (tidak memaksa) **"Ganti password"**; guru dapat mengganti sendiri di menu Profil. Admin dapat **mereset ke `PKL26`**.
- Tombol tampil/sembunyikan password, pesan galat jelas ("NIP tidak sesuai dengan nama guru", "Password salah"), dan batas **5 kali gagal → kunci 5 menit**.
- Setelah login, guru langsung masuk ke **halaman siswa bimbingannya** (daftar siswa, status nilai A/B/C, tombol Input Nilai, Rekap, dan Cetak Raport PKL).
- Peran lain (Admin, Kaprog, Instruktur, Siswa) memakai tab login terpisah (username + password) di halaman yang sama.

### 3.2 Autentikasi umum
- Peran selain guru login dengan **username + password**. Semua password **disimpan dalam bentuk hash** (SHA-256 + salt) di Spreadsheet, bukan teks biasa.
- Sesi login memakai token dengan masa berlaku (misal 8 jam).
- Setiap aksi tulis divalidasi **di sisi server (Apps Script)** sesuai peran, bukan hanya di tampilan.
- Admin dapat reset password pengguna.

---

## 4. ARSITEKTUR

```
[AI Studio App (frontend web)]  ⇄  [Google Apps Script Web App (API)]  ⇄  [Google Spreadsheet (database)]
```

- Frontend dibuat di **AI Studio**. Jangan menaruh kredensial/ID rahasia di kode frontend; URL Web App Apps Script disimpan sebagai konstanta konfigurasi.
- Backend: **Google Apps Script** (`Code.gs`) yang di-deploy sebagai Web App ("Execute as: Me", akses: Anyone). Semua baca/tulis Spreadsheet lewat sini.
- AI Studio **wajib menghasilkan kode `Code.gs` lengkap** beserta fungsi `setupSpreadsheet()` yang otomatis membuat semua sheet dan header (bagian 5), dan petunjuk deploy langkah demi langkah dalam Bahasa Indonesia.
- Pakai `LockService` saat menulis agar tidak terjadi tabrakan data ketika banyak guru menginput bersamaan.
- Respons API berformat JSON: `{ ok: true/false, data, message }`.

Aksi API minimal: `loginGuru` (nama+nip+password), `login`, `gantiPassword`, `resetPasswordGuru`, `getRaport`, `getMaster`, `listSiswa`, `saveSiswa`, `importSiswa`, `listDudika`, `saveDudika`, `savePenempatan`, `getNilai`, `saveNilaiA`, `saveNilaiB`, `saveNilaiC`, `getRekap`, `lockNilai`, `getDashboard`, `saveSetting`, `manageUser`.

---

## 5. STRUKTUR GOOGLE SPREADSHEET

Nama spreadsheet: **`DB_PKL_SMKN2_GORONTALO`**. Baris 1 setiap sheet = header. Kolom `id` memakai UUID/kode unik. Setiap sheet punya `created_at`, `updated_at`, `updated_by`.

### 5.1 `SETTING`
| key | value |
|---|---|
| nama_sekolah | SMK NEGERI 2 GORONTALO |
| pemerintah | PEMERINTAH PROVINSI GORONTALO |
| dinas | DINAS PENDIDIKAN DAN KEBUDAYAAN |
| alamat | Jl. Drs. Achmad Nadjamudin, Kel. Limba U2, Kec. Kota Selatan |
| email | smknduagorontalo@gmail.com |
| kota | KOTA GORONTALO |
| kota_ttd | Gorontalo |
| tahun_ajaran | 2026/2027 |
| semester | Ganjil |
| tanggal_cetak | Desember 2026 |
| logo_sekolah_url | *(diisi admin / upload ke Drive)* |
| logo_provinsi_url | *(diisi admin / upload ke Drive)* |
| bobot_A | 60 |
| bobot_B | 20 |
| bobot_C | 20 |
| instruktur_login_aktif | FALSE |
| siswa_login_aktif | FALSE |

### 5.2 `PROGRAM`
`kode | nama | nama_dicetak | kaprog_nama | kaprog_nip | aktif`

### 5.3 `TP` (Tujuan Pembelajaran per program)
`id | program_kode | urutan | teks_tp | label_elemen_A | label_elemen_B | label_elemen_C`
→ 4 baris per program (urutan 1–4). Lihat bagian 6.

### 5.4 `USERS`
`id | username | password_hash | salt | nama | peran | program_kode | nip | aktif | last_login`
(peran: `admin`, `kaprog`, `guru`, `instruktur`, `siswa`)

### 5.5 `GURU`
`id | nama | nip | program_kode | password_hash | salt | wajib_ganti | gagal_login | terkunci_sampai | user_id`
Password awal semua guru = `PKL26` (di-hash). Login guru memakai kombinasi `nama + nip + password`.

### 5.6 `SISWA`
`id | nisn | nama | kelas | program_kode | tahun_ajaran | aktif`

### 5.7 `DUDIKA` (tempat PKL)
`id | nama_tempat | alamat | bidang_usaha | instruktur_nama | instruktur_jabatan | instruktur_telp | user_id_instruktur`

### 5.8 `PENEMPATAN`
`id | siswa_id | dudika_id | guru_id | tgl_mulai | tgl_selesai | tahun_ajaran | semester`
Satu siswa = satu penempatan aktif per tahun ajaran/semester. Tanggal mulai & selesai **per penempatan** (default contoh: 13 Juli 2026 s.d. 4 Desember 2026).

### 5.9 `NILAI_A` (DUDIKA)
`id | penempatan_id | skor_1 | skor_2 | skor_3 | skor_4 | desk_1 | desk_2 | desk_3 | desk_4 | rata_rata | sakit | ijin | alpa | keterangan | locked | tgl_input | input_oleh`

### 5.10 `NILAI_B` (Observasi)
Kolom sama dengan `NILAI_A` (skor_1..4, desk_1..4, rata_rata, sakit, ijin, alpa, keterangan, locked, …).

### 5.11 `NILAI_C` (Presentasi)
`id | penempatan_id | skor_1 | skor_2 | skor_3 | skor_4 | desk_1 | desk_2 | desk_3 | desk_4 | rata_rata | locked | tgl_input | input_oleh`
*(Dokumen C tidak memuat kehadiran dan keterangan.)*

### 5.12 `REKAP` *(hasil hitung, di-refresh otomatis saat nilai disimpan)*
`penempatan_id | A_rata | B_rata | C_rata | nilai_akhir | predikat | status_kelengkapan | tgl_hitung`
Plus nilai per-TP: `tp1_A,tp1_B,tp1_C,tp1_akhir … tp4_A,tp4_B,tp4_C,tp4_akhir`

### 5.13 `LOG`
`waktu | user | aksi | target | keterangan` — mencatat setiap perubahan nilai (siapa, kapan, nilai lama → baru).

---

## 6. FORMAT DAN ISI DOKUMEN (WAJIB IDENTIK DENGAN DOKUMEN SEKOLAH)

### 6.1 Kop surat (sama di semua dokumen)
Dua logo (kiri: logo sekolah, kanan/di samping: lambang Provinsi Gorontalo), teks rata tengah:

```
PEMERINTAH PROVINSI GORONTALO
DINAS PENDIDIKAN DAN KEBUDAYAAN          (tebal)
SMK NEGERI 2 GORONTALO                   (tebal)
Jl. Drs. Achmad Nadjamudin, Kel. Limba U2, Kec. Kota Selatan   posel smknduagorontalo@gmail.com
KOTA GORONTALO                           (tebal)
─────────────────────────────────────── (garis tebal pemisah)
```
Isi kop diambil dari sheet `SETTING`.

### 6.2 Blok identitas (sama di semua dokumen)

```
Nama Peserta Didik          : {nama}
NISN                        : {nisn}
Kelas                       : {kelas}
Program Keahlian            : {nama program lengkap}      ← tidak ada di Rekap Akhir
Tempat PKL                  : {nama dudika}
Tanggal PKL                 : Mulai: {tgl_mulai} Selesai: {tgl_selesai}
Nama Instruktur Dunia Kerja : {instruktur}
Nama Guru Pembimbing        : {guru}
```
Catatan: Dokumen **Rekap Akhir** tidak memuat baris "Program Keahlian" (program tampil di blok tanda tangan). Format tanggal: `13 Juli 2026`. Ejaan nama program **diseragamkan** dari tabel bagian 2 (dokumen sumber mengandung salah ketik "Agrii/Agriibisnis").

### 6.3 DOKUMEN 1 — Daftar Nilai dari DUDIKA **(A)**

Judul:
```
DAFTAR NILAI DARI DUDI (A)
KONVERSI KE DALAM MATA PELAJARAN PKL
SMK NEGERI 2 GORONTALO
TAHUN PELAJARAN {tahun_ajaran}
```
Tabel 3 kolom: **ELEMEN MAPEL PKL | SKOR | DESKRIPSI**, 4 baris:

| No | Elemen Mapel PKL (teks tetap) |
|---|---|
| 1 | Menerapkan soft skills yang dibutuhkan dalam dunia kerja (tempat PKL) |
| 2 | Menerapkan norma, POS dan K3LH yang ada pada dunia kerja (tempat PKL) |
| 3 | Menerapkan kompetensi teknis yang sudah dipelajari di sekolah dan/atau baru dipelajari pada dunia kerja (tempat PKL) |
| 4 | Memahami alur bisnis dunia kerja tempat PKL |

Di bawah tabel: tabel **Kehadiran** (Sakit : … Hari, Ijin : … Hari, Tanpa Keterangan : … Hari) dan kotak **Keterangan :** (teks bebas).

Penutup:
```
Gorontalo, {bulan tahun}
Guru Pembimbing                    Instruktur Dunia Kerja

(nama guru pembimbing)             (nama instruktur)
```

### 6.4 DOKUMEN 2 — Daftar Nilai Observasi **(B)**

Judul:
```
DAFTAR NILAI OBSERVASI (B)
KONVERSI KE DALAM MATA PELAJARAN PKL
SMK NEGERI 2 GORONTALO
TAHUN PELAJARAN {tahun_ajaran}
```
Tabel **ELEMEN MAPEL PKL | SKOR | DESKRIPSI**:

| No | Elemen Mapel PKL (teks tetap) |
|---|---|
| 1 | Internalisasi dan penerapan soft skills |
| 2 | Penerapan Hard Skills |
| 3 | Peningkatan dan pengembangan hard skills |
| 4 | Penyiapan kemandirian Berwirausaha/ Memahami alur bisnis dunia kerja tempat PKL |

Lalu tabel **Kehadiran** (Sakit/Ijin/Tanpa Keterangan, satuan Hari), kotak **Keterangan :**, dan tanda tangan **Guru Pembimbing** + **Instruktur Dunia Kerja** (format sama dengan Dokumen 1).

### 6.5 DOKUMEN 3 — Penilaian Ujian Presentasi dan Analisis Peluang Wirausaha **(C)**

Judul:
```
PENILAIAN UJIAN PRESENTASI DAN ANALISIS PELUANG WIRAUSAHA
(C)
SEMESTER {semester} T.P {tahun_ajaran}
```
Tabel **ELEMEN MAPEL PKL | SKOR | DESKRIPSI**:

| No | Elemen Mapel PKL (teks tetap) |
|---|---|
| 1 | Sikap/Penampilan |
| 2 | Penguasaan Teori |
| 3 | Sistematika penulisan dan isi laporan |
| 4 | Penjelasan analisis kewirausahaan |

**Petunjuk Penilaian** (dicetak di bawah tabel):
```
Nilai ditulis dengan Angka dan Huruf dengan Kriteria Sebagai berikut :
86 – 100 : A (Memuaskan)
71 – 85  : B (Baik)
56 – 70  : C (Cukup)
31 – 55  : D Kurang
```
Penutup (satu penanda tangan):
```
Penilai Pembimbing Internal
{Nama Program Keahlian lengkap}

{nama guru pembimbing}
NIP. {nip guru}
```

### 6.6 DOKUMEN 4 — Rekap Akhir Penilaian PKL

Judul:
```
REKAP AKHIR PENILAIAN PKL
SEMESTER {semester} TP {tahun_ajaran}
```
Blok identitas tanpa baris "Program Keahlian".

Tabel utama, 5 kolom:

| Tujuan Pembelajaran | Hasil Nilai DUDIKA (A) | Hasil Nilai Observasi (B) | Hasil Nilai Presentasi (C) | 60% X A + 20% X B + 20% X C |
|---|---|---|---|---|

Empat baris Tujuan Pembelajaran **default** (teks persis, editable per program di sheet `TP`):

1. Peserta didik mampu menerapkan etika berkomunikasi secara lisan atau tulisan, integritas (antara lain jujur, disiplin, komitmen, dan tanggungjawab) etos kerja, bekerja secara mandiri dan/atau secara tim, kepedulian social dan lingkungan, serta ketaatan terhadap norma, K3LH, dan POS yang berlaku didunia kerja
2. Peserta didik mampu menerapkan kompetensi teknis pada pekerjaan sesuai POS yang berlaku di dunia kerja
3. Peserta didik mampu menerapkan kompetensi teknis baru/atau kompetensi teknis yang belum tuntas dipelajari disatuan sesuai konsentrasi keahlian
4. Peserta didik mampu melakukan analisis usaha terkait dunia kerja secara mandiri

Isi sel: nilai A, B, C untuk masing-masing TP diambil dari **skor elemen nomor yang sama** (TP ke-n ← skor elemen ke-n pada dokumen A, B, dan C), lalu kolom terakhir = `0,6×A + 0,2×B + 0,2×C` untuk baris tersebut. Tambahkan **baris "Nilai Akhir"** (rata-rata keempat baris) beserta **predikat huruf**.

Blok tanda tangan:
```
Gorontalo, {bulan tahun}

Ketua Program Keahlian                 Pembimbing Internal
{Nama Program Keahlian lengkap}

{nama kaprog}                          {nama guru pembimbing}
NIP. {nip kaprog}                      NIP. {nip guru}
```
Kop surat diulang di halaman kedua (dokumen sumber memiliki kop kedua) bila dokumen dicetak dua halaman; jika muat satu halaman cukup sekali.

---

## 7. RUMUS PENILAIAN

Semua perhitungan dilakukan **di server (Apps Script)** dan juga ditampilkan live di form input.

1. **Skor elemen**: bilangan bulat/desimal **0–100** (validasi ketat; tolak di luar rentang).
2. **Nilai A** = rata-rata `skor_1..skor_4` dari DUDIKA. Hal yang sama untuk **Nilai B** dan **Nilai C**.
3. **Nilai akhir per-TP (n = 1..4)** = `0,6 × A_n + 0,2 × B_n + 0,2 × C_n`
4. **Nilai Akhir PKL** = rata-rata nilai akhir keempat TP. (Secara matematis sama dengan `0,6 × rata-rata A + 0,2 × rata-rata B + 0,2 × rata-rata C`.)
5. Bobot dibaca dari `SETTING` (`bobot_A/B/C`) agar bisa diubah, dengan validasi total = 100.
6. Pembulatan: **0 desimal** pada tampilan dan cetak (aturan standar, ≥ 0,5 naik); simpan nilai mentah 2 desimal di Spreadsheet.
7. **Predikat**:

| Rentang | Predikat | Kategori |
|---|---|---|
| 86 – 100 | A | Memuaskan |
| 71 – 85 | B | Baik |
| 56 – 70 | C | Cukup |
| 0 – 55 | D | Kurang |

   *(Dokumen sumber menulis rentang D "31 – 55"; aplikasi memperlakukan semua nilai ≤ 55 sebagai D.)*
8. **Deskripsi otomatis** per elemen (kolom DESKRIPSI): dibuat dari predikat skor, contoh template yang bisa diedit admin:
   - A: "Sangat baik dalam {elemen}."
   - B: "Baik dalam {elemen}."
   - C: "Cukup dalam {elemen}, perlu ditingkatkan."
   - D: "Kurang dalam {elemen}, perlu bimbingan lebih lanjut."
   Guru boleh mengedit deskripsi secara manual; jika diedit, tidak ditimpa otomatis.
9. **Status kelengkapan** rekap: `Lengkap` (A, B, C terisi), `Belum lengkap (kurang: B, C)`, atau `Belum ada nilai`. Nilai akhir **hanya dihitung final bila A, B, C lengkap**; jika belum, tampil "—" dan badge "Belum lengkap".

---

## 8. FITUR & HALAMAN

### 8.1 Dashboard
- Kartu ringkasan: jumlah siswa PKL, jumlah DUDIKA, jumlah guru pembimbing, % nilai lengkap.
- **Progres per Program Keahlian** (6 bar): siswa dengan nilai A/B/C lengkap vs belum.
- Daftar peringatan: siswa yang belum dinilai, penempatan tanpa guru, tanggal PKL belum diisi.
- Distribusi predikat A/B/C/D (grafik batang sederhana), bisa difilter per program.

### 8.2 Data Master
- **Siswa**: tambah/ubah/hapus, **impor dari tempel (copy-paste dari Excel) atau CSV**, validasi NISN unik, filter per program/kelas.
- **Guru Pembimbing & Pengguna**: CRUD, tentukan peran, program, NIP.
- **DUDIKA**: CRUD tempat PKL + data instruktur.
- **Program Keahlian & TP**: edit nama, kaprog, NIP, dan teks 4 TP per program.

### 8.3 Penempatan PKL
- Pilih siswa → pilih DUDIKA → pilih guru pembimbing → isi tanggal mulai/selesai.
- **Penempatan massal**: pilih banyak siswa sekaligus ke satu DUDIKA/guru.
- Tampilan kelompok per DUDIKA (siapa saja yang magang di satu tempat).

### 8.4 Input Nilai
Tiga tab: **Nilai A (DUDIKA)**, **Nilai B (Observasi)**, **Nilai C (Presentasi)**.
- Pilih program → kelas → siswa (atau tampilan **tabel cepat** bergaya spreadsheet: satu baris per siswa, 4 kolom skor, langsung ketik & Tab).
- Label elemen persis seperti bagian 6.
- Skor 0–100, rata-rata dan predikat tampil langsung; deskripsi terisi otomatis dan bisa diedit.
- Form A dan B juga memuat **Kehadiran** (Sakit, Ijin, Tanpa Keterangan dalam hari) dan **Keterangan**.
- Tombol **Simpan** dan **Simpan & Lanjut ke siswa berikutnya**; indikator "tersimpan" dan penanganan gagal-simpan (jangan hilangkan data yang diketik).
- **Kunci nilai** (`locked`): setelah dikunci hanya Admin yang bisa membuka.

### 8.5 Rekap Nilai (sampai Cetak Raport PKL)

Alur lengkap yang harus tersedia: **Input nilai A, B, C → Rekap Nilai → Pratinjau Raport PKL → Cetak**.

- Menu **Rekap Nilai** (untuk guru: hanya siswa bimbingannya; Kaprog: seluruh program; Admin: semua) berisi tabel: No, NISN, Nama, Kelas, Tempat PKL, **A, B, C, Nilai Akhir, Predikat, Status**, dan tombol **[Lihat Raport]** serta **[Cetak]** di tiap baris.
- Klik **Lihat Raport** → halaman **Raport PKL** siswa tersebut = dokumen **Rekap Akhir Penilaian PKL** (Dokumen 4, bagian 6.6) berisi 4 Tujuan Pembelajaran × (A, B, C, akhir), Nilai Akhir, predikat, dan tanda tangan.
- Tombol **Cetak Raport PKL** (satu siswa), **Cetak Raport Semua Siswa Bimbingan / Satu Kelas / Satu Program** (satu siswa per halaman A4), dan **Cetak Raport + Lampiran Nilai A, B, C** (paket 4 dokumen).
- Raport PKL hanya bisa dicetak final (tanpa watermark DRAFT) bila **A, B, C lengkap**; jika belum, tampilkan daftar komponen yang kurang beserta tautan langsung ke form inputnya.
- **Rekap per siswa**: tabel 4 TP × (A, B, C, akhir) sesuai Dokumen 4.
- **Rekap per kelas / program / guru pembimbing / DUDIKA**: kolom NISN, Nama, Kelas, A, B, C, Nilai Akhir, Predikat, Status.
- Pencarian, pengurutan, filter predikat.
- **Ekspor Excel/CSV** dan **ekspor PDF** untuk rekap.

### 8.6 Cetak Dokumen (termasuk Raport PKL)
Istilah **Raport PKL** = Dokumen 4 (Rekap Akhir Penilaian PKL). Nilai A, B, C adalah lampirannya.
- Pratinjau layar persis seperti dokumen kertas **A4 portrait**, font **Times New Roman 12pt** (atau serupa), margin standar.
- Tombol cetak per dokumen (A, B, C, Rekap) per siswa dan tombol **"Cetak Paket Lengkap 1 Siswa"** (4 dokumen berurutan).
- **Cetak massal**: per kelas/program/guru, tiap siswa mulai di halaman baru (`page-break`).
- Dokumen yang nilainya belum lengkap diberi **watermark "DRAFT"** (tidak tercetak bila nilai sudah dikunci & lengkap).
- Gunakan CSS `@media print` agar menu/tombol tidak ikut tercetak.

### 8.7 Pengaturan (Admin)
- Data sekolah/kop, logo, tahun ajaran, semester, bulan-tahun cetak, bobot, pengaktifan fitur login instruktur/siswa, template deskripsi nilai.
- **Cadangan data**: tombol "Salin Spreadsheet ke Drive (backup)" dan ekspor semua sheet.
- **Log aktivitas**: lihat riwayat perubahan nilai.
- **Tutup Tahun Ajaran / Arsipkan**: menyalin data ke sheet arsip lalu mengosongkan penempatan & nilai untuk periode baru, dengan konfirmasi dua langkah.

---

## 9. ATURAN BISNIS & VALIDASI

- NISN unik, hanya angka (10 digit disarankan, tampilkan peringatan bila tidak).
- Satu siswa hanya punya **satu penempatan aktif** per tahun ajaran/semester.
- `tgl_selesai` tidak boleh sebelum `tgl_mulai`.
- Guru pembimbing hanya bisa mengisi **Nilai B & C** untuk siswa bimbingannya; Kaprog hanya melihat program miliknya; Instruktur hanya mengisi **Nilai A** siswa di DUDIKA-nya.
- Nilai yang sudah **dikunci** tidak bisa diubah, kecuali dibuka admin.
- Setiap perubahan nilai dicatat di `LOG` (nilai lama → baru).
- Konfirmasi sebelum hapus data; hapus siswa/DUDIKA yang sudah punya nilai ditolak (gunakan nonaktifkan).

---

## 10. TAMPILAN (UI/UX)

- Gaya modern dan bersih; palet warna utama biru/hijau sekolah (boleh disesuaikan), kontras tinggi agar terbaca di Papan Interaktif Digital.
- Navigasi samping (desktop) / menu bawah (HP): Dashboard, Siswa, Penempatan, Input Nilai, Rekap Nilai, Raport PKL / Cetak, Profil (ganti password), Pengaturan (sesuai peran).
- Kartu 6 Program Keahlian dengan ikon/warna berbeda di dashboard; klik untuk menyaring seluruh aplikasi.
- Tabel besar harus bisa digulir horizontal di HP; tombol cukup besar untuk layar sentuh.
- Status/kesalahan ditampilkan sebagai notifikasi (toast), bukan `alert()`.
- Loading indicator saat memanggil Apps Script; tampilkan pesan jelas bila koneksi gagal dan sediakan tombol coba lagi.

---

## 11. DATA CONTOH (UNTUK UJI COBA)

Buat tombol **"Isi Data Contoh"** (khusus Admin) yang mengisi sheet dengan data berikut agar aplikasi bisa langsung dites:

- **Sekolah**: sesuai bagian 5.1.
- **Siswa contoh**: kelas XII APHP 2 (nama dan NISN fiktif), serta masing-masing 2 siswa fiktif untuk Kuliner, Busana, Kecantikan, Perhotelan, dan DKV.
- **DUDIKA contoh**: Khass Umi Bakery — Instruktur: **Yoce Pateda, SE**.
- **Guru Pembimbing contoh**: **Nikma Yahya, S.Pd** (Program APHP).
- **Periode PKL**: 13 Juli 2026 s.d. 4 Desember 2026.
- **Tanggal cetak**: Desember 2026.
- Nilai contoh acak 70–95 untuk beberapa siswa agar rekap dan predikat terlihat.

Data contoh harus bisa **dihapus sekali klik**.

---

## 12. URUTAN PEMBUATAN (UNTUK AI STUDIO)

1. Buat `Code.gs` lengkap (setup sheet, autentikasi, CRUD, perhitungan nilai, kunci nilai, log, backup).
2. Buat frontend: login → dashboard → master data → penempatan → input nilai → rekap → cetak → pengaturan.
3. Buat template cetak 4 dokumen **persis** seperti bagian 6.
4. Sediakan **panduan pemasangan** berbahasa Indonesia: membuat Spreadsheet, menempel `Code.gs`, menjalankan `setupSpreadsheet()`, deploy Web App, menempel URL ke aplikasi, membuat akun Admin pertama.
5. Uji dengan data contoh dan periksa: rumus 60/20/20, predikat, kunci nilai, hak akses tiap peran, cetak A4.

---

## 13. CATATAN ASUMSI (mohon dikonfirmasi pengguna)

1. Baris Tujuan Pembelajaran pada Rekap Akhir dipetakan **berurutan** ke elemen nomor 1–4 pada dokumen A, B, dan C. Pemetaan ini bisa diubah di sheet `TP`.
2. Nilai Akhir = rata-rata keempat TP, dibulatkan ke bilangan bulat saat ditampilkan.
3. Rentang D dibuat 0–55 (di dokumen asli 31–55).
4. Teks TP, elemen penilaian, dan petunjuk penilaian **sama untuk semua program**; dapat disesuaikan per program oleh Admin.
5. Peran Instruktur DUDIKA dan Siswa bersifat opsional (default nonaktif).
6. Password awal guru `PKL26` sama untuk semua guru (disimpan ter-hash); guru dianjurkan menggantinya setelah login pertama.
7. "Raport PKL" dipahami sebagai dokumen Rekap Akhir Penilaian PKL (Dokumen 4) dengan lampiran Nilai A, B, C.

---
*Dokumen spesifikasi ini disusun berdasarkan empat format dokumen PKL SMK Negeri 2 Gorontalo: Rekap Akhir Penilaian PKL, Nilai DUDI (A), Nilai Observasi (B), dan Nilai Presentasi (C).*
