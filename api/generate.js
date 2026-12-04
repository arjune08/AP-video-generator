// Vercel serverless proxy for the public Wan 2.2 Hugging Face Space.
// No API key is required. The upstream GPU is shared and may queue or sleep.
export const config = { api: { bodyParser: false }, maxDuration: 300 };
const HF = "https://cbensimon-wan2-2-fp8da-aoti-preview2.hf.space";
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
    const image = parts.find(p => p.name === "image");
    const paramsPart = parts.find(p => p.name === "params");
    if (!image || !image.data.length) return sendError(res, 400, "Upload an image first.");
    if (image.data.length > 4 * 1024 * 1024) return sendError(res, 413, "Image must be 4 MB or smaller.");
    if (!["image/png", "image/jpeg", "image/webp"].includes(image.type)) return sendError(res, 400, "Use a JPG, PNG or WEBP image.");
    let params = {};
    try { params = JSON.parse(paramsPart?.data.toString("utf8") || "{}"); } catch {}
    const prompt = String(params.prompt || "Make this image come alive with natural, cinematic motion.").slice(0, 800);
    // This Space supports 8–160 frames at 16 fps (max 10 seconds).
    const durationSeconds = Math.min(10, Math.max(0.5, Number(params.durationSeconds) || 10));
    const upload = new FormData();
    upload.append("files", new Blob([image.data], { type: image.type }), image.filename || "photo.jpg");
    const uploadRes = await fetch(HF + "/gradio_api/upload", { method: "POST", body: upload });
    if (!uploadRes.ok) throw new Error("The free GPU image upload failed (" + uploadRes.status + "). Try again later.");
    const paths = await uploadRes.json();
    if (!Array.isArray(paths) || !paths[0]) throw new Error("The free GPU returned an unexpected upload response.");
    const inputImage = { path: paths[0], url: HF + "/gradio_api/file=" + paths[0], orig_name: image.filename || "photo.jpg", size: image.data.length, mime_type: image.type, meta: { _type: "gradio.FileData" } };
    const data = [inputImage, null, prompt, 6, NEGATIVE, durationSeconds, 1, 1, Math.floor(Math.random() * 2147483647), true, 6, "UniPCMultistep", 3.0, 16, false, true];
    const submit = await fetch(HF + "/gradio_api/call/generate_video", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ data }) });
    if (!submit.ok) throw new Error("The free GPU rejected the request (" + submit.status + "). Try again later.");
    const job = await submit.json();
    if (!job.event_id) throw new Error("The free GPU did not return a job ID.");
    const upstream = await fetch(HF + "/gradio_api/call/generate_video/" + job.event_id, { headers: { Accept: "text/event-stream" } });
    if (!upstream.ok || !upstream.body) throw new Error("Could not receive the video result (" + upstream.status + ").");
    res.statusCode = 200;
    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("X-Accel-Buffering", "no");
    const reader = upstream.body.getReader();
    while (true) {
      const item = await reader.read();
      if (item.done) break;
      if (!res.write(Buffer.from(item.value))) await new Promise(resolve => res.once("drain", resolve));
    }
    res.end();
  } catch (error) {
    sendError(res, 502, error instanceof Error ? error.message : "Video generation failed. Please try again.");
  }
}
