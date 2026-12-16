import { NextResponse } from "next/server";
import { GEMINI_FREE_TIER_WARNING } from "@/lib/ai/provider-config";
import { listProviderHealth } from "@/lib/server/ai/agent/health";
import { buildProviderQuotaView } from "@/lib/server/ai/agent/quota/index";
import { recommendationLabel } from "@/lib/server/ai/agent/router";
import { aggregateStats } from "@/lib/server/ai/agent/telemetry";
import { PRIVATE_HEADERS } from "@/lib/shared/api-headers";

export async function GET() {
  const quotas = await buildProviderQuotaView();
  const stats = aggregateStats({ maxRows: 1500 });
  return NextResponse.json(
    {
      health: listProviderHealth(),
      quotas,
      stats,
      recommendations: {
        tailorUnified: recommendationLabel("tailor.unified", "auto") ?? undefined,
        tailorSection: recommendationLabel("tailor.section.summary", "auto") ?? undefined,
        coverLetter: recommendationLabel("cover_letter", "auto") ?? undefined,
      },
      geminiWarning: GEMINI_FREE_TIER_WARNING,
    },
    { headers: PRIVATE_HEADERS },
  );
}
