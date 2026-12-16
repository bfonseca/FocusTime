import type { MetadataRoute } from 'next';
import { getPages } from '@/lib/site-content';
import { getPublishedBlogPosts } from '@/lib/blog-content';
import { SITE_URL } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const entries: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/`, lastModified: now, changeFrequency: 'weekly', priority: 1 },
    { url: `${SITE_URL}/features`, lastModified: now, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${SITE_URL}/pricing`, lastModified: now, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${SITE_URL}/support`, lastModified: now, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${SITE_URL}/blog`, lastModified: now, changeFrequency: 'weekly', priority: 0.8 },
  ];
  const seen = new Set(entries.map((entry) => entry.url));

  const pages = await getPages('pt');
  for (const page of pages) {
    const url = `${SITE_URL}/${page.slug}`;
    if (seen.has(url)) continue;
    seen.add(url);
    entries.push({
      url,
      lastModified: page.updatedAt ? new Date(page.updatedAt) : now,
      changeFrequency: page.menu === 'legal' ? 'yearly' : 'monthly',
      priority: page.menu === 'legal' ? 0.3 : 0.7,
    });
  }

  const posts = await getPublishedBlogPosts('pt');
  for (const post of posts) {
    const url = `${SITE_URL}/blog/${post.slug}`;
    if (seen.has(url)) continue;
    seen.add(url);
    entries.push({
      url,
      lastModified: post.updatedAt ? new Date(post.updatedAt) : now,
      changeFrequency: 'monthly',
      priority: 0.6,
    });
  }

  return entries;
}
