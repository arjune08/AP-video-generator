# AP Video Generator

A browser-based video studio hosted on Vercel. This repository is configured for **free-only generation**.

## Video generation

- **Free Wan 2.2 primary:** Image-to-video through a public Hugging Face Space.
- **Free Wan 2.2 backup:** If the primary provider fails, the server tries a second public Hugging Face Space.
- **Local photo motion:** Browser-based zoom/pan video export.
- **Audio:** Upload an audio file or record a voice track; the browser can combine it with the generated video. Device speech preview depends on voices installed on the phone.

## No paid generation

Paid Seedance/Higgsfield generation is disabled. The server endpoint returns HTTP 410 and never calls a paid provider. No API keys or billing credentials are required. Do not add paid provider keys or re-enable paid routes.

## Free-provider limitations

Public GPU Spaces are shared services. They can be busy, paused, changed, rate-limited, or unavailable. Automatic fallback only works when the backup Space and its public Gradio API are online and compatible. This does not guarantee unlimited or always-available generation.

## Deployment

1. Push this repository to GitHub.
2. Import it into Vercel or redeploy the existing Vercel project.
3. No environment variables are required for the free-only configuration.

## Privacy

Image uploads are sent to the selected public Hugging Face Space for generation. Only upload images and audio you have permission to use. Project history is stored in the browser.
