# AP Video Generator

A browser-based video studio hosted on Vercel.

## Video generation modes

- **Wan 2.2 image-to-video:** Upload a JPG, PNG or WEBP image and describe its motion. This uses a shared public Hugging Face Space and may queue or be unavailable.
- **Seedance 2.5 text-to-video:** Enter a text prompt and generate a 5-second, 720p, 16:9 MP4 with generated audio through the official Higgsfield TypeScript SDK. This uses paid Higgsfield API credits.
- **Local photo motion:** Create a simple browser-based zoom/pan animation with WebM export.

## Higgsfield setup

The Higgsfield SDK is used only on the server. Never put credentials in browser code, source files, GitHub commits, or client-visible environment variables.

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env.local`.
3. Open `.env.local` on your own computer and set `HF_CREDENTIALS=key-id:key-secret`. Do not send the value in chat.
4. Keep `.env.local` private. It is ignored by Git.
5. For Vercel deployment, add `HF_CREDENTIALS` as an encrypted server environment variable in the Vercel project settings, then redeploy.
6. The paid API route is disabled by default. Set `SEEDANCE_ENABLED=true` only after adding proper site authentication and usage limits; otherwise anyone who can reach a public endpoint could consume your API credits.

## Run the SDK example

After setting up credentials locally:

```bash
npm run seedance:example
```

The example submits the prompt **“A cinematic scene at sunset”** using the Seedance 2.5 text-to-video model with duration 5, resolution 720p, and aspect ratio 16:9. It waits for completion and prints the video URL only when the request completes successfully. A generation request is billable.

## API route

The website calls `POST /api/seedance`. The route reads `HF_CREDENTIALS` on the server, submits the request with automatic polling, and returns a video URL only for a completed result. Failed, canceled, and moderation-blocked requests are returned as errors.

## Local mode and privacy

Project metadata is stored in this browser. The selected image in Wan 2.2 mode is sent to the public Hugging Face Space. Do not upload private or sensitive photos.
