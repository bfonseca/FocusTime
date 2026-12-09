import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';

interface AnonymousData {
  tasks: Array<{
    id: string;
    name: string;
    projectName: string;
    clientName?: string;
    estimatedSeconds?: number;
    accumulatedSeconds: number;
    position: number;
  }>;
  timerSessions: Array<{
    id: string;
    type: 'stopwatch' | 'pomodoro';
    status: 'running' | 'paused' | 'completed' | 'discarded';
    taskId?: string;
    projectId?: string;
    startedAt: string;
    pausedAt?: string;
    completedAt?: string;
    durationSeconds: number;
    pomodoroCycle: number;
    pomodoroConfig?: {
      work: number;
      shortBreak: number;
      longBreak: number;
      longBreakInterval: number;
    };
  }>;
  currentTimerId?: string;
}

// GET - Load anonymous data for fingerprint
export async function GET(request: NextRequest) {
  try {
    const fingerprint = request.nextUrl.searchParams.get('fingerprint');
    if (!fingerprint) {
      return NextResponse.json({ error: 'Fingerprint required' }, { status: 400 });
    }

    const session = await getSession();
    // Allow both authenticated and anonymous access for loading own data
    // But only return data if it belongs to this fingerprint

    const anonSession = await prisma.anonymousSession.findUnique({
      where: { deviceFingerprint: fingerprint },
    });

    if (!anonSession) {
      return NextResponse.json({ data: null });
    }

    // Check if this anonymous session was already linked to a user
    if (anonSession.userId && session?.userId && anonSession.userId !== session.userId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    return NextResponse.json({
      data: anonSession.data,
    });
  } catch (error) {
    console.error('Anonymous load error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// POST - Save/sync anonymous data
export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    const body = await request.json();
    const { fingerprint, data } = body as { fingerprint: string; data: AnonymousData };

    if (!fingerprint || !data) {
      return NextResponse.json({ error: 'Fingerprint and data required' }, { status: 400 });
    }

    // Upsert anonymous session
    const anonSession = await prisma.anonymousSession.upsert({
      where: { deviceFingerprint: fingerprint },
      update: {
        data: data as any,
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
        userId: session?.userId || null,
      },
      create: {
        deviceFingerprint: fingerprint,
        data: data as any,
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        userId: session?.userId || null,
      },
    });

    return NextResponse.json({ success: true, id: anonSession.id });
  } catch (error) {
    console.error('Anonymous sync error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}