// Paid generation is intentionally disabled in this free-only project.
export default function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Allow", "POST");
  return res.status(410).json({
    error: "Paid video generation is disabled. AP Studio only uses free public providers.",
  });
}
