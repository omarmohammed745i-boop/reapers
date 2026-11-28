document.addEventListener("DOMContentLoaded", () => {
  // كود الـ Footer
  const footerHTML = `
    <footer class="site-footer">
      <div class="footer-content">
        
        <!-- الجزء بتاع اللوجو والكلام -->
        <div class="footer-section">
          <h2 class="footer-logo">REAPERS</h2>
          <p>عصابة الريبرز - الحصاد بدأ. إحنا مش مجرد عصابة، إحنا عيلة. هدفنا السيطرة على عالم الـ RP.</p>
        </div>

        <!-- الروابط السريعة (اختصارات) -->
        <div class="footer-section">
          <h3>روابط سريعة</h3>
          <ul class="footer-links">
            <li><a href="/">الرئيسية</a></li>
            <li><a href="/about.html">عن العصابة</a></li>
            <li><a href="/members.html">الأعضاء</a></li>
            <li><a href="/apply.html">تقديم للعصابة</a></li>
          </ul>
        </div>

        <!-- الديسكورد -->
        <div class="footer-section">
          <h3>تواصل معانا</h3>
          <p style="font-size:0.9rem; color:#aaa; margin-bottom:10px;">انضم لسيرفر الديسكورد بتاعنا وكن جزء من العيلة!</p>
          <a href="https://discord.gg/c5jEPJV2g" target="_blank" class="discord-btn">
            <i class="fa-brands fa-discord"></i> سيرفر الديسكورد
          </a>
        </div>

      </div>
      
      <!-- الحقوق -->
      <div class="footer-bottom">
        <p>© 2024 REAPERS GANG. جميع الحقوق محفوظة. صُنع بواسطة <span style="color:var(--y);">OmarMado</span></p>
      </div>
    </footer>
  `;

  // بنحط الفوتر في آخر الـ body
  document.body.insertAdjacentHTML('beforeend', footerHTML);
});