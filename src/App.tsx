import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Award,
  BookOpenCheck,
  ClipboardCheck,
  ClipboardList,
  FileBarChart2,
  LayoutDashboard,
  Loader2,
  LogOut,
  MapPin,
  Printer,
  RefreshCw,
  Settings,
  UserCircle,
  Users,
} from 'lucide-react';
import {
  AuthSession,
  FullAppData,
  NavSection,
  PublicMasterData,
} from './types/pkl';
import {
  callApi,
  getStoredSessionRaw,
  setStoredSessionRaw,
} from './services/api';
import { ToastContainer, ToastMessage } from './components/FeedbackUI';
import { LoginPage } from './components/LoginPage';
import { DashboardView } from './components/DashboardView';
import { MasterDataView } from './components/MasterDataView';
import { PenempatanView } from './components/PenempatanView';
import { InputNilaiView } from './components/InputNilaiView';
import { RekapNilaiView } from './components/RekapNilaiView';
import { CetakRaportView } from './components/CetakRaportView';
import { GuruERaportView } from './components/GuruERaportView';
import { KajurPendaftaranKembaliView } from './components/KajurPendaftaranKembaliView';
import { SiswaStatusView } from './components/SiswaStatusView';
import { SiswaHasilTkaView } from './components/SiswaHasilTkaView';
import { ProfilView } from './components/ProfilView';
import { PengaturanView } from './components/PengaturanView';
import { LogoSekolah } from './components/SchoolEmblems';
import { isAbdulRahmanBahsoan, isGuruInERaportTable } from './data/dkvData';

const REALTIME_SYNC_INTERVAL_MS = 15000; // Sinkronisasi otomatis setiap 15 detik antar perangkat

export default function App() {
  const [publicData, setPublicData] = useState<PublicMasterData | null>(null);
  const [loadingPublic, setLoadingPublic] = useState(true);
  const [publicError, setPublicError] = useState('');

  const [session, setSession] = useState<AuthSession | null>(() => {
    const raw = getStoredSessionRaw();
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as AuthSession;
      if (
        parsed &&
        typeof parsed.token === 'string' &&
        parsed.user &&
        typeof parsed.user.peran === 'string' &&
        new Date(parsed.expires_at).getTime() > Date.now()
      ) {
        return parsed;
      }
      setStoredSessionRaw(null);
      return null;
    } catch {
      setStoredSessionRaw(null);
      return null;
    }
  });

  const [appData, setAppData] = useState<FullAppData | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [loadError, setLoadError] = useState('');

  const [activeNav, setActiveNav] = useState<NavSection>('dashboard');
  const [selectedProgram, setSelectedProgram] = useState('');

  // Cross-view deep navigation context
  const [focusPenId, setFocusPenId] = useState<string | undefined>(undefined);
  const [focusTabNilai, setFocusTabNilai] = useState<'A' | 'B' | 'C' | undefined>(undefined);
  const [focusDocMode, setFocusDocMode] = useState<'rekap' | 'paket' | 'massal' | undefined>(
    undefined
  );

  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((type: 'success' | 'error' | 'info', text: string) => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev.slice(-3), { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const loadPublic = useCallback(async () => {
    setLoadingPublic(true);
    setPublicError('');
    const res = await callApi<PublicMasterData>('getPublicMaster');
    setLoadingPublic(false);
    if (res.ok && res.data) {
      setPublicData(res.data);
    } else {
      setPublicError(res.message || 'Gagal memuat daftar guru dari server Spreadsheet.');
    }
  }, []);

  const loadFullData = useCallback(
    async (activeSession: AuthSession, silent = false) => {
      if (!silent) {
        setLoadingData(true);
        setLoadError('');
      }
      const res = await callApi<FullAppData>('getMaster', {}, activeSession.token);
      if (!silent) setLoadingData(false);

      if (!res.ok || !res.data) {
        if (res.message?.toLowerCase().includes('sesi')) {
          setSession(null);
          setStoredSessionRaw(null);
          notify('info', res.message);
          return;
        }
        if (!silent) setLoadError(res.message || 'Gagal memuat data PKL.');
        return;
      }
      setAppData(res.data);
    },
    [notify]
  );

  useEffect(() => {
    loadPublic();
  }, [loadPublic]);

  // Auto-refresh data grafik login dari Spreadsheet saat halaman login terbuka
  useEffect(() => {
    if (session) return;

    const tick = () => {
      if (document.visibilityState === 'visible') {
        loadPublic();
      }
    };

    const intervalId = window.setInterval(tick, 30000);
    window.addEventListener('focus', tick);
    document.addEventListener('visibilitychange', tick);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', tick);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [session, loadPublic]);

  const loadedTokenRef = useRef<string>('');

  useEffect(() => {
    if (session) {
      if (loadedTokenRef.current === session.token) return;
      loadedTokenRef.current = session.token;
      if (session.user.peran === 'kaprog' && session.user.program_kode) {
        setSelectedProgram(session.user.program_kode);
      } else {
        setSelectedProgram('');
      }
      loadFullData(session, false);
    } else {
      loadedTokenRef.current = '';
      setAppData(null);
    }
  }, [session, loadFullData]);

  // Sinkronisasi otomatis realtime antar perangkat (polling cerdas + saat kembali ke tab)
  useEffect(() => {
    if (!session) return;

    const tick = () => {
      if (document.visibilityState === 'visible') {
        loadFullData(session, true);
      }
    };

    const intervalId = window.setInterval(tick, REALTIME_SYNC_INTERVAL_MS);
    const onVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        loadFullData(session, true);
      }
    };

    window.addEventListener('focus', onVisibilityOrFocus);
    document.addEventListener('visibilitychange', onVisibilityOrFocus);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', onVisibilityOrFocus);
      document.removeEventListener('visibilitychange', onVisibilityOrFocus);
    };
  }, [session, loadFullData]);

  const handleLoginSuccess = (newSession: AuthSession) => {
    setSession(newSession);
    setStoredSessionRaw(JSON.stringify(newSession));
    setActiveNav('dashboard');
    notify('success', `Selamat datang, ${newSession.user.nama}.`);
  };

  const handleLogout = () => {
    setSession(null);
    setStoredSessionRaw(null);
    setAppData(null);
    setSelectedProgram('');
    setActiveNav('dashboard');
    loadPublic();
    notify('info', 'Anda telah keluar dari aplikasi.');
  };

  const handleNavigate = (
    section: NavSection,
    context?: {
      penempatanId?: string;
      tabNilai?: 'A' | 'B' | 'C';
      docMode?: 'rekap' | 'paket' | 'massal';
    }
  ) => {
    if (context?.penempatanId !== undefined) setFocusPenId(context.penempatanId);
    if (context?.tabNilai !== undefined) setFocusTabNilai(context.tabNilai);
    if (context?.docMode !== undefined) setFocusDocMode(context.docMode);
    setActiveNav(section);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const canAccessGuruERaport = useMemo(() => {
    if (session?.user.peran !== 'guru') return false;
    return isGuruInERaportTable(session.user.guru_id, session.user.nama);
  }, [session?.user.peran, session?.user.guru_id, session?.user.nama]);

  const canAccessKajurPendaftaran = useMemo(() => {
    if (!session?.user) return false;
    return isAbdulRahmanBahsoan(session.user);
  }, [session?.user]);

  const navItems = useMemo(() => {
    const role = session?.user.peran;
    if (role === 'siswa') {
      return [
        {
          id: 'dashboard' as NavSection,
          label: 'Status Pendaftaran',
          shortLabel: 'Status',
          icon: ClipboardList,
        },
        {
          id: 'hasil_tka' as NavSection,
          label: 'Hasil TKA',
          shortLabel: 'Hasil TKA',
          icon: Award,
        },
      ];
    }

    const items: Array<{
      id: NavSection;
      label: string;
      shortLabel: string;
      icon: React.FC<{ className?: string }>;
    }> = [
      {
        id: 'dashboard',
        label: role === 'guru' ? 'Siswa Bimbingan' : 'Dashboard',
        shortLabel: role === 'guru' ? 'Bimbingan' : 'Beranda',
        icon: LayoutDashboard,
      },
    ];

    if (role === 'admin' || role === 'kaprog') {
      items.push({ id: 'master', label: 'Data Master', shortLabel: 'Master', icon: Users });
      items.push({ id: 'penempatan', label: 'Penempatan PKL', shortLabel: 'Penempatan', icon: MapPin });
    }

    items.push({ id: 'nilai', label: 'Input Nilai', shortLabel: 'Nilai', icon: ClipboardCheck });
    items.push({ id: 'rekap', label: 'Rekap Nilai', shortLabel: 'Rekap', icon: FileBarChart2 });
    items.push({ id: 'cetak', label: 'Raport PKL / Cetak', shortLabel: 'Cetak', icon: Printer });

    if (canAccessGuruERaport) {
      items.push({
        id: 'guru_eraport',
        label: 'Guru e-Raport',
        shortLabel: 'e-Raport',
        icon: BookOpenCheck,
      });
    }

    if (canAccessKajurPendaftaran) {
      items.push({
        id: 'kajur_pendaftaran',
        label: 'Pendaftaran XII (Kajur)',
        shortLabel: 'Daftar XII',
        icon: ClipboardList,
      });
    }

    items.push({ id: 'profil', label: 'Profil & Password', shortLabel: 'Profil', icon: UserCircle });

    if (role === 'admin') {
      items.push({ id: 'pengaturan', label: 'Pengaturan', shortLabel: 'Atur', icon: Settings });
    }

    return items;
  }, [session?.user.peran, canAccessGuruERaport, canAccessKajurPendaftaran]);

  // Show LoginPage when not authenticated
  if (!session) {
    return (
      <>
        <LoginPage
          publicData={publicData}
          loadingPublic={loadingPublic}
          publicError={publicError}
          onLoginSuccess={handleLoginSuccess}
          onRefreshPublic={loadPublic}
        />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  const role = session.user.peran;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col md:flex-row">
      {/* Desktop Sidebar Navigation (256px) */}
      <aside className="no-print hidden md:flex md:flex-col md:w-64 md:fixed md:inset-y-0 bg-white border-r border-slate-200 z-30">
        <div className="h-16 px-5 border-b border-slate-200 flex items-center gap-3 shrink-0">
          <LogoSekolah url={appData?.setting.logo_sekolah_url} size={36} />
          <div className="min-w-0">
            <div className="font-bold text-slate-900 text-sm truncate">PKL SMKN 2 Gorontalo</div>
            <div className="text-[11px] text-slate-500 font-mono truncate">
              {appData?.setting.tahun_ajaran || '2026/2027'} · {appData?.setting.semester || 'Ganjil'}
            </div>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#0F4C81] text-white'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Bottom User Profile & Logout (tanpa info koneksi untuk non-admin) */}
        <div className="p-4 border-t border-slate-200">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-900 truncate">
                {session.user.nama}
              </div>
              <div className="text-[11px] text-slate-500 capitalize">
                {session.user.peran}
                {session.user.program_kode ? ` · ${session.user.program_kode}` : ''}
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="p-2 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors shrink-0"
              title="Keluar"
              aria-label="Keluar"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 md:pl-64 flex flex-col min-w-0">
        {/* Contextual Top Bar */}
        <header className="no-print sticky top-0 z-20 h-14 md:h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="md:hidden">
              <LogoSekolah url={appData?.setting.logo_sekolah_url} size={28} />
            </div>
            <span className="text-sm font-semibold text-slate-800 truncate">
              {navItems.find((n) => n.id === activeNav)?.label || 'Aplikasi PKL'}
            </span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <span className="hidden sm:inline-flex items-center px-2.5 py-1 text-[11px] font-semibold bg-sky-50 text-[#0F4C81] border border-sky-200 rounded-md">
              Program Keahlian DKV
            </span>

            <button
              type="button"
              onClick={() => loadFullData(session, false)}
              disabled={loadingData}
              className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
              title="Sinkronkan data sekarang"
              aria-label="Sinkronkan data sekarang"
            >
              <RefreshCw className={`w-4 h-4 ${loadingData ? 'animate-spin' : ''}`} />
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="md:hidden p-2 text-slate-600 hover:text-red-600 rounded-lg"
              aria-label="Keluar"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 pb-24 md:pb-10 max-w-[1400px] w-full mx-auto">
          {loadingData && !appData ? (
            <div className="py-20 flex flex-col items-center justify-center gap-3 text-slate-600">
              <Loader2 className="w-7 h-7 animate-spin text-[#0F4C81]" />
              <p className="text-sm">Menyinkronkan data PKL SMK Negeri 2 Gorontalo...</p>
            </div>
          ) : loadError ? (
            <div className="max-w-md mx-auto my-16 bg-white border border-red-200 rounded-xl p-6 text-center space-y-3">
              <AlertCircle className="w-8 h-8 text-red-600 mx-auto" />
              <h2 className="text-base font-bold text-slate-900">Gagal Memuat Data</h2>
              <p className="text-sm text-slate-600">{loadError}</p>
              <button
                type="button"
                onClick={() => loadFullData(session, false)}
                className="px-4 py-2 text-sm font-semibold text-white bg-[#0F4C81] hover:bg-[#0B3B66] rounded-lg"
              >
                Coba Lagi
              </button>
            </div>
          ) : appData ? (
            <>
              {role === 'siswa' ? (
                activeNav === 'hasil_tka' ? (
                  <SiswaHasilTkaView session={session} data={appData} />
                ) : (
                  <SiswaStatusView
                    data={appData}
                    session={session}
                    loading={loadingData}
                    onRefresh={() => loadFullData(session, false)}
                  />
                )
              ) : (
                <>
                  {activeNav === 'dashboard' && (
                    <DashboardView
                      data={appData}
                      session={session}
                      selectedProgram={selectedProgram}
                      onSelectProgram={setSelectedProgram}
                      onNavigate={handleNavigate}
                    />
                  )}

                  {activeNav === 'master' && (role === 'admin' || role === 'kaprog') && (
                    <MasterDataView
                      data={appData}
                      session={session}
                      selectedProgram={selectedProgram}
                      onDataUpdated={setAppData}
                      onNotify={notify}
                    />
                  )}

                  {activeNav === 'penempatan' && (role === 'admin' || role === 'kaprog') && (
                    <PenempatanView
                      data={appData}
                      session={session}
                      selectedProgram={selectedProgram}
                      onDataUpdated={setAppData}
                      onNotify={notify}
                    />
                  )}

                  {activeNav === 'nilai' && (
                    <InputNilaiView
                      data={appData}
                      session={session}
                      selectedProgram={selectedProgram}
                      initialPenempatanId={focusPenId}
                      initialTab={focusTabNilai}
                      onDataUpdated={setAppData}
                      onNavigate={handleNavigate}
                      onNotify={notify}
                    />
                  )}

                  {activeNav === 'rekap' && (
                    <RekapNilaiView
                      data={appData}
                      session={session}
                      selectedProgram={selectedProgram}
                      onNavigate={handleNavigate}
                      onNotify={notify}
                    />
                  )}

                  {activeNav === 'cetak' && (
                    <CetakRaportView
                      data={appData}
                      session={session}
                      selectedProgram={selectedProgram}
                      initialPenempatanId={focusPenId}
                      initialDocMode={focusDocMode}
                      onDataUpdated={setAppData}
                      onNavigate={handleNavigate}
                      onNotify={notify}
                    />
                  )}

                  {activeNav === 'guru_eraport' && canAccessGuruERaport && (
                    <GuruERaportView
                      data={appData}
                      session={session}
                      onNotify={notify}
                    />
                  )}

                  {activeNav === 'kajur_pendaftaran' && canAccessKajurPendaftaran && (
                    <KajurPendaftaranKembaliView
                      data={appData}
                      session={session}
                      onNotify={notify}
                    />
                  )}

                  {activeNav === 'profil' && (
                <ProfilView
                  session={session}
                  onPasswordChanged={() => {
                    const updated: AuthSession = {
                      ...session,
                      user: { ...session.user, wajib_ganti: false },
                    };
                    setSession(updated);
                    setStoredSessionRaw(JSON.stringify(updated));
                  }}
                  onProfileUpdated={({ nama, nip }) => {
                    const updated: AuthSession = {
                      ...session,
                      user: {
                        ...session.user,
                        nama,
                        nip,
                        username:
                          session.user.peran === 'guru'
                            ? nip || nama
                            : session.user.username,
                      },
                    };
                    setSession(updated);
                    setStoredSessionRaw(JSON.stringify(updated));
                    setAppData((prev) => {
                      if (!prev) return prev;
                      if (session.user.peran === 'guru' && session.user.guru_id) {
                        return {
                          ...prev,
                          gurus: prev.gurus.map((g) =>
                            g.id === session.user.guru_id ? { ...g, nama, nip } : g
                          ),
                        };
                      }
                      return {
                        ...prev,
                        users: prev.users.map((u) =>
                          u.id === session.user.id ? { ...u, nama, nip } : u
                        ),
                      };
                    });
                    loadFullData(updated, true);
                    loadPublic();
                  }}
                  onNotify={notify}
                />
              )}

              {activeNav === 'pengaturan' && role === 'admin' && (
                <PengaturanView
                  data={appData}
                  session={session}
                  onDataUpdated={setAppData}
                  onNotify={notify}
                />
              )}
                </>
              )}
            </>
          ) : null}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        className="no-print md:hidden fixed bottom-0 inset-x-0 bg-white border-t border-slate-200 z-30 flex items-center justify-between px-1 h-14 overflow-x-auto"
        aria-label="Navigasi utama"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeNav === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavigate(item.id)}
              className={`flex-1 flex flex-col items-center justify-center gap-0.5 px-2 py-1 min-w-[56px] text-[10px] font-medium transition-colors shrink-0 ${
                active ? 'text-[#0F4C81]' : 'text-slate-500'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate max-w-[64px]">{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
