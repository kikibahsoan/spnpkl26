export interface DkvRawRecord {
  no: number;
  dudi: string;
  nama: string;
  jk: 'L' | 'P';
  kelas: string;
  kota_kab: string;
  pembimbing_dudi: string;
  pembimbing: string;
  proyek: string;
  keterangan: string;
}

export const DKV_GURU_LIST: Array<{ id: string; nama: string; nip: string }> = [
  { id: 'GRU-DKV-01', nama: 'ABD.AZIS LABANGA', nip: '' },
  { id: 'GRU-DKV-02', nama: 'ABDUL RAHMAN BAHSOAN', nip: '' },
  { id: 'GRU-DKV-03', nama: 'AYUNITA TULIYABU', nip: '' },
  { id: 'GRU-DKV-04', nama: 'FATRAH MIOLO', nip: '' },
  { id: 'GRU-DKV-05', nama: 'IRFAN S BASRI', nip: '' },
  { id: 'GRU-DKV-06', nama: 'NURLELA DODA', nip: '' },
  { id: 'GRU-DKV-07', nama: 'PATRIA WUMU', nip: '' },
  { id: 'GRU-DKV-08', nama: 'PUTRI VERONIKA', nip: '' },
  { id: 'GRU-DKV-09', nama: 'RITA LIPUTO', nip: '' },
  { id: 'GRU-DKV-10', nama: 'RIZAL ABDUL', nip: '' },
  { id: 'GRU-DKV-11', nama: 'SARIFIN AHMAD', nip: '' },
  { id: 'GRU-DKV-12', nama: 'SRI MAGDALANA MAHMUD', nip: '' },
  { id: 'GRU-DKV-13', nama: 'SYAHRUL RAMDHAN', nip: '' },
  { id: 'GRU-DKV-14', nama: 'WAHAB ALI', nip: '' },
];

export const DKV_RAW_RECORDS: DkvRawRecord[] = [
  { no: 62, dudi: 'BEST PRINTING', nama: 'FIKRI YANTO MALANUA', jk: 'L', kelas: 'XII DKV 1', kota_kab: 'KOTA', pembimbing_dudi: 'Feli Fricilia Abbas', pembimbing: 'SRI MAGDALANA MAHMUD', proyek: 'DESAIN DAN PRODUKSI SABLON BAJU', keterangan: '' },
  { no: 64, dudi: 'BEST PRINTING', nama: 'FIRAWATY IDRUS', jk: 'P', kelas: 'XII DKV 1', kota_kab: 'KOTA', pembimbing_dudi: 'Feli Fricilia Abbas', pembimbing: 'SRI MAGDALANA MAHMUD', proyek: 'DESAIN DAN PRODUKSI SABLON BAJU', keterangan: '' },
  { no: 63, dudi: 'BEST PRINTING', nama: 'HAMRAIN LANTI', jk: 'L', kelas: 'XII DKV 2', kota_kab: 'KOTA', pembimbing_dudi: 'Feli Fricilia Abbas', pembimbing: 'SRI MAGDALANA MAHMUD', proyek: 'DESAIN DAN PRODUKSI SABLON BAJU', keterangan: '' },
  { no: 13, dudi: 'BEST PRINTING', nama: 'MOHAMAD FARDAN RAHMAN', jk: 'L', kelas: 'XII DKV 2', kota_kab: 'KOTA', pembimbing_dudi: 'Feli Fricilia Abbas', pembimbing: 'ABDUL RAHMAN BAHSOAN', proyek: 'DESAIN DAN PRODUKSI BALIHO', keterangan: '' },
  { no: 65, dudi: 'BEST PRINTING', nama: 'PINDRI HULOPI', jk: 'P', kelas: 'XII DKV 2', kota_kab: 'KOTA', pembimbing_dudi: 'Feli Fricilia Abbas', pembimbing: 'SRI MAGDALANA MAHMUD', proyek: 'DESAIN DAN PRODUKSI ADVERTISING', keterangan: '' },
  { no: 3, dudi: 'CAHAYA BALIHO', nama: 'FATRISIA R. RASID', jk: 'P', kelas: 'XII DKV 1', kota_kab: 'KOTA', pembimbing_dudi: 'Saman Mangati', pembimbing: 'ABD.AZIS LABANGA', proyek: 'DESAIN DAN PRODUKSI BALIHO', keterangan: '' },
  { no: 2, dudi: 'CAHAYA BALIHO', nama: 'HAFID KALENGKONGAN', jk: 'L', kelas: 'XII DKV 1', kota_kab: 'KOTA', pembimbing_dudi: 'Saman Mangati', pembimbing: 'ABD.AZIS LABANGA', proyek: 'DESAIN DAN PRODUKSI BALIHO', keterangan: '' },
  { no: 1, dudi: 'CAHAYA BALIHO', nama: 'MOHAMAD FATHIR ABDULLAH', jk: 'L', kelas: 'XII DKV 2', kota_kab: 'KOTA', pembimbing_dudi: 'Saman Mangati', pembimbing: 'ABD.AZIS LABANGA', proyek: 'DESAIN DAN PRODUKSI BALIHO', keterangan: '' },
  { no: 23, dudi: 'CV. MATAHARI PROMOSINDO', nama: 'AL FATHIR ADAM KONDENGIS', jk: 'L', kelas: 'XII DKV 1', kota_kab: 'LIMBOTO', pembimbing_dudi: 'Mohamad Sarif G. Ishak, S.Kom', pembimbing: 'IRFAN S BASRI', proyek: 'DESAIN DAN PRODUKSI PRODUK', keterangan: '' },
  { no: 20, dudi: 'CV. MATAHARI PROMOSINDO', nama: 'JERICO PANGKEY', jk: 'L', kelas: 'XII DKV 1', kota_kab: 'LIMBOTO', pembimbing_dudi: 'Mohamad Sarif G. Ishak, S.Kom', pembimbing: 'IRFAN S BASRI', proyek: 'DESAIN DAN PRODUKSI ADVERTISING', keterangan: '' },
  { no: 22, dudi: 'CV. MATAHARI PROMOSINDO', nama: 'KHUMAIRO UMAR', jk: 'L', kelas: 'XII DKV 2', kota_kab: 'LIMBOTO', pembimbing_dudi: 'Mohamad Sarif G. Ishak, S.Kom', pembimbing: 'IRFAN S BASRI', proyek: 'DESAIN DAN PRODUKSI ADVERTISING', keterangan: '' },
  { no: 16, dudi: 'DUNIA BALIHO', nama: 'DWI REZKI SALSABILA SUNGE', jk: 'P', kelas: 'XII DKV 1', kota_kab: 'KOTA', pembimbing_dudi: 'Fitri Malabar', pembimbing: 'FATRAH MIOLO', proyek: 'DESAIN FOTOGRAFI DAN VIDEOGRAFI', keterangan: '' },
  { no: 7, dudi: 'GALAXY GO PRODUCTION', nama: 'FEBRIYANTI H. KUBUHI', jk: 'P', kelas: 'XII DKV 2', kota_kab: 'KOTA', pembimbing_dudi: 'Hajrin Eyato', pembimbing: 'ABDUL RAHMAN BAHSOAN', proyek: 'DESAIN DAN PRODUKSI BALIHO', keterangan: '' },
  { no: 6, dudi: 'GALAXY GO PRODUCTION', nama: 'FIRMAN YANTU', jk: 'L', kelas: 'XII DKV 2', kota_kab: 'KOTA', pembimbing_dudi: 'Hajrin Eyato', pembimbing: 'ABDUL RAHMAN BAHSOAN', proyek: 'DESAIN DAN PRODUKSI BALIHO', keterangan: '' },
  { no: 40, dudi: 'GALAXY GO PRODUCTION', nama: 'SAMIRA AHMAD', jk: 'P', kelas: 'XII DKV 1', kota_kab: 'KOTA', pembimbing_dudi: 'Hajrin Eyato', pembimbing: 'PATRIA WUMU', proyek: 'DESAIN DAN PRODUKSI PRODUK', keterangan: '' },
  { no: 17, dudi: 'GORONTALO POST/ANDALAS PRINTING', nama: 'MOH. EZRAL HULOPI', jk: 'L', kelas: 'XII DKV 1', kota_kab: 'KOTA', pembimbing_dudi: 'Chicilia A.N Arifin, S.AP', pembimbing: 'FATRAH MIOLO', proyek: 'DESAIN FOTOGRAFI DAN VIDEOGRAFI', keterangan: '' },
  { no: 18, dudi: 'GORONTALO POST/ANDALAS PRINTING', nama: 'MOHAMAD MARCEL ALI', jk: 'L', kelas: 'XII DKV 1', kota_kab: 'KOTA', pembimbing_dudi: 'Chicilia A.N Arifin, S.AP', pembimbing: 'FATRAH MIOLO', proyek: 'DESAIN FOTOGRAFI DAN VIDEOGRAFI', keterangan: '' },
  { no: 8, dudi: 'ICA KOMPUTER', nama: 'ARYO HULALANGO', jk: 'L', kelas: 'XII DKV 1', kota_kab: 'KOTA', pembimbing_dudi: 'Saman Mangati', pembimbing: 'ABDUL RAHMAN BAHSOAN', proyek: 'DESAIN DAN PRODUKSI BALIHO', keterangan: '' },
  { no: 9, dudi: 'ICA KOMPUTER', nama: 'NAZLA ALI', jk: 'P', kelas: 'XII DKV 2', kota_kab: 'KOTA', pembimbing_dudi: 'Saman Mangati', pembimbing: 'ABDUL RAHMAN BAHSOAN', proyek: 'DESAIN DAN PRODUKSI BALIHO', keterangan: '' },
  { no: 54, dudi: 'MAKUTA CREATIV', nama: 'NUR ALYA PUTRI NASILA', jk: 'P', kelas: 'XII DKV 2', kota_kab: 'KOTA', pembimbing_dudi: 'Anang Suryana', pembimbing: 'RIZAL ABDUL', proyek: 'DESAIN DAN PRODUKSI PRODUK', keterangan: '' },
  { no: 55, dudi: 'MAKUTA CREATIV', nama: 'SITI NURHALIZAH ISLAMIAH YASIN', jk: 'P', kelas: 'XII DKV 2', kota_kab: 'KOTA', pembimbing_dudi: 'Anang Suryana', pembimbing: 'RIZAL ABDUL', proyek: 'DESAIN DAN PRODUKSI PRODUK', keterangan: '' },
  { no: 50, dudi: 'MAZTER DIGITAL PRINT & ADVERTISING', nama: 'FATHIAH PUTRI WARTABONE', jk: 'P', kelas: 'XII DKV 1', kota_kab: 'KOTA', pembimbing_dudi: 'Erwin Pakaya', pembimbing: 'PUTRI VERONIKA', proyek: 'DESAIN DAN PRODUKSI BALIHO', keterangan: '' },
  { no: 49, dudi: 'MAZTER DIGITAL PRINT & ADVERTISING', nama: 'NUR ALYSQIA ZAKARIA', jk: 'P', kelas: 'XII DKV 1', kota_kab: 'KOTA', pembimbing_dudi: 'Erwin Pakaya', pembimbing: 'PUTRI VERONIKA', proyek: 'DESAIN DAN PRODUKSI BALIHO', keterangan: '' },
  { no: 48, dudi: 'MAZTER DIGITAL PRINT & ADVERTISING', nama: 'REVAN ARNOLD', jk: 'L', kelas: 'XII DKV 2', kota_kab: 'KOTA', pembimbing_dudi: 'Erwin Pakaya', pembimbing: 'PUTRI VERONIKA', proyek: 'DESAIN DAN PRODUKSI PRODUK', keterangan: '' },
  { no: 47, dudi: 'MAZTER DIGITAL PRINT & ADVERTISING', nama: 'RIVAY HUSAIN', jk: 'L', kelas: 'XII DKV 2', kota_kab: 'KOTA', pembimbing_dudi: 'Erwin Pakaya', pembimbing: 'PUTRI VERONIKA', proyek: 'DESAIN DAN PRODUKSI PRODUK', keterangan: 'DO' },
  { no: 39, dudi: 'MUFIDAH', nama: 'NIKITA HARUN', jk: 'P', kelas: 'XII DKV 2', kota_kab: 'KOTA', pembimbing_dudi: 'Nurdianty Ahmad', pembimbing: 'NURLELA DODA', proyek: 'DESAIN DAN PRODUKSI PRODUK', keterangan: '' },
  { no: 19, dudi: 'OTANAHA SCREEN & PRINT', nama: 'ADRIAN BAKARI', jk: 'L', kelas: 'XII DKV 1', kota_kab: 'KOTA', pembimbing_dudi: 'Habrianto Abdullah', pembimbing: 'IRFAN S BASRI', proyek: 'DESAIN DAN PRODUKSI ADVERTISING', keterangan: '' },
  { no: 52, dudi: 'OTANAHA SCREEN & PRINT', nama: 'AHMAD MUBAROK ASSALAM MONOARFA', jk: 'L', kelas: 'XII DKV 2', kota_kab: 'KOTA', pembimbing_dudi: 'Habrianto Abdullah', pembimbing: 'RITA LIPUTO', proyek: 'DESAIN DAN PRODUKSI PRODUK', keterangan: '' },
  { no: 53, dudi: 'OTANAHA SCREEN & PRINT', nama: 'MICHAIL U DATAU', jk: 'L', kelas: 'XII DKV 2', kota_kab: 'KOTA', pembimbing_dudi: 'Habrianto Abdullah', pembimbing: 'RITA LIPUTO', proyek: 'DESAIN DAN PRODUKSI PRODUK', keterangan: '' },
  { no: 15, dudi: 'OTANAHA SCREEN & PRINT', nama: 'MOH. FAHREZA ABDURAHMAN', jk: 'P', kelas: 'XII DKV 1', kota_kab: 'KOTA', pembimbing_dudi: 'Habrianto Abdullah', pembimbing: 'AYUNITA TULIYABU', proyek: 'DESAIN DAN PRODUKSI BALIHO', keterangan: '' },
  { no: 14, dudi: 'OTANAHA SCREEN & PRINT', nama: 'RAHMATIA AHMAD', jk: 'P', kelas: 'XII DKV 1', kota_kab: 'KOTA', pembimbing_dudi: 'Habrianto Abdullah', pembimbing: 'AYUNITA TULIYABU', proyek: 'DESAIN DAN PRODUKSI BALIHO', keterangan: '' },
  { no: 66, dudi: 'PERC. AMANAH', nama: 'AFGAN APUADJI', jk: 'L', kelas: 'XII DKV 1', kota_kab: 'KOTA', pembimbing_dudi: 'Rafiq Walangadi', pembimbing: 'SYAHRUL RAMDHAN', proyek: 'DESAIN DAN PRODUKSI ADVERTISING', keterangan: '' },
  { no: 25, dudi: 'PERC. AMANAH', nama: 'ATASYA MARJUN', jk: 'P', kelas: 'XII DKV 2', kota_kab: 'KOTA', pembimbing_dudi: 'Rafiq Walangadi', pembimbing: 'IRFAN S BASRI', proyek: 'DESAIN DAN PRODUKSI ADVERTISING', keterangan: '' },
  { no: 67, dudi: 'PERC. AMANAH', nama: 'JENAB FADILA JAFAR', jk: 'P', kelas: 'XII DKV 1', kota_kab: 'KOTA', pembimbing_dudi: 'Rafiq Walangadi', pembimbing: 'SYAHRUL RAMDHAN', proyek: 'DESAIN DAN PRODUKSI ADVERTISING', keterangan: '' },
  { no: 24, dudi: 'PERC. AMANAH', nama: 'PUTRA FIRDAUD AKUBA', jk: 'L', kelas: 'XII DKV 2', kota_kab: 'KOTA', pembimbing_dudi: 'Rafiq Walangadi', pembimbing: 'IRFAN S BASRI', proyek: 'DESAIN DAN PRODUKSI ADVERTISING', keterangan: '' },
  { no: 57, dudi: 'PERC. RAIHKOM', nama: 'AKMAL AHMAD', jk: 'L', kelas: 'XII DKV 2', kota_kab: 'KOTA', pembimbing_dudi: 'Mohamad Rasyid Usman, A.Md', pembimbing: 'SARIFIN AHMAD', proyek: 'DESAIN DAN PRODUKSI BALIHO', keterangan: '' },
  { no: 56, dudi: 'PERC. RAIHKOM', nama: 'MOH. SYAFAR HUSAIN', jk: 'L', kelas: 'XII DKV 1', kota_kab: 'KOTA', pembimbing_dudi: 'Mohamad Rasyid Usman, A.Md', pembimbing: 'SARIFIN AHMAD', proyek: 'DESAIN DAN PRODUKSI BALIHO', keterangan: '' },
  { no: 11, dudi: 'RENDER PRODUCTION', nama: 'MOH. RAVA DWI PUTRA LAHAMUTU', jk: 'L', kelas: 'XII DKV 2', kota_kab: 'BONE BOLANGO', pembimbing_dudi: 'Merianty Hasan, S.Akun', pembimbing: 'ABDUL RAHMAN BAHSOAN', proyek: 'DESAIN DAN PRODUKSI BALIHO', keterangan: '' },
  { no: 10, dudi: 'RENDER PRODUCTION', nama: 'RAHMAD ALIEF JULYANDA JUSUF', jk: 'L', kelas: 'XII DKV 2', kota_kab: 'BONE BOLANGO', pembimbing_dudi: 'Merianty Hasan, S.Akun', pembimbing: 'ABDUL RAHMAN BAHSOAN', proyek: 'DESAIN DAN PRODUKSI BALIHO', keterangan: '' },
  { no: 12, dudi: 'RENDER PRODUCTION', nama: 'SYAVIRA MUTMAINNAH AKHILI', jk: 'P', kelas: 'XII DKV 2', kota_kab: 'BONE BOLANGO', pembimbing_dudi: 'Merianty Hasan, S.Akun', pembimbing: 'ABDUL RAHMAN BAHSOAN', proyek: 'DESAIN DAN PRODUKSI BALIHO', keterangan: '' },
  { no: 42, dudi: 'PERC. RISUKA', nama: 'FAJRAN RAHIM', jk: 'L', kelas: 'XII DKV 1', kota_kab: 'KOTA', pembimbing_dudi: 'Rifki Sumantri Karim', pembimbing: 'PATRIA WUMU', proyek: 'DESAIN DAN PRODUKSI PRODUK', keterangan: '' },
  { no: 29, dudi: 'PERC. RISUKA', nama: 'FITRIA RAMADHANI KAIRUPAN', jk: 'P', kelas: 'XII DKV 2', kota_kab: 'KOTA', pembimbing_dudi: 'Rifki Sumantri Karim', pembimbing: 'NURLELA DODA', proyek: 'DESAIN DAN PRODUKSI BALIHO', keterangan: '' },
  { no: 27, dudi: 'PERC. RISUKA', nama: 'KASMAWATI LASENA', jk: 'P', kelas: 'XII DKV 2', kota_kab: 'KOTA', pembimbing_dudi: 'Rifki Sumantri Karim', pembimbing: 'NURLELA DODA', proyek: 'DESAIN DAN PRODUKSI BALIHO', keterangan: '' },
  { no: 43, dudi: 'PERC. RISUKA', nama: 'NOVRI ALDY ISMAIL', jk: 'L', kelas: 'XII DKV 2', kota_kab: 'KOTA', pembimbing_dudi: 'Rifki Sumantri Karim', pembimbing: 'PATRIA WUMU', proyek: 'DESAIN DAN PRODUKSI BALIHO', keterangan: '' },
  { no: 28, dudi: 'PERC. RISUKA', nama: 'REVALINA MOPANGGA', jk: 'P', kelas: 'XII DKV 2', kota_kab: 'KOTA', pembimbing_dudi: 'Rifki Sumantri Karim', pembimbing: 'NURLELA DODA', proyek: 'DESAIN DAN PRODUKSI BALIHO', keterangan: '' },
  { no: 41, dudi: 'PERC. RISUKA', nama: 'SEPTIAN LEONARD KAAWOAN', jk: 'L', kelas: 'XII DKV 1', kota_kab: 'KOTA', pembimbing_dudi: 'Rifki Sumantri Karim', pembimbing: 'PATRIA WUMU', proyek: 'DESAIN DAN PRODUKSI PRODUK', keterangan: '' },
  { no: 31, dudi: 'PERC. SULTHAN', nama: 'ALVIRA UNO', jk: 'P', kelas: 'XII DKV 1', kota_kab: 'KOTA', pembimbing_dudi: 'Olivia Laihi', pembimbing: 'NURLELA DODA', proyek: 'DESAIN DAN PRODUKSI ADVERTISING', keterangan: '' },
  { no: 32, dudi: 'PERC. SULTHAN', nama: 'AMELISA H. SADUE', jk: 'P', kelas: 'XII DKV 1', kota_kab: 'KOTA', pembimbing_dudi: 'Olivia Laihi', pembimbing: 'NURLELA DODA', proyek: 'DESAIN DAN PRODUKSI ADVERTISING', keterangan: '' },
  { no: 30, dudi: 'PERC. SULTHAN', nama: 'AYESHA SHAZA AL GHAZIYAH', jk: 'L', kelas: 'XII DKV 1', kota_kab: 'KOTA', pembimbing_dudi: 'Olivia Laihi', pembimbing: 'NURLELA DODA', proyek: 'DESAIN DAN PRODUKSI ADVERTISING', keterangan: '' },
  { no: 44, dudi: 'PERC. SULTHAN', nama: 'FARELNSYAH KALAKA', jk: 'L', kelas: 'XII DKV 1', kota_kab: 'KOTA', pembimbing_dudi: 'Olivia Laihi', pembimbing: 'PATRIA WUMU', proyek: 'DESAIN DAN PRODUKSI BALIHO', keterangan: '' },
  { no: 33, dudi: 'PERC. SULTHAN', nama: 'MARDIANA PAKAYA', jk: 'P', kelas: 'XII DKV 2', kota_kab: 'KOTA', pembimbing_dudi: 'Olivia Laihi', pembimbing: 'NURLELA DODA', proyek: 'DESAIN DAN PRODUKSI BALIHO', keterangan: '' },
  { no: 46, dudi: 'PERC. SULTHAN', nama: 'MOHAMAD ALIF DJALILU', jk: 'L', kelas: 'XII DKV 1', kota_kab: 'KOTA', pembimbing_dudi: 'Olivia Laihi', pembimbing: 'PATRIA WUMU', proyek: 'DESAIN DAN PRODUKSI BALIHO', keterangan: '' },
  { no: 45, dudi: 'PERC. SULTHAN', nama: 'MUHAMAD RAFLY ARDIANSYAH YAHYA', jk: 'L', kelas: 'XII DKV 1', kota_kab: 'KOTA', pembimbing_dudi: 'Olivia Laihi', pembimbing: 'PATRIA WUMU', proyek: 'DESAIN DAN PRODUKSI BALIHO', keterangan: '' },
  { no: 4, dudi: 'PERC. SULTHAN', nama: 'RENDI MUCHSIN', jk: 'L', kelas: 'XII DKV 2', kota_kab: 'KOTA', pembimbing_dudi: 'Olivia Laihi', pembimbing: 'ABDUL RAHMAN BAHSOAN', proyek: 'DESAIN DAN PRODUKSI BALIHO', keterangan: '' },
  { no: 71, dudi: 'PERCETAKAN 72', nama: 'MIFATUNNISA ADAM', jk: 'P', kelas: 'XII DKV 1', kota_kab: 'KOTA', pembimbing_dudi: 'Halim Iyou, S.Kom', pembimbing: 'WAHAB ALI', proyek: 'DESAIN DAN PRODUKSI ADVERTISING', keterangan: '' },
  { no: 70, dudi: 'PERCETAKAN 72', nama: 'MOH. ARSYAD RIFAI MADIKO', jk: 'L', kelas: 'XII DKV 2', kota_kab: 'KOTA', pembimbing_dudi: 'Halim Iyou, S.Kom', pembimbing: 'WAHAB ALI', proyek: 'DESAIN DAN PRODUKSI BALIHO', keterangan: '' },
  { no: 69, dudi: 'PERCETAKAN 72', nama: 'MUHAMMAD ZULKIFLI OLII', jk: 'L', kelas: 'XII DKV 2', kota_kab: 'KOTA', pembimbing_dudi: 'Halim Iyou, S.Kom', pembimbing: 'WAHAB ALI', proyek: 'DESAIN DAN PRODUKSI ADVERTISING', keterangan: '' },
  { no: 72, dudi: 'PERCETAKAN 72', nama: 'WIRTA LASADIDO', jk: 'P', kelas: 'XII DKV 1', kota_kab: 'KOTA', pembimbing_dudi: 'Halim Iyou, S.Kom', pembimbing: 'WAHAB ALI', proyek: 'DESAIN DAN PRODUKSI ADVERTISING', keterangan: '' },
  { no: 37, dudi: 'PT. BANG DESAIN', nama: 'ANENG RISTANTI', jk: 'P', kelas: 'XII DKV 2', kota_kab: 'KOTA', pembimbing_dudi: 'Frangki Andianto', pembimbing: 'NURLELA DODA', proyek: 'DESAIN DAN PRODUKSI PRODUK', keterangan: '' },
  { no: 34, dudi: 'PT. BANG DESAIN', nama: 'DILAN ABDUL GANI', jk: 'L', kelas: 'XII DKV 1', kota_kab: 'KOTA', pembimbing_dudi: 'Frangki Andianto', pembimbing: 'NURLELA DODA', proyek: 'DESAIN DAN PRODUKSI BALIHO', keterangan: '' },
  { no: 21, dudi: 'PT. BANG DESAIN', nama: 'MOH. DAFAWAN RAHMAN', jk: 'L', kelas: 'XII DKV 1', kota_kab: 'LIMBOTO', pembimbing_dudi: 'Frangki Andianto', pembimbing: 'IRFAN S BASRI', proyek: 'DESAIN DAN PRODUKSI PRODUK', keterangan: '' },
  { no: 35, dudi: 'PT. BANG DESAIN', nama: 'MOH. SAFAR JIO ISA', jk: 'L', kelas: 'XII DKV 2', kota_kab: 'KOTA', pembimbing_dudi: 'Frangki Andianto', pembimbing: 'NURLELA DODA', proyek: 'DESAIN DAN PRODUKSI BALIHO', keterangan: '' },
  { no: 36, dudi: 'PT. BANG DESAIN', nama: 'NUR ANGGRAINI ISA', jk: 'P', kelas: 'XII DKV 1', kota_kab: 'KOTA', pembimbing_dudi: 'Frangki Andianto', pembimbing: 'NURLELA DODA', proyek: 'DESAIN DAN PRODUKSI BALIHO', keterangan: '' },
  { no: 38, dudi: 'PT. BANG DESAIN', nama: 'WAHYU FADLIAN SYAH ALI', jk: 'L', kelas: 'XII DKV 1', kota_kab: 'KOTA', pembimbing_dudi: 'Frangki Andianto', pembimbing: 'NURLELA DODA', proyek: 'DESAIN DAN PRODUKSI BALIHO', keterangan: '' },
  { no: 5, dudi: 'PT. BANG DESAIN', nama: 'YAN PRASETYO HARUN', jk: 'L', kelas: 'XII DKV 2', kota_kab: 'KOTA', pembimbing_dudi: 'Frangki Andianto', pembimbing: 'ABDUL RAHMAN BAHSOAN', proyek: 'DESAIN DAN PRODUKSI BALIHO', keterangan: '' },
  { no: 61, dudi: 'RRI', nama: 'ABD. GANI POIYO', jk: 'L', kelas: 'XII DKV 2', kota_kab: 'KOTA', pembimbing_dudi: 'Fery Apantu, S.IK', pembimbing: 'SARIFIN AHMAD', proyek: 'DESAIN DAN PRODUKSI SABLON BAJU', keterangan: '' },
  { no: 60, dudi: 'RRI', nama: 'MOHAMAD FITRA YUNUS', jk: 'L', kelas: 'XII DKV 1', kota_kab: 'KOTA', pembimbing_dudi: 'Abdul Gaffar, A.Md.A.B.', pembimbing: 'SARIFIN AHMAD', proyek: 'DESAIN DAN PRODUKSI BALIHO', keterangan: '' },
  { no: 68, dudi: 'SAS.ID', nama: 'SITI MAGFIRA HARMAIN', jk: 'P', kelas: 'XII DKV 2', kota_kab: 'KOTA', pembimbing_dudi: 'Dina Nurhidayah Angio', pembimbing: 'SYAHRUL RAMDHAN', proyek: 'DESAIN DAN PRODUKSI ADVERTISING', keterangan: '' },
  { no: 59, dudi: 'TVRI', nama: 'AIRA AURELIA PRANANDA', jk: 'P', kelas: 'XII DKV 1', kota_kab: 'KOTA', pembimbing_dudi: 'Nur Afandi S, Ds', pembimbing: 'SARIFIN AHMAD', proyek: 'DESAIN DAN PRODUKSI BALIHO', keterangan: '' },
  { no: 58, dudi: 'TVRI', nama: 'DESTI UTULI', jk: 'P', kelas: 'XII DKV 1', kota_kab: 'KOTA', pembimbing_dudi: 'Taufik Sako, S.I.Kom', pembimbing: 'SARIFIN AHMAD', proyek: 'DESAIN DAN PRODUKSI BALIHO', keterangan: '' },
  { no: 51, dudi: 'TVRI', nama: 'MUHAMMAD IKSAN LAGARUTU', jk: 'L', kelas: 'XII DKV 2', kota_kab: 'KOTA', pembimbing_dudi: 'Zemayel Abdul Aziz, S.I.Kom.M.Si', pembimbing: 'RITA LIPUTO', proyek: 'DESAIN DAN PRODUKSI PRODUK', keterangan: '' },
  { no: 26, dudi: 'YULIA HOTEL', nama: 'AHMAD YUDA SYAHREZA', jk: 'L', kelas: 'XII DKV 2', kota_kab: 'KOTA', pembimbing_dudi: 'Adrian Said', pembimbing: 'IRFAN S BASRI', proyek: 'DESAIN DAN PRODUKSI ADVERTISING', keterangan: '' },
];

export function makeDudiKey(namaTempat: string, instrukturNama: string): string {
  return `${namaTempat.trim().toUpperCase()}||${instrukturNama.trim().toUpperCase()}`;
}

// Daftar resmi NISN peserta didik XII DKV berdasarkan dokumen PDF sekolah
export const DKV_NISN_MAP: Record<string, string> = {
  'ADRIAN BAKARI': '0085241238',
  'AFGAN APUADJI': '0083041915',
  'AIRA AURELIA PRANANDA': '0098108454',
  'AL FATHIR ADAM KONDENGIS': '0108890730',
  'ALVIRA UNO': '0084269159',
  'AMELISA H. SADUE': '0091724192',
  'ARYO HULALANGO': '0098000133',
  'AYESHA SHAZA AL GHAZIYAH': '0098782504',
  'DESTI UTULI': '0088000559',
  'DILAN ABDUL GANI': '0097311873',
  'DWI REZKI SALSABILA SUNGE': '0096986190',
  'FAJRAN RAHIM': '0099253722',
  'FARELNSYAH KALAKA': '0081979396',
  'FATHIAH PUTRI WARTABONE': '0099776014',
  'FATRISIA R. RASID': '0107677354',
  'FIKRI YANTO MALANUA': '0094984096',
  'FIRAWATY IDRUS': '0092769062',
  'HAFID KALENGKONGAN': '0094055280',
  'JENAB FADILA JAFAR': '0088629577',
  'JERICO PANGKEY': '0095601521',
  'MIFATUNNISA ADAM': '0091959594',
  'MOH. DAFAWAN RAHMAN': '0092938359',
  'MOH. EZRAL HULOPI': '0086721256',
  'MOH. SYAFAR HUSAIN': '0099243459',
  'MOHAMAD ALIF DJALILU': '0093320876',
  'MOHAMAD FAHREZA ABDRAHMAN': '0097792439',
  'MOH. FAHREZA ABDURAHMAN': '0097792439',
  'MOHAMAD FITRA YUNUS': '0077305210',
  'MOHAMAD MARCEL ALI': '0084340819',
  'MUHAMAD RAFLY ARDIANSYAH YAHYA': '0086583566',
  'NUR ALYSQIA ZAKARIA': '0095393492',
  'NUR ANGGRAINI ISA': '0099996335',
  'RAHMATIA AHMAD': '0091027791',
  'SAMIRA AHMAD': '3099098665',
  'SEPTIAN LEONARD KAAWOAN': '0093733633',
  'WAHYU FADLIAN SYAH ALI': '0086947162',
  'WIRTA LASADIDO': '0096561169',
  'ABD. GANI POIYO': '0089783337',
  'AHMAD MUBAROK ASSALAM MONOARFA': '0092025230',
  'AHMAD YUDA SYAHREZA': '0092294715',
  'AKMAL AHMAD': '0099238502',
  'ANENG RISTANTI': '0094966743',
  'ATASYA MARJUN': '0102402962',
  'FEBRIYANTI H. KUBUHI': '0099060885',
  'FIRMAN YANTU': '0096903948',
  'FITRIA RAMADHANI KAIRUPAN': '0095858374',
  'HAMRAIN LANTI': '0098231419',
  'KASMAWATI LASENA': '0096647302',
  'KHUMAIRO UMAR': '0092374591',
  'MARDIANA PAKAYA': '0085120748',
  'MICHAIL U DATAU': '0093437716',
  'MOH. ARSYAD RIFAI MADIKO': '0106636085',
  'MOH. RAVA DWI PUTRA LAHAMUTU': '0099423899',
  'MOH. SAFAR JIO ISA': '0098713159',
  'MOHAMAD FARDAN RAHMAN': '0098994912',
  'MOHAMAD FATHIR ABDULLAH': '0088648145',
  'MUHAMMAD IKSAN LAGARUTU': '3094775759',
  'MUHAMMAD ZULKIFLI OLII': '0086300786',
  'NAZLA ALI': '0091265977',
  'NIKITA HARUN': '0097415411',
  'NOVRI ALDY ISMAIL': '0084447796',
  'NUR ALYA PUTRI NASILA': '0096528343',
  'PINDRI HULOPI': '3089166074',
  'PUTRA FIRDAUD AKUBA': '0097169101',
  'RAHMAD ALIEF JULYANDA JUSUF': '0094297366',
  'RENDI MUCHSIN': '0097382840',
  'REVALINA MOPANGGA': '0098279636',
  'REVAN ARNOLD': '0088053380',
  'RIVAY HUSAIN': '0086814354',
  'SITI MAGFIRA HARMAIN': '0083672990',
  'SITI NURHALIZAH ISLAMIAH YASIN': '0095993518',
  'SYAVIRA MUTMAINNAH AKHILI': '0097618827',
  'YAN PRASETYO HARUN': '0094978411',
};

export function getOfficialDkvNisn(nama: string, fallbackNo?: number): string {
  const key = String(nama || '').trim().toUpperCase().replace(/\s+/g, ' ');
  if (DKV_NISN_MAP[key]) return DKV_NISN_MAP[key];
  if (fallbackNo !== undefined) return `0085200${String(fallbackNo).padStart(3, '0')}`;
  return '';
}

export interface GuruERaportAssignment {
  guru_id: string;
  guru_nama: string;
  dudi_list: string[];
}

// Tabel resmi penugasan Guru e-Raport DKV SMKN 2 Gorontalo (T.A 2026/2027)
export const GURU_ERAPORT_ASSIGNMENTS: GuruERaportAssignment[] = [
  { guru_id: 'GRU-DKV-01', guru_nama: 'ABD.AZIS LABANGA', dudi_list: ['CAHAYA BALIHO'] },
  {
    guru_id: 'GRU-DKV-02',
    guru_nama: 'ABDUL RAHMAN BAHSOAN',
    dudi_list: ['GALAXY GO PRODUCTION', 'ICA KOMPUTER', 'RENDER PRODUCTION'],
  },
  { guru_id: 'GRU-DKV-03', guru_nama: 'AYUNITA TULIYABU', dudi_list: ['OTANAHA SCREEN & PRINT'] },
  {
    guru_id: 'GRU-DKV-04',
    guru_nama: 'FATRAH MIOLO',
    dudi_list: ['DUNIA BALIHO', 'GORONTALO POST/ANDALAS PRINTING'],
  },
  {
    guru_id: 'GRU-DKV-05',
    guru_nama: 'IRFAN S BASRI',
    dudi_list: ['CV. MATAHARI PROMOSINDO', 'YULIA HOTEL'],
  },
  {
    guru_id: 'GRU-DKV-06',
    guru_nama: 'NURLELA DODA',
    dudi_list: ['MUFIDAH', 'PERC. SULTHAN', 'PT. BANG DESAIN'],
  },
  { guru_id: 'GRU-DKV-07', guru_nama: 'PATRIA WUMU', dudi_list: ['PERC. RISUKA'] },
  {
    guru_id: 'GRU-DKV-08',
    guru_nama: 'PUTRI VERONIKA',
    dudi_list: ['MAZTER DIGITAL PRINT & ADVERTISING'],
  },
  { guru_id: 'GRU-DKV-10', guru_nama: 'RIZAL ABDUL', dudi_list: ['MAKUTA CREATIV'] },
  {
    guru_id: 'GRU-DKV-11',
    guru_nama: 'SARIFIN AHMAD',
    dudi_list: ['PERC. RAIHKOM', 'RRI', 'TVRI'],
  },
  { guru_id: 'GRU-DKV-12', guru_nama: 'SRI MAGDALANA MAHMUD', dudi_list: ['BEST PRINTING'] },
  {
    guru_id: 'GRU-DKV-13',
    guru_nama: 'SYAHRUL RAMDHAN',
    dudi_list: ['PERC. AMANAH', 'SAS.ID'],
  },
  { guru_id: 'GRU-DKV-14', guru_nama: 'WAHAB ALI', dudi_list: ['PERCETAKAN 72'] },
];

export function normalizeDudiBaseName(name: string): string {
  const cleaned = String(name || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, ' ')
    .replace(/\s+[1-9]$/, '');
  if (cleaned === 'PERC. RENDER') return 'RENDER PRODUCTION';
  return cleaned;
}

function normalizePersonName(name: string): string {
  return String(name || '')
    .toUpperCase()
    .replace(/\b(DRS|DRA|DR|HJ|H|IR|PROF)\.?\s+/g, '')
    .replace(/,.*$/g, '')
    .replace(/[^A-Z0-9]+/g, ' ')
    .trim();
}

export function getERaportAssignmentForGuru(
  guruId?: string,
  guruNama?: string
): GuruERaportAssignment | null {
  const cleanId = String(guruId || '').trim();
  if (cleanId) {
    const byId = GURU_ERAPORT_ASSIGNMENTS.find((a) => a.guru_id === cleanId);
    if (byId) return byId;
  }

  const normInput = normalizePersonName(guruNama || '');
  if (!normInput) return null;

  const exact = GURU_ERAPORT_ASSIGNMENTS.find(
    (a) => normalizePersonName(a.guru_nama) === normInput
  );
  if (exact) return exact;

  // Fallback jika guru menambahkan gelar tanpa koma atau sedikit variasi spasi/titik
  return (
    GURU_ERAPORT_ASSIGNMENTS.find((a) => {
      const target = normalizePersonName(a.guru_nama);
      return normInput.includes(target) || target.includes(normInput);
    }) || null
  );
}

export function getERaportDudisForGuru(guruId?: string, guruNama?: string): string[] {
  return getERaportAssignmentForGuru(guruId, guruNama)?.dudi_list || [];
}

export function isGuruInERaportTable(guruId?: string, guruNama?: string): boolean {
  return getERaportDudisForGuru(guruId, guruNama).length > 0;
}

export interface SyaratPendaftaranKembaliItem {
  key:
    | 'laporan_lengkap'
    | 'jurnal_lengkap'
    | 'nilai_eraport_masuk'
    | 'lulus_penampilan'
    | 'lulus_atribut'
    | 'bawa_atk';
  no: number;
  shortLabel: string;
  title: string;
  detail: string;
}

export const SYARAT_PENDAFTARAN_KEMBALI_DKV: SyaratPendaftaranKembaliItem[] = [
  {
    key: 'laporan_lengkap',
    no: 1,
    shortLabel: 'Laporan',
    title: 'Memasukkan Laporan',
    detail: 'Sudah di TTD Pembimbing, Instruktur DUDI, Ketua Jurusan dan terjilid Buku',
  },
  {
    key: 'jurnal_lengkap',
    no: 2,
    shortLabel: 'Jurnal',
    title: 'Memasukkan Jurnal',
    detail: 'Diisi Lengkap dengan TTD & CAP DUDI',
  },
  {
    key: 'nilai_eraport_masuk',
    no: 3,
    shortLabel: 'e-Raport',
    title: 'Nilai PKL Masuk e-Raport',
    detail: 'Memastikan Nilai PKL Sudah Masuk dalam Eraport (Komunikasi dengan Pembimbing)',
  },
  {
    key: 'lulus_penampilan',
    no: 4,
    shortLabel: 'Penampilan',
    title: 'Lulus Uji Penampilan',
    detail: 'KUKU, RAMBUT RAPIH DAN SESUAI PERATURAN SEKOLAH',
  },
  {
    key: 'lulus_atribut',
    no: 5,
    shortLabel: 'Atribut',
    title: 'Lulus Uji Atribut',
    detail: 'Atribut Lengkap dan sesuai Tingkat, Sepatu Hitam, Baju Rapih dan Sopan',
  },
  {
    key: 'bawa_atk',
    no: 6,
    shortLabel: 'Alat Tulis',
    title: 'Membawa Alat Tulis Menulis',
    detail: 'Tas, Buku, Bolpoin',
  },
];

export function isAbdulRahmanBahsoan(user?: {
  guru_id?: string;
  nama?: string;
  peran?: string;
  username?: string;
}): boolean {
  if (!user) return false;
  if (String(user.guru_id || '').trim() === 'GRU-DKV-02') return true;
  const norm = normalizePersonName(user.nama || '');
  if (norm.includes('ABDUL RAHMAN BAHSOAN')) return true;
  return false;
}


