const app = document.getElementById('app');
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const COLS = ['created_at','q1','q1_other','q2','q3','q3_other','q4','q5','q6','waitlist'];

function login(msg = '') {
  const pw = el('input', { type: 'password', placeholder: 'Admin password', ariaLabel: 'Admin password' });
  const toggle = el('button', {
    className: 'password-toggle', type: 'button', textContent: '👁',
    title: 'Show password', ariaLabel: 'Show password', 'aria-pressed': 'false',
    onclick: () => {
      const visible = pw.type === 'password';
      pw.type = visible ? 'text' : 'password';
      toggle.title = toggle.ariaLabel = visible ? 'Hide password' : 'Show password';
      toggle.setAttribute('aria-pressed', visible);
      pw.focus();
    }
  });
  const go = () => load(pw.value);
  pw.onkeydown = e => e.key === 'Enter' && go();
  app.replaceChildren(el('header', {}, el('img', { src: 'uniquest-logo.png', alt: '', width: 48, height: 48 }), el('h1', { textContent: 'UniQuest research' }),
    el('img', { src: 'cc-logo.png', alt: 'Code Collective', width: 40, height: 40 })),
    el('div', { className: 'password-field' }, pw, toggle),
    el('button', { className: 'primary', textContent: 'Log in', onclick: go }), el('p', { textContent: msg }));
}

async function load(pw) {
  app.replaceChildren(el('p', { textContent: 'Loading responses…' }));
  let res, data;
  try {
    res = await fetch(API_URL + '/api/admin/responses', { headers: { 'x-admin-password': pw } });
    if (res.status === 401) return login('Wrong password. Try again.');
    if (!res.ok) throw new Error();
    ({ data } = await res.json());
  } catch { return login('Could not reach the server. Wait a minute and try again.'); }
  const charts = QUESTIONS.flatMap(q => [el('h2', { textContent: q.t }), ...q.o.map(o => {
    const n = data.filter(r => q.multi ? (r[q.k] || '').split(', ').includes(o) : r[q.k] === o).length;
    return el('div', {}, `${o}: ${n}`, el('meter', { max: data.length || 1, value: n }));
  })]);
  const row = (tag, cells) => el('tr', {}, ...cells.map(c => el(tag, { textContent: c ?? '' })));
  app.replaceChildren(el('h1', { textContent: `${data.length} responses, ${data.filter(r => r.waitlist).length} on the waitlist` }),
    el('div', { className: 'row' }, el('button', { textContent: 'Refresh', onclick: () => load(pw) }), el('button', { className: 'primary', textContent: 'Export CSV', onclick: () => csv(data) })),
    ...charts, el('div', { className: 'scroll' }, el('table', {}, row('th', COLS), ...data.map(r => row('td', COLS.map(c => r[c]))))));
}

function csv(data) {
  // Prefix formula characters so spreadsheets don't execute typed input
  const cell = v => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
  const text = [COLS.join(','), ...data.map(r => COLS.map(c => cell(r[c])).join(','))].join('\n');
  el('a', { href: URL.createObjectURL(new Blob(['\ufeff' + text], { type: 'text/csv' })), download: 'uniquest-responses.csv' }).click();
}
login();
