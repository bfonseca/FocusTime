import type { MetadataRoute } from 'next';

const BASE = 'https://focustime.ileve.com.pt';

const PRIVATE_PATHS = [
  '/admin',
  '/en/admin',
  '/api/',
  '/account',
  '/en/account',
  '/agenda',
  '/en/agenda',
  '/tasks',
  '/en/tasks',
  '/projects',
  '/en/projects',
  '/clients',
  '/en/clients',
  '/reports',
  '/en/reports',
  '/templates',
  '/en/templates',
  '/invoicing',
  '/en/invoicing',
  '/forgot',
  '/en/forgot',
  '/reset',
  '/en/reset',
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
