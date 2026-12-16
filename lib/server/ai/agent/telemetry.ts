import "server-only";
import fs from "node:fs";
import path from "node:path";
import type { AiProviderId } from "@/lib/ai/provider-types";
import type { AiCallKind, CallOutcomeRecord } from "./types";

const TELEMETRY_FILE = path.join(process.cwd(), "data", "ai-telemetry.jsonl");

const memoryRing: CallOutcomeRecord[] = [];
const MEMORY_MAX = 500;

export function telemetryPath(): string {
  return TELEMETRY_FILE;
}

function ensureDataDir(): void {
  const dir = path.dirname(TELEMETRY_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

export function recordCallOutcome(record: CallOutcomeRecord): void {
  memoryRing.push(record);
  if (memoryRing.length > MEMORY_MAX) memoryRing.shift();
  try {
    ensureDataDir();
    fs.appendFileSync(TELEMETRY_FILE, `${JSON.stringify(record)}\n`, "utf8");
  } catch {
    /* best-effort on serverless */
  }
}

export type AggregateRow = {
  callKind: AiCallKind;
  provider: AiProviderId;
  model: string;
  attempts: number;
  passRate: number;
  medianMs: number;
};

function median(nums: number[]): number {
  if (!nums.length) return 0;
  const s = [...nums].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}

export function aggregateStats(
  opts: { callKind?: AiCallKind; maxRows?: number } = {},
): AggregateRow[] {
  const maxRows = opts.maxRows ?? 2000;
  const records: CallOutcomeRecord[] = [...memoryRing];
  try {
    if (fs.existsSync(TELEMETRY_FILE)) {
      const lines = fs.readFileSync(TELEMETRY_FILE, "utf8").trim().split("\n").filter(Boolean);
      const tail = lines.slice(-maxRows);
      for (const line of tail) {
        try {
          records.push(JSON.parse(line) as CallOutcomeRecord);
        } catch {
          /* skip */
        }
      }
    }
  } catch {
    /* ignore */
  }

  const groups = new Map<
    string,
    {
      callKind: AiCallKind;
      provider: AiProviderId;
      model: string;
      ok: number;
      n: number;
      ms: number[];
    }
  >();

  for (const r of records) {
    if (opts.callKind && r.callKind !== opts.callKind) continue;
    const key = `${r.callKind}\t${r.provider}\t${r.model}`;
    let g = groups.get(key);
    if (!g) {
      g = {
        callKind: r.callKind,
        provider: r.provider,
        model: r.model,
        ok: 0,
        n: 0,
        ms: [],
      };
      groups.set(key, g);
    }
    g.n += 1;
    if (r.ok && r.validationOk) g.ok += 1;
    g.ms.push(r.ms);
  }

  return [...groups.values()].map((g) => ({
    callKind: g.callKind,
    provider: g.provider,
    model: g.model,
    attempts: g.n,
    passRate: g.n ? g.ok / g.n : 0,
    medianMs: median(g.ms),
  }));
}

export function statsBonus(kind: AiCallKind, provider: AiProviderId, model: string): number {
  const rows = aggregateStats({ callKind: kind });
  const row = rows.find((r) => r.provider === provider && r.model === model);
  if (!row || row.attempts < 3) return 0;
  return Math.min(25, Math.round(row.passRate * 30));
}
