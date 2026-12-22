// Os pedidos são fictícios. Valores monetários só são somados em centavos.
(() => {
  const rows = [
    ['MV-041', '12/03/2026', '1.240,00'],
    ['MV-042', '12/03/2026', '85,50'],
    ['MV-042', '12/03/2026', '85,50'],
    ['MV-043', '13/03/2026', ''],
    ['MV-044', '14/03/2026', '329,90'],
    ['MV-045', '14/03/2026', '64,60'],
  ];
  const panel = document.querySelector('#migracao');
  const table = panel.querySelector('tbody');
  const summary = panel.querySelector('output');
  const fix = panel.querySelector('input');
  const tabs = [...panel.querySelectorAll('[data-step]')];
  const download = panel.querySelector('[download]');
  const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
  let stage = 'origem';

  function process() {
    const seen = new Set();
    return rows.map(([id, date, raw]) => {
      const value = id === 'MV-043' && fix.checked ? fix.value : raw;
      const cents = value ? Number(value.replace(/[.,]/g, '')) : null;
      const iso = date.split('/').reverse().join('-');
      const reason = seen.has(id) ? 'Repetido' : cents === null ? 'Sem valor' : '';
      if (!reason) seen.add(id);
      return { id, date, iso, value, cents, reason };
    });
  }

  function render() {
    const data = process();
    const valid = data.filter((row) => !row.reason);
    const total = valid.reduce((sum, row) => sum + row.cents, 0);
    const output = stage === 'destino';
    const input = stage === 'origem';
    const visible = output ? valid : data;
    tabs.forEach((button) => button.setAttribute('aria-pressed', button.dataset.step === stage));
    panel.querySelector('.state-col').hidden = input || output;
    table.replaceChildren();
    for (const row of visible) {
      const tr = table.insertRow();
      tr.insertCell().textContent = row.id;
      tr.insertCell().textContent = input ? row.date : row.iso;
      tr.insertCell().textContent = input ? row.value || '—' : row.cents === null ? '—' : money.format(row.cents / 100);
      if (!input && !output) {
        tr.insertCell().textContent = row.reason || 'OK';
        if (row.reason) tr.className = 'rejected';
      }
    }
    const rejected = data.length - valid.length;
    summary.textContent = input ? '6 linhas recebidas · 5 pedidos distintos' :
      output ? valid.length + ' pedidos no destino · ' + money.format(total / 100) :
      valid.length + ' aprovados · ' + rejected + (rejected === 1 ? ' linha retida' : ' linhas retidas');
    const csv = ['pedido;data;valor_centavos', ...valid.map(({ id, iso, cents }) => [id, iso, cents].join(';'))];
    download.href = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv.join('\r\n') + '\r\n');
  }
  for (const tab of tabs) tab.onclick = () => { stage = tab.dataset.step; render(); };
  fix.onchange = () => { if (stage === 'origem') stage = 'validacao'; render(); };
  render();
})();
