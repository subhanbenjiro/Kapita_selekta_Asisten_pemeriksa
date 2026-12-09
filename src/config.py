"""Konfigurasi. Angka di bawah adalah TITIK AWAL, putuskan nilai akhir dari hasil uji Anda dan catat alasannya."""
import os
from pathlib import Path
from dotenv import load_dotenv

load_dotenv()
ROOT = Path(__file__).resolve().parent.parent
PDF_MANIFEST = ROOT / "data" / "manifest.json"
INDEX_PATH = ROOT / "index" / "index.pkl"
DRAF_DIR = ROOT / "keluaran" / "draf"
GAGAL_LOG = ROOT / "gagal.jsonl"
PAKAI_LOG = ROOT / "catatan-pemakaian.csv"

MODEL = os.getenv("MODEL", "claude-sonnet-5-5")
TEMPERATURE = 0
MAX_TOKENS = 1000

CHUNK_MAKS = 1500       # karakter; TITIK AWAL
CHUNK_OVERLAP = 150     # karakter; TITIK AWAL
TOP_N = 4               # TITIK AWAL
AMBANG_SKOR = 0.15      # skala TF-IDF, BUKAN 0,75; tentukan dari uji (lihat PANDUAN)
MAKS_LANGKAH_AGEN = 6
RETRY_VALIDASI = 1

TARIF_MASUK = os.getenv("TARIF_MASUK_PER_JUTA")
TARIF_KELUAR = os.getenv("TARIF_KELUAR_PER_JUTA")
