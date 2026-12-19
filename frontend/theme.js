/* One preference for the guide, the catalogue and the loopback-only console. */
(() => {
  const palette = {warm: '#faf6eb', cool: '#eaf3f7', dark: '#171b20'};
  const key = 'jiangAn.theme';
  const lightKey = key + '.light';
  const html = document.documentElement;
  let theme = 'warm', light = 'warm';
  const moon = '<path d="M20.3 13a8.6 8.6 0 0 1-9.4-9.4A8.6 8.6 0 1 0 20.3 13Z"/>';
  const sun = '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>';
  function sync() {
    html.dataset.theme = theme;
    const meta = document.querySelector('meta[name=theme-color]');
    if (meta) meta.content = palette[theme];
    const picker = document.getElementById('themePicker');
    if (picker) picker.value = theme;
    const toggle = document.getElementById('themeToggle');
    if (!toggle) return;
    const dark = theme === 'dark';
    const en = html.lang === 'en';
    const label = en ? (dark ? 'Light' : 'Dark') : (dark ? '浅色' : '深色');
    toggle.title = (en ? 'Switch to ' : '切换到') + label;
    toggle.setAttribute('aria-label', toggle.title);
    toggle.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'
      + (dark ? sun : moon) + '</svg><span>' + label + '</span>';
  }
  function restore() {
    try {
      const saved = localStorage.getItem(key);
      if (Object.hasOwn(palette, saved)) theme = saved;
      light = theme === 'dark' ? (localStorage.getItem(lightKey) === 'cool' ? 'cool' : 'warm') : theme;
    } catch {}
    sync();
  }
  function apply(value) {
    if (!Object.hasOwn(palette, value)) return;
    theme = value;
    if (value !== 'dark') light = value;
    try {
      localStorage.setItem(lightKey, light);
      localStorage.setItem(key, theme);
    } catch {}
    sync();
  }
  restore();
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === lightKey) restore();
  });
  document.addEventListener('DOMContentLoaded', () => {
    sync();
    new MutationObserver(sync).observe(html, {attributes: true, attributeFilter: ['lang']});
    document.getElementById('themeToggle')?.addEventListener('click', () => {
      apply(theme === 'dark' ? light : 'dark');
    });
    document.getElementById('themePicker')?.addEventListener('change', event => {
      apply(event.target.value);
      const menu = document.getElementById('extras');
      if (menu?.open) menu.close();
    });
  });
})();
