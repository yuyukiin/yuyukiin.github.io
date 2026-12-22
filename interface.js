const menu = document.querySelector('#menu');
const header = document.querySelector('header');
const nav = document.querySelector('#nav');
function toggleNav(open) {
  menu.setAttribute('aria-expanded', String(open));
  if (open) nav.querySelector('a').focus();
}
menu.onclick = () => toggleNav(menu.getAttribute('aria-expanded') !== 'true');
document.addEventListener('click', (event) => {
  if (!menu.contains(event.target)) toggleNav(false);
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    toggleNav(false);
    menu.focus();
  }
});
header.addEventListener('focusout', (event) => {
  if (!header.contains(event.relatedTarget)) toggleNav(false);
});

const infer = document.querySelector('#infer');
const evidence = document.querySelector('#evidence');
const column = document.querySelector('#column');
const schema = document.querySelector('#schema');
// Regra didática isolada. Não acessa um banco nem executa o motor do TCC.
function compareFields() {
  const field = schema.querySelector('.key').firstChild.textContent.trim();
  const table = schema.querySelector(':scope > div:last-child strong').textContent;
  const idType = schema.querySelector(':scope > div:last-child b').textContent;
  const compatible = field === table.replace(/s$/, '') + '_id' && column.value === idType;
  schema.classList.toggle('conflict', !compatible);
  evidence.textContent = compatible
    ? 'Relação provável. O nome cliente_id aponta para clientes, os tipos coincidem e clientes.id é chave primária. Ainda é preciso confirmar a relação.'
    : 'Tipos incompatíveis. Apesar do nome, uma data não corresponde ao identificador inteiro de clientes. A simulação descarta essa relação.';
}
column.onchange = () => {
  document.querySelector('#type').textContent = column.value;
  if (!evidence.hidden) compareFields();
};
infer.onclick = () => {
  evidence.hidden = !evidence.hidden;
  infer.setAttribute('aria-expanded', String(!evidence.hidden));
  if (evidence.hidden) schema.classList.remove('conflict');
  infer.firstChild.textContent = evidence.hidden ? 'Inferir relação ' : 'Ocultar análise ';
  if (!evidence.hidden) {
    compareFields();
    evidence.scrollIntoView({ block: 'nearest' });
  }
};

// O áudio é sintetizado localmente, apenas depois do primeiro clique.
const sound = document.querySelector('#sound');
const AudioEngine = window.AudioContext || window.webkitAudioContext;
const chords = [
  [73.42, 110, 146.83, 174.61, 220, 329.63],
  [87.31, 130.81, 174.61, 220, 261.63, 392],
  [98, 146.83, 196.4, 246.94, 293.66, 440],
  [82.41, 123.47, 165.12, 196, 246.94, 329.63],
  [65.41, 98, 130.81, 164.81, 196, 293.66],
  [110, 164.81, 220.3, 261.63, 329.63, 493.88],
  [92.5, 138.59, 185, 233.08, 277.18, 415.3],
  [82.41, 123.47, 165.12, 196, 246.94, 369.99],
];
let audio, volume, voices, suspendTimer;
let enabled = false;
function createAudio() {
  audio = new AudioEngine();
  volume = audio.createGain();
  volume.gain.value = 0;
  volume.connect(audio.destination);
  voices = chords[0].map((freq, i) => {
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    const lfo = audio.createOscillator();
    const depth = audio.createGain();
    oscillator.frequency.value = freq;
    gain.gain.value = 0.08 / (1 + i * 0.56);
    lfo.frequency.value = 0.041 + i * 0.017;
    depth.gain.value = gain.gain.value * 0.74;
    lfo.connect(depth).connect(gain.gain);
    oscillator.connect(gain).connect(volume);
    oscillator.start();
    lfo.start();
    return oscillator;
  });
}
function tune() {
  if (!audio) return;
  const chord = chords[document.querySelector('.hero').dataset.world || 0];
  voices.forEach((voice, i) => voice.frequency.setTargetAtTime(chord[i], audio.currentTime, 0.28));
}
function updateSound() {
  if (!audio) return;
  clearTimeout(suspendTimer);
  const active = enabled && !document.hidden;
  if (active) audio.resume();
  volume.gain.setTargetAtTime(active ? 0.7 : 0, audio.currentTime, active ? 0.45 : 0.08);
  if (!active) suspendTimer = setTimeout(() => audio.suspend(), 560);
}
sound.hidden = !AudioEngine;
sound.onclick = () => {
  if (!audio) createAudio();
  enabled = !enabled;
  tune();
  updateSound();
  sound.setAttribute('aria-pressed', String(enabled));
  document.querySelector('#sound-label').textContent = enabled ? 'Som ligado' : 'Som desligado';
};
document.addEventListener('visibilitychange', updateSound);
new MutationObserver(tune).observe(document.querySelector('.hero'), {
  attributes: true,
  attributeFilter: ['data-world'],
});

// Filtro dos projetos. Botões sem nenhum projeto ficam escondidos.
const filterGroup = document.querySelector('.filters');
const filters = filterGroup.querySelectorAll('button');
filterGroup.hidden = false;
const cards = document.querySelectorAll('.cards .card');
filters.forEach((btn) => {
  const f = btn.dataset.filter;
  btn.hidden = f !== 'todos' && ![...cards].some((c) => c.dataset.status === f);
  btn.onclick = () => {
    filters.forEach((b) => {
      b.classList.toggle('on', b === btn);
      b.setAttribute('aria-pressed', String(b === btn));
    });
    cards.forEach((c) => {
      c.hidden = f !== 'todos' && c.dataset.status !== f;
    });
  };
});

// Simulação do Schema Inspector numa janela.
const demo = document.querySelector('#demo');
document.querySelectorAll('[data-open="demo"]').forEach((b) => (b.onclick = () => demo.showModal()));
demo.querySelector('[data-close]').onclick = () => demo.close();
demo.addEventListener('click', (e) => {
  if (e.target === demo) demo.close();
});

// Um link direto do perfil abre a simulação sobre a área de projetos.
const demoTrigger = document.querySelector('[data-open="demo"]');
function followProject() {
  if (location.hash !== '#demo') {
    if (demo.open) demo.close();
    return;
  }
  if (demoTrigger.closest('article').hidden) filters[0].click();
  demoTrigger.scrollIntoView({ behavior: 'instant', block: 'center' });
  if (!demo.open) demo.showModal();
}
demo.addEventListener('close', () => {
  if (location.hash === '#demo') {
    history.replaceState(null, '', '#projetos');
    demoTrigger.focus({ preventScroll: true });
  }
});
window.addEventListener('hashchange', followProject);
followProject();
