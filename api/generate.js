// Free-only image-to-video router. Tries public Hugging Face Spaces in order.
// No paid APIs, API keys, or billing fallbacks are used.
export const config = { api: { bodyParser: false }, maxDuration: 300 };

const PROVIDERS = [
  {
    name: "Wan 2.2 · primary free GPU",
    base: "https://cbensimon-wan2-2-fp8da-aoti-preview2.hf.space",
    endpoint: "generate_video",
    build: ({ inputImage, prompt, durationSeconds, seed }) => [
      inputImage, null, prompt, 6, NEGATIVE, durationSeconds, 1, 1,
      seed, true, 6, "UniPCMultistep", 3.0, 16, false, true,
    ],
  },
  {
    name: "Wan 2.2 · backup public GPU",
    base: "https://zerogpu-aoti-wan2-2-fp8da-aoti-faster.hf.space",
    endpoint: "generate_video",
    build: ({ inputImage, prompt, durationSeconds, seed }) => [
      inputImage, prompt, 6, NEGATIVE, durationSeconds, 1, 1, seed, true,
    ],
  },
];

const NEGATIVE = "low quality, blurry, distorted face, malformed hands, extra fingers, frozen motion, subtitles, watermark";

async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  return Buffer.concat(chunks);
}
function parseMultipart(buffer, contentType) {
  const match = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(contentType || "");
  if (!match) throw new Error("Expected multipart form data.");
  const boundary = Buffer.from("--" + (match[1] || match[2]));
  const parts = [];
  let cursor = 0;
  while ((cursor = buffer.indexOf(boundary, cursor)) !== -1) {
    cursor += boundary.length;
    if (buffer[cursor] === 45 && buffer[cursor + 1] === 45) break;
    if (buffer[cursor] === 13 && buffer[cursor + 1] === 10) cursor += 2;
    const headerEnd = buffer.indexOf(Buffer.from("\r\n\r\n"), cursor);
    if (headerEnd < 0) break;
    const headers = buffer.subarray(cursor, headerEnd).toString("utf8");
    const next = buffer.indexOf(boundary, headerEnd + 4);
    if (next < 0) break;
    let end = next;
    if (buffer[end - 2] === 13 && buffer[end - 1] === 10) end -= 2;
    const data = buffer.subarray(headerEnd + 4, end);
    const name = /name="([^"]+)"/i.exec(headers)?.[1];
    const filename = /filename="([^"]*)"/i.exec(headers)?.[1];
    const type = /content-type:\s*([^\r\n]+)/i.exec(headers)?.[1]?.trim() || "application/octet-stream";
    if (name) parts.push({ name, filename, type, data });
    cursor = next;
  }
  return parts;
}
function findVideo(value, base) {
  if (!value) return null;
  if (typeof value === "string") {
    if (/^https?:\/\//i.test(value)) return value;
    if (/\.(mp4|webm)(\?|$)/i.test(value) || value.startsWith("/")) {
      return base + "/gradio_api/file=" + value.replace(/^\//, "");
    }
    return null;
  }
  if (Array.isArray(value)) {
    for (const item of value) { const found = findVideo(item, base); if (found) return found; }
    return null;
  }
  if (typeof value === "object") {
    for (const key of ["url", "path", "video", "value", "data"]) {
      if (value[key]) { const found = findVideo(value[key], base); if (found) return found; }
    }
  }
  return null;
}
async function generateWith(provider, image, prompt, durationSeconds, filename, mimeType) {
  const upload = new FormData();
  upload.append("files", new Blob([image], { type: mimeType }), filename);
  const uploaded = await fetch(provider.base + "/gradio_api/upload", { method: "POST", body: upload });
  if (!uploaded.ok) throw new Error("Image upload failed (" + uploaded.status + ").");
  const paths = await uploaded.json();
  if (!Array.isArray(paths) || !paths[0]) throw new Error("Provider returned no uploaded image path.");
  const inputImage = {
    path: paths[0],
    url: provider.base + "/gradio_api/file=" + paths[0],
    orig_name: filename,
    size: image.length,
    mime_type: mimeType,
    meta: { _type: "gradio.FileData" },
  };
  const seed = Math.floor(Math.random() * 2147483647);
  const submitted = await fetch(provider.base + "/gradio_api/call/" + provider.endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ data: provider.build({ inputImage, prompt, durationSeconds, seed }) }),
  });
  if (!submitted.ok) throw new Error("Provider rejected the job (" + submitted.status + ").");
  const job = await submitted.json();
  if (!job.event_id) throw new Error("Provider did not return a job ID.");
  const result = await fetch(provider.base + "/gradio_api/call/" + provider.endpoint + "/" + job.event_id, {
    headers: { Accept: "text/event-stream" },
  });
  if (!result.ok || !result.body) throw new Error("Could not read provider result (" + result.status + ").");
  const stream = await result.text();
  const blocks = stream.split("\n\n");
  const completeBlock = blocks.find(block => block.split("\n").some(line => line.trim() === "event: complete"));
  const errorBlock = blocks.find(block => block.split("\n").some(line => line.trim() === "event: error"));
  const complete = completeBlock?.split("\n").find(line => line.startsWith("data:"));
  const errorLine = errorBlock?.split("\n").find(line => line.startsWith("data:"));
  if (errorLine && !complete) throw new Error(errorLine.slice(5).trim());
  if (!complete) throw new Error("Provider finished without a completed video event.");
  let payload;
  try { payload = JSON.parse(complete.slice(5).trim()); } catch { throw new Error("Provider returned an unreadable result."); }
  const videoUrl = findVideo(payload, provider.base);
  if (!videoUrl) throw new Error("Provider completed but returned no video file.");
  return videoUrl;
}
function sendError(res, status, message) {
  if (res.headersSent) { res.write("event: error\ndata: " + JSON.stringify(message) + "\n\n"); res.end(); return; }
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify({ error: message }));
}
export default async function handler(req, res) {
  if (req.method !== "POST") return sendError(res, 405, "Use POST to generate a video.");
  try {
    const raw = await readBody(req);
    if (raw.length > 4.4 * 1024 * 1024) return sendError(res, 413, "Image must be 4 MB or smaller.");
    const parts = parseMultipart(raw, req.headers["content-type"]);
    const image = parts.find(part => part.name === "image");
    const paramsPart = parts.find(part => part.name === "params");
    if (!image?.data?.length) return sendError(res, 400, "Upload an image first.");
    if (image.data.length > 4 * 1024 * 1024) return sendError(res, 413, "Image must be 4 MB or smaller.");
    if (!["image/png", "image/jpeg", "image/webp"].includes(image.type)) return sendError(res, 400, "Use a JPG, PNG or WEBP image.");
    let params = {};
    try { params = JSON.parse(paramsPart?.data.toString("utf8") || "{}"); } catch {}
    const prompt = String(params.prompt || "Make this image come alive with natural cinematic motion.").slice(0, 800);
    const durationSeconds = Math.min(10, Math.max(0.5, Number(params.durationSeconds) || 5));
    const failures = [];
    for (const provider of PROVIDERS) {
      try {
        const videoUrl = await generateWith(provider, image.data, prompt, durationSeconds, image.filename || "photo.jpg", image.type);
        res.statusCode = 200;
        res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
        res.setHeader("Cache-Control", "no-cache, no-transform");
        res.write("event: complete\ndata: " + JSON.stringify([{ url: videoUrl, provider: provider.name }]) + "\n\n");
        return res.end();
      } catch (error) {
        failures.push(provider.name + ": " + (error instanceof Error ? error.message : "unavailable"));
      }
    }
    return sendError(res, 502, "All free video providers are currently unavailable. " + failures.join(" | ") + " Try again later or use Local photo motion. No paid provider was contacted.");
  } catch (error) {
    return sendError(res, 502, error instanceof Error ? error.message : "Free video generation failed.");
  }
}
