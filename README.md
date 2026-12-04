# AP Video Generator

A free image-to-video studio hosted on Vercel.

## AI mode
- Upload a JPG, PNG or WEBP image up to 4 MB.
- Describe the motion and generate a short clip with the public Wan 2.2 image-to-video Hugging Face Space.
- No API key is required. The public GPU is shared, queued, and may be sleeping or unavailable.
- The Vercel API route proxies the Gradio upload and SSE result stream.
- AI mode creates visual motion only; it does not guarantee speech generation, lip-sync, or hand gestures from a text instruction.
- Generated files are hosted temporarily by the upstream Space. Download your result promptly.

## Local mode
- Optional browser-based zoom/pan animation with WebM export and generated ambient tones.
- Local mode is not generative AI.

## Limits and privacy
- Vercel Hobby functions and the public Hugging Face GPU have usage, duration, and queue limits. This is a free experimental integration, not unlimited generation.
- Images are sent to the public Hugging Face Space for inference. Do not upload private or sensitive photos; use only images you have permission to use.
- The public Space can change or disappear, and the free GPU may reject or time out requests.
