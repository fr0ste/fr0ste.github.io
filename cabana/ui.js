import { PERSON, CONTACT, INTRO, DIALOGUE, MISSIONS, SCHOOLS, STUDIES } from './content.js';

const $ = (sel, root = document) => root.querySelector(sel);
const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

export function glyph(type) {
  const paths = {
    rombo: '<path d="M11 2 20 11 11 20 2 11Z"/>',
    triangulo: '<path d="M11 3 20 19H2Z"/>',
    x: '<path d="M4 4 18 18M18 4 4 18"/>',
  };
  return `<svg class="glyph" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">${paths[type]}</svg>`;
}

// ---------- dialogue box with typewriter ----------

class Dialog {
  constructor(el) {
    this.el = el;
    this.speaker = $('.speaker', el);
    this.line = $('.line', el);
    this.cont = $('.continue', el);
    this.opts = $('.options', el);
    this.cont.addEventListener('click', () => this.advance());
    el.addEventListener('keydown', e => { if (e.key === 'Enter' && !this.opts.children.length) this.advance(); });
  }
  show({ speaker, lines, options, onOption }) {
    this.el.hidden = false;
    this.speaker.textContent = speaker;
    this.lines = lines;
    this.options = options;
    this.onOption = onOption;
    this.i = 0;
    this.render();
  }
  render() {
    this.opts.innerHTML = '';
    const text = this.lines[this.i];
    const last = this.i === this.lines.length - 1;
    this.cont.hidden = true;
    this.type(text, () => {
      if (!last) { this.cont.hidden = false; this.cont.focus(); return; }
      this.options.forEach((o, k) => {
        const li = document.createElement('li');
        const b = document.createElement('button');
        b.textContent = o.text;
        b.addEventListener('click', () => this.onOption(o));
        li.appendChild(b);
        this.opts.appendChild(li);
        if (k === 0) b.focus();
      });
    });
  }
  type(text, done) {
    clearInterval(this.timer);
    if (reduceMotion) { this.line.textContent = text; done(); return; }
    let n = 0;
    this.line.textContent = '';
    this.typing = () => { clearInterval(this.timer); this.line.textContent = text; this.typing = null; done(); };
    this.timer = setInterval(() => {
      n += 2;
      this.line.textContent = text.slice(0, n);
      if (n >= text.length) this.typing();
    }, 22);
  }
  advance() {
    if (this.typing) { this.typing(); return; }
    if (this.i < this.lines.length - 1) { this.i++; this.render(); }
  }
  hide() { clearInterval(this.timer); this.el.hidden = true; }
}

// ---------- panel contents ----------

function missionList() {
  return `
    <h2>Mesa de mapas</h2>
    <p class="lede">Estas son algunas de las misiones que ha cumplido. Elige un pergamino.</p>
    <ul class="missions">
      ${MISSIONS.map(m => `
        <li><button data-mission="${m.id}">
          ${glyph(m.glyph)}<span class="t">${esc(m.title)}</span>
          <span class="m">${esc(m.org)}, ${esc(m.when)}</span>
        </button></li>`).join('')}
    </ul>`;
}

function missionScroll(m) {
  return `
    <button class="back" data-back>Volver a la mesa</button>
    <h2>${esc(m.title)}</h2>
    <p class="scroll-meta">${esc(m.org)}, ${esc(m.when)}</p>
    <dl class="scroll">
      <dt>El reto</dt><dd>${esc(m.challenge)}</dd>
      <dt>La solución</dt><dd>${esc(m.solution)}</dd>
      <dt>El resultado</dt><dd>${esc(m.result)}</dd>
      <dt>Herramientas</dt><dd><ul class="stack">${m.stack.map(s => `<li>${esc(s)}</li>`).join('')}</ul></dd>
    </dl>`;
}

function grimoire() {
  const studies = STUDIES.map(s => `
      <li><strong>${esc(s.title)}</strong><span>${esc(s.place)}</span><span>${esc(s.when)}</span></li>`).join('');
  const schools = SCHOOLS.map(s => `
      <section class="school">
        <h4><span class="rune" aria-hidden="true">${s.glyph}</span>${esc(s.name)}<small>${s.runes.length} runas</small></h4>
        <ul class="chips">${s.runes.map(r => `<li>${esc(r)}</li>`).join(' ')}</ul>
      </section>`).join('');
  return `
    <h2>Grimorio</h2>
    <p class="lede">Lo que ha estudiado y las runas que domina.</p>
    <h3>Pergaminos de estudio</h3>
    <ul class="studies">${studies}
    </ul>
    <h3>Runas por escuela</h3>
    ${schools}`;
}

function raven() {
  return `
    <h2>El cuervo</h2>
    <p class="lede">Lleva tu mensaje directo a Joel.</p>
    <ul class="links">
      <li><a href="mailto:${CONTACT.email}">${CONTACT.email}</a><button class="copy" data-copy>Copiar correo</button></li>
      <li><a href="${CONTACT.linkedin}" target="_blank" rel="noopener">LinkedIn</a></li>
      <li><a href="${CONTACT.github}" target="_blank" rel="noopener">GitHub</a></li>
    </ul>
    <h3>Escribir una carta</h3>
    <form class="letter">
      <label for="f-name">Tu nombre</label>
      <input id="f-name" name="name" autocomplete="name" required />
      <label for="f-msg">Mensaje</label>
      <textarea id="f-msg" name="msg" required></textarea>
      <button class="seal" type="submit">Sellar y enviar</button>
      <p class="note">Se abrirá tu programa de correo con la carta lista.</p>
    </form>`;
}

function fastTravel() {
  const skills = SCHOOLS.map(s => `<dt>${esc(s.name)}</dt><dd>${s.runes.map(esc).join(', ')}</dd>`).join('');
  return `
    <div class="wrap">
      <h1>${esc(PERSON.name)}</h1>
      <p class="role">${esc(PERSON.role)}</p>
      <p class="summary">${esc(PERSON.summary)}</p>
      <h2>Misiones</h2>
      <p class="note-travel">Algunas de las misiones que ha cumplido.</p>
      ${MISSIONS.map(m => `
        <article class="row">${glyph(m.glyph)}
          <h3>${esc(m.title)}</h3>
          <p class="meta">${esc(m.org)}, ${esc(m.when)}</p>
          <p>${esc(m.challenge)} ${esc(m.result)}</p>
        </article>`).join('')}
      <h2>Habilidades</h2>
      <dl class="skills">${skills}</dl>
      <h2>Estudios</h2>
      <ul class="studies">${STUDIES.map(s => `<li>${esc(s.title)}<span>${esc(s.place)}, ${esc(s.when)}</span></li>`).join('')}</ul>
      <h2>Contacto</h2>
      <ul class="links">
        <li><a href="mailto:${CONTACT.email}">${CONTACT.email}</a></li>
        <li><a href="${CONTACT.linkedin}" target="_blank" rel="noopener">LinkedIn</a></li>
        <li><a href="${CONTACT.github}" target="_blank" rel="noopener">GitHub</a></li>
      </ul>
      <button class="again" data-again>Volver a ver la tormenta</button>
      <p class="credits">Sonidos de <a href="https://freesound.org" target="_blank" rel="noopener">Freesound</a>:
        «heavy book open 2» de <a href="https://freesound.org/s/849818/" target="_blank" rel="noopener">frostnox</a> (CC BY 4.0).
        El resto, de dominio público (CC0).</p>
    </div>`;
}

// ---------- intro: storm with snow, parallax and the follow-the-light transition ----------

function startSnow(canvas) {
  const ctx = canvas.getContext('2d');
  let w, h, flakes;
  const resize = () => {
    const dpr = Math.min(devicePixelRatio, 2);
    w = canvas.width = innerWidth * dpr;
    h = canvas.height = innerHeight * dpr;
    const n = Math.round((innerWidth * innerHeight) / 4200);
    flakes = Array.from({ length: n }, () => ({ x: Math.random() * w, y: Math.random() * h, z: Math.random() }));
  };
  resize();
  addEventListener('resize', resize);
  let t = 0, running = true, boost = 1;
  (function tick() {
    if (!running) return;
    t += 0.016;
    const wind = (2.2 + 1.6 * Math.sin(t * 0.5) + 0.8 * Math.sin(t * 1.7)) * boost;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#dfe9f5';
    for (const f of flakes) {
      const s = 0.6 + f.z * 2.4;
      f.x += wind * s * 0.9;
      f.y += (1.2 + f.z * 2.6) * boost;
      if (f.x > w) f.x -= w;
      if (f.y > h) { f.y = -4; f.x = Math.random() * w; }
      ctx.globalAlpha = 0.25 + f.z * 0.6;
      ctx.fillRect(f.x, f.y, s * 1.6, s);
    }
    requestAnimationFrame(tick);
  })();
  return { stop: () => { running = false; }, gust: () => { boost = 2.6; } };
}

// ---------- public API ----------

export function initUI({ focus, unfocus, onIntroDone = () => {}, onMission = () => {}, useIntro = true, beforeOpen = () => {}, onClose = () => {} }) {
  const label = $('#label');
  const hint = $('#hint');
  const panel = $('#panel');
  const panelBody = $('.body', panel);
  const travel = $('#travel');
  const dialog = new Dialog($('#dialog'));
  let busy = false;

  function closeAll() {
    dialog.hide();
    panel.classList.remove('open');
    document.body.classList.remove('panel-open');
    onMission(null);
    busy = false;
    unfocus();
    onClose();
  }

  // Free-form line from any speaker (the world uses it for the guide in the storm).
  function say({ speaker, lines, options = [], onOption }) {
    busy = true;
    hint.classList.add('hidden');
    dialog.show({ speaker, lines, options, onOption: o => { dialog.hide(); busy = false; onOption?.(o); } });
  }

  function openPanel(html, wire) {
    panelBody.innerHTML = html;
    panel.classList.add('open');
    document.body.classList.add('panel-open');
    wire?.(panelBody);
    $('.close', panel).focus({ preventScroll: true });
  }

  function showMesa(missionId) {
    const mission = MISSIONS.find(m => m.id === missionId);
    onMission(mission?.id);
    if (mission) {
      openPanel(missionScroll(mission), body => $('[data-back]', body).addEventListener('click', () => showMesa()));
    } else {
      openPanel(missionList(), body => body.querySelectorAll('[data-mission]').forEach(b =>
        b.addEventListener('click', () => showMesa(b.dataset.mission))));
    }
  }

  function showVentana() {
    openPanel(raven(), body => {
      $('[data-copy]', body).addEventListener('click', async e => {
        try { await navigator.clipboard.writeText(CONTACT.email); e.target.textContent = 'Correo copiado'; }
        catch { e.target.textContent = 'Cópialo a mano'; }
      });
      $('form', body).addEventListener('submit', e => {
        e.preventDefault();
        const f = new FormData(e.target);
        const subject = encodeURIComponent(`Mensaje desde la cabaña, de ${f.get('name')}`);
        const text = encodeURIComponent(f.get('msg'));
        location.href = `mailto:${CONTACT.email}?subject=${subject}&body=${text}`;
      });
    });
  }

  function talk(nodeId) {
    const node = DIALOGUE[nodeId];
    dialog.show({
      speaker: 'El Mago',
      lines: node.lines,
      options: node.options,
      onOption: o => {
        if (o.next) talk(o.next);
        else if (o.close) closeAll();
        else if (o.focus) { dialog.hide(); open(o.focus); }
      },
    });
  }

  function open(id, opts = {}) {
    beforeOpen(id);
    busy = true;
    hint.classList.add('hidden');
    label.style.opacity = 0;
    dialog.hide();
    panel.classList.remove('open');
    focus(id);
    if (id === 'mago') talk(opts.node ?? 'start');
    else if (id === 'mesa') showMesa(opts.mission);
    else if (id === 'grimorio') openPanel(grimoire());
    else if (id === 'ventana') showVentana();
  }

  $('.close', panel).addEventListener('click', closeAll);
  addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (travel.classList.contains('open')) closeTravel();
    else if (busy) closeAll();
  });

  // Fast travel.
  travel.innerHTML = `<button class="close">Volver a la cabaña</button>${fastTravel()}`;
  const openTravel = () => { travel.classList.add('open'); $('.close', travel).focus(); };
  const closeTravel = () => { travel.classList.remove('open'); $('#travel-btn').focus(); };
  $('#travel-btn').addEventListener('click', openTravel);
  $('.close', travel).addEventListener('click', closeTravel);
  $('[data-again]', travel).addEventListener('click', () => { localStorage.removeItem('fr0ste-visto'); location.reload(); });

  // Keyboard access to the four objects.
  document.querySelectorAll('#objects-nav [data-open]').forEach(b => b.addEventListener('click', () => open(b.dataset.open)));

  // Intro (the still-image storm; the walkable world has its own).
  const intro = $('#intro');
  if (!useIntro) return api(() => busy);
  const params = new URLSearchParams(location.search);
  if (params.has('viaje')) openTravel();
  const skipIntro = params.has('sinintro') || localStorage.getItem('fr0ste-visto');
  function enterCabin(animated) {
    localStorage.setItem('fr0ste-visto', '1');
    const finish = () => {
      intro.classList.add('gone');
      snow?.stop();
      onIntroDone();
      setTimeout(() => open('mago'), animated ? 700 : 0);
    };
    if (!animated || reduceMotion) { intro.classList.add('skipped'); finish(); return; }
    snow?.gust();
    intro.classList.add('leaving');
    // Dive toward the lit window: ease-in zoom that darkens, then hand over to the cabin.
    const bg = $('.bg', intro), shade = $('.vignette', intro);
    const t0 = performance.now(), dur = 1700;
    const step = now => {
      const k = Math.min(1, (now - t0) / dur), e = k * k * k;
      bg.style.transform = `scale(${1 + 2.2 * e})`;
      shade.style.background = `radial-gradient(ellipse at 50% 50%, rgba(4,7,13,${0.85 * e}) ${40 * (1 - e)}%, rgba(4,7,13,${0.75 + 0.25 * e}) 100%)`;
      if (k < 1) requestAnimationFrame(step); else finish();
    };
    requestAnimationFrame(step);
  }
  let snow = null;
  if (skipIntro) {
    intro.classList.add('gone', 'skipped');
    onIntroDone();
  } else {
    snow = startSnow($('canvas', intro));
    const bg = $('.bg', intro);
    addEventListener('pointermove', e => {
      if (intro.classList.contains('leaving')) return;
      const dx = (e.clientX / innerWidth - 0.5) * -14, dy = (e.clientY / innerHeight - 0.5) * -8;
      bg.style.transform = `translate(${dx}px, ${dy}px)`;
    });
    const introDialog = new Dialog($('.dialog', intro));
    introDialog.show({ speaker: INTRO.speaker, lines: [INTRO.text], options: [], onOption: () => {} });
    const follow = $('.follow', intro);
    follow.textContent = INTRO.action;
    follow.addEventListener('click', () => enterCabin(true));
    $('.skip', intro).addEventListener('click', () => enterCabin(false));
    setTimeout(() => follow.focus(), 1600);
  }

  return api(() => busy || !intro.classList.contains('gone'));

  function api(isBusy) {
    return {
      open,
      say,
      close: closeAll,
      openTravel,
      get busy() { return isBusy(); },
      get panelOpen() { return panel.classList.contains('open'); },
      hoverHint() { hint.classList.add('hidden'); },
    };
  }
}
