import type { Env, EventContext } from './functions/_types';
import { onRequestGet as mediaListGet, onRequestPost as mediaListPost } from './functions/api/media';
import {
  onRequestDelete as mediaItemDelete,
  onRequestGet as mediaItemGet,
  onRequestPatch as mediaItemPatch,
} from './functions/api/media/[key]';
import {
  onRequestGet as telegramWebhookGet,
  onRequestPost as telegramWebhookPost,
} from './functions/api/telegram/webhook';
import {
  onRequestGet as adminAuthGet,
  onRequestPost as adminAuthPost,
} from './functions/api/admin/auth';
import {
  onRequestGet as bannerGet,
  onRequestPost as bannerPost,
} from './functions/api/banner';

function createContext<P extends string = string>(
  request: Request,
  env: Env,
  ctx: { waitUntil(promise: Promise<unknown>): void },
  params: Record<P, string> = {} as Record<P, string>
): EventContext<Env, P> {
  return {
    request,
    env,
    params,
    waitUntil: (promise) => ctx.waitUntil(promise),
    next: async () => new Response('Not Found', { status: 404 }),
  };
}

const worker = {
  async fetch(
    request: Request,
    env: Env,
    ctx: { waitUntil(promise: Promise<unknown>): void }
  ): Promise<Response> {
    const url = new URL(request.url);
    const normalizedPath =
      url.pathname.length > 1 && url.pathname.endsWith('/')
        ? url.pathname.slice(0, -1)
        : url.pathname;
    const method = request.method.toUpperCase();

    if (normalizedPath === '/api/media') {
      if (method === 'GET') return mediaListGet(createContext(request, env, ctx));
      if (method === 'POST') return mediaListPost(createContext(request, env, ctx));
      return new Response('Method Not Allowed', { status: 405 });
    }

    if (normalizedPath.startsWith('/api/media/')) {
      const key = normalizedPath.slice('/api/media/'.length);
      if (method === 'GET') {
        return mediaItemGet(createContext(request, env, ctx, { key }));
      }
      if (method === 'DELETE') {
        return mediaItemDelete(createContext(request, env, ctx, { key }));
      }
      if (method === 'PATCH') {
        return mediaItemPatch(createContext(request, env, ctx, { key }));
      }
      return new Response('Method Not Allowed', { status: 405 });
    }

    if (normalizedPath === '/api/telegram/webhook') {
      if (method === 'GET') return telegramWebhookGet(createContext(request, env, ctx));
      if (method === 'POST') return telegramWebhookPost(createContext(request, env, ctx));
      return new Response('Method Not Allowed', { status: 405 });
    }

    if (normalizedPath === '/api/admin/auth') {
      if (method === 'GET') return adminAuthGet(createContext(request, env, ctx));
      if (method === 'POST') return adminAuthPost(createContext(request, env, ctx));
      return new Response('Method Not Allowed', { status: 405 });
    }

    if (normalizedPath === '/api/banner') {
      if (method === 'GET') return bannerGet(createContext(request, env, ctx));
      if (method === 'POST') return bannerPost(createContext(request, env, ctx));
      return new Response('Method Not Allowed', { status: 405 });
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response('Not Found', { status: 404 });
  },
};

export default worker;
