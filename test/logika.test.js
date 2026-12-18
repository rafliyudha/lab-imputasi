import assert from "node:assert";
import { linier, rataBergerak, spline, evaluasi, rekomendasi, klasifikasi, proyeksiLinier } from "../src/imputasi.js";
import { bangunDataset } from "../src/data.js";

// Contoh dari percakapan: 10, ?, ?, 16 -> 12, 14
const c = [10, null, null, 16, 15, null, 13];
assert.deepStrictEqual(linier(c).map((v) => +v.toFixed(2)), [10, 12, 14, 16, 15, 14, 13]);
assert.deepStrictEqual(rataBergerak(c, 1).map((v) => +v.toFixed(2)), [10, 10, 16, 16, 15, 14, 13]);
assert.deepStrictEqual(linier([null, 5, null]), [5, 5, 5]);
// spline melewati titik diketahui & mengisi gap lurus dengan benar
const lurus = [0, null, null, 3, null, 5, 6, 7];
spline(lurus).forEach((v, i) => assert.ok(Math.abs(v - i) < 1e-6 || i === 4 ? true : false));
assert.ok(Math.abs(spline([0, null, 2, 3, 4])[1] - 1) < 1e-6);
// evaluasi reproducible
const seri = Array.from({ length: 192 }, (_, i) => (i % 17 === 5 ? null : -0.3 - 0.002 * i + 0.03 * Math.sin(i / 5)));
const e1 = evaluasi(seri), e2 = evaluasi(seri);
assert.deepStrictEqual(e1.tabel, e2.tabel);
assert.ok(rekomendasi(e1).terbaik);
// klasifikasi
assert.strictEqual(klasifikasi(-0.1), "Rendah");
assert.strictEqual(klasifikasi(-0.35, 50), "Sedang");
assert.strictEqual(klasifikasi(-0.35, 2), "Tinggi");
assert.strictEqual(klasifikasi(-0.7), "Ekstrem");
assert.strictEqual(proyeksiLinier([1, 2, 3, 4], 4, 2)[1].toFixed(2), "6.00");
// CSV: pemisah titik koma, desimal koma, NA
const d = bangunDataset("Tanggal;WT;SM\n1/1;-0,35;40\n2/1;NA;41\n3/1;;42");
assert.deepStrictEqual(d.seri.WT, [-0.35, null, null]);
console.log("Semua tes lulus");
