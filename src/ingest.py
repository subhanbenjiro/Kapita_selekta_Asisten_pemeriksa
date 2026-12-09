"""PDF -> chunk. Tabel dijaga utuh sedapat mungkin: pemisahan di judul bagian, bukan di tengah blok angka."""
import json
import re
from dataclasses import dataclass, asdict

from pypdf import PdfReader
from . import config

HEADING = re.compile(r"^\s*(\d+(\.\d+)*\s+[A-Z][^\n]{3,80}|[A-Z][A-Z \-/&]{6,60})\s*$")


@dataclass
class Chunk:
    id: str
    komponen: str
    dokumen: str
    jenis: str
    halaman: int
    bagian: str
    teks: str


def _potong(teks: str, maks: int, overlap: int):
    if len(teks) <= maks:
        return [teks]
    out, i = [], 0
    while i < len(teks):
        out.append(teks[i:i + maks])
        i += maks - overlap
    return out


def chunk_pdf(item: dict, mulai_id: int = 0):
    reader = PdfReader(config.ROOT / item["file"])
    hasil, n = [], mulai_id
    for no, hal in enumerate(reader.pages, start=1):
        teks = hal.extract_text() or ""
        bagian, buf = "(awal halaman)", []
        blok = []
        for baris in teks.splitlines():
            if HEADING.match(baris) and buf:
                blok.append((bagian, "\n".join(buf)))
                buf = []
            if HEADING.match(baris):
                bagian = baris.strip()
            buf.append(baris)
        if buf:
            blok.append((bagian, "\n".join(buf)))
        for bag, isi in blok:
            if len(isi.strip()) < 30:
                continue
            for bagian_teks in _potong(isi, config.CHUNK_MAKS, config.CHUNK_OVERLAP):
                hasil.append(Chunk(f"c{n:04d}", item["komponen"], item["dokumen"], item["jenis"], no, bag, bagian_teks))
                n += 1
    return hasil


def semua_chunk():
    manifest = json.loads(config.PDF_MANIFEST.read_text(encoding="utf-8"))
    chunks = []
    for item in manifest:
        chunks += chunk_pdf(item, len(chunks))
    return chunks


def ke_dict(chunks):
    return [asdict(c) for c in chunks]
