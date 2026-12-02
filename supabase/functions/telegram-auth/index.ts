// Supabase Edge Function: verifies a Telegram Login Widget payload and returns a
// one-time token the app exchanges for a normal Supabase session.
// Secrets needed:  supabase secrets set TELEGRAM_BOT_TOKEN=123456:ABC...
// Deploy:          supabase functions deploy telegram-auth --no-verify-jwt
import {createClient} from 'https://esm.sh/@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'content-type, authorization, apikey',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {status, headers: {...cors, 'content-type': 'application/json'}});

const enc = new TextEncoder();
const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');

async function valid(data: Record<string, string>, botToken: string) {
  const {hash, ...rest} = data;
  if (!hash) return false;
  const check = Object.keys(rest).sort().map(k => `${k}=${rest[k]}`).join('\n');
  const secret = await crypto.subtle.digest('SHA-256', enc.encode(botToken));
  const key = await crypto.subtle.importKey('raw', secret, {name: 'HMAC', hash: 'SHA-256'}, false, ['sign']);
  const sig = hex(await crypto.subtle.sign('HMAC', key, enc.encode(check)));
  if (sig !== hash) return false;
  const age = Date.now() / 1000 - Number(rest.auth_date || 0);
  return age >= 0 && age < 86400;
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', {headers: cors});
  try {
    const botToken = Deno.env.get('TELEGRAM_BOT_TOKEN');
    if (!botToken) return json({error: 'Server not configured'}, 500);
    const data = (await req.json()) as Record<string, string>;
    if (!(await valid(data, botToken))) return json({error: 'Invalid Telegram signature'}, 401);

    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const email = `tg_${data.id}@telegram.cinehub.app`;
    const name = [data.first_name, data.last_name].filter(Boolean).join(' ') || data.username || 'Telegram user';

    // Create the user if new (ignore "already exists")
    await admin.auth.admin.createUser({
      email,
      email_confirm: true,
      user_metadata: {full_name: name, user_name: data.username, avatar_url: data.photo_url, telegram_id: data.id},
      app_metadata: {provider: 'telegram', providers: ['telegram']},
    });

    const {data: link, error} = await admin.auth.admin.generateLink({type: 'magiclink', email});
    if (error || !link?.properties?.hashed_token) return json({error: error?.message || 'Could not sign in'}, 500);
    return json({token_hash: link.properties.hashed_token});
  } catch (e) {
    return json({error: String(e)}, 500);
  }
});
