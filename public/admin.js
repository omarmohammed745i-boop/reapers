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
  loadAdminTasks();
  loadRank();
}

// التنقل بين الصفحات
document.querySelectorAll('.sidebar a[data-tab]').forEach(link => {
  link.onclick = (e) => {
    e.preventDefault();
    
    // 1. نشيل كلاس active من كل اللينكات والتابات
    document.querySelectorAll('.sidebar a').forEach(l => l.classList.remove('active'));
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    
    // 2. نضيف كلاس active للينك اللي اتضغط عليه
    link.classList.add('active');
    
    // 3. نظهر التاب بتاعه
    const tabId = link.dataset.tab;
    $(`#tab-${tabId}`).classList.add('active');
    
    // 4. نشغل دالة تحميل البيانات المناسبة
    if (tabId === 'members') loadMembers();
    if (tabId === 'applications') loadApplications();
    if (tabId === 'videos') loadVideos();
    if (tabId === 'tasks') loadAdminTasks();
    if (tabId === 'rank') loadRank();
  };
});

// تحميل الأعضاء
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
                  <!-- التحذيرات -->
      <div style="display:flex; gap:10px; margin-bottom:20px; flex-wrap:wrap;">
        <button class="flex-btn" onclick="warnMember('${esc(m.name)}')" style="background:#ffc107; color:#000;">⚠️ تحذير (${m.warnings || 0}/3)</button>
        <button class="flex-btn" onclick="clearWarns('${esc(m.name)}')" style="background:#4caf50; color:#fff;">✅ إزالة التحذيرات</button>
        <button class="flex-btn" onclick="demoteMember('${esc(m.name)}')" style="background:#c62828;">❌ إلغاء الترسيم</button>
      </div>
      <button class="danger-btn" onclick="deleteMember(event, '${esc(m.name)}')">🗑 حذف</button>
    </div>
  `).join('');
}

  // إظهار الداشبورد
window.showDashboard = async (name) => {
  const d = await api('/api/admin/data');
  
  // بنجيب العضو من البيانات
  const m = d.members.find(x => x.name === name);
  if (!m) {
    alert('العضو مش موجود');
    return;
  }
  
  // بنجيب حالة التاسك
const taskData = await api('/api/tasks/current');
const taskStatus = taskData.task && taskData.task.statuses ? (taskData.task.statuses[name] || 'missed') : 'missed';
  
  let taskText = '❌ مسلمش';
  if (taskStatus === 'done') taskText = '✅ سلم كامل';
  if (taskStatus === 'partial') taskText = '⚠️ سلم ناقص';

  const dashboard = $('#member-dashboard');
  dashboard.style.display = 'block';
  
  // هنا الكود اللي بيرسم الكارت (اللي كان ناقص عندك)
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
          <div style="font-size:1.2rem; color:${taskStatus === 'done' ? '#4caf50' : taskStatus === 'partial' ? '#ffc107' : '#f44336'};">${taskText}</div>
          <div style="color:#888; font-size:0.9rem;">حالة التاسك</div>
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

      <!-- أزرار المكافئات والعقاب -->
      <div style="display:flex; gap:10px; margin-bottom:20px;">
        <button class="flex-btn" onclick="rewardMember('${esc(m.name)}')" style="background:#4caf50;">🎁 مكافأة (+5)</button>
        <button class="flex-btn" onclick="punishMember('${esc(m.name)}')" style="background:#c62828;">⚠️ عقاب (-5)</button>
      </div>

      <button onclick="document.getElementById('member-dashboard').style.display='none'" class="flex-btn" style="width:100%; background:#333;">إغلاق</button>
    </div>
  `;
};

// دالة تغيير الرتبة
window.changeRole = async (name) => {
  const newRole = document.getElementById(`role-select-${name}`).value;
  await api(`/api/admin/member/${encodeURIComponent(name)}/role`, 'POST', { role: newRole });
  alert('تم تغيير الرتبة بنجاح ✔');
  loadMembers(); 
  document.getElementById('member-dashboard').style.display = 'none'; 
};

// دالة المكافأة
window.rewardMember = async (name) => {
  await api(`/api/admin/member/${encodeURIComponent(name)}/reward`, 'POST');
  showDashboard(name); // عشان يحدث الأرقام
};

// دالة العقاب
window.punishMember = async (name) => {
  await api(`/api/admin/member/${encodeURIComponent(name)}/punish`, 'POST');
  showDashboard(name); // عشان يحدث الأرقام
};

// تحميل التاسكات
async function loadAdminTasks() {
  const data = await api('/api/tasks/current');
  const container = $('#admin-task-status');
  if (!data.task) {
    container.innerHTML = '<p style="text-align:center; color:#888;">مفيش تاسك منشور حالياً.</p>';
    return;
  }
  container.innerHTML = `
    <div class="card">
      <h3 style="color:var(--y);">${esc(data.task.title)}</h3>
      <p>${esc(data.task.description)}</p>
    </div>
    <h3 style="color:var(--y); margin-bottom:15px;">👥 حالة الأعضاء:</h3>
    ${data.members.map(m => `
      <div class="member-row" style="cursor:default;">
        <div class="member-info">
          <img src="${m.avatar || '/img/logo.png'}">
          <b>${esc(m.name)}</b>
        </div>
        <div style="display:flex; gap:5px;">
          <button class="success-btn" onclick="setTaskStatus('${esc(m.name)}', 'done')">✅ سلم</button>
          <button class="warning-btn" onclick="setTaskStatus('${esc(m.name)}', 'partial')">⚠️ ناقص</button>
          <button class="danger-btn" onclick="setTaskStatus('${esc(m.name)}', 'missed')">❌ مسلمش</button>
        </div>
      </div>
    `).join('')}
  `;
}

// نشر تاسك
$('#create-task-btn')?.addEventListener('click', async () => {
  const title = $('#task-title').value.trim();
  if (!title) return alert('اكتب عنوان التاسك');
  await api('/api/admin/tasks/create', 'POST', { title, description: $('#task-desc').value });
  alert('تم النشر ✔');
  loadAdminTasks();
});

// تغيير حالة التاسك
window.setTaskStatus = async (name, status) => {
  await api('/api/admin/tasks/status', 'POST', { memberName: name, status });
  loadAdminTasks();
};

// تحميل الترتيب
async function loadRank() {
  const d = await api('/api/admin/data');
  const sorted = [...d.members].sort((a,b) => b.week - a.week);
  $('#rank-list').innerHTML = `
    <table style="width:100%; border-collapse:collapse;">
      <thead><tr><th style="color:var(--y); padding:10px; border-bottom:2px solid var(--y); text-align:right;">#</th><th style="color:var(--y); text-align:right;">العضو</th><th style="color:var(--y); text-align:right;">الساعات</th></tr></thead>
      <tbody>
        ${sorted.map((m, i) => `<tr style="border-bottom:1px solid #222;"><td style="padding:10px;">${i+1}</td><td style="padding:10px;">${esc(m.name)}</td><td style="padding:10px; color:var(--y); font-weight:bold;">${m.week}</td></tr>`).join('')}
      </tbody>
    </table>
  `;
}

// تشغيل تلقائي
if (token) showPanel();
// إضافة عضو جديد
document.getElementById('add-member-btn')?.addEventListener('click', async () => {
  const name = document.getElementById('add-name').value.trim();
  const discordId = document.getElementById('add-discord-id').value.trim();
  const role = document.getElementById('add-role').value;
  const msg = document.getElementById('add-member-msg');
  
  if (!name || !discordId) {
    msg.textContent = 'اكتب اسم الكاركتر والـ Discord ID';
    msg.style.color = '#f44336';
    return;
  }

  msg.textContent = 'جاري التحقق من الـ ID...';
  msg.style.color = '#ffc107';

  const btn = document.getElementById('add-member-btn');
  btn.textContent = '...';
  btn.disabled = true;

  const r = await api('/api/admin/member/add', 'POST', { name, discordId, role });
  
  btn.textContent = 'إضافة';
  btn.disabled = false;

  if (r.error) {
    msg.textContent = r.error;
    msg.style.color = '#f44336';
  } else {
    msg.textContent = 'تم إضافة العضو بنجاح ✔';
    msg.style.color = '#4caf50';
    document.getElementById('add-name').value = '';
    document.getElementById('add-discord-id').value = '';
    loadMembers(); // تحديث القائمة
    setTimeout(() => msg.textContent = '', 3000);
  }
});
// ==========================================
// 📝 صفحة التقديمات (مجمعة بالتاريخ)
// ==========================================
  async function loadApplications() {
  const d = await api('/api/admin/applications');
  const container = $('#applications-list');
  
  if (!d.applications || d.applications.length === 0) {
    container.innerHTML = '<p style="text-align:center; color:#888;">مفيش تقديمات حالياً.</p>';
    return;
  }

  // بنجمع التقديمات حسب التاريخ
  const groupedByDate = {};
  d.applications.forEach(app => {
    const dateStr = new Date(app.date).toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric' });
    if (!groupedByDate[dateStr]) groupedByDate[dateStr] = [];
    groupedByDate[dateStr].push(app);
  });

  container.innerHTML = Object.keys(groupedByDate).map(date => `
    <details class="card" style="margin-bottom:15px; cursor:pointer;">
      <summary style="font-size:1.2rem; font-weight:bold; color:var(--y); padding:10px 0;">📅 ${date} (${groupedByDate[date].length} تقديم)</summary>
      <div style="margin-top:15px; display:flex; flex-direction:column; gap:10px;">
        ${groupedByDate[date].map(app => `
          <details style="background:#0d0d0d; padding:15px; border-radius:8px; border:1px solid #333; cursor:pointer;">
            <summary style="font-weight:bold; color:#ccc;">👤 ${esc(app.discordUser)}</summary>
            <div style="margin-top:15px; padding-top:15px; border-top:1px solid #222;">
              <p><b>الاسم الحقيقي:</b> ${esc(app.realName)}</p>
              <p><b>اسم الرول بلاي:</b> ${esc(app.rpName)}</p>
              <p><b>الخبرة:</b> ${esc(app.experience)}</p>
              <p><b>عرفت العيلة منين:</b> ${esc(app.source)}</p>
              <p><b>سبب الانضمام:</b> ${esc(app.reason)}</p>
              <p><b>ديسكورد ID:</b> ${esc(app.discordId)}</p>
              
              ${app.status === 'pending' ? `
                <div style="margin-top:15px; display:flex; gap:10px;">
                  <button class="success-btn" onclick="acceptApp('${app.id}')">✅ قبول</button>
                  <button class="danger-btn" onclick="rejectApp('${app.id}')">❌ رفض</button>
                </div>
              ` : (app.status === 'accepted' ? '<p style="color:#4caf50; font-weight:bold; margin-top:10px;">✅ تم القبول</p>' : '<p style="color:#f44336; font-weight:bold; margin-top:10px;">❌ تم الرفض</p>')}
            </div>
          </details>
        `).join('')}
      </div>
    </details>
  `).join('');
}

window.acceptApp = async (id) => {
  if(confirm('قبول الطلب؟ هيضاف للأعضاء على طول.')) {
    await api('/api/admin/applications/' + id + '/accept', 'POST');
    loadApplications(); // تحديث الصفحة
  }
};
window.rejectApp = async (id) => {
  if(confirm('رفض الطلب؟')) {
    await api('/api/admin/applications/' + id + '/reject', 'POST');
    loadApplications(); // تحديث الصفحة
  }
};
// ==========================================
// 🎬 صفحة الفيديوهات (مجمعة بالعضو ثم التاريخ)
// ==========================================
async function loadVideos() {
  const d = await api('/api/admin/data');
  const container = $('#videos-list');
  
  if (!d.videos || d.videos.length === 0) {
    container.innerHTML = '<p style="text-align:center; color:#888;">مفيش فيديوهات مرفوعة.</p>';
    return;
  }

  // بنجمع الفيديوهات حسب اسم العضو
  const groupedByMember = {};
  d.videos.forEach(v => {
    if (!groupedByMember[v.name]) groupedByMember[v.name] = [];
    groupedByMember[v.name].push(v);
  });

  // بنبني الـ HTML
  container.innerHTML = Object.keys(groupedByMember).map(memberName => `
    <details class="card" style="margin-bottom:15px; cursor:pointer;">
      <summary style="font-size:1.2rem; font-weight:bold; color:var(--y); padding:10px 0;">👤 ${esc(memberName)} (${groupedByMember[memberName].length} فيديو)</summary>
      <div style="margin-top:15px; display:flex; flex-direction:column; gap:10px;">
        ${groupedByMember[memberName].map(v => {
          const dateStr = new Date(v.date).toLocaleString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' });
          return `
            <details style="background:#0d0d0d; padding:15px; border-radius:8px; border:1px solid #333; cursor:pointer;">
              <summary style="font-weight:bold; color:#ccc;">📅 ${dateStr}</summary>
              <div style="margin-top:15px; padding-top:15px; border-top:1px solid #222;">
                <video controls preload="metadata" src="/api/admin/video/${v.id}/file?t=${token}" style="width:100%; max-width:500px; border-radius:8px; background:#000;"></video>
                <p style="margin-top:10px;"><b>الساعات المعتمدة:</b> ${v.hours} ساعة</p>
                <div style="display:flex; gap:10px; margin-top:10px;">
                  <input type="number" step="0.25" min="0" id="h-${v.id}" value="${v.hours}" style="width:80px; padding:8px; border-radius:6px; border:1px solid #333; background:#000; color:#fff;"> س
                  <button class="flex-btn" onclick="approveVideo('${v.id}')">اعتماد الساعات</button>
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

// اعتماد ساعات الفيديو
window.approveVideo = async (id) => {
  const hours = document.getElementById('h-' + id).value;
  await api('/api/admin/video/' + id + '/hours', 'POST', { hours });
  alert('تم الاعتماد ✔');
  loadVideos(); // تحديث
};

// حذف فيديو
window.deleteVideo = async (id) => {
  if(confirm('حذف الفيديو؟')) {
    await api('/api/admin/video/' + id, 'DELETE');
    loadVideos(); // تحديث
  }
};
// تحميل الأجازات في الأدمن
async function loadLeaves() {
  const leaves = await api('/api/admin/leaves');
  const container = $('#leaves-list');
  
  if (!leaves || leaves.length === 0) {
    container.innerHTML = '<p style="text-align:center; color:#888;">مفيش طلبات أجازات.</p>';
    return;
  }

  container.innerHTML = leaves.map(l => `
    <div class="card" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:10px;">
      <div>
        <b>${esc(l.name)}</b> - <span style="color:var(--y);">${l.days} أيام</span><br>
        <span style="color:#aaa; font-size:0.9rem;">السبب: ${esc(l.reason)}</span>
      </div>
      <div>
        ${l.status === 'pending' ? `
          <button class="success-btn" onclick="acceptLeave('${l._id}')">✅ قبول</button>
          <button class="danger-btn" onclick="rejectLeave('${l._id}')">❌ رفض</button>
        ` : (l.status === 'accepted' ? '<span style="color:#4caf50; font-weight:bold;">✅ مقبول</span>' : '<span style="color:#f44336; font-weight:bold;">❌ مرفوض</span>')}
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

// تشغيل الأجازات لما ندوس على التاب
document.querySelectorAll('.sidebar a[data-tab="leaves"]').forEach(link => {
  link.addEventListener('click', () => setTimeout(loadLeaves, 100));
});
window.warnMember = async (name) => {
  if (confirm('توجيه تحذير للعضو؟ (التحذير الثالث = فصل)')) {
    const r = await api(`/api/admin/member/${encodeURIComponent(name)}/warn`, 'POST');
    alert(r.msg);
    loadMembers();
    document.getElementById('member-dashboard').style.display = 'none';
  }
};

window.demoteMember = async (name) => {
  if (confirm('إلغاء ترسيم العضو؟ (هيتم مسحه من العصابة ويبقى زائر)')) {
    await api(`/api/admin/member/${encodeURIComponent(name)}/demote`, 'POST');
    alert('تم إلغاء ترسيم العضو، بقى زائر خلاص ✔');
    loadMembers();
    document.getElementById('member-dashboard').style.display = 'none';
  }
};
// دالة مسح التحذيرات
window.clearWarns = async (name) => {
  if (confirm('هل أنت متأكد من إزالة كل التحذيرات عن هذا العضو؟')) {
    await api(`/api/admin/member/${encodeURIComponent(name)}/clear-warns`, 'POST');
    alert('تم إزالة التحذيرات بنجاح ✔');
    showDashboard(name); // تحديث الكارت
  }
};