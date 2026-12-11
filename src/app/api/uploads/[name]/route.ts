import { NextRequest, NextResponse } from 'next/server';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';

export const dynamic = 'force-dynamic';

const TYPES: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  avif: 'image/avif',
  gif: 'image/gif',
};

/** Serve as imagens carregadas pela administração (o public/ estático não vê ficheiros novos). */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  if (!/^[a-zA-Z0-9._-]+$/.test(name) || name.includes('..')) {
    return NextResponse.json({ error: 'Inválido' }, { status: 400 });
  }
  const ext = name.split('.').pop()?.toLowerCase() ?? '';
  const type = TYPES[ext];
  if (!type) return NextResponse.json({ error: 'Formato inválido' }, { status: 415 });

  const filePath = path.join(process.cwd(), 'public', 'uploads', name);
  try {
    const info = await stat(filePath);
    if (!info.isFile()) throw new Error('not a file');
    const data = await readFile(filePath);
    return new NextResponse(data, {
      headers: {
        'Content-Type': type,
        'Content-Length': String(info.size),
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    });
  } catch {
    return NextResponse.json({ error: 'Não encontrado' }, { status: 404 });
  }
}
