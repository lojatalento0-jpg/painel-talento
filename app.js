// Preview uses samples; configured deployment reads authenticated project data.
import { panelApi } from './panel-api.js';
const AREAS = ['Agenda', 'Conferência de Entrada', 'Expedição', 'Extração de PDFs', 'WhatsApp', 'Compras', 'Cobrança'];
let REPORTS = [
  { id: 1, area: 'Conferência de Entrada', source: 'App da Conferência', kind: 'Erro', title: 'Leitura do código não concluiu', description: 'Exemplo ilustrativo: a leitura não avançou e foi necessário tentar novamente.', impact: 'Impediu a tarefa naquele momento', priority: 'alta', reason: 'A tarefa ficou bloqueada; verificar se afeta outras pessoas.', reporter: 'Usuário do aplicativo', when: 'Hoje, 08h42', owner: 'A definir', progress: 'Novo' },
  { id: 2, area: 'Agenda', source: 'App da Agenda', kind: 'Melhoria', title: 'Encontrar as entregas de amanhã mais rápido', description: 'Exemplo ilustrativo: sugestão para facilitar a consulta das entregas planejadas.', impact: 'Ganha tempo', priority: 'baixa', reason: 'Melhora a rotina; não há falha de operação registrada.', reporter: 'Usuário do aplicativo', when: 'Ontem, 16h10', owner: 'A definir', progress: 'Novo' },
  { id: 3, area: 'A classificar', source: 'App de Entregas', kind: 'Problema', title: 'Registro de entrega ficou pendente sem sinal', description: 'Exemplo ilustrativo: conferir se o envio foi concluído após a volta da internet.', impact: 'Pode atrasar a atualização', priority: 'média', reason: 'Há possível atraso no registro; confirmar sincronização antes de elevar.', reporter: 'Motorista', when: 'Ontem, 14h25', owner: 'A definir', progress: 'Novo' },
];
const LABELS = { alta: 'Alta', média: 'Média', baixa: 'Baixa', pendente: 'A avaliar' };
const CLASS = { alta: 'high', média: 'medium', baixa: 'low' };
const $ = (selector) => document.querySelector(selector);
const esc = (text) => String(text ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
let view = 'inicio', selected = null;
let areaRows = [];
const live = panelApi.configured;
let ownerAuthorized = false;
if (live) { REPORTS = []; document.querySelector('.side-nav').hidden = true; document.querySelector('.demo-banner').hidden = true; document.querySelector('[data-view="formulario"]').hidden = true; }
// Horário de pico (hora do celular): edite aqui.
const PEAK = [['07:30', '09:00'], ['13:30', '15:00']];
const isPeak = (created) => { if (!created) return false; const hm = new Date(created).toTimeString().slice(0, 5); return PEAK.some(([from, to]) => hm >= from && hm <= to); };
const SOURCES = [['', 'Todos'], ['schedule', 'Agenda'], ['delivery', 'Motoristas']];
let sourceFilter = '';
const bySource = (report) => !sourceFilter || report.sourceApp === sourceFilter;
const filterBar = () => `<div class="filters" role="group" aria-label="Origem">${SOURCES.map(([key, label]) => `<button type="button" data-src="${key}" aria-pressed="${sourceFilter === key}">${label}</button>`).join('')}</div>`;
const context = (report) => report.screen || report.lastButton ? `Tela: ${report.screen || '—'} · Último toque: ${report.lastButton || '—'}` : '';
const summaryForAI = (r) => `App: ${r.source} | Tipo: ${r.kind} | Impacto: ${r.impact} | Onde: ${r.screen || 'não informado'} (Último botão: ${r.lastButton || 'não informado'}) | Data/Hora: ${r.when} | Descrição: ${r.description}`;
const DAY = 86400000, GREEN_DAYS = 30, STALE_DAYS = 3;
const areaRow = (name) => areaRows.find((item) => item.projeto === name) || {};
const greenUntil = (row) => new Date(Date.parse(row.confirmado_em) + GREEN_DAYS * DAY);
// An old confirmation no longer counts as green; the stored colour is left untouched.
const currentColor = (name) => { const row = areaRow(name); return row.cor === 'verde' && greenUntil(row) < Date.now() ? 'vencido' : row.cor || 'cinza'; };
const ageDays = (report) => report.created && !['Resolvido', 'Fechado'].includes(report.progress) ? Math.floor((Date.now() - Date.parse(report.created)) / DAY) : 0;
const idle = (report) => report.owner === 'A definir' ? ageDays(report) : 0;
const ageText = (report) => { const days = ageDays(report); return days < 1 ? '' : ` · ${report.owner === 'A definir' ? 'sem responsável' : 'aberto'} há ${days} dia${days === 1 ? '' : 's'}`; };
const colorLabel = { cinza:'Cinza', vermelho:'Vermelho', amarelo:'Amarelo', verde:'Verde', vencido:'Conferir de novo' };

function heading(kicker, title, description) {
  return `<div class="page-head"><div><p class="eyebrow">${kicker}</p><h1>${title}</h1><p>${description}</p></div><span class="head-note">Atualização após confirmação humana</span></div>`;
}
function reportCard(report) {
  const priority = CLASS[report.priority] || 'low';
  return `<button class="report priority-${priority}" data-report="${report.id}" aria-label="Abrir relato de ${esc(report.area)}: ${esc(report.title)}">
    <span class="report-stripe"></span><span class="report-body"><span class="report-top"><span class="report-title">${esc(report.title)}</span><span class="tag ${priority}">Prioridade ${LABELS[report.priority]}</span></span>
    <span class="report-text">${esc(report.area)} · ${esc(report.kind)} · ${esc(report.impact)}</span>${context(report) ? `<span class="report-context">${esc(context(report))}</span>` : ''}<span class="report-meta">${esc(report.source)} · ${esc(report.when)} · ${esc(report.progress)}${ageText(report)}${isPeak(report.created) ? ' <span class="peak">Horário de pico</span>' : ''}</span></span><span class="report-end" aria-hidden="true">→</span></button>`;
}
function areaCard(name) {
  const count = REPORTS.filter((report) => report.area === name && report.progress !== 'Resolvido').length;
  const color = currentColor(name);
  return `<button type="button" class="area" data-area="${esc(name)}"><span class="area-top"><strong>${esc(name)}</strong><span class="tag gray">${colorLabel[color]}</span></span><small>${color === 'cinza' ? 'Não conferido' : color === 'vencido' ? 'O verde venceu' : color === 'verde' ? `Verde até ${greenUntil(areaRow(name)).toLocaleDateString('pt-BR')}` : 'Estado confirmado'}</small><span class="area-bottom"><span>${count} relato${count === 1 ? '' : 's'}${live ? '' : ' ilustrativo' + (count === 1 ? '' : 's')}</span><b>Ver área →</b></span></button>`;
}
const waited = (created) => { const min = Math.max(0, Math.floor((Date.now() - Date.parse(created)) / 60000)); return min < 60 ? `${min} min` : min < 1440 ? `${Math.floor(min / 60)}h` : `${Math.floor(min / 1440)}d ${Math.floor(min % 1440 / 60)}h`; };
function stuckStrip() {
  const stuck = REPORTS.filter((r) => r.blocked && r.owner === 'A definir' && !['Resolvido', 'Fechado'].includes(r.progress)).sort((a, b) => Date.parse(a.created) - Date.parse(b.created));
  return stuck.length ? `<section class="stuck" role="alert"><h2>${stuck.length} travando o trabalho</h2>${stuck.map((r) => `<button type="button" data-report="${r.id}"><strong>${esc(r.title)}</strong><span>${esc(r.area)} · parado há ${waited(r.created)}</span></button>`).join('')}</section>` : '';
}
const done = (report) => ['Resolvido', 'Fechado'].includes(report.progress);
const openReports = () => REPORTS.filter((report) => !done(report));
function overview() {
  const stale = REPORTS.filter((r) => idle(r) > STALE_DAYS).length;
  return `${stuckStrip()}${heading('Só para Joabe', 'O que precisa da sua atenção', 'Relatos chegam dos aplicativos da equipe. Você acompanha, atribui e confirma o estado de cada área.')}
    <section class="stats" aria-label="Resumo"><div class="stat alert"><b>${openReports().filter(r=>r.priority==='alta').length}</b><span>Prioridade alta sugerida</span></div><div class="stat"><b>${REPORTS.filter(r=>r.progress==='Novo').length}</b><span>Relatos novos</span></div><div class="stat"><b>${AREAS.filter(n=>['cinza','vencido'].includes(currentColor(n))).length}</b><span>Áreas não conferidas</span></div></section>
    <div class="section-heading"><h2>Relatos para avaliar</h2><button class="plain-action" data-view="relatos">Ver todos →</button></div>${stale ? `<p role="status"><strong>${stale} relato${stale === 1 ? ' parado' : 's parados'} há mais de ${STALE_DAYS} dias sem responsável.</strong></p>` : ''}${filterBar()}<div class="report-list">${openReports().filter(bySource).length ? openReports().filter(bySource).sort((a,b) => (idle(b) > STALE_DAYS ? idle(b) : 0) - (idle(a) > STALE_DAYS ? idle(a) : 0) || ({alta:0,média:1,baixa:2,pendente:3}[a.priority] - {alta:0,média:1,baixa:2,pendente:3}[b.priority])).map(reportCard).join('') : '<p>Nenhum relato para avaliar.</p>'}</div>
    <div class="section-heading"><h2>Situação das áreas</h2><button class="plain-action" data-view="areas">Ver todas →</button></div><div class="areas-grid">${AREAS.slice(0,4).map(areaCard).join('')}</div>
    <section class="flow"><h2>Como um relato chega aqui</h2><ol><li><strong>A pessoa relata no aplicativo em que trabalha.</strong> O aplicativo registra autor, data e área.</li><li><strong>Codex ou Claude sugere a prioridade.</strong> Você pode corrigir a sugestão e atribuir quem vai resolver.</li><li><strong>Você confirma a cor da área.</strong> Resolver um relato não altera a cor sozinho.</li></ol></section>`;
}
function allReports() { return `${heading('Caixa de entrada', 'Relatos da equipe', 'Problemas e melhorias enviados pelos aplicativos, com prioridade sugerida para sua análise.')}${filterBar()}<div class="report-list">${openReports().filter(bySource).map(reportCard).join('') || '<p>Nenhum relato em aberto.</p>'}</div><section class="flow"><h2>Campos do relato na origem</h2><p><strong>Automáticos:</strong> aplicativo/área, autor identificado pelo login, data e hora, número do relato.</p><p><strong>Preenchidos pela pessoa:</strong> tipo (erro, problema ou melhoria), descrição do que aconteceu ou sugestão, impacto na tarefa.</p><p><strong>Opcionais:</strong> o que tentou fazer, resultado esperado e anexo sem dados de clientes ou notas.</p></section>`; }
function resolvedReports() { return `${heading('Histórico', 'Relatos resolvidos', 'Continuam guardados. Toque para rever ou reabrir.')}${filterBar()}<div class="report-list">${REPORTS.filter(done).filter(bySource).map(reportCard).join('') || '<p>Nenhum relato resolvido ainda.</p>'}</div>`; }
function allAreas() { return `${heading('Estado confirmado por você', 'Áreas da loja', 'Todas começam em cinza. A prioridade de um relato não altera automaticamente a cor da área.')}<div class="areas-grid">${AREAS.map(areaCard).join('')}</div>`; }
function workerForm() {
  return `${heading('Prévia do que a equipe verá', 'Relatar problema ou melhoria', 'O formulário aparece no aplicativo em que a pessoa trabalha, com o mesmo login daquele aplicativo.')}
    <div class="detail-wrap"><form class="detail-card example-form" onsubmit="return false"><p class="eyebrow">Exemplo · App da Conferência</p>
      <div class="form-hint"><strong>Preenchido automaticamente</strong><span>Origem: Conferência de Entrada · Autor: login da pessoa · Data e hora: ao enviar</span></div>
      <label>O que você quer relatar? <span>Obrigatório</span><select aria-label="Tipo do relato"><option>Selecione</option><option>Erro no aplicativo</option><option>Problema no processo</option><option>Sugestão de melhoria</option></select></label>
      <label>O que aconteceu ou o que pode melhorar? <span>Obrigatório</span><textarea rows="4" placeholder="Descreva sem informar cliente, número da nota ou pedido."></textarea></label>
      <label>Qual foi o impacto? <span>Obrigatório</span><select aria-label="Impacto"><option>Selecione</option><option>Impediu a tarefa</option><option>Atrasou a tarefa</option><option>Consegui continuar de outro jeito</option><option>Não houve impacto; é uma ideia</option></select></label>
      <label>O que você estava tentando fazer? <span>Opcional</span><input placeholder="Ex.: ler o código de barras"></label>
      <label>O que esperava que acontecesse? <span>Opcional</span><input placeholder="Ex.: abrir a conferência"></label>
      <button type="button" class="form-submit" disabled>Enviar relato · disponível após implantação</button><p class="hint">Anexos ficam fora da primeira versão para evitar dados de clientes e notas.</p>
    </form></div>`;
}
function reportDetail(report) {
  return `<div class="detail-wrap"><button class="back" data-back>← Voltar aos relatos</button><article class="detail-card"><p class="eyebrow">${live ? 'Relato' : 'Relato ilustrativo'} #${report.id}</p><h1>${esc(report.title)}</h1><p>${esc(report.description)}</p>
    <dl><div><dt>Área · origem</dt><dd>${esc(report.area)} · ${esc(report.source)}</dd></div><div><dt>Tipo</dt><dd>${esc(report.kind)}</dd></div><div><dt>Enviado por</dt><dd>${esc(report.reporter)}</dd></div><div><dt>Quando</dt><dd>${esc(report.when)}</dd></div><div><dt>Impacto informado</dt><dd>${esc(report.impact)}</dd></div><div><dt>Responsável por resolver</dt><dd>${esc(report.owner)}</dd></div></dl>
    <div class="priority-box"><b>Prioridade ${LABELS[report.priority]} · sugestão da IA</b><p>${esc(report.reason)}</p></div>
    ${context(report) ? `<p class="report-context">${esc(context(report))}</p>` : ''}${isPeak(report.created) ? '<p><span class="peak">Horário de pico</span></p>' : ''}<button type="button" class="copy-ai" data-copy>Copiar para IA</button>${live ? `<form id="owner-note" class="example-form"><label>Recado para quem relatou<input name="note" maxlength="140" value="${esc(report.note)}" placeholder="Sem nome de cliente ou pedido"></label><button class="form-submit" type="submit">Salvar recado</button><p role="status"></p></form>` : ''}<h2>Sua decisão</h2><p>Você revisa a prioridade e define quem resolve. A cor da área é confirmada separadamente.</p>${live ? `<form id="triage-report" class="example-form"><label>Prioridade<select name="priority"><option value="high">Alta</option><option value="medium">Média</option><option value="low">Baixa</option></select></label><label>Quem resolve?<input name="assignee" maxlength="120" value="${esc(report.owner==='A definir'?'':report.owner)}"></label><label>Andamento<select name="status"><option value="new">Novo</option><option value="reviewing">Em análise</option><option value="assigned">Atribuído</option><option value="resolved">Resolvido</option></select></label><button class="form-submit" type="submit">Salvar triagem</button></form>` : '<p class="hint">Nesta prévia, os controles não gravam dados.</p>'}</article></div>`;
}
function areaDetail(name) {
  const reports = REPORTS.filter((report) => report.area === name);
  const state = areaRows.find((item) => item.projeto === name) || {};
  return `<div class="detail-wrap"><button class="back" data-back>← Voltar às áreas</button><article class="detail-card"><p class="eyebrow">Área da loja</p><span class="tag gray">${colorLabel[currentColor(name)]}</span><h1>${esc(name)}</h1><p>${esc(state.resumo_atual || 'Ainda não conferido.')}</p><dl><div><dt>Última conferência</dt><dd>${state.confirmado_em ? new Date(state.confirmado_em).toLocaleDateString('pt-BR') : 'Ainda não conferida'}</dd></div><div><dt>Responsável pela área</dt><dd>${esc(state.responsavel || 'A definir')}</dd></div></dl><h2>Relatos recebidos</h2>${reports.length ? `<div class="report-list">${reports.map(reportCard).join('')}</div>` : '<p>Nenhum relato nesta área.</p>'}<h2>Registro que justifica a cor</h2><p>${esc(state.justificativa_cor || 'Ainda não existe.')}</p>${live ? `<form id="confirm-color" class="example-form"><label>Cor<select name="color"><option value="cinza">Cinza</option><option value="vermelho">Vermelho</option><option value="amarelo">Amarelo</option><option value="verde">Verde</option></select></label><label>O que foi conferido?<textarea name="evidence" minlength="10" required></textarea></label><button class="form-submit" type="submit">Confirmar estado</button></form>` : ''}</article></div>`;
}
function preselect() {
  const form = $('#triage-report'); if (!form) return;
  const report = REPORTS.find((item) => String(item.id) === String(selected.id));
  form.priority.value = report.rawPriority || 'medium';
  form.status.value = report.status === 'closed' ? 'resolved' : report.status;
}
function render() {
  $('.nav-button.active')?.classList.remove('active');
  const navView = selected ? (selected.type === 'report' ? 'relatos' : 'areas') : view;
  const nav = document.querySelector(`.nav-button[data-view="${navView}"]`);
  nav?.classList.add('active');
  document.querySelectorAll('.nav-button').forEach((button) => button.setAttribute('aria-current', button === nav ? 'page' : 'false'));
  $('#main').innerHTML = selected ? (selected.type === 'report' ? reportDetail(REPORTS.find((item) => String(item.id) === String(selected.id))) : areaDetail(selected.name)) : view === 'relatos' ? allReports() : view === 'areas' ? allAreas() : view === 'resolvidos' ? resolvedReports() : view === 'formulario' ? workerForm() : overview();
  if (selected?.type === 'report') preselect();
}
function loginScreen(message = '') {
  ownerAuthorized = false; document.querySelector('.side-nav').hidden = true; $('#refresh').hidden = true;
  $('#main').innerHTML = `<div class="detail-wrap"><form id="panel-login" class="detail-card example-form"><p class="eyebrow">Acesso privado</p><h1>Entrar no Painel Talento</h1><p>Use seu login da Talento.</p>${message ? `<p role="alert">${esc(message)}</p>` : ''}<label>E-mail<input type="email" name="email" autocomplete="username" required></label><label>Senha<input type="password" name="password" autocomplete="current-password" required></label><button class="form-submit login-submit" type="submit">Entrar</button></form></div>`;
}
async function loadLive() {
  if (!panelApi.loggedIn()) return loginScreen();
  try {
    if (await panelApi.owner() !== true) { panelApi.logout(); return loginScreen('Este login não tem acesso ao painel.'); }
    const [reports,areas] = await Promise.all([panelApi.reports(),panelApi.areas()]);
    REPORTS = reports.map((row) => ({ id:row.id, sourceApp:row.source_app, screen:row.tela_origem, lastButton:row.ultimo_botao, note:row.recado_dono || '', created:row.created_at, blocked:row.impact==='blocked', status:row.report_status, rawPriority:row.confirmed_priority || row.suggested_priority, area:row.area || 'A classificar', source:({receiving:'App da Conferência',delivery:'App de Entregas',schedule:'App da Agenda'})[row.source_app], kind:({error:'Erro',workflow_issue:'Problema',improvement:'Melhoria'})[row.kind], title:row.description.slice(0,70), description:row.description, impact:({blocked:'Impediu a tarefa',delayed:'Atrasou a tarefa',workaround:'Conseguiu continuar de outro jeito',no_impact:'Sem impacto'})[row.impact], priority:({high:'alta',medium:'média',low:'baixa'})[row.confirmed_priority || row.suggested_priority] || 'pendente', reason:row.suggestion_reason || 'Ainda não avaliado.', reporter:row.reporter_label || 'Usuário identificado', when:new Date(row.created_at).toLocaleString('pt-BR'), owner:row.assignee || 'A definir', progress:({new:'Novo',reviewing:'Em análise',assigned:'Atribuído',resolved:'Resolvido',closed:'Fechado'})[row.report_status] }));
    areaRows = areas; $('#nav-count').textContent = String(openReports().length);
    ownerAuthorized = true; document.querySelector('.side-nav').hidden = false; $('#refresh').hidden = false; render();
  } catch (error) { if (ownerAuthorized && panelApi.loggedIn()) alert('Não deu para atualizar: ' + error.message); else loginScreen(error.message); }
}
$('#refresh')?.addEventListener('click', async (event) => {
  const button = event.currentTarget; button.disabled = true; button.textContent = 'Atualizando…';
  await loadLive();
  button.disabled = false; button.textContent = '↻ Atualizar';
});
document.addEventListener('submit', async (event) => {
  if (event.target.id === 'panel-login') {
    event.preventDefault(); const values = new FormData(event.target);
    try { await panelApi.login(values.get('email'),values.get('password')); await loadLive(); } catch (error) { loginScreen(error.message); }
  }
  if (event.target.id === 'confirm-color') {
    event.preventDefault(); const values = new FormData(event.target);
    try { await panelApi.confirm(selected.name,values.get('color'),String(values.get('evidence')).trim()); areaRows = await panelApi.areas(); render(); } catch (error) { alert(error.message); }
  }
  if (event.target.id === 'owner-note') {
    event.preventDefault(); const form = event.target, text = String(new FormData(form).get('note')).trim();
    try { await panelApi.recado(selected.id, text); REPORTS.find((item) => String(item.id) === String(selected.id)).note = text; form.querySelector('[role="status"]').textContent = 'Recado salvo.'; } catch (error) { alert(error.message); }
  }
  if (event.target.id === 'triage-report') {
    event.preventDefault(); const values = new FormData(event.target);
    try { await panelApi.triage(selected.id,values.get('priority'),values.get('assignee'),values.get('status')); await loadLive(); } catch (error) { alert(error.message); }
  }
});
document.addEventListener('click', (event) => {
  if (live && !ownerAuthorized) return;
  const button = event.target.closest('button'); if (!button) return;
  if (button.dataset.src !== undefined) { sourceFilter = button.dataset.src; render(); return; }
  if (button.hasAttribute('data-copy')) {
    const report = REPORTS.find((item) => String(item.id) === String(selected.id));
    navigator.clipboard.writeText(summaryForAI(report)).then(() => { button.textContent = 'Copiado ✓'; }, () => alert('Não foi possível copiar.'));
    return;
  }
  if (button.dataset.view) { selected = null; view = button.dataset.view; render(); }
  else if (button.dataset.report) { selected = { type:'report', id:button.dataset.report }; render(); }
  else if (button.dataset.area) { selected = { type:'area', name:button.dataset.area }; render(); }
  else if (button.hasAttribute('data-back')) { selected = null; render(); }
  if (button.dataset.view || button.dataset.report || button.dataset.area || button.hasAttribute('data-back')) { $('#main').focus(); window.scrollTo(0,0); }
});
if (live) loadLive(); else render();
