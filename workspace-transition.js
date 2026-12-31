(() => {
  const overlay = document.getElementById('site-transition');
  if (!overlay) return;
  document.querySelectorAll('[data-workspace-link]').forEach(link => {
    link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const destination = link.href;
      overlay.classList.add('active');
      requestAnimationFrame(() => setTimeout(() => overlay.classList.add('orange'), 60));
      setTimeout(() => { window.location.href = destination; }, 760);
    });
  });
})();
