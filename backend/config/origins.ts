const list = (value?: string) => (value || '').split(',').map((item) => item.trim().replace(/\/+$/, '')).filter(Boolean);

/**
 * Shared by Express and Socket.IO. The API's own address is always allowed,
 * because the call page (public/call.html) is served from it and connects back.
 * Render sets RENDER_EXTERNAL_URL; set PUBLIC_URL on other hosts.
 */
export function isAllowedOrigin(origin?: string): boolean {
  if (!origin) return true; // native apps and server-to-server requests send no Origin
  if (process.env.NODE_ENV !== 'production') return true;
  return [
    ...list(process.env.CORS_ORIGIN),
    ...list(process.env.RENDER_EXTERNAL_URL),
    ...list(process.env.PUBLIC_URL),
  ].includes(origin);
}
