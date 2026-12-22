// Prévia do Fluxo. O painel completo funciona mesmo se a prévia não carregar.
(() => {
  const card = document.querySelector('#fluxo');
  const figure = card.querySelector('figure');
  const buttons = [...figure.querySelectorAll('.metrics button')];
  const slider = figure.querySelector('input');
  const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
  const month = new Intl.DateTimeFormat('pt-BR', { month: 'short', year: 'numeric' });
  const pct = new Intl.NumberFormat('pt-BR', {
    style: 'percent',
    signDisplay: 'exceptZero',
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  let code;
  let rows, metric, points;

  function showMonth() {
    const i = slider.valueAsNumber;
    const { label, date, values } = rows[i];
    const value = values[metric];
    const previous = rows[i - 1]?.values[metric];
    const display = metric === 1 ? value.toLocaleString('pt-BR') : money.format(value);
    const delta = previous
      ? pct.format(value / previous - 1) + ' vs. ' + rows[i - 1].short
      : 'Início da série';
    figure.querySelector('#pix-date').textContent = label;
    figure.querySelector('#pix-value').textContent = display;
    figure.querySelector('#pix-delta').textContent = delta;
    figure.querySelector('#pix-link').firstChild.textContent = 'Ver ' + label + ' no Fluxo ';
    figure.querySelector('#pix-link').href = 'fluxo/?cidade=' + code + '&mes=' + date + '&tipo=todos';
    slider.setAttribute('aria-valuetext', label + ', ' + buttons[metric].textContent + ', ' + display);
    const cursor = figure.querySelector('.cursor');
    cursor.style.left = points[i][0] / 6 + '%';
    cursor.style.setProperty('--point', points[i][1] / 1.5 + '%');
  }

  function showMetric(index) {
    metric = index;
    buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(index === i)));
    const values = rows.map((row) => row.values[index]);
    const min = Math.min(...values),
      max = Math.max(...values);
    const scale = [1e9, 1e6, 1][index];
    const suffix = [' bi', ' mi', ''][index];
    const ticks = figure.querySelectorAll('.limits span');
    ticks.forEach((tick, i) => {
      const value = (max - ((max - min) * i) / 3) / scale;
      tick.textContent =
        value.toLocaleString('pt-BR', { maximumFractionDigits: index === 2 ? 0 : 2 }) + suffix;
    });
    points = values.map((value, i) => [
      (600 * i) / (rows.length - 1),
      max === min ? 75 : 138 - ((value - min) / (max - min)) * 126,
    ]);
    const line = 'M' + points.join(' L');
    figure.querySelector('#curve').setAttribute('d', line);
    figure.querySelector('#area').setAttribute('d', line + ' V150 H0 Z');
    showMonth();
  }

  async function load() {
    const response = await fetch('fluxo/dados/santa-maria.json');
    if (!response.ok) throw Error('Dados indisponíveis');
    const { meses, recebidos, ibge } = await response.json();
    code = ibge;
    rows = meses.map((date, i) => {
      const [cents, count] = recebidos[i];
      const total = cents / 100;
      if (!Number.isFinite(total) || !Number.isSafeInteger(count) || !count) throw Error('Série incompleta');
      const label = month
        .format(new Date(Math.floor(date / 100), (date % 100) - 1, 1))
        .replace('. de ', '/')
        .replace(' de ', '/');
      return { date, label, short: label.split('/')[0], values: [total, count, total / count] };
    });
    if (rows.length < 2) throw Error('Série curta');
    const end = rows.length - 1;
    slider.max = end;
    slider.value = end;
    slider.oninput = showMonth;
    buttons.forEach((b, i) => (b.onclick = () => showMetric(i)));
    for (const i of [0, Math.round(end / 2), end]) {
      const tick = document.createElement('span');
      tick.textContent = rows[i].label;
      figure.querySelector('.axis').append(tick);
    }
    showMetric(0);
    figure.hidden = false;
    document.querySelector('#fluxo-fallback').hidden = true;
  }

  if (location.protocol === 'file:' || !window.IntersectionObserver) return;
  const observer = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      load().catch(() => console.warn('Fluxo disponível pela prévia estática.'));
    },
    { rootMargin: '550px' },
  );
  observer.observe(card);
})();
