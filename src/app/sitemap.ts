import type { MetadataRoute } from 'next';
import { getPages } from '@/lib/site-content';
import { getPublishedBlogPosts } from '@/lib/blog-content';
import { SITE_URL, absoluteUrl, localizedUrl } from '@/lib/seo';
import { localizedPaths } from '@/i18n/routing';

export const dynamic = 'force-dynamic';

function localizedEntries(
  basePath: string,
  options: {
    lastModified: Date;
    changeFrequency: MetadataRoute.Sitemap[number]['changeFrequency'];
    priority: number;
  }
): MetadataRoute.Sitemap {
  const paths = localizedPaths(basePath);
  const pt = absoluteUrl(paths.pt);
  const en = absoluteUrl(paths.en);
  const languages = { 'pt-PT': pt, en, 'x-default': pt };
  return [
    { url: pt, ...options, alternates: { languages } },
    { url: en, ...options, alternates: { languages } },
  ];
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const entries: MetadataRoute.Sitemap = [
    ...localizedEntries('/', { lastModified: now, changeFrequency: 'weekly', priority: 1 }),
    ...localizedEntries('/features', { lastModified: now, changeFrequency: 'weekly', priority: 0.9 }),
    ...localizedEntries('/pricing', { lastModified: now, changeFrequency: 'monthly', priority: 0.8 }),
    ...localizedEntries('/support', { lastModified: now, changeFrequency: 'monthly', priority: 0.6 }),
    ...localizedEntries('/blog', { lastModified: now, changeFrequency: 'weekly', priority: 0.8 }),
  ];
  const seen = new Set(entries.map((entry) => entry.url));

  const pages = await getPages('pt');
  for (const page of pages) {
    const basePath = `/${page.slug}`;
    const paths = localizedPaths(basePath);
    if (seen.has(absoluteUrl(paths.pt)) && seen.has(absoluteUrl(paths.en))) continue;
    const lastModified = page.updatedAt ? new Date(page.updatedAt) : now;
    const localized = localizedEntries(basePath, {
      lastModified,
      changeFrequency: page.menu === 'legal' ? 'yearly' : 'monthly',
      priority: page.menu === 'legal' ? 0.3 : 0.7,
    });
    for (const entry of localized) {
      if (!seen.has(entry.url)) {
        seen.add(entry.url);
        entries.push(entry);
      }
    }
  }

  const posts = await getPublishedBlogPosts('pt');
  for (const post of posts) {
    const basePath = `/blog/${post.slug}`;
    const paths = localizedPaths(basePath);
    if (seen.has(absoluteUrl(paths.pt))) continue;
    const localized = localizedEntries(basePath, {
      lastModified: post.updatedAt ? new Date(post.updatedAt) : now,
      changeFrequency: 'monthly',
      priority: 0.6,
    });
    for (const entry of localized) {
      if (!seen.has(entry.url)) {
        seen.add(entry.url);
        entries.push(entry);
      }
    }
  }

  return entries;
}
