import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/admin';
import { SubscriptionStatus } from '@prisma/client';

export const dynamic = 'force-dynamic';

export async function GET() {
  const { user, response } = await requireAdmin();
  if (response) return response;

  try {
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    // Users overview
    const [
      totalUsers,
      usersByTier,
      verifiedUsers,
      newUsersLast30Days,
      activeSubscriptions,
      trialingSubscriptions,
      pastDueSubscriptions,
      totalTeams,
      totalTeamMembers,
      totalClients,
      totalProjects,
      totalTasks,
      completedSessions,
      totalSessionSeconds,
      supportTickets,
      newsletterUsers,
      recentAuditLogs,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.user.groupBy({ by: ['tier'], _count: { tier: true } }),
      prisma.user.count({ where: { emailVerified: true } }),
      prisma.user.count({ where: { createdAt: { gte: thirtyDaysAgo } } }),
      prisma.user.count({ where: { subscriptionStatus: SubscriptionStatus.ACTIVE } }),
      prisma.user.count({ where: { subscriptionStatus: SubscriptionStatus.TRIALING } }),
      prisma.user.count({ where: { subscriptionStatus: SubscriptionStatus.PAST_DUE } }),
      prisma.team.count(),
      prisma.teamMember.count(),
      prisma.client.count(),
      prisma.project.count(),
      prisma.task.count(),
      prisma.timerSession.count({ where: { status: 'COMPLETED' } }),
      prisma.timerSession.aggregate({
        where: { status: 'COMPLETED' },
        _sum: { durationSeconds: true },
      }),
      prisma.contentItem.findMany({
        where: { type: 'support', active: true },
        select: { data: true },
      }),
      prisma.user.findMany({
        where: { emailVerified: true },
        select: { notifications: true },
      }),
      prisma.auditLog.findMany({
        take: 10,
        orderBy: { createdAt: 'desc' },
        include: { actor: { select: { email: true } } },
      }),
    ]);

    // Newsletter subscribers count
    const newsletterSubscribers = newsletterUsers.filter((u) => {
      const prefs = u.notifications as Record<string, unknown> | null;
      return prefs?.newsletter === true;
    }).length;

    // Users by tier breakdown
    const tierCounts: Record<string, number> = {};
    for (const row of usersByTier) {
      tierCounts[row.tier] = row._count.tier;
    }

    // Support tickets by status
    const supportByStatus: Record<string, number> = { new: 0, open: 0, closed: 0 };
    for (const ticket of supportTickets) {
      const data = ticket.data as Record<string, unknown> | null;
      const status = (data?.status as string) ?? 'new';
      if (status in supportByStatus) supportByStatus[status]++;
      else supportByStatus[status] = 1;
    }

    // MRR/ARR calculation from pricing ContentItems
    let mrrCents = 0;
    let arrCents = 0;

    try {
      const pricingItems = await prisma.contentItem.findMany({
        where: { type: 'pricing', active: true },
        select: { data: true },
      });

      // Build tier -> monthly price (cents) map from content
      const tierMonthlyPriceCents = new Map<string, number>();
      for (const item of pricingItems) {
        const data = item.data as Record<string, unknown> | null;
        if (!data) continue;
        const tier = String(data.tier ?? '').trim();
        if (!tier) continue;
        const price = typeof data.price === 'number' ? data.price : 0; // EUR
        const priceYear = typeof data.priceYear === 'number' ? data.priceYear : null; // EUR total/year
        const interval = String(data.interval ?? 'month').trim();

        if (interval === 'year' && priceYear !== null && priceYear > 0) {
          // yearly total -> monthly equivalent
          tierMonthlyPriceCents.set(tier, Math.round((priceYear / 12) * 100));
        } else if (interval === 'month' && price > 0) {
          tierMonthlyPriceCents.set(tier, Math.round(price * 100));
        }
      }

      // Count active subscribers per tier (ACTIVE, TRIALING, PAST_DUE)
      const subscriberCounts = await prisma.user.groupBy({
        by: ['tier'],
        where: {
          subscriptionStatus: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.TRIALING, SubscriptionStatus.PAST_DUE] },
        },
        _count: { tier: true },
      });

      for (const row of subscriberCounts) {
        const monthlyPrice = tierMonthlyPriceCents.get(row.tier) ?? 0;
        const count = row._count.tier;
        mrrCents += monthlyPrice * count;
      }

      arrCents = mrrCents * 12;
    } catch {
      // If anything fails, keep zeros
      mrrCents = 0;
      arrCents = 0;
    }

    const totalHours = Math.round((totalSessionSeconds._sum.durationSeconds ?? 0) / 3600);

    return NextResponse.json({
      users: {
        total: totalUsers,
        byTier: tierCounts,
        verified: verifiedUsers,
        newLast30Days: newUsersLast30Days,
        subscriptionStatus: {
          active: activeSubscriptions,
          trialing: trialingSubscriptions,
          pastDue: pastDueSubscriptions,
        },
      },
      revenue: {
        mrrCents,
        arrCents,
      },
      teams: {
        total: totalTeams,
        members: totalTeamMembers,
      },
      content: {
        clients: totalClients,
        projects: totalProjects,
        tasks: totalTasks,
      },
      timer: {
        completedSessions,
        totalHours,
      },
      support: {
        byStatus: supportByStatus,
        total: supportTickets.length,
      },
      newsletter: {
        subscribers: newsletterSubscribers,
      },
      audit: {
        recent: recentAuditLogs.map((log) => ({
          id: log.id,
          action: log.action,
          entityType: log.entityType,
          entityId: log.entityId,
          actorEmail: log.actor?.email ?? null,
          createdAt: log.createdAt.toISOString(),
          metadata: log.metadata,
        })),
      },
    });
  } catch (error) {
    console.error('Admin overview error:', error);
    return NextResponse.json({ error: 'Erro ao carregar visão geral' }, { status: 500 });
  }
}
