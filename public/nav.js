document.addEventListener("DOMContentLoaded", async () => {
  const isHomePage = window.location.pathname === '/' || window.location.pathname.includes('index.html');
  const navClass = isHomePage ? '' : 'show';

  let navHTML = `
    <nav id="main-nav" class="${navClass}">
      <div class="logo-text">REAPERS</div>
      <div class="nav-links">
        <a href="/">الرئيسية</a>
        <a href="/about.html">عن العصابة</a>
        <a href="/members.html">الأعضاء</a>
        <a href="/tasks.html" id="nav-tasks-link" style="display: none;">التاسكات</a>
        <a href="/leaves.html" id="nav-leaves-link" style="display: none;">الأجازات</a>
      </div>
      <div class="nav-auth">
        <div id="guest-btns">
          <a href="/auth/discord" class="btn-primary">تسجيل الدخول</a>
          <a href="/apply.html" class="btn-secondary">تقديم للعصابة</a>
        </div>
        <div id="user-profile" class="hidden">
          <a href="/profile.html"><img id="nav-avatar" src="" style="width: 45px; height: 45px; border-radius: 50%; border: 2px solid var(--y); object-fit: cover;"></a>
          <a href="/admin.html" id="admin-panel-btn" class="hidden" style="background: #f44336; color: #fff; padding: 8px 15px; border-radius: 6px; text-decoration: none; font-weight: bold; margin-right: 10px;">👑 لوحة الأدمن</a>
        </div>
      </div>
    </nav>
  `;
  
  document.body.insertAdjacentHTML('afterbegin', navHTML);

  try {
    const me = await (await fetch('/api/me')).json();
    
    if (me.loggedIn) {
      // مسجل دخول
      document.getElementById('guest-btns').style.display = 'none';
      document.getElementById('user-profile').style.display = 'flex';
      document.getElementById('nav-avatar').src = me.user.avatarUrl || '/img/logo.png';
      
      if (me.isMember) {
        // عضو في العصابة
        if (me.user.role !== 'Trial') {
          // لو مش Trial، يظهرله زرار التاسكات
          document.getElementById('nav-tasks-link').style.display = 'block';
        } else {
          // لو Trial، يختفي عنه
          document.getElementById('nav-tasks-link').style.display = 'none';
        }

        // زرار الأدمن للرتب العالية
        if (['Boss', 'Co-Boss', 'Admin'].includes(me.user.role)) {
          document.getElementById('admin-panel-btn').style.display = 'block';
        }
      } else {
        // مسجل بس مش عضو (زي اللي مقدم ولسه مقبلش)
        document.getElementById('nav-tasks-link').style.display = 'none';
      }
      
    } else {
      // زائر
      document.getElementById('guest-btns').style.display = 'flex';
      document.getElementById('user-profile').style.display = 'none';
      document.getElementById('nav-tasks-link').style.display = 'none';
    }
  } catch (err) { 
    console.error(err); 
  }
});
      if (me.isMember) {
        if (me.user.role !== 'Trial') {
          document.getElementById('nav-tasks-link').style.display = 'block';
          document.getElementById('nav-leaves-link').style.display = 'block'; // ✅ زرار الأجازات
        } else {
          document.getElementById('nav-tasks-link').style.display = 'none';
          document.getElementById('nav-leaves-link').style.display = 'none';
        }
        // ... زرار الأدمن
      }