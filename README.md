# Lab Perbandingan Imputasi (Konsep 4)

Aplikasi web statis untuk UAS Sistem Informasi Kehutanan: Sistem Informasi Peringatan Dini Kebakaran Lahan Gambut.
Konsep: **Lab Perbandingan Imputasi**, untuk analis data. Mencakup W1–W6.

## Cara menjalankan
1. Taruh CSV dari dosen di `public/data/sabangau.csv` (kolom dikenali otomatis: tanggal, WT, SM, Rf, Temp; pemisah `,` atau `;`, desimal titik atau koma, kosong/NA = hilang).
2. `npm install`
3. `npm run dev` (pengembangan) atau `npm run build` (hasil di `dist/`)
4. `npm test` menjalankan tes logika imputasi dan evaluasi.

Deploy: push ke repositori GitHub publik, impor di Vercel (preset Vite, tanpa environment variable).

## Fitur
- W1: tabel dan grafik deret waktu, nilai hilang ditandai.
- W2: interpolasi linier, rata-rata bergerak (±3), spline kubik; data asli vs hasil imputasi pada grafik.
- W3: sembunyikan 10% nilai diketahui (seed tetap, 20 ulangan), tabel RMSE/MAE/MAPE, rekomendasi metode otomatis dengan peringatan bila selisih < 5%.
- W4: proyeksi 4 langkah dengan regresi linier dari 14 titik terakhir.
- W5: empat kelas risiko berbasis WT −0,4 m, eskalasi oleh hujan 7 hari, aturan ditampilkan.
- W6: halaman metodologi dan keterbatasan.
- Bonus: unggah CSV sendiri dan ekspor hasil imputasi ke CSV.

## Ringkasan satu halaman
Isi setelah memakai dataset Sabangau: metode terbaik = ___ (RMSE = ___, MAPE = ___%); aturan klasifikasi = lihat tabel aturan di aplikasi; keterbatasan = lihat bagian Metodologi.

## Tangkapan layar
(tambahkan setelah deploy)

## Sumber dan pustaka
Mahdiyasa et al. (2025) doi:10.1016/j.ecoinf.2025.103532; Taufik et al. (2022); paket R peatfr (rujukan konsep saja, kode tidak disalin); Syam'ani (2025) modul ULM Press; PP 57/2016; Chart.js; Vite.
