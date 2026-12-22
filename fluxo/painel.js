'use strict';
const $ = (selector) => document.querySelector(selector);
const fmt = (v, digits = 0) =>
  v.toLocaleString('pt-BR', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
const cash = (cents) => 'R$ ' + fmt(cents / 100, 2);
const compact = (v, digits = 2) => {
  const unit = [
    [1e12, 'tri'],
    [1e9, 'bi'],
    [1e6, 'mi'],
    [1e3, 'mil'],
  ].find(([n]) => v >= n);
  return unit ? fmt(v / unit[0], digits) + ' ' + unit[1] : fmt(v, digits);
};
const months = 'jan fev mar abr mai jun jul ago set out nov dez'.split(' ');
const date = (m) => months[(m % 100) - 1] + '/' + Math.floor(m / 100);
const clean = (s) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
const palette = ['#d1eee4', '#93dbc3', '#43b798', '#07836f', '#055349'];
const states = new Map();
let index,
  shapes,
  cities,
  city,
  period,
  person = 0,
  expanded = false,
  request = 0;
let historyRows, sorted, chartBounds;
const url = new URL(location.href);

async function json(file) {
  const response = await fetch(file);
  if (!response.ok) throw Error(file);
  return response.json();
}

// Cada bloco de quatro medidas traz centavos e contagem, primeiro recebidos e depois pagos.
function values(row) {
  if (person === 1) return row.slice(0, 4);
  if (person === 2) return row.slice(4);
  return row.slice(0, 4).map((n, i) => n + row[i + 4]);
}
const amount = (uf) => values(index.totais[uf][period])[0];
const metric = (row) => {
  const [r, n, p, q] = row;
  switch ($('#metric').value) {
    case '1':
      return [n, q];
    case '2':
      return [n ? r / n / 100 : null, q ? p / q / 100 : null];
    default:
      return [r / 100, p / 100];
  }
};
const precise = (v) => (v === null ? '—' : $('#metric').value === '1' ? fmt(v) : 'R$ ' + fmt(v, 2));

function message(text, retry) {
  const el = $('#status');
  el.hidden = false;
  el.textContent = text + ' ';
  if (retry) {
    const button = document.createElement('button');
    button.textContent = 'Tentar de novo';
    button.onclick = retry;
    el.append(button);
  }
}

async function choose(uf, code) {
  const current = ++request;
  try {
    if (!states.has(uf)) {
      message('Carregando ' + uf + '…');
      const data = await json('dados/' + uf + '.json');
      if (data.meses.join() !== index.meses.join()) throw Error('Período divergente');
      states.set(uf, data.series);
    }
    if (current !== request) return;
    const series = states.get(uf);
    const leader = () =>
      Object.keys(series).reduce((a, b) =>
        values(series[a][period])[0] >= values(series[b][period])[0] ? a : b,
      );
    city = cities.get(Number(code || leader()));
    expanded = false;
    $('#status').hidden = true;
    $('main').hidden = false;
    render();
  } catch (error) {
    if (current !== request) return;
    if (city) $('#uf').value = city.uf;
    message('Não foi possível abrir os dados de ' + uf + '.', () => choose(uf, code));
    console.error(error);
  }
}

function kpi(label, icon, value, previous, money) {
  let change = 'Sem mês anterior na série';
  if (previous === 0) change = 'Mês anterior sem movimento';
  if (previous) {
    const d = (value / previous - 1) * 100;
    change =
      '<b class="' +
      (d < 0 ? 'down' : '') +
      '">' +
      (d > 0 ? '+' : '') +
      fmt(d, 1) +
      '%</b> vs. ' +
      date(index.meses[period - 1]);
  }
  const short = money ? 'R$ ' + compact(value / 100) : fmt(value);
  const full = money ? cash(value) : fmt(value);
  return (
    '<article><h2><span aria-hidden="true">' +
    icon +
    '</span>' +
    label +
    '</h2><div class="value" title="' +
    full +
    '">' +
    short +
    '</div><div class="trend">' +
    change +
    '</div></article>'
  );
}

function render() {
  $('#city').textContent = city.name + ', ' + city.uf;
  $('#month').value = period;
  $('#uf').value = city.uf;
  const series = states.get(city.uf);
  historyRows = series[city.code].map(values);
  const now = historyRows[period],
    before = historyRows[period - 1] || [];
  $('.kpis').innerHTML =
    kpi('Valor recebido', '↙', now[0], before[0], true) +
    kpi('Valor pago', '↗', now[2], before[2], true) +
    kpi('Pix recebidos', '≋', now[1], before[1], false);
  sorted = Object.keys(series)
    .map((code) => ({
      city: cities.get(+code),
      row: values(series[code][period]),
    }))
    .sort((a, b) => b.row[0] - a.row[0] || a.city.code - b.city.code);
  url.searchParams.set('cidade', city.code);
  url.searchParams.set('mes', index.meses[period]);
  url.searchParams.set('tipo', ['todos', 'pf', 'pj'][person]);
  history.replaceState(null, '', url);
  document.title = city.name + ' · Pix ' + date(index.meses[period]) + ' | Fluxo';
  chart();
  drawMap();
  rank();
}

function chart() {
  if (!historyRows) return;
  const svg = $('#chart'),
    w = svg.clientWidth,
    h = svg.clientHeight;
  const rows = historyRows.map(metric);
  const all = rows.flat().filter((v) => v !== null);
  const top = Math.max(1, ...all),
    low = Math.min(...all, top);
  const pad = Math.max((top - low) * 0.13, top * 0.025);
  const min = Math.max(0, low - pad),
    max = top + pad;
  const left = w < 450 ? 57 : 76,
    right = w - 24,
    bottom = h - 32;
  const x = (i) => left + ((right - left) * i) / (rows.length - 1);
  const y = (v) => bottom - ((v - min) / (max - min)) * (bottom - 14);
  chartBounds = { left, right, x };
  let html = '';
  for (let i = 0; i <= 4; i++) {
    const v = min + ((max - min) * i) / 4;
    html += `<line x1="${left}" x2="${right}" y1="${y(v)}" y2="${y(v)}" stroke="#dce6e4" stroke-dasharray="3 3"/>
      <text x="${left - 9}" y="${y(v) + 4}" text-anchor="end">${compact(v, 2)}</text>`;
  }
  const step = w < 390 ? 3 : w < 660 ? 2 : 1;
  index.meses.forEach((m, i) => {
    if (i % step === 0)
      html += `<text x="${x(i)}" y="${h - 6}" text-anchor="middle">${date(m).slice(0, 4) + String(m).slice(2, 4)}</text>`;
  });
  html += `<path stroke="#728686" stroke-dasharray="4 4" d="M${x(period)} 6V${bottom}"/>`;
  ['#00896d', '#4960c6'].forEach((color, k) => {
    let line = '',
      points = '';
    rows.forEach((pair, i) => {
      if (pair[k] === null) return;
      const px = x(i),
        py = y(pair[k]);
      line += (rows[i - 1]?.[k] == null ? 'M' : 'L') + px + ' ' + py;
      points += `<circle cx="${px}" cy="${py}" r="${i === period ? 5.5 : 3.5}" fill="${color}" stroke="white" stroke-width="1.5"/>`;
    });
    html +=
      `<path d="${line}" fill="none" stroke="${color}" stroke-width="2.7" stroke-linejoin="round"/>` +
      points;
  });
  svg.innerHTML = html;
  $('#tip').hidden = true;
  $('#monthly').innerHTML = rows
    .map(
      ([r, p], i) =>
        `<tr class="${i === period ? 'active' : ''}"><td><button data-month="${i}">${date(index.meses[i])}</button></td><td>${precise(r)}</td><td>${precise(p)}</td></tr>`,
    )
    .reverse()
    .join('');
}

function inspect(event) {
  const { left, right, x } = chartBounds;
  const pos = event.clientX - $('#chart').getBoundingClientRect().left;
  const last = index.meses.length - 1;
  const i = Math.max(0, Math.min(last, Math.round(((pos - left) * last) / (right - left))));
  const [r, p] = metric(historyRows[i]);
  const tip = $('#tip');
  tip.innerHTML = `<b>${date(index.meses[i])}</b><br>Recebidos · ${precise(r)}<br>Pagos · ${precise(p)}`;
  tip.hidden = false;
  tip.style.left = Math.max(0, Math.min(x(i) + 8, $('#chart').clientWidth - tip.offsetWidth)) + 'px';
  return i;
}

// Posições dos rótulos em projeção equiretangular, com chamadas para as UFs menores.
const labels = {
  RO: [109, 165],
  AC: [40, 149],
  AM: [89, 99],
  RR: [130, 38],
  PA: [216, 88],
  AP: [223, 43],
  TO: [258, 156],
  MA: [286, 111],
  PI: [307, 134],
  CE: [343, 109],
  RN: [383, 104],
  PB: [389, 126],
  PE: [357, 140],
  AL: [384, 158],
  SE: [373, 178],
  BA: [320, 186],
  MG: [285, 240],
  ES: [345, 253],
  RJ: [325, 287],
  SP: [249, 278],
  PR: [226, 305],
  SC: [236, 328],
  RS: [206, 359],
  MS: [195, 260],
  MT: [181, 183],
  GO: [239, 216],
  DF: [266, 211],
};
function geometry(feature) {
  const g = feature.geometry;
  const polygons = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
  return polygons
    .flat()
    .map(
      (ring) =>
        'M' +
        ring.map(([a, b]) => ((a + 74) * 10).toFixed(2) + ',' + ((5.5 - b) * 10).toFixed(2)).join('L') +
        'Z',
    )
    .join('');
}
function label(uf) {
  $('#mapLabel').textContent = uf + ' · ' + cash(amount(uf));
}
function drawMap() {
  const order = Object.values(index.ufs).sort((a, b) => amount(a) - amount(b));
  const paths = [],
    texts = [];
  shapes.forEach(({ uf, path }) => {
    const level = Math.floor((order.indexOf(uf) * 5) / 27);
    const selected = uf === city.uf;
    const [x, y] = labels[uf];
    const outside = ['RN', 'PB', 'AL', 'SE', 'ES', 'RJ', 'DF'].includes(uf);
    paths.push(
      `<path data-uf="${uf}" class="${selected ? 'selected' : ''}" fill-rule="evenodd" fill="${palette[level]}" d="${path}"><title>${uf} · ${cash(amount(uf))}</title></path>`,
    );
    texts.push(
      `<text data-uf="${uf}" x="${x}" y="${y + 4}" fill="${outside || level < 3 ? '#103739' : 'white'}" stroke="${outside ? 'white' : 'none'}" stroke-width="3" paint-order="stroke">${uf}</text>`,
    );
  });
  $('#map').innerHTML = paths.join('') + texts.join('');
  label(city.uf);
}

function rank() {
  $('#rankTitle').textContent = 'Ranking por valor recebido · ' + city.uf;
  $('#rankDate').textContent =
    date(index.meses[period]) +
    ' · ' +
    sorted.length +
    (sorted.length === 1 ? ' município' : ' municípios');
  const table = $('#ranking');
  $('.scroll').scrollTop = 0;
  table.replaceChildren();
  sorted.forEach(({ city: c, row }, i) => {
    const active = c === city;
    if (!expanded && i >= 5 && !active) return;
    const tr = table.insertRow();
    if (active) tr.className = 'active';
    tr.insertCell().textContent = i + 1 + 'º';
    const button = document.createElement('button');
    button.textContent = c.name;
    button.onclick = () => {
      choose(c.uf, c.code);
      $('#city').focus();
      window.scrollTo(0, 0);
    };
    tr.insertCell().append(button);
    for (const value of [cash(row[0]), fmt(row[1]), cash(row[2])]) tr.insertCell().textContent = value;
  });
  $('#more').hidden = sorted.length <= 5;
  $('#more').textContent = expanded
    ? 'Recolher lista ↑'
    : 'Ver todos os municípios de ' + city.uf + ' ↓';
}

function search() {
  const term = clean($('#search').value);
  const found = [...cities.values()]
    .filter((c) => c.key.includes(term) || String(c.code).startsWith(term))
    .sort((a, b) => b.key.startsWith(term) - a.key.startsWith(term) || a.key.localeCompare(b.key));
  const list = $('#options');
  list.replaceChildren();
  let cursor = 0;
  function appendPage() {
    for (const c of found.slice(cursor, cursor + 80)) {
      const option = document.createElement('button');
      option.textContent = c.name + ' · ' + c.uf;
      option.onclick = () => {
        $('#picker').close();
        choose(c.uf, c.code);
      };
      list.append(option);
    }
    cursor += 80;
  }
  list.scrollTop = 0;
  appendPage();
  list.onscroll = () => {
    if (cursor < found.length && list.scrollTop + list.clientHeight >= list.scrollHeight - 120)
      appendPage();
  };
  if (!found.length) list.textContent = 'Nenhum município encontrado.';
}

function download() {
  const type = ['Todos', 'PF', 'PJ'][person];
  const decimal = (cents) => (cents / 100).toFixed(2).replace('.', ',');
  const header = 'mes;ibge;municipio;uf;tipo;recebido_brl;pix_recebidos;pago_brl;pix_pagos';
  const lines = historyRows.map(([r, n, p, q], i) =>
    [index.meses[i], city.code, city.name, city.uf, type, decimal(r), n, decimal(p), q].join(';'),
  );
  const link = document.createElement('a');
  link.href = URL.createObjectURL(
    new Blob(['\ufeff' + [header, ...lines].join('\r\n')], { type: 'text/csv;charset=utf-8' }),
  );
  link.download = 'fluxo-' + city.code + '-' + type + '.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}

function selectMonth(i) {
  period = +i;
  render();
}

function selectType(i) {
  person = i;
  document
    .querySelectorAll('[data-person]')
    .forEach((b) => b.setAttribute('aria-pressed', +b.dataset.person === i));
}

$('#help').onclick = () => $('#guide').showModal();
$('#city').onclick = () => {
  $('#search').value = '';
  $('#picker').showModal();
  search();
};
$('#search').oninput = search;
$('#search').onkeydown = (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    $('#options button')?.click();
  }
};
$('#month').onchange = (e) => selectMonth(e.target.value);
$('#monthly').onclick = (e) => {
  if (e.target.dataset.month) selectMonth(e.target.dataset.month);
};
$('#metric').onchange = chart;
$('#chart').onpointermove = inspect;
$('#chart').onpointerleave = () => {
  $('#tip').hidden = true;
};
$('#chart').onclick = (event) => {
  selectMonth(inspect(event));
  inspect(event);
};
$('#more').onclick = () => {
  expanded = !expanded;
  rank();
};
$('#uf').onchange = (e) => choose(e.target.value);
$('#map').onpointerover = (e) => label(e.target.dataset.uf || city.uf);
$('#map').onpointerleave = () => label(city.uf);
$('#map').onclick = (e) => {
  if (e.target.dataset.uf) choose(e.target.dataset.uf);
};
$('#csv').onclick = download;
document.querySelectorAll('[data-person]').forEach((b) => {
  b.onclick = () => {
    selectType(+b.dataset.person);
    render();
  };
});
new ResizeObserver(chart).observe($('#plot'));

async function init() {
  const [data, geo] = await Promise.all([json('dados/indice.json'), json('malha.json')]);
  index = data;
  cities = new Map(
    index.cidades.map(([code, name, uf]) => [code, { code, name, uf, key: clean(name + ' ' + uf) }]),
  );
  shapes = geo.features.map((f) => ({ uf: index.ufs[f.properties.codarea], path: geometry(f) }));
  $('.scale i').style.background = 'linear-gradient(to right,' + palette.join(',') + ')';
  Object.values(index.ufs)
    .sort()
    .forEach((uf) => $('#uf').add(new Option(uf, uf)));
  index.meses.forEach((m, i) => $('#month').prepend(new Option(date(m), i)));
  period = index.meses.indexOf(+url.searchParams.get('mes'));
  if (period < 0) period = index.meses.length - 1;
  selectType(Math.max(0, ['todos', 'pf', 'pj'].indexOf(url.searchParams.get('tipo'))));
  const start = cities.get(+url.searchParams.get('cidade')) || cities.get(4316907);
  await choose(start.uf, start.code);
}
init().catch(() => message('Falha ao carregar o painel.', () => location.reload()));
