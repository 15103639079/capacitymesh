let locale = 'zh-CN';
try {
  locale = Intl.getCanonicalLocales(localStorage.getItem('quota-language') || 'zh-CN')[0];
  const theme = localStorage.getItem('capacitymesh:theme');
  if (theme === 'light' || theme === 'dark') document.documentElement.dataset.theme = theme;
} catch {}
const get = id => document.getElementById(id);
const status = get('status');
const exact = amount => `${Number(amount).toLocaleString(locale)} ACU`;
const compact = new Intl.NumberFormat(locale, {notation:'compact',maximumFractionDigits:2});
const format = amount => `${compact.format(Number(amount))} ACU`;

async function api(action = '', data, key) {
  const response = await fetch('/api/operations' + action, data ? {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'Idempotency-Key': key },
    body: JSON.stringify(data)
  } : {});
  const result = await response.json();
  if (!response.ok) throw new Error(result.error?.message || '操作失败，请重试');
  return result;
}

function list(id, rows, render) {
  const items = rows.map(row => {
    const item = document.createElement('li');
    render(item, row);
    return item;
  });
  get(id).replaceChildren(...items);
  if (!items.length) {
    const empty = document.createElement('li');
    empty.textContent = '暂无记录';
    get(id).append(empty);
  }
}

async function reviewCredentials() {
  const response = await fetch('/api/credentials/review');
  const result = await response.json();
  if (!response.ok) throw new Error(result.error?.message || '无法读取待审凭证');
  list('credential-review', result.credentials, (item, row) => {
    item.textContent = `${row.uid} · ${row.provider} · ${row.model} · 授权编号 ${row.authorization_reference || '未填写'}`;
    const approve = document.createElement('button');
    approve.textContent = '确认授权';
    approve.onclick = async () => {
      if (!confirm('确认已核验供应商授权，允许此凭证按申报范围调度？')) return;
      approve.disabled = true;
      try {
        const result = await fetch(`/api/credentials/${encodeURIComponent(row.id)}/approve`, {
          method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({approved:true})
        });
        if (!result.ok) throw new Error((await result.json()).error?.message || '审核失败');
        await reviewCredentials();
      } catch (error) { status.textContent = error.message; }
      finally { approve.disabled = false; }
    };
    item.append(approve);
  });
}

async function refresh() {
  const data = await api();
  get('task-board').hidden = false;
  get('manager').hidden = !data.manager;
  get('managers').hidden = !data.owner;
  get('budget').hidden = !data.owner;
  if (data.owner) list('budgets',data.budgets,(item,row) => {
    item.textContent = `${row.memo} · ${format(row.amount)} · ${new Date(row.created_at * 1000).toLocaleString()} · ${row.id}`;
  });
  if (data.manager) {
    get('balance').textContent = format(data.balance);
    get('balance').title = exact(data.balance);
    await reviewCredentials();
    list('rewards',data.rewards,(item,row) => {
      item.textContent = `${row.memo} · ${format(row.amount)} → ${row.uid} · 经办 ${row.actor} · ${new Date(row.created_at * 1000).toLocaleString()} · ${row.id}`;
    });
  }
  if (data.owner) list('roster',data.managers,(item,row) => { item.textContent = `${row.uid} · ${row.email}`; });
  list('tasks',data.tasks,(item,task) => {
    item.textContent = `${task.title} · ${task.uid} · ${format(task.amount)} · ${task.rule === 'profile' ? '设置自定义昵称和头像' : '人工审核'} · ${task.reward_id ? '已到账' : '待完成或审核'}`;
    if (task.reward_id) return;
    const claim = task.rule === 'profile' && task.uid === data.uid;
    const approve = task.rule === 'review' && data.manager;
    if (!claim && !approve) return;
    const button = document.createElement('button');
    const key = crypto.randomUUID();
    button.textContent = claim ? '核验并领取' : '确认完成并发放';
    button.onclick = () => {
      if (approve && !confirm(`确认向 ${task.uid} 发放 ${exact(task.amount)}？`)) return;
      submit(button,claim ? 'claim' : 'approve',{task:task.id},key);
    };
    item.append(button);
  });
}

async function submit(button, action, body, key, done) {
  button.disabled = true;
  try {
    const result = await api('/'+action,body,key);
    done?.();
    status.textContent = result.amount ? `已入账 ${format(result.amount)} · 回执 ${result.id}` : '已保存';
    try { await refresh(); } catch { status.textContent += '。列表刷新失败，请重新载入。'; }
  } catch (error) {
    status.textContent = error.message;
  } finally { button.disabled = false; }
}

for (const form of document.querySelectorAll('form[data-action]')) {
  let pending;
  form.addEventListener('submit', event => {
    event.preventDefault();
    const action = form.dataset.action;
    const body = Object.fromEntries(new FormData(form));
    if (body.amount) body.amount = Number(body.amount);
    if (action === 'managers') body.active = body.active === 'true';
    if (action === 'grant' && !confirm(`确认从官方账户发放 ${exact(body.amount)} 给 ${body.recipient}？`)) return;
    if (action === 'budget' && !confirm(`确认发行 ${exact(body.amount)} 到官方账户？`)) return;
    const fingerprint = JSON.stringify(body);
    if (pending?.fingerprint !== fingerprint) pending = { fingerprint, key: crypto.randomUUID() };
    submit(event.submitter,action,body,pending.key,() => { pending = null; form.reset(); });
  });
}

refresh().then(() => { status.textContent = ''; }).catch(error => { status.textContent = error.message; });
