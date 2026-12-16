import { NextResponse } from 'next/server';
import { getPages } from '@/lib/site-content';
import { getPublishedBlogPosts } from '@/lib/blog-content';
import { SITE_URL } from '@/lib/seo';

export const dynamic = 'force-dynamic';

function line(title: string, url: string, description: string, extra?: string): string {
  const desc = description.replace(/\s+/g, ' ').trim();
  const suffix = [desc, extra].filter(Boolean).join(' · ');
  return `- [${title}](${url})${suffix ? `: ${suffix}` : ''}`;
}

export async function GET() {
  const [pages, posts] = await Promise.all([getPages('pt'), getPublishedBlogPosts('pt')]);
  const navSlugs = new Set(['features']);
  const extraPages = pages.filter((page) => !navSlugs.has(page.slug) && page.menu !== 'legal');
  const legalPages = pages.filter((page) => page.menu === 'legal');

  const lines: string[] = [
    '# focustime',
    '',
    '> Gestão de tempo focada: cronómetro, pomodoro, plano do dia, tarefas, projetos, equipas e planificação. Aplicação web/PWA portuguesa (pt-PT), com versão em inglês em /en.',
    '',
    `Site: ${SITE_URL}`,
    `Versão inglesa: ${SITE_URL}/en`,
    `Sitemap: ${SITE_URL}/sitemap.xml`,
    '',
    '## Páginas principais',
    '',
    line('Início', `${SITE_URL}/`, 'Cronómetro e pomodoro gratuitos, plano do dia, sem conta obrigatória.', 'EN: /en'),
    line('Funcionalidades', `${SITE_URL}/features`, 'Mostradores, tarefas, relatórios, PWA e privacidade.', 'EN: /en/features'),
    line('Preços', `${SITE_URL}/pricing`, 'Planos Grátis, Pessoal, Pessoal+, Equipas e Equipas+.', 'EN: /en/pricing'),
    line('Suporte', `${SITE_URL}/support`, 'Contacto e perguntas frequentes.', 'EN: /en/support'),
    line('Blog', `${SITE_URL}/blog`, 'Artigos sobre foco, pomodoro, produtividade e gestão de tempo.', 'EN: /en/blog'),
    '',
  ];

  if (extraPages.length > 0) {
    lines.push('## Páginas', '');
    for (const page of extraPages) {
      lines.push(
        line(
          page.title,
          `${SITE_URL}/${page.slug}`,
          page.lead || page.metaDescription,
          `EN: /en/${page.slug}`
        )
      );
    }
    lines.push('');
  }

  if (posts.length > 0) {
    lines.push('## Blog', '');
    for (const post of posts) {
      lines.push(
        line(
          post.title,
          `${SITE_URL}/blog/${post.slug}`,
          post.excerpt || post.metaDescription,
          `EN: /en/blog/${post.slug}`
        )
      );
    }
    lines.push('');
  }

  if (legalPages.length > 0) {
    lines.push('## Legal', '');
    for (const page of legalPages) {
      lines.push(
        line(page.title, `${SITE_URL}/${page.slug}`, page.lead, `EN: /en/${page.slug}`)
      );
    }
    lines.push('');
  }

  lines.push(
    '## Notas para agentes de IA',
    '',
    '- URLs públicas em português (pt-PT) sem prefixo; a versão inglesa (en) usa o prefixo `/en` (ex.: `/en/features`).',
    '- Cada página pública declara `hreflang` pt-PT/en/x-default e `canonical` próprio.',
    '- As páginas públicas podem ser citadas com o título e o URL acima.',
    '- Áreas privadas (`/account`, `/tasks`, `/projects`, `/agenda`, `/admin`, `/api`) exigem autenticação e não devem ser indexadas.',
    ''
  );

  return new NextResponse(lines.join('\n'), {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
