import React, { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Download,
  Eye,
  FileText,
  Lock,
  Printer,
  Search,
} from 'lucide-react';
import { AuthSession, FullAppData, NavSection } from '../types/pkl';
import { exportRowsToCSV, roundDisplay } from '../utils/grading';

interface RekapNilaiViewProps {
  data: FullAppData;
  session: AuthSession;
  selectedProgram: string;
  onNavigate: (
    section: NavSection,
    context?: { penempatanId?: string; docMode?: 'rekap' | 'paket' | 'massal'; tabNilai?: 'A' | 'B' | 'C' }
  ) => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

export const RekapNilaiView: React.FC<RekapNilaiViewProps> = ({
  data,
  session,
  selectedProgram,
  onNavigate,
  onNotify,
}) => {
  const [search, setSearch] = useState('');
  const [filterKelas, setFilterKelas] = useState('');
  const [filterGuru, setFilterGuru] = useState('');
  const [filterDudika, setFilterDudika] = useState('');
  const [filterPredikat, setFilterPredikat] = useState('');
  const [sortBy, setSortBy] = useState<'nama' | 'kelas' | 'akhir'>('nama');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = data.penempatans
      .map((p) => {
        const siswa = data.siswas.find((s) => s.id === p.siswa_id);
        const dudika = data.dudikas.find((d) => d.id === p.dudika_id);
        const guru = data.gurus.find((g) => g.id === p.guru_id);
        const rekap = data.rekaps.find((r) => r.penempatan_id === p.id);
        return { p, siswa, dudika, guru, rekap };
      })
      .filter(({ p, siswa, dudika, guru, rekap }) => {
        if (!siswa || !siswa.aktif) return false;
        if (selectedProgram && siswa.program_kode !== selectedProgram) return false;
        if (filterKelas && siswa.kelas !== filterKelas) return false;
        if (filterGuru && p.guru_id !== filterGuru) return false;
        if (filterDudika && p.dudika_id !== filterDudika) return false;
        if (filterPredikat === 'BELUM' && rekap?.lengkap) return false;
        if (
          filterPredikat &&
          filterPredikat !== 'BELUM' &&
          rekap?.predikat !== filterPredikat
        ) {
          return false;
        }
        if (!q) return true;
        return (
          String(siswa.nama || '').toLowerCase().includes(q) ||
          String(siswa.nisn || '').includes(q) ||
          String(siswa.kelas || '').toLowerCase().includes(q) ||
          String(dudika?.nama_tempat || '').toLowerCase().includes(q) ||
          String(guru?.nama || '').toLowerCase().includes(q)
        );
      });

    list.sort((a, b) => {
      let cmp = 0;
      if (sortBy === 'nama') {
        cmp = (a.siswa?.nama || '').localeCompare(b.siswa?.nama || '');
      } else if (sortBy === 'kelas') {
        cmp = (a.siswa?.kelas || '').localeCompare(b.siswa?.kelas || '');
      } else {
        cmp = (a.rekap?.nilai_akhir ?? -1) - (b.rekap?.nilai_akhir ?? -1);
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });

    return list;
  }, [
    data,
    selectedProgram,
    search,
    filterKelas,
    filterGuru,
    filterDudika,
    filterPredikat,
    sortBy,
    sortDir,
  ]);

  const kelasOptions = useMemo(() => {
    const s = new Set<string>();
    data.siswas.forEach((x) => {
      if (x.aktif && (!selectedProgram || x.program_kode === selectedProgram)) s.add(x.kelas);
    });
    return Array.from(s).sort();
  }, [data.siswas, selectedProgram]);

  const handleSort = (col: 'nama' | 'kelas' | 'akhir') => {
    if (sortBy === col) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortBy(col);
      setSortDir(col === 'akhir' ? 'desc' : 'asc');
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'No',
      'NISN',
      'Nama Peserta Didik',
      'Kelas',
      'Program',
      'Tempat PKL',
      'Guru Pembimbing',
      `Nilai A (${data.setting.bobot_A}%)`,
      `Nilai B (${data.setting.bobot_B}%)`,
      `Nilai C (${data.setting.bobot_C}%)`,
      'Nilai Akhir',
      'Predikat',
      'Status Kelengkapan',
    ];
    const body = rows.map(({ siswa, dudika, guru, rekap }, idx) => [
      idx + 1,
      siswa?.nisn || '',
      siswa?.nama || '',
      siswa?.kelas || '',
      siswa?.program_kode || '',
      dudika?.nama_tempat || '',
      guru?.nama || '',
      roundDisplay(rekap?.A_rata) ?? '',
      roundDisplay(rekap?.B_rata) ?? '',
      roundDisplay(rekap?.C_rata) ?? '',
      rekap?.lengkap ? (roundDisplay(rekap.nilai_akhir) ?? '') : '',
      rekap?.lengkap ? rekap.predikat : '',
      rekap?.status_kelengkapan || 'Belum ada nilai',
    ]);
    exportRowsToCSV(
      `Rekap_PKL_SMKN2_${selectedProgram || 'SEMUA'}_${data.setting.tahun_ajaran.replace('/', '-')}.csv`,
      headers,
      body
    );
    onNotify('success', `Rekap ${rows.length} siswa berhasil diekspor ke CSV/Excel.`);
  };

  const handlePrintRekapTable = () => {
    window.print();
  };

  const summary = useMemo(() => {
    const lengkap = rows.filter((r) => r.rekap?.lengkap);
    const avgAkhir = lengkap.length
      ? Math.round(
          lengkap.reduce((acc, r) => acc + (r.rekap?.nilai_akhir || 0), 0) / lengkap.length
        )
      : null;
    return { total: rows.length, lengkap: lengkap.length, avgAkhir };
  }, [rows]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 no-print">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Rekap Nilai PKL
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Rumus otomatis {data.setting.bobot_A}% × A + {data.setting.bobot_B}% × B +{' '}
            {data.setting.bobot_C}% × C ·{' '}
            <span className="font-mono tabular-nums font-medium text-slate-800">
              {summary.lengkap}/{summary.total}
            </span>{' '}
            lengkap
            {summary.avgAkhir !== null && (
              <>
                {' '}
                · Rata-rata Akhir:{' '}
                <strong className="font-mono tabular-nums text-slate-900">
                  {summary.avgAkhir}
                </strong>
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg whitespace-nowrap"
          >
            <Download className="w-4 h-4 text-emerald-700" />
            <span>Ekspor Excel / CSV</span>
          </button>
          <button
            type="button"
            onClick={handlePrintRekapTable}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg whitespace-nowrap"
          >
            <FileText className="w-4 h-4" />
            <span>Ekspor PDF Rekap</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('cetak', { docMode: 'massal' })}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F4C81] hover:bg-[#0B3B66] rounded-lg whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            <span>Cetak Raport Massal</span>
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <section className="bg-white border border-slate-200 rounded-xl p-4 no-print">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama, NISN, tempat PKL..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/25"
            />
          </div>

          <select
            value={filterKelas}
            onChange={(e) => setFilterKelas(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-700"
          >
            <option value="">Semua Kelas</option>
            {kelasOptions.map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>

          {session.user.peran === 'admin' || session.user.peran === 'kaprog' ? (
            <select
              value={filterGuru}
              onChange={(e) => setFilterGuru(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-700"
            >
              <option value="">Semua Guru Pembimbing</option>
              {data.gurus.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.nama}
                </option>
              ))}
            </select>
          ) : (
            <select
              value={filterDudika}
              onChange={(e) => setFilterDudika(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-700"
            >
              <option value="">Semua Tempat PKL</option>
              {data.dudikas.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.nama_tempat}
                </option>
              ))}
            </select>
          )}

          <select
            value={filterPredikat}
            onChange={(e) => setFilterPredikat(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-700"
          >
            <option value="">Semua Predikat / Status</option>
            <option value="A">Predikat A (Memuaskan)</option>
            <option value="B">Predikat B (Baik)</option>
            <option value="C">Predikat C (Cukup)</option>
            <option value="D">Predikat D (Kurang)</option>
            <option value="BELUM">Belum Lengkap</option>
          </select>
        </div>
      </section>

      {/* Main Rekap Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-3 py-3 w-10">No</th>
                <th className="px-3 py-3">NISN</th>
                <th className="px-3 py-3">
                  <button
                    type="button"
                    onClick={() => handleSort('nama')}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    <span>Nama</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="px-3 py-3">
                  <button
                    type="button"
                    onClick={() => handleSort('kelas')}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    <span>Kelas</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="px-3 py-3">Tempat PKL</th>
                <th className="px-3 py-3 text-right">A</th>
                <th className="px-3 py-3 text-right">B</th>
                <th className="px-3 py-3 text-right">C</th>
                <th className="px-3 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('akhir')}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    <span>Nilai Akhir</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="px-3 py-3 text-center">Predikat</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3 text-right no-print">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={12} className="px-4 py-10 text-center text-slate-500">
                    Tidak ada data rekap yang sesuai dengan filter pencarian.
                  </td>
                </tr>
              ) : (
                rows.map(({ p, siswa, dudika, rekap }, idx) => (
                  <tr key={p.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-3 py-3 font-mono tabular-nums text-slate-500">{idx + 1}</td>
                    <td className="px-3 py-3 font-mono tabular-nums text-xs text-slate-700">
                      {siswa?.nisn}
                    </td>
                    <td className="px-3 py-3 font-medium text-slate-900">
                      <div className="flex items-center gap-1.5">
                        <span>{siswa?.nama}</span>
                        {rekap?.all_locked && (
                          <span title="Semua nilai terkunci">
                            <Lock className="w-3 h-3 text-slate-400 shrink-0" />
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-slate-700 whitespace-nowrap">{siswa?.kelas}</td>
                    <td className="px-3 py-3 text-slate-700">{dudika?.nama_tempat || '—'}</td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-800">
                      {roundDisplay(rekap?.A_rata) ?? '—'}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-800">
                      {roundDisplay(rekap?.B_rata) ?? '—'}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-800">
                      {roundDisplay(rekap?.C_rata) ?? '—'}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums font-bold text-slate-900">
                      {rekap?.lengkap ? roundDisplay(rekap.nilai_akhir) : '—'}
                    </td>
                    <td className="px-3 py-3 text-center font-mono font-bold">
                      {rekap?.lengkap ? (
                        <span
                          className={
                            rekap.predikat === 'A'
                              ? 'text-emerald-700'
                              : rekap.predikat === 'B'
                                ? 'text-[#0F4C81]'
                                : rekap.predikat === 'C'
                                  ? 'text-amber-700'
                                  : 'text-red-700'
                          }
                        >
                          {rekap.predikat}
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-xs">
                      {rekap?.lengkap ? (
                        <span className="text-emerald-700 font-medium">Lengkap</span>
                      ) : (
                        <div className="flex flex-col gap-0.5">
                          <span className="text-amber-700 font-medium">
                            {rekap?.status_kelengkapan || 'Belum ada nilai'}
                          </span>
                          {session.user.peran !== 'siswa' && rekap && rekap.kurang.length > 0 && (
                            <button
                              type="button"
                              onClick={() =>
                                onNavigate('nilai', {
                                  penempatanId: p.id,
                                  tabNilai: rekap.kurang[0],
                                })
                              }
                              className="text-left text-[11px] text-[#0F4C81] hover:underline no-print"
                            >
                              Lengkapi Nilai {rekap.kurang[0]} →
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-3 text-right no-print">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            onNavigate('cetak', { penempatanId: p.id, docMode: 'rekap' })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#0F4C81] bg-sky-50 hover:bg-sky-100 rounded-md whitespace-nowrap"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Lihat Raport</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onNavigate('cetak', { penempatanId: p.id, docMode: 'paket' })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md whitespace-nowrap"
                          title="Cetak Raport + Lampiran Nilai A, B, C"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>Cetak</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
