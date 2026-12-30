const app = document.getElementById('app');
const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
const a = {};
let step = 0;
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const img = (src, alt, size) => el('img', { src, alt, width: size, height: size });
const brand = () => el('header', {},
  img('uniquest-logo.png', '', 48), el('span', { className: 'brand', textContent: 'UniQuest' }),
  el('small', { textContent: 'by' }), img('cc-logo.png', 'Code Collective', 40));
fetch(API_URL + '/health').catch(() => {}); // wake the free Render server early

function show() {
  if (step === QUESTIONS.length) return finish();
  const q = QUESTIONS[step], picked = () => [].concat(a[q.k] || []);
  const next = el('button', { className: 'primary', textContent: step === QUESTIONS.length - 1 ? 'Send answers' : 'Next', onclick: () => { step++; show(); } });
  const other = el('input', { placeholder: 'Tell us more (optional)', ariaLabel: 'Other details', maxLength: 300, value: a[q.k + '_other'] || '', oninput: e => a[q.k + '_other'] = e.target.value });
  const buttons = q.o.map(v => el('button', { textContent: v, onclick: () => {
    a[q.k] = !q.multi ? v : picked().includes(v) ? picked().filter(x => x !== v) : [...picked(), v];
    paint();
  } }));
  function paint() {
    buttons.forEach(b => b.setAttribute('aria-pressed', picked().includes(b.textContent)));
    next.disabled = !picked().length;
    other.hidden = !picked().includes('Other');
    if (other.hidden) delete a[q.k + '_other'];
  }
  const back = el('button', { textContent: 'Back', disabled: !step, onclick: () => { step--; show(); } });
  const skip = el('button', { textContent: 'Skip', onclick: () => { delete a[q.k]; delete a[q.k + '_other']; step++; show(); } });
  app.replaceChildren(brand(), el('progress', { max: QUESTIONS.length, value: step }),
    el('small', { textContent: `Question ${step + 1} of ${QUESTIONS.length}` + (q.multi ? ', select all that apply' : '') }),
    el('h1', { textContent: q.t }), ...(q.hint ? [el('p', { textContent: q.hint })] : []),
    ...buttons, other, el('div', { className: 'row' }, back, skip), next);
  paint();
}

async function send() {
  const res = await fetch(API_URL + '/api/responses', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, ...a }) });
  if (!res.ok) throw new Error(res.status);
}

async function finish() {
  app.replaceChildren(brand(), el('p', { textContent: 'Saving your answers. This can take up to a minute.' }));
  try { await send(); }
  catch { return app.replaceChildren(brand(), el('p', { textContent: 'Could not save. Check your connection and try again.' }), el('button', { className: 'primary', textContent: 'Try again', onclick: finish })); }
  const input = el('input', { placeholder: 'Phone or email', ariaLabel: 'Phone or email', maxLength: 100 });
  const status = el('p', { role: 'status' });
  const join = el('button', { className: 'primary', textContent: 'Join the waitlist', onclick: async () => {
    a.waitlist = input.value.trim();
    if (!a.waitlist) return status.textContent = 'Enter a phone number or email.';
    join.disabled = true;
    try { await send(); join.textContent = status.textContent = "You're on the list"; }
    catch { join.disabled = false; status.textContent = 'Could not join. Try again.'; }
  } });
  app.replaceChildren(brand(), el('h1', { textContent: 'Thanks for your time' }),
    el('h2', { textContent: "What we're building" }),
    el('p', { textContent: 'UniQuest is a campus marketplace where you post small tasks and verified people do them for a fee. Money is locked until you confirm delivery.' }),
    el('p', { textContent: 'Want to try it first? This is optional. We only use your contact to tell you about UniQuest.' }),
    input, join, status);
}
show();
