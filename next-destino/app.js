const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const brl = n => (n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now() + "" + Math.random());
const enc = encodeURIComponent;

/* ---------- Armazenamento: Supabase se configurado, senão localStorage ---------- */
const cfg = window.ND_CONFIG || {};
const sb = cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY && window.supabase
  ? window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY) : null;
$("#dbstatus").textContent = sb ? "☁️ Nuvem" : "💾 Local";

const store = {
  async list(t) {
    if (sb) { const { data, error } = await sb.from(t).select("*").order("created_at", { ascending: false }); if (!error) return data; console.warn(error); }
    return JSON.parse(localStorage.getItem("nd_" + t) || "[]");
  },
  async save(t, row) {
    row.id ||= uid(); row.created_at ||= new Date().toISOString();
    if (sb) { const { error } = await sb.from(t).upsert(row); if (!error) return row; console.warn(error); }
    const all = JSON.parse(localStorage.getItem("nd_" + t) || "[]").filter(r => r.id !== row.id);
    all.unshift(row); localStorage.setItem("nd_" + t, JSON.stringify(all)); return row;
  },
  async remove(t, id) {
    if (sb) { const { error } = await sb.from(t).delete().eq("id", id); if (!error) return; }
    localStorage.setItem("nd_" + t, JSON.stringify(JSON.parse(localStorage.getItem("nd_" + t) || "[]").filter(r => r.id !== id)));
  }
};

/* ---------- Abas ---------- */
function go(tab) {
  $$("#tabs button").forEach(b => b.classList.toggle("on", b.dataset.tab === tab));
  $$(".tab").forEach(s => s.classList.toggle("on", s.id === tab));
  if (tab === "favoritos") renderFav();
  window.scrollTo(0, 0);
}
$$("#tabs button").forEach(b => b.onclick = () => go(b.dataset.tab));

/* ---------- Destinos ---------- */
let destinos = DESTINOS.map(([nome, regiao, estilo, custo, iata, bus]) => ({ nome, regiao, estilo, custo, iata, bus }));
const findDest = n => destinos.find(d => d.nome.toLowerCase() === (n || "").trim().toLowerCase());
const cityName = n => (n || "").split(" - ")[0].trim();
function fillDatalist() { $("#cidades").innerHTML = destinos.map(d => `<option value="${d.nome}">`).join(""); }

/* ---------- Sorteio ---------- */
let sorteado = null;
$("#btnSortear").onclick = () => {
  const r = $("#fRegiao").value, e = $("#fEstilo").value, c = $("#fCusto").value;
  const pool = destinos.filter(d => (!r || d.regiao === r) && (!e || d.estilo === e) && (!c || d.custo == c));
  if (!pool.length) { $("#spinName").textContent = "😕"; $("#spinInfo").textContent = "Nenhum destino com esses filtros"; return; }
  const btn = $("#btnSortear"); btn.disabled = true; $("#spinActions").classList.add("hide");
  let i = 0, total = 22 + Math.floor(Math.random() * 10);
  const tick = () => {
    const d = pool[Math.floor(Math.random() * pool.length)];
    $("#spinName").textContent = d.nome;
    if (++i < total) setTimeout(tick, 40 + i * 8);
    else {
      sorteado = d; btn.disabled = false;
      $("#spinName").classList.add("pop"); setTimeout(() => $("#spinName").classList.remove("pop"), 600);
      $("#spinInfo").textContent = `${d.regiao} · ${d.estilo} · ${"$".repeat(d.custo)}`;
      $("#spinActions").classList.remove("hide");
      store.save("sorteios", { destino: d.nome, regiao: d.regiao, estilo: d.estilo }).then(renderHist);
    }
  };
  tick();
};
$$("#spinActions [data-go]").forEach(b => b.onclick = () => {
  const tab = b.dataset.go; go(tab);
  $(`#${tab} [name=destino]`).value = sorteado.nome;
});
$("#btnCriarOrc").onclick = () => { go("orcamento"); novoOrc(sorteado.nome, 2, 5); };

async function renderHist() {
  const h = (await store.list("sorteios")).slice(0, 10);
  $("#histSorteio").innerHTML = h.map(s => `<li>🎯 <b>${s.destino}</b> <small>${new Date(s.created_at).toLocaleString("pt-BR")}</small></li>`).join("") || "<li><small>Nenhum sorteio ainda</small></li>";
}
$("#formDest").onsubmit = async ev => {
  ev.preventDefault(); const f = Object.fromEntries(new FormData(ev.target));
  const d = { nome: f.nome, regiao: f.regiao, estilo: f.estilo, custo: +f.custo, iata: "", bus: "" };
  destinos.push(d); fillDatalist(); await store.save("destinos", d); ev.target.reset();
  alert(`"${d.nome}" entrou na roleta!`);
};

/* ---------- Orçamentos ---------- */
const CATS = ["Transporte", "Hospedagem", "Alimentação", "Passeios", "Compras", "Outros"];
async function novoOrc(destino, pessoas, dias) {
  await store.save("orcamentos", { destino, pessoas: +pessoas, dias: +dias, itens: CATS.map(c => ({ cat: c, desc: "", valor: 0 })) });
  renderOrc();
}
$("#formOrc").onsubmit = ev => { ev.preventDefault(); const f = Object.fromEntries(new FormData(ev.target)); novoOrc(f.destino, f.pessoas, f.dias); ev.target.reset(); };

async function renderOrc() {
  const list = await store.list("orcamentos");
  $("#listaOrc").innerHTML = list.map(o => {
    const total = o.itens.reduce((s, i) => s + (+i.valor || 0), 0);
    return `<div class="card orc" data-id="${o.id}">
      <div class="orc-head"><h3>📍 ${o.destino}</h3>
        <span>${o.pessoas} pessoa(s) · ${o.dias} dia(s)</span>
        <button class="del" title="Excluir">🗑</button></div>
      <table><thead><tr><th>Categoria</th><th>Descrição</th><th>Valor (R$)</th><th></th></tr></thead><tbody>
      ${o.itens.map((i, k) => `<tr data-k="${k}">
        <td><input value="${i.cat}" data-f="cat"></td>
        <td><input value="${i.desc || ""}" data-f="desc" placeholder="ex: voo ida e volta"></td>
        <td><input type="number" step="0.01" min="0" value="${i.valor || ""}" data-f="valor"></td>
        <td><button class="rm">✕</button></td></tr>`).join("")}
      </tbody></table>
      <button class="add">+ Item</button>
      <div class="tot"><div>Total <b>${brl(total)}</b></div><div>Por pessoa <b>${brl(total / o.pessoas)}</b></div><div>Por dia <b>${brl(total / o.dias)}</b></div></div>
    </div>`;
  }).join("") || `<p class="sub">Nenhum orçamento ainda. Crie um acima ou a partir do sorteio.</p>`;
  $$(".orc").forEach(el => {
    const o = list.find(x => x.id === el.dataset.id);
    const persist = () => store.save("orcamentos", o).then(renderOrc);
    el.querySelectorAll("input").forEach(inp => inp.onchange = () => {
      const k = inp.closest("tr").dataset.k; o.itens[k][inp.dataset.f] = inp.dataset.f === "valor" ? +inp.value : inp.value; persist();
    });
    el.querySelectorAll(".rm").forEach(b => b.onclick = () => { o.itens.splice(b.closest("tr").dataset.k, 1); persist(); });
    $(".add", el).onclick = () => { o.itens.push({ cat: "Outros", desc: "", valor: 0 }); persist(); };
    $(".del", el).onclick = () => confirm("Excluir orçamento?") && store.remove("orcamentos", o.id).then(renderOrc);
  });
}

/* ---------- Ofertas (links de busca nos parceiros) ---------- */
const nights = (a, b) => Math.max(1, Math.round((new Date(b) - new Date(a)) / 864e5));
// estimativa de diária por faixa de custo — apenas referência; preço real é no site do parceiro
function estimativa(destino, n, adultos, fator) {
  const d = findDest(destino); const base = [0, 180, 320, 650][d?.custo || 2];
  return Math.round(base * fator * n * Math.max(1, adultos / 2));
}
function card(o) {
  const fav = JSON.stringify(o).replace(/'/g, "&#39;");
  return `<div class="offer">
    <div class="offer-top"><span class="logo" style="background:${o.cor}">${o.site[0]}</span><b>${o.site}</b>${o.nota ? `<span class="nota">★ ${o.nota}</span>` : ""}</div>
    <div class="offer-desc">${o.desc}</div>
    ${o.preco ? `<div class="price">a partir de ~${brl(o.preco)}<small> estimado</small></div>` : ""}
    <div class="offer-btns"><a class="btn" href="${o.url}" target="_blank" rel="noopener">Ver e reservar ↗</a>
    <button class="fav" data-o='${fav}'>☆ Salvar</button></div></div>`;
}
function bindFav(root) {
  $$(".fav", root).forEach(b => b.onclick = async () => { await store.save("favoritos", JSON.parse(b.dataset.o)); b.textContent = "★ Salvo"; b.disabled = true; });
}
function show(target, offers, ordem) {
  if (ordem === "preco") offers.sort((a, b) => (a.preco || 1e9) - (b.preco || 1e9));
  if (ordem === "nota") offers.sort((a, b) => (b.nota || 0) - (a.nota || 0));
  offers[0] && (offers[0].desc = "🏆 Melhor oferta · " + offers[0].desc);
  $(target).innerHTML = offers.map(card).join(""); bindFav($(target));
}

$("#formHosp").onsubmit = ev => {
  ev.preventDefault(); const f = Object.fromEntries(new FormData(ev.target));
  const q = enc(cityName(f.destino)), qq = enc(f.destino), n = nights(f.ini, f.fim), a = +f.adultos;
  const tipo = "hospedagem", ctx = `${f.destino} · ${n} noite(s) · ${a} adulto(s)`;
  const sites = [
    ["Booking.com", "#003580", 1.0, 8.6, `https://www.booking.com/searchresults.pt-br.html?ss=${qq}&checkin=${f.ini}&checkout=${f.fim}&group_adults=${a}&no_rooms=1&order=price`],
    ["Airbnb", "#ff385c", 0.9, 4.8 * 2, `https://www.airbnb.com.br/s/${q}/homes?checkin=${f.ini}&checkout=${f.fim}&adults=${a}`],
    ["Hotels.com", "#d32f2f", 1.05, 8.4, `https://www.hotels.com/Hotel-Search?destination=${qq}&startDate=${f.ini}&endDate=${f.fim}&adults=${a}&sort=PRICE_LOW_TO_HIGH`],
    ["Expedia", "#1e243a", 1.03, 8.3, `https://www.expedia.com.br/Hotel-Search?destination=${qq}&startDate=${f.ini}&endDate=${f.fim}&adults=${a}&sort=PRICE_LOW_TO_HIGH`],
    ["KAYAK", "#ff690f", 0.97, 8.5, `https://www.kayak.com.br/hotels/${q}/${f.ini}/${f.fim}/${a}adults?sort=price_a`],
    ["Google Hotéis", "#4285f4", 0.95, 8.7, `https://www.google.com/travel/search?q=${enc("hotéis em " + f.destino)}&checkin=${f.ini}&checkout=${f.fim}`],
    ["Trivago", "#007faf", 0.96, 8.2, `https://www.trivago.com.br/pt-BR/srl?search=${q}`],
    ["Hostelworld", "#f25822", 0.45, 8.0, `https://www.hostelworld.com/find?search_keywords=${q}&date_from=${f.ini}&date_to=${f.fim}&number_of_guests=${a}`],
    ["Decolar", "#4300d2", 1.0, 8.1, `https://www.decolar.com/hoteis/?q=${qq}`]
  ];
  show("#resHosp", sites.map(([site, cor, fat, nota, url]) => ({ tipo, site, cor, nota: Math.min(10, nota).toFixed(1), url, desc: ctx, preco: estimativa(f.destino, n, a, fat) })), f.ordem);
};

const iata = s => findDest(s)?.iata || cityName(s);
const slugBus = s => findDest(s)?.bus || cityName(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-");

$("#formVoo").onsubmit = ev => {
  ev.preventDefault(); const f = Object.fromEntries(new FormData(ev.target));
  const o = iata(f.origem), d = iata(f.destino), a = f.adultos, tipo = "voo";
  const ctx = `${cityName(f.origem)} → ${cityName(f.destino)} · ${f.ida}${f.volta ? " a " + f.volta : " (só ida)"}`;
  const ymd = s => s.slice(2).replace(/-/g, "");
  const gq = enc(`voos de ${f.origem} para ${f.destino} em ${f.ida}${f.volta ? " voltando " + f.volta : ""}`);
  const sites = [
    ["Google Voos", "#4285f4", `https://www.google.com/travel/flights?q=${gq}&hl=pt-BR&curr=BRL`],
    ["Skyscanner", "#0770e3", `https://www.skyscanner.com.br/transporte/passagens-aereas/${o.toLowerCase()}/${d.toLowerCase()}/${ymd(f.ida)}/${f.volta ? ymd(f.volta) + "/" : ""}?adultsv2=${a}&rtn=${f.volta ? 1 : 0}`],
    ["KAYAK", "#ff690f", `https://www.kayak.com.br/flights/${o}-${d}/${f.ida}${f.volta ? "/" + f.volta : ""}/${a}adults?sort=price_a`],
    ["Decolar", "#4300d2", `https://www.decolar.com/shop/flights/results/${f.volta ? "roundtrip" : "oneway"}/${o}/${d}/${f.ida}${f.volta ? "/" + f.volta : ""}/${a}/0/0`],
    ["MaxMilhas", "#00b26f", `https://www.maxmilhas.com.br/`],
    ["LATAM", "#e8114b", `https://www.latamairlines.com/br/pt`],
    ["GOL", "#ff6600", `https://www.voegol.com.br/`],
    ["Azul", "#0033a0", `https://www.voeazul.com.br/`]
  ];
  show("#resVoo", sites.map(([site, cor, url]) => ({ tipo, site, cor, url, desc: ctx })));
};

$("#formBus").onsubmit = ev => {
  ev.preventDefault(); const f = Object.fromEntries(new FormData(ev.target));
  const o = slugBus(f.origem), d = slugBus(f.destino), tipo = "onibus";
  const ctx = `${cityName(f.origem)} → ${cityName(f.destino)} · ${f.ida}`;
  const sites = [
    ["ClickBus", "#8a2be2", `https://www.clickbus.com.br/onibus/${o}/${d}?departureDate=${f.ida}`],
    ["BuscaOnibus", "#ff7a00", `https://www.buscaonibus.com.br/onibus/${o}/${d}?data=${f.ida}`],
    ["Quero Passagem", "#00a0df", `https://queropassagem.com.br/onibus/${o}/${d}`],
    ["Guichê Virtual", "#e30613", `https://www.guichevirtual.com.br/`],
    ["Google", "#4285f4", `https://www.google.com/search?q=${enc(`passagem de ônibus ${f.origem} para ${f.destino} ${f.ida}`)}`]
  ];
  show("#resBus", sites.map(([site, cor, url]) => ({ tipo, site, cor, url, desc: ctx })));
};

async function renderFav() {
  const list = await store.list("favoritos");
  $("#listaFav").innerHTML = list.map(o => card(o).replace(/<button class="fav"[^>]*>.*?<\/button>/, `<button class="unfav" data-id="${o.id}">🗑 Remover</button>`)).join("") || `<p class="sub">Nada salvo ainda.</p>`;
  $$(".unfav").forEach(b => b.onclick = () => store.remove("favoritos", b.dataset.id).then(renderFav));
}

/* ---------- Init ---------- */
(async () => {
  const today = new Date(), add = d => new Date(today.getTime() + d * 864e5).toISOString().slice(0, 10);
  $$("input[name=ini], input[name=ida]").forEach(i => i.value = add(30));
  $$("input[name=fim], input[name=volta]").forEach(i => i.value = add(35));
  const extra = await store.list("destinos"); destinos.push(...extra.filter(e => !findDest(e.nome)));
  fillDatalist(); renderHist(); renderOrc();
})();
