import { prisma } from '@/lib/prisma';
import { stripContentLocaleSuffix } from '@/lib/content-slugs';

/**
 * Base de conhecimento do assistente: FAQ, páginas editáveis e artigos do blog
 * guardados em ContentItem. A pesquisa é feita localmente por palavras-chave
 * (sem serviços externos nem embeddings) para manter o contentor autónomo.
 */

export type KnowledgeType = 'faq' | 'page' | 'blog';

export interface KnowledgeChunk {
  id: string;
  type: KnowledgeType;
  title: string;
  section: string;
  text: string;
  href: string;
  locale: string;
  aliases: string[];
  titleNorm: string;
  sectionNorm: string;
  textNorm: string;
  aliasesNorm: string;
}

interface ContentRow {
  type: string;
  key: string;
  locale: string | null;
  data: unknown;
  sortOrder: number;
  updatedAt: Date;
}

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  apos: "'",
  gt: '>',
  lt: '<',
  nbsp: ' ',
  quot: '"',
  hellip: '…',
  mdash: '—',
  ndash: '–',
  laquo: '«',
  raquo: '»',
  ordm: 'º',
  ordf: 'ª',
  ccedil: 'ç',
  Ccedil: 'Ç',
  atilde: 'ã',
  Atilde: 'Ã',
  otilde: 'õ',
  Otilde: 'Õ',
  aacute: 'á',
  Aacute: 'Á',
  agrave: 'à',
  Agrave: 'À',
  acirc: 'â',
  Acirc: 'Â',
  eacute: 'é',
  Eacute: 'É',
  egrave: 'è',
  Egrave: 'È',
  ecirc: 'ê',
  Ecirc: 'Ê',
  iacute: 'í',
  Iacute: 'Í',
  oacute: 'ó',
  Oacute: 'Ó',
  ocirc: 'ô',
  Ocirc: 'Ô',
  uacute: 'ú',
  Uacute: 'Ú',
  ucirc: 'û',
  Ucirc: 'Û',
  uuml: 'ü',
  Uuml: 'Ü',
  ccaron: 'č',
  scaron: 'š',
  zcaron: 'ž',
};

function decodeEntities(value: string): string {
  return value
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&([a-zA-Z][a-zA-Z0-9]+);/g, (match, name) => NAMED_ENTITIES[name] ?? match);
}

export function htmlToText(html: string): string {
  return decodeEntities(
    html
      .replace(/<(?:br|\/p|\/div|\/li|\/h[1-6])[^>]*>/gi, '\n')
      .replace(/<[^>]+>/g, ' ')
  )
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim();
}

export function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const STOPWORDS = new Set([
  // PT
  'a', 'o', 'as', 'os', 'um', 'uma', 'uns', 'umas', 'de', 'do', 'da', 'dos', 'das',
  'em', 'no', 'na', 'nos', 'nas', 'por', 'para', 'com', 'sem', 'e', 'ou', 'que',
  'qual', 'quais', 'como', 'onde', 'quando', 'porque', 'porquê', 'quanto', 'quantos',
  'meu', 'meus', 'minha', 'minhas', 'teu', 'teus', 'tua', 'tuas', 'seu', 'seus', 'sua', 'suas',
  'eu', 'tu', 'ele', 'ela', 'nos', 'vos', 'eles', 'elas', 'me', 'te', 'se', 'lhe',
  'ser', 'estar', 'sou', 'estou', 'sao', 'são', 'esta', 'este', 'isto', 'isso', 'aquilo',
  'ao', 'aos', 'à', 'às', 'pelo', 'pela', 'pelos', 'pelas', 'num', 'numa',
  'ja', 'já', 'nao', 'não', 'sim', 'mais', 'menos', 'muito', 'pouco',
  'consigo', 'podes', 'posso', 'pode', 'fazer', 'ver', 'ter', 'tem', 'tens', 'tenho',
  // EN
  'the', 'an', 'and', 'or', 'of', 'to', 'in', 'on', 'at', 'for', 'with', 'without',
  'is', 'are', 'was', 'were', 'be', 'been', 'do', 'does', 'did', 'can', 'could',
  'how', 'what', 'where', 'when', 'why', 'which', 'who', 'my', 'your', 'our', 'their',
  'i', 'you', 'he', 'she', 'it', 'we', 'they', 'me', 'him', 'her', 'us', 'them',
  'this', 'that', 'these', 'those', 'from', 'by', 'about', 'have', 'has', 'had',
  'not', 'no', 'yes', 'more', 'less', 'very', 'there', 'here', 'use', 'using',
]);

export function tokenize(value: string): string[] {
  return normalizeText(value)
    .split(/\s+/)
    .filter((token) => token.length > 2 && !STOPWORDS.has(token));
}

export function detectLocale(value: string): 'pt' | 'en' {
  const lower = ` ${normalizeText(value)} `;
  const enMarkers = [' the ', ' how ', ' what ', ' where ', ' when ', ' why ', ' can ', ' my ', ' your ', ' is ', ' are ', ' do ', ' does ', ' with ', ' for ', ' on '];
  const ptMarkers = [' onde ', ' como ', ' qual ', ' quais ', ' consigo ', ' posso ', ' meus ', ' minhas ', ' meu ', ' minha ', ' para ', ' com ', ' que ', ' de ', ' do ', ' da ', ' nao '];
  let en = 0;
  let pt = 0;
  for (const marker of enMarkers) if (lower.includes(marker)) en += 1;
  for (const marker of ptMarkers) if (lower.includes(marker)) pt += 1;
  // Palavras características em português (mesmo sem acentos).
  if (/\b(relatorio|relatorios|tarefa|tarefas|projeto|projetos|cliente|clientes|conta|ficheiro|telemovel)\b/.test(lower)) pt += 1;
  return en > pt ? 'en' : 'pt';
}

interface HeadingToken {
  kind: 'heading';
  level: number;
  inner: string;
  raw: string;
}

interface TextToken {
  kind: 'text';
  html: string;
}

function tokenizeHtml(html: string): Array<HeadingToken | TextToken> {
  const headingRe = /<h([1-6])(?:\s[^>]*)?>([\s\S]*?)<\/h\1\s*>/gi;
  const tokens: Array<HeadingToken | TextToken> = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = headingRe.exec(html))) {
    if (match.index > lastIndex) {
      tokens.push({ kind: 'text', html: html.slice(lastIndex, match.index) });
    }
    tokens.push({
      kind: 'heading',
      level: Number(match[1]),
      inner: match[2],
      raw: match[0],
    });
    lastIndex = headingRe.lastIndex;
  }
  if (lastIndex < html.length) {
    tokens.push({ kind: 'text', html: html.slice(lastIndex) });
  }
  return tokens;
}

function splitLongText(text: string, maxLength = 750): string[] {
  if (text.length <= maxLength) return text ? [text] : [];
  const paragraphs = text.split(/\n+/).filter(Boolean);
  const chunks: string[] = [];
  let current = '';
  for (const paragraph of paragraphs) {
    if (!current) {
      if (paragraph.length <= maxLength) {
        current = paragraph;
      } else {
        // Divide parágrafos soltos em frases para não cortar palavras.
        const sentences = paragraph.match(/[^.!?]+[.!?]+|[^.!?]+$/g) ?? [paragraph];
        let sentenceBuf = '';
        for (const sentence of sentences) {
          if (sentenceBuf && (sentenceBuf + sentence).length > maxLength) {
            chunks.push(sentenceBuf.trim());
            sentenceBuf = '';
          }
          sentenceBuf += sentence;
        }
        if (sentenceBuf.trim()) current = sentenceBuf.trim();
      }
      continue;
    }
    if ((current + '\n' + paragraph).length <= maxLength) {
      current += '\n' + paragraph;
    } else {
      chunks.push(current.trim());
      current = paragraph.length <= maxLength ? paragraph : paragraph.slice(0, maxLength);
    }
  }
  if (current.trim()) chunks.push(current.trim());
  return chunks;
}

function makeChunk(
  item: ContentRow,
  type: KnowledgeType,
  title: string,
  section: string,
  text: string,
  href: string,
  locale: string,
  aliases: string[] = []
): KnowledgeChunk | null {
  const cleanTitle = htmlToText(title).replace(/\s+/g, ' ').trim();
  const cleanSection = htmlToText(section).replace(/\s+/g, ' ').trim();
  const cleanText = htmlToText(text).replace(/\s+/g, ' ').trim();
  if (!cleanText || !cleanTitle) return null;
  const cleanAliases = aliases
    .map((alias) => htmlToText(alias).replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .slice(0, 20);
  return {
    id: `${item.key}:${type}:${cleanSection}:${cleanTitle}:${cleanText.slice(0, 40)}`,
    type,
    title: cleanTitle,
    section: cleanSection,
    text: cleanText.slice(0, 1400),
    href,
    locale,
    aliases: cleanAliases,
    titleNorm: normalizeText(cleanTitle),
    sectionNorm: normalizeText(cleanSection),
    textNorm: normalizeText(cleanText),
    aliasesNorm: normalizeText(cleanAliases.join(' || ')),
  };
}

function buildFaqAliasMap(lines: string[]): Map<string, string[]> {
  const map = new Map<string, string[]>();
  for (const line of lines) {
    const parts = line
      .split('|')
      .map((part) => part.trim())
      .filter(Boolean);
    if (parts.length < 2) continue;
    const canonical = normalizeText(parts[0]);
    if (!canonical) continue;
    const current = map.get(canonical) ?? [];
    map.set(canonical, [...current, ...parts.slice(1)]);
  }
  return map;
}

function aliasesForQuestion(question: string, map: Map<string, string[]>): string[] {
  const questionNorm = normalizeText(question);
  if (!questionNorm) return [];
  const result: string[] = [];
  for (const [canonical, aliases] of map.entries()) {
    if (questionNorm === canonical || questionNorm.includes(canonical) || canonical.includes(questionNorm)) {
      result.push(...aliases);
    }
  }
  return result;
}

function parseFaq(
  item: ContentRow,
  body: string,
  href: string,
  locale: string,
  aliases: string[] = []
): KnowledgeChunk[] {
  const tokens = tokenizeHtml(body);
  const chunks: KnowledgeChunk[] = [];
  const aliasMap = buildFaqAliasMap(aliases);
  let group = '';
  let question = '';
  let answer = '';

  const flush = () => {
    if (!question) return;
    const questionAliases = aliasesForQuestion(question, aliasMap);
    for (const part of splitLongText(htmlToText(answer))) {
      const chunk = makeChunk(item, 'faq', question, group, part, href, locale, questionAliases);
      if (chunk) chunks.push(chunk);
    }
    question = '';
    answer = '';
  };

  for (const token of tokens) {
    if (token.kind === 'heading') {
      if (token.level === 2) {
        flush();
        group = htmlToText(token.inner);
      } else if (token.level === 3 || token.level === 4) {
        flush();
        question = htmlToText(token.inner);
      } else if (token.level === 5) {
        // Marcador invisível do início da resposta.
      } else {
        answer += `\n${htmlToText(token.inner)}`;
      }
    } else if (question) {
      answer += token.html;
    }
  }
  flush();

  // Fallback para FAQs sem cabeçalhos: usa secções genéricas.
  if (chunks.length === 0) {
    return parseGenericSections(item, 'faq', body, href, locale, 'FAQ', aliases);
  }
  return chunks;
}

function parseGenericSections(
  item: ContentRow,
  type: KnowledgeType,
  body: string,
  href: string,
  locale: string,
  fallbackTitle: string,
  aliases: string[] = []
): KnowledgeChunk[] {
  const tokens = tokenizeHtml(body);
  const chunks: KnowledgeChunk[] = [];
  const pageTitle = htmlToText(String((item.data as Record<string, unknown>)?.title ?? fallbackTitle));
  let section = '';
  let buffer = '';

  const flush = () => {
    const text = htmlToText(buffer);
    if (!text) return;
    for (const part of splitLongText(text)) {
      const chunk = makeChunk(item, type, pageTitle, section, part, href, locale, aliases);
      if (chunk) chunks.push(chunk);
    }
    buffer = '';
  };

  for (const token of tokens) {
    if (token.kind === 'heading') {
      flush();
      const headingText = htmlToText(token.inner);
      if (token.level <= 2) {
        section = headingText;
        // O título do grupo entra no texto para a pesquisa o encontrar.
        buffer += headingText;
      } else {
        section = section ? `${section} · ${headingText}` : headingText;
        buffer += headingText;
      }
    } else {
      buffer += token.html;
    }
  }
  flush();

  if (chunks.length === 0) {
    for (const part of splitLongText(htmlToText(body))) {
      const chunk = makeChunk(item, type, pageTitle, '', part, href, locale, aliases);
      if (chunk) chunks.push(chunk);
    }
  }
  return chunks;
}

function extractAliases(data: Record<string, unknown>): string[] {
  const raw = data.aliases;
  if (Array.isArray(raw)) {
    return raw.map((entry) => String(entry ?? '').trim()).filter(Boolean).slice(0, 500);
  }
  if (typeof raw === 'string') {
    return raw
      .split(/\r?\n/)
      .map((entry) => entry.trim())
      .filter(Boolean)
      .slice(0, 500);
  }
  return [];
}

function parseContentItem(item: ContentRow): KnowledgeChunk[] {
  const data = (item.data ?? {}) as Record<string, unknown>;
  const body = typeof data.body === 'string' ? data.body : '';
  if (!body.trim()) return [];
  const aliases = extractAliases(data);
  const inferredLocale = item.locale ?? (/-(en|pt)$/i.exec(item.key)?.[1]?.toLowerCase() ?? 'pt');
  const locale = inferredLocale === 'en' ? 'en' : 'pt';
  const base = stripContentLocaleSuffix(item.key);
  const prefix = locale === 'en' ? '/en' : '';

  if (item.type === 'faq') {
    return parseFaq(item, body, `${prefix}/support`, locale, aliases);
  }

  if (item.type === 'blog') {
    return parseGenericSections(item, 'blog', body, `${prefix}/blog/${base}`, locale, base, aliases);
  }

  if (item.type === 'page') {
    return parseGenericSections(item, 'page', body, `${prefix}/${base}`, locale, base, aliases);
  }
  return [];
}

let cache: { loadedAt: number; chunks: KnowledgeChunk[] } | null = null;
const CACHE_TTL_MS = 30_000;

async function loadAllChunks(): Promise<KnowledgeChunk[]> {
  if (cache && Date.now() - cache.loadedAt < CACHE_TTL_MS) return cache.chunks;
  try {
    const items = await prisma.contentItem.findMany({
      where: { type: { in: ['faq', 'page', 'blog'] }, active: true },
      select: { type: true, key: true, locale: true, data: true, sortOrder: true, updatedAt: true },
      orderBy: [{ sortOrder: 'asc' }, { updatedAt: 'desc' }],
    });

    // Para cada tipo+slug+idioma escolhe a variante mais específica.
    const byBase = new Map<string, ContentRow>();
    for (const item of items) {
      const base = stripContentLocaleSuffix(item.key);
      const itemLocale = item.locale ?? (/-(en|pt)$/i.exec(item.key)?.[1] ?? 'pt');
      const mapKey = `${item.type}:${base}:${itemLocale}`;
      const current = byBase.get(mapKey);
      if (!current) {
        byBase.set(mapKey, item);
        continue;
      }
      const currentLocale = current.locale ?? (/-(en|pt)$/i.exec(current.key)?.[1] ?? 'pt');
      const itemExplicit = item.key.endsWith(`-${itemLocale}`) || item.locale === itemLocale;
      const currentExplicit = current.key.endsWith(`-${currentLocale}`) || current.locale === currentLocale;
      if (itemExplicit && !currentExplicit) byBase.set(mapKey, item);
    }

    const chunks: KnowledgeChunk[] = [];
    for (const item of byBase.values()) {
      chunks.push(...parseContentItem(item));
    }
    cache = { loadedAt: Date.now(), chunks };
    return chunks;
  } catch (error) {
    console.error('Assistant knowledge load error:', error);
    return cache?.chunks ?? [];
  }
}

export interface KnowledgeSearchResult {
  chunks: KnowledgeChunk[];
  queryTokens: string[];
}

export async function searchKnowledge(
  query: string,
  options: { locale?: 'pt' | 'en'; limit?: number } = {}
): Promise<KnowledgeSearchResult> {
  const queryTokens = Array.from(new Set(tokenize(query))).slice(0, 12);
  if (queryTokens.length === 0) return { chunks: [], queryTokens };
  const locale = options.locale ?? detectLocale(query);
  const all = await loadAllChunks();
  const inLocale = all.filter((chunk) => chunk.locale === locale);
  const pool = inLocale.length > 0 ? inLocale : all;
  const queryNorm = normalizeText(query);

  const scored = pool
    .map((chunk) => {
      let score = 0;
      let matched = 0;
      for (const term of queryTokens) {
        const inTitle = chunk.titleNorm.includes(term);
        const inSection = chunk.sectionNorm.includes(term);
        const inAliases = chunk.aliasesNorm.includes(term);
        const inText = chunk.textNorm.includes(term);
        if (inTitle || inSection || inAliases || inText) matched += 1;
        if (inTitle) score += 5;
        if (inSection) score += 3;
        if (inAliases) score += 4;
        if (inText) score += 1;
      }
      if (matched === 0) return { chunk, score: 0 };
      // Frase exata (ex.: título da pergunta) vale mais.
      if (queryNorm.length > 8 && chunk.titleNorm.includes(queryNorm)) score += 8;
      if (queryNorm.length > 12 && chunk.textNorm.includes(queryNorm)) score += 4;
      if (chunk.type === 'faq') score += 1;
      // Perguntas curtas tendem a ser FAQ.
      if (chunk.text.length < 80) score += 0.5;
      return { chunk, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score);

  const limit = options.limit ?? 3;
  return { chunks: scored.slice(0, limit).map((entry) => entry.chunk), queryTokens };
}

export function formatKnowledgeContext(chunks: KnowledgeChunk[]): string {
  if (chunks.length === 0) return '(Sem resultados relevantes na base de conhecimento.)';
  return chunks
    .map((chunk, index) => {
      const label =
        chunk.type === 'faq'
          ? 'FAQ'
          : chunk.type === 'blog'
            ? 'Blog'
            : 'Página';
      const heading = [chunk.section, chunk.title].filter(Boolean).join(' — ');
      return `[${index + 1}] ${label} — ${heading} (${chunk.href})\n${chunk.text}`;
    })
    .join('\n\n');
}

/**
 * Devolve diretamente a resposta da FAQ quando o título da pergunta coincide
 * com o pedido do utilizador. Evita que um modelo pequeno contradiga a FAQ.
 */
export async function lookupFaqAnswer(query: string, locale?: 'pt' | 'en'): Promise<string | null> {
  const queryTokens = Array.from(new Set(tokenize(query)));
  if (queryTokens.length === 0) return null;
  const lang = locale ?? detectLocale(query);
  const all = await loadAllChunks();
  const faqs = all.filter((chunk) => chunk.type === 'faq' && chunk.locale === lang);
  if (faqs.length === 0) return null;

  const queryNorm = normalizeText(query);
  const scored = new Map<string, { score: number; chunks: KnowledgeChunk[] }>();
  for (const chunk of faqs) {
    const titleNorm = chunk.titleNorm;
    const titleTokens = new Set([
      ...tokenize(chunk.title),
      ...chunk.aliases.flatMap((alias) => tokenize(alias)),
    ]);
    const matched = queryTokens.filter((token) => titleTokens.has(token)).length;
    const coverage = matched / queryTokens.length;
    if (matched === 0) continue;
    const valid =
      queryTokens.length <= 2
        ? matched >= 1 && coverage >= 0.5
        : matched >= 2 && coverage >= 0.6;
    const exactTitleMatch =
      (queryNorm.length > 6 && titleNorm.includes(queryNorm)) ||
      (queryNorm.length > 6 && chunk.aliasesNorm.includes(queryNorm));
    if (!valid && !exactTitleMatch) continue;
    const score = matched * 3 + coverage * 4 + (exactTitleMatch ? 6 : 0);
    const current = scored.get(titleNorm);
    if (!current || score > current.score) {
      scored.set(titleNorm, {
        score,
        chunks: current ? [...current.chunks, chunk] : [chunk],
      });
    } else {
      current.chunks.push(chunk);
    }
  }

  const best = [...scored.values()].sort((a, b) => b.score - a.score)[0];
  if (!best) return null;
  const first = best.chunks[0];
  const answer = Array.from(new Set(best.chunks.map((chunk) => chunk.text)))
    .join('\n\n')
    .slice(0, 1800);
  if (!answer) return null;
  return `FAQ — ${first.title}\n\n${answer}\n\nFonte: ${first.href}`;
}

/**
 * Quando a pergunta coincide claramente com o título de uma página ou artigo
 * do blog, devolve o conteúdo real desse artigo (sem o reinterpretar).
 */
export async function lookupContentAnswer(query: string, locale?: 'pt' | 'en'): Promise<string | null> {
  const queryTokens = Array.from(new Set(tokenize(query)));
  if (queryTokens.length < 3) return null;
  const lang = locale ?? detectLocale(query);
  const all = await loadAllChunks();
  const content = all.filter(
    (chunk) => (chunk.type === 'page' || chunk.type === 'blog') && chunk.locale === lang
  );
  if (content.length === 0) return null;

  // Pontua cada título único (página/artigo), não cada secção.
  const groups = new Map<string, { score: number; chunks: KnowledgeChunk[] }>();
  for (const chunk of content) {
    const groupKey = `${chunk.type}:${chunk.href}`;
    let group = groups.get(groupKey);
    if (!group) {
      const titleTokens = new Set([
        ...tokenize(chunk.title),
        ...chunk.aliases.flatMap((alias) => tokenize(alias)),
      ]);
      const matched = queryTokens.filter((token) => titleTokens.has(token)).length;
      const coverage = matched / queryTokens.length;
      const valid = matched >= 2 && coverage >= 0.5;
      if (!valid) continue;
      group = { score: matched * 3 + coverage * 3, chunks: [] };
      groups.set(groupKey, group);
    }
    group.chunks.push(chunk);
  }

  const best = [...groups.values()].sort((a, b) => b.score - a.score)[0];
  if (!best) return null;
  // Usa apenas chunks com o título principal do artigo/página.
  const mainTitle = best.chunks[0].title;
  const ordered = content
    .filter((chunk) => best.chunks.some((entry) => entry.id === chunk.id))
    .filter((chunk) => chunk.title === mainTitle);
  const parts = Array.from(new Set(ordered.map((chunk) => chunk.text)));
  const answer = parts.join('\n\n').slice(0, 1800);
  if (!answer) return null;
  const first = ordered[0] ?? best.chunks[0];
  const label = first.type === 'blog' ? 'Blog' : 'Página';
  return `${label} — ${first.title}\n\n${answer}\n\nFonte: ${first.href}`;
}
