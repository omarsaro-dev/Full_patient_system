const url = process.env.VITE_SUPABASE_URL;
const key = process.env.VITE_SUPABASE_ANON_KEY;
if (!url || !key) throw new Error('Supabase environment is missing.');
const headers = { apikey: key };
for (const table of ['services', 'patients', 'appointments', 'visits']) {
  const response = await fetch(`${url}/rest/v1/${table}?select=id&limit=1`, { headers });
  const body = await response.json();
  console.log(JSON.stringify({ table, status: response.status, anonymousRowsVisible: response.ok ? body.length : null, errorCode: response.ok ? null : body.code }));
}
const response = await fetch(`${url}/auth/v1/settings`, { headers });
const settings = await response.json();
console.log(JSON.stringify({ authStatus: response.status, disableSignup: settings.disable_signup }));
const membership = await fetch(`${url}/rest/v1/rpc/is_clinic_admin`, { method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: '{}' });
const membershipResult = await membership.json();
console.log(JSON.stringify({ membershipFunctionStatus: membership.status, errorCode: membershipResult?.code || null }));
