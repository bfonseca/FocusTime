
/**
 * Normalizes a URL to be relative if it points to the local dev server.
 * This ensures that images uploaded in different environments (like within the proxy)
 * always point to the correct relative path.
 */
export function normalizeUrl(url: string | null | undefined): string {
  if (!url) return '';
  
  // If it's already a relative path or a data URL, return as is
  if (url.startsWith('/') || url.startsWith('data:')) {
    return url;
  }
  
  try {
    const parsed = new URL(url);
    // If the URL matches a common localhost pattern used in this environments
    if (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') {
      return parsed.pathname + parsed.search + parsed.hash;
    }
    
    // For AI Studio specifically, we might see various hostnames. 
    // If it's any absolute URL pointing to /uploads, we make it relative just in case.
    if (parsed.pathname.startsWith('/uploads')) {
      return parsed.pathname + parsed.search + parsed.hash;
    }
    
  } catch (e) {
    // If it's not a valid URL, it's probably already a relative path or broken
    return url;
  }
  
  return url;
}
