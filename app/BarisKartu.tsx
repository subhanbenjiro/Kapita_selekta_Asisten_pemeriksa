import type { Baris } from "@/lib/schema";

// Satu kartu per nilai: status, nilai dengan jenisnya, rujukan, dan bukti harfiah dari dokumen.
export function BarisKartu({ b }: { b: Baris }) {
  return (
    <div className="kartu">
      <div>
        <span className={`lencana b-${b.status}`}>{b.status}</span>
      </div>
      {b.status === "BERHASIL" ? (
        <>
          <div>
            <strong>{b.komponen}</strong> · {b.parameter}
          </div>
          <div>
            <span className="angka">{b.nilai === null ? "-" : `${b.nilai} ${b.satuan}`}</span> <span className="redup">({b.jenis_nilai})</span>
          </div>
          {b.kondisi && <div className="catatan">Kondisi: {b.kondisi}</div>}
          <div className="catatan">Rujukan: {b.rujukan}</div>
          <div className="bukti">{b.bukti}</div>
        </>
      ) : (
        <div>{b.parameter}</div>
      )}
    </div>
  );
}
