import { FullAppData } from '../types/pkl';
import { DKV_GURU_LIST, DKV_RAW_RECORDS, getOfficialDkvNisn, makeDudiKey } from '../data/dkvData';
import { callApi } from './api';

export interface SyncDkvResult {
  ok: boolean;
  data?: FullAppData;
  message: string;
}

/**
 * Menyinkronkan seluruh 72 data resmi PKL DKV (14 Guru Pembimbing, 25 entri Tempat PKL / Instruktur DUDIKA,
 * 72 Siswa kelas XII DKV 1 & XII DKV 2, serta 72 Penempatan PKL beserta Pekerjaan/Proyek) secara idempoten.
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
        'Seluruh 72 data PKL DKV (siswa, tempat PKL, instruktur DUDI, pekerjaan/proyek, dan pembimbing) berhasil disinkronkan.',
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

    // 2b. Tempat PKL / DUDIKA DKV unik per pasangan (nama_tempat, instruktur_nama)
    const uniquePairs: Array<{
      nama: string;
      kota_kab: string;
      proyek: string;
      instruktur: string;
    }> = [];
    const seenPair = new Set<string>();
    for (const r of DKV_RAW_RECORDS) {
      const pairKey = makeDudiKey(r.dudi, r.pembimbing_dudi);
      if (seenPair.has(pairKey)) continue;
      seenPair.add(pairKey);
      uniquePairs.push({
        nama: r.dudi.trim(),
        kota_kab: r.kota_kab,
        proyek: r.proyek,
        instruktur: r.pembimbing_dudi.trim(),
      });
    }

    const usedExistingIds = new Set<string>();
    let nextNewIdx = currentData.dudikas.length + 1;
    for (let i = 0; i < uniquePairs.length; i++) {
      const item = uniquePairs[i];
      const pairKey = makeDudiKey(item.nama, item.instruktur);
      const exactMatch = currentData.dudikas.find(
        (d) => makeDudiKey(d.nama_tempat, d.instruktur_nama || '') === pairKey
      );
      if (exactMatch) {
        usedExistingIds.add(exactMatch.id);
        continue;
      }
      // Cocokkan DUDIKA lama (termasuk PERC. RENDER -> RENDER PRODUCTION) yang belum dipakai
      const legacyMatch = currentData.dudikas.find(
        (d) =>
          !usedExistingIds.has(d.id) &&
          (d.nama_tempat.trim().toUpperCase() === item.nama.toUpperCase() ||
            (item.nama.toUpperCase() === 'RENDER PRODUCTION' &&
              d.nama_tempat.trim().toUpperCase() === 'PERC. RENDER'))
      );

      const id = legacyMatch ? legacyMatch.id : `DUD-DKV-${String(nextNewIdx++).padStart(2, '0')}`;
      usedExistingIds.add(id);
      onProgress?.(`Memperbarui tempat PKL & instruktur (${i + 1}/${uniquePairs.length}): ${item.nama}`);
      await callApi(
        'saveDudika',
        {
          id,
          nama_tempat: item.nama,
          alamat: legacyMatch?.alamat || `${item.kota_kab}, Gorontalo`,
          bidang_usaha: item.proyek,
          instruktur_nama: item.instruktur,
          instruktur_nip: legacyMatch?.instruktur_nip || '',
          instruktur_jabatan: legacyMatch?.instruktur_jabatan || 'Instruktur Dunia Kerja',
          instruktur_telp: legacyMatch?.instruktur_telp || '',
          aktif: true,
        },
        token,
        { skipRefresh: true }
      );
    }

    // 2c. Siswa DKV (72 siswa) + Update NISN resmi bila berbeda
    const existingSiswaByName = new Map(
      currentData.siswas
        .filter((s) => s.program_kode === 'DKV')
        .map((s) => [s.nama.trim().toUpperCase(), s])
    );
    const existingNisns = new Set(currentData.siswas.map((s) => String(s.nisn).trim()));
    const siswaRows = DKV_RAW_RECORDS.filter((r) => {
      const nisn = getOfficialDkvNisn(r.nama, r.no);
      return !existingSiswaByName.has(r.nama.trim().toUpperCase()) && !existingNisns.has(nisn);
    }).map((r) => ({
      nisn: getOfficialDkvNisn(r.nama, r.no),
      nama: r.nama,
      kelas: r.kelas,
      program_kode: 'DKV',
      jenis_kelamin: r.jk,
    }));

    if (siswaRows.length > 0) {
      onProgress?.(`Menambahkan ${siswaRows.length} siswa DKV...`);
      await callApi('importSiswa', { rows: siswaRows }, token, { skipRefresh: true });
    }

    // Perbarui NISN siswa DKV yang sudah ada jika belum sesuai daftar resmi
    const nisnUpdates = DKV_RAW_RECORDS.map((r) => ({
      row: r,
      existing: existingSiswaByName.get(r.nama.trim().toUpperCase()),
      officialNisn: getOfficialDkvNisn(r.nama, r.no),
    })).filter(
      (item) =>
        item.existing &&
        item.officialNisn &&
        String(item.existing.nisn || '').trim() !== item.officialNisn
    );

    for (let i = 0; i < nisnUpdates.length; i++) {
      const { existing, officialNisn } = nisnUpdates[i];
      if (!existing) continue;
      onProgress?.(
        `Memperbarui NISN (${i + 1}/${nisnUpdates.length}): ${existing.nama}`
      );
      await callApi(
        'saveSiswa',
        {
          id: existing.id,
          nisn: officialNisn,
          nama: existing.nama,
          kelas: existing.kelas,
          program_kode: 'DKV',
          tahun_ajaran: existing.tahun_ajaran || currentData.setting.tahun_ajaran,
          aktif: existing.aktif !== false,
          jenis_kelamin: existing.jenis_kelamin || '',
        },
        token,
        { skipRefresh: true }
      );
    }

    // 2d. Ambil ID terbaru dari server untuk menyusun/memperbarui Penempatan PKL
    onProgress?.('Memperbarui penempatan, instruktur DUDI, dan pekerjaan/proyek...');
    const fresh = await callApi<FullAppData>('getMaster', {}, token);
    if (!fresh.ok || !fresh.data) {
      return { ok: false, message: fresh.message || 'Gagal memuat ulang data dari server.' };
    }

    const guruMap = new Map(fresh.data.gurus.map((g) => [g.nama.trim().toUpperCase(), g.id]));
    const dudByPair = new Map(
      fresh.data.dudikas.map((d) => [makeDudiKey(d.nama_tempat, d.instruktur_nama || ''), d.id])
    );
    const dudByName = new Map(
      fresh.data.dudikas.map((d) => [d.nama_tempat.trim().toUpperCase(), d.id])
    );
    const siswaByNisn = new Map(fresh.data.siswas.map((s) => [String(s.nisn).trim(), s.id]));
    const siswaByName = new Map(
      fresh.data.siswas
        .filter((s) => s.program_kode === 'DKV')
        .map((s) => [s.nama.trim().toUpperCase(), s.id])
    );
    const penBySiswa = new Map(fresh.data.penempatans.map((p) => [p.siswa_id, p]));

    for (let i = 0; i < DKV_RAW_RECORDS.length; i++) {
      const r = DKV_RAW_RECORDS[i];
      const nisn = getOfficialDkvNisn(r.nama, r.no);
      const sid = siswaByNisn.get(nisn) || siswaByName.get(r.nama.trim().toUpperCase()) || '';
      if (!sid) continue;

      const targetDudikaId =
        dudByPair.get(makeDudiKey(r.dudi, r.pembimbing_dudi)) ||
        dudByName.get(r.dudi.trim().toUpperCase()) ||
        '';
      const targetGuruId = guruMap.get(r.pembimbing.trim().toUpperCase()) || '';
      const existingPen = penBySiswa.get(sid);

      const needsSave =
        !existingPen ||
        existingPen.dudika_id !== targetDudikaId ||
        existingPen.guru_id !== targetGuruId ||
        (existingPen.kota_kab || '') !== r.kota_kab ||
        (existingPen.proyek || '') !== r.proyek ||
        (existingPen.keterangan_status || '') !== r.keterangan;

      if (!needsSave) continue;

      onProgress?.(`Memperbarui penempatan (${i + 1}/${DKV_RAW_RECORDS.length}): ${r.nama}`);
      await callApi(
        'savePenempatan',
        {
          id: existingPen?.id || `PEN-DKV-${String(r.no).padStart(3, '0')}`,
          siswa_id: sid,
          dudika_id: targetDudikaId,
          guru_id: targetGuruId,
          tgl_mulai: existingPen?.tgl_mulai || '2026-07-13',
          tgl_selesai: existingPen?.tgl_selesai || '2026-12-04',
          tahun_ajaran: existingPen?.tahun_ajaran || fresh.data.setting.tahun_ajaran,
          semester: existingPen?.semester || fresh.data.setting.semester,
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
        message: `Seluruh 72 data PKL DKV berhasil disinkronkan${nisnUpdates.length > 0 ? ` (${nisnUpdates.length} NISN diperbarui sesuai daftar resmi)` : ''}!`,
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
