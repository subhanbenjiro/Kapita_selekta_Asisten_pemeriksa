"""Pemakaian:
  python -m src.main ingest            # PDF -> indeks
  python -m src.main tanya "pertanyaan"
  python -m src.main agen "permintaan berlangkah"
  python -m src.main evaluasi
"""
import json
import sys

from . import agent, evaluate, ingest, pipeline, rag, schema


def main(argv):
    if len(argv) < 2:
        print(__doc__)
        return
    cmd = argv[1]
    if cmd == "ingest":
        chunks = ingest.ke_dict(ingest.semua_chunk())
        rag.Retriever(chunks).simpan()
        print(f"{len(chunks)} chunk diindeks.")
        return
    r = rag.Retriever.muat()
    if cmd == "tanya":
        print(json.dumps(pipeline.jawab(" ".join(argv[2:]), r), ensure_ascii=False, indent=2))
    elif cmd == "agen":
        teks, terambil = agent.jalankan_agen(" ".join(argv[2:]), r)
        print(teks)
        try:
            print("Validasi:", schema.validasi(json.loads(teks), terambil) or "lolos")
        except json.JSONDecodeError:
            print("Validasi: keluaran akhir bukan JSON")
    elif cmd == "evaluasi":
        evaluate.jalankan(r)
    else:
        print(__doc__)


if __name__ == "__main__":
    main(sys.argv)
