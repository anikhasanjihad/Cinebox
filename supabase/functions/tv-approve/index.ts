// Supabase Edge Function: the signed-in PHONE approves a TV login code.
// Deploy:  supabase functions deploy tv-approve --no-verify-jwt
// (the function checks the caller's token itself; no extra secrets are needed -
//  SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided automatically)
import {createClient} from 'https://esm.sh/@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'content-type, authorization, apikey, x-client-info',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {status, headers: {...cors, 'content-type': 'application/json'}});

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', {headers: cors});
  try {
    const jwt = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '').trim();
    if (!jwt) return json({error: 'Sign in on your phone first.'}, 401);

    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const {data: who, error: whoErr} = await admin.auth.getUser(jwt);
    const user = who?.user;
    if (whoErr || !user?.email) return json({error: 'Sign in on your phone first.'}, 401);

    const body = (await req.json().catch(() => ({}))) as {code?: string};
    const code = String(body.code || '').replace(/[^0-9a-z]/gi, '').toUpperCase();
    if (!/^[0-9A-F]{8}$/.test(code)) return json({error: 'That code does not look right.'}, 400);

    const {data: row} = await admin.from('tv_login_codes').select('*').eq('code', code).maybeSingle();
    if (!row || row.status !== 'pending' || new Date(row.expires_at).getTime() < Date.now()) {
      return json({error: 'This code is invalid or expired. Refresh the code on your TV.'}, 410);
    }

    const {data: link, error: linkErr} = await admin.auth.admin.generateLink({type: 'magiclink', email: user.email});
    const token = link?.properties?.hashed_token;
    if (linkErr || !token) return json({error: linkErr?.message || 'Could not sign the TV in.'}, 500);

    const {data: done, error: upErr} = await admin
      .from('tv_login_codes')
      .update({token_hash: token, status: 'approved'})
      .eq('code', code)
      .eq('status', 'pending')
      .select('code');
    if (upErr || !done?.length) return json({error: 'This code was already used.'}, 409);

    return json({ok: true});
  } catch (e) {
    return json({error: String(e)}, 500);
  }
});
