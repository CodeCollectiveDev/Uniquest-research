const app = document.getElementById('app');
const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
const a = {};
let step = 0;
let screenTransition = 0;
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const img = (src, alt, size) => el('img', { src, alt, width: size, height: size });
const brand = () => el('header', {},
  img('uniquest-logo.png', '', 48), el('span', { className: 'brand', textContent: 'UniQuest' }),
  el('small', { textContent: 'by' }), img('cc-logo.png', 'Code Collective', 40));
fetch(API_URL + '/health').catch(() => {}); // wake the free Render server early

function updateProgress(progress, currentScreen) {
  const value = Math.min(QUESTIONS.length, Math.max(0, currentScreen));
  progress.setAttribute('aria-valuenow', value);
  progress.querySelector('.progress-fill').style.width = `${value / QUESTIONS.length * 100}%`;
}

function makeProgress(currentScreen) {
  const progress = el('div', {
    className: 'progress', role: 'progressbar', 'aria-label': 'Survey progress',
    'aria-valuemin': 0, 'aria-valuemax': QUESTIONS.length
  }, el('span', { className: 'progress-fill' }));
  updateProgress(progress, currentScreen);
  return progress;
}

function showScreen(currentScreen, ...content) {
  const transition = ++screenTransition;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const screen = el('section', { className: 'screen', id: `screen-${currentScreen}` }, ...content);
  const current = app.querySelector('.screen');
  const progress = screen.querySelector('.progress');
  const progressFill = progress?.querySelector('.progress-fill');
  const progressTarget = Number(progress?.getAttribute('aria-valuenow'));
  if (progressFill && current && !reduceMotion) {
    const previousValue = Number(current.querySelector('.progress')?.getAttribute('aria-valuenow')) || 0;
    progressFill.style.width = `${previousValue / QUESTIONS.length * 100}%`;
  }
  const enter = () => {
    if (transition !== screenTransition) return;
    app.replaceChildren(brand(), screen);
    if (!reduceMotion) {
      if (progressFill) requestAnimationFrame(() => requestAnimationFrame(() => {
        progressFill.style.width = `${progressTarget / QUESTIONS.length * 100}%`;
      }));
      screen.querySelectorAll('.option').forEach((button, index) => {
        button.style.animationDelay = `${index * 50}ms`;
      });
      screen.classList.add('screen-enter');
      window.setTimeout(() => screen.classList.remove('screen-enter'), 250);
    }
  };
  if (!current || reduceMotion) return enter();
  current.setAttribute('inert', '');
  current.classList.add('screen-exit');
  window.setTimeout(enter, 150);
}

function bounce(button) {
  button.classList.remove('selection-bounce');
  void button.offsetWidth;
  button.classList.add('selection-bounce');
}

function show() {
  if (step === QUESTIONS.length + 1) return finish();
  if (step === 0) {
    return showScreen(0,
      el('span', { className: 'duration-badge', textContent: '2-minute survey' }),
      el('div', { className: 'intro-icon', textContent: '🧭', ariaHidden: 'true' }),
      el('h1', { textContent: 'Help us understand how you get things done on campus' }),
      el('p', { textContent: 'No sign-up. No spam. Just 6 quick questions. Takes about 2 minutes.' }),
      el('button', { className: 'btn primary', textContent: 'Start', onclick: () => { step = 1; show(); } }),
      el('small', { className: 'privacy-note', textContent: 'Your answers are anonymous unless you choose to join the waitlist at the end.' }));
  }
  const q = QUESTIONS[step - 1], picked = () => [].concat(a[q.k] || []);
  const next = el('button', { className: 'btn primary', textContent: step === QUESTIONS.length ? 'Send answers' : 'Next', onclick: () => { step++; show(); } });
  const other = el('input', { placeholder: 'Tell us more (optional)', ariaLabel: 'Other details', maxLength: 300, value: a[q.k + '_other'] || '', oninput: e => a[q.k + '_other'] = e.target.value });
  const buttons = q.o.map(v => el('button', { className: `btn option${q.k === 'q4' ? ' scale-option' : ''}`, textContent: v, onclick: e => {
    bounce(e.currentTarget);
    a[q.k] = !q.multi ? v : picked().includes(v) ? picked().filter(x => x !== v) : [...picked(), v];
    paint();
  } }));
  function paint() {
    buttons.forEach(b => b.setAttribute('aria-pressed', picked().includes(b.textContent)));
    next.disabled = !picked().length;
    other.hidden = !picked().includes('Other');
    if (other.hidden) delete a[q.k + '_other'];
  }
  const back = el('button', { className: 'btn', textContent: 'Back', onclick: () => { step--; show(); } });
  const skip = el('button', { className: 'btn', textContent: 'Skip', onclick: () => { delete a[q.k]; delete a[q.k + '_other']; step++; show(); } });
  const progress = makeProgress(step);
  showScreen(step, progress,
    el('small', { textContent: `Question ${step} of ${QUESTIONS.length}` + (q.multi ? ', select all that apply' : '') }),
    el('h1', { textContent: q.t }), ...(q.hint ? [el('p', { textContent: q.hint })] : []),
    ...(q.k === 'q4' ? [el('div', { className: 'scale-options' }, ...buttons)] : buttons),
    other, el('div', { className: 'row' }, back, skip), next);
  paint();
}

async function send() {
  const res = await fetch(API_URL + '/api/responses', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, ...a }) });
  if (!res.ok) throw new Error(res.status);
}

async function finish() {
  const progress = makeProgress(QUESTIONS.length + 1);
  showScreen(QUESTIONS.length + 1, progress, el('p', { textContent: 'Saving your answers. This can take up to a minute.' }));
  try { await send(); }
  catch { return showScreen(QUESTIONS.length + 1, progress, el('p', { textContent: 'Could not save. Check your connection and try again.' }), el('button', { className: 'btn primary', textContent: 'Try again', onclick: finish })); }
  const input = el('input', { placeholder: 'Phone or email', ariaLabel: 'Phone or email', maxLength: 100 });
  const status = el('p', { role: 'status' });
  const join = el('button', { className: 'btn primary', textContent: 'Join the waitlist', onclick: async () => {
    a.waitlist = input.value.trim();
    if (!a.waitlist) return status.textContent = 'Enter a phone number or email.';
    join.disabled = true;
    try { await send(); join.textContent = status.textContent = "You're on the list"; }
    catch { join.disabled = false; status.textContent = 'Could not join. Try again.'; }
  } });
  showScreen(QUESTIONS.length + 1, progress,
    el('div', { className: 'success-icon', textContent: '✓', ariaHidden: 'true' }),
    el('h1', { textContent: 'Thanks for your time' }),
    el('div', { className: 'reveal' },
      el('h2', { textContent: "What we're building" }),
      el('p', { textContent: 'UniQuest is a campus marketplace where you post small tasks and verified people do them for a fee. Money is locked until you confirm delivery.' })),
    el('div', { className: 'waitlist' },
      el('p', { textContent: 'Want to try it first? This is optional. We only use your contact to tell you about UniQuest.' }),
      input, join, status));
}
show();
