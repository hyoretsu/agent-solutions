---
name: tts-ptbr-kokoro-chatterbox
kind: library
summary: pt-BR text-to-speech: Kokoro (CPU) and Chatterbox/Qwen3-TTS (GPU) with faster-whisper timings.
use_when: Voice-over for generated videos in Portuguese.
tags: [tts, voz, kokoro, chatterbox, whisper, ffmpeg, audio, pt-br]
status: seen-in-use
checked: 2026-12-01
source: https://github.com/hexgrad/kokoro
---
- Kokoro on CPU needs `espeak-ng`; Chatterbox and Qwen3-TTS need an NVIDIA GPU; `faster-whisper` gives word timing; `ffmpeg` assembles. Docker build arg `AUDIO=cpu|gpu|none` selects which stack to install. Only dependencies and the Dockerfile were read.

## Example

```python
# pip install kokoro soundfile faster-whisper ; apt install espeak-ng ffmpeg
import numpy as np
import soundfile as sf
from kokoro import KPipeline
from faster_whisper import WhisperModel

text = "Olá! Este é um teste de narração em português do Brasil."

# 'p' = Brazilian Portuguese in Kokoro
pipeline = KPipeline(lang_code="p")
chunks = [audio for _, _, audio in pipeline(text, voice="pf_dora")]
sf.write("voice.wav", np.concatenate(chunks), 24000)

# Word-level timings for subtitles / scene sync
model = WhisperModel("small", device="cpu", compute_type="int8")
segments, _ = model.transcribe("voice.wav", language="pt", word_timestamps=True)
for seg in segments:
    for w in seg.words:
        print(f"{w.start:6.2f} {w.end:6.2f} {w.word}")

# Assemble with ffmpeg:
# ffmpeg -i video.mp4 -i voice.wav -map 0:v -map 1:a -c:v copy -shortest out.mp4
```
