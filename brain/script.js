(() => {
  'use strict';

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const header = document.querySelector('[data-header]');
  const glow = document.querySelector('.cursor-glow');

  document.getElementById('year').textContent = new Date().getFullYear();

  const onScroll = () => header?.classList.toggle('scrolled', window.scrollY > 24);
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  if (!reducedMotion && glow && window.matchMedia('(pointer:fine)').matches) {
    window.addEventListener('pointermove', (event) => {
      glow.style.left = `${event.clientX}px`;
      glow.style.top = `${event.clientY}px`;
    }, { passive: true });
  }

  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      const delay = Number(entry.target.dataset.delay || 0);
      entry.target.style.setProperty('--delay', `${delay}ms`);
      entry.target.classList.add('visible');
      revealObserver.unobserve(entry.target);
    });
  }, { threshold: 0.13, rootMargin: '0px 0px -6% 0px' });
  document.querySelectorAll('.reveal').forEach((el) => revealObserver.observe(el));

  const countObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      const el = entry.target;
      const target = Number(el.dataset.count || 0);
      const suffix = el.dataset.suffix || '';
      if (reducedMotion) {
        el.textContent = `${target}${suffix}`;
      } else {
        const start = performance.now();
        const duration = 1100;
        const tick = (now) => {
          const t = Math.min((now - start) / duration, 1);
          const eased = 1 - Math.pow(1 - t, 3);
          el.textContent = `${Math.round(target * eased)}${suffix}`;
          if (t < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }
      countObserver.unobserve(el);
    });
  }, { threshold: .6 });
  document.querySelectorAll('[data-count]').forEach((el) => countObserver.observe(el));

  if (!reducedMotion && window.matchMedia('(pointer:fine)').matches) {
    document.querySelectorAll('[data-tilt]').forEach((card) => {
      const strength = Number(card.dataset.tiltStrength || 5);
      card.addEventListener('pointermove', (event) => {
        const rect = card.getBoundingClientRect();
        const px = (event.clientX - rect.left) / rect.width;
        const py = (event.clientY - rect.top) / rect.height;
        card.style.transform = `perspective(1100px) rotateX(${(0.5 - py) * strength}deg) rotateY(${(px - 0.5) * strength}deg) translateZ(0)`;
      });
      card.addEventListener('pointerleave', () => {
        card.style.transform = 'perspective(1100px) rotateX(0) rotateY(0)';
      });
    });

    document.querySelectorAll('.magnetic').forEach((button) => {
      button.addEventListener('pointermove', (event) => {
        const rect = button.getBoundingClientRect();
        const x = event.clientX - rect.left - rect.width / 2;
        const y = event.clientY - rect.top - rect.height / 2;
        button.style.transform = `translate(${x * .12}px, ${y * .16}px)`;
      });
      button.addEventListener('pointerleave', () => { button.style.transform = ''; });
    });
  }

  function createNeuralSphere(canvas, options = {}) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const count = options.count || 115;
    const nodes = Array.from({ length: count }, (_, index) => {
      const y = 1 - (index / (count - 1)) * 2;
      const radius = Math.sqrt(1 - y * y);
      const theta = Math.PI * (3 - Math.sqrt(5)) * index;
      return { x: Math.cos(theta) * radius, y, z: Math.sin(theta) * radius };
    });
    let width = 0, height = 0, dpr = 1, phase = 0, active = true;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    new ResizeObserver(resize).observe(canvas);

    const visibilityObserver = new IntersectionObserver(([entry]) => { active = entry.isIntersecting; }, { threshold: 0 });
    visibilityObserver.observe(canvas);

    const draw = () => {
      if (active) {
        ctx.clearRect(0, 0, width, height);
        const cx = width / 2, cy = height / 2;
        const scale = Math.min(width, height) * .39;
        const cosY = Math.cos(phase), sinY = Math.sin(phase);
        const cosX = Math.cos(phase * .43), sinX = Math.sin(phase * .43);
        const projected = nodes.map((n) => {
          let x = n.x * cosY - n.z * sinY;
          let z = n.x * sinY + n.z * cosY;
          let y = n.y * cosX - z * sinX;
          z = n.y * sinX + z * cosX;
          const perspective = 1 / (1.7 - z * .38);
          return { x: cx + x * scale * perspective, y: cy + y * scale * perspective, z, p: perspective };
        });
        for (let i = 0; i < projected.length; i++) {
          const a = projected[i];
          for (let j = i + 1; j < projected.length; j++) {
            const b = projected[j];
            const dx = a.x - b.x, dy = a.y - b.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist < 53) {
              const alpha = (1 - dist / 53) * .22 * Math.max(.35, (a.z + b.z + 2) / 4);
              ctx.beginPath();
              ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
              ctx.strokeStyle = `rgba(104, 231, 255, ${alpha})`;
              ctx.lineWidth = .6;
              ctx.stroke();
            }
          }
        }
        projected.sort((a, b) => a.z - b.z).forEach((p, i) => {
          const alpha = .2 + (p.z + 1) * .25;
          const r = 1 + p.p * 1.7;
          ctx.beginPath();
          ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
          ctx.fillStyle = i % 8 === 0 ? `rgba(185, 140, 255, ${alpha + .2})` : `rgba(116, 244, 255, ${alpha})`;
          ctx.fill();
        });
        if (!reducedMotion) phase += .0027;
      }
      requestAnimationFrame(draw);
    };
    requestAnimationFrame(draw);
  }

  createNeuralSphere(document.getElementById('neuralCanvas'));

  const ctaCanvas = document.getElementById('ctaCanvas');
  if (ctaCanvas) {
    const ctx = ctaCanvas.getContext('2d');
    const particles = Array.from({ length: 44 }, () => ({
      x: Math.random(), y: Math.random(), vx: (Math.random() - .5) * .00035, vy: (Math.random() - .5) * .00035
    }));
    let w = 0, h = 0, dpr = 1;
    const resize = () => {
      const rect = ctaCanvas.getBoundingClientRect();
      w = rect.width; h = rect.height; dpr = Math.min(window.devicePixelRatio || 1, 2);
      ctaCanvas.width = w * dpr; ctaCanvas.height = h * dpr; ctx.setTransform(dpr,0,0,dpr,0,0);
    };
    resize(); new ResizeObserver(resize).observe(ctaCanvas);
    const draw = () => {
      ctx.clearRect(0,0,w,h);
      particles.forEach((p) => {
        p.x += p.vx; p.y += p.vy;
        if (p.x < 0 || p.x > 1) p.vx *= -1;
        if (p.y < 0 || p.y > 1) p.vy *= -1;
      });
      particles.forEach((a, i) => {
        for (let j=i+1;j<particles.length;j++) {
          const b=particles[j], dx=(a.x-b.x)*w, dy=(a.y-b.y)*h, d=Math.hypot(dx,dy);
          if(d<125){ctx.beginPath();ctx.moveTo(a.x*w,a.y*h);ctx.lineTo(b.x*w,b.y*h);ctx.strokeStyle=`rgba(114,244,255,${(1-d/125)*.16})`;ctx.stroke();}
        }
        ctx.beginPath();ctx.arc(a.x*w,a.y*h,1.2,0,Math.PI*2);ctx.fillStyle='rgba(114,244,255,.42)';ctx.fill();
      });
      if (!reducedMotion) requestAnimationFrame(draw);
    };
    draw();
  }

  const modal = document.querySelector('[data-modal]');
  document.querySelectorAll('[data-open-modal]').forEach((button) => button.addEventListener('click', () => modal?.showModal()));
  document.querySelector('[data-close-modal]')?.addEventListener('click', () => modal?.close());
  modal?.addEventListener('click', (event) => { if (event.target === modal) modal.close(); });

  const form = document.getElementById('leadForm');
  const toast = document.querySelector('[data-toast]');
  form?.addEventListener('submit', (event) => {
    event.preventDefault();
    modal?.close();
    form.reset();
    toast?.classList.add('show');
    window.setTimeout(() => toast?.classList.remove('show'), 4200);
  });
})();
