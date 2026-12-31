/* The short version: the whole story on one sheet, for anyone in a hurry. It opens over the sky, has its own address (#brief), and is what comes out of a printer. */
(() => {
  const sheet = document.getElementById('brief'), show = () => { if (!sheet.open) sheet.showModal(); };
  document.querySelectorAll('.short').forEach(b => b.addEventListener('click', show));
  document.getElementById('shut').addEventListener('click', () => sheet.close());
  sheet.addEventListener('click', e => { if (e.target === sheet) sheet.close(); });      // anywhere off the page
  sheet.addEventListener('keydown', e => e.stopPropagation());      // the sky keeps its hands still meanwhile
  if (location.hash === '#brief') show();
  addEventListener('hashchange', () => { if (location.hash === '#brief') show(); });
})();
