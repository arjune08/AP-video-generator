# AP Video Generator — AP Studio

A responsive, browser-based video concept studio built with plain HTML, CSS and JavaScript. No framework, account, database, or paid service is required to run the interface.

## Features

- Text-to-video and image-to-video concept workflows
- Image upload validation (PNG, JPG, WEBP; 10 MB maximum)
- Aspect ratio, duration, and visual-style controls
- Prompt inspiration helper and live character count
- Local project library saved in the browser
- Responsive mobile and desktop layout
- Free demo mode with clear messaging

## Run locally

Open `index.html` in a browser, or serve the folder with any static web server.

## Deploy to Vercel

Import this GitHub repository into Vercel. Use the **Other** framework preset, leave the build command and output directory empty/default, and deploy the static site. The included `vercel.json` also provides clean static hosting configuration.

## Important: real video generation

This version intentionally saves a **video concept**, not a rendered video. To generate actual videos, connect a video-generation provider through a server-side API route or separate backend:

1. Choose a provider and review its pricing, usage limits, and terms.
2. Store its secret API key as a server-side environment variable in Vercel. Never expose secret keys in `app.js` or any browser bundle.
3. Add a server endpoint that validates prompts and uploads, calls the provider, and returns a job identifier.
4. Poll or receive provider job status securely, then display the completed video URL.
5. Add rate limits, file-size limits, and clear user consent before sending uploaded images to a provider.

No provider, API key, or paid generation service is configured in this repository. Demo mode is safe to test for free.

## Project structure

- `index.html` — application layout
- `styles.css` — responsive visual design
- `app.js` — interactions and local project storage
- `vercel.json` — static deployment configuration
