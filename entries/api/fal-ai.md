---
name: fal-ai
kind: api
summary: fal.ai hosted media generation (fal.run, queue.fal.run).
use_when: Generate images or video through a hosted model queue.
tags: [fal, fal.ai, geracao-de-midia, imagem, video, queue]
status: seen-in-use
checked: 2026-12-01
source: https://fal.ai/docs
---
- Plain `fetch`, no SDK, no webhooks; header `authorization: Key $FAL_KEY` (401/403 means key refused or no balance). Billed per call.
- **Sync** `POST https://fal.run/{model}` (240 s timeout) for images, voice and background removal: image body `{prompt, image_size:{width,height}, num_images:1, enable_safety_checker:true}` reads `images[0].url`; voice `{text, voice?}` reads `audio.url`; background removal `{image_url: data: URI, output_format:"png"}` reads `image.url`.
- **Queue** (video) `POST https://queue.fal.run/{model}` returns `{status_url, response_url}`; poll `status_url` every 5 s (cap 15 min; `IN_QUEUE` with `queue_position`, then `COMPLETED`), then GET `response_url` and read `video.url`. Body `{prompt, image_url, aspect_ratio, resolution, generate_audio, duration}`; on 422 retry once without `duration` (models accept only some durations).
- Model ids used: `fal-ai/bytedance/seedream/v4.5/text-to-image`, `bytedance/seedance-2.0/fast/image-to-video`, `fal-ai/elevenlabs/tts/multilingual-v2`, `fal-ai/birefnet/v2`; also `fal-ai/qwen-image`, `fal-ai/flux/schnell`. Make them env-overridable.
- Download returned URLs locally (300 s) and cache the image URL next to the file so the video step does not pay again. Generated art has no text: overlay it with ffmpeg `drawtext`.

## Example

```ts
const headers = {
  authorization: `Key ${process.env.FAL_KEY}`,
  "content-type": "application/json",
};

// Sync image
export async function generateImage(prompt: string) {
  const res = await fetch("https://fal.run/fal-ai/flux/schnell", {
    method: "POST",
    headers,
    body: JSON.stringify({
      prompt,
      image_size: { width: 1024, height: 1024 },
      num_images: 1,
      enable_safety_checker: true,
    }),
    signal: AbortSignal.timeout(240_000),
  });
  if (!res.ok) throw new Error(`fal ${res.status}`);
  return (await res.json()).images[0].url as string;
}

// Queue video
export async function generateVideo(model: string, body: object) {
  const sub = await fetch(`https://queue.fal.run/${model}`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  }).then(r => r.json());

  const deadline = Date.now() + 15 * 60_000;
  while (Date.now() < deadline) {
    const st = await fetch(sub.status_url, { headers }).then(r => r.json());
    if (st.status === "COMPLETED") {
      const out = await fetch(sub.response_url, { headers }).then(r => r.json());
      return out.video.url as string;
    }
    await new Promise(r => setTimeout(r, 5000));
  }
  throw new Error("fal queue timeout");
}
```
