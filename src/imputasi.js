// Imputasi, evaluasi, proyeksi, dan klasifikasi risiko.
// Semua perhitungan berjalan di peramban; tidak ada backend.

export const adaNilai = (v) => v !== null && v !== undefined && Number.isFinite(v);

function indeksAda(arr) {
  const out = [];
  arr.forEach((v, i) => { if (adaNilai(v)) out.push(i); });
  return out;
}

// ---------- 1. Interpolasi linier ----------
// Nilai hilang di antara dua nilai diketahui diisi garis lurus.
// Di tepi deret, diisi nilai terdekat.
function linier(arr) {
  const out = arr.slice();
  const ada = indeksAda(arr);
  if (ada.length === 0) return out;
  for (let i = 0; i < arr.length; i++) {
    if (adaNilai(arr[i])) continue;
    let a = null, b = null;
    for (const k of ada) {
      if (k < i) a = k;
      else if (k > i) { b = k; break; }
    }
    if (a === null) out[i] = arr[b];
    else if (b === null) out[i] = arr[a];
    else out[i] = arr[a] + (arr[b] - arr[a]) * (i - a) / (b - a);
  }
  return out;
}

// ---------- 2. Rata-rata bergerak ----------
// Rata-rata tetangga yang diketahui dalam jendela ±w (titik itu sendiri tidak dihitung).
// Bila tidak ada tetangga, dipakai rata-rata global.
function rataBergerak(arr, w = 3) {
  const out = arr.slice();
  const diketahui = arr.filter(adaNilai);
  if (diketahui.length === 0) return out;
  const global = diketahui.reduce((s, v) => s + v, 0) / diketahui.length;
  for (let i = 0; i < arr.length; i++) {
    if (adaNilai(arr[i])) continue;
    let s = 0, c = 0;
    for (let j = Math.max(0, i - w); j <= Math.min(arr.length - 1, i + w); j++) {
      if (j !== i && adaNilai(arr[j])) { s += arr[j]; c++; }
    }
    out[i] = c > 0 ? s / c : global;
  }
  return out;
}

// ---------- 3. Spline kubik alami ----------
function spline(arr) {
  const out = arr.slice();
  const xs = [], ys = [];
  arr.forEach((v, i) => { if (adaNilai(v)) { xs.push(i); ys.push(v); } });
  if (xs.length === 0) return out;
  if (xs.length < 3) return linier(arr);

  const M = turunanKeduaAlami(xs, ys);
  for (let i = 0; i < arr.length; i++) {
    if (adaNilai(arr[i])) continue;
    if (i <= xs[0]) { out[i] = ys[0]; continue; }
    if (i >= xs[xs.length - 1]) { out[i] = ys[ys.length - 1]; continue; }
    let j = 0;
    while (j < xs.length - 2 && i > xs[j + 1]) j++;
    const h = xs[j + 1] - xs[j];
    const A = (xs[j + 1] - i) / h;
    const B = (i - xs[j]) / h;
    out[i] = A * ys[j] + B * ys[j + 1]
      + ((A ** 3 - A) * M[j] + (B ** 3 - B) * M[j + 1]) * h * h / 6;
  }
  return out;
}

// Turunan kedua di tiap titik knot (natural spline), diselesaikan dengan algoritma Thomas.
function turunanKeduaAlami(x, y) {
  const n = x.length;
  const M = new Array(n).fill(0);
  const h = [];
  for (let i = 0; i < n - 1; i++) h.push(x[i + 1] - x[i]);
  const m = n - 2;
  const a = [], b = [], c = [], d = [];
  for (let i = 1; i < n - 1; i++) {
    a.push(h[i - 1]);
    b.push(2 * (h[i - 1] + h[i]));
    c.push(h[i]);
    d.push(6 * ((y[i + 1] - y[i]) / h[i] - (y[i] - y[i - 1]) / h[i - 1]));
  }
  const cp = new Array(m), dp = new Array(m);
  cp[0] = c[0] / b[0];
  dp[0] = d[0] / b[0];
  for (let i = 1; i < m; i++) {
    const den = b[i] - a[i] * cp[i - 1];
    cp[i] = c[i] / den;
    dp[i] = (d[i] - a[i] * dp[i - 1]) / den;
  }
  const sol = new Array(m);
  sol[m - 1] = dp[m - 1];
  for (let i = m - 2; i >= 0; i--) sol[i] = dp[i] - cp[i] * sol[i + 1];
  for (let i = 0; i < m; i++) M[i + 1] = sol[i];
  return M;
}

export const METODE = {
  linier: { nama: "Interpolasi linier", fn: linier },
  rataBergerak: { nama: "Rata-rata bergerak (±3)", fn: rataBergerak },
  spline: { nama: "Spline kubik", fn: spline },
};

// ---------- Evaluasi: sembunyikan sebagian nilai diketahui, imputasi, hitung error ----------
function generator(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rerata = (xs) => {
  const v = xs.filter((x) => Number.isFinite(x));
  return v.length ? v.reduce((s, x) => s + x, 0) / v.length : NaN;
};
const simpanganBaku = (xs) => {
  const v = xs.filter((x) => Number.isFinite(x));
  if (v.length < 2) return NaN;
  const m = v.reduce((s, x) => s + x, 0) / v.length;
  return Math.sqrt(v.reduce((s, x) => s + (x - m) ** 2, 0) / v.length);
};

export function evaluasi(arr, { frak = 0.1, ulang = 20, seed = 42 } = {}) {
  const ada = indeksAda(arr);
  const k = Math.max(1, Math.round(ada.length * frak));
  const kumpul = {};
  for (const m of Object.keys(METODE)) kumpul[m] = { rmse: [], mae: [], mape: [] };

  for (let r = 0; r < ulang; r++) {
    const rnd = generator(seed + r);
    const pool = ada.slice();
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const tahan = pool.slice(0, k);
    const masked = arr.slice();
    tahan.forEach((i) => { masked[i] = null; });

    for (const m of Object.keys(METODE)) {
      const imp = METODE[m].fn(masked);
      let se = 0, ae = 0, pe = 0, pc = 0;
      for (const i of tahan) {
        const e = imp[i] - arr[i];
        se += e * e;
        ae += Math.abs(e);
        if (arr[i] !== 0) { pe += Math.abs(e / arr[i]); pc++; }
      }
      kumpul[m].rmse.push(Math.sqrt(se / k));
      kumpul[m].mae.push(ae / k);
      kumpul[m].mape.push(pc ? (pe / pc) * 100 : NaN);
    }
  }

  const tabel = Object.keys(METODE).map((m) => ({
    kunci: m,
    nama: METODE[m].nama,
    rmse: rerata(kumpul[m].rmse),
    rmseSd: simpanganBaku(kumpul[m].rmse),
    mae: rerata(kumpul[m].mae),
    mape: rerata(kumpul[m].mape),
  }));
  return { tabel, nDiketahui: ada.length, jumlahSembunyi: k, frak, ulang, seed };
}

// ---------- Rekomendasi otomatis ----------
export function rekomendasi(ev, satuan = "") {
  const urut = [...ev.tabel].filter((t) => Number.isFinite(t.rmse)).sort((a, b) => a.rmse - b.rmse);
  const best = urut[0];
  const kedua = urut[1];
  const selisih = kedua ? ((kedua.rmse - best.rmse) / kedua.rmse) * 100 : 100;
  const s = satuan ? " " + satuan : "";
  const teks =
    `${best.nama} direkomendasikan karena RMSE-nya paling kecil ` +
    `(${best.rmse.toFixed(4)}${s}), ${selisih.toFixed(1)}% lebih rendah daripada ` +
    `${kedua.nama} (${kedua.rmse.toFixed(4)}${s}).`;
  const peringatan = selisih < 5
    ? "selisih RMSE dengan metode terdekat kurang dari 5%, sehingga keputusan ini belum tegas."
    : null;
  return { terbaik: best.kunci, teks, peringatan, selisih };
}

// ---------- Proyeksi sederhana: regresi linier dari N titik terakhir ----------
export function proyeksiLinier(seri, N = 14, h = 4) {
  const n = seri.length;
  const xs = [], ys = [];
  for (let i = Math.max(0, n - N); i < n; i++) {
    if (adaNilai(seri[i])) { xs.push(i); ys.push(seri[i]); }
  }
  if (xs.length < 2) return Array(h).fill(seri[n - 1]);
  const mx = xs.reduce((s, x) => s + x, 0) / xs.length;
  const my = ys.reduce((s, y) => s + y, 0) / ys.length;
  let num = 0, den = 0;
  for (let i = 0; i < xs.length; i++) {
    num += (xs[i] - mx) * (ys[i] - my);
    den += (xs[i] - mx) ** 2;
  }
  const b = den ? num / den : 0;
  const a = my - b * mx;
  return Array.from({ length: h }, (_, k) => a + b * (n + k));
}

// ---------- Klasifikasi risiko (aturan buatan sendiri, berbasis ambang −0,4 m) ----------
export const ATURAN = [
  { kelas: "Rendah", kondisi: "Muka air lebih tinggi dari −0,3 m",
    tindakan: "Pantau rutin sesuai jadwal harian. Tidak ada tindakan khusus." },
  { kelas: "Sedang", kondisi: "−0,4 m < muka air ≤ −0,3 m",
    tindakan: "Tingkatkan frekuensi pemantauan dan siapkan regu patroli." },
  { kelas: "Tinggi", kondisi: "−0,6 m < muka air ≤ −0,4 m (di bawah ambang regulasi −0,4 m)",
    tindakan: "Patroli intensif, periksa sekat kanal dan titik panas, siapkan peralatan pemadam." },
  { kelas: "Ekstrem", kondisi: "Muka air ≤ −0,6 m",
    tindakan: "Aktifkan siaga penuh dan koordinasi dengan BPBD serta instansi terkait." },
];

// h7: curah hujan 7 hari terakhir dalam mm (null bila tidak tersedia).
// Bila kurang dari 10 mm, kelas Sedang naik ke Tinggi dan Tinggi naik ke Ekstrem.
export function klasifikasi(wt, h7 = null) {
  let idx;
  if (wt > -0.3) idx = 0;
  else if (wt > -0.4) idx = 1;
  else if (wt > -0.6) idx = 2;
  else idx = 3;
  if (h7 !== null && h7 < 10 && idx >= 1 && idx <= 2) idx++;
  return ATURAN[idx].kelas;
}