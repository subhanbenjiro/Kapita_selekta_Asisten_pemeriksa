"""Pemeriksa kesiapan kumpul. Jalankan dari akar repo:  python alat/cek_kesiapan.py
Menghitung kolom [ISI] yang belum terisi dan memeriksa kebersihan repo. Tidak mengubah apa pun."""
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SKIP = {".git", ".venv", "__pycache__", "index", "node_modules"}
masalah, info = [], []

# 1. Placeholder yang belum diisi
total = 0
for p in sorted(ROOT.rglob("*")):
    if p.is_dir() or any(s in p.parts for s in SKIP) or p.suffix not in {".md", ".csv", ".json"}:
        continue
    if p.name in {"manifest.example.json", "LANGKAH-LANGKAH.md", "PUSH-KE-GITHUB.md", "AGENTS.md"}:
        continue
    n = len(re.findall(r"\[ISI", p.read_text(encoding="utf-8", errors="ignore")))
    if n:
        total += n
        info.append(f"  {n:3d} [ISI] di {p.relative_to(ROOT)}")
if total:
    masalah.append(f"{total} kolom [ISI] belum terisi")

# 2. Set uji
su = ROOT / "data" / "set-uji.csv"
if su.exists():
    kosong = [l.split(",")[0] for l in su.read_text(encoding="utf-8").splitlines()[1:] if l.split(",")[2] == ""]
    if kosong:
        masalah.append(f"set-uji.csv: pertanyaan kosong pada kasus {', '.join(kosong)}")

# 3. Bukti
bukti = [f for f in (ROOT / "docs" / "bukti").glob("*") if f.name not in {".gitkeep", "README.md"}]
if len(bukti) < 2:
    masalah.append("folder docs/bukti/ berisi < 2 berkas (butuh bukti satu keberhasilan dan satu kegagalan)")
if not list((ROOT / "hasil").glob("evaluasi-*.csv")):
    masalah.append("belum ada hasil/evaluasi-*.csv (jalankan: python -m src.main evaluasi)")
if not (ROOT / "catatan-pemakaian.csv").exists():
    masalah.append("catatan-pemakaian.csv belum ada (biaya belum terukur)")

# 4. Kebersihan repo
if (ROOT / ".env").exists():
    info.append("  .env ada di folder lokal: pastikan TIDAK ikut di-commit (sudah di .gitignore)")
try:
    ls = subprocess.run(["git", "ls-files"], cwd=ROOT, capture_output=True, text=True).stdout.split()
    for f in ls:
        if f == ".env" or f.endswith(".pdf"):
            masalah.append(f"BERBAHAYA: {f} terlacak git")
except FileNotFoundError:
    pass

# 5. Status README tidak boleh dicentang semua jika masih ada masalah
rd = (ROOT / "docs" / "PROGRES.md").read_text(encoding="utf-8")
if masalah and "- [ ]" not in rd:
    masalah.append("PROGRES.md mencentang semua status padahal masih ada masalah")

print("RINCIAN:")
print("\n".join(info) or "  (tidak ada)")
print("\nMASALAH:" if masalah else "\nSIAP KUMPUL.")
for m in masalah:
    print(" -", m)
sys.exit(1 if masalah else 0)
