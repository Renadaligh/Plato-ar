import type { Ctx } from './_lib';

/**
 * Cloudflare Turnstile (a free captcha). Off until BOTH TURNSTILE_SITEKEY and TURNSTILE_SECRET are set in the project's environment variables,
 * so the site works exactly as before until then. Once on, every sign-up needs a valid token from the widget.
 * Fails CLOSED when Cloudflare says no or sends a bad answer, and OPEN only when the check itself cannot be reached (Cloudflare down), so real players are not locked out.
 */
export const captchaOn = (env: Ctx['env']) => !!(env.TURNSTILE_SECRET && env.TURNSTILE_SITEKEY);

export async function verifyCaptcha(env: Ctx['env'], token: unknown, request: Request): Promise<boolean> {
  if (!captchaOn(env)) return true;
  if (typeof token !== 'string' || token.length < 10 || token.length > 4096) return false; // no token at all: refused without asking Cloudflare
  try {
    const f = new FormData();
    f.set('secret', env.TURNSTILE_SECRET as string);
    f.set('response', token);
    const ip = request.headers.get('CF-Connecting-IP');
    if (ip) f.set('remoteip', ip);
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: f });
    if (!res.ok) return true; // Cloudflare is having a problem: do not lock the players out
    const j = (await res.json()) as { success?: boolean };
    return j.success === true;
  } catch { return true; }
}
