---
name: youtube-data-api-v3
kind: api
summary: YouTube Data API v3 (videos.list, channels.list) plus the keyless oEmbed fallback.
use_when: Fetch YouTube video or channel metadata from a link.
tags: [youtube, google-api, videos, channels, oembed, metadata, video]
status: seen-in-use
checked: 2026-12-01
source: https://developers.google.com/youtube/v3
---
- Backend uses `@googleapis/youtube` with an API key (env `GOOGLE_API_KEY`) and `iso8601-duration` to parse lengths. The frontend can fall back to `youtube.com/oembed` without a key.
- Quota limits (default 10,000 units/day) are not handled in the code. Keep the key server-side, never in client bundles.
- Comments: `GET googleapis.com/youtube/v3/commentThreads?part=snippet&maxResults=20&textFormat=plainText`; playback with `react-native-youtube-iframe`. Proxy these through a backend so the key stays private.

## Example

```ts
import { youtube } from "@googleapis/youtube";
import { parse, toSeconds } from "iso8601-duration";

const yt = youtube({ version: "v3", auth: process.env.GOOGLE_API_KEY });

export async function getVideo(id: string) {
  const { data } = await yt.videos.list({ part: ["snippet", "contentDetails"], id: [id] });
  const item = data.items?.[0];
  if (!item) return null;
  return {
    title: item.snippet?.title,
    channelId: item.snippet?.channelId,
    thumbnail: item.snippet?.thumbnails?.high?.url,
    seconds: toSeconds(parse(item.contentDetails?.duration ?? "PT0S")),
  };
}

// Keyless fallback (title, author, thumbnail only)
export async function oembed(url: string) {
  const res = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}`);
  return res.ok ? res.json() : null;
}
```
