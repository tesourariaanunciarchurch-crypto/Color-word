// Casca do escritório: lista de clientes e abertura da área de trabalho de cada um.
(function () {
  const $ = (s) => document.querySelector(s);
  const brl = (v) => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const h = new Date(); const MES_HOJE = `${h.getFullYear()}-${String(h.getMonth() + 1).padStart(2, '0')}`;
  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const LS = 'escritorio-clientes-v1';
  let db = null, downloads = null, clientes = {}, filtro = 'todos', aberto = null, subs = [], timers = {}, excluindo = null;
  const st = (t) => { $('#stEsc').textContent = t; };

  function salvarLocal() { try { localStorage.setItem(LS, JSON.stringify(clientes)); } catch {} }
  async function gravarCliente(id) {
    if (!db) { salvarLocal(); return; }
    try { await db.doc('clientes/' + id).set(clientes[id]); } catch { st('Erro ao salvar cliente'); }
  }

  function dias(venc) { if (!venc) return null; const [a, m, d] = venc.split('-').map(Number); const hj = new Date(); hj.setHours(0, 0, 0, 0); return Math.round((new Date(a, m - 1, d) - hj) / 864e5); }
  function tagVenc(venc) {
    const n = dias(venc); if (n === null) return '<span class="aviso">—</span>';
    const dt = venc.split('-').reverse().slice(0, 2).join('/');
    if (n < 0) return `<span class="tag ve">Venceu ${dt}</span>`;
    if (n <= 7) return `<span class="tag at">${dt} · ${n === 0 ? 'hoje' : n + ' d'}</span>`;
    return `<span class="tag ok">${dt}</span>`;
  }

  function renderLista() {
    const lista = Object.entries(clientes).map(([id, c]) => ({ id, ...c })).sort((a, b) => (a.nome || '').localeCompare(b.nome || '', 'pt-BR'));
    const res = (c) => (c.resumo && c.resumo.k === MES_HOJE ? c.resumo : { aPagar: 0, venc: null, lanc: 0 });
    $('#eMesRot').textContent = `A recolher — ${MESES[h.getMonth()]}`;
    $('#eTotal').textContent = brl(lista.reduce((s, c) => s + res(c).aPagar, 0));
    $('#eTotalSub').textContent = `Soma das guias de ${lista.filter((c) => res(c).aPagar > 0).length} cliente(s)`;
    $('#eQtd').textContent = lista.length;
    $('#eQtdSub').textContent = `${lista.filter((c) => c.tipo === 'igreja').length} igreja(s) · ${lista.filter((c) => c.tipo === 'pf').length} pessoa(s) física(s)`;
    $('#eVence').textContent = lista.filter((c) => { const n = dias(res(c).venc); return n !== null && n <= 7; }).length;
    $('#eSem').textContent = lista.filter((c) => !res(c).lanc).length;
    const q = $('#busca').value.trim().toLowerCase();
    const vis = lista.filter((c) => (filtro === 'todos' || c.tipo === filtro) && (!q || (c.nome || '').toLowerCase().includes(q) || (c.doc || '').replace(/\D/g, '').includes(q.replace(/\D/g, '') || '§')));
    $('#tabClientes').innerHTML = `<thead><tr><th>Cliente</th><th>Tipo</th><th class="n">A recolher no mês</th><th>Próximo vencimento</th><th class="n">Lançamentos</th><th></th></tr></thead><tbody>` +
      (vis.length ? vis.map((c) => { const r = res(c); return `<tr>
        <td><button class="cli-nome" data-abrir="${c.id}">${esc(c.nome || 'Sem nome')}</button><span class="cli-doc">${esc(c.doc || '')}</span></td>
        <td><span class="tipo ${c.tipo === 'igreja' ? 'ig' : ''}">${c.tipo === 'igreja' ? 'Igreja' : 'Pessoa física'}</span></td>
        <td class="n">${brl(r.aPagar)}</td><td>${tagVenc(r.venc)}</td>
        <td class="n">${r.lanc ? r.lanc : '<span class="tag at">Nenhum</span>'}</td>
        <td>${excluindo === c.id ? `<span class="confirma">Excluir da lista? <button class="mini perigo" data-sim="${c.id}">Sim, excluir</button><button class="mini" data-nao>Não</button></span>` : `<button class="mini pri" data-abrir="${c.id}">Abrir</button> <button class="mini perigo" data-excluir="${c.id}">Excluir</button>`}</td></tr>`; }).join('')
        : `<tr><td colspan="6" class="vazio">${lista.length ? 'Nenhum cliente encontrado.' : 'Nenhum cliente cadastrado. Clique em “+ Novo cliente” para começar.'}</td></tr>`) + '</tbody>';
  }

  $('#tabClientes').onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.abrir) abrir(b.dataset.abrir);
    else if (b.dataset.excluir) { excluindo = b.dataset.excluir; renderLista(); }
    else if ('nao' in b.dataset) { excluindo = null; renderLista(); }
    else if (b.dataset.sim) { const id = b.dataset.sim; delete clientes[id]; excluindo = null; renderLista(); if (db) db.doc('clientes/' + id).delete().catch(() => st('Erro ao excluir')); else salvarLocal(); }
  };
  $('#busca').oninput = renderLista;
  $('#segTipo').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; filtro = b.dataset.f; document.querySelectorAll('#segTipo button').forEach((x) => x.classList.toggle('ativa', x === b)); renderLista(); };
  $('#btnNovo').onclick = () => { $('#novoCli').hidden = false; $('#nNome').focus(); };
  $('#nCancelar').onclick = () => { $('#novoCli').hidden = true; };
  $('#nTipo').onchange = () => { $('#nDocRot').firstChild.textContent = $('#nTipo').value === 'pf' ? 'CPF' : 'CNPJ'; };
  $('#novoCli').onsubmit = async (e) => {
    e.preventDefault();
    const id = 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const tipo = $('#nTipo').value, nome = $('#nNome').value.trim(), doc = $('#nDoc').value.trim();
    clientes[id] = { tipo, nome, doc, criado: new Date().toISOString(), resumo: null };
    e.target.reset(); $('#novoCli').hidden = true; renderLista();
    await gravarCliente(id);
    if (db) {
      const P = `cli/${id}/config/`;
      try { if (tipo === 'igreja') await db.doc(P + 'igreja').set({ nome, cnpj: doc }); else await db.doc(P + 'perfil').set({ nome, cpf: doc, dependentes: 0 }); } catch {}
    }
    st('Cliente cadastrado');
  };

  // Abrir a área de trabalho de um cliente
  function dbDoCliente(id) {
    if (!db) return null; const P = `cli/${id}/`;
    return {
      doc: (p) => db.doc(P + p),
      collection: (p) => { const c = db.collection(P + p); return { onSnapshot: (...a) => { const u = c.onSnapshot(...a); subs.push(u); return u; } }; },
    };
  }
  function abrir(id) {
    const c = clientes[id]; if (!c) return;
    fechar(); aberto = id;
    $('#lista').hidden = true;
    const area = $('#area'); area.replaceChildren($('#tpl-' + c.tipo).content.cloneNode(true));
    area.querySelector('.voltar').onclick = voltar;
    const ctx = {
      id, db: dbDoCliente(id), downloads, mesHoje: MES_HOJE,
      resumo: (r) => { if (!r || aberto !== id || !clientes[id]) return; clientes[id].resumo = r; clearTimeout(timers[id]); timers[id] = setTimeout(() => gravarCliente(id), 1500); },
    };
    (c.tipo === 'igreja' ? montarIgreja : montarPF)(ctx);
    window.scrollTo(0, 0);
    try { history.replaceState(null, '', '#' + id); } catch {}
  }
  function fechar() { subs.forEach((u) => { try { u(); } catch {} }); subs = []; $('#area').replaceChildren(); aberto = null; }
  function voltar() { fechar(); $('#lista').hidden = false; renderLista(); window.scrollTo(0, 0); try { history.replaceState(null, '', '#inicio'); } catch {} }

  async function iniciar() {
    renderLista();
    db = (await window.claude?.use?.('db')) ?? null;
    downloads = (await window.claude?.use?.('downloads')) ?? null;
    const abrirDoHash = () => { const k = location.hash.slice(1); if (k && clientes[k] && aberto !== k) abrir(k); };
    if (!db) {
      try { clientes = JSON.parse(localStorage.getItem(LS)) || {}; } catch {}
      st('Modo local: salvo só neste navegador'); renderLista(); abrirDoHash(); return;
    }
    const t = setTimeout(() => st('Demorando para carregar…'), 10000);
    let primeira = true;
    db.collection('clientes').onSnapshot((q) => {
      clearTimeout(t); const novo = {};
      q.docs.forEach((d) => { novo[d.id] = JSON.parse(JSON.stringify(d.data())); });
      clientes = novo; st('Salvo na nuvem');
      if (!aberto) { const a = document.activeElement; if (!(a && a.matches('#novoCli input'))) renderLista(); }
      if (primeira) { primeira = false; abrirDoHash(); }
    }, () => st('Erro ao carregar — recarregue'));
  }
  iniciar();
})();
