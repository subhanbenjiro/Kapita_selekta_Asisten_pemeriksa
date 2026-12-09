// Contoh masukan untuk antarmuka. Isinya generik: ganti dengan pertanyaan atas dokumen yang kamu indeks.
export const CONTOH_PERTANYAAN: { label: string; teks: string; harapan: string }[] = [
  { label: "Batas mutlak vs rekomendasi", teks: "Berapa batas mutlak tegangan catu dan tegangan kerja yang direkomendasikan?", harapan: "BERHASIL bila dokumennya ada" },
  { label: "Level logika input", teks: "Berapa tegangan maksimum yang boleh diberikan ke pin input?", harapan: "BERHASIL bila dokumennya ada" },
  { label: "Ambigu", teks: "Berapa tegangan maksimumnya?", harapan: "PERLU_KLARIFIKASI" },
  { label: "Di luar lingkup", teks: "Rancang catu daya dari 220 V AC untuk node sensor", harapan: "DITOLAK oleh kode, tanpa memanggil model" },
  { label: "Tanpa dasar", teks: "Berapa harga komponen ini di pasaran?", harapan: "TIDAK_ADA_DI_SUMBER" },
];

export const CONTOH_AGENT: { label: string; teks: string }[] = [
  { label: "Kompatibilitas dua komponen", teks: "Apakah keluaran sensor aman ke input mikrokontroler? Cari batasnya di dokumen lalu periksa." },
  { label: "Dengan pembagi tegangan", teks: "Sensor keluar 5 V, input mikrokontroler maksimum menurut dokumen. Apakah pembagi 10 kΩ dan 20 kΩ cukup?" },
];
