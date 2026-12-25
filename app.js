const KEY = 'campuspulse-v1';
const UKEY = 'campuspulse-users';
const demo = (id, login, name, role) => ({ id, login, name, role, pass: '', card: '', status: 'approved' });
let USERS;
try { USERS = JSON.parse(localStorage.getItem(UKEY)); } catch (e) {}
if (!Array.isArray(USERS)) USERS = [
  demo('s1', 'STU001', 'Aman', 'Student'), demo('f1', 'FAC001', 'Prof. Neha', 'Faculty'),
  demo('v1', 'SUP001', 'Mr. Verma', 'Supervisor'), demo('w1', 'WRK001', 'Ramesh', 'Worker'),
  demo('w2', 'WRK002', 'Sunita', 'Worker'), demo('a1', 'ADMIN', 'Admin Office', 'Admin'),
];
const saveUsers = () => { try { localStorage.setItem(UKEY, JSON.stringify(USERS)); return true; } catch (e) { alert('Storage is full.'); return false; } };
async function hash(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((x) => x.toString(16).padStart(2, '0')).join('');
}
const SKEY = 'campuspulse-settings';
let config = { name: 'CampusPulse', accent: '#ffb627', cats: ['Electrical', 'Water', 'Cleanliness', 'Furniture', 'Internet'], sla: { High: 24, Medium: 48, Low: 96 } };
try { config = { ...config, ...JSON.parse(localStorage.getItem(SKEY)) }; } catch (e) {}
const ROLES = ['Student', 'Faculty', 'Worker', 'Supervisor', 'Admin'];
function applyConfig() {
  document.title = config.name;
  document.querySelector('h1').textContent = config.name;
  document.documentElement.style.setProperty('--accent', config.accent);
}
const HOUR = 3600000;
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const nameOf = (id) => esc(USERS.find((u) => u.id === id)?.name || '-');

function sample() {
  const make = (id, title, category, location, priority, status, ago, worker, reporter = 's1') => ({
    id, title, category, location, priority, status, reporter, worker,
    created: Date.now() - ago * HOUR,
    closed: status === 'Verified' ? Date.now() - (ago - 20) * HOUR : null,
    photo: '', reopened: 0,
    log: [{ at: Date.now() - ago * HOUR, text: 'Reported by ' + nameOf(reporter) }],
  });
  return [
    make(101, 'Fan not working', 'Electrical', 'Block A, Room 12', 'Medium', 'Reported', 5, ''),
    make(102, 'Water cooler leaking', 'Water', 'Library', 'High', 'Assigned', 30, 'w1', 'f1'),
    make(103, 'Broken bench', 'Furniture', 'Block B, Room 4', 'Low', 'In progress', 50, 'w2'),
    make(104, 'Wi-Fi down', 'Internet', 'Computer Lab', 'High', 'Resolved', 20, 'w1'),
    make(105, 'Garbage not collected', 'Cleanliness', 'Canteen', 'Medium', 'Verified', 80, 'w2'),
  ];
}

let tickets;
try { tickets = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
if (!Array.isArray(tickets)) tickets = sample();
let me = null;
try { me = USERS.find((u) => u.id === sessionStorage.getItem('cp-me') && u.status === 'approved') || null; } catch (e) {}
let tab = 'Tickets';

const save = () => { try { localStorage.setItem(KEY, JSON.stringify(tickets)); } catch (e) { alert('Storage is full. Use a smaller photo.'); } };
const isLate = (t) => t.status !== 'Verified' && Date.now() - t.created > config.sla[t.priority] * HOUR;

function visible() {
  if (me.role === 'Student' || me.role === 'Faculty') return tickets.filter((t) => t.reporter === me.id);
  if (me.role === 'Worker') return tickets.filter((t) => t.worker === me.id);
  return tickets;
}

function update(t, status, text) {
  t.status = status;
  t.log.push({ at: Date.now(), text: `${text} (${me.name})` });
  save();
  render();
}

function actions(t) {
  if (me.role === 'Supervisor' && ['Reported', 'Assigned', 'Reopened'].includes(t.status)) {
    const workers = USERS.filter((u) => u.role === 'Worker' && u.status === 'approved').map((u) => `<option value="${u.id}">${esc(u.name)}</option>`).join('');
    const levels = Object.keys(config.sla).map((p) => `<option ${p === t.priority ? 'selected' : ''}>${p}</option>`).join('');
    return `<div class="row"><select id="w${t.id}">${workers}</select><select id="p${t.id}">${levels}</select><button data-act="assign" data-id="${t.id}">Assign task</button></div>`;
  }
  if (me.role === 'Worker' && ['Assigned', 'Reopened'].includes(t.status)) return `<button data-act="start" data-id="${t.id}">Start work</button>`;
  if (me.role === 'Worker' && t.status === 'In progress')
    return `<div class="row"><input id="n${t.id}" placeholder="What did you fix?"><label>Proof photo <input id="f${t.id}" type="file" accept="image/*"></label><button data-act="resolve" data-id="${t.id}">Mark resolved</button></div>`;
  if (t.reporter === me.id && t.status === 'Resolved')
    return `<div class="row"><button data-act="verify" data-id="${t.id}">Yes, it is fixed</button><button data-act="reopen" data-id="${t.id}">Not fixed, reopen</button></div>`;
  return '';
}

function card(t) {
  return `<article class="card"><h3>#${t.id} ${esc(t.title)}</h3>
  <p><span class="tag">${t.status}</span> ${isLate(t) ? '<span class="tag late">Overdue</span>' : ''}<br>
  ${esc(t.category)}, ${esc(t.location)}. Priority: ${t.priority}. Worker: ${nameOf(t.worker)}</p>
  ${t.photo ? `<img src="${esc(t.photo)}" alt="Proof of work">` : ''}
  <details><summary>History</summary>${t.log.map((l) => `<div>${new Date(l.at).toLocaleString()}: ${esc(l.text)}</div>`).join('')}</details>
  ${actions(t)}
  ${me.role === 'Admin' || (t.reporter === me.id && t.status === 'Reported') ? `<p class="row"><button data-act="edit" data-id="${t.id}">Edit</button><button data-act="delete" data-id="${t.id}">Delete</button></p>` : ''}</article>`;
}

function reportForm() {
  return `<form class="card" id="report"><h2>Report a problem</h2>
  <input name="title" placeholder="Problem" required>
  <select name="category">${config.cats.map((c) => `<option>${esc(c)}</option>`).join('')}</select>
  <input name="location" placeholder="Building and room" required>
  <button>Submit report</button></form>`;
}

function bars(title, key) {
  const count = {};
  tickets.forEach((t) => { count[t[key]] = (count[t[key]] || 0) + 1; });
  return `<div class="card"><h3>${title}</h3>${Object.entries(count).sort((a, b) => b[1] - a[1])
    .map(([k, v]) => `<div>${esc(k)}: ${v}<meter max="${tickets.length}" value="${v}"></meter></div>`).join('')}</div>`;
}

function analytics() {
  const done = tickets.filter((t) => t.status === 'Verified');
  const avg = done.length ? Math.round(done.reduce((s, t) => s + (t.closed - t.created) / HOUR, 0) / done.length) : 0;
  const stats = [
    ['Total reports', tickets.length],
    ['Verified resolved', done.length],
    ['Overdue', tickets.filter(isLate).length],
    ['Avg hours to verify', avg],
    ['Times reopened', tickets.reduce((s, t) => s + t.reopened, 0)],
  ];
  return `<div class="stats">${stats.map(([k, v]) => `<div class="card">${k}<b>${v}</b></div>`).join('')}</div>`
    + bars('By status', 'status') + bars('By category', 'category') + bars('By location', 'location');
}

function loginPage() {
  return `<div class="auth"><form class="card" id="login"><h2>Log in</h2>
  <input name="login" placeholder="College / staff ID number" required>
  <input name="password" type="password" placeholder="Password" required>
  <button class="primary">Log in</button>
  <small>Demo: STU001, FAC001, SUP001, WRK001 or ADMIN, password demo123</small></form>
  <form class="card" id="register"><h2>New registration</h2>
  <select name="role"><option>Student</option><option>Faculty</option><option>Worker</option><option>Supervisor</option></select>
  <input name="name" placeholder="Full name" required maxlength="40">
  <input name="login" placeholder="ID number on your card" required maxlength="20">
  <input name="password" type="password" placeholder="Password (6+ characters)" minlength="6" required>
  <label>Photo of ID card <input name="card" type="file" accept="image/*" required></label>
  <button>Send for approval</button></form></div>`;
}

function requests() {
  return USERS.filter((u) => u.status === 'pending').map((u) => `<article class="card"><h3>${esc(u.name)}</h3>
  <p>${u.role}, ID ${esc(u.login)}</p><img src="${esc(u.card)}" alt="ID card">
  <div class="row"><button data-user="${u.id}" data-status="approved">Approve</button><button data-user="${u.id}" data-status="rejected">Reject</button></div></article>`).join('') || '<p>No pending ID requests.</p>';
}

function usersPage() {
  return `<form class="card" id="adduser"><h2>Add user</h2>
  <input name="name" placeholder="Full name" required><input name="login" placeholder="ID number" required>
  <input name="password" placeholder="Password (6+ characters)" minlength="6" required>
  <select name="role">${ROLES.map((r) => `<option>${r}</option>`).join('')}</select><button class="primary">Add user</button></form>`
  + USERS.map((u) => `<article class="card"><h3>${esc(u.name)}</h3><p>${esc(u.login)}, ${u.role}, ${u.status}</p>
  ${u.id === me.id ? '<small>This is you</small>' : `<div class="row"><select data-role="${u.id}">${ROLES.map((r) => `<option ${r === u.role ? 'selected' : ''}>${r}</option>`).join('')}</select>
  <button data-manage="rename" data-uid="${u.id}">Rename</button><button data-manage="password" data-uid="${u.id}">Reset password</button><button data-manage="remove" data-uid="${u.id}">Delete</button></div>`}</article>`).join('');
}

function settingsPage() {
  return `<form class="card" id="settings"><h2>Customise app</h2>
  <label>App name <input name="name" value="${esc(config.name)}" required></label>
  <label>Theme colour <input name="accent" type="color" value="${esc(config.accent)}"></label>
  <label>Categories (comma separated) <textarea name="cats" required>${esc(config.cats.join(', '))}</textarea></label>
  ${Object.entries(config.sla).map(([p, h]) => `<label>${p} priority time limit (hours) <input name="${p}" type="number" min="1" value="${h}" required></label>`).join('')}
  <button class="primary">Save settings</button></form>`;
}

// put a worker's unfinished tasks back in the queue
function release(uid) {
  tickets.forEach((t) => { if (t.worker === uid && !['Resolved', 'Verified'].includes(t.status)) { t.worker = ''; t.status = 'Reported'; } });
  save();
}

function render() {
  applyConfig();
  if (!me) { $('who').innerHTML = ''; $('nav').innerHTML = ''; $('view').innerHTML = loginPage(); return; }
  $('who').innerHTML = `${esc(me.name)} (${me.role}) <button data-act="logout">Log out</button>`;
  const reporter = ['Student', 'Faculty'].includes(me.role);
  const tabs = ['Tickets'];
  if (reporter || me.role === 'Admin') tabs.push('Report');
  if (['Supervisor', 'Admin'].includes(me.role)) tabs.push('Analytics');
  if (me.role === 'Admin') tabs.push('ID requests', 'Users', 'Settings');
  if (!tabs.includes(tab)) tab = 'Tickets';
  $('nav').innerHTML = tabs.map((x) => `<button data-tab="${x}" class="${x === tab ? 'on' : ''}">${x}</button>`).join('')
    + (me.role === 'Admin' ? '<button data-act="reset">Reset demo data</button>' : '');
  if (tab === 'Report') $('view').innerHTML = reportForm();
  else if (tab === 'ID requests') $('view').innerHTML = requests();
  else if (tab === 'Users') $('view').innerHTML = usersPage();
  else if (tab === 'Settings') $('view').innerHTML = settingsPage();
  else if (tab === 'Analytics') $('view').innerHTML = analytics();
  else $('view').innerHTML = `<h2>${me.role} view</h2>` + (visible().map(card).join('') || '<p>No tickets here yet.</p>');
}

// Shrink photo so it fits in browser storage
function shrink(file) {
  return new Promise((done, fail) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      const k = Math.min(1, 640 / img.width);
      c.width = img.width * k; c.height = img.height * k;
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      done(c.toDataURL('image/jpeg', 0.6));
    };
    img.onerror = fail;
    img.src = URL.createObjectURL(file);
  });
}

document.addEventListener('click', async (e) => {
  const { tab: nextTab, act, id } = e.target.dataset;
  if (nextTab) { tab = nextTab; render(); return; }
  if (act === 'logout') { me = null; try { sessionStorage.removeItem('cp-me'); } catch (err) {} render(); return; }
  if (e.target.dataset.user && me?.role === 'Admin') {
    const u = USERS.find((x) => x.id === e.target.dataset.user);
    u.status = e.target.dataset.status;
    u.card = ''; // delete ID photo after the check
    saveUsers(); render(); return;
  }
  if (act === 'reset') { tickets = sample(); save(); render(); return; }
  const { manage, uid } = e.target.dataset;
  if (manage && me?.role === 'Admin') {
    const u = USERS.find((x) => x.id === uid);
    if (manage === 'rename') { const n = prompt('New name', u.name)?.trim(); if (!n) return; u.name = n; }
    if (manage === 'password') { const p = prompt('New password (6+ characters)'); if (!p || p.length < 6) return; u.pass = await hash(p); }
    if (manage === 'remove') { if (!confirm(`Delete ${u.name}?`)) return; release(uid); USERS = USERS.filter((x) => x !== u); }
    saveUsers(); render(); return;
  }
  const t = tickets.find((x) => x.id === Number(id));
  if (!t) return;
  if (act === 'delete') { if (confirm('Delete this report?')) { tickets = tickets.filter((x) => x !== t); save(); render(); } return; }
  if (act === 'edit') {
    const title = prompt('Problem', t.title)?.trim();
    const location = title && prompt('Location', t.location)?.trim();
    if (location) { t.title = title; t.location = location; update(t, t.status, 'Details edited'); }
    return;
  }
  if (act === 'assign') {
    t.worker = $('w' + id).value;
    t.priority = $('p' + id).value;
    update(t, 'Assigned', 'Assigned to ' + nameOf(t.worker));
  } else if (act === 'start') update(t, 'In progress', 'Work started');
  else if (act === 'resolve') {
    const note = $('n' + id).value.trim();
    const file = $('f' + id).files[0];
    if (!note || !file) return alert('Add a note and a proof photo.');
    try { t.photo = await shrink(file); } catch (err) { return alert('Could not read this photo.'); }
    update(t, 'Resolved', 'Resolved: ' + note);
  } else if (act === 'verify') { t.closed = Date.now(); update(t, 'Verified', 'Fix verified'); }
  else if (act === 'reopen') { t.reopened++; update(t, 'Reopened', 'Reopened, not fixed'); }
});

async function auth(form) {
  const d = Object.fromEntries(new FormData(form));
  const login = d.login.trim().toUpperCase();
  const found = USERS.find((u) => u.login === login);
  const pass = await hash(d.password);
  if (form.id === 'login') {
    const ok = found && (found.pass ? found.pass === pass : d.password === 'demo123');
    if (!ok) return alert('Wrong ID or password.');
    if (found.status !== 'approved') return alert('Your ID card is ' + (found.status === 'pending' ? 'waiting for admin approval.' : 'rejected. Contact the admin.'));
    me = found; tab = 'Tickets';
    try { sessionStorage.setItem('cp-me', me.id); } catch (e) {}
    return render();
  }
  if (found) return alert('This ID number is already registered.');
  let card;
  try { card = await shrink(d.card); } catch (e) { return alert('Could not read this photo.'); }
  USERS.push({ id: 'u' + Date.now(), login, name: d.name.trim(), role: d.role, pass, card, status: 'pending' });
  if (!saveUsers()) return USERS.pop();
  alert('Registered. You can log in after the admin approves your ID card.');
  form.reset();
}

async function addUser(form) {
  if (me?.role !== 'Admin') return;
  const d = Object.fromEntries(new FormData(form));
  const login = d.login.trim().toUpperCase();
  if (USERS.some((u) => u.login === login)) return alert('This ID number already exists.');
  const pass = await hash(d.password);
  USERS.push({ id: 'u' + Date.now(), login, name: d.name.trim(), role: d.role, pass, card: '', status: 'approved' });
  saveUsers();
  render();
}

document.addEventListener('change', (e) => {
  const uid = e.target.dataset.role;
  if (!uid || me?.role !== 'Admin') return;
  const u = USERS.find((x) => x.id === uid);
  if (u.role === 'Worker') release(uid);
  u.role = e.target.value;
  saveUsers();
  render();
});

document.addEventListener('submit', (e) => {
  e.preventDefault();
  if (['login', 'register'].includes(e.target.id)) return auth(e.target);
  if (e.target.id === 'adduser') return addUser(e.target);
  if (e.target.id === 'settings') {
    const f = Object.fromEntries(new FormData(e.target));
    const cats = f.cats.split(',').map((c) => c.trim()).filter(Boolean);
    if (!cats.length) return alert('Add at least one category.');
    config = { name: f.name.trim() || 'CampusPulse', accent: f.accent, cats, sla: { High: Number(f.High), Medium: Number(f.Medium), Low: Number(f.Low) } };
    try { localStorage.setItem(SKEY, JSON.stringify(config)); } catch (err) {}
    render();
    return alert('Settings saved.');
  }
  const data = Object.fromEntries(new FormData(e.target));
  tickets.unshift({
    ...data, id: Math.max(100, ...tickets.map((t) => t.id)) + 1, priority: 'Medium', status: 'Reported',
    reporter: me.id, worker: '', created: Date.now(), closed: null, photo: '', reopened: 0,
    log: [{ at: Date.now(), text: 'Reported by ' + me.name }],
  });
  save();
  tab = 'Tickets';
  render();
});

render();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
