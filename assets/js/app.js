/* ============================================================
   app.js — логика открытки: интро, отсчёт, переходы, интерактив
   ============================================================ */
(function () {
  'use strict';

  const NY = window.NY || {};
  const doc = document;
  const body = doc.body;
  const reduceMotion = NY.motionQuery || window.matchMedia('(prefers-reduced-motion: reduce)');
  const NEW_YEAR = 2027;

  const $ = function (selector, scope) { return (scope || doc).querySelector(selector); };
  const $$ = function (selector, scope) { return Array.prototype.slice.call((scope || doc).querySelectorAll(selector)); };
  const pad = function (n) { return String(n).padStart(2, '0'); };
  const clamp = function (v, min, max) { return Math.min(max, Math.max(min, v)); };
  const plural = function (n, one, few, many) {
    const n10 = n % 10;
    const n100 = n % 100;
    if (n10 === 1 && n100 !== 11) return one;
    if (n10 >= 2 && n10 <= 4 && (n100 < 12 || n100 > 14)) return few;
    return many;
  };

  /* ---------- Подготовка декоративных элементов ---------- */
  if (NY.seedStarfields) NY.seedStarfields();
  if (NY.seedGlobeSnow) NY.seedGlobeSnow();
  if (NY.seedIntroSnow) NY.seedIntroSnow();
  if (NY.FX) NY.FX.init($('#fx'));
  const snow = NY.Snowfall ? new NY.Snowfall($('#snow')) : null;

  /* ============================================================
     ИНТРО
     ============================================================ */
  const intro = $('#intro');
  const page = $('#page');
  const openGift = $('#openGift');
  const heroTitle = $('#heroTitle');
  const header = $('#siteHeader');
  let opened = false;
  let introTimer = 0;

  if (page) page.inert = true;

  // Фокус сразу на кнопке открытия — чтобы можно было управлять с клавиатуры
  window.requestAnimationFrame(function () {
    if (openGift) {
      try { openGift.focus({ preventScroll: true }); } catch (e) { openGift.focus(); }
    }
  });

  function openSite() {
    if (opened) return;
    opened = true;

    // Золотые искры из точки нажатия
    if (openGift && NY.FX) {
      const rect = openGift.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      [-1, 1].forEach(function (dir) {
        NY.FX.burst(cx, cy, {
          count: 24,
          colors: ['#ffe4a8', '#fff6e4', '#f6d38c', '#e35b70', '#ffb3a7'],
          kinds: ['spark', 'spark', 'star', 'dot', 'heart'],
          speedMin: 2.4,
          speedMax: 8.6,
          lifeMin: 46,
          lifeMax: 96,
          gravity: 0.06,
          drag: 0.968,
          lift: 0.8,
          spread: 0.8,
          direction: dir < 0 ? -Math.PI / 2 - 0.52 : -Math.PI / 2 + 0.52
        });
      });
    }

    if (intro) {
      intro.classList.add('is-leaving');
      intro.setAttribute('aria-hidden', 'true');
    }
    body.classList.remove('intro-active');
    body.classList.add('is-open');
    if (page) page.inert = false;

    if (snow) snow.start();
    window.scrollTo(0, 0);

    clearTimeout(introTimer);
    introTimer = window.setTimeout(function () {
      if (intro) intro.hidden = true;
    }, reduceMotion.matches ? 140 : 1250);

    if (heroTitle) {
      window.setTimeout(function () {
        try { heroTitle.focus({ preventScroll: true }); } catch (e) { heroTitle.focus(); }
      }, reduceMotion.matches ? 30 : 200);
    }

    initReveal();
    initNavSpy();
  }

  if (openGift) openGift.addEventListener('click', openSite);
  if (intro) {
    // В интро только одна интерактивная кнопка — не выпускаем фокус наружу
    intro.addEventListener('keydown', function (event) {
      if (event.key === 'Tab') {
        event.preventDefault();
        if (openGift) openGift.focus();
      } else if (event.key === 'Escape') {
        openSite();
      }
    });
  }

  /* ============================================================
     ПОЯВЛЕНИЕ БЛОКОВ ПРИ СКРОЛЛЕ
     ============================================================ */
  function parseDelay(value) {
    const n = parseFloat(value);
    return isNaN(n) ? 0 : n;
  }

  function initReveal() {
    const elements = $$('[data-reveal]');
    if (!elements.length) return;

    if (reduceMotion.matches || !('IntersectionObserver' in window)) {
      elements.forEach(function (el) {
        el.removeAttribute('data-reveal');
        el.classList.remove('is-visible');
      });
      return;
    }

    const observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        const el = entry.target;
        observer.unobserve(el);
        el.classList.add('is-visible');
        const delay = parseDelay(el.style.getPropertyValue('--rd')) + 1000;
        window.setTimeout(function () {
          el.removeAttribute('data-reveal');
          el.classList.remove('is-visible');
        }, delay);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -7% 0px' });

    elements.forEach(function (el) { observer.observe(el); });
  }

  /* ============================================================
     ШАПКА, ПРОГРЕСС СКРОЛЛА, АКТИВНЫЙ ПУНКТ МЕНЮ
     ============================================================ */
  const scrollBar = $('#scrollBar');
  let scrollTicking = false;

  function updateScrollUI() {
    const y = window.scrollY || window.pageYOffset || 0;
    if (header) header.classList.toggle('is-scrolled', y > 24);
    if (scrollBar) {
      const max = doc.documentElement.scrollHeight - window.innerHeight;
      const progress = max > 0 ? clamp(y / max, 0, 1) : 0;
      scrollBar.style.width = (progress * 100).toFixed(2) + '%';
    }
    scrollTicking = false;
  }

  function requestScrollUI() {
    if (scrollTicking) return;
    scrollTicking = true;
    window.requestAnimationFrame(updateScrollUI);
  }

  window.addEventListener('scroll', requestScrollUI, { passive: true });
  window.addEventListener('resize', requestScrollUI);
  updateScrollUI();

  let navSpyStarted = false;
  function initNavSpy() {
    if (navSpyStarted || !('IntersectionObserver' in window)) return;
    navSpyStarted = true;

    const links = $$('.nav a');
    const linkById = {};
    links.forEach(function (link) {
      const id = (link.getAttribute('href') || '').replace('#', '');
      if (id) linkById[id] = link;
    });

    const setActive = function (id) {
      links.forEach(function (link) { link.classList.remove('is-active'); });
      if (id && linkById[id]) linkById[id].classList.add('is-active');
    };

    const spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        setActive(entry.target.id === 'finale' ? '' : entry.target.id);
      });
    }, { rootMargin: '-38% 0px -55% 0px', threshold: 0 });

    ['top', 'wishes', 'wish', 'love', 'finale'].forEach(function (id) {
      const section = doc.getElementById(id);
      if (section) spy.observe(section);
    });
  }

  /* ============================================================
     ОБРАТНЫЙ ОТСЧЁТ ДО 2027 ГОДА
     ============================================================ */
  const targetTime = new Date(NEW_YEAR, 0, 1, 0, 0, 0, 0).getTime();
  const countdown = $('.countdown');
  const countdownText = $('#countdownText');
  const cd = {
    days: $('#cdDays'),
    hours: $('#cdHours'),
    minutes: $('#cdMinutes'),
    seconds: $('#cdSeconds')
  };
  const cdUnits = $$('.countdown__unit');
  const startedBeforeNewYear = Date.now() < targetTime;
  let countdownTimer = 0;

  function renderCountdown() {
    const diff = targetTime - Date.now();
    if (diff <= 0) {
      if (cd.days) cd.days.textContent = '00';
      if (cd.hours) cd.hours.textContent = '00';
      if (cd.minutes) cd.minutes.textContent = '00';
      if (cd.seconds) cd.seconds.textContent = '00';
      if (countdown) countdown.classList.add('is-here');
      if (countdownText) countdownText.textContent = 'С Новым годом! Пусть 2027-й будет волшебным';
      window.clearInterval(countdownTimer);
      countdownTimer = 0;
      return;
    }
    const total = Math.floor(diff / 1000);
    const days = Math.floor(total / 86400);
    const hours = Math.floor((total % 86400) / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const seconds = total % 60;
    if (cd.days) cd.days.textContent = days < 100 ? pad(days) : String(days);
    if (cd.hours) cd.hours.textContent = pad(hours);
    if (cd.minutes) cd.minutes.textContent = pad(minutes);
    if (cd.seconds) cd.seconds.textContent = pad(seconds);

    // Правильные формы слов: «1 день», «2 дня», «5 дней»
    const units = [
      plural(days, 'день', 'дня', 'дней'),
      plural(hours, 'час', 'часа', 'часов'),
      plural(minutes, 'минута', 'минуты', 'минут'),
      plural(seconds, 'секунда', 'секунды', 'секунд')
    ];
    cdUnits.forEach(function (el, index) {
      if (el.textContent !== units[index]) el.textContent = units[index];
    });
  }

  renderCountdown();
  if (targetTime > Date.now()) {
    countdownTimer = window.setInterval(renderCountdown, 1000);
  }

  // Если Новый год наступит, пока открытка открыта, — маленький сюрприз
  let midnightCelebrated = false;
  window.setInterval(function () {
    if (!opened || midnightCelebrated || !startedBeforeNewYear) return;
    if (Date.now() < targetTime) return;
    midnightCelebrated = true;
    if (NY.FX) NY.FX.show($('#fireworksBtn'));
  }, 1000);

  /* ============================================================
     СНЕЖНЫЙ ШАР
     ============================================================ */
  const globe = $('#globe');
  const globeHint = $('#globeHint');
  const globeHintDefault = globeHint ? globeHint.textContent.trim() : '';
  const globeMessages = [
    'Загадано! Пусть всё обязательно сбудется ✨',
    'Шарик кружится — и мечты кружатся вместе с ним ✨',
    'Ещё одно желание уже летит к звёздам ✨',
    'Пусть 2027-й услышит тебя ✨'
  ];
  let globeMessageIndex = 0;
  let globeTimer = 0;
  let shakeTimer = 0;

  if (globe) {
    globe.addEventListener('click', function () {
      if (!reduceMotion.matches) {
        globe.classList.remove('is-shaking');
        void globe.offsetWidth;
        globe.classList.add('is-shaking');
        window.clearTimeout(shakeTimer);
        shakeTimer = window.setTimeout(function () { globe.classList.remove('is-shaking'); }, 1050);
      }

      const rect = globe.getBoundingClientRect();
      if (NY.FX) {
        NY.FX.burst(rect.left + rect.width / 2, rect.top + rect.height * 0.42, {
          count: 30,
          colors: ['#ffe4a8', '#fff6e4', '#f6d38c', '#e35b70'],
          kinds: ['spark', 'spark', 'star', 'star', 'dot', 'heart'],
          speedMin: 1.6,
          speedMax: 7.4,
          lifeMin: 48,
          lifeMax: 96,
          gravity: 0.055,
          drag: 0.965,
          lift: 1.1,
          sizeMin: 1.5,
          sizeMax: 3
        });
      }

      if (globeHint) {
        globeHint.textContent = globeMessages[globeMessageIndex % globeMessages.length];
        globeMessageIndex += 1;
        globeHint.classList.add('is-active');
        window.clearTimeout(globeTimer);
        globeTimer = window.setTimeout(function () {
          globeHint.textContent = globeHintDefault;
          globeHint.classList.remove('is-active');
        }, 3300);
      }
    });
  }

  /* ============================================================
     КАРТОЧКИ ПОЖЕЛАНИЙ
     ============================================================ */
  $$('.wish-card').forEach(function (card) {
    let burstTimer = 0;

    card.addEventListener('click', function (event) {
      card.classList.remove('is-bursting');
      void card.offsetWidth;
      card.classList.add('is-bursting');
      window.clearTimeout(burstTimer);
      burstTimer = window.setTimeout(function () { card.classList.remove('is-bursting'); }, 720);

      const rect = card.getBoundingClientRect();
      const keyboardClick = event.detail === 0;
      const x = keyboardClick ? rect.left + rect.width / 2 : event.clientX;
      const y = keyboardClick ? rect.top + rect.height * 0.42 : event.clientY;

      if (NY.FX) {
        NY.FX.burst(x, y, {
          count: 24,
          colors: ['#ffe4a8', '#fff3d1', '#e35b70', '#f6d38c', '#ffb3a7'],
          kinds: ['spark', 'spark', 'star', 'dot', 'heart'],
          speedMin: 1.2,
          speedMax: 6.8,
          lifeMin: 42,
          lifeMax: 88,
          gravity: 0.07,
          drag: 0.964,
          lift: 1.2,
          sizeMin: 1.4,
          sizeMax: 3.1
        });
      }
    });

    card.addEventListener('animationend', function (event) {
      if (event.animationName === 'iconPop') card.classList.remove('is-bursting');
    });
  });

  /* ============================================================
     ЗВЕЗДА ЖЕЛАНИЙ
     ============================================================ */
  const wishPanel = $('#wishPanel');
  const wishBtn = $('#wishBtn');
  const wishBtnText = $('#wishBtnText');
  const wishMessage = $('#wishMessage');
  const wishTexts = [
    'Пусть в 2027 году сбудется то, о чём ты даже боишься мечтать вслух. Я помогу.',
    'Пусть каждый твой день начинается с улыбки, а заканчивается объятиями.',
    'Пусть этот год будет добрым к тебе. А если нет — я буду рядом, чтобы всё стало легче.',
    'Пусть у тебя будет столько счастья, сколько звёзд на этом небе. И ни одной звездой меньше.',
    'Пусть всё задуманное найдёт дорогу к тебе. Я в тебя верю — по-настоящему.',
    'Пусть 2027-й запомнится тебе как год, когда ты была особенно счастлива. Я хочу быть частью этого счастья.'
  ];
  let lastWishIndex = -1;
  let wishRequestId = 0;
  let starTimer = 0;

  if (wishBtn) {
    wishBtn.addEventListener('click', function () {
      // Падающая звезда
      if (wishPanel && !reduceMotion.matches) {
        wishPanel.classList.remove('is-flying');
        void wishPanel.offsetWidth;
        wishPanel.classList.add('is-flying');
        window.clearTimeout(starTimer);
        starTimer = window.setTimeout(function () { wishPanel.classList.remove('is-flying'); }, 1750);
      }

      // Случайное пожелание без повтора подряд
      let index = Math.floor(Math.random() * wishTexts.length);
      if (wishTexts.length > 1) {
        let guard = 0;
        while (index === lastWishIndex && guard < 8) {
          index = Math.floor(Math.random() * wishTexts.length);
          guard += 1;
        }
      }
      lastWishIndex = index;

      wishRequestId += 1;
      const requestId = wishRequestId;

      if (wishMessage) {
        wishMessage.classList.add('is-updating');
        window.setTimeout(function () {
          if (requestId !== wishRequestId) return;
          wishMessage.textContent = wishTexts[index];
          wishMessage.classList.remove('is-updating');
        }, reduceMotion.matches ? 15 : 220);
      }

      if (wishBtnText) wishBtnText.textContent = 'Загадать ещё раз';

      if (NY.FX) {
        const rect = wishBtn.getBoundingClientRect();
        NY.FX.burst(rect.left + rect.width / 2, rect.top + rect.height / 2, {
          count: 28,
          colors: ['#ffe4a8', '#fff6e4', '#f6d38c', '#e35b70', '#d7b4ff'],
          kinds: ['spark', 'spark', 'star', 'star', 'dot', 'heart'],
          speedMin: 1.6,
          speedMax: 7.6,
          lifeMin: 48,
          lifeMax: 98,
          gravity: 0.06,
          drag: 0.966,
          lift: 1,
          sizeMin: 1.5,
          sizeMax: 3
        });
      }
    });
  }

  /* ============================================================
     САЛЮТ В ФИНАЛЕ
     ============================================================ */
  const fireworksBtn = $('#fireworksBtn');
  const fireworksBtnText = $('#fireworksBtnText');
  const finale = $('#finale');
  let fireworksClicks = 0;
  let lastLaunch = 0;
  let finalePulseTimer = 0;

  if (fireworksBtn) {
    fireworksBtn.addEventListener('click', function () {
      const now = Date.now();
      if (now - lastLaunch < 500) return;
      lastLaunch = now;

      if (NY.FX) NY.FX.show(fireworksBtn);

      fireworksClicks += 1;
      if (fireworksClicks === 1 && fireworksBtnText) {
        fireworksBtnText.textContent = 'Ещё салют';
      }

      if (finale && !reduceMotion.matches) {
        finale.classList.remove('is-celebrating');
        void finale.offsetWidth;
        finale.classList.add('is-celebrating');
        window.clearTimeout(finalePulseTimer);
        finalePulseTimer = window.setTimeout(function () { finale.classList.remove('is-celebrating'); }, 1300);
      }
    });
  }

  /* ============================================================
     МУЗЫКА (нежная музыкальная шкатулка)
     ============================================================ */
  const soundToggle = $('#soundToggle');
  if (soundToggle && NY.MusicBox) {
    const music = new NY.MusicBox();
    const soundText = $('.sound-toggle__text', soundToggle);

    if (!music.supported) {
      soundToggle.disabled = true;
      soundToggle.title = 'Ваш браузер не поддерживает фоновую музыку';
    }

    const setMusicUI = function (playing) {
      soundToggle.classList.toggle('is-playing', playing);
      soundToggle.setAttribute('aria-pressed', playing ? 'true' : 'false');
      soundToggle.setAttribute('aria-label', playing ? 'Выключить музыку' : 'Включить нежную музыку');
      if (soundText) soundText.textContent = playing ? 'Пауза' : 'Музыка';
    };

    soundToggle.addEventListener('click', async function () {
      if (!music.supported) return;
      if (music.playing) {
        music.stop();
        setMusicUI(false);
        return;
      }
      soundToggle.disabled = true;
      try {
        await music.start();
        setMusicUI(!!(music.playing && music.ctx && music.ctx.state === 'running'));
      } catch (error) {
        setMusicUI(false);
      } finally {
        soundToggle.disabled = false;
      }
    });
  }
})();
