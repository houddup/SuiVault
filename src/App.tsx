import React, { useEffect, useMemo, useState } from "react";

// SuiVault · Lending Dashboard (MVP)
// ————————————————————————————————————————————————
// Goals
// 1) Aggregate lending pools from Suilend / Scallop / Navi
// 2) Filter by platform / token symbol
// 3) Sort by deposit APY / borrow APR / TVL (pool size)
// 4) Clean, lightweight UI (TailwindCSS classes)
// 5) Ready to swap mock -> real API with minimal changes
// ————————————————————————————————————————————————

// Types
export type Platform = "Suilend" | "Scallop" | "Navi";

export type LendingPool = {
  id: string; // unique key: `${platform}:${symbol}` or onchain id
  platform: Platform;
  chain: "Sui";
  assetSymbol: string; // e.g. "USDC", "SUI", "USDT"
  depositApy: number; // e.g. 0.0712 for 7.12%
  borrowApr: number; // e.g. 0.132 for 13.2%
  tvlUsd: number; // TVL in USD
  utilization?: number; // 0..1
  url?: string; // deeplink to pool/app
  riskTag?: "blue" | "yellow" | "red";
};

// —— Formatting helpers ——
const fmtPct = (x?: number) =>
  typeof x === "number" ? `${(x * 100).toFixed(2)}%` : "—";

const fmtUSD = (n?: number) => {
  if (typeof n !== "number") return "—";
  if (n >= 1_000_000_000) return `$${(n / 1_000_000_000).toFixed(2)}B`;
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `$${(n / 1_000).toFixed(2)}K`;
  return `$${n.toFixed(2)}`;
};

// —— Mock data (swap to live later) ——
const MOCK_POOLS: LendingPool[] = [
  {
    id: "Suilend:USDC",
    platform: "Suilend",
    chain: "Sui",
    assetSymbol: "USDC",
    depositApy: 0.089,
    borrowApr: 0.132,
    tvlUsd: 18_350_000,
    utilization: 0.61,
    url: "https://app.suilend.fi/",
    riskTag: "blue",
  },
  {
    id: "Suilend:SUI",
    platform: "Suilend",
    chain: "Sui",
    assetSymbol: "SUI",
    depositApy: 0.056,
    borrowApr: 0.118,
    tvlUsd: 12_120_000,
    utilization: 0.47,
    url: "https://app.suilend.fi/",
    riskTag: "yellow",
  },
  {
    id: "Scallop:USDC",
    platform: "Scallop",
    chain: "Sui",
    assetSymbol: "USDC",
    depositApy: 0.102,
    borrowApr: 0.145,
    tvlUsd: 21_900_000,
    utilization: 0.68,
    url: "https://app.scallop.io/",
    riskTag: "blue",
  },
  {
    id: "Scallop:SUI",
    platform: "Scallop",
    chain: "Sui",
    assetSymbol: "SUI",
    depositApy: 0.061,
    borrowApr: 0.121,
    tvlUsd: 9_420_000,
    utilization: 0.58,
    url: "https://app.scallop.io/",
    riskTag: "yellow",
  },
  {
    id: "Navi:USDC",
    platform: "Navi",
    chain: "Sui",
    assetSymbol: "USDC",
    depositApy: 0.095,
    borrowApr: 0.138,
    tvlUsd: 15_600_000,
    utilization: 0.52,
    url: "https://app.naviprotocol.io/",
    riskTag: "blue",
  },
  {
    id: "Navi:USDT",
    platform: "Navi",
    chain: "Sui",
    assetSymbol: "USDT",
    depositApy: 0.101,
    borrowApr: 0.152,
    tvlUsd: 7_330_000,
    utilization: 0.64,
    url: "https://app.naviprotocol.io/",
    riskTag: "yellow",
  },
];

// —— Live fetch adapters (optional). Replace endpoints with your API/BFF later ——
async function fetchSuilend(): Promise<LendingPool[]> {
  // Example placeholder; swap to real endpoint or SDK-driven query
  // const res = await fetch("/api/v1/pools?protocol=Suilend&kind=Lending");
  // const json = await res.json();
  // return json.data.items as LendingPool[];
  return MOCK_POOLS.filter((p) => p.platform === "Suilend");
}

async function fetchScallop(): Promise<LendingPool[]> {
  return MOCK_POOLS.filter((p) => p.platform === "Scallop");
}

async function fetchNavi(): Promise<LendingPool[]> {
  return MOCK_POOLS.filter((p) => p.platform === "Navi");
}

async function fetchAll({ useMock }: { useMock: boolean }): Promise<LendingPool[]> {
  if (useMock) return MOCK_POOLS;
  const [a, b, c] = await Promise.all([fetchSuilend(), fetchScallop(), fetchNavi()]);
  return [...a, ...b, ...c];
}

// —— UI controls state ——
const ALL_PLATFORMS: Platform[] = ["Suilend", "Scallop", "Navi"];
const SORT_KEYS = [
  { key: "depositApy", label: "按存款年利率 (APY)" },
  { key: "borrowApr", label: "按借款年利率 (APR)" },
  { key: "tvlUsd", label: "按池子大小 (TVL)" },
] as const;

export default function SuiVaultLendingDashboard() {
  const [loading, setLoading] = useState(false);
  const [useMock, setUseMock] = useState(true); // default: mock for demo
  const [platforms, setPlatforms] = useState<Platform[]>([...ALL_PLATFORMS]);
  const [tokenFilter, setTokenFilter] = useState("");
  const [rows, setRows] = useState<LendingPool[]>([]);
  const [sortKey, setSortKey] = useState<(typeof SORT_KEYS)[number]["key"]>("depositApy");
  const [sortDir, setSortDir] = useState<"desc" | "asc">("desc");

  const load = async () => {
    setLoading(true);
    try {
      const data = await fetchAll({ useMock });
      setRows(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [useMock]);

  const filtered = useMemo(() => {
    const platset = new Set(platforms);
    return rows
      .filter((r) => platset.has(r.platform))
      .filter((r) =>
        tokenFilter.trim()
          ? r.assetSymbol.toLowerCase().includes(tokenFilter.trim().toLowerCase())
          : true
      );
  }, [rows, platforms, tokenFilter]);

  const sorted = useMemo(() => {
    const arr = [...filtered];
    arr.sort((a, b) => {
      const av = a[sortKey] ?? 0;
      const bv = b[sortKey] ?? 0;
      return sortDir === "desc" ? (bv as number) - (av as number) : (av as number) - (bv as number);
    });
    return arr;
  }, [filtered, sortKey, sortDir]);

  const togglePlatform = (p: Platform) => {
    setPlatforms((prev) => (prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]));
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-6">
      {/* Header */}
      <header className="max-w-7xl mx-auto mb-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl md:text-3xl font-semibold tracking-tight">SuiVault · 借贷池聚合面板</h1>
          <div className="flex items-center gap-3">
            <label className="inline-flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="size-4 rounded border-slate-600 bg-slate-900"
                checked={useMock}
                onChange={(e) => setUseMock(e.target.checked)}
              />
              使用示例数据
            </label>
            <button
              onClick={load}
              className="px-3 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 active:bg-sky-700 transition shadow"
              disabled={loading}
            >
              {loading ? "刷新中…" : "刷新"}
            </button>
          </div>
        </div>
        <p className="mt-1 text-slate-400">聚合 Suilend / Scallop / Navi 的借贷池，支持筛选与排序。</p>
      </header>

      {/* Controls */}
      <section className="max-w-7xl mx-auto mb-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div className="col-span-1">
            <label className="block text-xs uppercase tracking-wide text-slate-400 mb-1">按平台筛选</label>
            <div className="flex flex-wrap gap-2">
              {ALL_PLATFORMS.map((p) => (
                <button
                  key={p}
                  onClick={() => togglePlatform(p)}
                  className={
                    "px-3 py-1.5 rounded-full border text-sm transition " +
                    (platforms.includes(p)
                      ? "bg-emerald-600/20 border-emerald-500 text-emerald-200"
                      : "bg-slate-800/60 border-slate-700 text-slate-300 hover:bg-slate-800")
                  }
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          <div className="col-span-1">
            <label className="block text-xs uppercase tracking-wide text-slate-400 mb-1">按币种筛选</label>
            <input
              placeholder="例如：USDC / SUI / USDT"
              value={tokenFilter}
              onChange={(e) => setTokenFilter(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-sky-600"
            />
          </div>

          <div className="col-span-2">
            <label className="block text-xs uppercase tracking-wide text-slate-400 mb-1">排序</label>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={sortKey}
                onChange={(e) => setSortKey(e.target.value as any)}
                className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2"
              >
                {SORT_KEYS.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.label}
                  </option>
                ))}
              </select>
              <button
                onClick={() => setSortDir((d) => (d === "desc" ? "asc" : "desc"))}
                className="px-3 py-2 rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800"
                title="切换升序/降序"
              >
                {sortDir === "desc" ? "↓ 降序" : "↑ 升序"}
              </button>
              <div className="text-xs text-slate-500">（支持：存款 APY / 借款 APR / TVL）</div>
            </div>
          </div>
        </div>
      </section>

      {/* Table */}
      <main className="max-w-7xl mx-auto">
        <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 shadow-xl">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-900/70 text-slate-300">
                <th className="text-center p-3">平台</th>
                <th className="text-center p-3">币种</th>
                <th className="text-center p-3">存款年利率 (APY)</th>
                <th className="text-center p-3">借款年利率 (APR)</th>
                <th className="text-center p-3">池子大小 (TVL)</th>
                <th className="text-center p-3">利用率</th>
                <th className="text-center p-3">操作</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={7} className="p-6 text-center text-slate-400">
                    正在加载数据…
                  </td>
                </tr>
              )}

              {!loading && sorted.length === 0 && (
                <tr>
                  <td colSpan={7} className="p-6 text-center text-slate-500">
                    没有符合筛选条件的池子
                  </td>
                </tr>
              )}

              {!loading &&
                sorted.map((r) => (
                  <tr key={r.id} className="border-t border-slate-800/80 hover:bg-slate-800/40">
                    <td className="p-3 text-center">
                      <span
                        className={
                          "inline-flex items-center gap-2 px-2 py-1 rounded-lg text-xs " +
                          (r.platform === "Suilend"
                            ? "bg-sky-600/15 text-sky-200"
                            : r.platform === "Scallop"
                            ? "bg-emerald-600/15 text-emerald-200"
                            : "bg-fuchsia-600/15 text-fuchsia-200")
                        }
                      >
                        <span className="w-2 h-2 rounded-full bg-current opacity-70" />
                        {r.platform}
                      </span>
                    </td>
                    <td className="p-3 font-medium text-center">{r.assetSymbol}</td>
                    <td className="p-3 text-center">
                      <span className="font-semibold text-emerald-300">{fmtPct(r.depositApy)}</span>
                    </td>
                    <td className="p-3 text-center">
                      <span className="text-sky-300">{fmtPct(r.borrowApr)}</span>
                    </td>
                    <td className="p-3 text-center">{fmtUSD(r.tvlUsd)}</td>
                    <td className="p-3 text-center">
                      {typeof r.utilization === "number" ? (
                        <span
                          className={
                            "inline-block min-w-[64px] text-center " +
                            (r.utilization > 0.8
                              ? "text-amber-300"
                              : r.utilization > 0.6
                              ? "text-sky-300"
                              : "text-slate-300")
                          }
                        >
                          {fmtPct(r.utilization)}
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="p-3 text-center">
                      <a
                        href={r.url || "#"}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700"
                      >
                        前往平台 ↗
                      </a>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>

        {/* Legend & Notes */}
        <div className="max-w-7xl mx-auto mt-4 text-xs text-slate-400 flex flex-wrap gap-4">
          <div>
            <span className="inline-block w-2 h-2 bg-sky-300 rounded-full mr-2" />Suilend
          </div>
          <div>
            <span className="inline-block w-2 h-2 bg-emerald-300 rounded-full mr-2" />Scallop
          </div>
          <div>
            <span className="inline-block w-2 h-2 bg-fuchsia-300 rounded-full mr-2" />Navi
          </div>
        </div>
      </main>
    </div>
  );
}
