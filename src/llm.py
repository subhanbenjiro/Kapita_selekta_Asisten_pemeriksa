"""Pembungkus pemanggilan model + pencatatan pemakaian token untuk laporan biaya."""
import csv
import time

import anthropic

from . import config

_klien = None


def klien():
    global _klien
    if _klien is None:
        _klien = anthropic.Anthropic()  # membaca ANTHROPIC_API_KEY dari lingkungan
    return _klien


def catat(tok_masuk: int, tok_keluar: int, label: str = ""):
    biaya = ""
    if config.TARIF_MASUK and config.TARIF_KELUAR:
        biaya = (tok_masuk * float(config.TARIF_MASUK) + tok_keluar * float(config.TARIF_KELUAR)) / 1e6
    baru = not config.PAKAI_LOG.exists()
    with open(config.PAKAI_LOG, "a", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        if baru:
            w.writerow(["waktu", "model", "label", "token_masuk", "token_keluar", "biaya"])
        w.writerow([time.strftime("%Y-%m-%d %H:%M:%S"), config.MODEL, label, tok_masuk, tok_keluar, biaya])


def panggil(system: str, messages: list, tools=None, label: str = ""):
    kw = dict(model=config.MODEL, max_tokens=config.MAX_TOKENS, temperature=config.TEMPERATURE,
              system=system, messages=messages)
    if tools:
        kw["tools"] = tools
    r = klien().messages.create(**kw)
    catat(r.usage.input_tokens, r.usage.output_tokens, label)
    return r


def teks_dari(r) -> str:
    return "".join(b.text for b in r.content if getattr(b, "type", "") == "text")
