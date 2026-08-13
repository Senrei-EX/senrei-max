import React, { useState, useEffect, useRef, useMemo } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db, getMonthlyInstallmentCommitment } from "../lib/db";
import ReactMarkdown from "react-markdown";
import { FileText, TrendingUp, Sparkles, AlertCircle, Layers, RefreshCw } from "lucide-react";
import { Transaction, UserProfile } from "../types";
import { getCycleInfo, getEffectiveCycle, getCycleStartDate } from "../lib/dailyBudget";
import { formatIDR } from "../lib/formatters";
import { resolveMerchantCategoryRobust } from "../lib/merchantClassifier";
import { useToast, confirmAsync } from "./ui/Toast";

export function ReportTab() {
  const profile = useLiveQuery(() => db.userProfile.get("current"));
  const transactions = useLiveQuery(() => db.transactions.toArray());
  const cache = useLiveQuery(() => db.livingCostEstimateCache.get("current"));
  const subscriptions = useLiveQuery(() => db.subscriptions.toArray()) || [];
  const monthlyCommitment = useLiveQuery(() => getMonthlyInstallmentCommitment(), []) || 0;
  const { showToast } = useToast();

  const [aiNarrative, setAiNarrative] = useState<string>("");
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>("");
  const [clusters, setClusters] = useState<any[]>([]);
  const [cycleBreakdowns, setCycleBreakdowns] = useState<any[]>([]);
  const FULL_INSIGHT_KEY = "senrei_full_insight";
  const [fullInsight, setFullInsight] = useState<string>(() => {
    try { return localStorage.getItem(FULL_INSIGHT_KEY) || ""; } catch { return ""; }
  });
  const [isInsightLoading, setIsInsightLoading] = useState(false);
  const [insightError, setInsightError] = useState("");
  const [cooldownSecs, setCooldownSecs] = useState(0);
  const lastAiCallRef = useRef(0);
  const AI_COOLDOWN_MS = 30000;

  useEffect(() => {
    if (cooldownSecs <= 0) return;
    const timer = setInterval(() => {
      setCooldownSecs((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldownSecs]);

  const startCooldown = () => {
    lastAiCallRef.current = Date.now();
    setCooldownSecs(30);
  };

  const checkConsent = async (): Promise<boolean> => {
    if (!profile?.aiMode || profile.aiMode === "local") return true;
    return await confirmAsync("Data pengeluaran Anda akan dikirim ke server AI eksternal untuk dianalisis. Lanjutkan?", "Ya, Lanjutkan", "Batal", "primary");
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

  // Persist fullInsight on change
  useEffect(() => {
    try { localStorage.setItem(FULL_INSIGHT_KEY, fullInsight); } catch {}
  }, [fullInsight]);

  // Load cycle composition data reactively on load
  useEffect(() => {
    if (!transactions || !profile) return;

    const cycleStartDay = profile.cycleStartDay || 25;

    // Group all transactions by cycle for the composition breakdown
    // S14: kunci siklus = timestamp mulai siklus (numerik) agar urutan kronologis,
    // bukan urutan insert di IndexedDB.
    const cyclesMap: Record<string, { pokok: number; jajan: number; tetap: number; label: string; start: number }> = {};
    
    transactions.forEach(t => {
      const ts = t.timestamp || Date.now();
      const cycleStart = getCycleStartDate(new Date(ts), cycleStartDay).getTime();
      const key = String(cycleStart);
      if (!cyclesMap[key]) {
        cyclesMap[key] = { pokok: 0, jajan: 0, tetap: 0, label: getCycleKey(ts, cycleStartDay), start: cycleStart };
      }
      
      const amt = t.amount || 0;
      if (t.category === "kebutuhan") {
        cyclesMap[key].pokok += amt;
      } else if (t.category === "keinginan") {
        cyclesMap[key].jajan += amt;
      } else if (t.category === "tetap") {
        cyclesMap[key].tetap += amt;
      }
    });

    // Convert cycle breakdowns to sorted array (last 3 cycles — kronologis)
    const sortedCycles = Object.values(cyclesMap)
      .sort((a, b) => a.start - b.start)
      .map(({ label, start, ...vals }) => ({
        cycle: label,
        ...vals,
        total: vals.pokok + vals.jajan + vals.tetap
      }))
      .slice(-3); // Get last 3 cycles
    
    setCycleBreakdowns(sortedCycles);
  }, [transactions, profile]);

  const tetapTx = transactions ? transactions.filter(t => t.category === "tetap") : [];
  const currentTetapCount = tetapTx.length;

  // Price-hike alert per cluster — compare current vs prev cycle averages
  const clusterPriceChanges = useMemo(() => {
    if (!transactions || clusters.length === 0 || !profile) return new Map<number, { pct: number; prevAvg: number; direction: "up" | "down" | "stable" }>();
    const cycleStartDay = profile.cycleStartDay || 25;
    // S14: window perbandingan = SATU siklus penuh SEBELUMNYA (sejajar siklus),
    // bukan 35 hari mundur dari transaksi tetap terakhir.
    const currentStart = getCycleStartDate(new Date(), cycleStartDay).getTime();
    const prevStart = getCycleStartDate(new Date(currentStart - 1), cycleStartDay).getTime();
    const prevTetap = transactions.filter(t =>
      t.category === "tetap" &&
      (t.timestamp || 0) >= prevStart &&
      (t.timestamp || 0) < currentStart
    );
    const cleanDesc = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
    const changes = new Map<number, { pct: number; prevAvg: number; direction: "up" | "down" | "stable" }>();
    clusters.forEach((c, i) => {
      const cDesc = cleanDesc(c.name);
      const matched = prevTetap.filter(t => {
        const tDesc = cleanDesc(t.description);
        return tDesc === cDesc || tDesc.includes(cDesc) || cDesc.includes(tDesc);
      });
      if (matched.length === 0) return;
      const prevAvg = Math.round(matched.reduce((s, t) => s + t.amount, 0) / matched.length);
      const diff = c.avg - prevAvg;
      const pct = prevAvg > 0 ? Math.round((diff / prevAvg) * 100) : 0;
      const direction = pct > 3 ? "up" : pct < -3 ? "down" : "stable";
      changes.set(i, { pct, prevAvg, direction });
    });
    return changes;
  }, [transactions, clusters, profile]);

  const handleGenerate = async () => {
    if (!transactions || !profile) return;

    const now = Date.now();
    if (now - lastAiCallRef.current < AI_COOLDOWN_MS) {
      setError(`Tunggu ${Math.ceil((AI_COOLDOWN_MS - (now - lastAiCallRef.current)) / 1000)} detik sebelum analisis ulang.`);
      return;
    }
    if (!(await checkConsent())) return;
    startCooldown();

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
        let riseCount = 0;
        let fallCount = 0;
        for (let i = 1; i < c.amounts.length; i++) {
          if (c.amounts[i] > c.amounts[i - 1]) riseCount++;
          else if (c.amounts[i] < c.amounts[i - 1]) fallCount++;
        }

        return {
          name: c.name,
          avg,
          minAmt,
          maxAmt,
          isStable,
          amounts: c.amounts,
          count: c.count,
          categoryHint: resolveMerchantCategoryRobust(c.descriptions[0] || c.name),
          riseCount,
          fallCount,
          volatility: avg > 0 ? Math.round(((maxAmt - minAmt) / avg) * 100) : 0,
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
          maritalStatus: profile?.maritalStatus || "single",
          city: profile?.city || "Lainnya",
          customCityName: profile?.customCityName || profile?.city || "Lainnya",
          incomeMonthly: profile?.incomeMonthly || 0,
          monthlyCommitment,
          totalDebt: profile?.existing_debt_balance || 0,
          geminiApiKey: profile?.geminiApiKey || undefined,
          clusters: processedClusters.map((c, i) => ({
            name: profile?.aiMode && profile.aiMode !== "local" ? `Biaya Tetap #${i + 1}` : c.name,
            categoryHint: c.categoryHint,
            averageAmount: c.avg,
            amounts: c.amounts,
            frequency: c.count,
            riseCount: c.riseCount,
            fallCount: c.fallCount,
            volatility: c.volatility,
          }))
        })
      });

      if (!response.ok) {
        throw new Error("Gagal mengambil analisis AI");
      }

      const data = await response.json();

      // Show toast on automatic fallback
      if (data.mode === "local" && profile?.aiMode && profile.aiMode !== "local") {
        const reason = typeof data.error === "string" && data.error ? ` Alasan: ${data.error.slice(0, 160)}` : "";
        showToast(`Endpoint AI tidak merespons — menampilkan analisis dasar (mode lokal).${reason}`, "info");
      }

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
    if (!(await checkConsent())) return;
    startCooldown();

    setIsInsightLoading(true);
    setInsightError("");
    let totalSpent = 0, pokok = 0, jajan = 0, tetap = 0, tabungan = 0;
    try {
      const now = Date.now();
      const cycleStartDay = profile.cycleStartDay || 25;
      const income = profile.incomeMonthly || 0;
      totalSpent = 0; pokok = 0; jajan = 0; tetap = 0; tabungan = 0;

      // T14: hanya transaksi pada SIKLUS BERJALAN yang dihitung (bukan akumulasi all-time),
      // sehingga proyeksi/gap/rasio vs income bulanan konsisten dengan siklus aktif.
      const currentCycleKey = getCycleKey(Date.now(), cycleStartDay);
      transactions.forEach(t => {
        if (getCycleKey(t.timestamp || Date.now(), cycleStartDay) !== currentCycleKey) return;
        const amt = t.amount || 0;
        totalSpent += amt;
        if (t.category === "kebutuhan") pokok += amt;
        else if (t.category === "keinginan") jajan += amt;
        else if (t.category === "tetap") tetap += amt;
        else if (t.category === "tabungan") tabungan += amt;
      });

      // Pre-computed analysis
      const cycleInfo = getCycleInfo(new Date(), cycleStartDay);
      const effectiveCycle = getEffectiveCycle(profile as any, new Date());
      const targetTabunganNominal = profile.monthlySavingsContribution || Math.round(income * 0.2);
      const targetTabunganPct = income > 0 ? Math.round((targetTabunganNominal / income) * 100) : 20;
      const targetDailyMax = effectiveCycle.dailyMax;

      const historicalCycles = cycleBreakdowns.filter((cb: any) => cb.cycle !== currentCycleKey);
      const avgPokok = historicalCycles.length > 0
        ? Math.round(historicalCycles.reduce((s: number, cb: any) => s + (cb.pokok || 0), 0) / historicalCycles.length)
        : pokok;
      const avgJajan = historicalCycles.length > 0
        ? Math.round(historicalCycles.reduce((s: number, cb: any) => s + (cb.jajan || 0), 0) / historicalCycles.length)
        : jajan;
      const avgTetap = historicalCycles.length > 0
        ? Math.round(historicalCycles.reduce((s: number, cb: any) => s + (cb.tetap || 0), 0) / historicalCycles.length)
        : tetap;

      const deltaPctFn = (current: number, avg: number) => avg > 0 ? Math.round(((current - avg) / avg) * 100) : 0;
      const deltaPokok = deltaPctFn(pokok, avgPokok);
      const deltaJajan = deltaPctFn(jajan, avgJajan);
      const deltaTetap = deltaPctFn(tetap, avgTetap);

      const projectedPokok = Math.round((pokok / Math.max(1, cycleInfo.cycleDay)) * cycleInfo.totalDays);
      const projectedJajan = Math.round((jajan / Math.max(1, cycleInfo.cycleDay)) * cycleInfo.totalDays);
      const projectedTetap = Math.round((tetap / Math.max(1, cycleInfo.cycleDay)) * cycleInfo.totalDays);
      const projectedTotal = Math.round((totalSpent / Math.max(1, cycleInfo.cycleDay)) * cycleInfo.totalDays);

      const dailyMaxTarget = Math.round(targetDailyMax * cycleInfo.cycleDay);
      const gapDaily = dailyMaxTarget - totalSpent;
      const gapTabungan = targetTabunganNominal - tabungan;

      // Precompute signal flags for AI
      const sigCycleTrends: Record<string, { direction: string; change: number }> = {};
      if (cycleBreakdowns.length >= 2) {
        const cats = ["pokok", "jajan", "tetap", "tabungan"] as const;
        cats.forEach(cat => {
          const vals = cycleBreakdowns.map((cb: any) => cb[cat] || 0);
          const first = vals[0];
          const last = vals[vals.length - 1];
          const change = first > 0 ? (last - first) / first : 0;
          sigCycleTrends[cat] = {
            direction: change > 0.1 ? "increasing" : change < -0.1 ? "decreasing" : "stable",
            change,
          };
        });
      }
      const totalSpentPct = income > 0 ? (totalSpent / income) * 100 : 0;
      const sigRatioFlags = {
        totalSpentPct: Math.round(totalSpentPct),
        pokokPct: income > 0 ? Math.round((pokok / income) * 100) : 0,
        jajanPct: income > 0 ? Math.round((jajan / income) * 100) : 0,
        tetapPct: income > 0 ? Math.round((tetap / income) * 100) : 0,
        tabunganPct: income > 0 ? Math.round((tabungan / income) * 100) : 0,
        jajanExceedsPokok: jajan > pokok,
      };
      const anomalies: string[] = [];
      if (jajan > pokok * 1.5) anomalies.push("Jajan > 1.5x Pokok — ketidakseimbangan prioritas");
      if (tetap > income * 0.5) anomalies.push("Biaya tetap > 50% income — kurang fleksibel");
      if (tabungan === 0 && income > 0) anomalies.push("Belum ada alokasi tabungan");
      const signals = {
        cycleTrends: sigCycleTrends,
        ratioFlags: sigRatioFlags,
        anomalies,
      };

      // Per-category transaction patterns (anonymous — no merchant names)
      const catMap: Record<string, string> = { kebutuhan: "pokok", keinginan: "jajan", tetap: "tetap", tabungan: "tabungan" };
      const cycleStartMs = Date.now() - (Math.max(1, cycleInfo.cycleDay) - 1) * 86400000;
      const isWeekend = (ts: number) => { const d = new Date(ts).getDay(); return d === 0 || d === 6; };
      const catStats: Record<string, any> = {};
      for (const cat of ["pokok", "jajan", "tetap", "tabungan"]) {
        const txs = transactions.filter((t: any) => catMap[t.category] === cat && getCycleKey(t.timestamp || Date.now(), cycleStartDay) === currentCycleKey);
        if (txs.length === 0) { catStats[cat] = { count: 0 }; continue; }
        const total = txs.reduce((s: number, t: any) => s + (t.amount || 0), 0);
        const weekendVal = txs.filter((t: any) => isWeekend(t.timestamp)).reduce((s: number, t: any) => s + (t.amount || 0), 0);
        const earlyVal = txs.filter((t: any) => t.timestamp >= cycleStartMs && t.timestamp - cycleStartMs < ((cycleInfo.totalDays / 2) * 86400000)).reduce((s: number, t: any) => s + (t.amount || 0), 0);
        const sortedAmts = txs.map((t: any) => t.amount || 0).sort((a: number, b: number) => b - a);
        catStats[cat] = {
          count: txs.length,
          avgAmt: Math.round(total / txs.length),
          maxAmt: sortedAmts[0] || 0,
          topTx: sortedAmts.slice(0, 3),
          weekendShare: total > 0 ? Math.round((weekendVal / total) * 100) : 0,
          earlyHalfShare: total > 0 ? Math.round((earlyVal / total) * 100) : 0,
        };
      }

      // Multi-cycle series (last 4 cycles, numeric sort) — anonymous
      const sortableCycleKey = (ts: number) => {
        const d = new Date(ts);
        let y = d.getFullYear();
        let m = d.getMonth();
        if (d.getDate() < cycleStartDay) { m -= 1; if (m < 0) { m = 11; y -= 1; } }
        return y * 12 + m;
      };
      const seriesMap: Record<string, Record<string, number>> = {};
      transactions.forEach((t: any) => {
        const k = sortableCycleKey(t.timestamp);
        const cat = catMap[t.category];
        if (!cat) return;
        if (!seriesMap[k]) seriesMap[k] = { pokok: 0, jajan: 0, tetap: 0, tabungan: 0 };
        seriesMap[k][cat] = (seriesMap[k][cat] || 0) + (t.amount || 0);
      });
      const sortedCycleKeys = Object.keys(seriesMap).map(Number).sort((a, b) => a - b).slice(-4);
      const cycleSeries: Record<string, number[]> = { pokok: [], jajan: [], tetap: [], tabungan: [] };
      for (const k of sortedCycleKeys) {
        for (const cat of ["pokok", "jajan", "tetap", "tabungan"]) {
          cycleSeries[cat].push(seriesMap[k][cat] || 0);
        }
      }

      const dataPayload = {
        incomeMonthly: income,
        totalSpent,
        pokok, jajan, tetap, tabungan,
        currentDay: cycleInfo.cycleDay,
        totalDaysInCycle: cycleInfo.totalDays,
        targetTabunganPct,
        targetDailyMax,
        transactionCount: transactions.length,
        topSpendingCategories: [] as { category: string; amount: number }[],
        cycleBreakdowns,
        historicalAvg: { pokok: avgPokok, jajan: avgJajan, tetap: avgTetap },
        deltaPct: { pokok: deltaPokok, jajan: deltaJajan, tetap: deltaTetap },
        projection: { pokok: projectedPokok, jajan: projectedJajan, tetap: projectedTetap, total: projectedTotal },
        gapToTarget: { dailyMax: gapDaily, tabungan: gapTabungan },
        catStats,
        cycleSeries,
      };

      // Add AI endpoint config from profile
      const body: any = { data: dataPayload, signals };
      if (profile.customAiEndpoint) body.customAiEndpoint = profile.customAiEndpoint;
      if (profile.customAiKey) body.customAiKey = profile.customAiKey;
      if (profile.customAiModel) body.customAiModel = profile.customAiModel;
      if (profile.geminiApiKey) body.geminiApiKey = profile.geminiApiKey;
      if (profile.aiMode) body.aiMode = profile.aiMode;

      const response = await fetch("/api/generate-financial-insight", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (!response.ok) throw new Error("Gagal mengambil analisis AI");
      const data = await response.json();

      // Show toast on automatic fallback
      if (data.mode === "local" && profile?.aiMode && profile.aiMode !== "local") {
        const reason = typeof data.error === "string" && data.error ? ` Alasan: ${data.error.slice(0, 160)}` : "";
        showToast(`AI Insight tidak merespons — menampilkan analisis dasar (mode lokal).${reason}`, "info");
      }

      let narrative = data.narrative || "";
      try {
        const parsed = JSON.parse(narrative);
        if (parsed && parsed.insightUtama && Array.isArray(parsed.opportunities)) {
          console.log("[Raw AI Insight JSON]", JSON.stringify(parsed, null, 2));
          narrative = jsonToMarkdown(parsed);
        }
      } catch {}
      setFullInsight(narrative);
    } catch (err: any) {
      console.error(err);
      const income = profile?.incomeMonthly || 0;
      const total = totalSpent || 0;
      const ratio = income > 0 ? Math.round((total / income) * 100) : 0;
      const cycleCount = cycleBreakdowns?.length || 0;
      setFullInsight(`# 📋 Analisis Dasar (Mode Lokal)\n\nMaaf, layanan AI tidak merespons. Berdasarkan data yang tersedia (${transactions?.length || 0} transaksi, ${cycleCount} siklus terakhir):\n\n- **Total pengeluaran**: ${formatIDR(total)} (${ratio}% dari pendapatan)\n- **Kebutuhan**: ${formatIDR(pokok)}\n- **Keinginan**: ${formatIDR(jajan)}\n- **Biaya tetap**: ${formatIDR(tetap)}\n- **Tabungan**: ${formatIDR(tabungan)}\n\n*Tip Senrei: Periksa koneksi internet atau coba lagi nanti.*`);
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
            <h3 className="text-sm font-bold text-[var(--text-primary)]">Estimasi Biaya Rutin</h3>
            <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed font-sans">
              Analisis tagihan & langganan (kos, listrik, streaming) dan prediksi biaya bulananmu.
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
                <span>Hitung Biaya Rutin</span>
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
                <span className="font-semibold text-[11px] text-[var(--warning-text)] font-sans">Ada catatan rutin baru.</span>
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

          {/* Proyeksi Biaya Tahunan — Tier 2 #7 */}
          {(() => {
            if (subscriptions.length === 0) return null;
            const annualTotal = subscriptions.reduce((sum, s) => {
              const multiplier = (s.billingIntervalMonths || 1);
              const perYear = 12 / multiplier;
              return sum + (s.amount || 0) * perYear;
            }, 0);
            const nonMonthly = subscriptions.filter(s => (s.billingIntervalMonths || 1) !== 1);
            const monthlyTotal = subscriptions
              .filter(s => (s.billingIntervalMonths || 1) === 1)
              .reduce((sum, s) => sum + (s.amount || 0) * 12, 0);
            const nonMonthlyTotal = nonMonthly.reduce((sum, s) => {
              const m = s.billingIntervalMonths || 1;
              return sum + (s.amount || 0) * (12 / m);
            }, 0);
            return (
              <div className="p-4 bg-[var(--card)] border border-[var(--border)] rounded-2xl shadow-sm space-y-3">
                <span className="text-[10px] text-[var(--text-secondary)] uppercase font-bold tracking-wider block">
                  Proyeksi Biaya Tahunan
                </span>
                <div className="flex items-baseline gap-2">
                  <span className="text-lg font-mono font-black text-[var(--text-primary)]">{formatIDR(annualTotal)}</span>
                  <span className="text-[10px] text-[var(--text-muted)]">/tahun</span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-[10px] font-sans">
                  <div className="p-2 bg-[var(--accent-light)]/20 rounded-xl">
                    <span className="text-[var(--text-muted)] block">Bulanan</span>
                    <span className="font-mono font-bold text-[var(--text-primary)]">{formatIDR(monthlyTotal)}</span>
                    <span className="text-[var(--text-muted)] ml-1">/thn</span>
                  </div>
                  <div className="p-2 bg-[var(--warning-text)]/10 rounded-xl">
                    <span className="text-[var(--text-muted)] block">Non-Bulanan</span>
                    <span className="font-mono font-bold text-[var(--warning-text)]">{formatIDR(nonMonthlyTotal)}</span>
                    <span className="text-[var(--text-muted)] ml-1">/thn</span>
                  </div>
                </div>
                {nonMonthly.length > 0 && (
                  <div className="text-[10px] font-sans space-y-1">
                    <span className="text-[var(--text-muted)] font-bold uppercase tracking-wider text-[8px]">Rincian Non-Bulanan</span>
                    {nonMonthly.map(s => {
                      const m = s.billingIntervalMonths || 1;
                      const label = m === 12 ? "Tahunan" : m === 6 ? "6-Bulan" : m === 3 ? "3-Bulan" : `${m}-Bulan`;
                      const annualAmt = (s.amount || 0) * (12 / m);
                      return (
                        <div key={s.id} className="flex justify-between items-center py-0.5">
                          <span className="text-[var(--text-secondary)] truncate max-w-[50%]">{s.name}</span>
                          <span className="text-[var(--text-muted)]">{label}</span>
                          <span className="font-mono font-bold text-[var(--text-primary)]">{formatIDR(annualAmt)}</span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })()}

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
                    <strong className="font-mono">{formatIDR(fixedRent)}</strong>. Update jadi patokan baru mulai siklus depan?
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
          <div className="p-5 bg-[var(--card)] border border-[var(--border)] rounded-2xl shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-[var(--accent)]" />
                <span className="text-xs uppercase font-black tracking-widest text-[var(--accent)]">Narrative Pattern Engine</span>
              </div>
              <span className={`text-[9px] px-2 py-0.5 rounded-md font-sans font-bold tracking-wide border ${
                profile?.aiMode && profile.aiMode !== "local"
                  ? "bg-[var(--accent-light)] text-[var(--accent)] border-[var(--accent)]/30"
                  : "bg-[var(--tab-bar)] text-[var(--text-secondary)] border-[var(--border)]"
              }`}>
                {profile?.aiMode && profile.aiMode !== "local" ? (profile.aiMode === "gemini" ? "AI Gemini" : "AI Custom") : "Lokal"}
              </span>
            </div>

            {isLoading ? (
              <div className="space-y-2 py-2 animate-pulse">
                <div className="h-3.5 bg-[var(--tab-bar)] rounded-lg w-3/4" />
                <div className="h-3.5 bg-[var(--tab-bar)] rounded-lg w-5/6" />
                <div className="h-3.5 bg-[var(--tab-bar)] rounded-lg w-2/3" />
              </div>
            ) : error ? (
              <div className="flex items-center gap-2 p-3 bg-[var(--danger-bg)] border border-[var(--danger-border)] rounded-2xl text-xs text-[var(--danger-text)]">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <p>{error}</p>
              </div>
            ) : (
              <p className="text-xs leading-relaxed text-[var(--text-primary)] font-sans">
                {aiNarrative}
              </p>
            )}

            {/* Minor link update option (Case B) */}
            {cache && cache.based_on_transaction_count === currentTetapCount && !isLoading && (
              <div className="flex justify-end pt-1">
                <button
                  onClick={handleGenerate}
                  className="text-[9px] text-[var(--accent)] hover:text-[var(--accent-hover)] flex items-center gap-1 cursor-pointer transition-all border-b border-dashed border-[var(--accent)]/30 hover:border-[var(--accent)] pb-0.5"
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
                        <p className="text-[10px] text-[var(--text-muted)] mt-0.5 flex items-center gap-1.5 flex-wrap">
                          Rata-rata: <strong className="font-mono text-[var(--text-secondary)]">{formatIDR(c.avg)}</strong>
                          {(() => {
                            const change = clusterPriceChanges.get(i);
                            if (!change || change.direction === "stable") return null;
                            return (
                              <span className={`text-[9px] font-sans font-bold ${
                                change.direction === "up" ? "text-[var(--danger-text)]" : "text-[var(--accent)]"
                              }`}>
                                {change.direction === "up" ? `⬆️ +${change.pct}%` : `⬇️ ${change.pct}%`}
                              </span>
                            );
                          })()}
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

      {/* Bill Calendar — Tier 1 #4 */}
      {(() => {
        if (!transactions || !profile) return null;
        const cycleStartDay = profile.cycleStartDay || 25;
        const now = new Date();
        const totalDays = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
        const tetapTxs = transactions.filter(t => t.category === "tetap" && t.timestamp);
        const dayMap: Record<number, { count: number; total: number; names: string[] }> = {};
        tetapTxs.forEach(tx => {
          const d = new Date(tx.timestamp).getDate();
          if (!dayMap[d]) dayMap[d] = { count: 0, total: 0, names: [] };
          dayMap[d].count++;
          dayMap[d].total += tx.amount;
          const name = (tx.description || "").split(" ").slice(0, 2).join(" ");
          if (!dayMap[d].names.includes(name)) dayMap[d].names.push(name);
        });
        const billDays = Object.keys(dayMap).map(Number).sort((a, b) => a - b);
        if (billDays.length === 0) return null;
        return (
          <div className="p-4 bg-[var(--card)] border border-[var(--border)] rounded-2xl shadow-sm space-y-3">
            <h2 className="text-xs uppercase font-black tracking-wider text-[var(--text-secondary)] flex items-center gap-1.5">
              <Layers className="h-3.5 w-3.5" /> Jadwal Tagihan Bulanan
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {Array.from({ length: totalDays }, (_, i) => i + 1).map(day => {
                const bill = dayMap[day];
                const isToday = day === now.getDate();
                return (
                  <div
                    key={day}
                    title={bill ? `${bill.names.join(", ")} — ${formatIDR(bill.total)}` : ""}
                    className={`relative w-7 h-7 flex items-center justify-center text-[9px] font-mono font-bold rounded-md transition-all ${
                      bill
                        ? "bg-[var(--accent)]/20 text-[var(--accent)] border border-[var(--accent)]/30 cursor-help"
                        : "text-[var(--text-muted)]"
                    } ${isToday ? "ring-1 ring-[var(--accent)]" : ""}`}
                  >
                    {day}
                    {bill && <span className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 bg-[var(--accent)] rounded-full" />}
                  </div>
                );
              })}
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              {billDays.slice(0, 8).map(day => (
                <div key={day} className="text-[8px] font-sans bg-[var(--card)] border border-[var(--border)] rounded-lg px-2 py-1">
                  <span className="font-bold text-[var(--text-primary)]">Tgl {day}</span>
                  <span className="text-[var(--text-muted)]"> — {dayMap[day].names.slice(0, 2).join(", ")}{dayMap[day].names.length > 2 ? "..." : ""}</span>
                </div>
              ))}
              {billDays.length > 8 && (
                <span className="text-[8px] text-[var(--text-muted)] self-center">+{billDays.length - 8} lainnya</span>
              )}
            </div>
          </div>
        );
      })()}

      {/* Full Financial Insight Section */}
      <div className="p-5 bg-[var(--card)] border border-[var(--border)] rounded-2xl shadow-sm space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-xs uppercase font-black tracking-wider text-[var(--text-secondary)] flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" /> AI Insight Penuh
            </h2>
            <p className="text-[10px] text-[var(--text-muted)] mt-0.5 leading-normal">
              Analisis komprehensif seluruh transaksi dengan AI — pola belanja, rasio, dan saran personal.
            </p>
          </div>
           <div className="flex flex-col items-center gap-1.5 shrink-0">
            <button
              onClick={handleFullInsight}
              disabled={isInsightLoading || cooldownSecs > 0}
              className="h-9 px-4 bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white font-bold text-[10px] rounded-xl transition-all active:scale-95 disabled:opacity-40 flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              {isInsightLoading ? (
                <><div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" /> Memproses...</>
              ) : cooldownSecs > 0 ? (
                <><Sparkles className="h-3.5 w-3.5 opacity-50" /> Tunggu {cooldownSecs}s</>
              ) : (
                <><Sparkles className="h-3.5 w-3.5" /> {fullInsight ? "Refresh" : "Analisis Sekarang"}</>
              )}
            </button>
            <span className={`text-[9px] px-2 py-0.5 rounded-md font-sans font-bold tracking-wide ${
              profile?.aiMode && profile.aiMode !== "local"
                ? "bg-[var(--accent)]/10 text-[var(--accent)]"
                : "bg-[var(--tab-bar)]/50 text-[var(--text-secondary)]"
            }`}>
              {profile?.aiMode && profile.aiMode !== "local" ? (profile.aiMode === "gemini" ? "AI Gemini" : "AI Custom") : "Lokal"}
            </span>
          </div>
        </div>

        {insightError && (
          <div className="p-3 bg-[var(--danger-bg)] border border-[var(--danger-border)] rounded-xl text-xs text-[var(--danger-text)] font-bold flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" /> {insightError}
          </div>
        )}

        {fullInsight && !isInsightLoading && (
          <div className="p-4 bg-[var(--card)] border border-[var(--border)] rounded-2xl shadow-sm">
            <div className="text-xs leading-relaxed text-[var(--text-primary)]">
              <ReactMarkdown components={{
                h1: ({ children }) => <h1 className="text-xs font-bold text-[var(--text-primary)] mb-2 mt-3">{children}</h1>,
                h2: ({ children }) => <h2 className="text-[11px] font-bold text-[var(--text-primary)] mb-1 mt-2">{children}</h2>,
                h3: ({ children }) => <h3 className="text-[10px] font-bold text-[var(--text-primary)] mb-1 mt-1">{children}</h3>,
                p: ({ children }) => <p className="text-xs mb-2 leading-relaxed">{children}</p>,
                strong: ({ children }) => <strong className="text-[var(--accent)] font-bold">{children}</strong>,
                ul: ({ children }) => <ul className="list-disc pl-4 mb-2">{children}</ul>,
                ol: ({ children }) => <ol className="list-decimal pl-4 mb-2">{children}</ol>,
                li: ({ children }) => <li className="text-xs mb-0.5 leading-relaxed">{children}</li>,
                blockquote: ({ children }) => <blockquote className="text-xs mb-2 pl-3 border-l-2 border-[var(--accent)] italic text-[var(--text-secondary)] leading-relaxed">{children}</blockquote>,
                code: ({ children }) => <code className="bg-[var(--tab-bar)] px-1 rounded text-[10px]">{children}</code>,
              }}>{fullInsight}</ReactMarkdown>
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

function jsonToMarkdown(insight: { insightUtama: string; opportunities: Array<{ kategori: string; baselineValue: number; currentValue: number; deltaPct: number; saranSpesifik: string; estimasiDampakRupiah: number }> }): string {
  let md = `# 🔍 Insight Utama\n\n${insight.insightUtama || "-"}\n\n`;
  if (insight.opportunities && insight.opportunities.length > 0) {
    md += `# 💰 Opportunity Terdeteksi\n\n`;
    insight.opportunities.forEach((opp, i) => {
      const baseLabel = opp.baselineValue !== undefined ? `Rp ${opp.baselineValue.toLocaleString("id-ID")}` : "-";
      const currLabel = opp.currentValue !== undefined ? `Rp ${opp.currentValue.toLocaleString("id-ID")}` : "-";
      const deltaLabel = opp.deltaPct !== undefined
        ? `${opp.deltaPct > 0 ? "+" : ""}${opp.deltaPct}%`
        : "-";
      md += `**${i + 1}. ${opp.kategori}** — baseline ${baseLabel} → sekarang ${currLabel} (${deltaLabel})\n`;
      if (opp.saranSpesifik) md += `> ${opp.saranSpesifik}\n`;
      if (opp.estimasiDampakRupiah) md += `> 💸 Estimasi dampak: **Rp ${opp.estimasiDampakRupiah.toLocaleString("id-ID")}**\n`;
      md += `\n`;
    });
  }
  return md;
}
