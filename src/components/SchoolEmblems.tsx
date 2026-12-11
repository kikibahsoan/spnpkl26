import React, { useEffect, useState } from 'react';

const BASE = (typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL) || './';

export const OFFICIAL_LOGO_SEKOLAH = `${BASE}assets/aistudio/logo_new_smk2_5b44968e.png`;
export const OFFICIAL_LOGO_PROVINSI = `${BASE}assets/aistudio/PROV_GORONTALO_PNG_08adbe2b.png`;

function resolveLogoUrl(url: string | undefined, fallback: string): string {
  const cleaned = url?.trim() || '';
  if (!cleaned) return fallback;
  if (/^https?:\/\//i.test(cleaned) || cleaned.startsWith('data:')) return cleaned;
  if (cleaned.startsWith('/assets/')) return `${BASE}${cleaned.slice(1)}`;
  return cleaned;
}

interface EmblemProps {
  url?: string;
  size?: number;
  className?: string;
}

export const LogoSekolah: React.FC<EmblemProps> = ({ url, size = 64, className = '' }) => {
  const [imgErr, setImgErr] = useState(false);
  const resolvedSrc = resolveLogoUrl(url, OFFICIAL_LOGO_SEKOLAH);

  useEffect(() => {
    setImgErr(false);
  }, [resolvedSrc]);

  if (!imgErr) {
    return (
      <img
        src={resolvedSrc}
        alt="Logo SMK Negeri 2 Gorontalo"
        referrerPolicy="no-referrer"
        onError={() => setImgErr(true)}
        style={{ width: size, height: size }}
        className={`object-contain shrink-0 ${className}`}
      />
    );
  }

  return (
    <div
      style={{ width: size, height: size }}
      className={`rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center text-[10px] font-bold text-emerald-900 shrink-0 ${className}`}
      aria-label="Logo SMK Negeri 2 Gorontalo"
    >
      SMK 2
    </div>
  );
};

export const LogoProvinsi: React.FC<EmblemProps> = ({ url, size = 64, className = '' }) => {
  const [imgErr, setImgErr] = useState(false);
  const resolvedSrc = resolveLogoUrl(url, OFFICIAL_LOGO_PROVINSI);

  useEffect(() => {
    setImgErr(false);
  }, [resolvedSrc]);

  if (!imgErr) {
    return (
      <img
        src={resolvedSrc}
        alt="Lambang Provinsi Gorontalo"
        referrerPolicy="no-referrer"
        onError={() => setImgErr(true)}
        style={{ width: size, height: size }}
        className={`object-contain shrink-0 ${className}`}
      />
    );
  }

  return (
    <div
      style={{ width: size, height: size }}
      className={`rounded-lg bg-indigo-50 border border-indigo-200 flex items-center justify-center text-[10px] font-bold text-indigo-900 shrink-0 ${className}`}
      aria-label="Lambang Provinsi Gorontalo"
    >
      GTO
    </div>
  );
};
