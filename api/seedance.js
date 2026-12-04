import { config as configureHiggsfield, higgsfield } from "@higgsfield/client/v2";

export const config = { maxDuration: 300 };

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Use POST to generate a video." });
  }

  if (process.env.SEEDANCE_ENABLED !== "true") {
    return res.status(503).json({ error: "Seedance generation is disabled until the site owner enables it after configuring access controls." });
  }

  if (!process.env.HF_CREDENTIALS) {
    return res.status(503).json({ error: "Seedance is not configured yet. Add HF_CREDENTIALS to the server environment." });
  }

  try {
    const { prompt, duration = 5, resolution = "720p", aspect_ratio = "16:9" } = req.body || {};
    if (typeof prompt !== "string" || !prompt.trim()) {
      return res.status(400).json({ error: "Enter a video prompt." });
    }
    if (![5].includes(Number(duration))) {
      return res.status(400).json({ error: "This configured example uses a 5-second generation." });
    }
    if (!["720p"].includes(resolution) || !["16:9"].includes(aspect_ratio)) {
      return res.status(400).json({ error: "This configured example uses 720p and 16:9." });
    }

    configureHiggsfield({ credentials: process.env.HF_CREDENTIALS });
    const result = await higgsfield.subscribe(
      "bytedance/seedance-2.5/text-to-video",
      {
        input: {
          draft: false,
          prompt: prompt.trim().slice(0, 2000),
          duration: 5,
          resolution: "720p",
          aspect_ratio: "16:9",
          output_format: "mp4",
          generate_audio: true,
        },
        withPolling: true,
      },
    );

    const status = String(result.status || "unknown").toLowerCase();
    if (status !== "completed") {
      const blocked = ["blocked", "moderated"].includes(status);
      return res.status(502).json({
        error: blocked
          ? "The request was blocked by content moderation. Try a different prompt."
          : ["failed", "canceled", "cancelled"].includes(status)
            ? `Video generation did not complete (${status}).`
            : `Video generation returned a non-completed status (${status}).`,
        status,
      });
    }

    const videoUrl = result.video?.url;
    if (!videoUrl) {
      return res.status(502).json({ error: "The request completed but no video URL was returned.", status });
    }
    return res.status(200).json({ status: "completed", videoUrl });
  } catch (error) {
    // Never log credentials or the full SDK error object.
    return res.status(502).json({
      error: error instanceof Error ? error.message : "Video generation failed.",
    });
  }
}
