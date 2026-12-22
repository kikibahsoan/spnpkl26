import React, { useMemo } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  ClipboardList,
  Clock,
  FileCheck2,
  RefreshCw,
  UserCheck,
  XCircle,
} from 'lucide-react';
import {
  AuthSession,
  FullAppData,
  PendaftaranKembaliRecord,
} from '../types/pkl';
import {
  DKV_RAW_RECORDS,
  SYARAT_PENDAFTARAN_KEMBALI_DKV,
} from '../data/dkvData';
import { formatDateTimeID } from '../utils/grading';

const LOCAL_BACKUP_KEY = 'smkn2_pkl_kajur_pendaftaran_kembali_v1';

function loadLocalRecord(siswaId: string): PendaftaranKembaliRecord | null {
  try {
    const raw = localStorage.getItem(LOCAL_BACKUP_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, PendaftaranKembaliRecord>;
    return parsed && parsed[siswaId] ? parsed[siswaId] : null;
  } catch {
    return null;
  }
}

interface SiswaStatusViewProps {
  data: FullAppData & { pendaftaranKembali?: PendaftaranKembaliRecord[] };
  session: AuthSession;
  loading: boolean;
  onRefresh: () => void;
}

export const SiswaStatusView: React.FC<SiswaStatusViewProps> = ({
  data,
  session,
  loading,
  onRefresh,
}) => {
  const siswaId = session.user.siswa_id || session.user.id;

  const info = useMemo(() => {
    const siswa =
      data.siswas.find((s) => s.id === siswaId || s.nisn === session.user.username) ||
      null;
    const pen = siswa
      ? data.penempatans.find((p) => p.siswa_id === siswa.id) || null
      : null;
    const dudika = pen
      ? data.dudikas.find((d) => d.id === pen.dudika_id) || null
      : null;
    const guru = pen
      ? data.gurus.find((g) => g.id === pen.guru_id) || null
      : null;
    const rekap = pen
      ? data.rekaps.find((r) => r.penempatan_id === pen.id) || null
      : null;

    const rawFallback = DKV_RAW_RECORDS.find(
      (r) =>
        r.nama.trim().toUpperCase() ===
        (siswa?.nama || session.user.nama).trim().toUpperCase()
    );

    const serverRec =
      (data.pendaftaranKembali || []).find(
        (r) => r.siswa_id === (siswa?.id || siswaId)
      ) || null;
    const localRec = loadLocalRecord(siswa?.id || siswaId);
    const pkRec = serverRec || localRec;

    const nilaiLengkap = rekap ? Boolean(rekap.lengkap) : false;

    const checks = SYARAT_PENDAFTARAN_KEMBALI_DKV.map((item) => ({
      ...item,
      terpenuhi: pkRec ? Boolean(pkRec[item.key]) : false,
    }));
    const metCount = checks.filter((c) => c.terpenuhi).length;
    const missingItems = checks.filter((c) => !c.terpenuhi);

    // Bisa Menerima Raport jika Laporan, Jurnal, dan e-Raport sudah terpenuhi
    const laporanOk = Boolean(pkRec?.laporan_lengkap);
    const jurnalOk = Boolean(pkRec?.jurnal_lengkap);
    const eraportOk = Boolean(pkRec?.nilai_eraport_masuk);
    const bisaTerimaRaport = laporanOk && jurnalOk && eraportOk;
    const kurangRaport: string[] = [];
    if (!laporanOk) kurangRaport.push('Laporan');
    if (!jurnalOk) kurangRaport.push('Jurnal');
    if (!eraportOk) kurangRaport.push('e-Raport');

    const statusPK: 'LULUS' | 'BELUM_LENGKAP' | 'BELUM_DIPERIKSA' = pkRec
      ? pkRec.status
      : 'BELUM_DIPERIKSA';

    return {
      nama: siswa?.nama || session.user.nama,
      nisn: siswa?.nisn || session.user.username,
      kelas: siswa?.kelas || rawFallback?.kelas || 'XII DKV',
      guruNama: guru?.nama || rawFallback?.pembimbing || 'Belum ditentukan',
      dudiNama: dudika?.nama_tempat || rawFallback?.dudi || 'Belum ditentukan',
      instrukturNama: dudika?.instruktur_nama || rawFallback?.pembimbing_dudi || '',
      proyek: pen?.proyek || rawFallback?.proyek || '',
      nilaiLengkap,
      bisaTerimaRaport,
      kurangRaport,
      pkRec,
      checks,
      metCount,
      missingItems,
      statusPK,
    };
  }, [data, session.user.nama, session.user.username, siswaId]);

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <span className="text-xs font-semibold text-[#0F4C81]">
            Portal Peserta Didik · Desain Komunikasi Visual (DKV)
          </span>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight mt-0.5">
            Status Penilaian Pendaftaran Kembali
          </h1>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Perbarui Status</span>
        </button>
      </div>

      {/* Status Pengambilan Raport (Laporan + Jurnal + e-Raport) */}
      <section
        className={`rounded-xl border p-4 sm:p-5 flex items-start gap-3.5 ${
          info.bisaTerimaRaport
            ? 'bg-emerald-50 border-emerald-300'
            : 'bg-slate-50 border-slate-200'
        }`}
      >
        <div
          className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
            info.bisaTerimaRaport
              ? 'bg-emerald-600 text-white'
              : 'bg-slate-200 text-slate-600'
          }`}
        >
          <FileCheck2 className="w-5 h-5" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Status Penerimaan Raport PKL
          </div>
          {info.bisaTerimaRaport ? (
            <>
              <div className="text-lg font-bold text-emerald-900 mt-0.5">
                Bisa Menerima Raport
              </div>
              <p className="text-xs text-emerald-800 mt-1">
                Persyaratan <strong>Laporan</strong>, <strong>Jurnal</strong>, dan{' '}
                <strong>Nilai e-Raport</strong> sudah terpenuhi.
              </p>
            </>
          ) : (
            <>
              <div className="text-base font-bold text-slate-900 mt-0.5">
                Belum Bisa Menerima Raport
              </div>
              <p className="text-xs text-slate-600 mt-1">
                Masih menunggu pemenuhan: <strong>{info.kurangRaport.join(', ')}</strong>.
              </p>
            </>
          )}
        </div>
      </section>

      {/* Identitas Siswa + Guru Pembimbing + DUDI */}
      <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-lg font-bold text-slate-900">{info.nama}</h2>
            <p className="text-xs text-slate-600 font-mono mt-0.5">
              NISN: {info.nisn} · {info.kelas} · Program Keahlian DKV
            </p>
          </div>
          <div>
            {info.statusPK === 'LULUS' ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-emerald-100 text-emerald-800 rounded-lg">
                <CheckCircle2 className="w-4 h-4" />
                Memenuhi Semua Syarat (6/6)
              </span>
            ) : info.statusPK === 'BELUM_LENGKAP' ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-amber-100 text-amber-900 rounded-lg">
                <Clock className="w-4 h-4" />
                Belum Memenuhi Syarat ({info.metCount}/6)
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-slate-100 text-slate-700 rounded-lg">
                <Clock className="w-4 h-4" />
                Belum Diperiksa Kajur
              </span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 mb-1">
              <UserCheck className="w-3.5 h-3.5 text-[#0F4C81]" />
              <span>Guru Pembimbing</span>
            </div>
            <div className="font-bold text-slate-900">{info.guruNama}</div>
          </div>

          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 mb-1">
              <Building2 className="w-3.5 h-3.5 text-[#0F4C81]" />
              <span>Tempat PKL (DUDI)</span>
            </div>
            <div className="font-bold text-slate-900">{info.dudiNama}</div>
            {info.instrukturNama && (
              <div className="text-xs text-slate-600 mt-0.5">
                Instruktur: {info.instrukturNama}
              </div>
            )}
          </div>
        </div>

        {/* Status Nilai Raport (TANPA angka nilai, hanya Sudah Lengkap / Belum Lengkap) */}
        <div
          className={`p-4 rounded-lg border flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
            info.nilaiLengkap
              ? 'bg-emerald-50 border-emerald-200'
              : 'bg-amber-50 border-amber-200'
          }`}
        >
          <div>
            <div className="text-xs font-semibold text-slate-600">
              Status Kelengkapan Nilai Raport PKL
            </div>
            <div
              className={`text-sm font-bold mt-0.5 ${
                info.nilaiLengkap ? 'text-emerald-900' : 'text-amber-950'
              }`}
            >
              {info.nilaiLengkap ? 'Sudah Lengkap' : 'Belum Lengkap'}
            </div>
            {!info.nilaiLengkap && (
              <p className="text-xs text-amber-800 mt-0.5">
                Silakan berkomunikasi dengan Guru Pembimbing ({info.guruNama}) terkait kelengkapan
                input nilai PKL.
              </p>
            )}
          </div>
          {info.nilaiLengkap ? (
            <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
          ) : (
            <Clock className="w-6 h-6 text-amber-600 shrink-0" />
          )}
        </div>
      </section>

      {/* Catatan Pengingat Otomatis jika ada syarat dari 6 Hal Wajib yang belum terpenuhi */}
      {info.missingItems.length > 0 && (
        <section className="bg-amber-50 border border-amber-300 rounded-xl p-4 sm:p-5 space-y-2.5">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-amber-950">
                Catatan Pengingat ({info.missingItems.length} Syarat Belum Terpenuhi)
              </h3>
              <p className="text-xs text-amber-900 mt-0.5 leading-relaxed">
                {info.statusPK === 'BELUM_DIPERIKSA'
                  ? 'Data pemeriksaan belum diinput Ketua Jurusan. Pastikan 6 hal wajib Pendaftaran Kembali Kelas XII DKV berikut sudah dipenuhi saat verifikasi:'
                  : 'Mohon segera melengkapi hal wajib Pendaftaran Kembali Kelas XII DKV berikut:'}
              </p>
            </div>
          </div>
          <ul className="space-y-1.5 pl-7 text-xs text-amber-950">
            {info.missingItems.map((item) => (
              <li key={item.key} className="leading-relaxed">
                <span className="font-bold">
                  {item.no}. {item.title}:
                </span>{' '}
                <span>{item.detail}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Checklist 6 Hal Wajib Dipenuhi */}
      <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ClipboardList className="w-4 h-4 text-[#0F4C81]" />
            <h3 className="text-sm font-bold text-slate-900">
              Rincian 6 Syarat Wajib Pendaftaran Kembali
            </h3>
          </div>
          <span className="text-xs font-bold text-slate-700 tabular-nums shrink-0">
            {info.metCount}/6 Terpenuhi
          </span>
        </div>

        <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
          {info.checks.map((item) => (
            <div
              key={item.key}
              className={`p-3.5 flex items-start justify-between gap-3 ${
                item.terpenuhi ? 'bg-emerald-50/40' : 'bg-white'
              }`}
            >
              <div className="flex items-start gap-3 min-w-0">
                <span
                  className={`w-6 h-6 rounded-md text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 ${
                    item.terpenuhi
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {item.no}
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900">{item.title}</div>
                  <div className="text-xs text-slate-600 mt-0.5">{item.detail}</div>
                </div>
              </div>

              <div className="shrink-0">
                {item.terpenuhi ? (
                  <span className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold bg-emerald-100 text-emerald-800 rounded">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Terpenuhi
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold bg-slate-100 text-slate-600 rounded">
                    <XCircle className="w-3.5 h-3.5" />
                    Belum
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>

        {info.pkRec?.catatan && (
          <div className="p-3.5 rounded-lg bg-sky-50 border border-sky-200 text-xs text-sky-950">
            <div className="font-bold mb-0.5">Catatan Ketua Jurusan DKV:</div>
            <div>{info.pkRec.catatan}</div>
          </div>
        )}

        {info.pkRec?.tgl_penilaian && (
          <p className="text-[11px] text-slate-500">
            Terakhir diperbarui oleh {info.pkRec.penilai || 'Ketua Jurusan DKV'} pada{' '}
            {formatDateTimeID(info.pkRec.tgl_penilaian)}.
          </p>
        )}
      </section>
    </div>
  );
};

