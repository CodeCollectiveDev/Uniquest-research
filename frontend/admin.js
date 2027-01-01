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
  pw.onkeydown = e => { if (e.key === 'Enter') go(); };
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
  const colors = ['#1E3A5F', '#F5A623', '#21864B', '#D95D39', '#607D8B'];
  const charts = QUESTIONS.map(q => {
    const counts = q.o.map(option => data.filter(response =>
      q.multi ? (response[q.k] || '').split(', ').includes(option) : response[q.k] === option).length);
    const total = counts.reduce((sum, count) => sum + count, 0);
    let position = 0;
    const slices = counts.map((count, index) => {
      const start = position;
      position += total ? count / total * 100 : 0;
      return `${colors[index % colors.length]} ${start}% ${position}%`;
    });
    const pie = el('div', {
      className: `pie-chart${total ? '' : ' pie-empty'}`,
      role: 'img'
    });
    pie.setAttribute('aria-label', `${q.t}: ${total ? q.o.map((option, index) => `${option}, ${counts[index]} (${Math.round(counts[index] / total * 100)} percent)`).join('; ') : 'no responses'}`);
    if (total) pie.style.background = `conic-gradient(${slices.join(',')})`;
    const legend = el('ul', { className: 'chart-legend' }, ...q.o.map((option, index) => {
      const count = counts[index], percent = total ? Math.round(count / total * 100) : 0;
      const swatch = el('span', { className: 'chart-swatch' });
      swatch.style.backgroundColor = colors[index % colors.length];
      return el('li', { className: 'chart-legend-item' },
        el('div', { className: 'legend-label' }, swatch,
          el('span', { textContent: option }), el('strong', { textContent: `${count} · ${percent}%` })),
        el('meter', { max: total || 1, value: count, 'aria-label': `${option}: ${count} responses` }));
    }));
    return el('section', { className: 'answer-chart' },
      el('h2', { textContent: q.t }),
      el('div', { className: 'chart-content' }, pie, legend),
      el('small', { textContent: total ? `Percentages show share of ${q.multi ? 'selections' : 'answers'} (${total} total)` : 'No responses yet' }));
  });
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
