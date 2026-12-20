// A ripple from the touch point on every button and switch.
document.addEventListener('pointerdown', e => {
  const target = e.target.closest && e.target.closest('button:not(:disabled)');
  if (!target || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const box = target.getBoundingClientRect(), size = Math.max(box.width, box.height) * 2.2;
  const dot = document.createElement('span');
  dot.className = 'rip';
  dot.style.cssText = `width:${size}px;height:${size}px;left:${e.clientX - box.left - size / 2}px;top:${e.clientY - box.top - size / 2}px`;
  target.appendChild(dot);
  setTimeout(() => dot.remove(), 700);
});
