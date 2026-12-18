// Metode imputasi + evaluasi. Semua fungsi bersih (tidak mengubah input).
// Nilai hilang = null.

export const adaNilai = (v) => v !== null && v !== undefined && Number.isFinite(v);

function indeksDiketahui(arr) {
  const idx = [];
  arr.forEach((v, i) => adaNilai(v) && idx.push(i));
  return idx;
}

// 1) Interpolasi linier. Gap di tepi diisi nilai diketahui terdekat (tanpa ekstrapolasi garis).
export function linier(arr) {
  const out = arr.slice();
  const ik = indeksDiketahui(arr);
  if (ik.length === 0) return out;
  for (let i = 0; i < arr.length; i++) {
    if (adaNilai(arr[i])) continue;
    let k = i - 1; while (k >= 0 && !adaNilai(arr[k])) k--;
    let a = i + 1; while (a < arr.length && !adaNilai(arr[a])) a++;
    if (k < 0) out[i] = arr[a];
    else if (a >= arr.length) out[i] = arr[k];
    else out[i] = arr[k] + (arr[a] - arr[k]) * ((i - k) / (a - k));
  }
  return out;
}

// 2) Rata-rata bergerak: rata-rata tetangga diketahui dalam jendela ±w.
// Jika tidak ada tetangga (gap panjang), dipakai rata-rata global (keterbatasan, dicatat).
export function rataBergerak(arr, w = 3) {
  const ik = indeksDiketahui(arr);
  if (ik.length === 0) return arr.slice();
  const global = ik.reduce((s, i) => s + arr[i], 0) / ik.length;
  return arr.map((v, i) => {
    if (adaNilai(v)) return v;
    let s = 0, c = 0;
    for (let j = Math.max(0, i - w); j <= Math.min(arr.length - 1, i + w); j++) {
      if (j !== i && adaNilai(arr[j])) { s += arr[j]; c++; }
    }
    return c ? s / c : global;
  });
}

// 3) Spline kubik alami melalui titik diketahui (eksternal tepi: nilai terdekat).
export function spline(arr) {
  const out = arr.slice();
  const ik = indeksDiketahui(arr);
  const n = ik.length;
  if (n === 0) return out;
  if (n < 3) return linier(arr);
  const x = ik, y = ik.map((i) => arr[i]);
  const h = [], al = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) h[i] = x[i + 1] - x[i];
  for (let i = 1; i < n - 1; i++) al[i] = (3 / h[i]) * (y[i + 1] - y[i]) - (3 / h[i - 1]) * (y[i] - y[i - 1]);
  const l = new Array(n).fill(1), mu = new Array(n).fill(0), z = new Array(n).fill(0);
  for (let i = 1; i < n - 1; i++) {
    l[i] = 2 * (x[i + 1] - x[i - 1]) - h[i - 1] * mu[i - 1];
    mu[i] = h[i] / l[i];
    z[i] = (al[i] - h[i - 1] * z[i - 1]) / l[i];
  }
  const c = new Array(n).fill(0), b = [], d = [];
  for (let j = n - 2; j >= 0; j--) {
    c[j] = z[j] - mu[j] * c[j + 1];
    b[j] = (y[j + 1] - y[j]) / h[j] - (h[j] * (c[j + 1] + 2 * c[j])) / 3;
    d[j] = (c[j + 1] - c[j]) / (3 * h[j]);
  }
  let seg = 0;
  for (let i = 0; i < arr.length; i++) {
    if (adaNilai(arr[i])) continue;
    if (i < x[0]) { out[i] = y[0]; continue; }
    if (i > x[n - 1]) { out[i] = y[n - 1]; continue; }
    while (seg < n - 2 && i > x[seg + 1]) seg++;
    const dx = i - x[seg];
    out[i] = y[seg] + b[seg] * dx + c[seg] * dx * dx + d[seg] * dx * dx * dx;
  }
  return out;
}

export const METODE = {
  linier: { nama: "Interpolasi linier", fn: (a) => linier(a) },
  rataBergerak: { nama: "Rata-rata bergerak (±3)", fn: (a) => rataBergerak(a, 3) },
  spline: { nama: "Spline kubik", fn: (a) => spline(a) },
};

// PRNG deterministik (mulberry32) agar hasil reproducible
export function buatRNG(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Pilih `jumlah` indeks acak tanpa pengulangan (Fisher–Yates parsial)
function sampel(daftar, jumlah, rng) {
  const a = daftar.slice();
  for (let i = 0; i < jumlah; i++) {
    const j = i + Math.floor(rng() * (a.length - i));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.slice(0, jumlah);
}

export function hitungError(asli, dugaan) {
  let se = 0, ae = 0, ape = 0, nm = 0, n = 0;
  for (let i = 0; i < asli.length; i++) {
    if (!adaNilai(dugaan[i])) continue;
    const e = dugaan[i] - asli[i];
    se += e * e; ae += Math.abs(e); n++;
    if (asli[i] !== 0) { ape += Math.abs(e / asli[i]); nm++; } // nilai 0 dilewati untuk MAPE
  }
  return {
    n,
    rmse: n ? Math.sqrt(se / n) : NaN,
    mae: n ? ae / n : NaN,
    mape: nm ? (ape / nm) * 100 : NaN,
  };
}

// Evaluasi: sembunyikan `frak` nilai diketahui, imputasi ulang, bandingkan. Diulang `ulang` kali.
export function evaluasi(arr, { frak = 0.1, ulang = 20, seed = 42, metode = METODE } = {}) {
  const diketahui = indeksDiketahui(arr);
  const jumlah = Math.max(1, Math.round(diketahui.length * frak));
  const hasil = {};
  for (const k of Object.keys(metode)) hasil[k] = { rmse: [], mae: [], mape: [] };
  const rng = buatRNG(seed);
  for (let r = 0; r < ulang; r++) {
    const sembunyi = sampel(diketahui, jumlah, rng);
    const uji = arr.slice();
    sembunyi.forEach((i) => (uji[i] = null));
    const asliSembunyi = sembunyi.map((i) => arr[i]);
    for (const [k, m] of Object.entries(metode)) {
      const dug = m.fn(uji);
      const e = hitungError(asliSembunyi, sembunyi.map((i) => dug[i]));
      if (Number.isFinite(e.rmse)) hasil[k].rmse.push(e.rmse);
      if (Number.isFinite(e.mae)) hasil[k].mae.push(e.mae);
      if (Number.isFinite(e.mape)) hasil[k].mape.push(e.mape);
    }
  }
  const rata = (v) => (v.length ? v.reduce((s, x) => s + x, 0) / v.length : NaN);
  const sd = (v) => {
    if (v.length < 2) return NaN;
    const m = rata(v);
    return Math.sqrt(v.reduce((s, x) => s + (x - m) ** 2, 0) / (v.length - 1));
  };
  const tabel = Object.entries(hasil).map(([k, h]) => ({
    kunci: k, nama: metode[k].nama,
    rmse: rata(h.rmse), rmseSd: sd(h.rmse), mae: rata(h.mae), mape: rata(h.mape),
  }));
  return { tabel, jumlahSembunyi: jumlah, ulang, seed, frak, nDiketahui: diketahui.length };
}

// Rekomendasi otomatis: RMSE terkecil; peringatan jika selisih < 5% terhadap peringkat kedua.
export function rekomendasi(ev, satuan = "") {
  const urut = ev.tabel.filter((t) => Number.isFinite(t.rmse)).sort((a, b) => a.rmse - b.rmse);
  if (urut.length === 0) return { terbaik: null, teks: "Evaluasi tidak dapat dihitung (data diketahui terlalu sedikit).", peringatan: null };
  const [b, k] = urut;
  const f = (x) => x.toFixed(4);
  let teks = `${b.nama} direkomendasikan karena memiliki RMSE terkecil (${f(b.rmse)}${satuan ? " " + satuan : ""}`;
  if (Number.isFinite(b.mape)) teks += `, MAPE ${b.mape.toFixed(2)}%`;
  teks += `) dari rata-rata ${ev.ulang} kali penyembunyian acak ${Math.round(ev.frak * 100)}% nilai (seed ${ev.seed}).`;
  let peringatan = null;
  if (k) {
    const selisih = ((k.rmse - b.rmse) / k.rmse) * 100;
    teks += ` RMSE ${k.nama} adalah ${f(k.rmse)}, lebih tinggi ${selisih.toFixed(1)}%.`;
    if (selisih < 5) peringatan = `Selisih RMSE antara ${b.nama} dan ${k.nama} hanya ${selisih.toFixed(1)}% (< 5%): perbedaannya kecil, pilihan metode tidak sepenuhnya tegas.`;
  }
  return { terbaik: b.kunci, teks, peringatan };
}

// Proyeksi sederhana: regresi linier dari N titik terakhir, h langkah ke depan
export function proyeksiLinier(seri, N = 14, h = 4) {
  const ujung = seri.slice(-Math.min(N, seri.length));
  const n = ujung.length;
  const xs = ujung.map((_, i) => i);
  const mx = (n - 1) / 2, my = ujung.reduce((s, v) => s + v, 0) / n;
  let sxy = 0, sxx = 0;
  xs.forEach((x, i) => { sxy += (x - mx) * (ujung[i] - my); sxx += (x - mx) ** 2; });
  const b = sxx ? sxy / sxx : 0, a = my - b * mx;
  return Array.from({ length: h }, (_, j) => a + b * (n + j));
}

// Klasifikasi risiko berbasis ambang muka air -0,4 m (PP 57/2016) + eskalasi hujan
export const ATURAN = [
  { kelas: "Rendah", kondisi: "WT ≥ −0,30 m", tindakan: "Pantau rutin; jaga tinggi muka air di kanal." },
  { kelas: "Sedang", kondisi: "−0,40 m ≤ WT < −0,30 m", tindakan: "Tingkatkan frekuensi pemantauan; periksa sekat kanal." },
  { kelas: "Tinggi", kondisi: "−0,60 m ≤ WT < −0,40 m (di bawah ambang regulasi)", tindakan: "Siagakan regu patroli; basahi ulang lahan bila memungkinkan." },
  { kelas: "Ekstrem", kondisi: "WT < −0,60 m", tindakan: "Status siaga: patroli intensif dan koordinasi pemadaman." },
];
export const URUTAN_KELAS = ["Rendah", "Sedang", "Tinggi", "Ekstrem"];
export function klasifikasi(wt, hujan7hari = null) {
  if (!adaNilai(wt)) return null;
  let i = wt >= -0.3 ? 0 : wt >= -0.4 ? 1 : wt >= -0.6 ? 2 : 3;
  // eskalasi satu tingkat bila WT di bawah -0,3 m dan hujan 7 hari terakhir sangat sedikit (< 10 mm)
  if (i >= 1 && i < 3 && adaNilai(hujan7hari) && hujan7hari < 10) i += 1;
  return URUTAN_KELAS[i];
}
