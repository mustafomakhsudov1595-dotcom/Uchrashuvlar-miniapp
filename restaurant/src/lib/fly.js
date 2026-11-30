// Savatga qo'shilganda taom rasmi savat belgisiga uchib boradi (yoy bo'ylab)
export function flyToCart(imgEl) {
  const target = document.querySelector('[data-cart-icon]');
  if (!imgEl || !target || !imgEl.getBoundingClientRect) return;
  const a = imgEl.getBoundingClientRect(), b = target.getBoundingClientRect();
  const size = 56;
  const x0 = a.left + a.width / 2 - size / 2, y0 = a.top + a.height / 2 - size / 2;
  const dx = b.left + b.width / 2 - size / 2 - x0, dy = b.top + b.height / 2 - size / 2 - y0;
  const outer = document.createElement('div'), inner = document.createElement('div');
  Object.assign(outer.style, { position: 'fixed', left: x0 + 'px', top: y0 + 'px', width: size + 'px', height: size + 'px', zIndex: 300, pointerEvents: 'none' });
  Object.assign(inner.style, { width: '100%', height: '100%', borderRadius: '50%', backgroundImage: `url("${imgEl.currentSrc || imgEl.src}")`, backgroundSize: 'cover', backgroundPosition: 'center', border: '2px solid #d6b26a', boxShadow: '0 10px 30px rgba(0,0,0,.55)' });
  outer.appendChild(inner); document.body.appendChild(outer);
  const dur = 760;
  outer.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${dx}px)` }], { duration: dur, easing: 'cubic-bezier(.4,.1,.5,1)', fill: 'forwards' });
  const an = inner.animate([
    { transform: 'translateY(0) scale(1)', opacity: 1 },
    { transform: 'translateY(-70px) scale(1.05)', opacity: 1, offset: 0.32 },
    { transform: `translateY(${dy}px) scale(.28)`, opacity: .55 },
  ], { duration: dur, easing: 'cubic-bezier(.55,0,.8,.6)', fill: 'forwards' });
  an.onfinish = () => { outer.remove(); target.classList.remove('bump'); void target.offsetWidth; target.classList.add('bump'); };
}
