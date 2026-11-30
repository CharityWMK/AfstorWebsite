(() => {
  const root = document.documentElement;
  const header = document.querySelector('#site-header');
  const nav = document.querySelector('#site-nav');
  const menuToggle = document.querySelector('.menu-toggle');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const desktopNav = window.matchMedia('(min-width: 1100px)');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');

  /* ---------- Header state ---------- */
  const onScroll = () => header && header.classList.toggle('is-scrolled', window.scrollY > 8);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------- Mobile drawer ---------- */
  function setMenu(open) {
    if (!menuToggle || !nav) return;
    if (open && header) {
      root.style.setProperty('--drawer-top', `${Math.max(0, header.getBoundingClientRect().bottom)}px`);
    }
    menuToggle.setAttribute('aria-expanded', String(open));
    menuToggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    nav.classList.toggle('is-open', open);
    document.body.classList.toggle('nav-open', open);
  }

  if (menuToggle) {
    menuToggle.addEventListener('click', () => setMenu(menuToggle.getAttribute('aria-expanded') !== 'true'));
  }
  desktopNav.addEventListener('change', (e) => { if (e.matches) setMenu(false); });

  /* ---------- "Who we serve" mega menu ---------- */
  const megaTriggers = [...document.querySelectorAll('.nav-trigger')];
  let hoverTimer;

  function setMega(trigger, open) {
    trigger.setAttribute('aria-expanded', String(open));
  }
  function closeAllMega(except) {
    megaTriggers.forEach((t) => { if (t !== except) setMega(t, false); });
  }

  megaTriggers.forEach((trigger) => {
    const item = trigger.closest('.has-mega');
    trigger.addEventListener('click', () => {
      const open = trigger.getAttribute('aria-expanded') !== 'true';
      closeAllMega(trigger);
      setMega(trigger, open);
    });
    item.addEventListener('mouseenter', () => {
      if (!desktopNav.matches || !finePointer.matches) return;
      clearTimeout(hoverTimer);
      closeAllMega(trigger);
      setMega(trigger, true);
    });
    item.addEventListener('mouseleave', () => {
      if (!desktopNav.matches || !finePointer.matches) return;
      hoverTimer = setTimeout(() => setMega(trigger, false), 180);
    });
    item.addEventListener('focusout', (e) => {
      if (desktopNav.matches && !item.contains(e.relatedTarget)) setMega(trigger, false);
    });
  });

  document.addEventListener('click', (e) => {
    if (!e.target.closest('.has-mega')) closeAllMega();
    if (e.target.closest('.site-nav a')) setMenu(false);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const openTrigger = megaTriggers.find((t) => t.getAttribute('aria-expanded') === 'true');
    if (openTrigger) {
      setMega(openTrigger, false);
      openTrigger.focus();
    } else if (menuToggle && menuToggle.getAttribute('aria-expanded') === 'true') {
      setMenu(false);
      menuToggle.focus();
    }
  });

  /* ---------- Hero rotating phrase ---------- */
  // Each phrase shows for ~3s, then a 0.6s slide-and-fade (CSS) to the next.
  // Stops for reduced-motion users and pauses while the tab is hidden.
  const heroRotator = document.querySelector('[data-hero-rotator]');
  if (heroRotator && !reduceMotion) {
    const phrases = [...heroRotator.querySelectorAll('.hero-phrase')];
    const HOLD = 3000;
    const SWAP = 600;
    let current = 0;
    let timer = null;

    const advance = () => {
      const leaving = phrases[current];
      current = (current + 1) % phrases.length;
      leaving.classList.remove('is-active');
      leaving.classList.add('is-leaving');
      phrases[current].classList.remove('is-leaving');
      phrases[current].classList.add('is-active');
      setTimeout(() => leaving.classList.remove('is-leaving'), SWAP);
      schedule();
    };
    const schedule = () => { timer = setTimeout(advance, HOLD + SWAP); };
    const stop = () => { clearTimeout(timer); timer = null; };

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stop();
      else if (!timer) schedule();
    });
    if (phrases.length > 1) schedule();
  }

  /* ---------- Scroll reveal ---------- */
  const revealEls = [...document.querySelectorAll('.reveal')];
  if ('IntersectionObserver' in window && !reduceMotion) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        io.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    revealEls.forEach((el) => {
      const siblings = [...el.parentElement.children].filter((c) => c.classList.contains('reveal'));
      el.style.setProperty('--reveal-delay', `${Math.min(siblings.indexOf(el), 4) * 0.08}s`);
      io.observe(el);
    });
  } else {
    revealEls.forEach((el) => el.classList.add('is-visible'));
  }

  /* ---------- Sub-navigation scrollspy ---------- */
  const subLinks = [...document.querySelectorAll('.subnav a[href^="#"]')];
  if (subLinks.length && 'IntersectionObserver' in window) {
    const map = new Map();
    subLinks.forEach((a) => {
      const target = document.querySelector(a.getAttribute('href'));
      if (target) map.set(target, a);
    });
    const spy = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        subLinks.forEach((a) => a.classList.remove('is-active'));
        const link = map.get(entry.target);
        if (link) {
          link.classList.add('is-active');
          link.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        }
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    map.forEach((_, section) => spy.observe(section));
  }

  /* ---------- Institutional savings estimate ---------- */
  document.querySelectorAll('[data-savings-calc]').forEach((calc) => {
    const input = calc.querySelector('input');
    const out = calc.querySelector('[data-calc-out]');
    const fmt = new Intl.NumberFormat('en-KE');
    const update = () => {
      const weekly = Math.min(100000000, Math.max(0, Number(input.value) || 0));
      out.textContent = `KES ${fmt.format(Math.round(weekly * 52))}`;
    };
    calc.addEventListener('submit', (e) => e.preventDefault());
    input.addEventListener('input', update);
    update();
  });

  /* ---------- Footer year ---------- */
  document.querySelectorAll('[data-year]').forEach((el) => { el.textContent = new Date().getFullYear(); });

  /* ---------- Enquiry forms (Web3Forms) ----------
     Every form posts JSON to Web3Forms with the access key for its stakeholder type. Keys and
     routing live in js/forms-config.js only. User input is only ever written to the page with
     textContent, and Google Analytics only ever receives the stakeholder type. */
  const forms = [...document.querySelectorAll('[data-enquiry-form]')];
  const CONFIG = window.AFSTOR_FORMS || null;
  const MIN_FILL_MS = 3000;
  const RATE_LIMIT_MS = 60000;
  const RATE_KEY = 'afstor_last_enquiry';
  const SEND_TIMEOUT_MS = 20000;
  const pageLoadedAt = Date.now();
  const PHONE = { label: '+254 181 100 200', href: 'tel:+254181100200' };
  const WHATSAPP = 'https://wa.me/254181100200?text=' + encodeURIComponent("Hi Afstor, I tried to send an enquiry on your website but it didn't go through.");
  const GENERIC_ERROR = 'Something went wrong. Please try again or reach us on WhatsApp/phone.';

  const TEXT_RE = /^[\p{L}\p{M}\p{N}][\p{L}\p{M}\p{N} &.,'’()/:+#%-]*$/u;
  const PLACE_RE = /^[\p{L}\p{M}][\p{L}\p{M}\p{N} ,.'’()/-]*$/u;
  const RULES = {
    name: { re: /^[\p{L}\p{M}][\p{L}\p{M}' .’-]*$/u, msg: 'Use letters, spaces, hyphens or apostrophes only.' },
    organisation: { re: TEXT_RE, msg: 'Please remove unusual symbols.' },
    role: { re: TEXT_RE, msg: 'Please remove unusual symbols.' },
    current_reach: { re: TEXT_RE, msg: 'Please remove unusual symbols.' },
    current_products: { re: TEXT_RE, msg: 'Please remove unusual symbols.' },
    county: { re: PLACE_RE, msg: 'Use letters and spaces only.' },
    geography: { re: PLACE_RE, msg: 'Use letters and spaces only.' }
  };

  /* Kenyan formats (07xx, 01xx, +254 / 254) plus international numbers written with a leading +. */
  function isValidPhone(value) {
    if (!/^\+?[0-9][0-9 -]{6,18}[0-9]$/.test(value)) return false;
    const digits = value.replace(/\D/g, '');
    if (value.startsWith('+')) {
      return digits.startsWith('254') ? /^254[17]\d{8}$/.test(digits) : digits.length >= 8 && digits.length <= 15;
    }
    if (digits.startsWith('0')) return /^0[17]\d{8}$/.test(digits);
    return /^254[17]\d{8}$/.test(digits);
  }

  const activeFields = (form) => [...form.querySelectorAll('input, select, textarea')]
    .filter((f) => f.type !== 'hidden' && f.name && f.name !== 'botcheck' && !f.matches(':disabled'));

  function validateField(field) {
    const isBox = field.type === 'checkbox';
    const value = isBox ? '' : field.value.trim();
    const rule = RULES[field.name];
    let message = '';
    if (isBox) {
      if (field.required && !field.checked) message = 'Please tick this box so we can respond to your enquiry.';
    } else if (field.required && !value) {
      message = 'This field is required.';
    } else if (value && field.maxLength > 0 && value.length > field.maxLength) {
      message = `Please use no more than ${field.maxLength} characters.`;
    } else if (field.name === 'name' && value.length < 2) {
      message = 'Enter a name with at least 2 characters.';
    } else if (field.name === 'email' && value && !/^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[^\s@<>()[\]\\,;:"]{2,}$/.test(value)) {
      message = 'Enter a valid email address.';
    } else if (field.name === 'phone' && value && !isValidPhone(value)) {
      message = 'Enter a valid phone number, e.g. 0712 345 678, 0110 123 456 or +254 712 345 678.';
    } else if (field.type === 'number' && value && (!/^\d+$/.test(value) || Number(value) < Number(field.min || 0) || Number(value) > Number(field.max || Infinity))) {
      message = 'Enter a whole number.';
    } else if (rule && value && !rule.re.test(value)) {
      message = rule.msg;
    } else if (field.tagName === 'SELECT' && ![...field.options].some((o) => o.value === field.value && !o.disabled)) {
      message = 'Choose one of the listed options.';
    } else if (field.name === 'message' && field.required && value.length < 10) {
      message = 'Please tell us a little more (at least 10 characters).';
    }
    field.setAttribute('aria-invalid', String(Boolean(message)));
    const error = field.id && document.getElementById(`${field.id}-error`);
    if (error) error.textContent = message;
    return !message;
  }

  function clearErrors(form) {
    form.querySelectorAll('[aria-invalid]').forEach((f) => f.setAttribute('aria-invalid', 'false'));
    form.querySelectorAll('.field-error').forEach((e) => { e.textContent = ''; });
    showError(form, '');
  }

  /* Form-level message. Text only; the optional phone/WhatsApp links are built as elements. */
  function showError(form, text, withContacts = false) {
    const box = form.querySelector('[data-form-error]');
    if (!box) return;
    box.replaceChildren();
    if (!text) return;
    const line = document.createElement('span');
    line.textContent = text;
    box.append(line);
    if (withContacts) {
      const links = document.createElement('span');
      links.className = 'form-status-contacts';
      const call = document.createElement('a');
      call.href = PHONE.href;
      call.textContent = `Call ${PHONE.label}`;
      const chat = document.createElement('a');
      chat.href = WHATSAPP;
      chat.target = '_blank';
      chat.rel = 'noopener noreferrer';
      chat.textContent = 'Chat on WhatsApp';
      links.append(call, chat);
      box.append(links);
    }
  }

  function setupSegmented(form) {
    const select = form.querySelector('select[name="audience"]');
    const groups = [...form.querySelectorAll('[data-audience-fields]')];
    const message = form.querySelector('textarea[name="message"]');
    const optionalTag = form.querySelector('[data-message-optional]');
    const messageRequiredFor = ['support', 'general'];

    const apply = () => {
      groups.forEach((group) => {
        const on = group.dataset.audienceFields === select.value;
        group.hidden = !on;
        group.disabled = !on;
      });
      const needsMessage = messageRequiredFor.includes(select.value);
      if (message) message.required = needsMessage;
      if (optionalTag) optionalTag.hidden = needsMessage;
    };

    /* ?audience= can only pick one of the existing options; it is never written into the page. */
    const requested = new URLSearchParams(window.location.search).get('audience');
    if (requested && [...select.options].some((o) => o.value === requested)) select.value = requested;
    select.addEventListener('change', apply);
    apply();
    form.afstorApplyAudience = apply;
  }

  /* Pathway forms name their stakeholder type; the Contact form takes it from the "I am a…" choice.
     Anything missing or unrecognised is routed with the fallback (Household) key. */
  function stakeholderFor(form) {
    let key = form.dataset.stakeholder;
    const selectName = form.dataset.stakeholderSelect;
    if (selectName) {
      const choice = form.elements[selectName] ? form.elements[selectName].value : '';
      key = Object.prototype.hasOwnProperty.call(CONFIG.contactOptions, choice) ? CONFIG.contactOptions[choice] : '';
    }
    return Object.prototype.hasOwnProperty.call(CONFIG.stakeholders, key) ? key : CONFIG.fallback;
  }

  /* The visible label is used as the field name in the email, e.g. "County / town". */
  function labelText(form, field) {
    const label = field.id && form.querySelector(`label[for="${CSS.escape(field.id)}"]`);
    if (!label) return field.name;
    const copy = label.cloneNode(true);
    copy.querySelectorAll('[aria-hidden="true"], .optional').forEach((el) => el.remove());
    return copy.textContent.replace(/\s+/g, ' ').trim() || field.name;
  }

  function buildPayload(form, key) {
    const stakeholder = CONFIG.stakeholders[key];
    const payload = {
      access_key: stakeholder.accessKey,
      subject: `New ${stakeholder.label} enquiry – Afstor website`,
      from_name: CONFIG.fromName,
      stakeholder_type: key,
      page_url: window.location.origin + window.location.pathname
    };
    activeFields(form).forEach((field) => {
      if (field.type === 'checkbox') {
        if (field.name === 'consent') payload.Consent = field.checked ? 'Agreed to the Privacy Policy' : 'Not given';
        return;
      }
      const value = field.tagName === 'SELECT'
        ? (field.selectedOptions[0] ? field.selectedOptions[0].textContent.trim() : '')
        : field.value.trim();
      if (!value) return;
      if (field.name === 'name' || field.name === 'email') payload[field.name] = value; // Web3Forms uses these for the sender and Reply-To
      else payload[labelText(form, field)] = value;
    });
    const token = captchaToken(form);
    if (token) payload['h-captcha-response'] = token;
    return payload;
  }

  /* ---------- hCaptcha (Web3Forms' free integration), loaded only when a form is near ---------- */
  const captcha = { state: 'idle', widgets: new Map() };
  const captchaOn = () => Boolean(CONFIG && CONFIG.hcaptcha && CONFIG.hcaptcha.enabled && CONFIG.hcaptcha.siteKey);

  function renderCaptchas() {
    if (!window.hcaptcha) return;
    forms.forEach((form) => {
      const slot = form.querySelector('[data-captcha]');
      if (!slot || captcha.widgets.has(form)) return;
      try {
        captcha.widgets.set(form, window.hcaptcha.render(slot, {
          sitekey: CONFIG.hcaptcha.siteKey,
          size: window.innerWidth < 360 ? 'compact' : 'normal',
          callback: () => { const err = form.querySelector('#f-captcha-error'); if (err) err.textContent = ''; }
        }));
      } catch {
        captcha.state = 'failed';
      }
    });
  }

  function loadCaptcha() {
    if (!captchaOn() || captcha.state !== 'idle') return;
    captcha.state = 'loading';
    window.afstorHcaptchaReady = () => { captcha.state = 'ready'; renderCaptchas(); };
    const script = document.createElement('script');
    script.src = 'https://js.hcaptcha.com/1/api.js?render=explicit&recaptchacompat=off&onload=afstorHcaptchaReady';
    script.async = true;
    script.addEventListener('error', () => { captcha.state = 'failed'; });
    document.head.appendChild(script);
  }

  function captchaToken(form) {
    if (!captcha.widgets.has(form) || !window.hcaptcha) return '';
    try { return window.hcaptcha.getResponse(captcha.widgets.get(form)) || ''; } catch { return ''; }
  }

  function resetCaptcha(form) {
    if (!captcha.widgets.has(form) || !window.hcaptcha) return;
    try { window.hcaptcha.reset(captcha.widgets.get(form)); } catch { /* ignore */ }
  }

  if (forms.length && captchaOn()) {
    if ('IntersectionObserver' in window) {
      const near = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) { near.disconnect(); loadCaptcha(); }
      }, { rootMargin: '600px 0px' });
      forms.forEach((form) => near.observe(form));
    }
    forms.forEach((form) => form.addEventListener('focusin', loadCaptcha, { once: true }));
  }

  /* ---------- Client-side rate limit: one enquiry per browser per minute ---------- */
  function lastSentAt() {
    try { return Number(window.localStorage.getItem(RATE_KEY)) || 0; } catch { return 0; }
  }
  function markSent() {
    try { window.localStorage.setItem(RATE_KEY, String(Date.now())); } catch { /* storage blocked */ }
  }

  async function send(payload) {
    const controller = 'AbortController' in window ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), SEND_TIMEOUT_MS) : 0;
    try {
      const response = await fetch(CONFIG.endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload),
        credentials: 'omit',
        signal: controller ? controller.signal : undefined
      });
      let result = null;
      try { result = await response.json(); } catch { result = null; }
      return Boolean(response.ok && result && result.success === true);
    } finally {
      clearTimeout(timer);
    }
  }

  function svgIcon(name) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'icon');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', `#i-${name}`);
    svg.append(use);
    return svg;
  }

  /* Replaces the form with a thank-you panel. The visitor's name is set with textContent only. */
  function showThanks(form, key, firstName) {
    const panel = document.createElement('div');
    panel.className = 'enquiry-form card form-thanks';
    panel.tabIndex = -1;
    panel.setAttribute('role', 'status');
    const titleId = `${form.id || 'enquiry'}-thanks-title`;
    panel.setAttribute('aria-labelledby', titleId);

    const badge = document.createElement('span');
    badge.className = 'icon-badge';
    badge.append(svgIcon('check'));
    const title = document.createElement('h3');
    title.id = titleId;
    title.textContent = `Thank you${firstName ? `, ${firstName}` : ''}!`;
    const body = document.createElement('p');
    body.textContent = CONFIG.stakeholders[key].thanks;
    const help = document.createElement('p');
    help.append('Need us sooner? Call ');
    const call = document.createElement('a');
    call.href = PHONE.href;
    call.textContent = PHONE.label;
    help.append(call, '.');
    const again = document.createElement('button');
    again.type = 'button';
    again.className = 'btn btn-ghost';
    again.textContent = 'Send another enquiry';
    again.addEventListener('click', () => {
      panel.remove();
      form.hidden = false;
      const first = activeFields(form)[0];
      if (first) first.focus();
    });

    panel.append(badge, title, body, help, again);
    form.hidden = true;
    form.after(panel);
    panel.focus();
  }

  forms.forEach((form) => {
    if (form.hasAttribute('data-segmented')) setupSegmented(form);
    /* Inline errors are announced to screen readers as they appear. */
    form.querySelectorAll('.field-error').forEach((e) => e.setAttribute('aria-live', 'polite'));

    form.addEventListener('input', (e) => {
      if (e.target.getAttribute('aria-invalid') === 'true') validateField(e.target);
    });
    form.addEventListener('change', (e) => {
      if (e.target.type === 'checkbox' && e.target.name !== 'botcheck') validateField(e.target);
    });
    form.addEventListener('focusout', (e) => {
      /* Skip when focus is moving to the submit button: removing an error message here would
         shift the layout under the pointer and the click would miss. Submit validates anyway. */
      if (e.relatedTarget && e.relatedTarget.matches && e.relatedTarget.matches('button[type="submit"]')) return;
      if (e.target.matches('input, select, textarea') && e.target.type !== 'checkbox' && e.target.value.trim()) validateField(e.target);
    });

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (form.dataset.sending === 'true') return;
      const button = form.querySelector('button[type="submit"]');
      const captchaError = form.querySelector('#f-captcha-error');
      showError(form, '');
      if (captchaError) captchaError.textContent = '';

      if (!CONFIG) { showError(form, GENERIC_ERROR, true); return; }

      const fields = activeFields(form);
      const valid = fields.map(validateField).every(Boolean);
      if (!valid) {
        showError(form, 'Please check the highlighted fields.');
        const first = fields.find((f) => f.getAttribute('aria-invalid') === 'true');
        if (first) first.focus();
        return;
      }

      const key = stakeholderFor(form);
      const firstName = (form.querySelector('[name="name"]')?.value || '').trim().split(/\s+/)[0].slice(0, 40);

      /* Honeypot: real visitors never see or tick this box. Pretend it worked and send nothing. */
      const trap = form.querySelector('[name="botcheck"]');
      if (trap && trap.checked) { showThanks(form, key, ''); return; }

      if (Date.now() - pageLoadedAt < MIN_FILL_MS) {
        showError(form, 'That was quick! Please check your details, then press send again.');
        return;
      }
      const sinceLast = Date.now() - lastSentAt();
      if (sinceLast >= 0 && sinceLast < RATE_LIMIT_MS) {
        showError(form, 'You have just sent an enquiry. Please wait a minute before sending another.', true);
        return;
      }
      if (captcha.widgets.has(form) && !captchaToken(form)) {
        if (captchaError) captchaError.textContent = 'Please tick the "I am human" box before sending.';
        const frame = form.querySelector('[data-captcha] iframe');
        if (frame) frame.focus();
        return;
      }

      const label = button.textContent;
      form.dataset.sending = 'true';
      button.disabled = true;
      button.setAttribute('aria-busy', 'true');
      button.textContent = 'Sending…';

      let ok = false;
      try {
        ok = await send(buildPayload(form, key));
      } catch {
        ok = false;
      } finally {
        delete form.dataset.sending;
        button.disabled = false;
        button.removeAttribute('aria-busy');
        button.textContent = label;
        resetCaptcha(form); // hCaptcha tokens are single-use
      }

      if (!ok) {
        showError(form, GENERIC_ERROR, true); // the visitor's entries are kept
        return;
      }

      markSent();
      /* Analytics: only after Web3Forms confirms success, and only the stakeholder type. */
      if (window.afstorAnalytics) window.afstorAnalytics.track('generate_lead', { stakeholder_type: key });
      form.reset();
      clearErrors(form);
      if (form.afstorApplyAudience) form.afstorApplyAudience();
      showThanks(form, key, firstName);
    });
  });

  /* Share buttons: share the URL the reader is actually on (falls back to the static href) */
  const shareTargets = {
    linkedin: (u) => `https://www.linkedin.com/sharing/share-offsite/?url=${u}`,
    x: (u, t) => `https://twitter.com/intent/tweet?url=${u}&text=${t}`,
    whatsapp: (u, t) => `https://wa.me/?text=${t}%20${u}`,
    facebook: (u) => `https://www.facebook.com/sharer/sharer.php?u=${u}`
  };
  if (/^https?:$/.test(window.location.protocol)) {
    const url = encodeURIComponent(window.location.href.split('#')[0]);
    const title = encodeURIComponent(document.querySelector('h1')?.textContent.trim() || document.title);
    document.querySelectorAll('[data-share]').forEach((a) => {
      const build = shareTargets[a.dataset.share];
      if (build) a.href = build(url, title);
    });
  }

  /* Links such as "Start with a deposit" pre-select an option in the page's form */
  document.querySelectorAll('[data-prefill]').forEach((link) => {
    link.addEventListener('click', () => {
      const target = document.querySelector(link.getAttribute('href'));
      const form = target && (target.matches('form') ? target : target.querySelector('form'));
      if (!form) return;
      const [name, value] = link.dataset.prefill.split('=');
      const field = form.querySelector(`[name="${name}"]`);
      if (field) field.value = value;
    });
  });
})();
