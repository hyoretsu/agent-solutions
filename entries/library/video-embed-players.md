---
name: video-embed-players
kind: library
summary: Embedded video playback: YouTube iframe API, @vimeo/player and plyr-react with progress tracking and thumbnails.
use_when: Play YouTube/Vimeo/native video with resume and derive thumbnails from a URL.
tags: [video, player, plyr, vimeo, youtube, progresso, thumbnail, oembed]
status: seen-in-use
checked: 2026-12-01
source: https://github.com/sampotts/plyr
---
- Thumbnails: YouTube `img.youtube.com/vi/<id>/mqdefault.jpg` (`hqdefault` has baked-in black bars); Vimeo through `vimeo.com/api/oembed.json?url=https://vimeo.com/<id>` with an in-memory cache. Load the YouTube iframe API by script tag.
- Import `plyr` inside `useEffect` (a module-level import breaks SSR: "document is not defined"; a type-only import at top is fine). Progress in localStorage (`progress_<user>_<video>`) synced to the API with debounce. Vimeo: use the direct player URL `https://player.vimeo.com/video/{id}?h={hash}`. No HLS/DRM, embeds only.

## Example

```ts
export function getYoutubeId(url: string): string | null {
	const m = url.match(/(?:youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=)|youtu\.be\/)([^/?&]+)/);
	return m ? m[1] : null;
}
export function getVimeoId(url: string): string | null {
	return url.match(/vimeo\.com\/(\d+)/)?.[1] ?? null;
}

const vimeoCache: Record<string, string> = {};
export async function resolveThumbnail(url?: string | null): Promise<string | null> {
	if (!url) return null;
	const yt = getYoutubeId(url);
	if (yt) return `https://img.youtube.com/vi/${yt}/mqdefault.jpg`;
	const vimeo = getVimeoId(url);
	if (!vimeo) return null;
	if (vimeoCache[vimeo]) return vimeoCache[vimeo];
	try {
		const res = await fetch(`https://vimeo.com/api/oembed.json?url=https://vimeo.com/${vimeo}`);
		if (!res.ok) return null;
		const data = await res.json();
		return (vimeoCache[vimeo] = data.thumbnail_url ?? null);
	} catch {
		return null;
	}
}

// React: create Plyr only in the browser.
// useEffect(() => { let p; import("plyr").then(({ default: Plyr }) => { p = new Plyr(videoRef.current!); p.on("timeupdate", save); }); return () => p?.destroy(); }, []);
```
