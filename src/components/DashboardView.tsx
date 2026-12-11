import React, { useMemo } from 'react';
import {
  AlertTriangle,
  Building2,
  ChefHat,
  ClipboardCheck,
  FileText,
  Hotel,
  Palette,
  Printer,
  Scissors,
  Sparkles,
  Sprout,
  UserCheck,
  Users,
} from 'lucide-react';
import { AuthSession, FullAppData, NavSection } from '../types/pkl';
import { PROGRAM_META, roundDisplay } from '../utils/grading';

interface DashboardViewProps {
  data: FullAppData;
  session: AuthSession;
  selectedProgram: string;
  onSelectProgram: (kode: string) => void;
  onNavigate: (section: NavSection, context?: { penempatanId?: string; tabNilai?: 'A' | 'B' | 'C' }) => void;
}

const PROGRAM_ICONS: Record<string, React.FC<{ className?: string }>> = {
  KUL: ChefHat,
  BUS: Scissors,
  KEC: Sparkles,
  HOT: Hotel,
  APHP: Sprout,
  DKV: Palette,
};

export const DashboardView: React.FC<DashboardViewProps> = ({
  data,
  session,
  selectedProgram,
  onSelectProgram,
  onNavigate,
}) => {
  const role = session.user.peran;

  // Filter data based on global selectedProgram
  const scopedSiswas = useMemo(() => {
    const active = data.siswas.filter((s) => s.aktif);
    if (!selectedProgram) return active;
    return active.filter((s) => s.program_kode === selectedProgram);
  }, [data.siswas, selectedProgram]);

  const scopedPenempatans = useMemo(() => {
    const sIds = new Set(scopedSiswas.map((s) => s.id));
    return data.penempatans.filter((p) => sIds.has(p.siswa_id));
  }, [data.penempatans, scopedSiswas]);

  const scopedRekaps = useMemo(() => {
    const pIds = new Set(scopedPenempatans.map((p) => p.id));
    return data.rekaps.filter((r) => pIds.has(r.penempatan_id));
  }, [data.rekaps, scopedPenempatans]);

  const stats = useMemo(() => {
    const totalSiswa = scopedSiswas.length;
    const dudikaUsed = new Set(scopedPenempatans.map((p) => p.dudika_id)).size;
    const totalDudika = selectedProgram ? dudikaUsed : data.dudikas.filter((d) => d.aktif !== false).length;
    const totalGuru = selectedProgram
      ? data.gurus.filter((g) => g.program_kode === selectedProgram && g.aktif !== false).length
      : data.gurus.filter((g) => g.aktif !== false).length;
    const lengkapCount = scopedRekaps.filter((r) => r.lengkap).length;
    const pctLengkap = scopedPenempatans.length
      ? Math.round((lengkapCount / scopedPenempatans.length) * 100)
      : 0;
    return { totalSiswa, totalDudika, totalGuru, lengkapCount, pctLengkap };
  }, [scopedSiswas, scopedPenempatans, scopedRekaps, data.dudikas, data.gurus, selectedProgram]);

  // Progress per 6 programs
  const programProgress = useMemo(() => {
    return data.programs
      .filter((p) => p.aktif)
      .map((prog) => {
        const sis = data.siswas.filter((s) => s.aktif && s.program_kode === prog.kode);
        const sIds = new Set(sis.map((s) => s.id));
        const pens = data.penempatans.filter((p) => sIds.has(p.siswa_id));
        const pIds = new Set(pens.map((p) => p.id));
        const reks = data.rekaps.filter((r) => pIds.has(r.penempatan_id));
        const lengkap = reks.filter((r) => r.lengkap).length;
        const pct = pens.length > 0 ? Math.round((lengkap / pens.length) * 100) : 0;
        return { prog, totalSiswa: sis.length, totalPenempatan: pens.length, lengkap, pct };
      });
  }, [data]);

  // Predikat distribution
  const predikatCounts = useMemo(() => {
    const counts = { A: 0, B: 0, C: 0, D: 0 };
    scopedRekaps.forEach((r) => {
      if (r.lengkap && r.predikat && r.predikat in counts) {
        counts[r.predikat as keyof typeof counts]++;
      }
    });
    const max = Math.max(1, counts.A, counts.B, counts.C, counts.D);
    return { counts, max, total: counts.A + counts.B + counts.C + counts.D };
  }, [scopedRekaps]);

  // Warnings
  const warnings = useMemo(() => {
    const list: Array<{ label: string; detail: string; penempatanId?: string; target: NavSection }> = [];
    scopedPenempatans.forEach((p) => {
      const s = data.siswas.find((x) => x.id === p.siswa_id);
      const r = data.rekaps.find((x) => x.penempatan_id === p.id);
      if (!s) return;
      if (!p.guru_id) {
        list.push({
          label: `${s.nama} (${s.kelas})`,
          detail: 'Penempatan belum memiliki guru pembimbing',
          target: 'penempatan',
        });
      }
      if (!p.tgl_mulai || !p.tgl_selesai) {
        list.push({
          label: `${s.nama} (${s.kelas})`,
          detail: 'Tanggal mulai/selesai PKL belum diisi',
          target: 'penempatan',
        });
      }
      if (r && !r.lengkap) {
        list.push({
          label: `${s.nama} (${s.kelas})`,
          detail: r.status_kelengkapan,
          penempatanId: p.id,
          target: 'nilai',
        });
      }
    });
    const placedIds = new Set(data.penempatans.map((p) => p.siswa_id));
    scopedSiswas.forEach((s) => {
      if (!placedIds.has(s.id)) {
        list.push({
          label: `${s.nama} (${s.kelas})`,
          detail: 'Belum ditempatkan di DUDIKA',
          target: 'penempatan',
        });
      }
    });
    return list.slice(0, 10);
  }, [scopedPenempatans, scopedSiswas, data]);

  // GURU PEMBIMBING DIRECT LANDING: Siswa Bimbingan table prominently featured first
  const mentoredRows = useMemo(() => {
    return scopedPenempatans.map((p) => {
      const siswa = data.siswas.find((s) => s.id === p.siswa_id);
      const dudika = data.dudikas.find((d) => d.id === p.dudika_id);
      const rekap = data.rekaps.find((r) => r.penempatan_id === p.id);
      return { p, siswa, dudika, rekap };
    });
  }, [scopedPenempatans, data]);

  return (
    <div className="space-y-6">
      {/* First-login password recommendation banner for Guru Pembimbing */}
      {role === 'guru' && session.user.wajib_ganti && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 mt-0.5 shrink-0" />
            <div>
              <p className="text-sm font-semibold text-amber-950">
                Disarankan untuk mengganti password awal (PKL26)
              </p>
              <p className="text-xs text-amber-800 mt-0.5">
                Demi keamanan data penilaian siswa bimbingan Anda, silakan perbarui password di menu
                Profil kapan saja.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('profil')}
            className="px-3.5 py-2 text-xs font-semibold text-amber-950 bg-white border border-amber-300 rounded-lg hover:bg-amber-100 transition-colors whitespace-nowrap shrink-0 self-start sm:self-center"
          >
            Ganti Password
          </button>
        </div>
      )}

      {/* Header + active program filter indicator */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            {role === 'guru'
              ? 'Siswa Bimbingan PKL'
              : role === 'siswa'
                ? 'Ringkasan Nilai PKL Saya'
                : 'Ringkasan Pengelolaan PKL'}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {data.setting.nama_sekolah} · T.P {data.setting.tahun_ajaran} · Semester{' '}
            {data.setting.semester}
            {selectedProgram && (
              <>
                {' '}
                · Filter Program: <strong className="text-[#0F4C81]">{selectedProgram}</strong>
              </>
            )}
          </p>
        </div>
        {selectedProgram && role === 'admin' && (
          <button
            type="button"
            onClick={() => onSelectProgram('')}
            className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap self-start sm:self-auto"
          >
            Tampilkan Semua Program
          </button>
        )}
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">
              {role === 'guru' ? 'Siswa Bimbingan' : 'Peserta Didik PKL'}
            </span>
            <Users className="w-4 h-4 text-[#0F4C81]" />
          </div>
          <p className="mt-2.5 text-3xl font-bold text-slate-900 font-mono tabular-nums">
            {stats.totalSiswa}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {scopedPenempatans.length} sudah ditempatkan
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">Tempat PKL (DUDIKA)</span>
            <Building2 className="w-4 h-4 text-teal-700" />
          </div>
          <p className="mt-2.5 text-3xl font-bold text-slate-900 font-mono tabular-nums">
            {stats.totalDudika}
          </p>
          <p className="mt-1 text-xs text-slate-500">Mitra dunia kerja aktif</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">Guru Pembimbing</span>
            <UserCheck className="w-4 h-4 text-sky-700" />
          </div>
          <p className="mt-2.5 text-3xl font-bold text-slate-900 font-mono tabular-nums">
            {stats.totalGuru}
          </p>
          <p className="mt-1 text-xs text-slate-500">Pembimbing internal aktif</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">Nilai Lengkap (A, B, C)</span>
            <ClipboardCheck className="w-4 h-4 text-emerald-700" />
          </div>
          <p className="mt-2.5 text-3xl font-bold text-slate-900 font-mono tabular-nums">
            {stats.pctLengkap}%
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {stats.lengkapCount} dari {scopedPenempatans.length} penempatan
          </p>
        </div>
      </div>

      {/* GURU PEMBIMBING / INSTRUKTUR / SISWA PRIORITY TABLE */}
      {(role === 'guru' || role === 'instruktur' || role === 'siswa') && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                {role === 'guru'
                  ? 'Daftar Siswa Bimbingan Anda'
                  : role === 'instruktur'
                    ? 'Peserta PKL di DUDIKA Anda'
                    : 'Status Penilaian PKL Anda'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Pantau kelengkapan Nilai A (DUDIKA), B (Observasi), C (Presentasi), dan cetak Raport
                PKL.
              </p>
            </div>
            {role === 'guru' && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate('nilai')}
                  className="px-3.5 py-2 text-xs font-semibold text-white bg-[#0F4C81] hover:bg-[#0B3B66] rounded-lg transition-colors whitespace-nowrap"
                >
                  Input Nilai Cepat
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('cetak')}
                  className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
                >
                  Cetak Massal
                </button>
              </div>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">Siswa</th>
                  <th className="px-4 py-3">Tempat PKL</th>
                  <th className="px-3 py-3 text-right">Nilai A</th>
                  <th className="px-3 py-3 text-right">Nilai B</th>
                  <th className="px-3 py-3 text-right">Nilai C</th>
                  <th className="px-3 py-3 text-right">Akhir</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {mentoredRows.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-slate-500 text-sm">
                      Belum ada siswa yang ditempatkan untuk akun ini.
                    </td>
                  </tr>
                ) : (
                  mentoredRows.map(({ p, siswa, dudika, rekap }) => (
                    <tr key={p.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">{siswa?.nama || '—'}</div>
                        <div className="text-xs text-slate-500 font-mono tabular-nums">
                          {siswa?.nisn} · {siswa?.kelas}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-700">{dudika?.nama_tempat || '—'}</td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-800">
                        {roundDisplay(rekap?.A_rata) ?? '—'}
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-800">
                        {roundDisplay(rekap?.B_rata) ?? '—'}
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-800">
                        {roundDisplay(rekap?.C_rata) ?? '—'}
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                        {rekap?.lengkap
                          ? `${roundDisplay(rekap.nilai_akhir)} (${rekap.predikat})`
                          : '—'}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <span
                          className={
                            rekap?.lengkap
                              ? 'text-emerald-700 font-medium'
                              : 'text-amber-700 font-medium'
                          }
                        >
                          {rekap?.status_kelengkapan || 'Belum ada nilai'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {role !== 'siswa' && (
                            <button
                              type="button"
                              onClick={() =>
                                onNavigate('nilai', {
                                  penempatanId: p.id,
                                  tabNilai: role === 'instruktur' ? 'A' : rekap?.kurang[0] || 'B',
                                })
                              }
                              className="px-2.5 py-1.5 text-xs font-medium text-[#0F4C81] bg-sky-50 hover:bg-sky-100 rounded-md whitespace-nowrap"
                            >
                              Input Nilai
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onNavigate('cetak', { penempatanId: p.id })}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md whitespace-nowrap"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            <span>Raport</span>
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
      )}

      {/* 6 Program Keahlian Interactive Cards (Admin & Kaprog view) */}
      {(role === 'admin' || role === 'kaprog') && (
        <section>
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Progres 6 Program Keahlian
              </h2>
              <p className="text-xs text-slate-500">
                Klik kartu program untuk menyaring seluruh tampilan aplikasi berdasarkan program
                keahlian.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
            {programProgress
              .filter((item) => role !== 'kaprog' || item.prog.kode === session.user.program_kode)
              .map(({ prog, totalSiswa, totalPenempatan, lengkap, pct }) => {
                const Icon = PROGRAM_ICONS[prog.kode] || FileText;
                const meta = PROGRAM_META[prog.kode] || PROGRAM_META.DKV;
                const isSelected = selectedProgram === prog.kode;

                return (
                  <button
                    key={prog.kode}
                    type="button"
                    onClick={() =>
                      role === 'admin'
                        ? onSelectProgram(isSelected ? '' : prog.kode)
                        : onNavigate('rekap')
                    }
                    className={`text-left bg-white rounded-xl p-5 border transition-colors ${
                      isSelected
                        ? 'border-[#0F4C81] ring-2 ring-[#0F4C81]/20'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-xs font-mono font-semibold text-slate-500">
                          {prog.kode} · {totalSiswa} Siswa
                        </div>
                        <h3 className="mt-1 text-sm font-bold text-slate-900 truncate">
                          {prog.nama_dicetak}
                        </h3>
                        <p className="text-xs text-slate-500 truncate mt-0.5">
                          Kaprog: {prog.kaprog_nama || '—'}
                        </p>
                      </div>
                      <div className={`p-2.5 rounded-lg shrink-0 ${meta.bgSoft} ${meta.textColor}`}>
                        <Icon className="w-5 h-5" />
                      </div>
                    </div>

                    <div className="mt-4">
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <span className="text-slate-600 tabular-nums">
                          {lengkap} / {totalPenempatan} nilai lengkap
                        </span>
                        <span className="font-mono font-semibold text-slate-900 tabular-nums">
                          {pct}%
                        </span>
                      </div>
                      <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${meta.barColor}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </button>
                );
              })}
          </div>
        </section>
      )}

      {/* Lower Split: Predikat Distribution Chart + Warnings List */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Distribusi Predikat A/B/C/D */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5">
          <h2 className="text-base font-semibold text-slate-900">Distribusi Predikat PKL</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Berdasarkan {predikatCounts.total} peserta didik dengan nilai A, B, C lengkap.
          </p>

          <div className="mt-5 space-y-4">
            {(
              [
                { key: 'A', label: 'A — Memuaskan (86–100)', bar: 'bg-emerald-600' },
                { key: 'B', label: 'B — Baik (71–85)', bar: 'bg-[#0F4C81]' },
                { key: 'C', label: 'C — Cukup (56–70)', bar: 'bg-amber-500' },
                { key: 'D', label: 'D — Kurang (0–55)', bar: 'bg-red-600' },
              ] as const
            ).map((row) => {
              const count = predikatCounts.counts[row.key];
              const pct = predikatCounts.total
                ? Math.round((count / predikatCounts.total) * 100)
                : 0;
              const widthPct = Math.round((count / predikatCounts.max) * 100);
              return (
                <div key={row.key}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-medium text-slate-700">{row.label}</span>
                    <span className="font-mono tabular-nums text-slate-900 font-semibold">
                      {count} siswa ({pct}%)
                    </span>
                  </div>
                  <div className="w-full h-2.5 bg-slate-100 rounded-md overflow-hidden">
                    <div
                      className={`h-full rounded-md transition-all duration-300 ${row.bar}`}
                      style={{ width: `${count > 0 ? Math.max(6, widthPct) : 0}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Daftar Peringatan */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 flex flex-col">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Daftar Peringatan</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Siswa belum dinilai, penempatan tanpa guru, atau tanggal PKL belum lengkap.
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              {warnings.length} item
            </span>
          </div>

          <div className="mt-4 divide-y divide-slate-100 flex-1">
            {warnings.length === 0 ? (
              <div className="py-10 text-center text-sm text-emerald-700 font-medium">
                Semua data penempatan dan penilaian pada cakupan ini sudah lengkap.
              </div>
            ) : (
              warnings.map((w, idx) => (
                <div
                  key={`${w.label}-${idx}`}
                  className="py-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">{w.label}</p>
                    <p className="text-xs text-amber-700 mt-0.5">{w.detail}</p>
                  </div>
                  {role !== 'siswa' && (
                    <button
                      type="button"
                      onClick={() =>
                        onNavigate(w.target, {
                          penempatanId: w.penempatanId,
                        })
                      }
                      className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md whitespace-nowrap shrink-0"
                    >
                      Tindak Lanjuti
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
