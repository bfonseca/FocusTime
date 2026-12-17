/**
 * Converte conteúdo rico com H4/H5 em acordeões nativos.
 *
 * Regra global: H4 = pergunta; H5 = marcador invisível do início da resposta.
 * A resposta vai até ao próximo H2, H3 ou H4 (ou ao fim do conteúdo).
 *
 * Compatibilidade FAQ: enquanto o conteúdo da FAQ usar H2 (grupos) + H3
 * (perguntas), a opção `faqLegacy` transforma cada H3 em pergunta e o
 * conteúdo seguinte (até ao próximo H2/H3) em resposta escondida.
 */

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

type Token = HeadingToken | TextToken;

function tokenize(html: string): Token[] {
  const headingRe = /<h([2-6])(?:\s[^>]*)?>([\s\S]*?)<\/h\1\s*>/gi;
  const tokens: Token[] = [];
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

function serialize(tokens: Token[]): string {
  return tokens.map((token) => (token.kind === 'heading' ? token.raw : token.html)).join('');
}

function renderAccordion(question: string, answer: string): string {
  return (
    `<details class="content-accordion">` +
    `<summary class="content-accordion-trigger">` +
    `<span class="content-accordion-title">${question}</span>` +
    `<span class="content-accordion-icon" aria-hidden="true"></span>` +
    `</summary>` +
    `<div class="content-accordion-panel">${answer}</div>` +
    `</details>`
  );
}

function processGlobalTokens(tokens: Token[]): string {
  let out = '';
  let index = 0;

  while (index < tokens.length) {
    const token = tokens[index];

    if (token.kind === 'heading' && token.level === 4) {
      let markerIndex = -1;
      for (let scan = index + 1; scan < tokens.length; scan += 1) {
        const candidate = tokens[scan];
        if (candidate.kind !== 'heading') continue;
        if (candidate.level === 5) {
          markerIndex = scan;
          break;
        }
        if (candidate.level <= 4) break;
      }

      if (markerIndex === -1) {
        out += token.raw;
        index += 1;
        continue;
      }

      let endIndex = markerIndex + 1;
      while (endIndex < tokens.length) {
        const candidate = tokens[endIndex];
        if (candidate.kind === 'heading' && candidate.level <= 4) break;
        endIndex += 1;
      }

      const beforeMarker = serialize(tokens.slice(index + 1, markerIndex)).trim();
      const answerTokens = tokens
        .slice(markerIndex + 1, endIndex)
        .filter((item) => !(item.kind === 'heading' && item.level === 5));
      const answer = serialize(answerTokens).trim();

      out += renderAccordion(
        token.inner.trim(),
        [beforeMarker, answer].filter(Boolean).join('')
      );
      index = endIndex;
      continue;
    }

    // H5 é sempre um marcador invisível; nunca é apresentado como título.
    if (token.kind === 'heading' && token.level === 5) {
      index += 1;
      continue;
    }

    out += token.kind === 'heading' ? token.raw : token.html;
    index += 1;
  }

  return out;
}

function processFaqLegacyTokens(tokens: Token[]): string {
  let out = '';
  let index = 0;

  while (index < tokens.length) {
    const token = tokens[index];

    if (token.kind === 'heading' && token.level === 3) {
      let endIndex = index + 1;
      while (endIndex < tokens.length) {
        const candidate = tokens[endIndex];
        if (candidate.kind === 'heading' && candidate.level <= 3) break;
        endIndex += 1;
      }

      const answer = serialize(tokens.slice(index + 1, endIndex)).trim();
      out += renderAccordion(token.inner.trim(), answer);
      index = endIndex;
      continue;
    }

    out += token.kind === 'heading' ? token.raw : token.html;
    index += 1;
  }

  return out;
}

export function transformContentAccordion(
  html: string,
  options: { faqLegacy?: boolean } = {}
): string {
  if (!html || !/<h[3-5](?:\s[^>]*)?>/i.test(html)) return html;

  const hasH4 = /<h4(?:\s[^>]*)?>/i.test(html);
  if (options.faqLegacy && !hasH4) {
    if (!/<h3(?:\s[^>]*)?>/i.test(html)) return html;
    return processFaqLegacyTokens(tokenize(html));
  }

  if (!hasH4 && !/<h5(?:\s[^>]*)?>/i.test(html)) return html;
  return processGlobalTokens(tokenize(html));
}
