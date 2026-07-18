import React, { useState, useCallback } from "react";
import { db, getPersonalFundingInstances } from "../lib/db";
import { analyzeTransactions, applyMigration, type MigrationReport, type ApplyResult } from "../../scripts/migratePaymentRegistry";
import { Overlay } from "./ui/Overlay";

/**
 * MigrationAudit — STAGING ONLY (akses via URL hash #migration).
 * Step 1: read-only report (analyzeTransactions).
 * Step 2: backfill apply (applyMigration) — aman-by-default, butuh centang konfirmasi.
 */
export default function MigrationAudit() {
  const [report, setReport] = useState<MigrationReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [applying, setApplying] = useState(false);
  const [applyResult, setApplyResult] = useState<ApplyResult | null>(null);
  const [confirmBug02, setConfirmBug02] = useState(false);
  const [confirmKeyword, setConfirmKeyword] = useState(false);

  const run = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [txs, personal] = await Promise.all([
        db.transactions.toArray(),
        getPersonalFundingInstances(),
      ]);
      const r = analyzeTransactions(txs as any, personal);
      setReport(r);
    } catch (e: any) {
      setError(e?.message || String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  const apply = useCallback(async () => {
    if (!confirmBug02 && !confirmKeyword) {
      setError("Centang minimal satu opsi konfirmasi sebelum apply.");
      return;
    }
    setApplying(true);
    setError(null);
    setApplyResult(null);
    try {
      const [txs, personal] = await Promise.all([
        db.transactions.toArray(),
        getPersonalFundingInstances(),
      ]);
      const res = await db.transaction("rw", db.transactions, async () => {
        return applyMigration(txs as any, personal, {
          fixBug02Candidates: confirmBug02,
          fixKeywordMapped: confirmKeyword,
        });
      });
      setApplyResult(res);
    } catch (e: any) {
      setError(e?.message || String(e));
    } finally {
      setApplying(false);
    }
  }, [confirmBug02, confirmKeyword]);

  const close = () => {
    window.location.hash = "";
    window.location.reload();
  };

  return (
    <Overlay onClick={close}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[80vh] overflow-y-auto bg-[var(--card)] border border-[var(--border)] rounded-2xl p-5 shadow-xl space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-[var(--text-primary)]">Migration Audit — Payment Registry</h2>
          <button onClick={close} className="text-[var(--text-secondary)] text-xs underline cursor-pointer">Tutup</button>
        </div>

        <p className="text-[9px] text-[var(--text-secondary)] leading-normal">
          READ-ONLY. Tidak mengubah database. Jalankan di environment staging, salin laporan, konfirmasi manual sebelum backfill.
        </p>

        <button
          onClick={(e) => { e.stopPropagation(); run(); }}
          disabled={loading}
          className="w-full h-10 rounded-xl bg-[var(--accent)] text-white font-bold text-xs hover:bg-[var(--accent-hover)] disabled:opacity-40 cursor-pointer"
        >
          {loading ? "Menganalisis..." : "Jalankan Analisis"}
        </button>

        {error && <p className="text-[10px] text-[var(--danger-text)]">{error}</p>}

        {report && (
          <div className="space-y-2 text-[10px]">
            <div className="grid grid-cols-2 gap-2">
              <div className="p-2 rounded-lg bg-[var(--tab-bar)]">
                <div className="text-[var(--text-muted)]">Total transaksi</div>
                <div className="font-mono font-bold text-[var(--text-primary)]">{report.total}</div>
              </div>
              <div className="p-2 rounded-lg bg-[var(--tab-bar)]">
                <div className="text-[var(--text-muted)]">Punya fundingSource</div>
                <div className="font-mono font-bold text-[var(--text-primary)]">{report.rowsWithFundingSource}</div>
              </div>
              <div className="p-2 rounded-lg bg-[var(--tab-bar)]">
                <div className="text-[var(--text-muted)]">Sudah cocok registry</div>
                <div className="font-mono font-bold text-[var(--accent)]">{report.rowsMappedClean}</div>
              </div>
              <div className="p-2 rounded-lg bg-[var(--warning-text)]/10">
                <div className="text-[var(--warning-text)]">Potensi salah (BUG-02)</div>
                <div className="font-mono font-bold text-[var(--warning-text)]">{report.rowsPotentiallyWrong}</div>
              </div>
              <div className="p-2 rounded-lg bg-[var(--tab-bar)]">
                <div className="text-[var(--text-muted)]">Unmapped (string bebas)</div>
                <div className="font-mono font-bold text-[var(--text-primary)]">{report.rowsUnmapped}</div>
              </div>
            </div>

            <div className="max-h-64 overflow-y-auto border border-[var(--border)] rounded-lg">
              <table className="w-full text-left">
                <thead className="sticky top-0 bg-[var(--card)] text-[var(--text-muted)]">
                  <tr>
                    <th className="p-1.5">#</th>
                    <th className="p-1.5">Lama</th>
                    <th className="p-1.5">→ Map</th>
                    <th className="p-1.5">Alasan</th>
                  </tr>
                </thead>
                <tbody>
                  {report.details.map((d, i) => (
                    <tr key={i} className="border-t border-[var(--border)]">
                      <td className="p-1.5 font-mono">{d.id}</td>
                      <td className="p-1.5">{d.oldFundingSource || "-"}</td>
                      <td className="p-1.5 font-mono text-[var(--accent)]">{d.mappedTo || "—"}</td>
                      <td className="p-1.5 text-[8px] text-[var(--text-secondary)] max-w-[140px]">{d.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {report && (report.rowsPotentiallyWrong > 0 || report.rowsUnmapped > 0) && (
          <div className="space-y-2 p-3 rounded-xl bg-[var(--warning-text)]/10 border border-[var(--border)]">
            <p className="text-[9px] font-bold text-[var(--warning-text)] uppercase tracking-wider">Backfill (ubah DB)</p>
            <p className="text-[8.5px] text-[var(--text-secondary)] leading-normal">
              Hanya row yang termap jelas yang diubah. Row ambigu (Cash Wallet + keyword CC) &amp; string tak dikenal TIDAK diubah kecuali kamu centang konfirmasi di bawah.
            </p>
            <label className="flex items-start gap-2 text-[9px] text-[var(--text-primary)] cursor-pointer">
              <input type="checkbox" checked={confirmKeyword} onChange={(e) => setConfirmKeyword(e.target.checked)} className="mt-0.5 accent-[var(--accent)]" />
              <span>Fix row string bebas yang termap via keyword ke registry ({report.rowsUnmapped} kandidat)</span>
            </label>
            <label className="flex items-start gap-2 text-[9px] text-[var(--text-primary)] cursor-pointer">
              <input type="checkbox" checked={confirmBug02} onChange={(e) => setConfirmBug02(e.target.checked)} className="mt-0.5 accent-[var(--accent)]" />
              <span>Fix row BUG-02 (Cash Wallet padahal ada keyword CC/PayLater) — berisiko, pastikan memang benar</span>
            </label>
            <button
              onClick={(e) => { e.stopPropagation(); apply(); }}
              disabled={applying || (!confirmBug02 && !confirmKeyword)}
              className="w-full h-9 rounded-xl bg-[var(--warning-text)] text-white font-bold text-xs hover:opacity-90 disabled:opacity-40 cursor-pointer"
            >
              {applying ? "Memproses..." : "Apply Backfill"}
            </button>
          </div>
        )}

        {applyResult && (
          <div className="p-3 rounded-xl bg-[var(--tab-bar)] text-[9px] space-y-1">
            <p className="font-bold text-[var(--text-primary)]">Hasil Backfill:</p>
            <p>Diubah: <strong className="text-[var(--accent)]">{applyResult.changed}</strong> row</p>
            <p>Dilewati (BUG-02 ambigu): {applyResult.skippedBug02}</p>
            <p>Dilewati (unmapped/aman): {applyResult.skippedUnmapped}</p>
            {applyResult.errors.length > 0 && (
              <p className="text-[var(--danger-text)]">Error: {applyResult.errors.join("; ")}</p>
            )}
          </div>
        )}
      </div>
    </Overlay>
  );
}
