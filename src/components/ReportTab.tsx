import React, { useState, useEffect, useRef } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "../lib/db";
import { FileText, TrendingUp, Sparkles, AlertCircle, Layers, RefreshCw } from "lucide-react";
import { Transaction, UserProfile } from "../types";
import { formatIDR } from "../lib/formatters";

export function ReportTab() {
  const profile = useLiveQuery(() => db.userProfile.get("current"));
  const transactions = useLiveQuery(() => db.transactions.toArray());
  const cache = useLiveQuery(() => db.livingCostEstimateCache.get("current"));

  const [aiNarrative, setAiNarrative] = useState<string>("");
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>("");
  const [clusters, setClusters] = useState<any[]>([]);
  const [cycleBreakdowns, setCycleBreakdowns] = useState<any[]>([]);
  const [fullInsight, setFullInsight] = useState<string>("");
  const [isInsightLoading, setIsInsightLoading] = useState(false);
  const [insightError, setInsightError] = useState("");
  const lastAiCallRef = useRef(0);
  const AI_COOLDOWN_MS = 30000;

  const checkConsent = (): boolean => {
    if (!profile?.aiMode || profile.aiMode === "local") return true;
    return window.confirm("Data pengeluaran Anda akan dikirim ke server AI eksternal untuk dianalisis. Lanjutkan?");
  };


  // Helper to determine cycle key as a range (e.g. "28 Jun–27 Jul 2026")
  const getCycleKey = (timestamp: number, cycleStartDay: number = 25) => {
    const date = new Date(timestamp);
    let year = date.getFullYear();
    let month = date.getMonth(); // 0-11

    // If the day is before the cycleStartDay, it belongs to the previous month's cycle
    if (date.getDate() < cycleStartDay) {
      month -= 1;
      if (month < 0) {
        month = 11;
        year -= 1;
      }
    }

    // Cycle runs from cycleStartDay (this month) to cycleStartDay-1 (next month)
    const startMonth = month;
    const startYear = year;
    let endMonth = month + 1;
    let endYear = year;
    if (endMonth > 11) {
      endMonth = 0;
      endYear += 1;
    }

    const monthNames = [
      "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
      "Jul", "Agt", "Sep", "Okt", "Nov", "Des"
    ];
    const startDay = Math.min(cycleStartDay, new Date(startYear, startMonth + 1, 0).getDate());
    const endDay = Math.min(cycleStartDay - 1 || 1, new Date(endYear, endMonth + 1, 0).getDate());
    return `${startDay} ${monthNames[startMonth]}–${endDay} ${monthNames[endMonth]} ${startYear}`;
  };

  // Sync cache contents to local states
  useEffect(() => {
    if (cache && cache.result) {
      setAiNarrative(cache.result.narrative);
      setClusters(cache.result.clusters || []);
    } else {
      setAiNarrative("");
      setClusters([]);
    }
  }, [cache]);

  // Load cycle composition data reactively on load
  useEffect(() => {
    if (!transactions || !profile) return;

    const cycleStartDay = profile.cycleStartDay || 25;

    // Group all transactions by cycle for the composition breakdown
    const cyclesMap: Record<string, { pokok: number; jajan: number; tetap: number }> = {};
    
    transactions.forEach(t => {
      const cycleKey = getCycleKey(t.timestamp || Date.now(), cycleStartDay);
      if (!cyclesMap[cycleKey]) {
        cyclesMap[cycleKey] = { pokok: 0, jajan: 0, tetap: 0 };
      }
      
      const amt = t.amount || 0;
      if (t.category === "kebutuhan") {
        cyclesMap[cycleKey].pokok += amt;
      } else if (t.category === "keinginan") {
        cyclesMap[cycleKey].jajan += amt;
      } else if (t.category === "tetap") {
        cyclesMap[cycleKey].tetap += amt;
      }
    });

    // Convert cycle breakdowns to sorted array (last 3 cycles)
    const sortedCycles = Object.entries(cyclesMap)
      .map(([key, vals]) => ({
        cycle: key,
        ...vals,
        total: vals.pokok + vals.jajan + vals.tetap
      }))
      .slice(-3); // Get last 3 cycles
    
    setCycleBreakdowns(sortedCycles);
  }, [transactions, profile]);

  const tetapTx = transactions ? transactions.filter(t => t.category === "tetap") : [];
  const currentTetapCount = tetapTx.length;

  const handleGenerate = async () => {
    if (!transactions || !profile) return;

    const now = Date.now();
    if (now - lastAiCallRef.current < AI_COOLDOWN_MS) {
      setError(`Tunggu ${Math.ceil((AI_COOLDOWN_MS - (now - lastAiCallRef.current)) / 1000)} detik sebelum analisis ulang.`);
      return;
    }
    if (!checkConsent()) return;
    lastAiCallRef.current = now;

    setIsLoading(true);
    setError("");
    let processedClusters: any[] = [];
    try {
      const currentTetap = transactions.filter(t => t.category === "tetap");
      const cleanDesc = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
      const tempClusters: any[] = [];

      currentTetap.forEach(tx => {
        const txDesc = cleanDesc(tx.description);
        const txAmt = tx.amount;

        let found = false;
        for (const cluster of tempClusters) {
          const descMatch = cluster.descriptions.some((d: string) => {
            return d === txDesc || d.includes(txDesc) || txDesc.includes(d);
          });

          const avgAmt = cluster.sum / cluster.count;
          const amtDiffRatio = Math.abs(txAmt - avgAmt) / Math.max(txAmt, avgAmt);
          const amtMatch = amtDiffRatio <= 0.10;

          if (descMatch && amtMatch) {
            cluster.transactions.push(tx);
            cluster.amounts.push(txAmt);
            cluster.sum += txAmt;
            cluster.count += 1;
            if (!cluster.descriptions.includes(txDesc)) {
              cluster.descriptions.push(txDesc);
            }
            found = true;
            break;
          }
        }

        if (!found) {
          tempClusters.push({
            name: tx.description,
            descriptions: [txDesc],
            transactions: [tx],
            amounts: [txAmt],
            sum: txAmt,
            count: 1
          });
        }
      });

      processedClusters = tempClusters.map(c => {
        const avg = Math.round(c.sum / c.count);
        const minAmt = Math.min(...c.amounts);
        const maxAmt = Math.max(...c.amounts);
        const isStable = ((maxAmt - minAmt) / Math.max(maxAmt, 1)) <= 0.02;

        return {
          name: c.name,
          avg,
          minAmt,
          maxAmt,
          isStable,
          amounts: c.amounts,
          count: c.count
        };
      });

      const response = await fetch("/api/generate-living-cost-estimate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          userId: "current",
          userName: profile?.name || "Kawan Senrei",
          customCityName: profile?.customCityName || profile?.city || "Lainnya",
          incomeMonthly: profile?.incomeMonthly || 0,
          clusters: processedClusters.map((c, i) => ({
            name: profile?.aiMode && profile.aiMode !== "local" ? `Biaya Tetap #${i + 1}` : c.name,
            averageAmount: c.avg,
            amounts: c.amounts,
            frequency: c.count
          }))
        })
      });

      if (!response.ok) {
        throw new Error("Gagal mengambil analisis AI");
      }

      const data = await response.json();

      // Write results to IndexedDB cache
      await db.livingCostEstimateCache.put({
        id: "current",
        generated_at: Date.now(),
        result: {
          narrative: data.narrative,
          clusters: processedClusters
        },
        based_on_transaction_count: currentTetap.length
      });

      setAiNarrative(data.narrative);
      setClusters(processedClusters);
    } catch (err: any) {
      console.error(err);
      setAiNarrative(`# 📋 Analisis Dasar (Mode Lokal)\n\nMaaf, layanan AI tidak merespons. Berikut ringkasan data yang tersedia:\n\n- **Total biaya tetap**: ${formatIDR(processedClusters.reduce((s: number, c: any) => s + c.avg, 0))}\n- **Jenis pengeluaran**: ${processedClusters.length} item terdeteksi\n\n*Tip Senrei: Periksa koneksi internet atau coba lagi nanti.*`);
      setError("");
    } finally {
      setIsLoading(false);
    }
  };

  const handleFullInsight = async () => {
    if (!transactions || !profile) return;

    const now = Date.now();
    if (now - lastAiCallRef.current < AI_COOLDOWN_MS) {
      setInsightError(`Tunggu ${Math.ceil((AI_COOLDOWN_MS - (now - lastAiCallRef.current)) / 1000)} detik sebelum analisis ulang.`);
      return;
    }
    if (!checkConsent()) return;
    lastAiCallRef.current = now;

    setIsInsightLoading(true);
    setInsightError("");
    let totalSpent = 0, pokok = 0, jajan = 0, tetap = 0, tabungan = 0;
    try {
      const now = Date.now();
      const cycleStartDay = profile.cycleStartDay || 25;
      const income = profile.incomeMonthly || 0;
      totalSpent = 0; pokok = 0; jajan = 0; tetap = 0; tabungan = 0;

      transactions.forEach(t => {
        const amt = t.amount || 0;
        totalSpent += amt;
        if (t.category === "kebutuhan") pokok += amt;
        else if (t.category === "keinginan") jajan += amt;
        else if (t.category === "tetap") tetap += amt;
        else if (t.category === "tabungan") tabungan += amt;
      });

      const dataPayload = {
        incomeMonthly: income,
        totalSpent,
        pokok, jajan, tetap, tabungan,
        cycleBreakdowns: cycleBreakdowns,
        transactionCount: transactions.length,
        topSpendingCategories: [] as { category: string; amount: number }[],
      };

      // Add AI endpoint config from profile
      const body: any = { data: dataPayload };
      if (profile.customAiEndpoint) body.customAiEndpoint = profile.customAiEndpoint;
      if (profile.customAiKey) body.customAiKey = profile.customAiKey;
      if (profile.customAiModel) body.customAiModel = profile.customAiModel;
      if (profile.aiMode) body.aiMode = profile.aiMode;

      const response = await fetch("/api/generate-financial-insight", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (!response.ok) throw new Error("Gagal mengambil analisis AI");
      const data = await response.json();
      setFullInsight(data.narrative || "");
    } catch (err: any) {
      console.error(err);
      const income = profile?.incomeMonthly || 0;
      const total = totalSpent || 0;
      const ratio = income > 0 ? Math.round((total / income) * 100) : 0;
      setFullInsight(`# 📋 Analisis Dasar (Mode Lokal)\n\nMaaf, layanan AI tidak merespons. Berdasarkan data yang tersedia:\n\n- **Total pengeluaran**: ${formatIDR(total)} (${ratio}% dari pendapatan)\n- **Kebutuhan**: ${formatIDR(pokok)}\n- **Keinginan**: ${formatIDR(jajan)}\n- **Biaya tetap**: ${formatIDR(tetap)}\n- **Tabungan**: ${formatIDR(tabungan)}\n\n*Tip Senrei: Periksa koneksi internet atau coba lagi nanti.*`);
      setInsightError("");
    } finally {
      setIsInsightLoading(false);
    }
  };

  return (
    <div className="space-y-6 pb-24">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-black text-[var(--text-primary)] flex items-center gap-2">
            <FileText className="h-6 w-6 text-[var(--accent)]" /> Analisis Biaya & Pola
          </h1>
          <p className="text-xs text-[var(--text-secondary)] mt-1">
            Mesin AI mendeteksi pengeluaran tetap berulang dan fluktuasinya secara real-time.
          </p>
        </div>
      </div>

      {/* Recalculated Emergency Target Alert */}
      {profile?.recalculatedEmergencyNotification && (
        <div className="p-4 bg-[var(--card)] border border-[var(--border)] text-[var(--text-primary)] rounded-2xl flex items-start gap-2.5 text-xs animate-fadeIn shadow-sm">
          <Sparkles className="h-5 w-5 text-[var(--text-secondary)] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-bold text-[var(--text-primary)] text-sm">Dana Darurat Diupdate Otomatis!</p>
            <p className="leading-relaxed font-sans text-[var(--text-secondary)]">
              Berdasarkan riwayat pengeluaran Pokok riil Anda selama <strong>{profile.recalculatedEmergencyNotification.cyclesCount} siklus</strong> terakhir, target Dana Darurat telah disesuaikan dari <strong>{formatIDR(profile.recalculatedEmergencyNotification.oldTarget)}</strong> menjadi <strong>{formatIDR(profile.recalculatedEmergencyNotification.newTarget)}</strong>.
            </p>
            <button 
              onClick={async () => {
                await db.userProfile.update("current", { recalculatedEmergencyNotification: undefined });
              }}
              className="mt-2 text-xs font-bold text-[var(--text-primary)] underline hover:text-[var(--text-primary)] cursor-pointer block"
            >
              Saya Paham, Tutup Notifikasi
            </button>
          </div>
        </div>
      )}

      {/* CONDITIONAL ESTIMATE VIEWS */}
      {!cache ? (
        /* CASE A: Empty Cache State */
        <div className="p-8 bg-[var(--card)] border border-[var(--border)] rounded-3xl text-center space-y-4 shadow-sm animate-fadeIn">
          <div className="h-16 w-16 bg-[var(--accent-light)] rounded-full flex items-center justify-center mx-auto text-[var(--accent)] border border-[var(--accent)]/20">
            <FileText className="h-8 w-8" />
          </div>
          <div className="space-y-1.5 max-w-sm mx-auto">
            <h3 className="text-sm font-bold text-[var(--text-primary)]">Evaluasi Pengeluaran Rutin</h3>
            <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed font-sans">
              Ketuk tombol di bawah untuk mendeteksi item pengeluaran tetap berulang (seperti kos, listrik, Netflix, laundry) dan memprediksi biaya hidup rutin Anda dengan AI.
            </p>
          </div>
          
          <button
            onClick={handleGenerate}
            disabled={isLoading}
            className="px-6 h-11 bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white font-bold text-xs tracking-wide rounded-2xl transition-all shadow-sm active:scale-95 disabled:opacity-40 flex items-center justify-center gap-2 mx-auto cursor-pointer"
          >
            {isLoading ? (
              <>
                <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                <span>Menganalisis...</span>
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4 text-[var(--text-secondary)] fill-teal-400" />
                <span>Analisis Pengeluaran Rutin</span>
              </>
            )}
          </button>
        </div>
      ) : (
        /* CASE B & C: Cache Exists */
        <div className="space-y-6 animate-fadeIn">
          {/* Badge Alert for New Data (Case C) */}
          {currentTetapCount > cache.based_on_transaction_count && (
            <div className="p-4 bg-[var(--warning-text)]/10 border border-amber-200 text-[var(--warning-text)] rounded-2xl flex items-center justify-between gap-3 text-xs animate-fadeIn shadow-sm">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4.5 w-4.5 text-[var(--warning-text)] shrink-0" />
                <span className="font-semibold text-[11px] text-[var(--warning-text)] font-sans">Ada transaksi "Tetap" baru sejak analisis terakhir.</span>
              </div>
              <button
                onClick={handleGenerate}
                disabled={isLoading}
                className="px-3.5 h-8 bg-[var(--warning-text)] hover:bg-amber-700 text-white font-bold text-[10px] rounded-xl transition-all active:scale-95 disabled:opacity-50 flex items-center gap-1 cursor-pointer shrink-0"
              >
                {isLoading ? (
                  <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <RefreshCw className="h-3 w-3" />
                    <span>Perbarui</span>
                  </>
                )}
              </button>
            </div>
          )}

          {/* Quick stats grid */}
          <div className="grid grid-cols-2 gap-4">
            <div className="p-4 bg-[var(--card)] border border-[var(--border)] rounded-2xl shadow-sm">
              <span className="text-[10px] text-[var(--text-secondary)] uppercase font-bold tracking-wider block">
                Pengeluaran Tetap Aktif
              </span>
              <div className="mt-1 flex items-baseline gap-1.5">
                <span className="text-lg font-mono font-black text-[var(--text-primary)]">
                  {formatIDR(clusters.reduce((acc, c) => acc + c.avg, 0))}
                </span>
                <span className="text-[10px] text-[var(--text-muted)]">/siklus</span>
              </div>
              <p className="text-[9px] text-[var(--text-secondary)] mt-1 leading-normal">
                Dihitung dari rata-rata {clusters.length} item tetap yang terdeteksi.
              </p>
            </div>

            <div className="p-4 bg-[var(--card)] border border-[var(--border)] rounded-2xl shadow-sm">
              <span className="text-[10px] text-[var(--text-secondary)] uppercase font-bold tracking-wider block">
                Alokasi Pendapatan
              </span>
              <div className="mt-1 flex items-baseline gap-1.5">
                <span className="text-lg font-mono font-black text-[var(--accent)]">
                  {profile?.incomeMonthly 
                    ? `${Math.round((clusters.reduce((acc, c) => acc + c.avg, 0) / profile.incomeMonthly) * 100)}%`
                    : "0%"
                  }
                </span>
                <span className="text-[10px] text-[var(--text-muted)]">gaji</span>
              </div>
              <p className="text-[9px] text-[var(--text-secondary)] mt-1 leading-normal">
                Rekomendasi alokasi biaya tetap ideal adalah di bawah 50%.
              </p>
            </div>
          </div>

          {/* Reconciliation: Kos/Sewa vs fixedRentAmount */}
          {(() => {
            const fixedRent = profile?.fixedRentAmount || 0;
            const KOS_RE = /\b(?:kos|sewa|kontrakan|kost|kostan)\b/i;
            const cycleStartDay = profile?.cycleStartDay || 25;
            const currentCycleKey = getCycleKey(Date.now(), cycleStartDay);
            const kosTx = (transactions || []).filter(
              (t) =>
                t.category === "tetap" &&
                (KOS_RE.test(t.description || "") ||
                  KOS_RE.test(t.aiDetails?.merchant || "")) &&
                getCycleKey(t.timestamp || Date.now(), cycleStartDay) === currentCycleKey
            );
            if (kosTx.length === 0 || fixedRent <= 0) return null;
            const latestKos = kosTx.sort((a, b) => b.timestamp - a.timestamp)[0];
            const diff = Math.abs(latestKos.amount - fixedRent) / Math.max(fixedRent, 1);
            if (diff <= 0.05) return null;
            return (
              <div className="p-4 bg-[var(--warning-text)]/10 border border-amber-200 rounded-2xl flex items-center justify-between gap-3 text-xs animate-fadeIn shadow-sm">
                <div className="flex items-center gap-2">
                  <AlertCircle className="h-4.5 w-4.5 text-[var(--warning-text)] shrink-0" />
                  <span className="font-sans text-[11px] text-[var(--warning-text)]">
                    Kos kali ini <strong className="font-mono">{formatIDR(latestKos.amount)}</strong>, beda dari estimasi{" "}
                    <strong className="font-mono">{formatIDR(fixedRent)}</strong>. Update jadi acuan baru mulai siklus depan?
                  </span>
                </div>
                <button
                  onClick={async () => {
                    try {
                      await db.userProfile.update("current", { fixedRentAmount: latestKos.amount });
                      if (typeof window !== "undefined") window.location.reload();
                    } catch (e) {
                      console.error(e);
                    }
                  }}
                  className="px-3.5 h-8 bg-[var(--warning-text)] hover:bg-amber-700 text-white font-bold text-[10px] rounded-xl transition-all active:scale-95 shrink-0 cursor-pointer"
                >
                  Update
                </button>
              </div>
            );
          })()}

          {/* AI Narrative Section */}
          <div className="p-5 bg-gradient-to-tr from-[var(--accent)] to-[var(--card)] text-white rounded-3xl border border-[var(--accent)]/30 shadow-md relative overflow-hidden space-y-4">
            <div className="absolute top-0 right-0 w-32 h-32 bg-[var(--accent-light)]0/10 rounded-full blur-2xl -translate-y-6 translate-x-6" />
            
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-[var(--text-secondary)] fill-teal-400" />
                <span className="text-xs uppercase font-black tracking-widest text-emerald-350">Narrative Pattern Engine</span>
              </div>
              <span className="text-[8px] bg-[var(--accent)]/80 text-teal-350 border border-teal-500/20 px-2 py-0.5 rounded-full font-sans uppercase font-bold tracking-wide">
                Verified AI
              </span>
            </div>

            {isLoading ? (
              <div className="space-y-2 py-2 animate-pulse">
                <div className="h-3.5 bg-[var(--card)]/10 rounded-lg w-3/4" />
                <div className="h-3.5 bg-[var(--card)]/10 rounded-lg w-5/6" />
                <div className="h-3.5 bg-[var(--card)]/10 rounded-lg w-2/3" />
              </div>
            ) : error ? (
              <div className="flex items-center gap-2 p-3 bg-red-955/40 border border-red-500/20 rounded-2xl text-xs text-red-300">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <p>{error}</p>
              </div>
            ) : (
              <p className="text-xs leading-relaxed text-[var(--text-muted)] font-sans font-light">
                {aiNarrative}
              </p>
            )}

            {/* Minor link update option (Case B) */}
            {cache && cache.based_on_transaction_count === currentTetapCount && !isLoading && (
              <div className="flex justify-end pt-1">
                <button
                  onClick={handleGenerate}
                  className="text-[9px] text-[var(--accent)] hover:text-white flex items-center gap-1 cursor-pointer transition-all border-b border-dashed border-emerald-500/30 hover:border-white pb-0.5"
                >
                  <RefreshCw className="h-2.5 w-2.5" />
                  <span>Perbarui analisis</span>
                </button>
              </div>
            )}
          </div>

          {/* Clustering Cards */}
          <div className="space-y-3">
            <h2 className="text-xs uppercase font-black tracking-wider text-[var(--text-secondary)] flex items-center gap-1">
              <Layers className="h-3.5 w-3.5" /> Item Tetap Terdeteksi
            </h2>

            {clusters.length === 0 ? (
              <div className="p-6 text-center bg-[var(--card)] border border-[var(--border)] rounded-2xl text-xs text-[var(--text-muted)] font-sans">
                Belum ada item berulang terdeteksi. Catat pengeluaran rutin Anda seperti Kos, Netflix, atau Listrik dengan kategori "Tetap".
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {clusters.map((c, i) => (
                  <div key={i} className="p-4 bg-[var(--card)] border border-[var(--border)] rounded-2xl shadow-sm flex flex-col justify-between space-y-3">
                    <div className="flex justify-between items-start">
                      <div>
                        <h3 className="text-sm font-bold text-[var(--text-primary)] capitalize leading-snug">
                          {c.name}
                        </h3>
                        <p className="text-[10px] text-[var(--text-muted)] mt-0.5">
                          Rata-rata: <strong className="font-mono text-[var(--text-secondary)]">{formatIDR(c.avg)}</strong>
                        </p>
                      </div>
                      <span className={`text-[8px] font-sans uppercase font-bold tracking-wide px-2 py-0.5 rounded-full border ${
                        c.isStable 
                          ? "bg-[var(--accent-light)] border-emerald-250 text-[var(--accent)]" 
                          : "bg-[var(--warning-text)]/10 border-amber-250 text-[var(--warning-text)]"
                      }`}>
                        {c.isStable ? "Stabil" : "Fluktuatif"}
                      </span>
                    </div>

                    <div className="space-y-1.5 pt-2 border-t border-[var(--border-light)]">
                      <div className="flex justify-between text-[8px] uppercase font-bold text-[var(--text-muted)] tracking-wider">
                        <span>Rentang Nominal</span>
                        <span>Frekuensi</span>
                      </div>
                      <div className="flex justify-between items-center text-xs">
                        <span className="font-mono font-medium text-[var(--text-primary)]">
                          {c.isStable ? formatIDR(c.avg) : `${formatIDR(c.minAmt)} - ${formatIDR(c.maxAmt)}`}
                        </span>
                        <span className="font-sans font-bold text-[var(--text-secondary)]">
                          {c.count}x siklus
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Full Financial Insight Section */}
      <div className="p-5 bg-[var(--card)] border border-[var(--border)] rounded-2xl shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xs uppercase font-black tracking-wider text-[var(--text-secondary)] flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" /> AI Insight Penuh
            </h2>
            <p className="text-[10px] text-[var(--text-muted)] mt-0.5 leading-normal">
              Analisis komprehensif seluruh transaksi dengan AI — pola belanja, rasio, dan saran personal.
            </p>
          </div>
          <button
            onClick={handleFullInsight}
            disabled={isInsightLoading}
            className="h-9 px-4 bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white font-bold text-[10px] rounded-xl transition-all active:scale-95 disabled:opacity-40 flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            {isInsightLoading ? (
              <><div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" /> Memproses...</>
            ) : (
              <><Sparkles className="h-3.5 w-3.5" /> {fullInsight ? "Refresh" : "Analisis Sekarang"}</>
            )}
          </button>
        </div>

        {insightError && (
          <div className="p-3 bg-[var(--danger-bg)] border border-[var(--danger-border)] rounded-xl text-xs text-[var(--danger-text)] font-bold flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" /> {insightError}
          </div>
        )}

        {fullInsight && !isInsightLoading && (
          <div className="p-4 bg-gradient-to-tr from-[var(--accent)] to-[var(--card)] text-white rounded-2xl border border-[var(--accent)]/30 shadow-md relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-[var(--accent-light)]0/10 rounded-full blur-2xl -translate-y-6 translate-x-6" />
            <div className="text-xs leading-relaxed text-[var(--text-muted)] font-sans font-light whitespace-pre-line relative z-10 [&_strong]:text-white [&_strong]:font-bold">
              {fullInsight}
            </div>
          </div>
        )}

        {isInsightLoading && (
          <div className="space-y-2 py-2 animate-pulse">
            <div className="h-3.5 bg-[var(--border)] rounded-lg w-3/4" />
            <div className="h-3.5 bg-[var(--border)] rounded-lg w-5/6" />
            <div className="h-3.5 bg-[var(--border)] rounded-lg w-2/3" />
          </div>
        )}
      </div>

      {/* Composition Chart Section (Always visible) */}
      <div className="p-5 bg-[var(--card)] border border-[var(--border)] rounded-2xl shadow-sm space-y-4">
        <div>
          <h2 className="text-xs uppercase font-black tracking-wider text-[var(--text-secondary)] flex items-center gap-1.5">
            <TrendingUp className="h-3.5 w-3.5" /> Komposisi & Tren 3 Siklus Terakhir
          </h2>
          <p className="text-[10px] text-[var(--text-muted)] mt-0.5 leading-normal">
            Breakdown Pokok (kebutuhan), Jajan (keinginan), dan Tetap (kos/rutin) untuk mengukur alokasi.
          </p>
        </div>

        {cycleBreakdowns.length === 0 ? (
          <div className="p-6 text-center text-xs text-[var(--text-muted)] font-sans">
            Butuh histori transaksi minimal 1 siklus untuk menampilkan tren.
          </div>
        ) : (
          <div className="space-y-5">
            {cycleBreakdowns.map((cb, idx) => {
              const pokokPct = cb.total > 0 ? (cb.pokok / cb.total) * 100 : 0;
              const jajanPct = cb.total > 0 ? (cb.jajan / cb.total) * 100 : 0;
              const tetapPct = cb.total > 0 ? (cb.tetap / cb.total) * 100 : 0;

              return (
                <div key={idx} className="space-y-2">
                  <div className="flex justify-between text-xs items-baseline">
                    <span className="font-bold text-[var(--text-primary)]">{cb.cycle}</span>
                    <span className="text-[10px] text-[var(--text-secondary)] font-mono">Total: {formatIDR(cb.total)}</span>
                  </div>

                  {/* Stacked bar */}
                  <div className="w-full h-4 bg-[var(--tab-bar)] rounded-full overflow-hidden flex border border-[var(--border)]">
                    {pokokPct > 0 && (
                      <div 
                        className="h-full bg-[var(--accent)] transition-all duration-300 relative group"
                        style={{ width: `${pokokPct}%` }}
                        title={`Pokok: ${formatIDR(cb.pokok)} (${Math.round(pokokPct)}%)`}
                      />
                    )}
                    {jajanPct > 0 && (
                      <div 
                        className="h-full bg-[var(--warning-text)]/100 transition-all duration-300 relative group"
                        style={{ width: `${jajanPct}%` }}
                        title={`Jajan: ${formatIDR(cb.jajan)} (${Math.round(jajanPct)}%)`}
                      />
                    )}
                    {tetapPct > 0 && (
                      <div 
                        className="h-full bg-[var(--card)]0 transition-all duration-300 relative group"
                        style={{ width: `${tetapPct}%` }}
                        title={`Tetap: ${formatIDR(cb.tetap)} (${Math.round(tetapPct)}%)`}
                      />
                    )}
                  </div>

                  {/* Legend percentage labels */}
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-[9px] font-sans font-semibold text-[var(--text-secondary)]">
                    <div className="flex items-center gap-1">
                      <span className="w-2 h-2 rounded bg-[var(--accent)] block" />
                      <span>Pokok: {formatIDR(cb.pokok)} ({Math.round(pokokPct)}%)</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="w-2 h-2 rounded bg-[var(--warning-text)]/100 block" />
                      <span>Jajan: {formatIDR(cb.jajan)} ({Math.round(jajanPct)}%)</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="w-2 h-2 rounded bg-[var(--card)]0 block" />
                      <span>Tetap: {formatIDR(cb.tetap)} ({Math.round(tetapPct)}%)</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Trend of "Tetap" Bar Chart (Always visible if data exists) */}
      {cycleBreakdowns.length > 0 && cycleBreakdowns.some(c => c.tetap > 0) && (
        <div className="p-5 bg-[var(--card)] border border-[var(--border)] rounded-2xl shadow-sm space-y-4">
          <div>
            <h2 className="text-xs uppercase font-black tracking-wider text-[var(--text-secondary)] flex items-center gap-1.5">
              <TrendingUp className="h-3.5 w-3.5" /> Tren Pengeluaran Tetap Bulanan
            </h2>
            <p className="text-[10px] text-[var(--text-muted)] mt-0.5 leading-normal">
              Jumlah nominal pengeluaran kategori Tetap di tiap siklus.
            </p>
          </div>

          <div className="h-32 w-full flex items-end justify-around border-b border-[var(--border)] pb-2 px-4">
            {cycleBreakdowns.map((cb, idx) => {
              const maxTetap = Math.max(...cycleBreakdowns.map(c => c.tetap), 100000);
              const heightPct = (cb.tetap / maxTetap) * 100;

              return (
                <div key={idx} className="flex flex-col items-center gap-2 h-full justify-end">
                  <span className="text-[9px] font-mono text-[var(--text-secondary)] font-bold">{formatIDR(cb.tetap)}</span>
                  <div 
                    className="w-12 bg-gradient-to-t from-slate-600 to-slate-500 rounded-t-lg transition-all duration-500 hover:opacity-80"
                    style={{ height: `${heightPct * 0.7}%` }} // Scale to fit text
                  />
                  <span className="text-[10px] text-[var(--text-secondary)] font-semibold">{cb.cycle}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
