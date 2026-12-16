import type { MetadataRoute } from 'next';

const BASE = 'https://focustime.ileve.com.pt';

const PRIVATE_PATHS = [
  '/admin',
  '/api/',
  '/account',
  '/agenda',
  '/tasks',
  '/projects',
  '/clients',
  '/reports',
  '/templates',
  '/invoicing',
  '/forgot',
  '/reset',
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: PRIVATE_PATHS,
      },
      // Robôs de IA: mesmo acesso ao conteúdo público, sem áreas privadas.
      {
        userAgent: [
          'GPTBot',
          'OAI-SearchBot',
          'ChatGPT-User',
          'ClaudeBot',
          'Claude-SearchBot',
          'PerplexityBot',
          'Google-Extended',
          'Applebot-Extended',
          'CCBot',
        ],
        allow: '/',
        disallow: PRIVATE_PATHS,
      },
    ],
    sitemap: `${BASE}/sitemap.xml`,
    host: BASE,
  };
}
