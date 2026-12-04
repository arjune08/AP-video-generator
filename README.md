# AP Video Generator — Free Photo Motion Studio

A free, client-side photo animation tool built with HTML, CSS and JavaScript. It does not call paid AI video APIs.

## What it does

- Upload a JPG, PNG or WEBP photo (up to 12 MB).
- Animate the still image with a gentle cinematic zoom and horizontal camera drift.
- Choose 5, 10, 15, 20, 30 or 45 seconds.
- Select a narration language and type narration text.
- Use device/browser speech synthesis for optional narration playback.
- Generate simple ambient tones and periodic sound effects with the Web Audio API.
- Record the animated canvas and generated Web Audio track to a WebM video file.
- Download the result and keep a lightweight project history in browser local storage.

## Run / deploy

Open `index.html` in a modern browser or deploy this static repository to Vercel. No build command is needed.

## Important limitations (honest)

- This is **photo animation**, not generative AI. It animates the uploaded still photo with camera movement; it cannot invent unseen rooms, change architecture, or generate new realistic scene content.
- Voice availability and language quality depend on speech voices installed on the user's device/browser. Speech synthesis is played by the browser and **is not included in the exported WebM audio track** in this browser-only implementation. The exported audio track contains generated ambient tones and sound effects.
- Video export uses WebM. MP4 conversion is not included because it would require a compatible browser encoder or a conversion service.
- Rendering happens locally on the user's device. Longer videos may take time and use device memory/battery.
- No user account, cloud photo storage, paid API, AI credit system, or backend upload is used. Photos remain in the browser while being processed; the downloaded WebM is saved by the user.
- This tool is free to use, but browser/device capabilities vary.

## Privacy

Photos are read locally by the browser for rendering. The app does not upload them to a server. Do not upload sensitive images on a shared device.
