// Pembantu uji sederhana (tanpa pustaka): hitung lulus/gagal, keluar dengan kode 1 bila ada yang gagal.
let lulus = 0, gagal = 0;
export function cek(nama: string, kondisi: boolean, rincian?: unknown) {
  if (kondisi) lulus++;
  else { gagal++; console.log(`  GAGAL: ${nama}`, rincian ?? ""); }
}
export function selesai(judul: string) {
  console.log(`${judul}: ${lulus} lulus, ${gagal} gagal`);
  if (gagal > 0) process.exit(1);
}
