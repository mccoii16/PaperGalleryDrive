import { Buffer } from 'node:buffer';
import { DurableObject } from 'cloudflare:workers';
import { handleAsNodeRequest } from 'cloudflare:node';
import { createApiApp } from './server/apiApp.ts';
import { GalleryServerStore } from './server/store.ts';
import { Studio } from './studio.mjs';

// One studio owns the app state. Static files never reach this object.
export class PiclayaStudio extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      const store = new GalleryServerStore();
      await store.openStudio(new Studio(ctx.storage));
      const app = createApiApp({
        store,
        async readDemo(filename) {
          if (!/^[a-zA-Z0-9_-]+\.jpg$/.test(filename)) return null;
          const image = await env.ASSETS.fetch('https://piclaya.invalid/src/assets/images/' + filename);
          if (!image.ok || !image.headers.get('content-type')?.startsWith('image/')) return null;
          return Buffer.from(await image.arrayBuffer());
        }
      });
      app.disable('x-powered-by');
      this.server = app.listen(0);
    });
  }

  fetch(request) {
    return handleAsNodeRequest(this.server.address().port, request);
  }
}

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
    try {
      return await env.STUDIO.getByName('piclaya-v1').fetch(request);
    } catch {
      return Response.json({error: 'Studio temporarily unavailable.'}, {status: 503});
    }
  }
};
