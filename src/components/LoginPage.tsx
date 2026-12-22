import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  RefreshCw,
  Search,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { AuthSession, PublicMasterData } from '../types/pkl';
import { callApi } from '../services/api';
import { LogoProvinsi, LogoSekolah } from './SchoolEmblems';

interface LoginPageProps {
  publicData: PublicMasterData | null;
  loadingPublic: boolean;
  publicError?: string;
  onLoginSuccess: (session: AuthSession) => void;
  onRefreshPublic: () => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({
  publicData,
  loadingPublic,
  publicError,
  onLoginSuccess,
  onRefreshPublic,
}) => {
  const [activeTab, setActiveTab] = useState<'guru' | 'lainnya' | 'siswa'>('guru');

  // Guru login state (NIP hanya sebagai inputan untuk Laporan & Raport, tidak menentukan login)
  const [guruSearch, setGuruSearch] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [selectedGuruId, setSelectedGuruId] = useState('');
  const [selectedGuruNama, setSelectedGuruNama] = useState('');
  const [nip, setNip] = useState('');
  const [guruPassword, setGuruPassword] = useState('');
  const [showGuruPass, setShowGuruPass] = useState(false);

  // Admin / Kaprog / Instruktur login state
  const [username, setUsername] = useState('');
  const [userPassword, setUserPassword] = useState('');
  const [showUserPass, setShowUserPass] = useState(false);

  // Siswa NISN login state
  const [nisn, setNisn] = useState('');
  const [siswaPass, setSiswaPass] = useState('');
  const [showSiswaPass, setShowSiswaPass] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const setting = publicData?.setting;
  const guruList = publicData?.guruList || [];

  const filteredGurus = useMemo(() => {
    const q = guruSearch.trim().toLowerCase();
    if (!q) return guruList;
    return guruList.filter(
      (g) => g.nama.toLowerCase().includes(q) || g.program_kode.toLowerCase().includes(q)
    );
  }, [guruList, guruSearch]);

  const handleGuruLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!selectedGuruId && !selectedGuruNama.trim()) {
      setErrorMsg('Pilih Nama Guru terlebih dahulu.');
      return;
    }
    if (!guruPassword) {
      setErrorMsg('Password wajib diisi.');
      return;
    }

    setSubmitting(true);
    const res = await callApi<AuthSession>('loginGuru', {
      guru_id: selectedGuruId,
      nama: selectedGuruNama.trim(),
      nip: nip.trim(),
      password: guruPassword,
    });
    setSubmitting(false);

    if (!res.ok || !res.data) {
      setErrorMsg(res.message || 'Gagal masuk. Periksa kembali Nama Guru dan Password Anda.');
      return;
    }
    onLoginSuccess(res.data);
  };

  const handleOtherLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!username.trim() || !userPassword) {
      setErrorMsg('Username dan password wajib diisi.');
      return;
    }
    setSubmitting(true);
    const res = await callApi<AuthSession>('login', {
      username: username.trim(),
      password: userPassword,
      mode: 'user',
    });
    setSubmitting(false);

    if (!res.ok || !res.data) {
      setErrorMsg(res.message || 'Username atau password salah.');
      return;
    }
    onLoginSuccess(res.data);
  };

  const handleSiswaLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!nisn.trim()) {
      setErrorMsg('NISN wajib diisi.');
      return;
    }
    setSubmitting(true);
    const res = await callApi<AuthSession>('login', {
      username: nisn.trim(),
      password: siswaPass || nisn.trim(),
      mode: 'siswa',
    });
    setSubmitting(false);
    if (!res.ok || !res.data) {
      setErrorMsg(res.message || 'Gagal masuk sebagai siswa.');
      return;
    }
    onLoginSuccess(res.data);
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Top institutional bar (responsif untuk HP & desktop) */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-3.5 sm:px-6 py-2.5 sm:h-16 flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <LogoProvinsi url={setting?.logo_provinsi_url} size={32} />
            <LogoSekolah url={setting?.logo_sekolah_url} size={34} />
            <div className="min-w-0">
              <div className="font-bold text-slate-900 text-xs sm:text-base tracking-tight truncate">
                {setting?.nama_sekolah || 'SMK NEGERI 2 GORONTALO'}
              </div>
              <div className="sm:hidden text-[10px] font-mono text-slate-500 truncate">
                PKL DKV · T.P {setting?.tahun_ajaran || '2026/2027'}
              </div>
            </div>
          </div>
          <span className="hidden sm:inline text-xs font-mono text-slate-500 whitespace-nowrap shrink-0">
            T.P {setting?.tahun_ajaran || '2026/2027'} · {setting?.semester || 'Ganjil'}
          </span>
        </div>
      </header>

      {/* Main Split Content */}
      <main className="flex-1 flex items-start lg:items-center justify-center px-3 sm:px-6 py-4 sm:py-8 md:py-12">
        <div className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-8 items-stretch">
          {/* Institutional Info Panel (tampil di bawah form saat di HP agar form langsung terlihat) */}
          <section className="order-2 lg:order-1 lg:col-span-5 bg-[#0F4C81] text-white rounded-xl p-5 sm:p-8 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-3 sm:gap-4 mb-4 sm:mb-6">
                <LogoProvinsi url={setting?.logo_provinsi_url} size={48} />
                <LogoSekolah url={setting?.logo_sekolah_url} size={52} />
              </div>

              <p className="text-sky-200 text-[11px] sm:text-xs font-medium tracking-wide">
                {setting?.pemerintah || 'PEMERINTAH PROVINSI GORONTALO'} ·{' '}
                {setting?.dinas || 'DINAS PENDIDIKAN DAN KEBUDAYAAN'}
              </p>

              <h1 className="mt-2 sm:mt-3 text-xl sm:text-3xl font-bold leading-tight text-balance">
                Sistem Pengelolaan Praktik Kerja Lapangan (PKL)
              </h1>

              <p className="mt-2.5 sm:mt-3 text-xs sm:text-sm text-sky-100 leading-relaxed">
                Pengelolaan data peserta didik, penempatan DUDIKA, input nilai DUDIKA (A), Observasi
                (B), Presentasi (C), rekap otomatis 60/20/20, serta cetak 4 dokumen resmi sekolah.
              </p>

              <div className="mt-5 sm:mt-6 pt-4 sm:pt-6 border-t border-white/15 space-y-2 text-xs text-sky-100">
                <div className="flex justify-between gap-2">
                  <span className="text-sky-200">Tahun Pelajaran</span>
                  <span className="font-semibold text-white tabular-nums text-right">
                    {setting?.tahun_ajaran || '2026/2027'} ({setting?.semester || 'Ganjil'})
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-sky-200">Program Keahlian</span>
                  <span className="font-semibold text-white text-right">
                    Desain Komunikasi Visual (DKV)
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-sky-200">Sinkronisasi Data</span>
                  <span className="font-semibold text-white text-right">Online Otomatis</span>
                </div>
              </div>
            </div>

            <div className="mt-5 sm:mt-8 pt-4 sm:pt-5 border-t border-white/15 text-[11px] sm:text-xs text-sky-200 leading-relaxed">
              {setting?.alamat || 'Jl. Drs. Achmad Nadjamudin, Kel. Limba U2, Kec. Kota Selatan'} ·{' '}
              {setting?.kota || 'KOTA GORONTALO'}
            </div>
          </section>

          {/* Login Card (langsung tampil di atas saat dibuka dari HP) */}
          <section className="order-1 lg:order-2 lg:col-span-7 bg-white border border-slate-200 rounded-xl p-4 sm:p-8 flex flex-col justify-center">
            <div className="mb-4 sm:mb-6">
              <h2 className="text-lg sm:text-xl font-bold text-slate-900">Masuk ke Aplikasi PKL</h2>
              <p className="mt-1 text-xs sm:text-sm text-slate-600">
                Pilih tab peran sesuai akun Anda untuk melanjutkan.
              </p>
            </div>

            {/* Role Tabs — 3 kolom simetris, anti terpotong di layar HP */}
            <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg mb-5 sm:mb-6">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('guru');
                  setErrorMsg('');
                }}
                className={`flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 px-1.5 sm:px-3 py-2 sm:py-2.5 min-h-[48px] sm:min-h-0 text-[11px] sm:text-sm font-semibold sm:font-medium rounded-md transition-colors text-center leading-tight ${
                  activeTab === 'guru'
                    ? 'bg-white text-[#0F4C81] sm:text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <UserCheck className="w-4 h-4 shrink-0" />
                <span className="sm:hidden">Guru</span>
                <span className="hidden sm:inline">Guru Pembimbing</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('lainnya');
                  setErrorMsg('');
                }}
                className={`flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 px-1.5 sm:px-3 py-2 sm:py-2.5 min-h-[48px] sm:min-h-0 text-[11px] sm:text-sm font-semibold sm:font-medium rounded-md transition-colors text-center leading-tight ${
                  activeTab === 'lainnya'
                    ? 'bg-white text-[#0F4C81] sm:text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <KeyRound className="w-4 h-4 shrink-0" />
                <span className="sm:hidden">Admin</span>
                <span className="hidden sm:inline">
                  Admin / Kaprog{setting?.instruktur_login_aktif ? ' / DUDIKA' : ''}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('siswa');
                  setErrorMsg('');
                }}
                className={`flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 px-1.5 sm:px-3 py-2 sm:py-2.5 min-h-[48px] sm:min-h-0 text-[11px] sm:text-sm font-semibold sm:font-medium rounded-md transition-colors text-center leading-tight ${
                  activeTab === 'siswa'
                    ? 'bg-white text-[#0F4C81] sm:text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Users className="w-4 h-4 shrink-0" />
                <span className="sm:hidden">Siswa DKV</span>
                <span className="hidden sm:inline">Siswa DKV</span>
              </button>
            </div>

            {publicError && (
              <div className="mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs">
                <span>{publicError}</span>
                <button
                  type="button"
                  onClick={onRefreshPublic}
                  className="inline-flex items-center justify-center gap-1 px-3 py-1.5 font-semibold bg-white border border-amber-300 rounded-md hover:bg-amber-100 whitespace-nowrap shrink-0 self-start sm:self-auto"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Muat Ulang</span>
                </button>
              </div>
            )}

            {errorMsg && (
              <div
                className="mb-5 flex items-start gap-2.5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-red-800 text-sm"
                role="alert"
              >
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-600" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* TAB 1: GURU PEMBIMBING */}
            {activeTab === 'guru' && (
              <form onSubmit={handleGuruLogin} className="space-y-4">
                {/* 1. Nama Guru (searchable dropdown) */}
                <div className="relative">
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-sm font-medium text-slate-700">
                      Nama Guru Pembimbing
                    </label>
                    {loadingPublic && (
                      <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                        <Loader2 className="w-3 h-3 animate-spin" />
                        <span>Memuat...</span>
                      </span>
                    )}
                  </div>
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={guruSearch}
                      onFocus={() => setDropdownOpen(true)}
                      onBlur={() => setTimeout(() => setDropdownOpen(false), 180)}
                      onChange={(e) => {
                        setGuruSearch(e.target.value);
                        setSelectedGuruId('');
                        setSelectedGuruNama(e.target.value);
                        setDropdownOpen(true);
                      }}
                      placeholder={
                        loadingPublic
                          ? 'Memuat daftar guru...'
                          : 'Cari atau pilih nama guru...'
                      }
                      className="w-full pl-10 pr-10 py-3 sm:py-2.5 text-base sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/30 focus:border-[#0F4C81]"
                      autoComplete="off"
                    />
                    {guruSearch && (
                      <button
                        type="button"
                        onClick={() => {
                          setGuruSearch('');
                          setSelectedGuruId('');
                          setSelectedGuruNama('');
                          setDropdownOpen(true);
                        }}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
                        aria-label="Hapus pilihan guru"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  {dropdownOpen && (
                    <div className="absolute z-20 mt-1 w-full bg-white border border-slate-200 rounded-lg shadow-lg max-h-56 overflow-y-auto">
                      {filteredGurus.length === 0 ? (
                        <div className="px-4 py-3 text-sm text-slate-500">
                          {guruList.length === 0
                            ? 'Daftar guru masih kosong. Admin dapat mengisi data guru terlebih dahulu.'
                            : 'Nama guru tidak ditemukan.'}
                        </div>
                      ) : (
                        filteredGurus.map((g) => (
                          <button
                            key={g.id}
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => {
                              setSelectedGuruId(g.id);
                              setSelectedGuruNama(g.nama);
                              setGuruSearch(g.nama);
                              setDropdownOpen(false);
                            }}
                            className={`w-full text-left px-4 py-3 sm:py-2.5 text-sm flex items-center justify-between hover:bg-slate-50 transition-colors ${
                              selectedGuruId === g.id
                                ? 'bg-sky-50 text-[#0F4C81] font-medium'
                                : 'text-slate-800'
                            }`}
                          >
                            <span className="truncate pr-2">{g.nama}</span>
                            <span className="text-xs text-slate-500 font-mono shrink-0">
                              {g.program_kode}
                            </span>
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>

                {/* 2. NIP Guru */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="nip-guru" className="block text-sm font-medium text-slate-700">
                      NIP Guru <span className="text-xs font-normal text-slate-500">(opsional saat login)</span>
                    </label>
                  </div>
                  <input
                    id="nip-guru"
                    type="text"
                    inputMode="numeric"
                    value={nip}
                    onChange={(e) => setNip(e.target.value)}
                    placeholder="Isi NIP untuk cetak Laporan & Raport"
                    className="w-full px-3.5 py-3 sm:py-2.5 text-base sm:text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/30 focus:border-[#0F4C81]"
                  />
                  <p className="mt-1 text-xs text-slate-500">
                    NIP disimpan untuk tanda tangan Laporan dan Raport PKL (dapat diubah di menu Profil).
                  </p>
                </div>

                {/* 3. Password */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="pass-guru" className="block text-sm font-medium text-slate-700">
                      Password
                    </label>
                  </div>
                  <div className="relative">
                    <input
                      id="pass-guru"
                      type={showGuruPass ? 'text' : 'password'}
                      value={guruPassword}
                      onChange={(e) => setGuruPassword(e.target.value)}
                      placeholder="Masukkan password"
                      className="w-full pl-3.5 pr-11 py-3 sm:py-2.5 text-base sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/30 focus:border-[#0F4C81]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowGuruPass((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-700 p-1.5"
                      aria-label={showGuruPass ? 'Sembunyikan password' : 'Tampilkan password'}
                    >
                      {showGuruPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full mt-2 inline-flex items-center justify-center gap-2 px-4 py-3 sm:py-2.5 min-h-[46px] text-sm font-semibold text-white bg-[#0F4C81] hover:bg-[#0B3B66] disabled:opacity-60 rounded-lg transition-colors"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>Masuk sebagai Guru Pembimbing</span>
                </button>

                <p className="text-xs text-slate-500 text-center">
                  Batas 5 kali salah memasukkan password akan mengunci akun sementara selama 5
                  menit.
                </p>
              </form>
            )}

            {/* TAB 2: ADMIN / KAPROG / INSTRUKTUR */}
            {activeTab === 'lainnya' && (
              <form onSubmit={handleOtherLogin} className="space-y-4">
                <div>
                  <label htmlFor="username-input" className="block text-sm font-medium text-slate-700 mb-1.5">
                    Username
                  </label>
                  <input
                    id="username-input"
                    type="text"
                    autoCapitalize="none"
                    autoCorrect="off"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Masukkan username"
                    className="w-full px-3.5 py-3 sm:py-2.5 text-base sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/30 focus:border-[#0F4C81]"
                  />
                </div>
                <div>
                  <label htmlFor="pass-user" className="block text-sm font-medium text-slate-700 mb-1.5">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="pass-user"
                      type={showUserPass ? 'text' : 'password'}
                      value={userPassword}
                      onChange={(e) => setUserPassword(e.target.value)}
                      placeholder="Masukkan password"
                      className="w-full pl-3.5 pr-11 py-3 sm:py-2.5 text-base sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/30 focus:border-[#0F4C81]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowUserPass((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-700 p-1.5"
                      aria-label={showUserPass ? 'Sembunyikan password' : 'Tampilkan password'}
                    >
                      {showUserPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full mt-2 inline-flex items-center justify-center gap-2 px-4 py-3 sm:py-2.5 min-h-[46px] text-sm font-semibold text-white bg-[#0F4C81] hover:bg-[#0B3B66] disabled:opacity-60 rounded-lg transition-colors"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>Masuk</span>
                </button>
              </form>
            )}

            {/* TAB 3: SISWA DKV */}
            {activeTab === 'siswa' && (
              <form onSubmit={handleSiswaLogin} className="space-y-4">
                <div className="p-3 rounded-lg bg-sky-50 border border-sky-200 text-xs text-sky-900 leading-relaxed">
                  Peserta didik DKV masuk menggunakan <strong>NISN masing-masing</strong> sebagai
                  Username dan Password untuk melihat status Penilaian Pendaftaran Kembali, Guru
                  Pembimbing, dan DUDI.
                </div>
                <div>
                  <label htmlFor="nisn-input" className="block text-sm font-medium text-slate-700 mb-1.5">
                    NISN Peserta Didik DKV
                  </label>
                  <input
                    id="nisn-input"
                    type="text"
                    inputMode="numeric"
                    value={nisn}
                    onChange={(e) => setNisn(e.target.value)}
                    placeholder="Masukkan 10 digit NISN"
                    className="w-full px-3.5 py-3 sm:py-2.5 text-base sm:text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/30 focus:border-[#0F4C81]"
                  />
                </div>
                <div>
                  <label htmlFor="siswa-pass" className="block text-sm font-medium text-slate-700 mb-1.5">
                    Password (NISN Anda)
                  </label>
                  <div className="relative">
                    <input
                      id="siswa-pass"
                      type={showSiswaPass ? 'text' : 'password'}
                      inputMode="numeric"
                      value={siswaPass}
                      onChange={(e) => setSiswaPass(e.target.value)}
                      placeholder="Masukkan NISN Anda"
                      className="w-full pl-3.5 pr-11 py-3 sm:py-2.5 text-base sm:text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/30 focus:border-[#0F4C81]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowSiswaPass((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-700 p-1.5"
                      aria-label={showSiswaPass ? 'Sembunyikan NISN' : 'Tampilkan NISN'}
                    >
                      {showSiswaPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full mt-2 inline-flex items-center justify-center gap-2 px-4 py-3 sm:py-2.5 min-h-[46px] text-sm font-semibold text-white bg-[#0F4C81] hover:bg-[#0B3B66] disabled:opacity-60 rounded-lg transition-colors"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>Cek Status Pendaftaran Kembali</span>
                </button>
              </form>
            )}
          </section>
        </div>
      </main>
    </div>
  );
};
