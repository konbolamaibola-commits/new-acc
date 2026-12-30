/* Palindroid interactive layer: pointer-reactive depth, section objects and live previews. */
(() => {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(pointer: fine)').matches;
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

  // The main hero sculpture responds to clicks as well as cursor movement.
  const heroArt = $('.hero-art');
  const heroCore = $('.art-core');
  if (heroArt && heroCore) {
    const heroToggle = document.createElement('button');
    heroToggle.type = 'button';
    heroToggle.className = 'hero-object-toggle';
    heroToggle.setAttribute('aria-label', 'Change the Palindroid hero object');
    heroToggle.title = 'Click to change the object';
    heroCore.append(heroToggle);
    const caption = $('.core-caption', heroCore);
    let heroMode = 0;
    const heroModes = ['IDEAS IN|MOTION', 'DESIGN IN|MOTION', 'BUILT TO|MOVE'];
    heroToggle.addEventListener('click', () => {
      heroMode = (heroMode + 1) % heroModes.length;
      heroArt.classList.toggle('hero-mode-alt', heroMode === 1);
      heroArt.classList.toggle('hero-mode-bold', heroMode === 2);
      if (caption) caption.innerHTML = heroModes[heroMode].split('|').join('<br>');
      heroToggle.setAttribute('aria-label', `Hero object mode ${heroMode + 1} of ${heroModes.length}. Click to change.`);
    });
  }

  const sceneCopy = [
    ['about', 'Studio prism', ['CLARITY', 'IDENTITY', 'DIRECTION']],
    ['services', 'Service orbit', ['DESIGN', 'BUILD', 'GROW']],
    ['work', 'Concept sphere', ['FORM', 'COLOUR', 'MOTION']],
    ['process', 'Process dial', ['DISCOVER', 'CREATE', 'LAUNCH']],
    ['approach', 'Pricing orbit', ['SIMPLE', 'STANDARD', 'ADVANCED']],
    ['manifesto', 'Studio mark', ['LESS NOISE', 'MORE MEANING', 'BETTER DIGITAL']],
    ['contact', 'Signal object', ['START A CHAT', 'SHARE AN IDEA', 'MAKE IT REAL']]
  ];

  // A different interactive object belongs to each main-page section.
  sceneCopy.forEach(([id, label, states], index) => {
    const section = id === 'manifesto' ? $('.manifesto') : document.getElementById(id);
    if (!section || $('.section-scene', section)) return;
    section.classList.add('has-scene-object');
    const scene = document.createElement('button');
    scene.type = 'button';
    scene.className = `section-scene scene-style-${index + 1}`;
    scene.setAttribute('aria-label', `${label}. Activate to change its form.`);
    scene.setAttribute('aria-pressed', 'false');
    scene.innerHTML = `<span class="scene-geometry" aria-hidden="true"><i></i><i></i><i></i><b></b></span><span class="scene-caption">${label} <b>↻</b></span><span class="scene-state" aria-live="polite">${states[0]}</span>`;
    scene.dataset.states = JSON.stringify(states);
    scene.dataset.state = '0';
    section.prepend(scene);
  });

  // The decorative objects are actual controls: each click changes the object's form and label.
  $$('.section-scene').forEach((scene) => {
    scene.addEventListener('click', () => {
      const states = JSON.parse(scene.dataset.states || '[]');
      const next = (Number(scene.dataset.state || 0) + 1) % Math.max(states.length, 1);
      scene.dataset.state = String(next);
      scene.classList.remove('is-changing');
      void scene.offsetWidth;
      scene.classList.add('is-changing');
      scene.classList.toggle('is-variant', next % 2 === 1);
      scene.querySelector('.scene-state').textContent = states[next] || 'IN MOTION';
      scene.setAttribute('aria-pressed', 'true');
      scene.setAttribute('aria-label', `${scene.getAttribute('aria-label').split('. Activate')[0]}. Current mode: ${states[next]}. Activate to change.`);
    });
  });

  // Pointer tilt uses CSS variables so the existing card layout and controls stay intact.
  const tiltTargets = $$('.service-card, .work-card, .price-card, .process-item, .assist-suggestion, .assist-chat-panel');
  if (!reduceMotion && finePointer) {
    tiltTargets.forEach((card) => {
      card.classList.add('pointer-depth');
      card.addEventListener('pointermove', (event) => {
        const rect = card.getBoundingClientRect();
        const x = (event.clientX - rect.left) / rect.width;
        const y = (event.clientY - rect.top) / rect.height;
        card.style.setProperty('--pointer-x', `${Math.round(x * 100)}%`);
        card.style.setProperty('--pointer-y', `${Math.round(y * 100)}%`);
        card.style.setProperty('--tilt-x', `${(0.5 - y) * 5}deg`);
        card.style.setProperty('--tilt-y', `${(x - 0.5) * 7}deg`);
      }, { passive: true });
      card.addEventListener('pointerleave', () => {
        card.style.setProperty('--tilt-x', '0deg');
        card.style.setProperty('--tilt-y', '0deg');
      });
    });
  }

  // Concept cards change their visual treatment when the small preview control is clicked.
  $$('.work-card').forEach((card, index) => {
    const visual = $('.work-visual', card);
    if (!visual) return;
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'concept-cycle';
    toggle.textContent = 'Change direction ↻';
    toggle.setAttribute('aria-label', 'Change this concept preview direction');
    visual.append(toggle);
    let mode = 0;
    toggle.addEventListener('click', (event) => {
      event.stopPropagation();
      mode = (mode + 1) % 3;
      card.dataset.conceptMode = String(mode);
      visual.classList.remove('concept-mode-0', 'concept-mode-1', 'concept-mode-2');
      visual.classList.add(`concept-mode-${mode}`);
      toggle.textContent = ['Change direction ↻', 'Try another mood ↻', 'Return to original ↻'][mode];
    });
  });

  // Process rows become accessible, expandable steps with useful extra detail.
  const processDetails = [
    'We clarify the audience, the main goal, and the one action visitors should take. You can begin with a rough idea; you do not need a finished brief.',
    'We map the pages, content and features into a practical scope, then agree on the right starting estimate before the build.',
    'The visual direction and working pages take shape together. Feedback is used to refine navigation, content, responsive layouts and interactions.',
    'We check the site on desktop and mobile, review forms and key journeys, then prepare the finished experience for launch.'
  ];
  $$('.process-item').forEach((item, index) => {
    item.classList.add('process-expandable');
    item.setAttribute('role', 'button');
    item.setAttribute('tabindex', '0');
    item.setAttribute('aria-expanded', 'false');
    const detail = document.createElement('p');
    detail.className = 'process-extra';
    detail.textContent = processDetails[index] || processDetails[0];
    item.append(detail);
    const activate = () => {
      const willOpen = !item.classList.contains('is-expanded');
      $$('.process-item.is-expanded').forEach((openItem) => {
        openItem.classList.remove('is-expanded');
        openItem.setAttribute('aria-expanded', 'false');
      });
      if (willOpen) {
        item.classList.add('is-expanded');
        item.setAttribute('aria-expanded', 'true');
      }
    };
    item.addEventListener('click', (event) => {
      if (event.target.closest('a,button,input,select,textarea')) return;
      activate();
    });
    item.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        activate();
      }
    });
  });

  // Clicking the open area of a pricing card selects the matching plan, just like its CTA.
  $$('.price-card').forEach((card) => {
    card.classList.add('price-card-actionable');
    card.tabIndex = 0;
    card.setAttribute('aria-label', `Select ${$('.price-kicker', card)?.textContent || 'website'} plan. Activate to open its enquiry.`);
    card.addEventListener('click', (event) => {
      if (event.target.closest('button,a,input,select,textarea')) return;
      $('.plan-request', card)?.click();
    });
    card.addEventListener('keydown', (event) => {
      if ((event.key === 'Enter' || event.key === ' ') && event.target === card) { event.preventDefault(); $('.plan-request', card)?.click(); }
    });
  });

  // Assist page has its own idea-orbit object; each click changes the planning lens.
  const assistIntro = $('.assist-intro');
  if (assistIntro) {
    const orbit = document.createElement('button');
    orbit.type = 'button';
    orbit.className = 'assist-idea-orbit';
    orbit.setAttribute('aria-label', 'Idea orbit. Click to cycle the planning focus.');
    orbit.innerHTML = '<span class="idea-planet" aria-hidden="true">P.</span><i class="idea-ring idea-ring-one"></i><i class="idea-ring idea-ring-two"></i><span class="idea-orbit-label">IDEAS IN MOTION</span><span class="idea-orbit-state">STRUCTURE</span>';
    orbit.dataset.states = JSON.stringify([
      ['STRUCTURE', 'Help me plan the pages and structure for my website.'],
      ['DESIGN', 'Help me explore a visual direction, style and interactive details for my website.'],
      ['PURPOSE', 'Help me define the main goal and visitor journey for my website.']
    ]);
    orbit.dataset.state = '0';
    assistIntro.append(orbit);
    orbit.addEventListener('click', () => {
      const states = JSON.parse(orbit.dataset.states);
      const next = (Number(orbit.dataset.state) + 1) % states.length;
      orbit.dataset.state = String(next);
      orbit.classList.toggle('is-shifted', next !== 0);
      $('.idea-orbit-state', orbit).textContent = states[next][0];
      orbit.setAttribute('aria-label', `Planning focus: ${states[next][0]}. Click to cycle the focus.`);
      const input = $('#chat-input');
      const chatForm = $('#chat-form');
      if (input) {
        input.value = states[next][1];
        input.focus({ preventScroll: true });
      }
      $('.assist-intro')?.classList.add('idea-focus-changed');
      window.setTimeout(() => $('.assist-intro')?.classList.remove('idea-focus-changed'), 550);
      // The object prepares a prompt; the user chooses when to send it.
      orbit.dataset.readyPrompt = 'true';
      orbit.title = 'Prompt placed in the message box. Press Send when ready.';
    });
  }

  // The 3D objects lean toward the cursor, then settle back when it leaves.
  if (!reduceMotion && finePointer) {
    $$('.section-scene, .assist-idea-orbit').forEach((object) => {
      const target = $('.scene-geometry, .idea-planet', object);
      if (!target) return;
      object.addEventListener('pointermove', (event) => {
        const rect = object.getBoundingClientRect();
        const x = (event.clientX - rect.left) / rect.width - 0.5;
        const y = (event.clientY - rect.top) / rect.height - 0.5;
        target.style.setProperty('--object-tilt-x', `${-y * 22}deg`);
        target.style.setProperty('--object-tilt-y', `${x * 28}deg`);
      }, { passive: true });
      object.addEventListener('pointerleave', () => {
        target.style.setProperty('--object-tilt-x', '0deg');
        target.style.setProperty('--object-tilt-y', '0deg');
      });
    });
  }

  // A gentle pointer spotlight follows the cursor without replacing the native cursor.
  if (!reduceMotion && finePointer) {
    let pointerFrame = 0;
    document.addEventListener('pointermove', (event) => {
      cancelAnimationFrame(pointerFrame);
      pointerFrame = requestAnimationFrame(() => {
        document.documentElement.style.setProperty('--pointer-glow-x', `${event.clientX}px`);
        document.documentElement.style.setProperty('--pointer-glow-y', `${event.clientY}px`);
      });
    }, { passive: true });
  }

  // Reveal headings and supporting copy as each section enters view.
  if (!reduceMotion && 'IntersectionObserver' in window) {
    const reveal = $$('.intro-grid, .section-heading-row, .process-heading, .contact-grid, .manifesto p, .assist-intro, .assist-chat-panel');
    reveal.forEach((node) => node.classList.add('experience-reveal'));
    const observer = new IntersectionObserver((entries, current) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('experience-visible');
          current.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -24px 0px' });
    reveal.forEach((node) => observer.observe(node));
  }

  // Active navigation follows the section currently in view.
  const navLinks = $$('.main-nav a[href^="#"]');
  if (navLinks.length && 'IntersectionObserver' in window) {
    const sections = navLinks.map((link) => document.querySelector(link.getAttribute('href'))).filter(Boolean);
    const navObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        navLinks.forEach((link) => link.classList.toggle('is-current', link.getAttribute('href') === `#${entry.target.id}`));
      });
    }, { rootMargin: '-28% 0px -58% 0px' });
    sections.forEach((section) => navObserver.observe(section));
  }

  // Tiny tactile response for primary actions; does not intercept existing application handlers.
  $$('button').forEach((button) => {
    button.addEventListener('pointerdown', (event) => {
      if (event.pointerType === 'mouse' && !reduceMotion) {
        button.classList.remove('is-pressed');
        void button.offsetWidth;
        button.classList.add('is-pressed');
        window.setTimeout(() => button.classList.remove('is-pressed'), 360);
      }
    });
  });
})();
