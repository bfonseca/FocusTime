import { NextResponse } from 'next/server';
import { getPricingPlans } from '@/lib/site-content';
import { tierLimits as fallbackLimits, normalizeTier } from '@/lib/tiers';

// GET /api/tiers/limits
// Devolve os limites efetivos para um tier (do Admin → Preços, com fallback ao código).
export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const tierParam = url.searchParams.get('tier') ?? 'FREE';

    const plans = await getPricingPlans();
    const tierKey = normalizeTier(tierParam);

    // Procura plano pelo tier (case-insensitive)
    const plan = plans.find((p) =>
      (p.tier ?? '').toUpperCase().replace(/[-\s]/g, '_') === tierKey
    );

    const limits = plan?.limits ?? fallbackLimits(tierParam);

    return NextResponse.json({
      tier: tierKey,
      limits,
      source: plan ? 'database' : 'fallback',
    });
  } catch (error) {
    console.error('Tiers limits error:', error);
    return NextResponse.json(
      { error: 'Erro interno', tier: normalizeTier('FREE'), limits: fallbackLimits('FREE') },
      { status: 500 }
    );
  }
}
