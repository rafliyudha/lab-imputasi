// Pembacaan CSV dan deteksi kolom. Sel kosong / "NA" / "NaN" / "-" menjadi null.
const KOSONG = new Set(["", "na", "nan", "null", "n/a", "-", "--"]);

export function deteksiPemisah(baris) {
  const hitung = (c) => (baris.match(new RegExp("\\" + c, "g")) || []).length;
  const kandidat = [",", ";", "\t"].map((c) => [c, hitung(c)]);
  kandidat.sort((a, b) => b[1] - a[1]);
  return kandidat[0][1] > 0 ? kandidat[0][0] : ",";
}

export function keAngka(teks) {
  if (teks === undefined || teks === null) return null;
  let t = String(teks).trim().replace(/^"|"$/g, "");
  if (KOSONG.has(t.toLowerCase())) return null;
  // desimal koma, mis. "-0,35"
  if (/^-?\d+,\d+$/.test(t)) t = t.replace(",", ".");
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

export function parseCSV(teks) {
  const baris = teks.replace(/^﻿/, "").split(/\r?\n/).filter((b) => b.trim() !== "");
  if (baris.length < 2) throw new Error("CSV kosong atau hanya berisi header.");
  const sep = deteksiPemisah(baris[0]);
  const header = baris[0].split(sep).map((h) => h.trim().replace(/^"|"$/g, ""));
  const rows = baris.slice(1).map((b) => b.split(sep).map((s) => s.trim()));
  return { header, rows };
}

const POLA = {
  tanggal: /^(date|tanggal|tgl|waktu|time|datetime)/i,
  WT: /^(wt|water.?table|muka.?air|tma|gwl)/i,
  SM: /^(sm|soil.?moist|kelembapan|kelembaban)/i,
  Rf: /^(rf|rain|curah|ch$|precip)/i,
  Temp: /^(temp|suhu|t$|tair|lst)/i,
};

export function deteksiKolom(header) {
  const peta = {};
  for (const [kunci, re] of Object.entries(POLA)) {
    const i = header.findIndex((h) => re.test(h));
    if (i >= 0) peta[kunci] = i;
  }
  return peta;
}

// Menghasilkan { tanggal: [], seri: {WT:[], SM:[], ...}, peta, header }
export function bangunDataset(teksCSV, petaManual) {
  const { header, rows } = parseCSV(teksCSV);
  const peta = petaManual || deteksiKolom(header);
  const tanggal = rows.map((r, i) =>
    peta.tanggal !== undefined && r[peta.tanggal] ? r[peta.tanggal] : String(i + 1)
  );
  const seri = {};
  for (const k of ["WT", "SM", "Rf", "Temp"]) {
    if (peta[k] !== undefined) seri[k] = rows.map((r) => keAngka(r[peta[k]]));
  }
  if (Object.keys(seri).length === 0) {
    throw new Error("Tidak ada kolom WT/SM/Rf/Temp yang dikenali. Header: " + header.join(", "));
  }
  return { tanggal, seri, peta, header, n: rows.length };
}
