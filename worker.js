export default {
  async fetch(request, env) {
    const response = await env.ASSETS.fetch(request);
    const headers = new Headers(response.headers);

    // Baseline browser protections. CSP is intentionally not forced here:
    // the current app depends on Supabase and XLSX CDN scripts and has inline UI handlers.
    headers.set("X-Content-Type-Options", "nosniff");
    headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
    headers.set("X-Frame-Options", "DENY");
    headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=(self)");
    headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");

    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers
    });
  },
};
