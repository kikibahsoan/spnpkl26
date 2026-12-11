import React, { useState } from 'react';
import { CheckCircle2, Eye, EyeOff, FileBadge, KeyRound, Save, ShieldCheck } from 'lucide-react';
import { AuthSession } from '../types/pkl';
import { callApi } from '../services/api';

interface ProfilViewProps {
  session: AuthSession;
  onPasswordChanged: () => void;
  onNipUpdated: (nip: string) => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

export const ProfilView: React.FC<ProfilViewProps> = ({
  session,
  onPasswordChanged,
  onNipUpdated,
  onNotify,
}) => {
  const [nipInput, setNipInput] = useState(session.user.nip || '');
  const [savingNip, setSavingNip] = useState(false);

  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);

  const handleSaveNip = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingNip(true);
    const res = await callApi<{ nip: string }>(
      'updateProfilGuru',
      { nip: nipInput.trim() },
      session.token
    );
    setSavingNip(false);
    if (!res.ok) {
      onNotify('error', res.message || 'Gagal menyimpan NIP.');
      return;
    }
    onNipUpdated(nipInput.trim());
    onNotify('success', 'NIP berhasil disimpan untuk cetak Laporan dan Raport PKL.');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 5) {
      onNotify('error', 'Password baru minimal 5 karakter.');
      return;
    }
    if (newPassword !== confirmPassword) {
      onNotify('error', 'Konfirmasi password baru tidak cocok.');
      return;
    }

    setSaving(true);
    const res = await callApi(
      'gantiPassword',
      { old_password: oldPassword, new_password: newPassword },
      session.token
    );
    setSaving(false);

    if (!res.ok) {
      onNotify('error', res.message || 'Gagal mengganti password.');
      return;
    }

    setOldPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setDone(true);
    onPasswordChanged();
    onNotify('success', 'Password akun berhasil diperbarui.');
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
          Profil, NIP &amp; Keamanan Akun
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Kelola NIP untuk tanda tangan Laporan &amp; Raport PKL serta pengaturan ganti password.
        </p>
      </div>

      {/* Account Summary */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
          <div className="w-11 h-11 rounded-lg bg-[#0F4C81] text-white flex items-center justify-center font-bold text-base shrink-0">
            {session.user.nama.charAt(0).toUpperCase()}
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">{session.user.nama}</h2>
            <p className="text-xs text-slate-500 capitalize">
              Peran: {session.user.peran}
              {session.user.program_kode ? ` · Program ${session.user.program_kode}` : ''}
            </p>
          </div>
        </div>

        <dl className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div>
            <dt className="text-xs text-slate-500">Username / Login ID</dt>
            <dd className="mt-0.5 font-mono text-slate-900">{session.user.username}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">NIP Tercetak di Laporan &amp; Raport</dt>
            <dd className="mt-0.5 font-mono text-slate-900">{session.user.nip || 'Belum diisi'}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Masa Berlaku Sesi</dt>
            <dd className="mt-0.5 text-slate-800">
              {new Date(session.expires_at).toLocaleString('id-ID')}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Keamanan Password</dt>
            <dd className="mt-0.5 inline-flex items-center gap-1.5 text-emerald-700 font-medium text-xs">
              <ShieldCheck className="w-4 h-4" />
              <span>Terenkripsi SHA-256 + Salt</span>
            </dd>
          </div>
        </dl>
      </section>

      {/* NIP Editor for Reports & Raport */}
      {session.user.peran !== 'siswa' && (
        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center gap-2 mb-2">
            <FileBadge className="w-5 h-5 text-[#0F4C81]" />
            <h2 className="text-base font-bold text-slate-900">
              NIP untuk Laporan &amp; Raport PKL
            </h2>
          </div>
          <p className="text-xs text-slate-500 mb-4">
            NIP ini akan dicetak otomatis pada blok tanda tangan Penilaian Presentasi (C) dan Rekap
            Akhir / Raport PKL.
          </p>
          <form onSubmit={handleSaveNip} className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              inputMode="numeric"
              value={nipInput}
              onChange={(e) => setNipInput(e.target.value)}
              placeholder="Contoh: 198102022008011002"
              className="flex-1 px-3.5 py-2.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
            />
            <button
              type="submit"
              disabled={savingNip}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#0F4C81] hover:bg-[#0B3B66] rounded-lg disabled:opacity-60 whitespace-nowrap"
            >
              <Save className="w-4 h-4" />
              <span>{savingNip ? 'Menyimpan...' : 'Simpan NIP'}</span>
            </button>
          </form>
        </section>
      )}

      {/* Change Password Form */}
      {session.user.peran !== 'siswa' && (
        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center gap-2 mb-4">
            <KeyRound className="w-5 h-5 text-[#0F4C81]" />
            <h2 className="text-base font-bold text-slate-900">Ganti Password</h2>
          </div>

          {done && (
            <div className="mb-4 p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Password Anda telah berhasil diperbarui.</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Password Saat Ini
              </label>
              <div className="relative">
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  value={oldPassword}
                  onChange={(e) => setOldPassword(e.target.value)}
                  placeholder={
                    session.user.peran === 'guru' ? 'Contoh awal: PKL26' : 'Password saat ini'
                  }
                  className="w-full pl-3.5 pr-10 py-2.5 text-sm border border-slate-300 rounded-lg"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Password Baru (min. 5 karakter)
                </label>
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  minLength={5}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Ulangi Password Baru
                </label>
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  minLength={5}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-[#0F4C81] hover:bg-[#0B3B66] rounded-lg disabled:opacity-60"
              >
                {saving ? 'Menyimpan...' : 'Simpan Password Baru'}
              </button>
            </div>
          </form>
        </section>
      )}
    </div>
  );
};
