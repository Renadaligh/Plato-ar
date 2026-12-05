import { json, type Ctx } from '../_lib';
import { captchaOn } from '../_captcha';

/** Tells the registration forms whether to show the captcha (and its public site key). Nothing secret. */
export const onRequestGet = async ({ env }: Ctx) => {
  const r = json({ siteKey: captchaOn(env) ? (env.TURNSTILE_SITEKEY as string) : '' });
  r.headers.set('cache-control', 'no-store');
  return r;
};
