// Download PDF: prints a clean, white one-page copy of the resume sheet (the hidden
// [data-paper] article), whatever the site theme. The browser's print window offers
// "Save as PDF".
function cleanCopy(sheet) {
  const copy = sheet.cloneNode(true);
  copy.removeAttribute('style');
  copy.querySelectorAll('[style]').forEach((el) => el.removeAttribute('style'));
  copy.removeAttribute('data-paper');
  copy.classList.add('resume-paper');
  return copy;
}

export function printResume() {
  const sheet = document.querySelector('[data-paper]');
  if (!sheet) return;
  const root = document.createElement('div');
  root.className = 'print-root';
  root.append(cleanCopy(sheet));
  document.body.append(root);
  document.documentElement.classList.add('print-resume');
  const done = () => { root.remove(); document.documentElement.classList.remove('print-resume'); };
  window.addEventListener('afterprint', done, { once: true });
  window.print();
}
