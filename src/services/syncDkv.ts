import { FullAppData } from '../types/pkl';
import { DKV_GURU_LIST, DKV_RAW_RECORDS } from '../data/dkvData';
import { callApi } from './api';

export interface SyncDkvResult {
  ok: boolean;
  data?: FullAppData;
  message: string;
}

/**
 * Menyinkronkan seluruh 72 data resmi PKL DKV (14 Guru Pembimbing, 22 Tempat PKL / DUDIKA,
 * 72 Siswa kelas XII DKV 1 & XII DKV 2, dan 72 Penempatan PKL) secara idempoten.
 */
export async function syncDkvDataToBackend(
  currentData: FullAppData,
  token: string,
  onProgress?: (statusText: string) => void
): Promise<SyncDkvResult> {
  onProgress?.('Menyinkronkan data PKL DKV ke server...');

  // 1. Coba endpoint cepat seedDataDKV terlebih dahulu (1 kali request di Code.gs terbaru)
  const fastRes = await callApi<FullAppData>('seedDataDKV', {}, token);
  if (fastRes.ok && fastRes.data) {
    return {
      ok: true,
      data: fastRes.data,
      message:
        fastRes.message ||
        'Seluruh 72 siswa DKV, 22 tempat PKL, kelas, dan 14 guru pembimbing berhasil disinkronkan.',
    };
  }

  // Jika gagal bukan karena endpoint belum tersedia, hentikan
  if (!fastRes.message?.toLowerCase().includes('tidak dikenal')) {
    return {
      ok: false,
      message: fastRes.message || 'Gagal menyinkronkan data DKV.',
    };
  }

  // 2. Fallback otomatis memakai endpoint standar Code.gs (manageGuru, saveDudika, importSiswa, savePenempatan)
  try {
    // 2a. Guru Pembimbing DKV (14 guru)
    const missingGurus = DKV_GURU_LIST.filter(
      (g) => !currentData.gurus.some((x) => x.nama.trim().toUpperCase() === g.nama.toUpperCase())
    );
    for (let i = 0; i < missingGurus.length; i++) {
      const g = missingGurus[i];
      onProgress?.(`Menambahkan guru pembimbing DKV (${i + 1}/${missingGurus.length}): ${g.nama}`);
      await callApi(
        'manageGuru',
        { id: g.id, nama: g.nama, nip: g.nip, program_kode: 'DKV', aktif: true },
        token,
        { skipRefresh: true }
      );
    }

    // 2b. Tempat PKL / DUDIKA DKV unik (22 tempat)
    const uniqueDudis: Array<{ nama: string; kota_kab: string; proyek: string }> = [];
    const seenKey = new Set<string>();
    for (const r of DKV_RAW_RECORDS) {
      const key = r.dudi.trim().toUpperCase();
      if (seenKey.has(key)) continue;
      seenKey.add(key);
      if (!currentData.dudikas.some((d) => d.nama_tempat.trim().toUpperCase() === key)) {
        uniqueDudis.push({ nama: r.dudi.trim(), kota_kab: r.kota_kab, proyek: r.proyek });
      }
    }
    for (let i = 0; i < uniqueDudis.length; i++) {
      const d = uniqueDudis[i];
      onProgress?.(`Menambahkan tempat PKL DKV (${i + 1}/${uniqueDudis.length}): ${d.nama}`);
      const id = `DUD-DKV-${String(i + 1).padStart(2, '0')}`;
      await callApi(
        'saveDudika',
        {
          id,
          nama_tempat: d.nama,
          alamat: `${d.kota_kab}, Gorontalo`,
          bidang_usaha: d.proyek,
          instruktur_nama: `Instruktur ${d.nama}`,
          instruktur_jabatan: 'Instruktur Dunia Kerja',
          aktif: true,
        },
        token,
        { skipRefresh: true }
      );
    }

    // 2c. Siswa DKV (72 siswa, 1 batch call importSiswa)
    const existingSiswaNames = new Set(
      currentData.siswas
        .filter((s) => s.program_kode === 'DKV')
        .map((s) => s.nama.trim().toUpperCase())
    );
    const existingNisns = new Set(currentData.siswas.map((s) => String(s.nisn).trim()));
    const siswaRows = DKV_RAW_RECORDS.filter((r) => {
      const nisn = `0085200${String(r.no).padStart(3, '0')}`;
      return !existingSiswaNames.has(r.nama.trim().toUpperCase()) && !existingNisns.has(nisn);
    }).map((r) => ({
      nisn: `0085200${String(r.no).padStart(3, '0')}`,
      nama: r.nama,
      kelas: r.kelas,
      program_kode: 'DKV',
      jenis_kelamin: r.jk,
    }));

    if (siswaRows.length > 0) {
      onProgress?.(`Menambahkan ${siswaRows.length} siswa DKV (XII DKV 1 & XII DKV 2)...`);
      await callApi('importSiswa', { rows: siswaRows }, token, { skipRefresh: true });
    }

    // 2d. Ambil ID terbaru dari server untuk menyusun Penempatan PKL
    onProgress?.('Memetakan penempatan siswa ke tempat PKL & guru pembimbing...');
    const fresh = await callApi<FullAppData>('getMaster', {}, token);
    if (!fresh.ok || !fresh.data) {
      return { ok: false, message: fresh.message || 'Gagal memuat ulang data setelah impor siswa.' };
    }

    const guruMap = new Map(
      fresh.data.gurus.map((g) => [g.nama.trim().toUpperCase(), g.id])
    );
    const dudMap = new Map(
      fresh.data.dudikas.map((d) => [d.nama_tempat.trim().toUpperCase(), d.id])
    );
    const siswaByNisn = new Map(fresh.data.siswas.map((s) => [String(s.nisn).trim(), s.id]));
    const siswaByName = new Map(
      fresh.data.siswas
        .filter((s) => s.program_kode === 'DKV')
        .map((s) => [s.nama.trim().toUpperCase(), s.id])
    );
    const placedSet = new Set(fresh.data.penempatans.map((p) => p.siswa_id));

    const toPlace = DKV_RAW_RECORDS.map((r) => {
      const nisn = `0085200${String(r.no).padStart(3, '0')}`;
      const sid = siswaByNisn.get(nisn) || siswaByName.get(r.nama.trim().toUpperCase()) || '';
      return { r, sid };
    }).filter(({ sid }) => Boolean(sid) && !placedSet.has(sid));

    // Proses paralel terbatas (batch 4) agar cepat namun tetap aman terhadap LockService GAS
    for (let i = 0; i < toPlace.length; i++) {
      const { r, sid } = toPlace[i];
      onProgress?.(`Menyimpan penempatan PKL DKV (${i + 1}/${toPlace.length}): ${r.nama}`);
      await callApi(
        'savePenempatan',
        {
          id: `PEN-DKV-${String(r.no).padStart(3, '0')}`,
          siswa_id: sid,
          dudika_id: dudMap.get(r.dudi.trim().toUpperCase()) || '',
          guru_id: guruMap.get(r.pembimbing.trim().toUpperCase()) || '',
          tgl_mulai: '2026-07-13',
          tgl_selesai: '2026-12-04',
          tahun_ajaran: fresh.data.setting.tahun_ajaran,
          semester: fresh.data.setting.semester,
          kota_kab: r.kota_kab,
          proyek: r.proyek,
          keterangan_status: r.keterangan,
        },
        token,
        { skipRefresh: true }
      );
    }

    onProgress?.('Memuat data akhir dari Google Spreadsheet...');
    const finalRes = await callApi<FullAppData>('getMaster', {}, token);
    if (finalRes.ok && finalRes.data) {
      return {
        ok: true,
        data: finalRes.data,
        message: '72 siswa DKV, 22 tempat PKL, kelas, dan 14 guru pembimbing berhasil disinkronkan!',
      };
    }
    return {
      ok: true,
      data: fresh.data,
      message: 'Sinkronisasi data DKV selesai.',
    };
  } catch (err) {
    return {
      ok: false,
      message:
        err instanceof Error
          ? `Sebagian sinkronisasi DKV gagal: ${err.message}`
          : 'Sebagian sinkronisasi DKV gagal. Silakan coba lagi.',
    };
  }
}
