'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { API_BASE_URL } from './api-config';

// ── Types ──────────────────────────────────────────────

interface Position {
  match: string;
  underdog: string;
  entry: number;
  current: number;
  target: number;
  move_pct: number;
  pnl: number;
  status: string;
}

interface ApiData {
  timestamp: string;
  positions: {
    cs2_val: Position[];
    lol: Position[];
    dota2: Position[];
  };
  summary?: {
    total_positions: number;
    total_pnl: number;
  };
}

// ── Helpers ────────────────────────────────────────────

function statusColor(status: string, pnl: number): string {
  if (status === 'TARGET_HIT') return 'text-emerald-400';
  if (status === 'STOP_LOSS') return 'text-red-400';
  if (pnl > 0) return 'text-emerald-400';
  if (pnl < 0) return 'text-red-400';
  return 'text-yellow-400';
}

function pnlClass(v: number): string {
  if (v > 0) return 'text-emerald-400';
  if (v < 0) return 'text-red-400';
  return 'text-gray-400';
}

function fmt(v: number, decimals = 2): string {
  return v.toFixed(decimals);
}

function fmtTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString('en-GB', { hour12: false });
  } catch {
    return iso;
  }
}

// ── Components ─────────────────────────────────────────

function StatusBadge({ status, pnl }: { status: string; pnl: number }) {
  let bg = 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30';
  if (status === 'TARGET_HIT') bg = 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30';
  else if (status === 'STOP_LOSS') bg = 'bg-red-500/20 text-red-400 border-red-500/30';
  else if (status === 'CLOSED') bg = 'bg-gray-500/20 text-gray-400 border-gray-500/30';

  return (
    <span className={`inline-block px-2 py-0.5 text-xs font-medium rounded border ${bg}`}>
      {status}
    </span>
  );
}

function PositionTable({ positions }: { positions: Position[] }) {
  if (positions.length === 0) {
    return (
      <tr>
        <td colSpan={8} className="text-center text-gray-600 py-6 text-sm">
          No active positions
        </td>
      </tr>
    );
  }

  return (
    <>
      {positions.map((p, i) => (
        <tr
          key={`${p.match}-${i}`}
          className="border-t border-gray-800/60 hover:bg-gray-800/30 transition-colors"
        >
          <td className="px-4 py-2 text-sm font-medium text-gray-200">{p.match}</td>
          <td className="px-4 py-2 text-sm text-gray-300">{p.underdog}</td>
          <td className="px-4 py-2 text-sm text-gray-400 font-mono">{fmt(p.entry)}</td>
          <td className={`px-4 py-2 text-sm font-mono ${statusColor(p.status, p.pnl)}`}>
            {fmt(p.current)}
          </td>
          <td className="px-4 py-2 text-sm text-gray-400 font-mono">{fmt(p.target)}</td>
          <td className={`px-4 py-2 text-sm font-mono ${pnlClass(p.move_pct)}`}>
            {p.move_pct > 0 ? '+' : ''}{fmt(p.move_pct)}%
          </td>
          <td className={`px-4 py-2 text-sm font-mono font-semibold ${pnlClass(p.pnl)}`}>
            {p.pnl > 0 ? '+' : ''}{fmt(p.pnl)}
          </td>
          <td className="px-4 py-2"><StatusBadge status={p.status} pnl={p.pnl} /></td>
        </tr>
      ))}
    </>
  );
}

function Section({ title, positions }: { title: string; positions: Position[] }) {
  return (
    <div className="bg-gray-900/60 rounded-xl border border-gray-800 overflow-hidden">
      <div className="px-5 py-3 border-b border-gray-800 flex items-center justify-between">
        <h2 className="text-sm font-semibold tracking-wider text-gray-300 uppercase">
          {title}
        </h2>
        <span className="text-xs text-gray-500">{positions.length} position{positions.length !== 1 ? 's' : ''}</span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead>
            <tr className="text-xs text-gray-500 uppercase tracking-wider">
              <th className="px-4 py-2">Match</th>
              <th className="px-4 py-2">Underdog</th>
              <th className="px-4 py-2">Entry</th>
              <th className="px-4 py-2">Current</th>
              <th className="px-4 py-2">Target</th>
              <th className="px-4 py-2">Move%</th>
              <th className="px-4 py-2">P&L</th>
              <th className="px-4 py-2">Status</th>
            </tr>
          </thead>
          <tbody>
            <PositionTable positions={positions} />
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ── Page ───────────────────────────────────────────────

export default function Dashboard() {
  const [data, setData] = useState<ApiData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [lastUpdate, setLastUpdate] = useState<string>('--:--:--');
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchPositions = useCallback(async () => {
    try {
      console.log('Fetching from:', `${API_BASE_URL}/api/positions`);
      const res = await fetch(`${API_BASE_URL}/api/positions`, {
        cache: 'no-store',
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json: ApiData = await res.json();
      setData(json);
      setLastUpdate(fmtTime(json.timestamp));
      setError(null);
    } catch (err) {
      console.error('Fetch error:', err);
      setError(err instanceof Error ? err.message : 'Fetch failed');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPositions();
    intervalRef.current = setInterval(fetchPositions, 2000);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [fetchPositions]);

  const summary = data?.summary;

  return (
    <main className="max-w-7xl mx-auto px-4 py-6 space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-white">
            ESPORTS POSITION MONITOR
          </h1>
          <p className="text-xs text-gray-500 mt-0.5">
            Last Update: {lastUpdate} &middot; 2s refresh
          </p>
        </div>
        <div className="flex items-center gap-4">
          {summary && (
            <div className="text-right">
              <p className="text-xs text-gray-500">
                {summary.total_positions} position{summary.total_positions !== 1 ? 's' : ''}
              </p>
              <p className={`text-sm font-semibold font-mono ${pnlClass(summary.total_pnl)}`}>
                Total P&L: {summary.total_pnl > 0 ? '+' : ''}{fmt(summary.total_pnl)}
              </p>
            </div>
          )}
          <div className={`w-2 h-2 rounded-full ${error ? 'bg-red-500' : loading ? 'bg-yellow-500 animate-pulse' : 'bg-emerald-500'}`} />
        </div>
      </div>

      {/* Error banner */}
      {error && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-lg px-4 py-2 text-sm text-red-400">
          Backend unreachable: {error} — retrying…
        </div>
      )}

      {/* Loading skeleton */}
      {loading && !data && (
        <div className="space-y-4">
          {[1, 2, 3].map((n) => (
            <div key={n} className="bg-gray-900/40 rounded-xl border border-gray-800 h-48 animate-pulse" />
          ))}
        </div>
      )}

      {/* Sections */}
      {data && (
        <div className="space-y-4">
          <Section title="CS2 / Valorant Scalper" positions={data.positions.cs2_val} />
          <Section title="LoL Scalper" positions={data.positions.lol} />
          <Section title="Dota 2 Scalper" positions={data.positions.dota2} />
        </div>
      )}

      {/* Footer */}
      <p className="text-center text-xs text-gray-700 pt-2">
        Aimbot AI &middot; Esports Position Dashboard
      </p>
    </main>
  );
}
