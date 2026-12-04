import dotenv from "dotenv";
import { config, higgsfield } from "@higgsfield/client/v2";

dotenv.config({ path: ".env.local" });

const credentials = process.env.HF_CREDENTIALS;
if (!credentials) {
  throw new Error("HF_CREDENTIALS is missing. Add it to .env.local (key-id:key-secret).");
}

config({ credentials });

const result = await higgsfield.subscribe(
  "bytedance/seedance-2.5/text-to-video",
  {
    input: {
      draft: false,
      prompt: "A cinematic scene at sunset",
      duration: 5,
      resolution: "720p",
      aspect_ratio: "16:9",
      output_format: "mp4",
      generate_audio: true,
    },
    withPolling: true,
  },
);

if (result.status !== "completed") {
  const status = String(result.status || "unknown").toLowerCase();
  if (["failed", "canceled", "cancelled", "blocked", "moderated"].includes(status)) {
    throw new Error(`Higgsfield request did not complete: ${status}.`);
  }
  throw new Error(`Higgsfield returned a non-completed status: ${status}.`);
}

const videoUrl = result.video?.url;
if (!videoUrl) {
  throw new Error("Higgsfield marked the request completed but returned no video URL.");
}

console.log("Generated video URL:", videoUrl);
