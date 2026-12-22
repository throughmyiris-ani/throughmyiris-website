/** Turn a YouTube or Vimeo page URL into a privacy-friendly embed URL. */
export function toEmbedUrl(url: string): string | null {
  try {
    const u = new URL(url.trim());
    const host = u.hostname.replace(/^www\.|^m\./, "");
    let id: string | null = null;
    if (host === "youtu.be") id = u.pathname.slice(1);
    else if (host === "youtube.com" || host === "youtube-nocookie.com") {
      id = u.searchParams.get("v") ?? u.pathname.match(/\/(?:embed|shorts|live)\/([\w-]+)/)?.[1] ?? null;
    }
    if (id && /^[\w-]{6,20}$/.test(id)) return `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&modestbranding=1`;
    if (host === "vimeo.com" || host === "player.vimeo.com") {
      const vid = u.pathname.match(/(\d{6,})/)?.[1];
      if (vid) return `https://player.vimeo.com/video/${vid}?autoplay=1&dnt=1`;
    }
  } catch {
    // not a URL
  }
  return null;
}

export function youtubeThumb(url: string): string | null {
  const embed = toEmbedUrl(url);
  const id = embed?.match(/youtube-nocookie\.com\/embed\/([\w-]+)/)?.[1];
  return id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : null;
}
