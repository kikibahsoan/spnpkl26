import React, { useEffect, useState } from 'react';
import {
  Archive,
  Check,
  Code2,
  Copy,
  Database,
  Download,
  History,
  Loader2,
  Save,
  Settings,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { AuthSession, FullAppData, SchoolSetting } from '../types/pkl';
import {
  callApi,
  DEFAULT_GAS_URL,
  getGasUrl,
  isGasConnected,
  setGasUrl,
  testGasConnection,
} from '../services/api';
import { CODE_GS_SOURCE } from '../data/codeGsSource';
import { syncDkvDataToBackend } from '../services/syncDkv';
import { formatDateTimeID } from '../utils/grading';
import { ConfirmDialog } from './FeedbackUI';
import { LogoProvinsi, LogoSekolah } from './SchoolEmblems';

interface PengaturanViewProps {
  data: FullAppData;
  session: AuthSession;
  onDataUpdated: (next: FullAppData) => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

export const PengaturanView: React.FC<PengaturanViewProps> = ({
  data,
  session,
  onDataUpdated,
  onNotify,
}) => {
  const [tab, setTab] = useState<'sekolah' | 'gas' | 'data' | 'log' | 'arsip'>('sekolah');
  const [form, setForm] = useState<SchoolSetting>(data.setting);
  const [saving, setSaving] = useState(false);
  const [dkvProgress, setDkvProgress] = useState('');

  // GAS Config
  const [gasUrlInput, setGasUrlInput] = useState(getGasUrl());
  const [testingGas, setTestingGas] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [showCodePreview, setShowCodePreview] = useState(false);

  // Log search
  const [logSearch, setLogSearch] = useState('');

  // Archive 2-step confirmation
  const [archiveYearNew, setArchiveYearNew] = useState('2027/2028');
  const [archiveSemNew, setArchiveSemNew] = useState('Ganjil');
  const [archiveStep1Checked, setArchiveStep1Checked] = useState(false);
  const [archiveConfirmText, setArchiveConfirmText] = useState('');

  // Confirm modal
  const [confirmAction, setConfirmAction] = useState<{
    open: boolean;
    title: string;
    message: string;
    danger?: boolean;
    onRun?: () => Promise<void>;
  }>({ open: false, title: '', message: '' });

  useEffect(() => {
    setForm(data.setting);
  }, [data.setting]);

  const totalBobot = Number(form.bobot_A || 0) + Number(form.bobot_B || 0) + Number(form.bobot_C || 0);

  const handleSaveSetting = async (e: React.FormEvent) => {
    e.preventDefault();
    if (totalBobot !== 100) {
      onNotify('error', `Total bobot A + B + C harus tepat 100% (saat ini ${totalBobot}%).`);
      return;
    }
    setSaving(true);
    const res = await callApi<FullAppData>(
      'saveSetting',
      form as unknown as Record<string, unknown>,
      session.token
    );
    setSaving(false);
    if (!res.ok) {
      onNotify('error', res.message || 'Gagal menyimpan pengaturan.');
      return;
    }
    if (res.data) onDataUpdated(res.data);
    onNotify('success', 'Pengaturan sekolah & penilaian berhasil disimpan.');
  };

  const handleSaveGasUrl = async () => {
    setTestingGas(true);
    const targetUrl = gasUrlInput.trim() || DEFAULT_GAS_URL;
    const test = await testGasConnection(targetUrl);
    setTestingGas(false);
    if (!test.ok) {
      onNotify('error', test.message || 'Gagal menguji URL Google Apps Script.');
      return;
    }
    setGasUrl(targetUrl);
    setGasUrlInput(targetUrl);
    onNotify('success', 'Berhasil terhubung ke Google Apps Script Web App!');
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(CODE_GS_SOURCE);
      setCopiedCode(true);
      onNotify('success', 'Kode Code.gs disalin ke clipboard.');
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      onNotify('error', 'Gagal menyalin otomatis. Gunakan tombol Unduh Code.gs.');
    }
  };

  const handleDownloadCode = () => {
    const blob = new Blob([CODE_GS_SOURCE], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Code.gs';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleSeedDkv = async () => {
    setSaving(true);
    setDkvProgress('Memulai sinkronisasi data PKL DKV...');
    const res = await syncDkvDataToBackend(data, session.token, (msg) => setDkvProgress(msg));
    setSaving(false);
    setDkvProgress('');
    if (!res.ok) {
      onNotify('error', res.message);
      return;
    }
    if (res.data) onDataUpdated(res.data);
    onNotify('success', res.message);
  };

  const handleSeedSample = async () => {
    setSaving(true);
    const res = await callApi<FullAppData>('seedSampleData', {}, session.token);
    setSaving(false);
    if (!res.ok) {
      onNotify('error', res.message || 'Gagal mengisi data contoh.');
      return;
    }
    if (res.data) onDataUpdated(res.data);
    onNotify('success', res.message || 'Data contoh berhasil ditambahkan.');
  };

  const handleClearSample = () => {
    setConfirmAction({
      open: true,
      title: 'Hapus Semua Data Contoh',
      message:
        'Hapus seluruh siswa contoh, DUDIKA contoh, penempatan contoh, dan nilai contohnya? Data asli yang Anda tambahkan sendiri tidak akan terhapus.',
      danger: true,
      onRun: async () => {
        setSaving(true);
        const res = await callApi<FullAppData>('clearSampleData', {}, session.token);
        setSaving(false);
        if (!res.ok) {
          onNotify('error', res.message || 'Gagal menghapus data contoh.');
          return;
        }
        if (res.data) onDataUpdated(res.data);
        onNotify('success', res.message || 'Data contoh dihapus.');
      },
    });
  };

  const handleBackup = async () => {
    setSaving(true);
    const res = await callApi<{ url?: string; name?: string; json?: string; filename?: string }>(
      'backupSpreadsheet',
      {},
      session.token
    );
    setSaving(false);
    if (!res.ok) {
      onNotify('error', res.message || 'Gagal membuat cadangan data.');
      return;
    }
    if (res.data?.json) {
      const blob = new Blob([res.data.json], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = res.data.filename || 'BACKUP_DB_PKL_SMKN2.json';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }
    onNotify(
      'success',
      res.data?.url
        ? `Salinan Spreadsheet dibuat di Google Drive: ${res.data.name}`
        : 'Berkas cadangan JSON seluruh data berhasil diunduh.'
    );
  };

  const handleArchiveYear = async () => {
    if (!archiveStep1Checked || archiveConfirmText.trim().toUpperCase() !== 'ARSIPKAN') {
      onNotify('error', 'Selesaikan konfirmasi dua langkah terlebih dahulu.');
      return;
    }
    setSaving(true);
    const res = await callApi<FullAppData>(
      'archiveYear',
      {
        tahun_ajaran_lama: data.setting.tahun_ajaran,
        tahun_ajaran_baru: archiveYearNew,
        semester_baru: archiveSemNew,
      },
      session.token
    );
    setSaving(false);
    if (!res.ok) {
      onNotify('error', res.message || 'Gagal mengarsipkan tahun ajaran.');
      return;
    }
    if (res.data) onDataUpdated(res.data);
    setArchiveStep1Checked(false);
    setArchiveConfirmText('');
    onNotify('success', res.message || 'Tahun ajaran berhasil diarsipkan.');
  };

  const filteredLogs = data.logs.filter((l) => {
    const q = logSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      l.user.toLowerCase().includes(q) ||
      l.aksi.toLowerCase().includes(q) ||
      l.target.toLowerCase().includes(q) ||
      l.keterangan.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Pengaturan Sistem (Admin)</h1>
        <p className="text-sm text-slate-600 mt-1">
          Kelola kop surat, bobot penilaian, koneksi Google Spreadsheet (Code.gs), data contoh,
          cadangan, log aktivitas, dan tutup tahun ajaran.
        </p>
      </div>

      {/* Sub-tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
        {(
          [
            { id: 'sekolah', label: 'Sekolah & Penilaian', icon: Settings },
            { id: 'gas', label: 'Google Spreadsheet & Code.gs', icon: Code2 },
            { id: 'data', label: 'Data Contoh & Cadangan', icon: Database },
            { id: 'log', label: 'Log Aktivitas', icon: History },
            { id: 'arsip', label: 'Tutup Tahun Ajaran', icon: Archive },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === item.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* ==================== TAB 1: SEKOLAH & PENILAIAN ==================== */}
      {tab === 'sekolah' && (
        <form onSubmit={handleSaveSetting} className="space-y-6">
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h2 className="text-base font-semibold text-slate-900">Identitas Sekolah &amp; Kop Surat</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Pemerintah</label>
                <input
                  type="text"
                  value={form.pemerintah}
                  onChange={(e) => setForm({ ...form, pemerintah: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Dinas</label>
                <input
                  type="text"
                  value={form.dinas}
                  onChange={(e) => setForm({ ...form, dinas: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Sekolah</label>
                <input
                  type="text"
                  value={form.nama_sekolah}
                  onChange={(e) => setForm({ ...form, nama_sekolah: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Email / Posel</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Alamat Sekolah</label>
                <input
                  type="text"
                  value={form.alamat}
                  onChange={(e) => setForm({ ...form, alamat: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Kota (Kop)</label>
                <input
                  type="text"
                  value={form.kota}
                  onChange={(e) => setForm({ ...form, kota: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Kota Tanda Tangan
                </label>
                <input
                  type="text"
                  value={form.kota_ttd}
                  onChange={(e) => setForm({ ...form, kota_ttd: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            {/* Logo URLs with live preview */}
            <div className="pt-4 border-t border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="flex items-start gap-3">
                <LogoSekolah url={form.logo_sekolah_url} size={48} />
                <div className="flex-1">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    URL Logo Sekolah (opsional)
                  </label>
                  <input
                    type="url"
                    value={form.logo_sekolah_url}
                    onChange={(e) => setForm({ ...form, logo_sekolah_url: e.target.value })}
                    placeholder="Kosongkan untuk logo bawaan"
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <div className="flex items-start gap-3">
                <LogoProvinsi url={form.logo_provinsi_url} size={48} />
                <div className="flex-1">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    URL Lambang Provinsi Gorontalo (opsional)
                  </label>
                  <input
                    type="url"
                    value={form.logo_provinsi_url}
                    onChange={(e) => setForm({ ...form, logo_provinsi_url: e.target.value })}
                    placeholder="Kosongkan untuk lambang bawaan"
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Periode, Bobot & Hak Akses */}
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <h2 className="text-base font-semibold text-slate-900">
              Periode, Bobot Penilaian &amp; Opsi Peran
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Tahun Pelajaran</label>
                <input
                  type="text"
                  value={form.tahun_ajaran}
                  onChange={(e) => setForm({ ...form, tahun_ajaran: e.target.value })}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Semester</label>
                <select
                  value={form.semester}
                  onChange={(e) => setForm({ ...form, semester: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="Ganjil">Ganjil</option>
                  <option value="Genap">Genap</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Bulan-Tahun Cetak
                </label>
                <input
                  type="text"
                  value={form.tanggal_cetak}
                  onChange={(e) => setForm({ ...form, tanggal_cetak: e.target.value })}
                  placeholder="Desember 2026"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Password Awal Guru
                </label>
                <input
                  type="text"
                  value={form.password_awal_guru}
                  onChange={(e) => setForm({ ...form, password_awal_guru: e.target.value })}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 items-end">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Bobot A — DUDIKA (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={form.bobot_A}
                  onChange={(e) => setForm({ ...form, bobot_A: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Bobot B — Observasi (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={form.bobot_B}
                  onChange={(e) => setForm({ ...form, bobot_B: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Bobot C — Presentasi (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={form.bobot_C}
                  onChange={(e) => setForm({ ...form, bobot_C: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
                />
              </div>
              <div className="pb-2 text-xs font-mono font-semibold">
                Total:{' '}
                <span className={totalBobot === 100 ? 'text-emerald-700' : 'text-red-600'}>
                  {totalBobot}% {totalBobot === 100 ? '(Valid)' : '(Harus 100%)'}
                </span>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 space-y-2.5">
              <label className="flex items-center gap-2.5 text-sm text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.instruktur_login_aktif}
                  onChange={(e) => setForm({ ...form, instruktur_login_aktif: e.target.checked })}
                  className="rounded border-slate-300 text-[#0F4C81]"
                />
                <span>
                  Aktifkan Login Instruktur DUDIKA (jika nonaktif, Guru Pembimbing menginput Nilai A
                  dari lembar DUDIKA)
                </span>
              </label>
              <label className="flex items-center gap-2.5 text-sm text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.siswa_login_aktif}
                  onChange={(e) => setForm({ ...form, siswa_login_aktif: e.target.checked })}
                  className="rounded border-slate-300 text-[#0F4C81]"
                />
                <span>Aktifkan Login Peserta Didik via NISN (hanya lihat status nilai &amp; rekap)</span>
              </label>
              <label className="flex items-center gap-2.5 text-sm text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.kaprog_bisa_edit}
                  onChange={(e) => setForm({ ...form, kaprog_bisa_edit: e.target.checked })}
                  className="rounded border-slate-300 text-[#0F4C81]"
                />
                <span>Izinkan Ketua Program Keahlian (Kaprog) mengubah nilai di programnya</span>
              </label>
            </div>
          </section>

          {/* Template Deskripsi Otomatis */}
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Template Deskripsi Otomatis per Predikat
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Gunakan placeholder <span className="font-mono">{'{elemen}'}</span> yang otomatis
                diganti nama elemen penilaian.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {(
                [
                  ['template_desk_A', 'Predikat A (86–100 · Memuaskan)'],
                  ['template_desk_B', 'Predikat B (71–85 · Baik)'],
                  ['template_desk_C', 'Predikat C (56–70 · Cukup)'],
                  ['template_desk_D', 'Predikat D (0–55 · Kurang)'],
                ] as const
              ).map(([key, label]) => (
                <div key={key}>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{label}</label>
                  <input
                    type="text"
                    value={form[key]}
                    onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              ))}
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={saving || totalBobot !== 100}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0F4C81] hover:bg-[#0B3B66] rounded-lg disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                <span>Simpan Semua Pengaturan</span>
              </button>
            </div>
          </section>
        </form>
      )}

      {/* ==================== TAB 2: GOOGLE SPREADSHEET & CODE.GS ==================== */}
      {tab === 'gas' && (
        <div className="space-y-6">
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  URL Web App Google Apps Script
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Status saat ini:{' '}
                  <strong className={isGasConnected() ? 'text-emerald-700' : 'text-amber-700'}>
                    {isGasConnected()
                      ? 'Terhubung ke Google Spreadsheet'
                      : 'Mode Uji Coba Lokal (belum terhubung ke Spreadsheet)'}
                  </strong>
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="url"
                value={gasUrlInput}
                onChange={(e) => setGasUrlInput(e.target.value)}
                placeholder="https://script.google.com/macros/s/AKfycb.../exec"
                className="flex-1 px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-lg"
              />
              <button
                type="button"
                disabled={testingGas}
                onClick={handleSaveGasUrl}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#0F4C81] hover:bg-[#0B3B66] rounded-lg whitespace-nowrap disabled:opacity-60"
              >
                {testingGas && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{gasUrlInput.trim() ? 'Simpan & Uji Koneksi' : 'Reset ke URL Sekolah'}</span>
              </button>
            </div>
          </section>

          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Panduan Pemasangan Google Spreadsheet &amp; Kode Backend (Code.gs)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Berisi fungsi <span className="font-mono">setupSpreadsheet()</span> otomatis untuk
                  13 sheet, SHA-256 + salt, <span className="font-mono">LockService</span>, dan
                  seluruh aksi API.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg"
                >
                  {copiedCode ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                  <span>{copiedCode ? 'Disalin' : 'Salin Code.gs'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadCode}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F4C81] hover:bg-[#0B3B66] rounded-lg"
                >
                  <Download className="w-4 h-4" />
                  <span>Unduh Code.gs</span>
                </button>
              </div>
            </div>

            <ol className="list-decimal list-inside space-y-2 text-sm text-slate-700 leading-relaxed">
              <li>
                Buat Google Spreadsheet baru di Google Drive dan beri nama{' '}
                <strong className="font-mono">DB_PKL_SMKN2_GORONTALO</strong>.
              </li>
              <li>
                Klik menu <strong>Ekstensi → Apps Script</strong>. Hapus seluruh isi berkas{' '}
                <span className="font-mono">Code.gs</span> bawaan, lalu tempel kode di bawah ini dan
                simpan.
              </li>
              <li>
                Pada toolbar atas Apps Script, pilih fungsi{' '}
                <strong className="font-mono">setupSpreadsheet</strong> lalu klik{' '}
                <strong>Jalankan (Run)</strong>. Berikan izin akses Spreadsheet &amp; Drive ketika
                diminta. Seluruh 13 sheet (<span className="font-mono">SETTING</span> s.d.{' '}
                <span className="font-mono">LOG</span>) beserta akun Admin pertama (
                <span className="font-mono">admin / admin123</span>) akan dibuat otomatis.
              </li>
              <li>
                Klik <strong>Terapkan (Deploy) → Deployment baru → Jenis: Aplikasi web</strong>.
                Atur <em>Jalankan sebagai</em> = <strong>Saya (Me)</strong> dan{' '}
                <em>Yang memiliki akses</em> = <strong>Siapa saja (Anyone)</strong>, lalu klik{' '}
                <strong>Terapkan</strong>.
              </li>
              <li>
                Salin <strong>URL Aplikasi web</strong> (berakhiran <span className="font-mono">/exec</span>
                ), tempel pada kolom di atas, lalu klik <strong>Simpan &amp; Uji Koneksi</strong>.
              </li>
            </ol>

            <div className="pt-2">
              <button
                type="button"
                onClick={() => setShowCodePreview((v) => !v)}
                className="text-xs font-semibold text-[#0F4C81] hover:underline"
              >
                {showCodePreview ? 'Sembunyikan Pratinjau Kode Code.gs' : 'Lihat Isi Lengkap Code.gs'}
              </button>
              {showCodePreview && (
                <pre className="mt-3 p-4 bg-slate-900 text-slate-100 rounded-lg text-xs font-mono overflow-x-auto max-h-96">
                  {CODE_GS_SOURCE}
                </pre>
              )}
            </div>
          </section>
        </div>
      )}

      {/* ==================== TAB 3: DATA CONTOH & CADANGAN ==================== */}
      {tab === 'data' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Database className="w-5 h-5 text-blue-700" />
              <h2 className="text-base font-semibold text-slate-900">Data Khusus DKV (72 Siswa)</h2>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed">
              Memuat seluruh data resmi PKL Program Keahlian <strong>Desain Komunikasi Visual</strong>{' '}
              (72 siswa XII DKV 1 &amp; XII DKV 2, 14 guru pembimbing DKV, 22 DUDIKA percetakan &amp;
              media, wilayah Kota/Limboto/Bone Bolango, proyek, serta catatan DO).
            </p>
            <button
              type="button"
              disabled={saving}
              onClick={handleSeedDkv}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-[#0F4C81] hover:bg-[#0B3B66] rounded-lg disabled:opacity-60"
            >
              {saving && dkvProgress ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Database className="w-4 h-4" />
              )}
              <span>{dkvProgress ? 'Menyinkronkan...' : 'Muat / Sinkronkan Data DKV'}</span>
            </button>
            {dkvProgress && <p className="text-xs text-[#0F4C81] font-medium">{dkvProgress}</p>}
          </section>

          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-[#0F4C81]" />
              <h2 className="text-base font-semibold text-slate-900">Data Contoh (Untuk Uji Coba)</h2>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed">
              Isi data contoh sesuai spesifikasi SMK Negeri 2 Gorontalo: kelas XII APHP 2 + 2 siswa
              masing-masing untuk Kuliner, Busana, Kecantikan, Perhotelan, dan DKV; DUDIKA{' '}
              <strong>Khass Umi Bakery</strong> (Instruktur: <strong>Yoce Pateda, SE</strong>); Guru
              Pembimbing <strong>Nikma Yahya, S.Pd</strong>; periode 13 Juli 2026 s.d. 4 Desember
              2026; serta nilai contoh 70–95.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                disabled={saving}
                onClick={handleSeedSample}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-[#0F4C81] hover:bg-[#0B3B66] rounded-lg disabled:opacity-60"
              >
                <Sparkles className="w-4 h-4" />
                <span>Isi Data Contoh</span>
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleClearSample}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg disabled:opacity-60"
              >
                <Trash2 className="w-4 h-4" />
                <span>Hapus Data Contoh</span>
              </button>
            </div>
          </section>

          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Download className="w-5 h-5 text-emerald-700" />
              <h2 className="text-base font-semibold text-slate-900">Cadangan Data (Backup)</h2>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed">
              {isGasConnected()
                ? 'Membuat salinan penuh Google Spreadsheet DB_PKL_SMKN2_GORONTALO ke Google Drive dengan cap waktu otomatis.'
                : 'Mengunduh berkas cadangan JSON lengkap berisi seluruh pengaturan, siswa, guru, DUDIKA, penempatan, nilai A/B/C, dan log.'}
            </p>
            <button
              type="button"
              disabled={saving}
              onClick={handleBackup}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg disabled:opacity-60"
            >
              <Download className="w-4 h-4" />
              <span>
                {isGasConnected()
                  ? 'Salin Spreadsheet ke Drive (Backup)'
                  : 'Unduh Cadangan Lengkap (JSON)'}
              </span>
            </button>
          </section>
        </div>
      )}

      {/* ==================== TAB 4: LOG AKTIVITAS ==================== */}
      {tab === 'log' && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Riwayat Perubahan Nilai &amp; Aktivitas (Sheet LOG)
              </h2>
              <p className="text-xs text-slate-500">
                Mencatat siapa, kapan, dan perubahan nilai (nilai lama → nilai baru).
              </p>
            </div>
            <input
              type="text"
              value={logSearch}
              onChange={(e) => setLogSearch(e.target.value)}
              placeholder="Saring log..."
              className="px-3 py-1.5 text-sm border border-slate-300 rounded-lg w-full sm:w-64"
            />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">Waktu</th>
                  <th className="px-4 py-3">Pengguna</th>
                  <th className="px-4 py-3">Aksi</th>
                  <th className="px-4 py-3">Target</th>
                  <th className="px-4 py-3">Keterangan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredLogs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                      Belum ada catatan aktivitas.
                    </td>
                  </tr>
                ) : (
                  filteredLogs.map((l) => (
                    <tr key={l.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-2.5 text-xs font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {formatDateTimeID(l.waktu)}
                      </td>
                      <td className="px-4 py-2.5 font-medium text-slate-900">{l.user}</td>
                      <td className="px-4 py-2.5 font-mono text-xs text-[#0F4C81]">{l.aksi}</td>
                      <td className="px-4 py-2.5 text-slate-800">{l.target}</td>
                      <td className="px-4 py-2.5 text-xs text-slate-600">{l.keterangan}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* ==================== TAB 5: TUTUP TAHUN AJARAN ==================== */}
      {tab === 'arsip' && (
        <section className="bg-white border border-red-200 rounded-xl p-6 max-w-2xl space-y-5">
          <div>
            <h2 className="text-base font-bold text-red-900">
              Tutup Tahun Ajaran &amp; Arsipkan Periode {data.setting.tahun_ajaran} (
              {data.setting.semester})
            </h2>
            <p className="text-sm text-slate-600 mt-1 leading-relaxed">
              Tindakan ini akan menyalin seluruh data penempatan dan nilai (A, B, C, Rekap) ke arsip,
              lalu mengosongkan tabel penempatan &amp; nilai agar siap digunakan pada periode ajaran
              baru. Data Master (Guru, DUDIKA, Program, TP) tetap dipertahankan.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Tahun Pelajaran Baru
              </label>
              <input
                type="text"
                value={archiveYearNew}
                onChange={(e) => setArchiveYearNew(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Semester Baru
              </label>
              <select
                value={archiveSemNew}
                onChange={(e) => setArchiveSemNew(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="Ganjil">Ganjil</option>
                <option value="Genap">Genap</option>
              </select>
            </div>
          </div>

          <div className="p-4 bg-red-50 border border-red-200 rounded-lg space-y-3">
            <label className="flex items-start gap-2.5 text-xs text-red-900 cursor-pointer">
              <input
                type="checkbox"
                checked={archiveStep1Checked}
                onChange={(e) => setArchiveStep1Checked(e.target.checked)}
                className="mt-0.5 rounded border-red-300 text-red-600"
              />
              <span>
                <strong>Langkah 1:</strong> Saya sudah mencadangkan (backup) dan mencetak seluruh
                Raport PKL untuk periode {data.setting.tahun_ajaran}.
              </span>
            </label>

            <div>
              <label className="block text-xs font-semibold text-red-900 mb-1">
                Langkah 2: Ketik kata <span className="font-mono">ARSIPKAN</span> untuk melanjutkan
              </label>
              <input
                type="text"
                value={archiveConfirmText}
                onChange={(e) => setArchiveConfirmText(e.target.value)}
                placeholder="ARSIPKAN"
                className="w-full px-3 py-2 text-sm font-mono bg-white border border-red-300 rounded-lg"
              />
            </div>
          </div>

          <button
            type="button"
            disabled={
              saving || !archiveStep1Checked || archiveConfirmText.trim().toUpperCase() !== 'ARSIPKAN'
            }
            onClick={handleArchiveYear}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg disabled:opacity-40"
          >
            <Archive className="w-4 h-4" />
            <span>Arsipkan &amp; Mulai Periode Baru</span>
          </button>
        </section>
      )}

      <ConfirmDialog
        open={confirmAction.open}
        title={confirmAction.title}
        message={confirmAction.message}
        danger={confirmAction.danger}
        onCancel={() => setConfirmAction({ open: false, title: '', message: '' })}
        onConfirm={async () => {
          const fn = confirmAction.onRun;
          setConfirmAction({ open: false, title: '', message: '' });
          if (fn) await fn();
        }}
      />
    </div>
  );
};
