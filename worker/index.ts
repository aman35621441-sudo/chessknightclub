export interface Env {
  ASSETS: {
    fetch(request: Request): Promise<Response>;
  };
  BACKEND_ORIGIN?: string;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    // Forward all /api/* requests to the configured Node.js Express backend origin
    if (url.pathname.startsWith('/api/')) {
      const backendOrigin = (env.BACKEND_ORIGIN ?? '').trim().replace(/\/+$/, '');
      if (!backendOrigin) {
        return new Response(
          JSON.stringify({
            error:
              'Backend server URL (BACKEND_ORIGIN) is not configured yet on Cloudflare Worker chessknightclub2.',
          }),
          {
            status: 503,
            headers: { 'Content-Type': 'application/json' },
          }
        );
      }

      const targetUrl = `${backendOrigin}${url.pathname}${url.search}`;
      const proxyHeaders = new Headers(request.headers);
      proxyHeaders.set('X-Forwarded-Host', url.host);
      proxyHeaders.set('X-Forwarded-Proto', url.protocol.replace(':', ''));
      proxyHeaders.delete('host');

      const init: RequestInit = {
        method: request.method,
        headers: proxyHeaders,
        redirect: 'manual',
      };

      if (request.method !== 'GET' && request.method !== 'HEAD') {
        init.body = request.body;
      }

      return fetch(targetUrl, init);
    }

    return env.ASSETS.fetch(request);
  },
};
