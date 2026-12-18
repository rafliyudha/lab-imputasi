import Chart from "chart.js/auto";
import { bangunDataset } from "./data.js";
import {
  METODE, adaNilai, evaluasi, rekomendasi, proyeksiLinier, klasifikasi, ATURAN,
} from "./imputasi.js";

const $ = (id) => document.getElementById(id);

// Satuan Rf di data. Nilai maksimal sekitar 0,14, jadi kemungkinan besar meter.
// Setelah dosen mengonfirmasi satuannya, sesuaikan: jika sudah mm, pakai "mm" dan 1.
const RF_SATUAN = "m";
const RF_KE_MM = 1000;

const SATUAN = { WT: "m", SM: "", Rf: RF_SATUAN, Temp: "°C" };
const NAMA = { WT: "Muka air tanah (WT)", SM: "Kelembapan tanah (SM)", Rf: "Curah hujan (Rf)", Temp: "Suhu (Temp)" };
const WARNA = { linier: "#2f6b4f", rataBergerak: "#2b6cb0", spline: "#8e44ad" };
const fmt = (v, d = 3) => (adaNilai(v) ? v.toFixed(d) : "—");

let data = null, grafik = null, hasil = null;
const aktif = new Set(["linier", "rataBergerak"]);

async function muatBawaan() {
  try {
    const r = await fetch("/data/sabangau.csv");
    if (!r.ok) throw new Error("HTTP " + r.status);
    await terapkan(await r.text(), "public/data/sabangau.csv");
  } catch (e) {
    $("status").textContent =
      "Dataset bawaan belum ada (" + e.message + "). Taruh CSV dosen di public/data/sabangau.csv atau unggah lewat tombol di atas.";
  }
}

async function terapkan(teks, sumber) {
  try {
    data = bangunDataset(teks);
  } catch (e) {
    $("status").textContent = "Gagal membaca CSV: " + e.message;
    return;
  }
  const sel = $("variabel");
  sel.innerHTML = "";
  Object.keys(data.seri).forEach((k) => sel.add(new Option(NAMA[k], k)));
  if (data.seri.WT) sel.value = "WT";
  $("status").textContent = `Sumber: ${sumber} · ${data.n} baris · kolom dikenali: ${Object.keys(data.seri).join(", ")}.`;
  hitung();
}

function hitung() {
  if (!data) return;
  const k = $("variabel").value;
  const asli = data.seri[k];
  const opsi = {
    frak: Math.min(30, Math.max(5, +$("frak").value || 10)) / 100,
    ulang: Math.min(100, Math.max(1, +$("ulang").value || 20)),
    seed: +$("seed").value || 42,
  };
  const imputasi = {};
  for (const [m, d] of Object.entries(METODE)) imputasi[m] = d.fn(asli);
  const ev = evaluasi(asli, opsi);
  const rek = rekomendasi(ev, SATUAN[k]);
  hasil = { k, asli, imputasi, ev, rek };
  gambarPilihMetode();
  gambarGrafik();
  gambarTabelData();
  gambarEval();
  gambarProyeksi();
  gambarAturan();
  gambarMetodologi();
}

function gambarPilihMetode() {
  const w = $("pilihMetode");
  w.innerHTML = "";
  for (const [m, d] of Object.entries(METODE)) {
    const l = document.createElement("label");
    const c = document.createElement("input");
    c.type = "checkbox"; c.checked = aktif.has(m);
    c.onchange = () => { c.checked ? aktif.add(m) : aktif.delete(m); gambarGrafik(); };
    l.append(c, document.createTextNode(d.nama));
    w.append(l);
  }
}

function gambarGrafik() {
  const { asli, imputasi, k } = hasil;
  const labels = data.tanggal;
  const ds = [{
    label: "Data asli", data: asli.map((v) => (adaNilai(v) ? v : null)),
    borderColor: "#8a948e", backgroundColor: "#8a948e", pointRadius: 1.5, borderWidth: 1.5, spanGaps: false,
  }];
  for (const m of aktif) {
    ds.push({
      label: METODE[m].nama, data: imputasi[m].map((v, i) => (adaNilai(asli[i]) ? null : v)),
      borderColor: WARNA[m], backgroundColor: WARNA[m], showLine: false, pointRadius: 4,
      pointStyle: m === "linier" ? "circle" : m === "spline" ? "triangle" : "rectRot",
    });
  }
  if (grafik) grafik.destroy();
  grafik = new Chart($("grafik"), {
    type: "line",
    data: { labels, datasets: ds },
    options: {
      responsive: true, maintainAspectRatio: false, animation: false,
      interaction: { mode: "index", intersect: false },
      scales: {
        x: { ticks: { maxTicksLimit: 8, autoSkip: true } },
        y: { title: { display: true, text: NAMA[k] + (SATUAN[k] ? ` (${SATUAN[k]})` : "") } },
      },
      plugins: { legend: { position: "bottom" } },
    },
  });
}

function gambarTabelData() {
  const { asli, imputasi } = hasil;
  const ms = Object.keys(METODE);
  let h = `<tr><th>Tanggal</th><th>Asli</th>${ms.map((m) => `<th>${METODE[m].nama}</th>`).join("")}</tr>`;
  data.tanggal.forEach((t, i) => {
    const hl = !adaNilai(asli[i]);
    h += `<tr><td>${t}</td><td class="${hl ? "hilang" : ""}">${hl ? "hilang" : fmt(asli[i])}</td>${ms.map((m) => `<td>${hl ? fmt(imputasi[m][i]) : ""}</td>`).join("")}</tr>`;
  });
  $("tabelData").innerHTML = h;
  $("jmlRow").textContent = data.n + " · " + asli.filter((v) => !adaNilai(v)).length + " hilang";
}

function gambarEval() {
  const { ev, rek, k } = hasil;
  $("penjelasEval").textContent =
    `Dari ${ev.nDiketahui} nilai diketahui, ${ev.jumlahSembunyi} (${Math.round(ev.frak * 100)}%) disembunyikan secara acak, diimputasi ulang, lalu dibandingkan dengan nilai aslinya. Diulang ${ev.ulang} kali (seed ${ev.seed}) dan dirata-rata. Nilai asli 0 dilewati pada MAPE.`;
  let h = `<tr><th>Metode</th><th>RMSE${SATUAN[k] ? " (" + SATUAN[k] + ")" : ""}</th><th>± SD</th><th>MAE</th><th>MAPE (%)</th></tr>`;
  ev.tabel.forEach((t) => {
    h += `<tr class="${t.kunci === rek.terbaik ? "terbaik" : ""}"><td>${t.nama}${t.kunci === rek.terbaik ? " ★" : ""}</td><td>${fmt(t.rmse, 4)}</td><td>${fmt(t.rmseSd, 4)}</td><td>${fmt(t.mae, 4)}</td><td>${fmt(t.mape, 2)}</td></tr>`;
  });
  $("tabelError").innerHTML = h;
  $("rekom").textContent = "Rekomendasi otomatis: " + rek.teks;
  const p = $("peringatan");
  p.hidden = !rek.peringatan;
  p.textContent = rek.peringatan ? "⚠ " + rek.peringatan : "";
}

function gambarProyeksi() {
  const box = $("penjelasProyeksi"), tb = $("tabelProyeksi");
  const wt = data.seri.WT;
  if (!wt) { box.textContent = "Kolom muka air (WT) tidak ditemukan, proyeksi dan klasifikasi tidak dapat dihitung."; tb.innerHTML = ""; return; }
  const m = hasil.k === "WT" ? hasil.rek.terbaik : null;
  const kunci = m || evaluasi(wt, { frak: 0.1, ulang: 20, seed: 42 }).tabel.sort((a, b) => a.rmse - b.rmse)[0].kunci;
  const penuh = METODE[kunci].fn(wt);
  const N = 14, proy = proyeksiLinier(penuh, N, 4);
  box.textContent = `Seri WT diisi memakai ${METODE[kunci].nama} (terbaik menurut RMSE), lalu diproyeksikan h = 4 langkah dengan regresi linier dari ${N} titik terakhir. Dipilih karena sederhana, transparan, dan cukup untuk tren jangka sangat pendek; tidak menangkap pola musiman atau lonjakan hujan.`;
  const rf = data.seri.Rf ? METODE[kunci].fn(data.seri.Rf) : null;
  // Curah hujan 7 hari terakhir dalam mm, untuk aturan eskalasi
  const h7 = rf ? rf.slice(-7).reduce((s, v) => s + v, 0) * RF_KE_MM : null;
  let h = "<tr><th>Langkah</th><th>WT (m)</th><th>Kelas</th><th class='kiri'>Tindakan</th></tr>";
  const hari = klasifikasi(penuh[penuh.length - 1], h7);
  h += `<tr><td>Terakhir (data)</td><td>${fmt(penuh[penuh.length - 1])}</td><td><span class="kelas k-${hari}">${hari}</span></td><td class="kiri">${ATURAN.find((a) => a.kelas === hari).tindakan}</td></tr>`;
  proy.forEach((v, i) => {
    const c = klasifikasi(v, h7);
    h += `<tr><td>t+${i + 1}</td><td>${fmt(v)}</td><td><span class="kelas k-${c}">${c}</span></td><td class="kiri">${ATURAN.find((a) => a.kelas === c).tindakan}</td></tr>`;
  });
  tb.innerHTML = h;
}

function gambarAturan() {
  let h = "<tr><th>Kelas</th><th class='kiri'>Kondisi muka air</th><th class='kiri'>Rekomendasi</th></tr>";
  ATURAN.forEach((a) => (h += `<tr><td><span class="kelas k-${a.kelas}">${a.kelas}</span></td><td class="kiri">${a.kondisi}</td><td class="kiri">${a.tindakan}</td></tr>`));
  h += `<tr><td>Eskalasi</td><td class="kiri" colspan="2">Naik satu kelas (Sedang→Tinggi, Tinggi→Ekstrem) bila hujan 7 hari terakhir &lt; 10 mm. Ambang −0,4 m mengacu PP No. 57 Tahun 2016; batas lain adalah aturan buatan sendiri.</td></tr>`;
  $("tabelAturan").innerHTML = h;
}

function gambarMetodologi() {
  $("isiMetodologi").innerHTML = `
  <p><b>Sumber data.</b> 192 pengamatan harian lahan gambut Sabangau, Kalimantan Tengah, dibagikan dosen dalam format CSV. Tidak ada data yang dikarang. Sel kosong atau "NA" dibaca sebagai nilai hilang.</p>
  <p><b>Metode.</b> Imputasi memakai interpolasi linier, rata-rata bergerak (jendela ±3 hari, hanya tetangga yang diketahui), dan spline kubik alami. Untuk membandingkannya, sekitar 10% nilai yang diketahui disembunyikan secara acak (seed tetap, 20 ulangan), diimputasi ulang, lalu dihitung RMSE, MAE, dan MAPE terhadap nilai aslinya. Metode ber-RMSE terkecil direkomendasikan otomatis; bila selisih dengan peringkat kedua kurang dari 5%, aplikasi memberi peringatan. Proyeksi 4 langkah memakai regresi linier dari 14 titik terakhir, dan kelas risiko ditentukan dari ambang muka air −0,4 m dengan eskalasi bila hujan sepekan sangat kecil.</p>
  <p><b>Asumsi.</b> Pola data yang hilang diasumsikan mirip pola data yang diketahui, dan penyembunyian acak mewakili kekosongan alami.</p>
  <p><b>Keterbatasan.</b></p>
  <ul>
    <li>Gap tunggal acak lebih mudah ditebak daripada gap panjang sensor mati, sehingga error evaluasi cenderung lebih optimistis daripada kondisi lapangan.</li>
    <li>Gap di tepi deret diisi nilai terdekat, dan rata-rata bergerak memakai rata-rata global bila tidak ada tetangga dalam jendela.</li>
    <li>MAPE tidak stabil bila nilai mendekati nol (nilai 0 dilewati), sehingga RMSE dijadikan acuan utama.</li>
    <li>Proyeksi linier tidak memodelkan musim atau hujan mendadak.</li>
  </ul>
  <p><b>Bukan alat peringatan resmi.</b> Aplikasi ini adalah tugas pembelajaran dan tidak boleh dipakai sebagai dasar keputusan operasional pemadaman kebakaran.</p>
  <p><b>Sumber dan pustaka.</b> Mahdiyasa et al. (2025), Ecological Informatics, doi:10.1016/j.ecoinf.2025.103532; Taufik et al. (2022), Agricultural and Forest Meteorology; paket R peatfr (sebagai rujukan konsep, kode tidak disalin); Syam'ani (2025), Pemrosesan Citra Penginderaan Jauh Berbasis Python dan Google Earth Engine, Vol. 1 (ULM Press); PP No. 57 Tahun 2016; Chart.js; Vite.</p>`;
}

function ekspor() {
  if (!hasil) return;
  const ms = Object.keys(METODE);
  const baris = [["tanggal", hasil.k + "_asli", ...ms.map((m) => hasil.k + "_" + m)].join(",")];
  data.tanggal.forEach((t, i) => baris.push([t, adaNilai(hasil.asli[i]) ? hasil.asli[i] : "", ...ms.map((m) => hasil.imputasi[m][i].toFixed(4))].join(",")));
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([baris.join("\n")], { type: "text/csv" }));
  a.download = `imputasi_${hasil.k}.csv`;
  a.click();
}

["variabel", "frak", "ulang", "seed"].forEach((id) => $(id).addEventListener("change", hitung));
$("ekspor").addEventListener("click", ekspor);
$("berkas").addEventListener("change", async (e) => {
  const f = e.target.files[0];
  if (f) await terapkan(await f.text(), f.name);
});
muatBawaan();