export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.statusCode = 405;
    res.setHeader("Allow", "GET");
    return res.end("Method not allowed");
  }
  try {
    const raw = String(req.query?.url || "");
    const target = new URL(raw);
    const allowedHosts = [
      "cbensimon-wan2-2-fp8da-aoti-preview2.hf.space",
      "zerogpu-aoti-wan2-2-fp8da-aoti-faster.hf.space",
    ];
    if (target.protocol !== "https:" || !allowedHosts.includes(target.hostname) ||
        !target.pathname.startsWith("/gradio_api/file=")) {
      res.statusCode = 400;
      return res.end("Invalid video source");
    }
    const upstream = await fetch(target.toString(), { redirect: "error" });
    if (!upstream.ok || !upstream.body) {
      res.statusCode = upstream.status || 502;
      return res.end("Could not retrieve generated video");
    }
    res.statusCode = 200;
    res.setHeader("Content-Type", upstream.headers.get("content-type") || "video/mp4");
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("Access-Control-Allow-Origin", "*");
    const length = upstream.headers.get("content-length");
    if (length) res.setHeader("Content-Length", length);
    const reader = upstream.body.getReader();
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      if (!res.write(Buffer.from(part.value))) await new Promise(resolve => res.once("drain", resolve));
    }
    res.end();
  } catch (error) {
    if (!res.headersSent) {
      res.statusCode = 502;
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
    }
    res.end(error instanceof Error ? error.message : "Video proxy failed");
  }
}
