// Same Supabase project as Receiving. Publishable key only; no server secret.
const CFG = window.PANEL_CFG || {};
const KEY = 'talento-panel-session';
let session = null;
try { session = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { session = null; }
const save = (value) => { session = value; if (value) localStorage.setItem(KEY, JSON.stringify(value)); else localStorage.removeItem(KEY); };
async function login(email, password) {
  const response = await fetch(CFG.url + '/auth/v1/token?grant_type=password', { method:'POST', headers:{ apikey:CFG.publishableKey, 'Content-Type':'application/json' }, body:JSON.stringify({ email,password }) });
  if (!response.ok) throw new Error('Login não aceito.');
  save(await response.json());
}
async function request(path, options = {}, retry = true) {
  const response = await fetch(CFG.url + path, { ...options, headers:{ apikey:CFG.publishableKey, Authorization:'Bearer ' + (session?.access_token || CFG.publishableKey), 'Content-Type':'application/json', ...options.headers } });
  if (response.status === 401 && session && retry) {
    const renewed = await fetch(CFG.url + '/auth/v1/token?grant_type=refresh_token', { method:'POST', headers:{apikey:CFG.publishableKey,'Content-Type':'application/json'}, body:JSON.stringify({refresh_token:session.refresh_token}) });
    if (!renewed.ok) { save(null); throw new Error('Sessão expirada. Entre novamente.'); }
    save(await renewed.json()); return request(path, options, false);
  }
  if (!response.ok) throw new Error('Acesso negado ou servidor indisponível (' + response.status + ').');
  const text = await response.text(); return text ? JSON.parse(text) : null;
}
export const panelApi = {
  configured: Boolean(CFG.url && CFG.publishableKey), loggedIn: () => Boolean(session), login,
  logout: () => save(null),
  owner: () => request('/rest/v1/rpc/is_panel_owner', { method:'POST', body:'{}' }),
  reports: () => request('/rest/v1/improvement_reports?select=*&order=created_at.desc&limit=200'),
  areas: () => request('/rest/v1/status_projetos?select=*&order=projeto.asc'),
  confirm: (area,color,evidence) => request('/rest/v1/rpc/confirm_area_color', { method:'POST', body:JSON.stringify({p_area:area,p_color:color,p_evidence:evidence}) }),
  recado: (id,text) => request('/rest/v1/rpc/salvar_recado', { method:'POST', body:JSON.stringify({p_id:id,p_recado:text}) }),
  triage: (id,priority,assignee,status) => request('/rest/v1/rpc/triage_improvement_report', { method:'POST', body:JSON.stringify({p_id:id,p_priority:priority,p_assignee:assignee,p_status:status}) }),
};
