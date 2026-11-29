const $ = s => document.querySelector(s);
let token = localStorage.getItem('rt') || '';
const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const api = async (url, method = 'GET', body) => {
  const res = await fetch(url, { 
    method, 
    headers: { 'Content-Type': 'application/json', 'x-token': token }, 
    body: body && JSON.stringify(body) 
  });
  if (res.status === 401) {
    localStorage.removeItem('rt');
    $('#login-screen').style.display = 'block';
    $('#admin-panel').style.display = 'none';
    throw new Error('Unauthorized');
  }
  return res.json();
};

// تسجيل الدخول
$('#login-btn').onclick = async () => {
  const r = await api('/api/admin/login', 'POST', { username: $('#admin-user').value, password: $('#admin-pass').value });
  if (r.token) { token = r.token; localStorage.setItem('rt', token); showPanel(); } 
  else { $('#login-error').textContent = r.error || 'بيانات غلط'; }
};

async function showPanel() {
  $('#login-screen').style.display = 'none';
  $('#admin-panel').style.display = 'block';
  loadMembers();
}

// التنقل بين الصفحات
document.querySelectorAll('.sidebar a[data-tab]').forEach(link => {
  link.onclick = (e) => {
    e.preventDefault();
    document.querySelectorAll('.sidebar a').forEach(l => l.classList.remove('active'));
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    link.classList.add('active');
    
    const tabId = link.dataset.tab;
    $(`#tab-${tabId}`).classList.add('active');
    
    if (tabId === 'members') loadMembers();
    if (tabId === 'applications') loadApplications();
    if (tabId === 'videos') loadVideos();
    if (tabId === 'tasks') loadAdminTasks();
    if (tabId === 'leaves') loadLeaves();
    if (tabId === 'rank') loadRank();
  };
});

// 1. الأعضاء
async function loadMembers() {
  const d = await api('/api/admin/data');
  if (d.error) return;
  $('#members-list').innerHTML = d.members.map(m => `
    <div class="member-row" onclick="showDashboard('${esc(m.name)}')">
      <div class="member-info">
        <img src="${m.avatar || '/img/logo.png'}">
        <div>
          <b>${esc(m.name)}</b><br>
          <span style="color:#888; font-size:0.8rem;">${esc(m.role)}</span>
        </div>
      </div>
      <button class="danger-btn" onclick="deleteMember(event, '${esc(m.name)}')">🗑 حذف</button>
    </div>
  `).join('');
}

// داشبورد العضو (التحذيرات والرتبة)
window.showDashboard = async (name) => {
  const d = await api('/api/admin/data');
  const m = d.members.find(x => x.name === name);
  if (!m) return;
  
  const dashboard = $('#member-dashboard');
  dashboard.style.display = 'block';
  dashboard.innerHTML = `
    <div class="card" style="border-color: #ffc80044;">
      <h3 style="color:var(--y); margin-bottom:15px;">📊 لوحة تحكم: ${esc(m.name)}</h3>
      
      <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(150px, 1fr)); gap:15px; margin-bottom:20px;">
        <div style="background:#0a0a0a; padding:15px; border-radius:8px; text-align:center; border:1px solid #333;">
          <div style="font-size:1.8rem; color:var(--y);">${m.week || 0}</div>
          <div style="color:#888; font-size:0.9rem;">ساعات الأسبوع</div>
        </div>
        <div style="background:#0a0a0a; padding:15px; border-radius:8px; text-align:center; border:1px solid #333;">
          <div style="font-size:1.8rem; color:var(--y);">${m.total || 0}</div>
          <div style="color:#888; font-size:0.9rem;">إجمالي الساعات</div>
        </div>
        <div style="background:#0a0a0a; padding:15px; border-radius:8px; text-align:center; border:1px solid #333;">
                  <div class="warnings-count" style="font-size:1.8rem; color:#f44336;">${m.warnings || 0}</div>
          <div style="color:#888; font-size:0.9rem;">تحذيرات</div>
        </div>
      </div>

      <!-- تغيير الرتبة -->
      <div style="background:#111; padding:15px; border-radius:8px; border:1px solid #333; display:flex; align-items:center; gap:10px; flex-wrap:wrap; margin-bottom:20px;">
        <label style="color:#ccc; font-weight:bold;">تغيير الرتبة:</label>
        <select id="role-select-${m.name}" style="padding:8px; border-radius:6px; background:#0a0a0a; color:#fff; border:1px solid #444;">
          <option value="Boss" ${m.role === 'Boss' ? 'selected' : ''}>👑 Boss</option>
          <option value="Co-Boss" ${m.role === 'Co-Boss' ? 'selected' : ''}>🤝 Co-Boss</option>
          <option value="Member" ${m.role === 'Member' ? 'selected' : ''}>👤 Member</option>
          <option value="Trial" ${m.role === 'Trial' ? 'selected' : ''}>⏳ Trial</option>
        </select>
        <button class="flex-btn" onclick="changeRole('${esc(m.name)}')">حفظ الرتبة</button>
      </div>

      <!-- أزرار التحذيرات -->
      <div style="display:flex; gap:10px; flex-wrap:wrap; margin-bottom:20px;">
        <button class="warning-btn" onclick="warnMember('${esc(m.name)}')">⚠️ تحذير</button>
        <button class="success-btn" onclick="clearWarns('${esc(m.name)}')">✅ إزالة التحذيرات</button>
        <button class="danger-btn" onclick="demoteMember('${esc(m.name)}')">❌ إلغاء الترسيم</button>
      </div>

      <button onclick="document.getElementById('member-dashboard').style.display='none'" class="flex-btn" style="width:100%; background:#333;">إغلاق</button>
    </div>
  `;
};

window.changeRole = async (name) => {
  const newRole = document.getElementById(`role-select-${name}`).value;
  await api(`/api/admin/member/${encodeURIComponent(name)}/role`, 'POST', { role: newRole });
  alert('تم تغيير الرتبة بنجاح ✔');
  loadMembers();
  document.getElementById('member-dashboard').style.display = 'none';
};

window.warnMember = async (name) => {
  if (confirm(`توجيه تحذير للعضو ${name}؟ (التحذير الثالث = فصل)`)) {
    const r = await api(`/api/admin/member/${encodeURIComponent(name)}/warn`, 'POST');
    
    if (r.error) {
      alert(r.error);
    } else {
      alert(r.msg); 
      // بنحدث الرقم في الشاشة على طول من غير ما نستنى
      const warnsElement = document.querySelector(`#member-dashboard .warnings-count`);
      if (warnsElement && r.action === 'warned') {
        // لو الكارت مفتوح، بنزود الرقم
        let currentWarns = parseInt(warnsElement.textContent) || 0;
        warnsElement.textContent = currentWarns + 1;
      } else {
        // لو مش مفتوح أو حصل فصل، بنعيد فتح الداشبورد
        showDashboard(name);
      }
    }
  }
};

window.clearWarns = async (name) => {
  if (confirm('إزالة كل التحذيرات؟')) {
    await api(`/api/admin/member/${encodeURIComponent(name)}/clear-warns`, 'POST');
    alert('تم إزالة التحذيرات ✔');
    showDashboard(name);
  }
};

window.demoteMember = async (name) => {
  if (confirm('إلغاء الترسيم؟ (هيتم مسحه من الأعضاء)')) {
    await api(`/api/admin/member/${encodeURIComponent(name)}/demote`, 'POST');
    alert('تم إلغاء الترسيم ✔');
    loadMembers();
    document.getElementById('member-dashboard').style.display = 'none';
  }
};

// 2. التقديمات
async function loadApplications() {
  const d = await api('/api/admin/applications');
  const container = $('#applications-list');
  if (!d.applications || d.applications.length === 0) {
    container.innerHTML = '<p style="text-align:center; color:#888;">مفيش تقديمات.</p>';
    return;
  }

  const grouped = {};
  d.applications.forEach(app => {
    const date = new Date(app.date).toLocaleDateString('ar-EG');
    if (!grouped[date]) grouped[date] = [];
    grouped[date].push(app);
  });

  container.innerHTML = Object.keys(grouped).map(date => `
    <details class="card" style="margin-bottom:15px;">
      <summary style="color:var(--y); font-weight:bold;">📅 ${date} (${grouped[date].length})</summary>
      ${grouped[date].map(app => `
        <div style="background:#0d0d0d; padding:15px; margin-top:10px; border-radius:8px;">
          <p><b>الاسم:</b> ${esc(app.discordUser)}</p>
          <p><b>الرول بلاي:</b> ${esc(app.rpName)}</p>
          <div style="margin-top:10px;">
            ${app.status === 'pending' ? `
              <button class="success-btn" onclick="acceptApp('${app.id}')">✅ قبول</button>
              <button class="danger-btn" onclick="rejectApp('${app.id}')">❌ رفض</button>
            ` : (app.status === 'accepted' ? '✅ مقبول' : '❌ مرفوض')}
          </div>
        </div>
      `).join('')}
    </details>
  `).join('');
}

window.acceptApp = async (id) => {
  await api(`/api/admin/applications/${id}/accept`, 'POST');
  loadApplications();
};
window.rejectApp = async (id) => {
  await api(`/api/admin/applications/${id}/reject`, 'POST');
  loadApplications();
};

// 3. الفيديوهات (بالقوائم المنسدلة)
async function loadVideos() {
  const d = await api('/api/admin/data');
  const container = $('#videos-list');
  
  if (!d.videos || d.videos.length === 0) {
    container.innerHTML = '<p style="text-align:center; color:#888; padding:20px;">مفيش فيديوهات مرفوعة.</p>';
    return;
  }

  // 1. بنجمع الفيديوهات حسب اسم العضو
  const groupedByMember = {};
  d.videos.forEach(v => {
    if (!groupedByMember[v.name]) groupedByMember[v.name] = [];
    groupedByMember[v.name].push(v);
  });

  // 2. بنبني القوائم
  container.innerHTML = Object.keys(groupedByMember).map(memberName => `
    <details class="card" style="margin-bottom:15px; cursor:pointer; padding:15px;">
      <summary style="font-size:1.2rem; font-weight:bold; color:var(--y);">
        👤 ${esc(memberName)} (${groupedByMember[memberName].length} فيديو)
      </summary>
      
      <div style="margin-top:15px; display:flex; flex-direction:column; gap:10px;">
        ${groupedByMember[memberName].map(v => {
          const dateStr = new Date(v.date).toLocaleString('ar-EG', { 
            year: 'numeric', month: 'long', day: 'numeric', 
            hour: '2-digit', minute: '2-digit' 
          });
          
          return `
            <details style="background:#0d0d0d; padding:15px; border-radius:8px; border:1px solid #333; cursor:pointer;">
              <summary style="font-weight:bold; color:#ccc;">📅 ${dateStr}</summary>
              
              <div style="margin-top:15px; padding-top:15px; border-top:1px solid #222;">
                <video controls preload="metadata" src="/api/admin/video/${v.id}/file?t=${token}" style="width:100%; max-width:500px; border-radius:8px; background:#000;"></video>
                
                <div style="margin-top:10px; display:flex; gap:10px; align-items:center; flex-wrap:wrap;">
                  <p style="margin:0;"><b>الساعات:</b></p>
                  <input type="number" step="0.25" min="0" id="h-${v.id}" value="${v.hours}" style="width:80px; padding:8px; border-radius:6px; border:1px solid #333; background:#000; color:#fff;"> س
                  <button class="flex-btn" onclick="approveVideo('${v.id}')">اعتماد</button>
                  <button class="danger-btn" onclick="deleteVideo('${v.id}')">🗑 حذف</button>
                </div>
              </div>
            </details>
          `;
        }).join('')}
      </div>
    </details>
  `).join('');
}
// 4. التاسكات
async function loadAdminTasks() {
  const data = await api('/api/tasks/current');
  const container = $('#admin-task-status');
  if (!data.task) {
    container.innerHTML = '<p style="text-align:center; color:#888;">مفيش تاسك.</p>';
    return;
  }

  container.innerHTML = `
    <div class="card">
      <h3 style="color:var(--y);">${esc(data.task.title)}</h3>
      <p>${esc(data.task.description)}</p>
    </div>
    ${data.members.map(m => `
      <div class="card" style="display:flex; justify-content:space-between; align-items:center;">
        <b>${esc(m.name)}</b>
        <div>
          <button class="success-btn" onclick="setTaskStatus('${esc(m.name)}', 'done')">✅</button>
          <button class="warning-btn" onclick="setTaskStatus('${esc(m.name)}', 'partial')">⚠️</button>
          <button class="danger-btn" onclick="setTaskStatus('${esc(m.name)}', 'missed')">❌</button>
        </div>
      </div>
    `).join('')}
  `;
}

$('#create-task-btn')?.addEventListener('click', async () => {
  const title = $('#task-title').value;
  if (!title) return alert('اكتب العنوان');
  await api('/api/admin/tasks/create', 'POST', { title, description: $('#task-desc').value });
  alert('تم النشر ✔');
  loadAdminTasks();
});

window.setTaskStatus = async (name, status) => {
  await api('/api/admin/tasks/status', 'POST', { memberName: name, status });
  loadAdminTasks();
};

// 5. الأجازات
async function loadLeaves() {
  const leaves = await api('/api/admin/leaves');
  const container = $('#leaves-list');
  
  if (!leaves || leaves.length === 0) {
    container.innerHTML = '<p style="text-align:center; color:#888;">مفيش طلبات أجازات.</p>';
    return;
  }

  container.innerHTML = leaves.map(l => `
    <div class="card" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
      <div>
        <b>${esc(l.name)}</b> - <span style="color:var(--y);">${l.days} أيام</span><br>
        <span style="color:#aaa; font-size:0.9rem;">السبب: ${esc(l.reason)}</span>
      </div>
      <div>
        ${l.status === 'pending' ? `
          <button class="success-btn" onclick="acceptLeave('${l._id}')">✅ قبول</button>
          <button class="danger-btn" onclick="rejectLeave('${l._id}')">❌ رفض</button>
        ` : (l.status === 'accepted' ? '<span style="color:#4caf50;">✅ مقبول</span>' : '<span style="color:#f44336;">❌ مرفوض</span>')}
      </div>
    </div>
  `).join('');
}

window.acceptLeave = async (id) => {
  await api('/api/admin/leaves/' + id + '/accept', 'POST');
  loadLeaves();
};
window.rejectLeave = async (id) => {
  await api('/api/admin/leaves/' + id + '/reject', 'POST');
  loadLeaves();
};

// 6. الترتيب
async function loadRank() {
  const d = await api('/api/admin/data');
  const sorted = [...d.members].sort((a, b) => b.week - a.week);
  $('#rank-list').innerHTML = `
    <table style="width:100%; border-collapse:collapse;">
      <thead><tr><th style="color:var(--y); padding:10px; text-align:right;">#</th><th style="color:var(--y); text-align:right;">العضو</th><th style="color:var(--y); text-align:right;">الساعات</th></tr></thead>
      <tbody>
        ${sorted.map((m, i) => `<tr style="border-bottom:1px solid #222;"><td style="padding:10px;">${i+1}</td><td style="padding:10px;">${esc(m.name)}</td><td style="padding:10px; color:var(--y);">${m.week}</td></tr>`).join('')}
      </tbody>
    </table>
  `;
}

// 7. إضافة عضو
document.getElementById('add-member-btn')?.addEventListener('click', async () => {
  const name = document.getElementById('add-name').value.trim();
  const discordId = document.getElementById('add-discord-id').value.trim();
  const role = document.getElementById('add-role').value;
  const msg = document.getElementById('add-member-msg');
  
  if (!name || !discordId) {
    msg.textContent = 'اكتب الاسم والـ Discord ID';
    msg.style.color = '#f44336';
    return;
  }

  const r = await api('/api/admin/member/add', 'POST', { name, discordId, role });
  
  if (r.error) {
    msg.textContent = r.error;
    msg.style.color = '#f44336';
  } else {
    msg.textContent = 'تم الإضافة ✔';
    msg.style.color = '#4caf50';
    document.getElementById('add-name').value = '';
    document.getElementById('add-discord-id').value = '';
    loadMembers();
  }
});

// تشغيل تلقائي
if (token) {
  showPanel();
} else {
  $('#login-screen').style.display = 'block';
}