import { httpServerHandler } from 'cloudflare:node';
import { createApiApp } from './server/apiApp.ts';

const app = createApiApp();
app.disable('x-powered-by');
app.listen(8080);
const api = httpServerHandler({ port: 8080 });

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/__/auth/')) {
      url.host = 'pdc-gallery.firebaseapp.com';
      url.protocol = 'https:';
      url.port = '';
      const upstream = new Request(url, request);
      upstream.headers.delete('authorization');
      return fetch(upstream, {redirect: 'manual'});
    }
    if (!url.pathname.startsWith('/api/')) return new Response('Not found', {status: 404});
    return api.fetch(request, env, ctx);
  }
};
