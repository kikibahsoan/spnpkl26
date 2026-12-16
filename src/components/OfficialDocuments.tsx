import React from 'react';
import { RaportBundle } from '../types/pkl';
import {
  DEFAULT_ELEMEN_A,
  DEFAULT_ELEMEN_B,
  DEFAULT_ELEMEN_C,
  DEFAULT_TEKS_TP,
  formatTanggalID,
  generateAutoDeskripsi,
  getPredikat,
  roundDisplay,
} from '../utils/grading';
import { LogoProvinsi, LogoSekolah } from './SchoolEmblems';

const stripLeadingNumber = (text: string | undefined | null): string =>
  String(text || '').replace(/^\s*\d+\s*[.)\-:]\s*/, '').trim();

const KopSurat: React.FC<{ bundle: RaportBundle }> = ({ bundle }) => {
  const s = bundle.setting;
  return (
    <div className="mb-3">
      <div className="flex items-center justify-between gap-3 pb-2 border-b-[3px] border-black">
        <div className="w-[78px] flex justify-center shrink-0">
          <LogoProvinsi url={s.logo_provinsi_url} size={72} />
        </div>
        <div className="flex-1 text-center leading-tight">
          <div style={{ fontSize: '12pt' }}>{s.pemerintah}</div>
          <div style={{ fontSize: '13pt', fontWeight: 700 }}>{s.dinas}</div>
          <div style={{ fontSize: '15pt', fontWeight: 700 }}>{s.nama_sekolah}</div>
          <div style={{ fontSize: '9.5pt', marginTop: '2px' }}>
            {s.alamat} &nbsp;&nbsp; posel {s.email}
          </div>
          <div style={{ fontSize: '12pt', fontWeight: 700, marginTop: '1px' }}>{s.kota}</div>
        </div>
        <div className="w-[78px] flex justify-center shrink-0">
          <LogoSekolah url={s.logo_sekolah_url} size={72} />
        </div>
      </div>
      <div className="border-b border-black mt-[2px]" />
    </div>
  );
};

const BlokIdentitas: React.FC<{ bundle: RaportBundle; includeProgram: boolean }> = ({
  bundle,
  includeProgram,
}) => {
  const { siswa, dudika, guru, penempatan, program } = bundle;
  const rows: Array<[string, string]> = [
    ['Nama Peserta Didik', siswa.nama],
    ['NISN', siswa.nisn],
    ['Kelas', siswa.kelas],
  ];
  if (includeProgram) {
    rows.push(['Program Keahlian', program.nama_dicetak]);
  }
  rows.push(
    ['Tempat PKL', dudika.nama_tempat],
    ['Pekerjaan / Proyek', penempatan.proyek || dudika.bidang_usaha || '................................'],
    [
      'Tanggal PKL',
      `Mulai: ${formatTanggalID(penempatan.tgl_mulai)}   Selesai: ${formatTanggalID(penempatan.tgl_selesai)}`,
    ],
    ['Nama Instruktur Dunia Kerja', dudika.instruktur_nama || '................................']
  );
  if (dudika.instruktur_nip && dudika.instruktur_nip.trim()) {
    rows.push(['NIP Instruktur Dunia Kerja', dudika.instruktur_nip.trim()]);
  }
  rows.push(['Nama Guru Pembimbing', guru?.nama || '................................']);

  return (
    <table className="mb-3" style={{ fontSize: '11.5pt', lineHeight: 1.32 }}>
      <tbody>
        {rows.map(([label, val]) => (
          <tr key={label}>
            <td style={{ width: '215px', padding: '1.5px 4px 1.5px 0', verticalAlign: 'top' }}>
              {label}
            </td>
            <td style={{ width: '14px', padding: '1.5px 2px', verticalAlign: 'top' }}>:</td>
            <td style={{ padding: '1.5px 0', verticalAlign: 'top' }}>{val}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
};

const WatermarkDraft: React.FC<{ show: boolean }> = ({ show }) => {
  if (!show) return null;
  return (
    <div className="doc-watermark" aria-hidden="true">
      <span>DRAFT</span>
    </div>
  );
};

/* ==================== DOKUMEN 1: DAFTAR NILAI DARI DUDI (A) ==================== */
export const DokumenNilaiA: React.FC<{ bundle: RaportBundle }> = ({ bundle }) => {
  const { setting, nilaiA, tps, guru, dudika } = bundle;
  const isDraft = !nilaiA || nilaiA.rata_rata === null;
  const labels = [0, 1, 2, 3].map((i) => tps[i]?.label_elemen_A || DEFAULT_ELEMEN_A[i]);
  const scores = nilaiA ? [nilaiA.skor_1, nilaiA.skor_2, nilaiA.skor_3, nilaiA.skor_4] : [null, null, null, null];
  const desks = nilaiA ? [nilaiA.desk_1, nilaiA.desk_2, nilaiA.desk_3, nilaiA.desk_4] : ['', '', '', ''];

  return (
    <article className="doc-sheet mx-auto shadow-sm border border-slate-200">
      <WatermarkDraft show={isDraft} />
      <KopSurat bundle={bundle} />

      <div className="text-center font-bold mb-3" style={{ fontSize: '12pt', lineHeight: 1.3 }}>
        <div>DAFTAR NILAI DARI DUDI (A)</div>
        <div>KONVERSI KE DALAM MATA PELAJARAN PKL</div>
        <div>{setting.nama_sekolah}</div>
        <div>TAHUN PELAJARAN {setting.tahun_ajaran}</div>
      </div>

      <BlokIdentitas bundle={bundle} includeProgram={true} />

      <table className="doc-table mb-3" style={{ fontSize: '11pt' }}>
        <thead>
          <tr>
            <th style={{ width: '40%' }}>ELEMEN MAPEL PKL</th>
            <th style={{ width: '13%' }}>SKOR</th>
            <th style={{ width: '47%' }}>DESKRIPSI</th>
          </tr>
        </thead>
        <tbody>
          {[0, 1, 2, 3].map((idx) => (
            <tr key={idx}>
              <td>{stripLeadingNumber(labels[idx])}</td>
              <td className="text-center tabular-nums font-bold">
                {roundDisplay(scores[idx]) ?? '—'}
              </td>
              <td>{desks[idx] || '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Kehadiran & Keterangan */}
      <div className="grid grid-cols-12 gap-3 mb-4" style={{ fontSize: '11pt' }}>
        <div className="col-span-5">
          <table className="doc-table">
            <thead>
              <tr>
                <th colSpan={2} className="text-left">
                  Kehadiran
                </th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style={{ width: '62%' }}>Sakit</td>
                <td className="tabular-nums">: {nilaiA?.sakit ?? 0} Hari</td>
              </tr>
              <tr>
                <td>Ijin</td>
                <td className="tabular-nums">: {nilaiA?.ijin ?? 0} Hari</td>
              </tr>
              <tr>
                <td>Tanpa Keterangan</td>
                <td className="tabular-nums">: {nilaiA?.alpa ?? 0} Hari</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div className="col-span-7">
          <div className="border border-black p-2 h-full" style={{ minHeight: '92px' }}>
            <div className="font-bold mb-1">Keterangan :</div>
            <div style={{ whiteSpace: 'pre-wrap' }}>{nilaiA?.keterangan || ''}</div>
          </div>
        </div>
      </div>

      {/* Penutup / Tanda Tangan */}
      <div className="mt-5" style={{ fontSize: '11.5pt' }}>
        <div className="text-right pr-6 mb-2">
          {setting.kota_ttd}, {setting.tanggal_cetak}
        </div>
        <div className="grid grid-cols-2 text-center gap-4">
          <div>
            <div>Guru Pembimbing</div>
            <div style={{ height: '62px' }} />
            <div className="font-bold underline">
              ({guru?.nama || '................................'})
            </div>
            {guru?.nip && <div>NIP. {guru.nip}</div>}
          </div>
          <div>
            <div>Instruktur Dunia Kerja</div>
            <div style={{ height: '62px' }} />
            <div className="font-bold underline">
              ({dudika.instruktur_nama || '................................'})
            </div>
            {dudika.instruktur_nip && dudika.instruktur_nip.trim() && (
              <div>NIP. {dudika.instruktur_nip.trim()}</div>
            )}
          </div>
        </div>
      </div>
    </article>
  );
};

/* ==================== DOKUMEN 2: DAFTAR NILAI OBSERVASI (B) ==================== */
export const DokumenNilaiB: React.FC<{ bundle: RaportBundle }> = ({ bundle }) => {
  const { setting, nilaiB, tps, guru, dudika } = bundle;
  const isDraft = !nilaiB || nilaiB.rata_rata === null;
  const labels = [0, 1, 2, 3].map((i) => tps[i]?.label_elemen_B || DEFAULT_ELEMEN_B[i]);
  const scores = nilaiB ? [nilaiB.skor_1, nilaiB.skor_2, nilaiB.skor_3, nilaiB.skor_4] : [null, null, null, null];
  const desks = nilaiB ? [nilaiB.desk_1, nilaiB.desk_2, nilaiB.desk_3, nilaiB.desk_4] : ['', '', '', ''];

  return (
    <article className="doc-sheet mx-auto shadow-sm border border-slate-200">
      <WatermarkDraft show={isDraft} />
      <KopSurat bundle={bundle} />

      <div className="text-center font-bold mb-3" style={{ fontSize: '12pt', lineHeight: 1.3 }}>
        <div>DAFTAR NILAI OBSERVASI (B)</div>
        <div>KONVERSI KE DALAM MATA PELAJARAN PKL</div>
        <div>{setting.nama_sekolah}</div>
        <div>TAHUN PELAJARAN {setting.tahun_ajaran}</div>
        <div style={{ fontSize: '11pt', fontWeight: 600 }}>NO SK : 472/SMKN2Gto-Hubin/VI/2026</div>
      </div>

      <BlokIdentitas bundle={bundle} includeProgram={true} />

      <table className="doc-table mb-3" style={{ fontSize: '11pt' }}>
        <thead>
          <tr>
            <th style={{ width: '40%' }}>ELEMEN MAPEL PKL</th>
            <th style={{ width: '13%' }}>SKOR</th>
            <th style={{ width: '47%' }}>DESKRIPSI</th>
          </tr>
        </thead>
        <tbody>
          {[0, 1, 2, 3].map((idx) => (
            <tr key={idx}>
              <td>{stripLeadingNumber(labels[idx])}</td>
              <td className="text-center tabular-nums font-bold">
                {roundDisplay(scores[idx]) ?? '—'}
              </td>
              <td>{desks[idx] || '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="grid grid-cols-12 gap-3 mb-4" style={{ fontSize: '11pt' }}>
        <div className="col-span-5">
          <table className="doc-table">
            <thead>
              <tr>
                <th colSpan={2} className="text-left">
                  Kehadiran
                </th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style={{ width: '62%' }}>Sakit</td>
                <td className="tabular-nums">: {nilaiB?.sakit ?? 0} Hari</td>
              </tr>
              <tr>
                <td>Ijin</td>
                <td className="tabular-nums">: {nilaiB?.ijin ?? 0} Hari</td>
              </tr>
              <tr>
                <td>Tanpa Keterangan</td>
                <td className="tabular-nums">: {nilaiB?.alpa ?? 0} Hari</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div className="col-span-7">
          <div className="border border-black p-2 h-full" style={{ minHeight: '92px' }}>
            <div className="font-bold mb-1">Keterangan :</div>
            <div style={{ whiteSpace: 'pre-wrap' }}>{nilaiB?.keterangan || ''}</div>
          </div>
        </div>
      </div>

      <div className="mt-5" style={{ fontSize: '11.5pt' }}>
        <div className="text-right pr-6 mb-2">
          {setting.kota_ttd}, {setting.tanggal_cetak}
        </div>
        <div className="grid grid-cols-2 text-center gap-4">
          <div>
            <div>Guru Pembimbing</div>
            <div style={{ height: '62px' }} />
            <div className="font-bold underline">
              ({guru?.nama || '................................'})
            </div>
            {guru?.nip && <div>NIP. {guru.nip}</div>}
          </div>
          <div>
            <div>Instruktur Dunia Kerja</div>
            <div style={{ height: '62px' }} />
            <div className="font-bold underline">
              ({dudika.instruktur_nama || '................................'})
            </div>
            {dudika.instruktur_nip && dudika.instruktur_nip.trim() && (
              <div>NIP. {dudika.instruktur_nip.trim()}</div>
            )}
          </div>
        </div>
      </div>
    </article>
  );
};

/* ==================== DOKUMEN 3: PENILAIAN PRESENTASI (C) ==================== */
export const DokumenNilaiC: React.FC<{ bundle: RaportBundle }> = ({ bundle }) => {
  const { setting, nilaiC, tps, guru, program } = bundle;
  const isDraft = !nilaiC || nilaiC.rata_rata === null;
  const labels = [0, 1, 2, 3].map((i) => tps[i]?.label_elemen_C || DEFAULT_ELEMEN_C[i]);
  const scores = nilaiC ? [nilaiC.skor_1, nilaiC.skor_2, nilaiC.skor_3, nilaiC.skor_4] : [null, null, null, null];
  const desks = nilaiC ? [nilaiC.desk_1, nilaiC.desk_2, nilaiC.desk_3, nilaiC.desk_4] : ['', '', '', ''];

  return (
    <article className="doc-sheet mx-auto shadow-sm border border-slate-200">
      <WatermarkDraft show={isDraft} />
      <KopSurat bundle={bundle} />

      <div className="text-center font-bold mb-3" style={{ fontSize: '12pt', lineHeight: 1.3 }}>
        <div>PENILAIAN UJIAN PRESENTASI DAN ANALISIS PELUANG WIRAUSAHA</div>
        <div>(C)</div>
        <div>
          SEMESTER {setting.semester.toUpperCase()} T.P {setting.tahun_ajaran}
        </div>
      </div>

      <BlokIdentitas bundle={bundle} includeProgram={true} />

      <table className="doc-table mb-4" style={{ fontSize: '11pt' }}>
        <thead>
          <tr>
            <th style={{ width: '38%' }}>ELEMEN MAPEL PKL</th>
            <th style={{ width: '16%' }}>SKOR</th>
            <th style={{ width: '46%' }}>DESKRIPSI</th>
          </tr>
        </thead>
        <tbody>
          {[0, 1, 2, 3].map((idx) => {
            const sc = roundDisplay(scores[idx]);
            const pr = getPredikat(scores[idx]);
            return (
              <tr key={idx}>
                <td>{stripLeadingNumber(labels[idx])}</td>
                <td className="text-center tabular-nums font-bold">
                  {sc !== null ? `${sc} (${pr.huruf})` : '—'}
                </td>
                <td>{desks[idx] || '—'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {/* Petunjuk Penilaian (teks persis Bagian 6.5) */}
      <div className="mb-6" style={{ fontSize: '11pt', lineHeight: 1.4 }}>
        <div className="font-bold">Petunjuk Penilaian:</div>
        <div>Nilai ditulis dengan Angka dan Huruf dengan Kriteria Sebagai berikut :</div>
        <div className="pl-4 mt-1 font-mono" style={{ fontFamily: 'Times New Roman, serif' }}>
          <div>86 – 100 : A (Memuaskan)</div>
          <div>71 – 85 &nbsp;: B (Baik)</div>
          <div>56 – 70 &nbsp;: C (Cukup)</div>
          <div>31 – 55 &nbsp;: D Kurang</div>
        </div>
      </div>

      {/* Penutup: satu penanda tangan */}
      <div className="flex justify-end mt-4" style={{ fontSize: '11.5pt' }}>
        <div className="w-[270px] text-left">
          <div>
            {setting.kota_ttd}, {setting.tanggal_cetak}
          </div>
          <div className="mt-1">Penilai Pembimbing Internal</div>
          <div>{program.nama_dicetak}</div>
          <div style={{ height: '66px' }} />
          <div className="font-bold underline">
            {guru?.nama || '................................'}
          </div>
          <div>NIP. {guru?.nip || '................................'}</div>
        </div>
      </div>
    </article>
  );
};

/* ==================== DOKUMEN 4: REKAP AKHIR PENILAIAN PKL (RAPORT PKL) ==================== */
export const DokumenRekapAkhir: React.FC<{
  bundle: RaportBundle;
  aiCatatan?: string;
  aiCatatanLoading?: boolean;
}> = ({ bundle, aiCatatan, aiCatatanLoading }) => {
  const { setting, rekap, tps, guru, dudika, program, nilaiA, nilaiB, nilaiC } = bundle;
  const isDraft = !rekap.lengkap;

  const pickDesk = (idx: number, teks: string, akhir: number | null): string => {
    const aDesk = [nilaiA?.desk_1, nilaiA?.desk_2, nilaiA?.desk_3, nilaiA?.desk_4][idx]?.trim();
    const bDesk = [nilaiB?.desk_1, nilaiB?.desk_2, nilaiB?.desk_3, nilaiB?.desk_4][idx]?.trim();
    const cDesk = [nilaiC?.desk_1, nilaiC?.desk_2, nilaiC?.desk_3, nilaiC?.desk_4][idx]?.trim();
    if (aDesk) return aDesk;
    if (bDesk) return bDesk;
    if (cDesk) return cDesk;
    if (rekap.lengkap && akhir !== null) {
      return generateAutoDeskripsi(akhir, teks, setting);
    }
    return '—';
  };

  const tpRows = [0, 1, 2, 3].map((idx) => {
    const teks = stripLeadingNumber(tps[idx]?.teks_tp || DEFAULT_TEKS_TP[idx]);
    const akhir = [rekap.tp1_akhir, rekap.tp2_akhir, rekap.tp3_akhir, rekap.tp4_akhir][idx];
    return {
      teks,
      akhir,
      deskripsi: pickDesk(idx, teks, akhir),
    };
  });

  const finalPred = getPredikat(rekap.nilai_akhir);

  const ketA = nilaiA?.keterangan?.trim() || '';
  const ketB = nilaiB?.keterangan?.trim() || '';
  const fallbackCatatan =
    ketA && ketB && ketA !== ketB ? `${ketA}\n${ketB}` : ketA || ketB || '';
  const displayedCatatan = (aiCatatan && aiCatatan.trim()) || fallbackCatatan;

  const sakit = nilaiA?.sakit ?? nilaiB?.sakit ?? 0;
  const ijin = nilaiA?.ijin ?? nilaiB?.ijin ?? 0;
  const alpa = nilaiA?.alpa ?? nilaiB?.alpa ?? 0;
  const fmtAbsen = (val: number) => (val > 0 ? String(val) : '-');

  const cellStyle: React.CSSProperties = {
    verticalAlign: 'middle',
    textAlign: 'left',
  };

  return (
    <article className="doc-sheet mx-auto shadow-sm border border-slate-200">
      <WatermarkDraft show={isDraft} />
      <KopSurat bundle={bundle} />

      <div className="text-center font-bold mb-2.5" style={{ fontSize: '12pt', lineHeight: 1.28 }}>
        <div>REKAP AKHIR PENILAIAN PKL</div>
        <div>
          SEMESTER {setting.semester.toUpperCase()} TP {setting.tahun_ajaran}
        </div>
      </div>

      <BlokIdentitas bundle={bundle} includeProgram={true} />

      {/* Tabel Nilai Raport (60% A + 20% B + 20% C) & Deskripsi — Middle Align & Align Left */}
      <table
        className="doc-table mb-3"
        style={{ fontSize: '10.5pt', border: '1.5px solid #000000' }}
      >
        <thead>
          <tr style={{ backgroundColor: '#d9d9d9' }}>
            <th style={{ ...cellStyle, width: '38%', padding: '6px 8px' }}>
              TUJUAN PEMBELAJARAN
            </th>
            <th style={{ ...cellStyle, width: '12%', padding: '6px 8px' }}>SKOR</th>
            <th style={{ ...cellStyle, width: '50%', padding: '6px 8px' }}>DESKRIPSI</th>
          </tr>
        </thead>
        <tbody>
          {tpRows.map((row, idx) => (
            <tr key={idx}>
              <td style={cellStyle}>{row.teks}</td>
              <td className="tabular-nums font-bold" style={cellStyle}>
                {rekap.lengkap ? (roundDisplay(row.akhir) ?? '—') : '—'}
              </td>
              <td style={cellStyle}>{row.deskripsi}</td>
            </tr>
          ))}
          <tr>
            <td className="font-bold" style={{ ...cellStyle, backgroundColor: '#f3f4f6' }}>
              Nilai Akhir
            </td>
            <td
              className="font-bold tabular-nums"
              style={{ ...cellStyle, backgroundColor: '#f3f4f6' }}
            >
              {rekap.lengkap ? (roundDisplay(rekap.nilai_akhir) ?? '—') : '—'}
            </td>
            <td className="font-bold" style={{ ...cellStyle, backgroundColor: '#f3f4f6' }}>
              {rekap.lengkap
                ? `Predikat: ${finalPred.huruf} (${finalPred.kategori})`
                : 'Nilai belum lengkap'}
            </td>
          </tr>
          <tr>
            <td
              colSpan={3}
              style={{
                ...cellStyle,
                borderTop: '1.5px solid #000000',
                padding: '6px 8px',
                minHeight: '48px',
              }}
            >
              <div className="font-bold mb-1">Catatan:</div>
              <div style={{ whiteSpace: 'pre-wrap', minHeight: '28px' }}>
                {aiCatatanLoading && !displayedCatatan ? (
                  <span className="no-print text-slate-500 italic">
                    Menyusun catatan AI berdasarkan nilai dan rangkuman deskripsi...
                  </span>
                ) : (
                  displayedCatatan || '—'
                )}
              </div>
            </td>
          </tr>
        </tbody>
      </table>

      {/* Kehadiran (kiri bawah tabel, Middle Align & Align Left) */}
      <div className="mb-3" style={{ width: '210px', fontSize: '10.5pt' }}>
        <table className="doc-table">
          <thead>
            <tr style={{ backgroundColor: '#d9d9d9' }}>
              <th colSpan={2} style={{ ...cellStyle, padding: '3px 8px' }}>
                Kehadiran
              </th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style={{ ...cellStyle, width: '68%', padding: '2.5px 8px' }}>Sakit</td>
              <td className="tabular-nums" style={{ ...cellStyle, padding: '2.5px 8px' }}>
                {fmtAbsen(sakit)}
              </td>
            </tr>
            <tr>
              <td style={{ ...cellStyle, padding: '2.5px 8px' }}>Ijin</td>
              <td className="tabular-nums" style={{ ...cellStyle, padding: '2.5px 8px' }}>
                {fmtAbsen(ijin)}
              </td>
            </tr>
            <tr>
              <td style={{ ...cellStyle, padding: '2.5px 8px' }}>Alpa</td>
              <td className="tabular-nums" style={{ ...cellStyle, padding: '2.5px 8px' }}>
                {fmtAbsen(alpa)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Blok Tanda Tangan: Tempat, Tanggal + Guru Pembimbing, Instruktur Dunia Kerja, Ketua Program Keahlian (Rata Tengah) */}
      <div className="mt-3" style={{ fontSize: '11pt', lineHeight: 1.3 }}>
        <div className="grid grid-cols-2 gap-8 text-center">
          <div>
            <div>&nbsp;</div>
            <div>Guru Pembimbing</div>
            <div style={{ height: '50px' }} />
            <div className="font-bold underline">
              {guru?.nama || '................................'}
            </div>
            <div>NIP. {guru?.nip || '................................'}</div>
          </div>
          <div>
            <div>
              {setting.kota_ttd}, {setting.tanggal_cetak}
            </div>
            <div>Instruktur Dunia Kerja</div>
            <div style={{ height: '50px' }} />
            <div className="font-bold underline">
              {dudika.instruktur_nama || '................................'}
            </div>
            {dudika.instruktur_nip && dudika.instruktur_nip.trim() && (
              <div>NIP. {dudika.instruktur_nip.trim()}</div>
            )}
          </div>
        </div>

        <div className="flex justify-center mt-4 text-center">
          <div className="min-w-[260px]">
            <div>Mengetahui,</div>
            <div>Ketua Program Keahlian</div>
            <div>{program.nama_dicetak}</div>
            <div style={{ height: '50px' }} />
            <div className="font-bold underline">
              {program.kaprog_nama || '................................'}
            </div>
            <div>NIP. {program.kaprog_nip || '................................'}</div>
          </div>
        </div>
      </div>
    </article>
  );
};
