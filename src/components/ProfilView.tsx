import React, { useEffect, useState } from 'react';
import { CheckCircle2, Eye, EyeOff, FileBadge, KeyRound, Save, ShieldCheck, User } from 'lucide-react';
import { AuthSession } from '../types/pkl';
import { callApi } from '../services/api';

interface ProfilViewProps {
  session: AuthSession;
  onPasswordChanged: () => void;
  onProfileUpdated: (next: { nama: string; nip: string }) => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

export const ProfilView: React.FC<ProfilViewProps> = ({
  session,
  onPasswordChanged,
  onProfileUpdated,
  onNotify,
}) => {
  const [namaInput, setNamaInput] = useState(session.user.nama || '');
  const [nipInput, setNipInput] = useState(session.user.nip || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);

  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    setNamaInput(session.user.nama || '');
    setNipInput(session.user.nip || '');
  }, [session.user.nama, session.user.nip]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanNama = namaInput.trim();
    const cleanNip = nipInput.trim();

    if (cleanNama.length < 2) {
      onNotify('error', 'Nama lengkap minimal 2 karakter.');
      return;
    }

    const namaChanged = cleanNama !== session.user.nama;

    setSavingProfile(true);
    setProfileSaved(false);
    const res = await callApi<{ nama?: string; nip?: string }>(
      'updateProfilGuru',
      { nama: cleanNama, nip: cleanNip },
      session.token
    );
    setSavingProfile(false);
    if (!res.ok) {
      onNotify('error', res.message || 'Gagal menyimpan perubahan profil.');
      return;
    }

    // Cek apakah server Google Apps Script sudah mendukung simpan nama (bukan hanya NIP)
    if (namaChanged && res.data?.nama === undefined) {
      onProfileUpdated({ nama: session.user.nama, nip: cleanNip });
      onNotify(
        'info',
        'NIP tersimpan, namun server Google Apps Script (Code.gs) perlu diperbarui & di-deploy ulang oleh Admin agar perubahan Nama tersimpan di Spreadsheet.'
      );
      return;
    }

    const savedNama = res.data?.nama || cleanNama;
    const savedNip = res.data?.nip !== undefined ? res.data.nip : cleanNip;
    setNamaInput(savedNama);
    setNipInput(savedNip);
    setProfileSaved(true);
    onProfileUpdated({ nama: savedNama, nip: savedNip });
    onNotify('success', 'Nama dan NIP berhasil diperbarui.');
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
          Profil &amp; Keamanan Akun
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Kelola nama lengkap (beserta gelar), NIP untuk Laporan &amp; Raport PKL, serta pengaturan
          ganti password.
        </p>
      </div>

      {/* Account Summary */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
          <div className="w-11 h-11 rounded-lg bg-[#0F4C81] text-white flex items-center justify-center font-bold text-base shrink-0">
            {(session.user.nama || '?').charAt(0).toUpperCase()}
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

      {/* Profile Identity Editor (Nama & NIP) */}
      {session.user.peran !== 'siswa' && (
        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center gap-2 mb-2">
            <FileBadge className="w-5 h-5 text-[#0F4C81]" />
            <h2 className="text-base font-bold text-slate-900">
              Identitas Profil (Nama &amp; NIP)
            </h2>
          </div>
          <p className="text-xs text-slate-500 mb-4">
            Nama dan NIP ini tampil pada akun Anda, daftar login guru, serta dicetak otomatis pada
            blok tanda tangan Penilaian Presentasi (C) dan Rekap Akhir / Raport PKL.
          </p>

          {profileSaved && (
            <div className="mb-4 p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Perubahan nama dan NIP Anda telah berhasil disimpan.</span>
            </div>
          )}

          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nama Lengkap (beserta gelar)
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  required
                  minLength={2}
                  value={namaInput}
                  onChange={(e) => {
                    setNamaInput(e.target.value);
                    setProfileSaved(false);
                  }}
                  placeholder="Contoh: Abdul Rahman Bahsoan, S.Pd"
                  className="w-full pl-10 pr-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                NIP untuk Laporan &amp; Raport PKL (Opsional)
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={nipInput}
                onChange={(e) => {
                  setNipInput(e.target.value);
                  setProfileSaved(false);
                }}
                placeholder="Contoh: 198102022008011002"
                className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
              />
            </div>

            <div className="pt-1">
              <button
                type="submit"
                disabled={savingProfile}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0F4C81] hover:bg-[#0B3B66] rounded-lg disabled:opacity-60 whitespace-nowrap"
              >
                <Save className="w-4 h-4" />
                <span>{savingProfile ? 'Menyimpan...' : 'Simpan Profil'}</span>
              </button>
            </div>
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
