import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/admin';
import { mailConfigured, mailFrom } from '@/lib/mail';
import { stripeConfigured, getStripe } from '@/lib/stripe';

export const dynamic = 'force-dynamic';

export async function GET() {
  const { user, response } = await requireAdmin();
  if (response) return response;

  try {
    // SMTP info
    const smtpConfigured = mailConfigured();
    const smtpHost = process.env.SMTP_HOST ?? null;
    const smtpPort = Number(process.env.SMTP_PORT ?? 587);
    const smtpFrom = mailFrom();

    // Stripe info
    const stripeIsConfigured = stripeConfigured();
    let stripeMode: 'test' | 'live' | 'unknown' = 'unknown';
    let stripeWebhookConfigured = false;
    let stripePublishableConfigured = false;

    if (stripeIsConfigured) {
      const secretKey = process.env.STRIPE_SECRET_KEY?.trim() ?? '';
      if (secretKey.startsWith('sk_test_')) stripeMode = 'test';
      else if (secretKey.startsWith('sk_live_')) stripeMode = 'live';
      stripeWebhookConfigured = Boolean(process.env.STRIPE_WEBHOOK_SECRET?.trim());
      stripePublishableConfigured = Boolean(process.env.STRIPE_PUBLISHABLE_KEY?.trim());
    }

    // Turnstile info
    const turnstileSiteKey = process.env.TURNSTILE_SITE_KEY ?? process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? '';
    const turnstileSecret = process.env.TURNSTILE_SECRET_KEY ?? process.env.TURNSTILE_SECRET ?? '';
    const turnstileHostnames = (process.env.TURNSTILE_HOSTNAMES ?? '')
      .split(',')
      .map((v) => v.trim())
      .filter(Boolean);

    // Admin emails
    const adminEmails = (process.env.ADMIN_EMAILS ?? '')
      .split(',')
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean);

    // APP_URL
    const appUrl = process.env.APP_URL?.trim() ?? null;

    // Database check (simple query with latency)
    let dbConnected = false;
    let dbLatencyMs: number | null = null;
    const dbStart = Date.now();
    try {
      await prisma.$queryRaw`SELECT 1`;
      dbConnected = true;
      dbLatencyMs = Date.now() - dbStart;
    } catch {
      dbConnected = false;
    }

    return NextResponse.json({
      smtp: {
        configured: smtpConfigured,
        host: smtpHost,
        port: smtpConfigured ? smtpPort : null,
        from: smtpConfigured ? smtpFrom : null,
      },
      stripe: {
        configured: stripeIsConfigured,
        mode: stripeMode,
        webhookConfigured: stripeWebhookConfigured,
        publishableConfigured: stripePublishableConfigured,
      },
      turnstile: {
        siteKeyConfigured: Boolean(turnstileSiteKey),
        secretConfigured: Boolean(turnstileSecret),
        hostnamesConfigured: turnstileHostnames.length > 0,
      },
      adminEmails,
      appUrl,
      database: {
        connected: dbConnected,
        latencyMs: dbLatencyMs,
      },
    });
  } catch (error) {
    console.error('Admin settings error:', error);
    return NextResponse.json({ error: 'Erro ao carregar diagnóstico' }, { status: 500 });
  }
}