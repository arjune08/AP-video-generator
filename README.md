# AP Video Generator

A browser-based video studio hosted on Vercel. This repository is configured for **free-only generation**.

## Video generation

- **LTX-2.3:** Primary image-to-video model using the public Lightricks Hugging Face Space. The model can generate synchronized video and audio.
- **Local photo motion:** Browser-based zoom/pan video export.
- **Optional voice track:** Upload an audio file or record a voice track and combine it with the generated video in the browser.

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
