import React, { useMemo, useState } from 'react';
import { AlertCircle, Clock, Info } from 'lucide-react';
import { AuthSession, FullAppData } from '../types/pkl';
import { findHasilTkaForSiswa, TkaKategori } from '../data/hasilTkaData';

interface SiswaHasilTkaViewProps {
  session: AuthSession;
  data: FullAppData | null;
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

const HARI_ID = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
];

function formatWaktuAkses(dt: Date): string {
  const hari = HARI_ID[dt.getDay()];
  const tgl = dt.getDate();
  const bulan = BULAN_ID[dt.getMonth()];
  const tahun = dt.getFullYear();
  const jam = String(dt.getHours()).padStart(2, '0');
  const menit = String(dt.getMinutes()).padStart(2, '0');
  const detik = String(dt.getSeconds()).padStart(2, '0');
  return `${hari}, ${tgl} ${bulan} ${tahun} · ${jam}:${menit}:${detik}`;
}

function getKategoriClass(kategori: TkaKategori): string {
  switch (kategori) {
    case 'Baik - Istimewa':
      return 'bg-emerald-100 text-emerald-900 border border-emerald-200';
    case 'Baik':
      return 'bg-sky-100 text-sky-900 border border-sky-200';
    case 'Memadai':
      return 'bg-amber-50 text-amber-800 border border-amber-200';
    case 'Kurang':
      return 'bg-rose-50 text-rose-700 border border-rose-200';
    default:
      return 'text-slate-500';
  }
}

function formatNilaiAkhir(nilai: number | '-' | '--'): string {
  if (typeof nilai === 'number') return nilai.toFixed(2);
  return nilai;
}

export const SiswaHasilTkaView: React.FC<SiswaHasilTkaViewProps> = ({
  session,
  data,
}) => {
  const [accessedAt] = useState<Date>(() => new Date());

  const siswaId = session.user.siswa_id || session.user.id;
  const siswaRecord = useMemo(() => {
    if (!data) return null;
    return (
      data.siswas.find(
        (s) => s.id === siswaId || s.nisn === session.user.username
      ) || null
    );
  }, [data, siswaId, session.user.username]);

  const tka = useMemo(() => {
    const nisn = siswaRecord?.nisn || session.user.username;
    const nama = siswaRecord?.nama || session.user.nama;
    return findHasilTkaForSiswa(nisn, nama);
  }, [siswaRecord, session.user.username, session.user.nama]);

  const tahunAjaran = data?.setting.tahun_ajaran || '2026/2027';

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      {/* Header terpusat mengikuti Tampilan 1 */}
      <header className="text-center space-y-2.5 pt-1">
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight text-balance">
          Hasil TKA Anda
        </h1>

        <div className="inline-block w-full max-w-2xl px-4 py-1.5 rounded-full bg-sky-100/90 text-slate-800 text-xs sm:text-sm font-medium">
          Jenjang SMA/MA, SMK/MAK, dan Sederajat | Tahun Pelajaran {tahunAjaran}
        </div>

        <p className="text-xs sm:text-sm text-slate-600 max-w-xl mx-auto leading-relaxed">
          Berikut adalah hasil Tes Kemampuan Akademik (TKA) Anda. Tanggal dan
          waktu akses hasil ditampilkan di bawah ini.
        </p>

        <div className="inline-flex items-center justify-center gap-1.5 text-xs text-slate-500 font-mono tabular-nums">
          <Clock className="w-3.5 h-3.5 text-[#0F4C81] shrink-0" />
          <span>Diakses pada: {formatWaktuAkses(accessedAt)}</span>
        </div>
      </header>

      {!tka ? (
        <section className="bg-white border border-slate-200 rounded-xl p-6 text-center space-y-2">
          <AlertCircle className="w-8 h-8 text-amber-600 mx-auto" />
          <h2 className="text-base font-bold text-slate-900">
            Data Hasil TKA Tidak Ditemukan
          </h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Data hasil TKA untuk <strong>{session.user.nama}</strong> (NISN:{' '}
            <span className="font-mono">{session.user.username}</span>) belum
            terdaftar pada rekap resmi sekolah. Silakan hubungi pihak sekolah
            untuk verifikasi lebih lanjut.
          </p>
        </section>
      ) : (
        <>
          {/* Kartu 1: Identitas Peserta (Nama, NISN, Nomor Peserta, TTL lengkap) */}
          <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 shadow-xs">
            <h2 className="text-base sm:text-lg font-bold text-slate-900 mb-4">
              Identitas Peserta
            </h2>

            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-4">
              <div>
                <dt className="text-xs font-medium text-slate-500">
                  Nama Peserta
                </dt>
                <dd className="mt-1 text-sm sm:text-base font-semibold text-slate-900">
                  {tka.nama}
                </dd>
              </div>

              <div>
                <dt className="text-xs font-medium text-slate-500">NISN</dt>
                <dd className="mt-1 text-sm sm:text-base font-semibold font-mono tabular-nums text-slate-900">
                  {tka.nisn}
                </dd>
              </div>

              <div>
                <dt className="text-xs font-medium text-slate-500">
                  Nomor Peserta
                </dt>
                <dd className="mt-1 text-sm sm:text-base font-semibold font-mono tabular-nums text-slate-900">
                  {tka.nomorPeserta}
                </dd>
              </div>

              <div>
                <dt className="text-xs font-medium text-slate-500">
                  Tempat, Tanggal Lahir
                </dt>
                <dd className="mt-1 text-sm sm:text-base font-semibold text-slate-900">
                  {tka.ttl}
                </dd>
              </div>
            </dl>
          </section>

          {/* Kartu 2: Hasil Tes (mengikuti Tampilan 1) */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
            <div className="px-5 sm:px-6 pt-5 pb-3">
              <h2 className="text-base sm:text-lg font-bold text-slate-900">
                Hasil Tes
              </h2>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm min-w-[440px]">
                <thead>
                  <tr className="bg-slate-50 border-y border-slate-200 text-slate-800 font-semibold">
                    <th className="py-3 pl-5 sm:pl-6 pr-3 w-12">No</th>
                    <th className="py-3 px-3">Mata Pelajaran</th>
                    <th className="py-3 px-3 text-center w-28 whitespace-nowrap">
                      Nilai Akhir
                    </th>
                    <th className="py-3 pl-3 pr-5 sm:pr-6 text-center w-40 whitespace-nowrap">
                      Kategori
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {tka.mapel.map((item, idx) => (
                    <tr key={`${idx}-${item.nama}`} className="bg-white">
                      <td className="py-3.5 pl-5 sm:pl-6 pr-3 text-slate-700 tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="py-3.5 px-3 text-slate-900 font-medium">
                        {item.nama}
                      </td>
                      <td className="py-3.5 px-3 text-center font-mono tabular-nums text-slate-900 font-medium">
                        {formatNilaiAkhir(item.nilai)}
                      </td>
                      <td className="py-3.5 pl-3 pr-5 sm:pr-6 text-center">
                        {item.kategori === '-' ? (
                          <span className="text-sm font-medium text-slate-500">
                            -
                          </span>
                        ) : (
                          <span
                            className={`inline-flex items-center justify-center px-3.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap ${getKategoriClass(
                              item.kategori
                            )}`}
                          >
                            {item.kategori}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {/* Kotak Informasi Tambahan mengikuti Tampilan 2 */}
      <section className="rounded-xl bg-sky-50/90 border border-sky-200/80 p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <div className="w-7 h-7 rounded-full bg-blue-600 text-white flex items-center justify-center shrink-0 mt-0.5">
            <Info className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1 space-y-2.5">
            <h2 className="text-base font-bold text-blue-700">Informasi</h2>
            <ul className="list-disc pl-5 space-y-2 text-xs sm:text-sm text-slate-800 leading-relaxed">
              <li>
                Hasil TKA yang ditampilkan pada halaman ini bukan Sertifikat
                Hasil Tes Kemampuan Akademik (SHTKA). SHTKA akan diterbitkan
                dalam bentuk sertifikat yang dicetak dan didistribusikan oleh
                masing-masing satuan pendidikan.
              </li>
              <li>
                Simbol (<strong>-</strong>) pada kolom nilai menunjukkan bahwa
                peserta tidak mengikuti pelaksanaan TKA pada mata pelajaran
                tersebut.
              </li>
              <li>
                Simbol (<strong>--</strong>) pada kolom nilai menunjukkan bahwa
                peserta berhasil login ke aplikasi TKA, tetapi tidak
                mengerjakan soal pada mata pelajaran tersebut.
              </li>
              <li>
                Untuk memperoleh informasi lebih lanjut mengenai hasil TKA Anda,
                silakan menghubungi pihak sekolah.
              </li>
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
};
