(() => {
  const root = document.documentElement;
  const translations = [...document.querySelectorAll('[data-en]')].map(el => [el, el.textContent]);
  const images = [...document.querySelectorAll('[data-alt-en]')].map(el => [el, el.alt]);
  const controls = document.querySelectorAll('.ar-languages button');

  function setLang(lang) {
    root.lang = lang;
    const english = lang === 'en';
    for (const [el, ru] of translations) el.textContent = english ? el.dataset.en : ru;
    for (const [el, ru] of images) el.alt = english ? el.dataset.altEn : ru;
    for (const el of controls) el.setAttribute('aria-pressed', String(el.dataset.lang === lang));
    document.querySelector('.archive-nav').setAttribute('aria-label', english ? 'Chapters' : 'Главы');
    try { localStorage.setItem('portfolio-language', lang); } catch {}
  }

  let lang = 'ru';
  try { if (localStorage.getItem('portfolio-language') === 'en') lang = 'en'; } catch {}
  for (const button of controls) button.addEventListener('click', () => setLang(button.dataset.lang));
  setLang(lang);
})();
