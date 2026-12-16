import { prisma } from '@/lib/prisma';
import { defaultLocale, isLocale } from '@/i18n/config';

export interface PublishedBlogPost {
  slug: string;
  locale: string | null;
  title: string;
  excerpt: string;
  body: string;
  ads: 'none' | 'top-bottom' | 'all';
  heroImage: string;
  gallery: string[];
  metaTitle: string;
  metaDescription: string;
  keywords: string[];
  published: boolean;
  order: number;
  updatedAt: string | null;
}

type ContentRow = {
  key: string;
  locale: string | null;
  data: unknown;
  active: boolean;
  sortOrder: number;
  updatedAt: Date | string | null;
};

function shapeBlog(item: ContentRow): PublishedBlogPost {
  const data = (item.data ?? {}) as Record<string, unknown>;
  const adsRaw = String(data.ads ?? 'none');
  const ads: PublishedBlogPost['ads'] = ['none', 'top-bottom', 'all'].includes(adsRaw)
    ? (adsRaw as PublishedBlogPost['ads'])
    : 'none';
  const heroImage =
    (typeof data.heroImage === 'string' && data.heroImage) ||
    (typeof data.coverImage === 'string' && data.coverImage) ||
    '';
  const galleryRaw = Array.isArray(data.gallery) ? data.gallery : [];
  const gallery = galleryRaw
    .map((entry) =>
      typeof entry === 'string'
        ? entry
        : entry && typeof entry === 'object' && 'src' in entry
          ? String((entry as { src?: unknown }).src ?? '')
          : ''
    )
    .filter(Boolean);
  const keywordsRaw = Array.isArray(data.keywords)
    ? data.keywords
    : typeof data.keywords === 'string'
      ? data.keywords.split(',')
      : [];
  return {
    slug: item.key,
    locale: item.locale,
    title: String(data.title ?? item.key),
    excerpt: String(data.excerpt ?? data.lead ?? ''),
    body: String(data.body ?? ''),
    ads,
    heroImage,
    gallery,
    metaTitle: typeof data.metaTitle === 'string' ? data.metaTitle : '',
    metaDescription: typeof data.metaDescription === 'string' ? data.metaDescription : '',
    keywords: keywordsRaw.map((k) => String(k).trim()).filter(Boolean),
    published: item.active,
    order: item.sortOrder,
    updatedAt: item.updatedAt ? new Date(item.updatedAt).toISOString() : null,
  };
}

/** Artigos publicados, uma variante por slug (prefere o idioma pedido). */
export async function getPublishedBlogPosts(locale: string = defaultLocale): Promise<PublishedBlogPost[]> {
  try {
    const items = await prisma.contentItem.findMany({
      where: { type: 'blog', active: true },
      orderBy: [{ sortOrder: 'asc' }, { updatedAt: 'desc' }],
    });
    const bySlug = new Map<string, ContentRow>();
    for (const item of items) {
      const current = bySlug.get(item.key);
      if (!current) {
        bySlug.set(item.key, item);
        continue;
      }
      const preferred = (i: ContentRow) => (i.locale ?? '') === locale;
      if (preferred(item) && !preferred(current)) bySlug.set(item.key, item);
    }
    return Array.from(bySlug.values())
      .map(shapeBlog)
      .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
  } catch {
    return [];
  }
}

/** Artigo publicado pelo slug, preferindo o idioma pedido com fallback. */
export async function getPublishedBlogPost(
  slug: string,
  locale: string = defaultLocale
): Promise<PublishedBlogPost | null> {
  try {
    const items = await prisma.contentItem.findMany({
      where: { type: 'blog', key: slug, active: true },
    });
    if (items.length === 0) return null;
    const exact = items.find((item) => (item.locale ?? '') === locale);
    return shapeBlog(exact ?? items[0]);
  } catch {
    return null;
  }
}

export function blogLocale(value: string | undefined | null): string {
  return value && isLocale(value) ? value : defaultLocale;
}
