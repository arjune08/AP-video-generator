# AP Video Generator

A browser-based video studio hosted on Vercel. This repository is configured for **free-only generation**.

## Video generation

AI mode tries these public Hugging Face Spaces sequentially and moves to the next provider if a queue fails or times out:

1. LTX-2.3 official Space — image-to-video with synchronized audio.
2. LTX-2.3 Turbo community Space — image-to-video with audio enabled.
3. MiniMax H3 community Space A — native synchronized soundtrack.
4. MiniMax H3 community Space B — an independent public queue for the same model.

The app uses the Gradio JavaScript client in the browser, so long generation jobs do not wait inside a Vercel serverless request. Generated videos are shown in the preview and can be downloaded. An optional user-recorded or uploaded voice track can be combined with the result.

## No Wan and no paid generation

Wan models are not used by this application. Paid Seedance/Higgsfield generation is disabled. The legacy endpoint returns HTTP 410 and never calls a paid provider. No API keys or billing credentials are required.

## Free-provider limitations

The public LTX-2.3 Space uses shared GPU capacity. It can be busy, paused, changed, rate-limited, or unavailable. Free access is not an unlimited or guaranteed service. The application does not silently switch to a paid provider.

## Deployment

1. Push this repository to GitHub.
2. Import it into Vercel or redeploy the existing Vercel project.
3. No environment variables are required for the free-only configuration.

## Privacy

Images are sent to the public Lightricks Hugging Face Space for generation. Only upload images and audio you have permission to use. Project history is stored in the browser.
