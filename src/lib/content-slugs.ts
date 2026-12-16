/** Remove sufixo de idioma usado nos conteúdos importados (-pt/-en). */
export function stripContentLocaleSuffix(key: string): string {
  for (const suffix of ['-pt', '-en']) {
    if (key.endsWith(suffix) && key.length > suffix.length) {
      return key.slice(0, -suffix.length);
    }
  }
  return key;
}

export function pageKeyCandidates(slug: string): string[] {
  return Array.from(new Set([slug, `${slug}-pt`, `${slug}-en`]));
}
