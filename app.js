const $ = s => document.querySelector(s);

window.addEventListener('scroll', () => {
  const hero = $('#hero-container');
  const mainContent = $('#main-content');
  const mainNav = $('#main-nav');
  
  const scrollY = window.scrollY;
  const maxScroll = window.innerHeight * 1.2;
  let progress = Math.min(scrollY / maxScroll, 1);
  
  if (hero) {
    hero.style.transform = `scale(${1 - (progress * 0.6)})`;
    hero.style.opacity = Math.max(0, 1 - (progress * 1.5));
    if (scrollY > 100) hero.classList.add('scrolled'); else hero.classList.remove('scrolled');
  }

  if (scrollY > maxScroll * 0.35) { 
    mainContent.classList.add('reveal');
    if (mainNav) mainNav.classList.add('show');
  } else {
    mainContent.classList.remove('reveal');
    if (mainNav) mainNav.classList.remove('show');
  }
});

async function checkAuth() {
  try {
    const me = await (await fetch('/api/me')).json();
    
    const guestBtns = $('#hero-guest-btns');
    const memberBtns = $('#hero-member-btns');
    const rankBtn = $('#hero-rank-btn');
    const applyBtn = $('#hero-member-apply-btn');

    if (!me.loggedIn) {
      // زائر
      if (guestBtns) guestBtns.style.display = 'flex';
      if (memberBtns) memberBtns.style.display = 'none';
    } else {
      // مسجل
      if (guestBtns) guestBtns.style.display = 'none';
      if (memberBtns) memberBtns.style.display = 'flex';
      
      if (me.isMember) {
        if (me.user.role === 'Trial') {
          // لو Trial: يظهرله التقديم بس
          if (rankBtn) rankBtn.style.display = 'none';
          if (applyBtn) applyBtn.style.display = 'block';
        } else {
          // لو Member أو Boss: يظهرله الترتيب
          if (rankBtn) rankBtn.style.display = 'block';
          if (applyBtn) applyBtn.style.display = 'none';
        }
      } else {
        // مسجل بس مش عضو
        if (rankBtn) rankBtn.style.display = 'none';
        if (applyBtn) applyBtn.style.display = 'block';
      }
    }
  } catch (err) { console.error(err); }
}

// شغل الدالة بعد تحميل الصفحة
window.addEventListener('load', checkAuth);