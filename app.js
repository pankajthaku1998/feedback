/**
 * ============================================================================
 * DAV NTPC Public School, Jamthal — Parent Feedback Portal Application Logic
 * Drives both the Public Parent Form and the 7-Tab Admin Control Center.
 * ============================================================================
 */

(function () {
  'use strict';

  const API = window.FeedbackAPI;
  const I18N = window.PortalI18N;
  const VISIT_SESSION_KEY = 'dav_ntpc_visit_recorded_v1';
  const MAX_DATA_URL_CHARS = 44000; // Safe buffer under Google Sheets 50k cell limit

  const RATING_META = {
    1: { emoji: '😔', label: 'Needs Attention' },
    2: { emoji: '😐', label: 'Fair' },
    3: { emoji: '🙂', label: 'Good' },
    4: { emoji: '😊', label: 'Very Good' },
    5: { emoji: '🤩', label: 'Outstanding!' }
  };

  const THEME_PRESETS = {
    'dav-navy': { primaryColor: '#0f4c81', primaryDark: '#0a3154', accentColor: '#b45309', accentLight: '#d97706', bgStyle: 'ocean' },
    'emerald-gold': { primaryColor: '#065f46', primaryDark: '#064e3b', accentColor: '#b45309', accentLight: '#d97706', bgStyle: 'meadow' },
    'royal-indigo': { primaryColor: '#3730a3', primaryDark: '#1e1b4b', accentColor: '#c2410c', accentLight: '#ea580c', bgStyle: 'slate' },
    'warm-slate': { primaryColor: '#7f1d1d', primaryDark: '#450a0a', accentColor: '#b45309', accentLight: '#d97706', bgStyle: 'sunrise' }
  };

  const BRANDING_KEYS = [
    'schoolName', 'schoolTagline', 'logoUrl', 'logoHeight',
    'primaryColor', 'primaryDark', 'accentColor', 'accentLight',
    'bgStyle', 'showProgressBar', 'showFloatingShapes',
    'headerAdminBtnLabel',
    'heroEyebrow', 'heroTitle', 'heroSubtitle',
    'trustBadge1', 'trustBadge2', 'trustBadge3',
    'clearFormBtnText',
    'progressLabelStart', 'progressLabelGreat', 'progressLabelHalf', 'progressLabelAlmost', 'progressLabelReady',
    'ratingPromptLabel', 'ratingLabel1', 'ratingLabel2', 'ratingLabel3', 'ratingLabel4', 'ratingLabel5',
    'showLiveSummary', 'liveSummaryTitle',
    'footerDescription', 'footerCol2Title', 'footerCol3Title',
    'footerFeedbackLinkLabel', 'footerAdminLinkLabel', 'footerBottomAdminLabel',
    'footerWebsiteLabel', 'footerWebsiteUrl',
    'footerAddress', 'footerPhone', 'footerEmail', 'footerCopyright',
    'showVisitorCounter', 'visitorCounterLabel', 'visitorCount'
  ];

  const FORM_MESSAGE_KEYS = [
    'submitButtonText', 'submitNote',
    'thankYouEyebrow', 'thankYouTitle', 'thankYouMessage', 'smileText'
  ];

  const MOOD_RESPONSES = {
    'Delighted 🤩': 'Wonderful! We love hearing what makes your family proud.',
    'Happy 😊': 'Thank you! Your positive energy brightens our school community.',
    'Satisfied 🙂': 'Great to know — tell us what would make it even better!',
    'Neutral 😐': 'We appreciate your honesty. Share how we can serve your child better.',
    'Concerned 😔': 'Thank you for speaking up. Every concern is carefully reviewed by leadership.'
  };

  const state = {
    publicConfig: null,
    formAnswers: {},
    admin: null,
    dashboard: null,
    draftClasses: [],
    draftQuestions: [],
    draftSections: [],
    draftAds: [],
    draftAdmissionItems: [],
    draftSpotlights: [],
    spotlightTimers: [],
    minimizedSpotlightIds: new Set(),
    activeDetailId: null,
    visitRecordedThisBoot: false,
    carouselIndex: 0,
    carouselTimer: null,
    lastMilestonePct: 0,
    activeQrCopyUrl: '',
    lang: I18N ? I18N.getLang() : 'en',
    selectedResponseIds: new Set(),
    activeForm: null,
    requestedFormSlug: '',
    editingQuestionsFormId: null,
    livePollEnabled: true,
    livePollTimer: null,
    currentAdminTab: 'responses',
    popupShownThisLoad: false,
    activePopups: [],
    popupIndex: 0
  };

  function getRequestedFormSlug() {
    try {
      return new URLSearchParams(window.location.search).get('form') || '';
    } catch (_) {
      return '';
    }
  }

  function buildFormShareUrl(slug) {
    const base = window.location.origin + window.location.pathname;
    if (!slug) return base;
    return base + '?form=' + encodeURIComponent(slug);
  }

  function tr(key, fallback) {
    return I18N ? I18N.tSetting(key, fallback, state.lang) : fallback;
  }

  function uiT(key) {
    return I18N ? I18N.ui(key, state.lang) : key;
  }

  function isCurrentFormFeedback() {
    const af = state.activeForm || (state.publicConfig && state.publicConfig.activeForm) || null;
    if (!af) return true;
    if (af.isDefault) return true;
    if (/\bfeedback\b/i.test(String(af.name || ''))) return true;
    const secs = (state.publicConfig && Array.isArray(state.publicConfig.sections)) ? state.publicConfig.sections : [];
    return secs.some((s) => s && s.visible !== false && (s.type === 'detailed_feedback' || s.type === 'mood'));
  }

  function updateLangToggleButtons() {
    if (I18N) I18N.setLang(state.lang);
    const enBtn = $('langBtnEn');
    const hiBtn = $('langBtnHi');
    if (enBtn && hiBtn) {
      enBtn.classList.toggle('active', state.lang === 'en');
      enBtn.setAttribute('aria-pressed', String(state.lang === 'en'));
      hiBtn.classList.toggle('active', state.lang === 'hi');
      hiBtn.setAttribute('aria-pressed', String(state.lang === 'hi'));
    }
    // Translate static shell & login modal texts
    if ($('bootTitle')) $('bootTitle').textContent = uiT('loadingTitle');
    if ($('configErrorTitle')) $('configErrorTitle').textContent = uiT('errConnTitle');
    if ($('retryLoadBtn')) $('retryLoadBtn').textContent = uiT('retry');
    if ($('admZoomHint')) $('admZoomHint').textContent = uiT('zoomHint');
    if ($('admTeaserSub')) {
      const s = (state.publicConfig && state.publicConfig.settings) || {};
      const customSub = String(s.admissionsTeaserSub || '').trim();
      $('admTeaserSub').textContent = (!customSub || customSub === 'Tap to view photos & registration QR codes')
        ? uiT('admTeaserSub')
        : customSub;
    }
    const isFb = isCurrentFormFeedback();
    const afMsgs = ((state.activeForm || (state.publicConfig && state.publicConfig.activeForm) || {}).messages) || {};
    if ($('politeSubmitText')) $('politeSubmitText').textContent = isFb ? uiT('politeSubmitText') : uiT('otherPoliteSubmitText');
    if ($('thankYouSmileText')) {
      $('thankYouSmileText').textContent = (afMsgs.smileText && afMsgs.smileText.trim())
        ? afMsgs.smileText.trim()
        : (isFb ? uiT('tySmileText') : uiT('otherTySmileText'));
    }
    if ($('qrZoomCopyBtn')) $('qrZoomCopyBtn').textContent = uiT('copyLink');
    if ($('adminLoginTitle')) $('adminLoginTitle').textContent = uiT('loginTitle');
    if ($('adminLoginSub')) $('adminLoginSub').textContent = uiT('loginSub');
    if ($('loginIdLabel')) $('loginIdLabel').textContent = uiT('loginIdLabel');
    if ($('loginPwLabel')) $('loginPwLabel').textContent = uiT('loginPwLabel');
    if ($('loginSubmitBtn') && !$('loginSubmitBtn').disabled) $('loginSubmitBtn').textContent = uiT('loginBtn');
    // Translate mood emoji labels while keeping data-mood canonical
    document.querySelectorAll('.mood-btn').forEach((btn) => {
      const mKey = btn.getAttribute('data-mood');
      const txtEl = btn.querySelector('.mood-text');
      if (txtEl && I18N) txtEl.textContent = I18N.tMood(mKey, state.lang).short;
    });
    if (state.formAnswers.meta_mood && I18N) {
      $('moodResponseText').textContent = I18N.tMood(state.formAnswers.meta_mood, state.lang).reply;
    }
  }

  function switchLanguage(nextLang) {
    state.lang = nextLang === 'hi' ? 'hi' : 'en';
    updateLangToggleButtons();
    if (state.publicConfig) {
      applyPublicConfig(state.publicConfig);
      // Also update Thank-You screen live if currently visible
      if (!$('thankYouScreen').classList.contains('hidden')) {
        const stu = $('studentName').value.trim();
        const cls = $('className').value.trim();
        const par = $('parentName').value.trim();
        if (stu && par && I18N) {
          $('thankYouGreeting').textContent = I18N.ui('thankYouGreeting', state.lang)(
            par,
            stu,
            I18N.tClassName(cls, state.lang)
          );
        }
      }
    }
  }

  /* --------------------------------------------------------------------------
   * Helpers
   * ------------------------------------------------------------------------ */
  const $ = (id) => document.getElementById(id);

  function escapeHtml(str) {
    return String(str === null || str === undefined ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showToast(message, type = 'info') {
    const container = $('toastContainer');
    if (!container) return;
    const el = document.createElement('div');
    el.className = 'toast' + (type === 'success' ? ' toast-success' : type === 'error' ? ' toast-error' : '');
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(8px)';
      el.style.transition = 'opacity 0.2s ease, transform 0.2s ease';
      setTimeout(() => el.remove(), 220);
    }, 3400);
  }

  function formatDate(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return String(iso);
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  function formatDateTime(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return String(iso);
    return d.toLocaleString('en-IN', {
      day: '2-digit', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit'
    });
  }

  function setSafeHref(anchor, url) {
    if (!anchor) return;
    const clean = String(url || '').trim();
    if (/^https?:\/\//i.test(clean)) {
      anchor.setAttribute('href', clean);
      return true;
    }
    return false;
  }

  function animateCountUp(el, targetVal) {
    if (!el) return;
    const end = Math.max(0, Math.floor(Number(targetVal) || 0));
    const start = Math.max(0, end - Math.min(end, 42));
    const duration = 680;
    const startTime = performance.now();

    function step(now) {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const val = Math.round(start + (end - start) * eased);
      el.textContent = val.toLocaleString('en-IN');
      if (progress < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  /**
   * Compresses an uploaded image via <canvas> so it fits cleanly inside a
   * Google Sheets cell (< 44k chars data URL).
   */
  function compressImageFile(file, maxWidth, initialQuality = 0.82) {
    return new Promise((resolve, reject) => {
      if (!file || !file.type.startsWith('image/')) {
        return reject(new Error('Please select a valid image file.'));
      }
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Could not read image file.'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Unsupported or corrupted image.'));
        img.onload = () => {
          let w = img.width;
          let h = img.height;
          if (w > maxWidth) {
            h = Math.round((h * maxWidth) / w);
            w = maxWidth;
          }
          let quality = initialQuality;
          let dataUrl = '';

          for (let attempt = 0; attempt < 6; attempt++) {
            const canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.round(w));
            canvas.height = Math.max(1, Math.round(h));
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            dataUrl = canvas.toDataURL('image/jpeg', quality);
            if (dataUrl.length <= MAX_DATA_URL_CHARS) {
              return resolve(dataUrl);
            }
            quality -= 0.12;
            w *= 0.82;
            h *= 0.82;
          }

          if (dataUrl.length > MAX_DATA_URL_CHARS) {
            reject(new Error('Image is still too large after compression. Please use a smaller image or an external image URL.'));
          } else {
            resolve(dataUrl);
          }
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  /* --------------------------------------------------------------------------
   * Double Confetti Burst Animation
   * ------------------------------------------------------------------------ */
  function launchConfetti() {
    const canvas = $('confettiCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const colors = ['#0f4c81', '#d97706', '#f59e0b', '#047857', '#38bdf8', '#fb7185', '#fde68a'];
    const particles = [];

    function spawnBurst(originX, originY, count) {
      for (let i = 0; i < count; i++) {
        const angle = (Math.random() * Math.PI) - Math.PI / 2 + (originX < canvas.width / 2 ? 0.35 : -0.35);
        const speed = 5 + Math.random() * 9;
        particles.push({
          x: originX,
          y: originY,
          vx: Math.sin(angle) * speed * (Math.random() > 0.5 ? 1 : 0.75) + (Math.random() - 0.5) * 4,
          vy: -Math.abs(Math.cos(angle) * speed) - 4 - Math.random() * 4,
          size: 5 + Math.random() * 6,
          color: colors[Math.floor(Math.random() * colors.length)],
          rotation: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 0.25,
          gravity: 0.22 + Math.random() * 0.1,
          life: 1
        });
      }
    }

    spawnBurst(canvas.width * 0.22, canvas.height * 0.58, 70);
    setTimeout(() => spawnBurst(canvas.width * 0.78, canvas.height * 0.56, 70), 340);

    let frameId = null;
    function tick() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += p.gravity;
        p.vx *= 0.99;
        p.rotation += p.vRot;
        if (p.y > canvas.height + 20) p.life -= 0.08;
        else p.life -= 0.004;

        if (p.life <= 0) {
          particles.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.65);
        ctx.restore();
      }
      if (particles.length > 0) {
        frameId = requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        if (frameId) cancelAnimationFrame(frameId);
      }
    }
    tick();
  }

  /* --------------------------------------------------------------------------
   * Boot & Public Config Rendering
   * ------------------------------------------------------------------------ */
  async function bootPortal() {
    updateLangToggleButtons();
    bindEvents();
    await loadPublicPortal();
  }

  function normalizeQuestionItem(q) {
    if (!q || typeof q !== 'object') return q;
    let helperText = String(q.helperText || '').trim();
    let options = Array.isArray(q.options) ? q.options.slice() : [];

    // Recover automatically if an older Google Sheet stored Options JSON in helperText column
    if (/^\[[\s\S]*\]$/.test(helperText)) {
      try {
        const parsed = JSON.parse(helperText);
        if (Array.isArray(parsed)) {
          if (options.length === 0) {
            options = parsed.map((item) => String(item || '').trim()).filter(Boolean);
          }
          helperText = '';
        }
      } catch (_) {
        // Keep original text if not valid JSON
      }
    }

    return Object.assign({}, q, { helperText, options });
  }

  function sanitizeConfigFromBackend(data) {
    if (!data || typeof data !== 'object') return data;
    const rawSettings = Object.assign({}, data.settings || {});
    // Gracefully pick up legacy logo / copy keys if the newer key is blank
    if (!rawSettings.logoUrl && rawSettings.schoolLogo) rawSettings.logoUrl = rawSettings.schoolLogo;
    if ((!rawSettings.logoHeight || Number(rawSettings.logoHeight) === 54) && rawSettings.logoSize) {
      rawSettings.logoHeight = Number(rawSettings.logoSize) || 54;
    }
    if (!rawSettings.footerWebsiteUrl && rawSettings.footerLinkUrl) rawSettings.footerWebsiteUrl = rawSettings.footerLinkUrl;
    if (!rawSettings.footerWebsiteLabel && rawSettings.footerLinkLabel) rawSettings.footerWebsiteLabel = rawSettings.footerLinkLabel;

    const cleanQuestions = Array.isArray(data.questions) ? data.questions.map(normalizeQuestionItem) : [];
    const cleanPopups = Array.isArray(data.ads) ? data.ads
      .filter((item) => item && typeof item === 'object')
      .map((item, idx) => {
        // Gracefully normalize any legacy slot-based banner row into a Popup Notification object
        if (item.slot && !item.id) {
          return {
            id: 'pop_legacy_' + item.slot + '_' + (idx + 1),
            enabled: Boolean(item.enabled),
            imageUrl: String(item.imageUrl || '').trim(),
            linkUrl: String(item.linkUrl || '').trim(),
            buttonText: item.linkUrl ? 'Learn More' : '',
            title: /^\d+$/.test(String(item.altText || '').trim()) ? '' : String(item.altText || '').trim(),
            caption: '',
            badge: String(item.badge || '').trim(),
            newTab: true,
            order: idx + 1
          };
        }
        return {
          id: String(item.id || ('pop_' + (idx + 1))),
          enabled: Boolean(item.enabled),
          imageUrl: String(item.imageUrl || '').trim(),
          linkUrl: String(item.linkUrl || '').trim(),
          buttonText: String(item.buttonText || '').trim(),
          title: String(item.title || '').trim(),
          caption: String(item.caption || '').trim(),
          badge: String(item.badge || '').trim(),
          newTab: item.newTab !== false,
          order: Number(item.order) || (idx + 1)
        };
      }) : [];

    return Object.assign({}, data, {
      settings: rawSettings,
      questions: cleanQuestions,
      ads: cleanPopups
    });
  }

  async function loadPublicPortal() {
    const loader = $('bootLoader');
    const errBanner = $('configErrorBanner');
    errBanner.classList.add('hidden');

    try {
      state.requestedFormSlug = getRequestedFormSlug();
      const res = await API.getPublicConfig(state.requestedFormSlug);
      if (!res || !res.ok || !res.data) {
        throw new Error((res && res.error) || 'Failed to load portal configuration.');
      }
      const cleanData = sanitizeConfigFromBackend(res.data);
      state.publicConfig = cleanData;
      state.activeForm = cleanData.activeForm || null;
      applyPublicConfig(cleanData);

      // Increment visitor counter once per browser session
      if (!state.visitRecordedThisBoot) {
        state.visitRecordedThisBoot = true;
        let alreadyCounted = false;
        try {
          alreadyCounted = sessionStorage.getItem(VISIT_SESSION_KEY) === '1';
        } catch (_) {
          alreadyCounted = false;
        }
        if (!alreadyCounted) {
          try {
            sessionStorage.setItem(VISIT_SESSION_KEY, '1');
          } catch (_) {
            // ignore
          }
          API.recordVisit()
            .then((vRes) => {
              if (vRes && vRes.ok && vRes.data && typeof vRes.data.visitorCount === 'number') {
                if (state.publicConfig && state.publicConfig.settings) {
                  state.publicConfig.settings.visitorCount = vRes.data.visitorCount;
                }
                animateCountUp($('visitorCountValue'), vRes.data.visitorCount);
              }
            })
            .catch(() => {
              // Silent fail for visitor counter so form UX is uninterrupted
            });
        }
      }
    } catch (err) {
      $('configErrorText').textContent = err && err.message ? err.message : 'Unable to reach backend.';
      errBanner.classList.remove('hidden');
    } finally {
      if (loader) {
        loader.style.opacity = '0';
        setTimeout(() => loader.classList.add('hidden'), 240);
      }
    }
  }

  function applyTheme(settings) {
    const root = document.documentElement;
    if (settings.primaryColor) root.style.setProperty('--primary', settings.primaryColor);
    if (settings.primaryDark) root.style.setProperty('--primary-dark', settings.primaryDark);
    if (settings.accentColor) root.style.setProperty('--accent', settings.accentColor);
    if (settings.accentLight) root.style.setProperty('--accent-light', settings.accentLight);

    document.body.classList.remove('bg-ocean', 'bg-sunrise', 'bg-meadow', 'bg-slate');
    const bgMap = { ocean: 'bg-ocean', sunrise: 'bg-sunrise', meadow: 'bg-meadow', slate: 'bg-slate' };
    document.body.classList.add(bgMap[settings.bgStyle] || 'bg-ocean');

    $('ambientShapes').classList.toggle('hidden', settings.showFloatingShapes === false);
    $('progressBarCard').classList.toggle('hidden', settings.showProgressBar === false);
  }

  function renderMarqueeBar(barEl, trackEl, cfg) {
    if (!barEl || !trackEl) return;
    if (!cfg.marqueeEnabled) {
      barEl.classList.add('hidden');
      return;
    }
    const rawMsgs = barEl.id === 'topMarquee' ? tr('marqueeMessages', cfg.marqueeMessages || '') : (cfg.marqueeMessages || '');
    const items = String(rawMsgs)
      .split('|')
      .map((s) => s.trim())
      .filter(Boolean);

    if (items.length === 0) {
      barEl.classList.add('hidden');
      return;
    }

    barEl.classList.remove('hidden');
    barEl.style.setProperty('--mq-speed', (Math.min(60, Math.max(6, Number(cfg.marqueeSpeed) || 28))) + 's');
    barEl.style.setProperty('--mq-font-size', (Math.min(22, Math.max(11, Number(cfg.marqueeFontSize) || 13))) + 'px');
    barEl.style.setProperty('--mq-bg', cfg.marqueeBgColor || '#0a3154');
    barEl.style.setProperty('--mq-fg', cfg.marqueeTextColor || '#ffffff');
    barEl.classList.toggle('dir-right', cfg.marqueeDirection === 'right');
    barEl.classList.toggle('pause-hover', cfg.marqueePauseOnHover !== false);

    // Duplicate items so scrolling looks seamless
    const doubled = items.concat(items);
    trackEl.innerHTML = doubled
      .map((msg) => `<span class="marquee-item"><span class="marquee-dot" aria-hidden="true">✦</span><span>${escapeHtml(msg)}</span></span>`)
      .join('');
  }

  /* --------------------------------------------------------------------------
   * Popup Notification Modal (Shown once per page open / refresh)
   * Auto-adjusts smoothly to any image aspect ratio on mobile & PC.
   * ------------------------------------------------------------------------ */
  function maybeShowPopupNotifications(popups) {
    if (state.popupShownThisLoad) return;
    if (!$('adminPortalView').classList.contains('hidden')) return;
    const active = (Array.isArray(popups) ? popups : [])
      .filter((p) => p && p.enabled && API.normalizeImageUrl(p.imageUrl));
    if (active.length === 0) return;

    state.popupShownThisLoad = true;
    state.activePopups = active;
    state.popupIndex = 0;

    setTimeout(() => {
      if (!$('adminPortalView').classList.contains('hidden')) return;
      renderActivePopupSlide();
      $('popupNoticeModal').classList.remove('hidden');
      document.body.style.overflow = 'hidden';
    }, 260);
  }

  function closePopupNotification() {
    const modal = $('popupNoticeModal');
    if (modal) modal.classList.add('hidden');
    document.body.style.overflow = '';
  }

  function stepPopupSlide(delta) {
    if (state.activePopups.length <= 1) return;
    const len = state.activePopups.length;
    state.popupIndex = (state.popupIndex + delta + len) % len;
    renderActivePopupSlide();
  }

  function renderActivePopupSlide() {
    const list = state.activePopups || [];
    if (list.length === 0) {
      closePopupNotification();
      return;
    }
    const p = list[state.popupIndex] || list[0];
    const imgUrl = API.normalizeImageUrl(p.imageUrl);
    const safeLink = /^https?:\/\//i.test(String(p.linkUrl || '').trim()) ? String(p.linkUrl).trim() : '';
    const openNewTab = p.newTab !== false;

    const linkedWrap = $('popupNoticeImgLink');
    const imgLinked = $('popupNoticeImgLinked');
    const imgPlain = $('popupNoticeImgPlain');
    const altTxt = p.title || p.badge || 'School notification';

    if (safeLink) {
      linkedWrap.href = safeLink;
      if (openNewTab) {
        linkedWrap.target = '_blank';
        linkedWrap.rel = 'noopener noreferrer';
      } else {
        linkedWrap.removeAttribute('target');
        linkedWrap.removeAttribute('rel');
      }
      imgLinked.src = imgUrl;
      imgLinked.alt = altTxt;
      linkedWrap.classList.remove('hidden');
      imgPlain.classList.add('hidden');
    } else {
      imgPlain.src = imgUrl;
      imgPlain.alt = altTxt;
      imgPlain.classList.remove('hidden');
      linkedWrap.classList.add('hidden');
    }

    const badgeEl = $('popupNoticeBadge');
    if (p.badge) {
      badgeEl.textContent = p.badge;
      badgeEl.classList.remove('hidden');
    } else {
      badgeEl.classList.add('hidden');
    }

    const titleEl = $('popupNoticeTitle');
    const capEl = $('popupNoticeCaption');
    const actBtn = $('popupNoticeActionBtn');
    const footerEl = $('popupNoticeFooter');

    if (p.title) {
      titleEl.textContent = p.title;
      titleEl.classList.remove('hidden');
    } else {
      titleEl.classList.add('hidden');
    }

    if (p.caption) {
      capEl.textContent = p.caption;
      capEl.classList.remove('hidden');
    } else {
      capEl.classList.add('hidden');
    }

    if (safeLink && p.buttonText) {
      actBtn.href = safeLink;
      actBtn.textContent = p.buttonText;
      if (openNewTab) {
        actBtn.target = '_blank';
        actBtn.rel = 'noopener noreferrer';
      } else {
        actBtn.removeAttribute('target');
        actBtn.removeAttribute('rel');
      }
      actBtn.classList.remove('hidden');
    } else {
      actBtn.classList.add('hidden');
    }

    const hasFooterContent = Boolean(p.title || p.caption || (safeLink && p.buttonText));
    footerEl.classList.toggle('hidden', !hasFooterContent);

    // Multi-popup controls
    const multi = list.length > 1;
    $('popupNoticePrevBtn').classList.toggle('hidden', !multi);
    $('popupNoticeNextBtn').classList.toggle('hidden', !multi);
    const counterEl = $('popupNoticeCounter');
    counterEl.classList.toggle('hidden', !multi);
    if (multi) counterEl.textContent = `${state.popupIndex + 1} / ${list.length}`;

    const dotsWrap = $('popupNoticeDots');
    dotsWrap.classList.toggle('hidden', !multi);
    if (multi) {
      dotsWrap.innerHTML = list.map((_, idx) =>
        `<button type="button" class="popup-notice-dot ${idx === state.popupIndex ? 'active' : ''}" data-pop-dot="${idx}" aria-label="Show notification ${idx + 1}"></button>`
      ).join('');
      dotsWrap.querySelectorAll('[data-pop-dot]').forEach((dot) => {
        dot.addEventListener('click', () => {
          state.popupIndex = Number(dot.getAttribute('data-pop-dot')) || 0;
          renderActivePopupSlide();
        });
      });
    }
  }

  function applyPublicConfig(config) {
    const s = config.settings || {};
    const af = config.activeForm || null;
    applyTheme(s);
    renderMarqueeBar($('topMarquee'), $('marqueeTrack'), s);

    const isFbForm = isCurrentFormFeedback();

    // Titles & Brand
    const schoolNameDisp = tr('schoolName', s.schoolName || 'DAV NTPC Public School, Jamthal');
    const pageSuffix = isFbForm
      ? (state.lang === 'hi' ? ' — अभिभावक फ़ीडबैक पोर्टल' : ' — Parent Feedback Portal')
      : (af && af.name ? ` — ${af.name}` : (state.lang === 'hi' ? ' — अभिभावक पोर्टल' : ' — Parent Portal'));
    document.title = schoolNameDisp + pageSuffix;
    $('headerSchoolName').textContent = schoolNameDisp;
    $('headerSchoolTagline').textContent = tr('schoolTagline', s.schoolTagline || '');
    $('headerAdminBtnLabel').textContent = tr('headerAdminBtnLabel', s.headerAdminBtnLabel || 'Admin');
    $('footerSchoolName').textContent = schoolNameDisp;
    $('footerSchoolTagline').textContent = tr('schoolTagline', s.schoolTagline || '');

    const logoSrc = API.normalizeImageUrl(s.logoUrl);
    const logoH = Math.min(100, Math.max(28, Number(s.logoHeight) || 54));
    if (logoSrc) {
      const hImg = $('headerLogoImg');
      const fImg = $('footerLogoImg');
      hImg.src = logoSrc;
      hImg.style.height = logoH + 'px';
      hImg.classList.remove('hidden');
      $('headerDefaultEmblem').classList.add('hidden');

      fImg.src = logoSrc;
      fImg.classList.remove('hidden');
      $('footerDefaultEmblem').classList.add('hidden');
    } else {
      $('headerLogoImg').classList.add('hidden');
      $('headerDefaultEmblem').classList.remove('hidden');
      $('footerLogoImg').classList.add('hidden');
      $('footerDefaultEmblem').classList.remove('hidden');
    }

    // Multi-form state: handle closed or not-found links gracefully
    const closedCard = $('formClosedCard');
    const formExp = $('formExperience');
    const activeBanner = $('activeFormBanner');
    const openForms = Array.isArray(config.openForms) ? config.openForms : [];

    if (config.formNotFound || (af && af.status !== 'open')) {
      formExp.classList.add('hidden');
      $('thankYouScreen').classList.add('hidden');
      closedCard.classList.remove('hidden');
      $('formClosedTitle').textContent = config.formNotFound ? uiT('formNotFoundTitle') : uiT('formClosedTitle');
      $('formClosedMessage').textContent = config.formNotFound ? uiT('formNotFoundMsg') : uiT('formClosedMsg');
      $('formClosedOtherLinks').innerHTML = openForms.map((f) =>
        `<a class="btn-primary-solid" style="text-decoration:none;" href="${escapeHtml(buildFormShareUrl(f.slug))}">${escapeHtml(f.name)}</a>`
      ).join('');
      return;
    }

    closedCard.classList.add('hidden');
    if ($('thankYouScreen').classList.contains('hidden')) {
      formExp.classList.remove('hidden');
    }

    if (af && (!af.isDefault || openForms.length > 1)) {
      activeBanner.textContent = af.name;
      activeBanner.classList.remove('hidden');
    } else {
      activeBanner.classList.add('hidden');
    }

    // Hero & Trust strip
    $('heroEyebrow').textContent = isFbForm ? tr('heroEyebrow', s.heroEyebrow || '') : uiT('otherHeroEyebrow');
    $('heroTitle').textContent = (af && !af.isDefault) ? af.name : tr('heroTitle', s.heroTitle || '');
    $('heroSubtitle').textContent = (af && !af.isDefault && af.description)
      ? af.description
      : (isFbForm ? tr('heroSubtitle', s.heroSubtitle || '') : uiT('otherHeroSubtitle'));
    $('trustBadge1').textContent = tr('trustBadge1', s.trustBadge1 || '');
    $('trustBadge2').textContent = tr('trustBadge2', s.trustBadge2 || '');
    $('trustBadge3').textContent = tr('trustBadge3', s.trustBadge3 || '');

    // Form copy
    $('section1Title').textContent = tr('section1Title', s.section1Title || '');
    $('section1Subtitle').textContent = tr('section1Subtitle', s.section1Subtitle || '');
    $('studentNameLabel').textContent = tr('studentNameLabel', s.studentNameLabel || 'Student Name');
    $('studentName').placeholder = tr('studentNamePlaceholder', s.studentNamePlaceholder || '');
    $('classLabel').textContent = tr('classLabel', s.classLabel || 'Class / Grade');
    $('parentNameLabel').textContent = tr('parentNameLabel', s.parentNameLabel || 'Parent / Guardian Name');
    $('parentName').placeholder = tr('parentNamePlaceholder', s.parentNamePlaceholder || '');
    $('section2Title').textContent = tr('section2Title', s.section2Title || '');
    $('section2Subtitle').textContent = tr('section2Subtitle', s.section2Subtitle || '');
    $('section3Title').textContent = tr('section3Title', s.section3Title || '');
    $('section3Subtitle').textContent = tr('section3Subtitle', s.section3Subtitle || '');
    $('feedbackLabel').textContent = tr('feedbackLabel', s.feedbackLabel || 'Main Feedback');
    $('mainFeedback').placeholder = tr('feedbackPlaceholder', s.feedbackPlaceholder || '');
    $('starterLabel').textContent = tr('starterLabel', s.starterLabel || 'Quick sparks — tap to add:');
    const fm = (af && af.messages && typeof af.messages === 'object') ? af.messages : {};
    $('submitButtonText').textContent = (fm.submitButtonText && fm.submitButtonText.trim())
      ? fm.submitButtonText.trim()
      : (isFbForm ? tr('submitButtonText', s.submitButtonText || 'Submit Feedback') : uiT('otherSubmitBtn'));
    $('clearFormBtn').textContent = tr('clearFormBtnText', s.clearFormBtnText || 'Clear Form');
    $('submitNote').textContent = (fm.submitNote && fm.submitNote.trim())
      ? fm.submitNote.trim()
      : (isFbForm ? tr('submitNote', s.submitNote || '') : uiT('otherSubmitNote'));
    if ($('politeSubmitText')) $('politeSubmitText').textContent = isFbForm ? uiT('politeSubmitText') : uiT('otherPoliteSubmitText');
    $('thankYouEyebrow').textContent = (fm.thankYouEyebrow && fm.thankYouEyebrow.trim())
      ? fm.thankYouEyebrow.trim()
      : (isFbForm ? tr('thankYouEyebrow', s.thankYouEyebrow || 'Feedback Received') : uiT('otherTyEyebrow'));
    $('thankYouTitle').textContent = (fm.thankYouTitle && fm.thankYouTitle.trim())
      ? fm.thankYouTitle.trim()
      : (isFbForm ? tr('thankYouTitle', s.thankYouTitle || '') : uiT('otherTyTitle'));
    $('thankYouMessage').textContent = (fm.thankYouMessage && fm.thankYouMessage.trim())
      ? fm.thankYouMessage.trim()
      : (isFbForm ? tr('thankYouMessage', s.thankYouMessage || '') : uiT('otherTyMessage'));
    if ($('thankYouSmileText')) {
      $('thankYouSmileText').textContent = (fm.smileText && fm.smileText.trim())
        ? fm.smileText.trim()
        : (isFbForm ? uiT('tySmileText') : uiT('otherTySmileText'));
    }
    $('thankYouRefLabel').textContent = tr('thankYouRefLabel', s.thankYouRefLabel || 'Reference ID');
    $('submitAnotherBtn').textContent = tr('thankYouAnotherBtn', s.thankYouAnotherBtn || 'Submit Another Response');

    // Update dynamic rating labels from admin settings / active language
    RATING_META[1].label = tr('ratingLabel1', s.ratingLabel1 || 'Needs Attention');
    RATING_META[2].label = tr('ratingLabel2', s.ratingLabel2 || 'Fair');
    RATING_META[3].label = tr('ratingLabel3', s.ratingLabel3 || 'Good');
    RATING_META[4].label = tr('ratingLabel4', s.ratingLabel4 || 'Very Good');
    RATING_META[5].label = tr('ratingLabel5', s.ratingLabel5 || 'Outstanding!');

    // Dynamic per-form sections visibility & contents (nothing forced onto forms!)
    const activeSections = Array.isArray(config.sections) ? config.sections.filter((sec) => sec && sec.visible !== false) : [];
    const moodSec = activeSections.find((sec) => sec.type === 'mood');
    const stuSec = activeSections.find((sec) => sec.type === 'student_details');
    const qSec = activeSections.find((sec) => sec.type === 'questions');
    const fbSec = activeSections.find((sec) => sec.type === 'detailed_feedback');
    const customSecs = activeSections.filter((sec) => sec.type === 'custom');

    // Mood Check section (only shown if added to this form!)
    const showMood = Boolean(moodSec) && s.showMoodCheck !== false;
    $('moodCheckCard').classList.toggle('hidden', !showMood);
    $('moodCheckTitle').textContent = (moodSec && moodSec.title) ? moodSec.title : tr('moodCheckTitle', s.moodCheckTitle || 'How are you feeling about school this term?');
    $('moodCheckSubtitle').textContent = (moodSec && moodSec.subtitle) ? moodSec.subtitle : tr('moodCheckSubtitle', s.moodCheckSubtitle || '');

    // Student & Parent Details section (only shown if added to this form!)
    $('sectionCard1').classList.toggle('hidden', !stuSec);
    if (stuSec) {
      $('section1Title').textContent = stuSec.title || tr('section1Title', s.section1Title || '');
      $('section1Subtitle').textContent = stuSec.subtitle || tr('section1Subtitle', s.section1Subtitle || '');
      $('studentName').parentElement.classList.toggle('hidden', stuSec.includeStudentName === false);
      $('className').parentElement.classList.toggle('hidden', stuSec.includeClass === false);
      $('parentName').parentElement.classList.toggle('hidden', stuSec.includeParentName === false);
    }

    // Detailed Feedback section (only shown if added to this form!)
    $('sectionCard3').classList.toggle('hidden', !fbSec);
    if (fbSec) {
      $('section3Title').textContent = fbSec.title || tr('section3Title', s.section3Title || '');
      $('section3Subtitle').textContent = fbSec.subtitle || tr('section3Subtitle', s.section3Subtitle || '');
      $('starterChipsRow').parentElement.classList.toggle('hidden', fbSec.includeStarterChips === false);
      $('mainFeedback').parentElement.classList.toggle('hidden', fbSec.includeMainFeedback === false);
      const showNps = fbSec.includeRecommendScale !== false && s.showRecommendScale !== false;
      $('recommendScaleBlock').classList.toggle('hidden', !showNps);
    } else {
      $('recommendScaleBlock').classList.add('hidden');
    }

    $('recommendScaleTitle').textContent = tr('recommendScaleTitle', s.recommendScaleTitle || 'How likely are you to recommend our school to another family?');
    $('recommendScaleSubtitle').textContent = tr('recommendScaleSubtitle', s.recommendScaleSubtitle || '');
    $('recommendLowLabel').textContent = tr('recommendLowLabel', s.recommendLowLabel || 'Not likely');
    $('recommendHighLabel').textContent = tr('recommendHighLabel', s.recommendHighLabel || 'Highly likely');
    $('liveSummaryTitle').textContent = tr('liveSummaryTitle', s.liveSummaryTitle || 'Your Feedback Snapshot');
    renderNpsScale();

    // Footer
    $('footerDescription').textContent = tr('footerDescription', s.footerDescription || '');
    $('footerCol2Title').textContent = tr('footerCol2Title', s.footerCol2Title || 'Quick Links');
    $('footerCol3Title').textContent = tr('footerCol3Title', s.footerCol3Title || 'Contact & Campus');
    $('footerFeedbackLinkLabel').textContent = tr('footerFeedbackLinkLabel', s.footerFeedbackLinkLabel || 'Parent Feedback Form');
    $('footerAdminLinkLabel').textContent = tr('footerAdminLinkLabel', s.footerAdminLinkLabel || 'Admin Portal');
    $('footerBottomAdminLabel').textContent = tr('footerBottomAdminLabel', s.footerBottomAdminLabel || 'Admin Login');
    $('footerAddress').textContent = tr('footerAddress', s.footerAddress || '');
    $('footerCopyright').textContent = tr('footerCopyright', s.footerCopyright || '');

    const phone = String(s.footerPhone || '').trim();
    if (phone) {
      $('footerPhoneItem').classList.remove('hidden');
      $('footerPhone').textContent = phone;
      $('footerPhone').href = 'tel:' + phone.replace(/[^+\d]/g, '');
    } else {
      $('footerPhoneItem').classList.add('hidden');
    }

    const email = String(s.footerEmail || '').trim();
    if (email) {
      $('footerEmailItem').classList.remove('hidden');
      $('footerEmail').textContent = email;
      $('footerEmail').href = 'mailto:' + email;
    } else {
      $('footerEmailItem').classList.add('hidden');
    }

    const webUrl = String(s.footerWebsiteUrl || '').trim();
    if (webUrl && setSafeHref($('footerWebsiteLink'), webUrl)) {
      $('footerWebsiteLabel').textContent = tr('footerWebsiteLabel', s.footerWebsiteLabel || 'Official School Website');
      $('footerWebsiteItem').classList.remove('hidden');
    } else {
      $('footerWebsiteItem').classList.add('hidden');
    }

    // Visitor counter
    const pill = $('visitorCounterPill');
    if (s.showVisitorCounter === false) {
      pill.classList.add('hidden');
    } else {
      pill.classList.remove('hidden');
      $('visitorCounterLabel').textContent = tr('visitorCounterLabel', s.visitorCounterLabel || 'Portal Visitors');
      animateCountUp($('visitorCountValue'), s.visitorCount || 0);
    }

    // Popup Notifications (shows once on link open / page refresh)
    maybeShowPopupNotifications(Array.isArray(config.ads) ? config.ads : []);

    // Dynamic Classes dropdown
    renderClassDropdown(config.classes || [], tr('classPlaceholder', s.classPlaceholder || 'Select class / grade'));

    // Starter chips
    renderStarterChips(tr('starterChips', s.starterChips || ''));

    // Dynamic Questions (only shown if Questions Block section is enabled on this form!)
    if (qSec) {
      $('section2Title').textContent = qSec.title || tr('section2Title', s.section2Title || '');
      $('section2Subtitle').textContent = qSec.subtitle || tr('section2Subtitle', s.section2Subtitle || '');
      renderDynamicQuestions(config.questions || []);
    } else {
      $('sectionCard2').classList.add('hidden');
      $('dynamicQuestionsContainer').innerHTML = '';
    }

    // Custom Sections created inside Forms Manager
    renderCustomSections(customSecs);

    // Renumber visible section step badges sequentially (1, 2, 3...)
    let stepNo = 1;
    ['sectionCard1', 'sectionCard2', 'sectionCard3'].forEach((cid) => {
      const card = $(cid);
      if (card && !card.classList.contains('hidden')) {
        const badge = card.querySelector('.step-badge');
        if (badge) badge.textContent = String(stepNo++);
      }
    });
    document.querySelectorAll('#customSectionsContainer .form-card').forEach((card) => {
      const badge = card.querySelector('.step-badge');
      if (badge) badge.textContent = String(stepNo++);
    });

    // Show polite note if a newly created form has zero sections configured yet
    const hasAnyVisibleSection = Boolean(moodSec || stuSec || (qSec && (config.questions || []).length > 0) || fbSec || customSecs.length > 0);
    const submitCardEl = document.querySelector('.submit-card');
    if (submitCardEl) submitCardEl.classList.toggle('hidden', !hasAnyVisibleSection);
    if (!hasAnyVisibleSection) {
      $('customSectionsContainer').innerHTML = `
        <div class="form-card" style="text-align:center;">
          <p class="muted-note" style="font-size:0.95rem;">This form does not have any sections or questions added yet. Add sections from <strong>Admin Portal → Forms Manager</strong>.</p>
        </div>
      `;
    }

    // Dynamic Admin-Built Banners, Sliders, Custom Buttons & QR Sections
    const spotlightsList = Array.isArray(config.spotlights) ? config.spotlights : [];
    renderDynamicSpotlights(s, spotlightsList);

    updateProgressBar();
    updateLiveSummary();
  }

  function renderNpsScale() {
    const row = $('npsScaleRow');
    if (!row) return;
    const selected = Number(state.formAnswers.meta_nps) || 0;
    row.innerHTML = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => {
      const tone = num <= 4 ? 'nps-low' : num <= 7 ? 'nps-mid' : 'nps-high';
      return `<button type="button" class="nps-btn ${selected === num ? 'is-selected ' + tone : ''}" data-nps="${num}" aria-pressed="${selected === num}">${num}</button>`;
    }).join('');
    row.querySelectorAll('.nps-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const val = Number(btn.getAttribute('data-nps'));
        state.formAnswers.meta_nps = String(val);
        renderNpsScale();
        updateLiveSummary();
        updateProgressBar();
      });
    });
  }

  function updateLiveSummary() {
    const card = $('liveSummaryCard');
    const pillsWrap = $('liveSummaryPills');
    const s = (state.publicConfig && state.publicConfig.settings) || {};
    if (!card || !pillsWrap || s.showLiveSummary === false) {
      if (card) card.classList.add('hidden');
      return;
    }

    const pills = [];
    const stu = $('studentName').value.trim();
    const cls = $('className').value.trim();
    const par = $('parentName').value.trim();
    const dispCls = I18N ? I18N.tClassName(cls, state.lang) : cls;
    if (stu) pills.push(`${uiT('sumStudent')}: ${stu}${dispCls ? ' (' + dispCls + ')' : ''}`);
    if (par) pills.push(`${uiT('sumParent')}: ${par}`);
    if (state.formAnswers.meta_mood) {
      const mDisp = I18N ? I18N.tMood(state.formAnswers.meta_mood, state.lang).short : state.formAnswers.meta_mood;
      pills.push(`${uiT('sumFeeling')}: ${mDisp}`);
    }

    const qs = (state.publicConfig && state.publicConfig.questions) || [];
    const ratings = qs
      .filter((q) => q.type === 'rating' && Number(state.formAnswers[q.id]) > 0)
      .map((q) => Number(state.formAnswers[q.id]));
    if (ratings.length > 0) {
      const avg = (ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(1);
      pills.push(`${uiT('sumAvgStars')}: ${avg} / 5 ★`);
    }
    if (state.formAnswers.meta_nps) pills.push(`${uiT('sumRecommend')}: ${state.formAnswers.meta_nps}/10`);

    if (pills.length === 0) {
      card.classList.add('hidden');
      return;
    }
    card.classList.remove('hidden');
    pillsWrap.innerHTML = pills.map((p) => `<span class="summary-pill">${escapeHtml(p)}</span>`).join('');
  }

  /* --------------------------------------------------------------------------
   * Admissions Open 2027-28 Interactive Showcase, Photo Carousel & QR Codes
   * ------------------------------------------------------------------------ */
  function cloneSpotlightsArray(list) {
    return (Array.isArray(list) ? list : []).map((sec) => ({
      id: sec.id || ('sec_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 5)),
      enabled: sec.enabled !== false,
      placement: sec.placement || 'below-hero',
      theme: sec.theme || 'amber',
      defaultExpanded: Boolean(sec.defaultExpanded),
      teaserTitle: sec.teaserTitle !== undefined ? String(sec.teaserTitle) : (sec.title || ''),
      teaserSub: sec.teaserSub !== undefined ? String(sec.teaserSub) : '',
      viewLabel: sec.viewLabel || 'View',
      hideLabel: sec.hideLabel || 'Hide',
      badge: sec.badge || '',
      title: sec.title || '',
      subtitle: sec.subtitle || '',
      highlights: sec.highlights || '',
      datesLabel: sec.datesLabel || '',
      helpline: sec.helpline || '',
      autoPlay: sec.autoPlay !== false,
      sliderHeight: Math.min(520, Math.max(150, Number(sec.sliderHeight) || 280)),
      qrTitle: sec.qrTitle || '',
      qrSub: sec.qrSub || '',
      photos: Array.isArray(sec.photos) ? sec.photos.map((p) => Object.assign({}, p)) : [],
      buttons: Array.isArray(sec.buttons) ? sec.buttons.map((b) => Object.assign({}, b)) : [],
      qrs: Array.isArray(sec.qrs) ? sec.qrs.map((q) => Object.assign({}, q)) : []
    }));
  }

  function clearSpotlightTimers() {
    (state.spotlightTimers || []).forEach((t) => clearInterval(t));
    state.spotlightTimers = [];
  }

  function renderDynamicSpotlights(settings, spotlights) {
    clearSpotlightTimers();
    const legacy = $('admissionsShowcase');
    if (legacy) legacy.classList.add('hidden');

    const slotBelow = $('admissionsSlotBelowHero');
    const slotFooter = $('admissionsSlotAboveFooter');
    if (slotBelow) slotBelow.innerHTML = '';
    if (slotFooter) slotFooter.innerHTML = '';

    const visibleSecs = (Array.isArray(spotlights) ? spotlights : []).filter((sec) => sec && sec.enabled !== false && sec.placement !== 'hidden');

    // Update header shortcut button (hides automatically if all banner sections are deleted/hidden!)
    const hdrBtn = $('headerAdmissionsBtn');
    const showHdr = visibleSecs.length > 0 && settings.admissionsShowHeaderBtn !== false;
    if (hdrBtn) hdrBtn.classList.toggle('hidden', !showHdr);
    if ($('headerAdmissionsBtnLabel')) {
      const customLbl = String(settings.admissionsHeaderBtnLabel || '').trim();
      $('headerAdmissionsBtnLabel').textContent = (!customLbl || customLbl === 'Admissions 2027–28')
        ? (visibleSecs[0] && visibleSecs[0].id !== 'sec_admissions_default' ? (visibleSecs[0].badge || visibleSecs[0].title || 'Highlights') : tr('admissionsHeaderBtnLabel', 'Admissions 2027–28'))
        : customLbl;
    }

    if (visibleSecs.length === 0) return;

    const icons = ['🎓', '🏫', '🏆', '📚', '🎨', '✨'];

    visibleSecs.forEach((sec, sIdx) => {
      const isLegacyAdm = sec.id === 'sec_admissions_default';
      const theme = ['amber', 'navy', 'emerald', 'purple', 'white'].includes(sec.theme) ? sec.theme : 'amber';
      const collapsed = !sec.defaultExpanded;
      const viewLbl = (sec.viewLabel && sec.viewLabel !== 'View') ? sec.viewLabel : uiT('admView');
      const hideLbl = (sec.hideLabel && sec.hideLabel !== 'Hide') ? sec.hideLabel : uiT('admHide');

      const rawTeaserTitle = String(sec.teaserTitle || sec.badge || sec.title || '').trim();
      const rawTeaserSub = String(sec.teaserSub || '').trim();
      const teaserTitle = (isLegacyAdm && rawTeaserTitle === 'Admissions Open • Session 2027–28')
        ? tr('admissionsBadge', rawTeaserTitle) : rawTeaserTitle;
      const teaserSub = (isLegacyAdm && (!rawTeaserSub || rawTeaserSub === 'Tap to view photos & registration QR codes'))
        ? uiT('admTeaserSub') : rawTeaserSub;

      const secBadge = (isLegacyAdm && sec.badge === 'Admissions Open • Session 2027–28') ? tr('admissionsBadge', sec.badge) : sec.badge;
      const secTitle = (isLegacyAdm && sec.title === 'Admissions Open for Session 2027–28') ? tr('admissionsTitle', sec.title) : sec.title;
      const secSub = isLegacyAdm ? tr('admissionsSubtitle', sec.subtitle || '') : (sec.subtitle || '');
      const highlightsRaw = isLegacyAdm ? tr('admissionsHighlights', sec.highlights || '') : (sec.highlights || '');
      const highlights = String(highlightsRaw).split('|').map((h) => h.trim()).filter(Boolean);
      const datesText = isLegacyAdm ? tr('admissionsDatesLabel', sec.datesLabel || '') : (sec.datesLabel || '');
      const helpText = isLegacyAdm ? tr('admissionsHelpline', sec.helpline || '') : (sec.helpline || '');

      const photos = (sec.photos || []).filter((p) => p && p.enabled !== false);
      const buttons = (sec.buttons || []).filter((b) => b && b.enabled !== false && /^https?:\/\//i.test(String(b.url || '').trim()));
      const qrs = (sec.qrs || []).filter((q) => q && q.enabled !== false);
      const slH = Math.min(520, Math.max(150, Number(sec.sliderHeight) || 280));

      const slidesHtml = photos.map((p, pIdx) => {
        const pt = (isLegacyAdm && I18N) ? I18N.tAdmissionItem(p, state.lang) : p;
        const src = API.normalizeImageUrl(p.imageUrl);
        const badgeHtml = pt.badge ? `<span class="adm-slide-badge">${escapeHtml(pt.badge)}</span>` : '';
        if (src) {
          return `
            <div class="adm-slide" style="height:${slH}px;" data-sp-slide="${pIdx}" role="button" tabindex="0" aria-label="${escapeHtml(pt.title || 'Slide')}">
              <img src="${escapeHtml(src)}" alt="${escapeHtml(pt.title || 'Banner photo')}" />
              ${badgeHtml}
              ${(pt.title || pt.caption) ? `<div class="adm-slide-overlay"><h4>${escapeHtml(pt.title || '')}</h4><p>${escapeHtml(pt.caption || '')}</p></div>` : ''}
            </div>
          `;
        }
        return `
          <div class="adm-slide" style="height:${slH}px;" data-sp-slide="${pIdx}" role="button" tabindex="0" aria-label="${escapeHtml(pt.title || 'Slide')}">
            <div class="adm-slide-poster adm-poster-theme-${pIdx % 3}">
              ${badgeHtml}
              <div class="adm-poster-icon" aria-hidden="true">${icons[pIdx % icons.length]}</div>
              <h4 class="adm-poster-title">${escapeHtml(pt.title || secTitle || '')}</h4>
              <p class="adm-poster-desc">${escapeHtml(pt.caption || '')}</p>
            </div>
          </div>
        `;
      }).join('');

      const btnsHtml = buttons.map((b) => {
        const clsMap = { amber: 'btn-sp-amber', navy: 'btn-sp-navy', emerald: 'btn-sp-emerald', outline: 'btn-sp-outline' };
        const cls = clsMap[b.style] || 'btn-sp-amber';
        const tgt = b.newTab === false ? '' : ' target="_blank" rel="noopener noreferrer"';
        return `<a href="${escapeHtml(b.url)}" class="${cls}"${tgt}>${escapeHtml(b.label || 'Open Link')}</a>`;
      }).join('');

      const qrsHtml = qrs.map((qr, qIdx) => {
        const qt = (isLegacyAdm && I18N) ? I18N.tAdmissionItem(qr, state.lang) : qr;
        const imgSrc = qr.qrMode === 'upload' && API.normalizeImageUrl(qr.imageUrl)
          ? API.normalizeImageUrl(qr.imageUrl)
          : API.buildQrImageUrl(qr.linkUrl, 280);
        const sz = Math.min(240, Math.max(110, Number(qr.qrSize) || 170));
        const safeLink = /^https?:\/\//i.test(String(qr.linkUrl || '').trim()) ? String(qr.linkUrl).trim() : '';
        return `
          <div class="qr-card">
            ${qt.badge ? `<span class="qr-card-badge">${escapeHtml(qt.badge)}</span>` : ''}
            ${imgSrc ? `<button type="button" class="qr-img-btn" data-sp-qr="${qIdx}" aria-label="${escapeHtml(qt.title || 'QR')}"><img src="${escapeHtml(imgSrc)}" alt="QR" style="width:${sz}px;height:${sz}px;" /></button>` : ''}
            <h4 class="qr-card-title">${escapeHtml(qt.title || '')}</h4>
            ${qt.caption ? `<p class="qr-card-caption">${escapeHtml(qt.caption)}</p>` : ''}
            <div class="qr-card-actions">
              ${imgSrc ? `<button type="button" class="btn-secondary-outline" data-sp-qr="${qIdx}">${escapeHtml(uiT('zoomQr'))}</button>` : ''}
              ${safeLink ? `<a href="${escapeHtml(safeLink)}" target="_blank" rel="noopener noreferrer" class="btn-primary-solid">${escapeHtml(qt.buttonText || uiT('openRegLink'))}</a>` : ''}
            </div>
          </div>
        `;
      }).join('');

      const card = document.createElement('section');
      card.className = `admissions-card dyn-spotlight-card sp-theme-${theme} ${collapsed ? 'is-collapsed' : ''}`;
      card.id = 'sp-card-' + sec.id;
      card.setAttribute('aria-label', secTitle || teaserTitle || 'School Banner');

      card.innerHTML = `
        <button type="button" class="adm-teaser-toggle" aria-expanded="${!collapsed}" data-view-lbl="${escapeHtml(viewLbl)}" data-hide-lbl="${escapeHtml(hideLbl)}">
          <div class="adm-teaser-left">
            <span class="adm-teaser-dot" aria-hidden="true"></span>
            <div class="adm-teaser-text">
              <strong>${escapeHtml(teaserTitle || 'School Spotlight')}</strong>
              ${teaserSub ? `<span>${escapeHtml(teaserSub)}</span>` : ''}
            </div>
          </div>
          <span class="adm-teaser-pill">
            <span class="sp-toggle-label">${escapeHtml(collapsed ? viewLbl : hideLbl)}</span>
            <span class="adm-teaser-chevron" aria-hidden="true">▾</span>
          </span>
        </button>

        <div class="adm-expand-body">
          ${(secBadge || secTitle || secSub || highlights.length > 0) ? `
            <div class="adm-header">
              ${secBadge ? `<span class="adm-badge">${escapeHtml(secBadge)}</span>` : ''}
              ${secTitle ? `<h2 class="adm-title">${escapeHtml(secTitle)}</h2>` : ''}
              ${secSub ? `<p class="adm-subtitle">${escapeHtml(secSub)}</p>` : ''}
              ${highlights.length > 0 ? `<div class="adm-highlights">${highlights.map((h) => `<span class="adm-hl-pill">✓ ${escapeHtml(h)}</span>`).join('')}</div>` : ''}
            </div>
          ` : ''}

          ${photos.length > 0 ? `
            <div class="adm-carousel-wrap">
              <div class="adm-carousel-stage">
                <div class="adm-carousel-track">${slidesHtml}</div>
                ${photos.length > 1 ? '<button type="button" class="adm-nav-btn adm-prev" aria-label="Previous slide">‹</button><button type="button" class="adm-nav-btn adm-next" aria-label="Next slide">›</button>' : ''}
                <span class="adm-zoom-hint">${escapeHtml(uiT('zoomHint'))}</span>
              </div>
              ${photos.length > 1 ? `<div class="adm-dots">${photos.map((_, di) => `<button type="button" class="adm-dot ${di === 0 ? 'active' : ''}" data-dot="${di}" aria-label="Slide ${di + 1}"></button>`).join('')}</div>` : ''}
            </div>
          ` : ''}

          ${(datesText || helpText || btnsHtml) ? `
            <div class="adm-info-bar">
              ${(datesText || helpText) ? `
                <div class="adm-info-items">
                  ${datesText ? `<div class="adm-info-pill"><span>📅</span><span>${escapeHtml(datesText)}</span></div>` : ''}
                  ${helpText ? `<div class="adm-info-pill"><span>📞</span><span>${escapeHtml(helpText)}</span></div>` : ''}
                </div>
              ` : '<div></div>'}
              ${btnsHtml ? `<div class="sp-buttons-row">${btnsHtml}</div>` : ''}
            </div>
          ` : ''}

          ${qrs.length > 0 ? `
            <div class="adm-qr-section">
              ${(sec.qrTitle || sec.qrSub) ? `
                <div class="adm-qr-head">
                  ${sec.qrTitle ? `<h3 class="adm-qr-title">${escapeHtml(isLegacyAdm ? tr('admissionsQrSectionTitle', sec.qrTitle) : sec.qrTitle)}</h3>` : ''}
                  ${sec.qrSub ? `<p class="adm-qr-sub">${escapeHtml(isLegacyAdm ? tr('admissionsQrSectionSub', sec.qrSub) : sec.qrSub)}</p>` : ''}
                </div>
              ` : ''}
              <div class="adm-qr-grid">${qrsHtml}</div>
            </div>
          ` : ''}
        </div>
      `;

      const targetSlot = sec.placement === 'above-footer' ? slotFooter : slotBelow;
      if (targetSlot) targetSlot.appendChild(card);

      // Teaser collapse/expand
      const toggleBtn = card.querySelector('.adm-teaser-toggle');
      const toggleLbl = card.querySelector('.sp-toggle-label');
      if (toggleBtn) {
        toggleBtn.addEventListener('click', () => {
          const nowCollapsed = !card.classList.contains('is-collapsed');
          card.classList.toggle('is-collapsed', nowCollapsed);
          toggleBtn.setAttribute('aria-expanded', String(!nowCollapsed));
          if (toggleLbl) toggleLbl.textContent = nowCollapsed ? viewLbl : hideLbl;
        });
      }

      // Independent slider controls + swipe + auto-play
      if (photos.length > 0) {
        const track = card.querySelector('.adm-carousel-track');
        const dots = card.querySelectorAll('.adm-dot');
        const stage = card.querySelector('.adm-carousel-stage');
        let idx = 0;
        const go = (n) => {
          idx = (n + photos.length) % photos.length;
          if (track) track.style.transform = `translateX(-${idx * 100}%)`;
          dots.forEach((d, di) => d.classList.toggle('active', di === idx));
        };
        const prevBtn = card.querySelector('.adm-prev');
        const nextBtn = card.querySelector('.adm-next');
        if (prevBtn) prevBtn.addEventListener('click', () => go(idx - 1));
        if (nextBtn) nextBtn.addEventListener('click', () => go(idx + 1));
        dots.forEach((d) => d.addEventListener('click', () => go(Number(d.getAttribute('data-dot')))));

        card.querySelectorAll('[data-sp-slide]').forEach((sl) => {
          const pIdx = Number(sl.getAttribute('data-sp-slide'));
          const pObj = photos[pIdx];
          const openIt = () => {
            if (pObj.linkUrl && /^https?:\/\//i.test(pObj.linkUrl)) {
              window.open(pObj.linkUrl, '_blank', 'noopener,noreferrer');
            } else {
              openPhotoLightbox(pObj, pIdx);
            }
          };
          sl.addEventListener('click', openIt);
          sl.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); openIt(); } });
        });

        let touchX = 0;
        if (stage) {
          stage.addEventListener('touchstart', (ev) => { touchX = ev.touches[0].clientX; }, { passive: true });
          stage.addEventListener('touchend', (ev) => {
            const dx = ev.changedTouches[0].clientX - touchX;
            if (Math.abs(dx) > 45 && photos.length > 1) go(dx < 0 ? idx + 1 : idx - 1);
          }, { passive: true });
        }

        if (photos.length > 1 && sec.autoPlay !== false) {
          let timer = setInterval(() => { if (!card.classList.contains('is-collapsed')) go(idx + 1); }, 4500 + (sIdx * 400));
          state.spotlightTimers.push(timer);
          if (stage) {
            stage.addEventListener('mouseenter', () => clearInterval(timer));
            stage.addEventListener('mouseleave', () => {
              timer = setInterval(() => { if (!card.classList.contains('is-collapsed')) go(idx + 1); }, 4500 + (sIdx * 400));
              state.spotlightTimers.push(timer);
            });
          }
        }
      }

      // QR Zoom handlers
      card.querySelectorAll('[data-sp-qr]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const qr = qrs[Number(btn.getAttribute('data-sp-qr'))];
          if (qr) openQrZoomModal(qr);
        });
      });
    });
  }

  /* Keep legacy shim unused-safe */
  function renderAdmissionsShowcase(settings, items) {
    const showcase = $('admissionsShowcase');
    const hdrBtn = $('headerAdmissionsBtn');
    const slotBelow = $('admissionsSlotBelowHero');
    const slotFooter = $('admissionsSlotAboveFooter');

    if (state.carouselTimer) {
      clearInterval(state.carouselTimer);
      state.carouselTimer = null;
    }

    const enabled = settings.admissionsEnabled !== false && settings.admissionsPlacement !== 'hidden';
    const showHdr = enabled && settings.admissionsShowHeaderBtn !== false;
    hdrBtn.classList.toggle('hidden', !showHdr);
    $('headerAdmissionsBtnLabel').textContent = tr('admissionsHeaderBtnLabel', settings.admissionsHeaderBtnLabel || 'Admissions 2027–28');

    if (!enabled) {
      showcase.classList.add('hidden');
      return;
    }

    // Mount card in admin-selected slot
    if (settings.admissionsPlacement === 'above-footer') {
      slotFooter.appendChild(showcase);
    } else {
      slotBelow.appendChild(showcase);
    }
    showcase.classList.remove('hidden');

    // Sync compact teaser text from admin settings (preserves custom admin copy; translates default in Hindi!)
    const rawTeaserTitle = String(settings.admissionsTeaserTitle || '').trim();
    const rawTeaserSub = String(settings.admissionsTeaserSub || '').trim();
    const isDefaultTeaserTitle = !rawTeaserTitle || rawTeaserTitle === 'Admissions Open • Session 2027–28';
    const isDefaultTeaserSub = !rawTeaserSub || rawTeaserSub === 'Tap to view photos & registration QR codes';

    $('admTeaserTitle').textContent = isDefaultTeaserTitle
      ? tr('admissionsBadge', rawTeaserTitle || settings.admissionsBadge || settings.admissionsTitle || 'Admissions Open • Session 2027–28')
      : rawTeaserTitle;
    $('admTeaserSub').textContent = isDefaultTeaserSub
      ? uiT('admTeaserSub')
      : rawTeaserSub;
    setAdmissionsCollapsed(!settings.admissionsDefaultExpanded);

    $('admBadge').textContent = tr('admissionsBadge', settings.admissionsBadge || 'Admissions Open • Session 2027–28');
    $('admTitle').textContent = tr('admissionsTitle', settings.admissionsTitle || 'Admissions Open for Session 2027–28');
    $('admSubtitle').textContent = tr('admissionsSubtitle', settings.admissionsSubtitle || '');

    const highlights = String(tr('admissionsHighlights', settings.admissionsHighlights || ''))
      .split('|').map((h) => h.trim()).filter(Boolean);
    $('admHighlightsRow').innerHTML = highlights
      .map((h) => `<span class="adm-hl-pill">✓ ${escapeHtml(h)}</span>`).join('');

    $('admDatesWrap').classList.toggle('hidden', !String(settings.admissionsDatesLabel || '').trim());
    $('admDatesLabel').textContent = tr('admissionsDatesLabel', settings.admissionsDatesLabel || '');
    $('admHelplineWrap').classList.toggle('hidden', !String(settings.admissionsHelpline || '').trim());
    $('admHelpline').textContent = tr('admissionsHelpline', settings.admissionsHelpline || '');

    const ctaBtn = $('admCtaBtn');
    if (settings.admissionsCtaText && setSafeHref(ctaBtn, settings.admissionsCtaUrl)) {
      ctaBtn.textContent = tr('admissionsCtaText', settings.admissionsCtaText);
      ctaBtn.classList.remove('hidden');
    } else {
      ctaBtn.classList.add('hidden');
    }

    // Photos Carousel
    const photos = (items || []).filter((i) => i.kind === 'photo' && i.enabled !== false);
    const carWrap = $('admCarouselWrap');
    const track = $('admCarouselTrack');
    const dots = $('admDotsRow');

    if (photos.length === 0) {
      carWrap.classList.add('hidden');
    } else {
      carWrap.classList.remove('hidden');
      const icons = ['🎓', '🏫', '🏆', '📚', '🎨'];
      track.innerHTML = photos.map((p, idx) => {
        const pt = I18N ? I18N.tAdmissionItem(p, state.lang) : p;
        const src = API.normalizeImageUrl(p.imageUrl);
        const badge = pt.badge ? `<span class="adm-slide-badge">${escapeHtml(pt.badge)}</span>` : '';
        if (src) {
          return `
            <div class="adm-slide" data-slide-idx="${idx}" role="button" tabindex="0" aria-label="${escapeHtml(pt.title)}">
              <img src="${escapeHtml(src)}" alt="${escapeHtml(pt.title || 'Admission photo')}" />
              ${badge}
              ${(pt.title || pt.caption) ? `<div class="adm-slide-overlay"><h4>${escapeHtml(pt.title || '')}</h4><p>${escapeHtml(pt.caption || '')}</p></div>` : ''}
            </div>
          `;
        }
        return `
          <div class="adm-slide" data-slide-idx="${idx}" role="button" tabindex="0" aria-label="${escapeHtml(pt.title)}">
            <div class="adm-slide-poster adm-poster-theme-${idx % 3}">
              ${badge}
              <div class="adm-poster-icon" aria-hidden="true">${icons[idx % icons.length]}</div>
              <h4 class="adm-poster-title">${escapeHtml(pt.title || tr('admissionsTitle', 'Admissions Open 2027–28'))}</h4>
              <p class="adm-poster-desc">${escapeHtml(pt.caption || '')}</p>
            </div>
          </div>
        `;
      }).join('');

      dots.innerHTML = photos.map((_, idx) =>
        `<button type="button" class="adm-dot ${idx === 0 ? 'active' : ''}" data-dot-idx="${idx}" aria-label="Go to slide ${idx + 1}"></button>`
      ).join('');

      const multi = photos.length > 1;
      $('admPrevBtn').classList.toggle('hidden', !multi);
      $('admNextBtn').classList.toggle('hidden', !multi);
      dots.classList.toggle('hidden', !multi);

      state.carouselIndex = 0;
      const goToSlide = (n) => {
        state.carouselIndex = (n + photos.length) % photos.length;
        track.style.transform = `translateX(-${state.carouselIndex * 100}%)`;
        dots.querySelectorAll('.adm-dot').forEach((d, i) => d.classList.toggle('active', i === state.carouselIndex));
      };
      goToSlide(0);

      $('admPrevBtn').onclick = () => goToSlide(state.carouselIndex - 1);
      $('admNextBtn').onclick = () => goToSlide(state.carouselIndex + 1);
      dots.querySelectorAll('.adm-dot').forEach((d) => {
        d.onclick = () => goToSlide(Number(d.getAttribute('data-dot-idx')));
      });

      // Click slide -> lightbox
      track.querySelectorAll('.adm-slide').forEach((slideEl) => {
        const openIt = () => openPhotoLightbox(photos[Number(slideEl.getAttribute('data-slide-idx'))], Number(slideEl.getAttribute('data-slide-idx')));
        slideEl.onclick = openIt;
        slideEl.onkeydown = (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); openIt(); } };
      });

      // Touch swipe support
      let startX = 0;
      const stage = $('admCarouselStage');
      stage.ontouchstart = (ev) => { startX = ev.touches[0].clientX; };
      stage.ontouchend = (ev) => {
        const dx = ev.changedTouches[0].clientX - startX;
        if (Math.abs(dx) > 45 && multi) goToSlide(dx < 0 ? state.carouselIndex + 1 : state.carouselIndex - 1);
      };

      // Auto-play with pause on hover
      if (multi && settings.admissionsAutoPlay !== false) {
        const startTimer = () => {
          if (state.carouselTimer) clearInterval(state.carouselTimer);
          state.carouselTimer = setInterval(() => goToSlide(state.carouselIndex + 1), 4600);
        };
        startTimer();
        stage.onmouseenter = () => { if (state.carouselTimer) clearInterval(state.carouselTimer); };
        stage.onmouseleave = startTimer;
      }
    }

    // QR Codes Grid
    const qrs = (items || []).filter((i) => i.kind === 'qr' && i.enabled !== false);
    const qrSec = $('admQrSection');
    const qrGrid = $('admQrGrid');
    if (qrs.length === 0) {
      qrSec.classList.add('hidden');
    } else {
      qrSec.classList.remove('hidden');
      $('admQrTitle').textContent = tr('admissionsQrSectionTitle', settings.admissionsQrSectionTitle || 'Scan QR Codes for Quick Online Registration');
      $('admQrSub').textContent = tr('admissionsQrSectionSub', settings.admissionsQrSectionSub || '');

      qrGrid.innerHTML = qrs.map((qr, idx) => {
        const qt = I18N ? I18N.tAdmissionItem(qr, state.lang) : qr;
        const imgSrc = qr.qrMode === 'upload' && API.normalizeImageUrl(qr.imageUrl)
          ? API.normalizeImageUrl(qr.imageUrl)
          : API.buildQrImageUrl(qr.linkUrl, 280);
        const sz = Math.min(240, Math.max(110, Number(qr.qrSize) || 170));
        const safeLink = /^https?:\/\//i.test(String(qr.linkUrl || '').trim()) ? String(qr.linkUrl).trim() : '';

        return `
          <div class="qr-card">
            ${qt.badge ? `<span class="qr-card-badge">${escapeHtml(qt.badge)}</span>` : ''}
            ${imgSrc
              ? `<button type="button" class="qr-img-btn" data-qr-zoom="${idx}" aria-label="${escapeHtml(qt.title)}">
                   <img src="${escapeHtml(imgSrc)}" alt="QR code for ${escapeHtml(qt.title)}" style="width:${sz}px;height:${sz}px;" />
                 </button>`
              : `<div class="muted-note" style="padding:18px;">Add a target URL or upload a QR image in Admin.</div>`}
            <h4 class="qr-card-title">${escapeHtml(qt.title || 'Online Registration')}</h4>
            ${qt.caption ? `<p class="qr-card-caption">${escapeHtml(qt.caption)}</p>` : ''}
            <div class="qr-card-actions">
              ${imgSrc ? `<button type="button" class="btn-secondary-outline" data-qr-zoom="${idx}">${escapeHtml(uiT('zoomQr'))}</button>` : ''}
              ${safeLink ? `<a href="${escapeHtml(safeLink)}" target="_blank" rel="noopener noreferrer" class="btn-primary-solid">${escapeHtml(qt.buttonText || uiT('openRegLink'))}</a>` : ''}
            </div>
          </div>
        `;
      }).join('');

      qrGrid.querySelectorAll('[data-qr-zoom]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const qr = qrs[Number(btn.getAttribute('data-qr-zoom'))];
          if (qr) openQrZoomModal(qr);
        });
      });
    }
  }

  function setAdmissionsCollapsed(collapsed) {
    const card = $('admissionsShowcase');
    const toggle = $('admTeaserToggle');
    const actionLabel = $('admTeaserActionLabel');
    if (!card || !toggle) return;
    card.classList.toggle('is-collapsed', Boolean(collapsed));
    toggle.setAttribute('aria-expanded', String(!collapsed));
    const s = (state.publicConfig && state.publicConfig.settings) || {};
    const customView = String(s.admissionsTeaserViewLabel || '').trim();
    const customHide = String(s.admissionsTeaserHideLabel || '').trim();
    if (actionLabel) {
      actionLabel.textContent = collapsed
        ? ((customView && customView !== 'View') ? customView : uiT('admView'))
        : ((customHide && customHide !== 'Hide') ? customHide : uiT('admHide'));
    }
  }

  function openPhotoLightbox(photo, idx) {
    if (!photo) return;
    const pt = I18N ? I18N.tAdmissionItem(photo, state.lang) : photo;
    $('lightboxBadge').textContent = pt.badge || tr('admissionsBadge', 'Session 2027–28');
    $('lightboxBadge').classList.toggle('hidden', !pt.badge);
    $('lightboxTitle').textContent = pt.title || 'Admission Highlight';
    $('lightboxCaption').textContent = pt.caption || '';
    const src = API.normalizeImageUrl(photo.imageUrl);
    if (src) {
      $('lightboxVisualWrap').innerHTML = `<img src="${escapeHtml(src)}" alt="${escapeHtml(pt.title || 'Admission photo')}" />`;
    } else {
      $('lightboxVisualWrap').innerHTML = `
        <div class="adm-slide-poster adm-poster-theme-${idx % 3}" style="width:100%;">
          <div class="adm-poster-icon">🎓</div>
          <h4 class="adm-poster-title">${escapeHtml(pt.title || '')}</h4>
          <p class="adm-poster-desc">${escapeHtml(pt.caption || '')}</p>
        </div>
      `;
    }
    $('photoLightboxModal').classList.remove('hidden');
  }

  function openQrZoomModal(qr) {
    const qt = I18N ? I18N.tAdmissionItem(qr, state.lang) : qr;
    const imgSrc = qr.qrMode === 'upload' && API.normalizeImageUrl(qr.imageUrl)
      ? API.normalizeImageUrl(qr.imageUrl)
      : API.buildQrImageUrl(qr.linkUrl, 420);
    if (!imgSrc) return;
    $('qrZoomBadge').textContent = qt.badge || uiT('zoomQr');
    $('qrZoomTitle').textContent = qt.title || 'Scan QR Code';
    $('qrZoomImg').src = imgSrc;
    $('qrZoomCaption').textContent = qt.caption || '';
    const openLink = $('qrZoomOpenLink');
    const copyBtn = $('qrZoomCopyBtn');
    const safeLink = /^https?:\/\//i.test(String(qr.linkUrl || '').trim()) ? String(qr.linkUrl).trim() : '';
    state.activeQrCopyUrl = safeLink;
    if (safeLink) {
      openLink.href = safeLink;
      openLink.textContent = qt.buttonText || uiT('openRegLink');
      openLink.classList.remove('hidden');
      copyBtn.textContent = uiT('copyLink');
      copyBtn.classList.remove('hidden');
    } else {
      openLink.classList.add('hidden');
      copyBtn.classList.add('hidden');
    }
    $('qrZoomModal').classList.remove('hidden');
  }

  function renderClassDropdown(classes, placeholder) {
    const sel = $('className');
    const prev = sel.value;
    sel.innerHTML = `<option value="">${escapeHtml(placeholder)}</option>` +
      classes.map((c) => {
        const disp = I18N ? I18N.tClassName(c.name, state.lang) : c.name;
        return `<option value="${escapeHtml(c.name)}">${escapeHtml(disp)}</option>`;
      }).join('');
    if (prev && classes.some((c) => c.name === prev)) sel.value = prev;
  }

  function renderStarterChips(rawChips) {
    const row = $('starterChipsRow');
    const chips = String(rawChips || '')
      .split('|')
      .map((s) => s.trim())
      .filter(Boolean);

    if (chips.length === 0) {
      row.parentElement.classList.add('hidden');
      return;
    }
    row.parentElement.classList.remove('hidden');
    row.innerHTML = chips
      .map((label) => `<button type="button" class="spark-chip" data-chip="${escapeHtml(label)}">✨ ${escapeHtml(label)}</button>`)
      .join('');

    row.querySelectorAll('.spark-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        const text = btn.getAttribute('data-chip') || '';
        const area = $('mainFeedback');
        const current = area.value.trim();
        const snippet = text + ': ';
        area.value = current ? `${current}\n${snippet}` : snippet;
        area.focus();
        area.setSelectionRange(area.value.length, area.value.length);
        btn.classList.add('is-used');
        updateCharCounter();
        updateProgressBar();
        updateLiveSummary();
      });
    });
  }

  function renderDynamicQuestions(questions) {
    const container = $('dynamicQuestionsContainer');
    const secCard = $('sectionCard2');
    if (!questions || questions.length === 0) {
      secCard.classList.add('hidden');
      container.innerHTML = '';
      return;
    }
    secCard.classList.remove('hidden');

    container.innerHTML = questions.map((q, idx) => {
      const qt = I18N ? I18N.tQuestion(q, state.lang) : q;
      const reqMark = q.required ? '<span class="req-star" aria-hidden="true">*</span>' : '';
      const helper = qt.helperText ? `<p class="q-helper">${escapeHtml(qt.helperText)}</p>` : '';
      let controlHtml = '';

      if (q.type === 'rating') {
        const curVal = Number(state.formAnswers[q.id]) || 0;
        const defaultPrompt = tr('ratingPromptLabel', (state.publicConfig && state.publicConfig.settings && state.publicConfig.settings.ratingPromptLabel) || 'Tap a star to rate');
        const meta = RATING_META[curVal] || { emoji: '⭐', label: defaultPrompt };
        const stars = [1, 2, 3, 4, 5].map((n) => `
          <button type="button" class="star-btn ${n <= curVal ? 'is-active' : ''}" data-qid="${escapeHtml(q.id)}" data-val="${n}" aria-label="${n} / 5" aria-pressed="${n === curVal}">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.4l2.92 5.92 6.53.95-4.73 4.6 1.12 6.5L12 17.3l-5.84 3.07 1.12-6.5-4.73-4.6 6.53-.95L12 2.4z"/></svg>
          </button>
        `).join('');
        controlHtml = `
          <div class="star-rating-row" data-rating-group="${escapeHtml(q.id)}">
            <div class="stars-group" role="group" aria-label="${escapeHtml(qt.label)}">${stars}</div>
            <div class="rating-reaction" id="reaction-${escapeHtml(q.id)}">
              <span class="reaction-emoji">${meta.emoji}</span>
              <span class="reaction-label">${meta.label}</span>
            </div>
          </div>
        `;
      } else if (q.type === 'radio') {
        const cur = state.formAnswers[q.id] || '';
        const opts = (q.options || []).map((opt) => {
          const dispOpt = I18N ? I18N.tOption(opt, state.lang) : opt;
          return `
            <label class="pill-option">
              <input type="radio" name="q_${escapeHtml(q.id)}" value="${escapeHtml(opt)}" ${cur === opt ? 'checked' : ''} data-qid="${escapeHtml(q.id)}" />
              <span class="pill-label"><span class="pill-check-dot" aria-hidden="true">${cur === opt ? '✓' : ''}</span>${escapeHtml(dispOpt)}</span>
            </label>
          `;
        }).join('');
        controlHtml = `<div class="pill-options-grid" role="radiogroup" aria-label="${escapeHtml(qt.label)}">${opts}</div>`;
      } else if (q.type === 'checkbox') {
        const selected = Array.isArray(state.formAnswers[q.id]) ? state.formAnswers[q.id] : [];
        const opts = (q.options || []).map((opt) => {
          const isChecked = selected.includes(opt);
          const dispOpt = I18N ? I18N.tOption(opt, state.lang) : opt;
          return `
            <label class="pill-option is-checkbox">
              <input type="checkbox" value="${escapeHtml(opt)}" ${isChecked ? 'checked' : ''} data-qid="${escapeHtml(q.id)}" />
              <span class="pill-label"><span class="pill-check-dot" aria-hidden="true">${isChecked ? '✓' : ''}</span>${escapeHtml(dispOpt)}</span>
            </label>
          `;
        }).join('');
        controlHtml = `<div class="pill-options-grid" role="group" aria-label="${escapeHtml(qt.label)}">${opts}</div>`;
      } else if (q.type === 'select') {
        const cur = state.formAnswers[q.id] || '';
        const opts = (q.options || []).map((opt) => {
          const dispOpt = I18N ? I18N.tOption(opt, state.lang) : opt;
          return `<option value="${escapeHtml(opt)}" ${cur === opt ? 'selected' : ''}>${escapeHtml(dispOpt)}</option>`;
        }).join('');
        controlHtml = `<select class="select-input" data-qid="${escapeHtml(q.id)}" aria-label="${escapeHtml(qt.label)}"><option value="">${escapeHtml(uiT('chooseOption'))}</option>${opts}</select>`;
      } else if (q.type === 'consent') {
        const isChecked = state.formAnswers[q.id] === 'Yes';
        controlHtml = `
          <label class="consent-pill-check ${isChecked ? 'is-checked' : ''}">
            <input type="checkbox" data-consent-qid="${escapeHtml(q.id)}" ${isChecked ? 'checked' : ''} />
            <span>${escapeHtml(q.helperText || qt.label)}</span>
          </label>
        `;
      } else if (q.type === 'date') {
        const cur = state.formAnswers[q.id] || '';
        controlHtml = `<input type="date" class="text-input" data-qid="${escapeHtml(q.id)}" value="${escapeHtml(cur)}" />`;
      } else if (q.type === 'tel') {
        const cur = state.formAnswers[q.id] || '';
        controlHtml = `<input type="tel" class="text-input" maxlength="20" data-qid="${escapeHtml(q.id)}" value="${escapeHtml(cur)}" placeholder="e.g. +91 98765 43210" />`;
      } else if (q.type === 'email') {
        const cur = state.formAnswers[q.id] || '';
        controlHtml = `<input type="email" class="text-input" maxlength="120" data-qid="${escapeHtml(q.id)}" value="${escapeHtml(cur)}" placeholder="name@example.com" />`;
      } else if (q.type === 'textarea') {
        const cur = state.formAnswers[q.id] || '';
        controlHtml = `<textarea class="textarea-input" rows="3" maxlength="1500" data-qid="${escapeHtml(q.id)}" placeholder="${escapeHtml(uiT('writeThoughts'))}">${escapeHtml(cur)}</textarea>`;
      } else {
        const cur = state.formAnswers[q.id] || '';
        controlHtml = `<input type="text" class="text-input" maxlength="300" data-qid="${escapeHtml(q.id)}" value="${escapeHtml(cur)}" placeholder="${escapeHtml(uiT('yourAnswer'))}" />`;
      }

      return `
        <div class="q-card ${isQuestionAnswered(q) ? 'q-answered' : ''}" id="qcard-${escapeHtml(q.id)}">
          <div class="q-header">
            <div class="q-title"><span class="q-num">${state.lang === 'hi' ? 'प्र' : 'Q'}${idx + 1}.</span>${escapeHtml(qt.label)}${reqMark}</div>
          </div>
          ${q.type !== 'consent' ? helper : ''}
          ${controlHtml}
          <span class="field-error" id="err-q-${escapeHtml(q.id)}"></span>
        </div>
      `;
    }).join('');

    bindQuestionControls($('dynamicQuestionsContainer'));
  }

  function renderFieldControlHtml(q) {
    const qt = I18N ? I18N.tQuestion(q, state.lang) : q;
    if (q.type === 'rating') {
      const curVal = Number(state.formAnswers[q.id]) || 0;
      const defaultPrompt = tr('ratingPromptLabel', 'Tap a star to rate');
      const meta = RATING_META[curVal] || { emoji: '⭐', label: defaultPrompt };
      const stars = [1, 2, 3, 4, 5].map((n) => `
        <button type="button" class="star-btn ${n <= curVal ? 'is-active' : ''}" data-qid="${escapeHtml(q.id)}" data-val="${n}" aria-label="${n} / 5" aria-pressed="${n === curVal}">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.4l2.92 5.92 6.53.95-4.73 4.6 1.12 6.5L12 17.3l-5.84 3.07 1.12-6.5-4.73-4.6 6.53-.95L12 2.4z"/></svg>
        </button>
      `).join('');
      return `
        <div class="star-rating-row" data-rating-group="${escapeHtml(q.id)}">
          <div class="stars-group" role="group" aria-label="${escapeHtml(qt.label)}">${stars}</div>
          <div class="rating-reaction" id="reaction-${escapeHtml(q.id)}">
            <span class="reaction-emoji">${meta.emoji}</span>
            <span class="reaction-label">${meta.label}</span>
          </div>
        </div>
      `;
    }
    if (q.type === 'radio') {
      const cur = state.formAnswers[q.id] || '';
      const opts = (q.options || []).map((opt) => {
        const dispOpt = I18N ? I18N.tOption(opt, state.lang) : opt;
        return `
          <label class="pill-option">
            <input type="radio" name="q_${escapeHtml(q.id)}" value="${escapeHtml(opt)}" ${cur === opt ? 'checked' : ''} data-qid="${escapeHtml(q.id)}" />
            <span class="pill-label"><span class="pill-check-dot" aria-hidden="true">${cur === opt ? '✓' : ''}</span>${escapeHtml(dispOpt)}</span>
          </label>
        `;
      }).join('');
      return `<div class="pill-options-grid">${opts}</div>`;
    }
    if (q.type === 'checkbox') {
      const selected = Array.isArray(state.formAnswers[q.id]) ? state.formAnswers[q.id] : [];
      const opts = (q.options || []).map((opt) => {
        const isChecked = selected.includes(opt);
        const dispOpt = I18N ? I18N.tOption(opt, state.lang) : opt;
        return `
          <label class="pill-option is-checkbox">
            <input type="checkbox" value="${escapeHtml(opt)}" ${isChecked ? 'checked' : ''} data-qid="${escapeHtml(q.id)}" />
            <span class="pill-label"><span class="pill-check-dot" aria-hidden="true">${isChecked ? '✓' : ''}</span>${escapeHtml(dispOpt)}</span>
          </label>
        `;
      }).join('');
      return `<div class="pill-options-grid">${opts}</div>`;
    }
    if (q.type === 'select') {
      const cur = state.formAnswers[q.id] || '';
      const opts = (q.options || []).map((opt) => {
        const dispOpt = I18N ? I18N.tOption(opt, state.lang) : opt;
        return `<option value="${escapeHtml(opt)}" ${cur === opt ? 'selected' : ''}>${escapeHtml(dispOpt)}</option>`;
      }).join('');
      return `<select class="select-input" data-qid="${escapeHtml(q.id)}"><option value="">${escapeHtml(uiT('chooseOption'))}</option>${opts}</select>`;
    }
    if (q.type === 'consent') {
      const isChecked = state.formAnswers[q.id] === 'Yes';
      return `
        <label class="consent-pill-check ${isChecked ? 'is-checked' : ''}">
          <input type="checkbox" data-consent-qid="${escapeHtml(q.id)}" ${isChecked ? 'checked' : ''} />
          <span>${escapeHtml(q.helperText || qt.label)}</span>
        </label>
      `;
    }
    if (q.type === 'date') {
      return `<input type="date" class="text-input" data-qid="${escapeHtml(q.id)}" value="${escapeHtml(state.formAnswers[q.id] || '')}" />`;
    }
    if (q.type === 'tel') {
      return `<input type="tel" class="text-input" maxlength="20" data-qid="${escapeHtml(q.id)}" value="${escapeHtml(state.formAnswers[q.id] || '')}" placeholder="+91 98765 43210" />`;
    }
    if (q.type === 'email') {
      return `<input type="email" class="text-input" maxlength="120" data-qid="${escapeHtml(q.id)}" value="${escapeHtml(state.formAnswers[q.id] || '')}" placeholder="name@example.com" />`;
    }
    if (q.type === 'textarea') {
      return `<textarea class="textarea-input" rows="3" maxlength="1500" data-qid="${escapeHtml(q.id)}" placeholder="${escapeHtml(uiT('writeThoughts'))}">${escapeHtml(state.formAnswers[q.id] || '')}</textarea>`;
    }
    return `<input type="text" class="text-input" maxlength="300" data-qid="${escapeHtml(q.id)}" value="${escapeHtml(state.formAnswers[q.id] || '')}" placeholder="${escapeHtml(uiT('yourAnswer'))}" />`;
  }

  function renderCustomSections(customSecs) {
    const wrap = $('customSectionsContainer');
    if (!wrap) return;
    if (!customSecs || customSecs.length === 0) {
      wrap.innerHTML = '';
      return;
    }

    wrap.innerHTML = customSecs.map((sec) => {
      const fields = (sec.fields || []).filter((f) => f.visible !== false);
      const fieldsHtml = fields.map((f, idx) => {
        const reqMark = f.required ? '<span class="req-star" aria-hidden="true">*</span>' : '';
        const helper = f.helperText && f.type !== 'consent' ? `<p class="q-helper">${escapeHtml(f.helperText)}</p>` : '';
        return `
          <div class="q-card ${isQuestionAnswered(f) ? 'q-answered' : ''}" id="qcard-${escapeHtml(f.id)}">
            <div class="q-header">
              <div class="q-title"><span class="q-num">${idx + 1}.</span>${escapeHtml(f.label)}${reqMark}</div>
            </div>
            ${helper}
            ${renderFieldControlHtml(f)}
            <span class="field-error" id="err-q-${escapeHtml(f.id)}"></span>
          </div>
        `;
      }).join('');

      return `
        <div class="form-card" id="customsec-${escapeHtml(sec.id)}">
          <div class="section-head">
            <span class="step-badge">•</span>
            <div>
              <h2 class="section-title">${escapeHtml(sec.title || 'Additional Details')}</h2>
              ${sec.subtitle ? `<p class="section-sub">${escapeHtml(sec.subtitle)}</p>` : ''}
            </div>
          </div>
          <div class="questions-stack">${fieldsHtml}</div>
        </div>
      `;
    }).join('');

    bindQuestionControls(wrap);
  }

  function bindQuestionControls(scopeEl) {
    const container = scopeEl || $('dynamicQuestionsContainer');

    // Star ratings
    container.querySelectorAll('.star-btn').forEach((btn) => {
      const qid = btn.getAttribute('data-qid');
      const val = Number(btn.getAttribute('data-val'));

      btn.addEventListener('mouseenter', () => {
        const group = container.querySelector(`[data-rating-group="${CSS.escape(qid)}"]`);
        if (!group) return;
        group.querySelectorAll('.star-btn').forEach((b) => {
          b.classList.toggle('is-hover', Number(b.getAttribute('data-val')) <= val);
        });
        const reaction = $('reaction-' + qid);
        if (reaction) {
          reaction.querySelector('.reaction-emoji').textContent = RATING_META[val].emoji;
          reaction.querySelector('.reaction-label').textContent = RATING_META[val].label;
        }
      });

      btn.addEventListener('mouseleave', () => {
        const group = container.querySelector(`[data-rating-group="${CSS.escape(qid)}"]`);
        if (!group) return;
        const saved = Number(state.formAnswers[qid]) || 0;
        group.querySelectorAll('.star-btn').forEach((b) => {
          b.classList.remove('is-hover');
          b.classList.toggle('is-active', Number(b.getAttribute('data-val')) <= saved);
        });
        const reaction = $('reaction-' + qid);
        if (reaction) {
          const defaultPrompt = tr('ratingPromptLabel', (state.publicConfig && state.publicConfig.settings && state.publicConfig.settings.ratingPromptLabel) || 'Tap a star to rate');
          const meta = RATING_META[saved] || { emoji: '⭐', label: defaultPrompt };
          reaction.querySelector('.reaction-emoji').textContent = meta.emoji;
          reaction.querySelector('.reaction-label').textContent = meta.label;
        }
      });

      btn.addEventListener('click', () => {
        state.formAnswers[qid] = String(val);
        const group = container.querySelector(`[data-rating-group="${CSS.escape(qid)}"]`);
        if (group) {
          group.querySelectorAll('.star-btn').forEach((b) => {
            const bVal = Number(b.getAttribute('data-val'));
            b.classList.toggle('is-active', bVal <= val);
            b.setAttribute('aria-pressed', String(bVal === val));
          });
        }
        const reaction = $('reaction-' + qid);
        if (reaction) {
          const em = reaction.querySelector('.reaction-emoji');
          em.textContent = RATING_META[val].emoji;
          em.classList.remove('bounce');
          void em.offsetWidth;
          em.classList.add('bounce');
          reaction.querySelector('.reaction-label').textContent = RATING_META[val].label;
        }
        clearQuestionError(qid);
        updateCardAnsweredState(qid, true);
        updateProgressBar();
        updateLiveSummary();
      });
    });

    // Radios
    container.querySelectorAll('input[type="radio"]').forEach((input) => {
      input.addEventListener('change', () => {
        const qid = input.getAttribute('data-qid');
        state.formAnswers[qid] = input.value;
        container.querySelectorAll(`input[name="q_${CSS.escape(qid)}"]`).forEach((r) => {
          const dot = r.parentElement.querySelector('.pill-check-dot');
          if (dot) dot.textContent = r.checked ? '✓' : '';
        });
        clearQuestionError(qid);
        updateCardAnsweredState(qid, true);
        updateProgressBar();
        updateLiveSummary();
      });
    });

    // Checkboxes
    container.querySelectorAll('input[type="checkbox"]').forEach((input) => {
      input.addEventListener('change', () => {
        const qid = input.getAttribute('data-qid');
        const list = Array.from(container.querySelectorAll(`input[type="checkbox"][data-qid="${CSS.escape(qid)}"]:checked`))
          .map((c) => c.value);
        state.formAnswers[qid] = list;
        const dot = input.parentElement.querySelector('.pill-check-dot');
        if (dot) dot.textContent = input.checked ? '✓' : '';
        clearQuestionError(qid);
        updateCardAnsweredState(qid, list.length > 0);
        updateProgressBar();
      });
    });

    // Consent checkbox
    container.querySelectorAll('input[data-consent-qid]').forEach((cb) => {
      cb.addEventListener('change', () => {
        const qid = cb.getAttribute('data-consent-qid');
        state.formAnswers[qid] = cb.checked ? 'Yes' : '';
        cb.closest('.consent-pill-check').classList.toggle('is-checked', cb.checked);
        clearQuestionError(qid);
        updateCardAnsweredState(qid, cb.checked);
        updateProgressBar();
        updateLiveSummary();
      });
    });

    // Select, text, textarea, date, tel, email
    container.querySelectorAll('select[data-qid], input[type="text"][data-qid], input[type="date"][data-qid], input[type="tel"][data-qid], input[type="email"][data-qid], textarea[data-qid]').forEach((el) => {
      const evt = el.tagName === 'SELECT' ? 'change' : 'input';
      el.addEventListener(evt, () => {
        const qid = el.getAttribute('data-qid');
        state.formAnswers[qid] = el.value;
        clearQuestionError(qid);
        updateCardAnsweredState(qid, Boolean(el.value.trim()));
        updateProgressBar();
      });
    });
  }

  function isQuestionAnswered(q) {
    const val = state.formAnswers[q.id];
    if (Array.isArray(val)) return val.length > 0;
    return Boolean(String(val || '').trim());
  }

  function updateCardAnsweredState(qid, answered) {
    const card = $('qcard-' + qid);
    if (card) card.classList.toggle('q-answered', answered);
  }

  function clearQuestionError(qid) {
    const errEl = $('err-q-' + qid);
    if (errEl) errEl.textContent = '';
    const card = $('qcard-' + qid);
    if (card) card.classList.remove('q-invalid');
  }

  function updateCharCounter() {
    const area = $('mainFeedback');
    $('charCounter').textContent = `${area.value.length} / 3000`;
  }

  function updateProgressBar() {
    const activeSecs = ((state.publicConfig && state.publicConfig.sections) || []).filter((s) => s.visible !== false);
    const stuSec = activeSecs.find((s) => s.type === 'student_details');
    const fbSec = activeSecs.find((s) => s.type === 'detailed_feedback');
    const qSecActive = activeSecs.some((s) => s.type === 'questions');

    const trackedCore = [];
    if (stuSec && stuSec.includeStudentName !== false) trackedCore.push(Boolean($('studentName').value.trim()));
    if (stuSec && stuSec.includeClass !== false) trackedCore.push(Boolean($('className').value.trim()));
    if (stuSec && stuSec.includeParentName !== false) trackedCore.push(Boolean($('parentName').value.trim()));
    if (fbSec && fbSec.includeMainFeedback !== false) trackedCore.push($('mainFeedback').value.trim().length >= 3);

    const activeFields = [];
    if (qSecActive) {
      ((state.publicConfig && state.publicConfig.questions) || []).forEach((q) => {
        if (q.visible !== false) activeFields.push(q);
      });
    }
    activeSecs.forEach((sec) => {
      if (sec.type === 'custom' && Array.isArray(sec.fields)) {
        sec.fields.forEach((f) => {
          if (f.visible !== false) activeFields.push(f);
        });
      }
    });

    const reqFields = activeFields.filter((q) => q.required);
    const coreFilled = trackedCore.filter(Boolean).length;
    const totalTracked = trackedCore.length + (reqFields.length > 0 ? reqFields.length : Math.min(3, activeFields.length));

    let qFilled = 0;
    if (reqFields.length > 0) {
      qFilled = reqFields.filter((q) => isQuestionAnswered(q)).length;
    } else {
      qFilled = Math.min(3, activeFields.filter((q) => isQuestionAnswered(q)).length);
    }

    const pct = totalTracked > 0 ? Math.min(100, Math.round(((coreFilled + qFilled) / totalTracked) * 100)) : 0;
    $('progressFill').style.width = pct + '%';
    $('progressPercent').textContent = pct + '%';
    $('progressTrack').setAttribute('aria-valuenow', String(pct));

    const s = (state.publicConfig && state.publicConfig.settings) || {};
    let label = tr('progressLabelStart', s.progressLabelStart || 'Let’s get started');
    if (pct >= 100) label = tr('progressLabelReady', s.progressLabelReady || 'Ready to submit! 🎉');
    else if (pct >= 75) label = tr('progressLabelAlmost', s.progressLabelAlmost || 'Almost done!');
    else if (pct >= 45) label = tr('progressLabelHalf', s.progressLabelHalf || 'Halfway there!');
    else if (pct > 0) label = tr('progressLabelGreat', s.progressLabelGreat || 'Great start!');
    $('progressMilestone').textContent = label;

    // Gentle milestone micro-toast when crossing 100%
    if (pct === 100 && state.lastMilestonePct < 100 && state.publicConfig) {
      showToast(tr('progressLabelReady', s.progressLabelReady || 'All set! Ready to submit.'), 'success');
    }
    state.lastMilestonePct = pct;
  }

  /* --------------------------------------------------------------------------
   * Form Submission
   * ------------------------------------------------------------------------ */
  async function handleFormSubmit(e) {
    e.preventDefault();
    const errBox = $('submitErrorBox');
    errBox.classList.add('hidden');

    // Clear previous field errors
    ['studentName', 'className', 'parentName', 'mainFeedback'].forEach((id) => {
      $(id).classList.remove('input-invalid');
      const er = $('err-' + id);
      if (er) er.textContent = '';
    });

    const studentName = $('studentName').value.trim();
    const className = $('className').value.trim();
    const parentName = $('parentName').value.trim();
    const feedback = $('mainFeedback').value.trim();

    const activeSecs = ((state.publicConfig && state.publicConfig.sections) || []).filter((s) => s.visible !== false);
    const stuSec = activeSecs.find((s) => s.type === 'student_details');
    const fbSec = activeSecs.find((s) => s.type === 'detailed_feedback');
    const qSecActive = activeSecs.some((s) => s.type === 'questions');

    const reqStudent = Boolean(stuSec && stuSec.includeStudentName !== false);
    const reqClass = Boolean(stuSec && stuSec.includeClass !== false);
    const reqParent = Boolean(stuSec && stuSec.includeParentName !== false);
    const reqFeedback = Boolean(fbSec && fbSec.includeMainFeedback !== false);

    let firstInvalidEl = null;
    if (reqStudent && !studentName) {
      $('studentName').classList.add('input-invalid');
      $('err-studentName').textContent = uiT('errStudent');
      firstInvalidEl = firstInvalidEl || $('studentName');
    }
    if (reqClass && !className) {
      $('className').classList.add('input-invalid');
      $('err-className').textContent = uiT('errClass');
      firstInvalidEl = firstInvalidEl || $('className');
    }
    if (reqParent && !parentName) {
      $('parentName').classList.add('input-invalid');
      $('err-parentName').textContent = uiT('errParent');
      firstInvalidEl = firstInvalidEl || $('parentName');
    }

    const fieldsToCheck = [];
    if (qSecActive) {
      ((state.publicConfig && state.publicConfig.questions) || []).forEach((q) => {
        if (q.visible !== false) fieldsToCheck.push(q);
      });
    }
    activeSecs.forEach((sec) => {
      if (sec.type === 'custom' && Array.isArray(sec.fields)) {
        sec.fields.forEach((f) => {
          if (f.visible !== false) fieldsToCheck.push(f);
        });
      }
    });

    fieldsToCheck.forEach((q) => {
      clearQuestionError(q.id);
      if (q.required && !isQuestionAnswered(q)) {
        const er = $('err-q-' + q.id);
        if (er) er.textContent = uiT('errRequiredQ');
        const card = $('qcard-' + q.id);
        if (card) {
          card.classList.add('q-invalid');
          firstInvalidEl = firstInvalidEl || card;
        }
      }
    });

    if (reqFeedback && feedback.length < 3) {
      $('mainFeedback').classList.add('input-invalid');
      $('err-mainFeedback').textContent = uiT('errFeedback');
      firstInvalidEl = firstInvalidEl || $('mainFeedback');
    }

    if (firstInvalidEl) {
      firstInvalidEl.classList.remove('shake-invalid');
      void firstInvalidEl.offsetWidth;
      firstInvalidEl.classList.add('shake-invalid');
      firstInvalidEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      if (firstInvalidEl.focus) firstInvalidEl.focus({ preventScroll: true });
      return;
    }

    const submitBtn = $('submitBtn');
    submitBtn.disabled = true;
    $('submitSpinner').classList.remove('hidden');
    document.querySelector('.btn-submit-arrow').classList.add('hidden');

    try {
      const res = await API.submitFeedback({
        formId: state.activeForm ? state.activeForm.formId : '',
        formSlug: state.activeForm ? state.activeForm.slug : '',
        studentName,
        className,
        parentName,
        feedback,
        answers: state.formAnswers
      });

      if (!res || !res.ok || !res.data) {
        throw new Error((res && res.error) || 'Could not submit feedback. Please try again.');
      }

      // Show Thank-You Screen with exact submission Date & Time
      $('formExperience').classList.add('hidden');
      const dispCls = I18N ? I18N.tClassName(className, state.lang) : className;
      if (parentName && studentName) {
        $('thankYouGreeting').textContent = I18N
          ? I18N.ui('thankYouGreeting', state.lang)(parentName, studentName, dispCls || 'DAV NTPC')
          : `Dear ${parentName}, thank you for sharing feedback for ${studentName}${dispCls ? ' (' + dispCls + ')' : ''}.`;
      } else if (parentName) {
        $('thankYouGreeting').textContent = state.lang === 'hi'
          ? `प्रिय ${parentName}, अपना बहुमूल्य उत्तर साझा करने हेतु धन्यवाद।`
          : `Dear ${parentName}, thank you for submitting your response.`;
      } else {
        $('thankYouGreeting').textContent = state.lang === 'hi'
          ? 'अपना बहुमूल्य उत्तर साझा करने हेतु हृदय से धन्यवाद!'
          : 'Thank you sincerely for submitting your response!';
      }
      $('thankYouRefId').textContent = res.data.submissionId || 'DAV-CONFIRMED';
      const subDateText = res.data.submittedDate || formatDate(res.data.submittedAt);
      const subTimeText = res.data.submittedTime || new Date(res.data.submittedAt || Date.now()).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true }).toUpperCase();
      $('thankYouTimestamp').textContent = `${uiT('submittedOn')}: ${subDateText} • ${subTimeText}`;
      $('thankYouScreen').classList.remove('hidden');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      launchConfetti();
    } catch (err) {
      errBox.textContent = err && err.message ? err.message : 'Submission failed. Please try again.';
      errBox.classList.remove('hidden');
    } finally {
      submitBtn.disabled = false;
      $('submitSpinner').classList.add('hidden');
      document.querySelector('.btn-submit-arrow').classList.remove('hidden');
    }
  }

  function resetPublicForm() {
    $('feedbackForm').reset();
    state.formAnswers = {};
    state.lastMilestonePct = 0;
    document.querySelectorAll('.mood-btn').forEach((b) => b.classList.remove('is-selected'));
    $('moodResponseText').classList.add('hidden');
    document.querySelectorAll('.spark-chip').forEach((b) => b.classList.remove('is-used'));
    if (state.publicConfig) {
      renderDynamicQuestions(state.publicConfig.questions || []);
      renderNpsScale();
    }
    updateCharCounter();
    updateProgressBar();
    updateLiveSummary();
    $('thankYouScreen').classList.add('hidden');
    $('formExperience').classList.remove('hidden');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /* --------------------------------------------------------------------------
   * Admin Auth & Navigation
   * ------------------------------------------------------------------------ */
  function openAdminEntry() {
    if (API.getToken() && state.admin) {
      showAdminPortal();
      loadAdminDashboard();
      return;
    }
    if (API.getToken()) {
      API.adminVerifySession()
        .then((res) => {
          if (res && res.ok && res.data && res.data.admin) {
            state.admin = res.data.admin;
            showAdminPortal();
            loadAdminDashboard();
          } else {
            openLoginModal();
          }
        })
        .catch(() => openLoginModal());
      return;
    }
    openLoginModal();
  }

  function openLoginModal() {
    $('loginErrorBox').classList.add('hidden');
    $('adminLoginForm').reset();
    $('adminLoginModal').classList.remove('hidden');
    setTimeout(() => $('loginAdminId').focus(), 60);
  }

  function closeLoginModal() {
    $('adminLoginModal').classList.add('hidden');
  }

  async function handleAdminLoginSubmit(e) {
    e.preventDefault();
    const errBox = $('loginErrorBox');
    errBox.classList.add('hidden');
    const btn = $('loginSubmitBtn');
    btn.disabled = true;
    btn.textContent = uiT('loginSigningIn');

    try {
      const id = $('loginAdminId').value.trim();
      const pw = $('loginPassword').value;
      const res = await API.adminLogin(id, pw);
      if (!res || !res.ok || !res.data) {
        throw new Error((res && res.error) || 'Invalid credentials.');
      }
      state.admin = res.data.admin;
      closeLoginModal();
      showAdminPortal();
      await loadAdminDashboard();
    } catch (err) {
      errBox.textContent = err && err.message ? err.message : 'Login failed.';
      errBox.classList.remove('hidden');
    } finally {
      btn.disabled = false;
      btn.textContent = uiT('loginBtn');
    }
  }

  function startAdminLivePoll() {
    stopAdminLivePoll();
    if (!state.livePollEnabled) return;
    state.livePollTimer = setInterval(() => {
      if (!state.admin || document.hidden) return;
      if ($('adminPortalView').classList.contains('hidden')) return;
      // Only refresh silently while viewing the Responses tab so edits in other tabs are never interrupted
      if (state.currentAdminTab !== 'responses') return;
      loadAdminDashboard(true);
    }, 15000);
  }

  function stopAdminLivePoll() {
    if (state.livePollTimer) {
      clearInterval(state.livePollTimer);
      state.livePollTimer = null;
    }
  }

  function showAdminPortal() {
    closePopupNotification();
    $('publicPortalView').classList.add('hidden');
    $('topMarquee').classList.add('hidden');
    $('siteHeader').classList.add('hidden');
    $('adminPortalView').classList.remove('hidden');
    // Show Demo Mode badge ONLY inside Admin Portal
    $('adminDemoBadge').classList.toggle('hidden', !API.isDemoMode());
    startAdminLivePoll();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  async function backToPublicPortal() {
    stopAdminLivePoll();
    $('adminPortalView').classList.add('hidden');
    $('siteHeader').classList.remove('hidden');
    $('publicPortalView').classList.remove('hidden');
    await loadPublicPortal();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  async function handleAdminLogout() {
    stopAdminLivePoll();
    await API.adminLogout();
    state.admin = null;
    state.dashboard = null;
    showToast('Signed out of Admin Control Center.', 'info');
    await backToPublicPortal();
  }

  function switchAdminTab(tabName) {
    state.currentAdminTab = tabName;
    document.querySelectorAll('.admin-tab').forEach((btn) => {
      const active = btn.getAttribute('data-tab') === tabName;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    document.querySelectorAll('.admin-panel').forEach((panel) => {
      panel.classList.toggle('active', panel.id === 'panel-' + tabName);
    });
  }

  async function loadAdminDashboard(isSilentPoll = false) {
    try {
      const prevCount = (state.dashboard && Array.isArray(state.dashboard.responses))
        ? state.dashboard.responses.length
        : 0;
      const res = await API.adminGetDashboard();
      if (!res || !res.ok || !res.data) {
        if (res && res.code === 'UNAUTHORIZED') {
          stopAdminLivePoll();
          showToast('Session expired. Please sign in again.', 'error');
          await backToPublicPortal();
          openLoginModal();
          return;
        }
        throw new Error((res && res.error) || 'Failed to load dashboard.');
      }

      const cleanDash = sanitizeConfigFromBackend(res.data);
      const newCount = Array.isArray(cleanDash.responses) ? cleanDash.responses.length : 0;
      state.dashboard = cleanDash;
      state.admin = cleanDash.admin;

      if ($('liveLastSyncText')) {
        $('liveLastSyncText').textContent = 'Updated ' + new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true });
      }

      if (isSilentPoll) {
        renderResponsesTab();
        if (newCount > prevCount) {
          const diff = newCount - prevCount;
          showToast(`${diff} new submission${diff > 1 ? 's' : ''} received live!`, 'success');
        }
        return;
      }

      state.draftClasses = (cleanDash.classes || []).map((c) => Object.assign({}, c));
      state.draftQuestions = (cleanDash.questions || []).map((q) => Object.assign({}, q, { options: (q.options || []).slice() }));
      state.draftAds = (cleanDash.ads || []).map((a) => Object.assign({}, a));
      state.draftAdmissionItems = (cleanDash.admissionItems || []).map((item) => Object.assign({}, item));
      state.draftSpotlights = cloneSpotlightsArray(cleanDash.spotlights || []);

      $('adminWelcomeText').textContent = `Signed in as ${state.admin.displayName || state.admin.adminId} (${state.admin.adminId})`;
      $('adminDemoBadge').classList.toggle('hidden', !(cleanDash.demoMode || API.isDemoMode()));

      renderResponsesTab();
      renderFormsManager();
      populateBrandingForm(cleanDash.settings || {});
      populateSpotlightsTab(cleanDash.settings || {});
      populateMarqueeForm(cleanDash.settings || {});
      renderAdsEditor();
      renderClassesManager();
      if (state.editingQuestionsFormId) {
        const activeF = (cleanDash.forms || []).find((f) => f.formId === state.editingQuestionsFormId);
        if (activeF) openFormQuestionsEditor(activeF.formId);
        else closeFormQuestionsEditor();
      }
      renderSecurityTab();
    } catch (err) {
      if (!isSilentPoll) {
        showToast(err && err.message ? err.message : 'Error loading dashboard.', 'error');
      }
    }
  }

  /* --------------------------------------------------------------------------
   * Admin Tab 1: Responses
   * ------------------------------------------------------------------------ */
  function renderResponsesTab() {
    const d = state.dashboard;
    if (!d) return;
    const allResponses = d.responses || [];
    const formsList = d.forms || [];
    const settings = d.settings || {};

    // Populate Form Filter dropdown
    const formFilterSel = $('responseFormFilter');
    const prevFormFilter = formFilterSel.value;
    formFilterSel.innerHTML = '<option value="">All Forms</option>' +
      formsList.map((f) => `<option value="${escapeHtml(f.formId)}">${escapeHtml(f.name)} (${f.responseCount || 0})</option>`).join('');
    if (prevFormFilter && formsList.some((f) => f.formId === prevFormFilter)) {
      formFilterSel.value = prevFormFilter;
    }

    const activeFormFilter = formFilterSel.value;
    const selectedFormObj = activeFormFilter ? formsList.find((f) => f.formId === activeFormFilter) : null;
    const activeQs = selectedFormObj
      ? (selectedFormObj.questions || []).filter((q) => q.visible !== false).length
      : formsList.reduce((sum, f) => sum + (f.questions || []).filter((q) => q.visible !== false).length, 0);
    const responses = activeFormFilter
      ? allResponses.filter((r) => (r.formId || 'default') === activeFormFilter)
      : allResponses;

    $('kpiTotalFeedback').textContent = responses.length.toLocaleString('en-IN');
    const rated = responses.filter((r) => typeof r.averageRating === 'number' && !isNaN(r.averageRating));
    const avgAll = rated.length > 0
      ? (rated.reduce((acc, r) => acc + r.averageRating, 0) / rated.length).toFixed(2)
      : '—';
    $('kpiAvgRating').textContent = avgAll === '—' ? '—' : avgAll + ' ★';
    $('kpiVisitors').textContent = (Number(settings.visitorCount) || 0).toLocaleString('en-IN');
    $('kpiActiveQuestions').textContent = String(activeQs);

    // Populate class filter
    const filterSel = $('responseClassFilter');
    const prevFilter = filterSel.value;
    const uniqueClasses = Array.from(new Set(responses.map((r) => r.className).filter(Boolean))).sort();
    filterSel.innerHTML = '<option value="">All Classes</option>' +
      uniqueClasses.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
    if (prevFilter && uniqueClasses.includes(prevFilter)) filterSel.value = prevFilter;

    // Class breakdown bar chart
    const counts = {};
    responses.forEach((r) => {
      const k = r.className || 'Unspecified';
      counts[k] = (counts[k] || 0) + 1;
    });
    const sortedEntries = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    const chart = $('classChartContainer');
    if (sortedEntries.length === 0) {
      chart.innerHTML = '<p class="muted-note">No submissions yet to display breakdown.</p>';
    } else {
      const maxVal = Math.max(...sortedEntries.map((e) => e[1]), 1);
      chart.innerHTML = sortedEntries.slice(0, 12).map(([cls, count]) => `
        <div class="bar-row">
          <span class="bar-label" title="${escapeHtml(cls)}">${escapeHtml(cls)}</span>
          <div class="bar-track"><div class="bar-fill" style="width:${Math.round((count / maxVal) * 100)}%"></div></div>
          <span class="bar-count">${count}</span>
        </div>
      `).join('');
    }

    renderResponsesTable();
  }

  function getFilteredResponses() {
    const all = (state.dashboard && state.dashboard.responses) || [];
    const formFilter = $('responseFormFilter').value;
    const q = $('responseSearchInput').value.trim().toLowerCase();
    const cls = $('responseClassFilter').value;

    return all.filter((r) => {
      if (formFilter && (r.formId || 'default') !== formFilter) return false;
      if (cls && r.className !== cls) return false;
      if (!q) return true;
      const hay = [r.submissionId, r.formName, r.studentName, r.parentName, r.className, r.feedback].join(' ').toLowerCase();
      return hay.includes(q);
    });
  }

  function cleanHeaderLabel(rawHeader) {
    return String(rawHeader || '').replace(/\s*\[[^\]]+\]\s*$/, '').trim();
  }

  function getActiveSheetHeaders(visibleList) {
    const formFilter = $('responseFormFilter') ? $('responseFormFilter').value : '';
    const formsList = (state.dashboard && state.dashboard.forms) || [];
    if (formFilter) {
      const f = formsList.find((x) => x.formId === formFilter);
      if (f && Array.isArray(f.sheetHeaders) && f.sheetHeaders.length > 0) {
        return f.sheetHeaders.slice();
      }
      if (visibleList.length > 0 && Array.isArray(visibleList[0].sheetHeaders)) {
        return visibleList[0].sheetHeaders.slice();
      }
      return [];
    }
    // All Forms: preserve exact union of real Google Sheet headers present in submissions
    const out = [];
    const seen = new Set();
    visibleList.forEach((r) => {
      (r.sheetHeaders || []).forEach((h) => {
        if (h && !seen.has(h)) {
          seen.add(h);
          out.push(h);
        }
      });
    });
    return out;
  }

  function renderResponsesTable() {
    const list = getFilteredResponses();
    const thead = $('responsesTableHead');
    const tbody = $('responsesTableBody');
    const empty = $('responsesEmptyState');
    const formFilter = $('responseFormFilter') ? $('responseFormFilter').value : '';
    const showFormCol = !formFilter;
    const sheetHeaders = getActiveSheetHeaders(list);

    // Rebuild thead STRICTLY from exact Google Sheet headers!
    if (thead) {
      const colsHtml = sheetHeaders.map((h) => `<th>${escapeHtml(cleanHeaderLabel(h))}</th>`).join('');
      thead.innerHTML = `
        <tr>
          <th style="width:40px;text-align:center;">
            <input type="checkbox" id="selectAllResponsesCb" aria-label="Select all feedback rows" />
          </th>
          ${showFormCol ? '<th>Form</th>' : ''}
          ${colsHtml || '<th>Submission ID</th>'}
          <th>Actions</th>
        </tr>
      `;
      const selAll = $('selectAllResponsesCb');
      if (selAll) {
        selAll.addEventListener('change', (e) => {
          const vis = getFilteredResponses();
          vis.forEach((r) => {
            if (e.target.checked) state.selectedResponseIds.add(r.submissionId);
            else state.selectedResponseIds.delete(r.submissionId);
          });
          renderResponsesTable();
        });
      }
    }

    if (list.length === 0) {
      tbody.innerHTML = '';
      empty.textContent = ((state.dashboard && state.dashboard.responses) || []).length === 0
        ? 'No submissions recorded yet.'
        : 'No submissions match your filter.';
      empty.classList.remove('hidden');
      updateBulkDeleteUI([]);
      return;
    }
    empty.classList.add('hidden');
    tbody.innerHTML = list.map((r) => {
      const checked = state.selectedResponseIds.has(r.submissionId);
      const cells = r.rowCells || {};
      const dataCellsHtml = sheetHeaders.map((h) => {
        const val = cells.hasOwnProperty(h) ? String(cells[h] || '') : '';
        const low = h.toLowerCase();
        if (low === 'average rating' && val) {
          return `<td><span class="rating-badge">${escapeHtml(val)} ★</span></td>`;
        }
        if (low === 'submission id') {
          return `<td><strong>${escapeHtml(val)}</strong></td>`;
        }
        const clipped = val.length > 60 ? val.slice(0, 60) + '…' : val;
        return `<td title="${escapeHtml(val)}">${clipped ? escapeHtml(clipped) : '—'}</td>`;
      }).join('');

      return `
      <tr>
        <td style="text-align:center;">
          <input type="checkbox" class="row-select-cb" data-sel-id="${escapeHtml(r.submissionId)}" ${checked ? 'checked' : ''} aria-label="Select submission ${escapeHtml(r.submissionId)}" />
        </td>
        ${showFormCol ? `<td><span class="sheet-pill">${escapeHtml(r.formName || 'Parent Feedback Form')}</span></td>` : ''}
        ${dataCellsHtml}
        <td>
          <div class="manager-row-actions">
            <button type="button" class="icon-btn" data-view-id="${escapeHtml(r.submissionId)}">View</button>
            <button type="button" class="icon-btn danger" data-del-id="${escapeHtml(r.submissionId)}">Delete</button>
          </div>
        </td>
      </tr>
    `;
    }).join('');

    tbody.querySelectorAll('[data-sel-id]').forEach((cb) => {
      cb.addEventListener('change', () => {
        const id = cb.getAttribute('data-sel-id');
        if (cb.checked) state.selectedResponseIds.add(id);
        else state.selectedResponseIds.delete(id);
        updateBulkDeleteUI(list);
      });
    });
    tbody.querySelectorAll('[data-view-id]').forEach((btn) => {
      btn.addEventListener('click', () => openResponseDetail(btn.getAttribute('data-view-id')));
    });
    tbody.querySelectorAll('[data-del-id]').forEach((btn) => {
      btn.addEventListener('click', () => confirmDeleteResponse(btn.getAttribute('data-del-id')));
    });
    updateBulkDeleteUI(list);
  }

  function updateBulkDeleteUI(visibleList) {
    const bulkBtn = $('bulkDeleteResponsesBtn');
    const selectAll = $('selectAllResponsesCb');
    const count = state.selectedResponseIds.size;
    if (bulkBtn) {
      bulkBtn.classList.toggle('hidden', count === 0);
      bulkBtn.textContent = `Delete Selected (${count})`;
    }
    if (selectAll) {
      const visIds = (visibleList || []).map((r) => r.submissionId);
      const allSelected = visIds.length > 0 && visIds.every((id) => state.selectedResponseIds.has(id));
      selectAll.checked = allSelected;
      selectAll.disabled = visIds.length === 0;
    }
  }

  async function confirmBulkDeleteResponses() {
    const ids = Array.from(state.selectedResponseIds);
    if (ids.length === 0) return;
    if (!window.confirm(`Permanently delete ${ids.length} selected feedback submission${ids.length > 1 ? 's' : ''}?`)) return;
    const btn = $('bulkDeleteResponsesBtn');
    btn.disabled = true;
    btn.textContent = 'Deleting...';
    try {
      const formFilter = $('responseFormFilter').value || '';
      const res = await API.adminDeleteResponsesBulk(ids, formFilter);
      if (!res || !res.ok) throw new Error((res && res.error) || 'Bulk delete failed.');
      const delSet = new Set((res.data && res.data.deletedIds) || ids);
      state.dashboard.responses = (state.dashboard.responses || []).filter((r) => !delSet.has(r.submissionId));
      state.selectedResponseIds.clear();
      syncFormCountsFromResponses();
      renderResponsesTab();
      renderFormsManager();
      showToast(`Deleted ${delSet.size} submission${delSet.size !== 1 ? 's' : ''} from Google Sheet.`, 'success');
    } catch (err) {
      showToast(err && err.message ? err.message : 'Bulk delete failed.', 'error');
    } finally {
      btn.disabled = false;
      updateBulkDeleteUI(getFilteredResponses());
    }
  }

  function openResponseDetail(submissionId) {
    const rec = ((state.dashboard && state.dashboard.responses) || []).find((r) => r.submissionId === submissionId);
    if (!rec) return;
    state.activeDetailId = submissionId;
    $('detailModalTitle').textContent = rec.studentName
      ? `${rec.studentName}${rec.className ? ' — ' + rec.className : ''}`
      : `${rec.formName || 'Submission'} — ${rec.submissionId}`;
    $('detailModalSub').textContent = `Form: ${rec.formName || 'Parent Feedback Form'} • Ref: ${rec.submissionId}`;

    // Render STRICTLY the exact columns present in this submission's Google Sheet!
    const sheetHeaders = Array.isArray(rec.sheetHeaders) && rec.sheetHeaders.length > 0
      ? rec.sheetHeaders
      : Object.keys(rec.rowCells || {});
    const cells = rec.rowCells || {};
    const itemsHtml = sheetHeaders.map((h) => {
      const val = cells.hasOwnProperty(h) ? String(cells[h] || '') : '';
      return `
        <div class="detail-item">
          <div class="detail-label">${escapeHtml(cleanHeaderLabel(h))}</div>
          <div class="detail-val" style="white-space:pre-wrap;">${val ? escapeHtml(val) : '—'}</div>
        </div>
      `;
    }).join('');

    $('detailModalBody').innerHTML = `<div class="detail-answers-list">${itemsHtml}</div>`;
    $('responseDetailModal').classList.remove('hidden');
  }

  function syncFormCountsFromResponses() {
    if (!state.dashboard || !Array.isArray(state.dashboard.forms)) return;
    const all = state.dashboard.responses || [];
    state.dashboard.forms.forEach((f) => {
      f.responseCount = all.filter((r) => (r.formId || 'default') === f.formId).length;
    });
  }

  async function confirmDeleteResponse(submissionId) {
    if (!submissionId) return;
    if (!window.confirm(`Permanently delete feedback submission ${submissionId}?`)) return;
    try {
      const rec = ((state.dashboard && state.dashboard.responses) || []).find((r) => r.submissionId === submissionId);
      const res = await API.adminDeleteResponse(submissionId, rec ? rec.formId : '');
      if (!res || !res.ok) throw new Error((res && res.error) || 'Failed to delete submission.');
      state.dashboard.responses = (state.dashboard.responses || []).filter((r) => r.submissionId !== submissionId);
      state.selectedResponseIds.delete(submissionId);
      syncFormCountsFromResponses();
      $('responseDetailModal').classList.add('hidden');
      renderResponsesTab();
      renderFormsManager();
      showToast(`Deleted ${submissionId} from Google Sheet & shifted rows up.`, 'success');
    } catch (err) {
      showToast(err && err.message ? err.message : 'Delete failed.', 'error');
    }
  }

  function exportResponsesCsv() {
    const list = getFilteredResponses();
    if (list.length === 0) {
      showToast('No responses to export.', 'error');
      return;
    }

    const csvSafe = (val) => {
      let s = String(val === null || val === undefined ? '' : val);
      if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
      return '"' + s.replace(/"/g, '""') + '"';
    };

    const formFilter = $('responseFormFilter') ? $('responseFormFilter').value : '';
    const sheetHeaders = getActiveSheetHeaders(list);
    const exportHeaders = (formFilter ? [] : ['Form Name']).concat(sheetHeaders.map(cleanHeaderLabel));
    const rows = list.map((r) => {
      const cells = r.rowCells || {};
      return (formFilter ? [] : [r.formName || 'Parent Feedback Form'])
        .concat(sheetHeaders.map((h) => cells.hasOwnProperty(h) ? cells[h] : ''));
    });

    const csv = [exportHeaders.map(csvSafe).join(',')].concat(rows.map((row) => row.map(csvSafe).join(','))).join('\r\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dav-ntpc-feedback-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('CSV exported successfully.', 'success');
  }

  /* --------------------------------------------------------------------------
   * Admin Tab: Forms Manager (Create Multi-Forms & Share Individual Links)
   * ------------------------------------------------------------------------ */
  function renderFormsManager() {
    const container = $('formsListContainer');
    if (!container || !state.dashboard) return;
    const forms = state.dashboard.forms || [];
    if (forms.length === 0) {
      container.innerHTML = '<div class="empty-state">No feedback forms yet. Create your first form above.</div>';
      return;
    }

    container.innerHTML = forms.map((f) => {
      const isOpen = f.status === 'open';
      const shareUrl = buildFormShareUrl(f.slug);
      const waText = encodeURIComponent(`Dear Parent, please share your valuable feedback for "${f.name}" — DAV NTPC Public School, Jamthal:\n${shareUrl}`);
      return `
        <div class="form-reg-card ${isOpen ? 'is-open' : 'is-closed'}">
          <div class="form-reg-head">
            <div>
              <h4 class="form-reg-title">${escapeHtml(f.name)} ${f.isDefault ? '<span class="muted-note" style="font-size:0.75rem;">(Default)</span>' : ''}</h4>
              ${f.description ? `<p class="muted-note" style="margin-top:2px;">${escapeHtml(f.description)}</p>` : ''}
              <div class="form-reg-meta">
                <span class="status-pill ${isOpen ? 'open' : 'closed'}">${isOpen ? '● Open' : '○ Closed'}</span>
                <span class="sheet-pill">Sheet: ${escapeHtml(f.sheetName)}</span>
                <span class="sheet-pill">${(f.questions || []).length} Questions</span>
                <span class="sheet-pill">${f.responseCount || 0} Responses</span>
              </div>
            </div>
          </div>

          <div class="form-link-box">
            <input type="text" readonly value="${escapeHtml(shareUrl)}" aria-label="Share link for ${escapeHtml(f.name)}" />
            <button type="button" class="icon-btn" data-frm-copy="${escapeHtml(shareUrl)}">Copy Link</button>
          </div>

          <div class="form-reg-actions">
            <button type="button" class="btn-primary-solid btn-sm" data-frm-questions="${escapeHtml(f.formId)}">Build Form (${(f.sections || []).length} Sections)</button>
            <button type="button" class="icon-btn" data-frm-toggle="${escapeHtml(f.formId)}" data-next-status="${isOpen ? 'closed' : 'open'}">
              ${isOpen ? 'Close Form' : 'Open Form'}
            </button>
            <a class="icon-btn" style="text-decoration:none;" href="${escapeHtml(shareUrl)}" target="_blank" rel="noopener noreferrer">Open Link</a>
            <a class="icon-btn" style="text-decoration:none;" href="https://wa.me/?text=${waText}" target="_blank" rel="noopener noreferrer">WhatsApp</a>
            <button type="button" class="icon-btn" data-frm-qr="${escapeHtml(f.formId)}">QR Code</button>
            <button type="button" class="icon-btn" data-frm-view="${escapeHtml(f.formId)}">View Responses</button>
            <button type="button" class="icon-btn" data-frm-edit="${escapeHtml(f.formId)}">Rename</button>
            ${!f.isDefault ? `<button type="button" class="icon-btn danger" data-frm-del="${escapeHtml(f.formId)}">Delete</button>` : ''}
          </div>
        </div>
      `;
    }).join('');

    container.querySelectorAll('[data-frm-questions]').forEach((btn) => {
      btn.addEventListener('click', () => {
        openFormQuestionsEditor(btn.getAttribute('data-frm-questions'), true);
      });
    });

    container.querySelectorAll('[data-frm-copy]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const url = btn.getAttribute('data-frm-copy');
        try {
          await navigator.clipboard.writeText(url);
          showToast('Parent link copied!', 'success');
        } catch (_) {
          window.prompt('Copy this form link:', url);
        }
      });
    });

    container.querySelectorAll('[data-frm-toggle]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const fid = btn.getAttribute('data-frm-toggle');
        const nextStatus = btn.getAttribute('data-next-status');
        btn.disabled = true;
        try {
          const res = await API.adminSetFormStatus(fid, nextStatus);
          if (!res || !res.ok) throw new Error((res && res.error) || 'Status update failed.');
          state.dashboard.forms = res.data.forms;
          renderFormsManager();
          renderResponsesTab();
          showToast(`Form is now ${nextStatus.toUpperCase()}.`, 'success');
        } catch (err) {
          showToast(err.message, 'error');
        } finally {
          btn.disabled = false;
        }
      });
    });

    container.querySelectorAll('[data-frm-qr]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const fid = btn.getAttribute('data-frm-qr');
        const f = (state.dashboard.forms || []).find((x) => x.formId === fid);
        if (!f) return;
        openQrZoomModal({
          title: f.name,
          badge: f.status === 'open' ? 'Open Form QR' : 'Closed Form QR',
          caption: `Parents can scan to open "${f.name}" directly.`,
          linkUrl: buildFormShareUrl(f.slug),
          buttonText: 'Open Form Link',
          qrMode: 'auto'
        });
      });
    });

    container.querySelectorAll('[data-frm-view]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const fid = btn.getAttribute('data-frm-view');
        $('responseFormFilter').value = fid;
        switchAdminTab('responses');
        renderResponsesTab();
      });
    });

    container.querySelectorAll('[data-frm-edit]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const fid = btn.getAttribute('data-frm-edit');
        const f = (state.dashboard.forms || []).find((x) => x.formId === fid);
        if (!f) return;
        const nextName = window.prompt('Enter new name for this feedback form:', f.name);
        if (nextName === null || !nextName.trim()) return;
        const nextDesc = window.prompt('Enter short description (optional):', f.description || '');
        if (nextDesc === null) return;
        try {
          const res = await API.adminUpdateForm({
            formId: f.formId,
            name: nextName.trim(),
            description: nextDesc.trim(),
            renameSheet: !f.isDefault
          });
          if (!res || !res.ok) throw new Error((res && res.error) || 'Rename failed.');
          state.dashboard.forms = res.data.forms;
          renderFormsManager();
          renderResponsesTab();
          showToast('Form updated!', 'success');
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });

    container.querySelectorAll('[data-frm-del]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const fid = btn.getAttribute('data-frm-del');
        const f = (state.dashboard.forms || []).find((x) => x.formId === fid);
        if (!f) return;
        if (!window.confirm(`Remove form "${f.name}" from the portal?`)) return;
        const alsoDelSheet = window.confirm(`Also delete its Google Sheet tab "${f.sheetName}" and all ${f.responseCount || 0} responses inside it?\n\nClick CANCEL to keep the Sheet data safely archived.`);
        try {
          const res = await API.adminDeleteForm(fid, alsoDelSheet);
          if (!res || !res.ok) throw new Error((res && res.error) || 'Delete failed.');
          state.dashboard.forms = res.data.forms;
          if (alsoDelSheet) {
            state.dashboard.responses = (state.dashboard.responses || []).filter((r) => r.formId !== fid);
          }
          if (state.editingQuestionsFormId === fid) closeFormQuestionsEditor();
          renderFormsManager();
          renderResponsesTab();
          showToast(`Form "${f.name}" removed.`, 'success');
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });
  }

  async function handleCreateFormSubmit(e) {
    e.preventDefault();
    const name = $('newFormNameInput').value.trim();
    const description = $('newFormDescInput').value.trim();
    const status = $('newFormStatusSelect').value;
    const messages = {
      submitButtonText: $('newFormSubmitText') ? $('newFormSubmitText').value.trim() : '',
      thankYouTitle: $('newFormThankYouTitle') ? $('newFormThankYouTitle').value.trim() : '',
      thankYouMessage: $('newFormThankYouMsg') ? $('newFormThankYouMsg').value.trim() : ''
    };
    if (!name) return;

    const btn = $('createFormBtn');
    btn.disabled = true;
    btn.textContent = 'Creating Form & Sheet...';
    try {
      const res = await API.adminCreateForm({ name, description, status, messages });
      if (!res || !res.ok) throw new Error((res && res.error) || 'Could not create form.');
      state.dashboard.forms = res.data.forms;
      $('createFormForm').reset();
      renderFormsManager();
      renderResponsesTab();
      const sheetCreated = res.data.created ? res.data.created.sheetName : name;
      showToast(`Created "${sheetCreated}" with a fresh blank question list! Add your questions below.`, 'success');
      if (res.data.created && res.data.created.formId) {
        openFormQuestionsEditor(res.data.created.formId, true);
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = '+ Create Form & Google Sheet Tab';
    }
  }

  function openFormQuestionsEditor(formId, shouldScroll) {
    const f = ((state.dashboard && state.dashboard.forms) || []).find((x) => x.formId === formId);
    if (!f) return;
    state.editingQuestionsFormId = f.formId;
    state.draftSections = (Array.isArray(f.sections) ? f.sections : []).map((sec) => Object.assign({}, sec, {
      fields: Array.isArray(sec.fields) ? sec.fields.map((fl) => Object.assign({}, fl, { options: (fl.options || []).slice() })) : []
    }));
    state.draftQuestions = (Array.isArray(f.questions) ? f.questions : []).map((q) => Object.assign({}, q, {
      options: Array.isArray(q.options) ? q.options.slice() : []
    }));
    $('fqEditorTitle').textContent = `Form Builder — "${f.name}"`;
    $('fqEditorSub').textContent = `Add, customize, reorder, or delete any section for this form. Saving syncs only the "${f.sheetName}" Google Sheet tab.`;
    $('saveQuestionsBtn').textContent = `Save Form "${f.name}"`;
    const fm = (f.messages && typeof f.messages === 'object') ? f.messages : {};
    FORM_MESSAGE_KEYS.forEach((k) => {
      const el = $('fq-msg-' + k);
      if (el) el.value = fm[k] || '';
    });
    $('formQuestionsEditorCard').classList.remove('hidden');
    renderFormSectionsBuilder();
    if (shouldScroll) {
      $('formQuestionsEditorCard').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function closeFormQuestionsEditor() {
    state.editingQuestionsFormId = null;
    state.draftSections = [];
    state.draftQuestions = [];
    $('formQuestionsEditorCard').classList.add('hidden');
  }

  function addSectionToDraft(secType) {
    if (!state.editingQuestionsFormId) return;
    // Prevent adding duplicate built-in singleton sections
    if (secType !== 'custom' && state.draftSections.some((s) => s.type === secType)) {
      showToast('That built-in section is already added to this form.', 'info');
      return;
    }
    const base = {
      id: 'sec_' + secType + '_' + Date.now().toString(36),
      type: secType,
      title: secType === 'custom' ? 'New Custom Section' : '',
      subtitle: '',
      visible: true,
      includeStudentName: true,
      includeClass: true,
      includeParentName: true,
      includeStarterChips: true,
      includeMainFeedback: true,
      includeRecommendScale: true,
      fields: []
    };
    state.draftSections.push(base);
    renderFormSectionsBuilder();
  }

  function renderFieldMiniEditor(arr, fIdx, scopeAttr) {
    const f = arr[fIdx];
    const needsOpts = f.type === 'radio' || f.type === 'checkbox' || f.type === 'select';
    return `
      <div class="q-builder-card" style="background:#f8fafc;">
        <div class="q-builder-head">
          <span class="q-builder-tag">Field ${fIdx + 1} • ${escapeHtml(f.type.toUpperCase())}</span>
          <div class="manager-row-actions">
            <label class="icon-btn" style="gap:5px;"><input type="checkbox" data-fb-req="${scopeAttr}" data-fidx="${fIdx}" ${f.required ? 'checked' : ''} /> Required</label>
            <label class="icon-btn" style="gap:5px;"><input type="checkbox" data-fb-vis="${scopeAttr}" data-fidx="${fIdx}" ${f.visible !== false ? 'checked' : ''} /> Visible</label>
            <button type="button" class="icon-btn" data-fb-move="${scopeAttr}" data-fidx="${fIdx}" data-dir="-1" ${fIdx === 0 ? 'disabled' : ''}>↑</button>
            <button type="button" class="icon-btn" data-fb-move="${scopeAttr}" data-fidx="${fIdx}" data-dir="1" ${fIdx === arr.length - 1 ? 'disabled' : ''}>↓</button>
            <button type="button" class="icon-btn danger" data-fb-del="${scopeAttr}" data-fidx="${fIdx}">Delete</button>
          </div>
        </div>
        <div class="form-grid-3">
          <div class="field-group" style="grid-column: span 2;">
            <label class="field-label">Label / Question</label>
            <input type="text" class="text-input" data-fb-label="${scopeAttr}" data-fidx="${fIdx}" value="${escapeHtml(f.label || '')}" maxlength="200" />
          </div>
          <div class="field-group">
            <label class="field-label">Field Type</label>
            <select class="select-input" data-fb-type="${scopeAttr}" data-fidx="${fIdx}">
              <option value="text" ${f.type === 'text' ? 'selected' : ''}>Short Text</option>
              <option value="textarea" ${f.type === 'textarea' ? 'selected' : ''}>Paragraph (Textarea)</option>
              <option value="consent" ${f.type === 'consent' ? 'selected' : ''}>Consent Checkbox (I Agree)</option>
              <option value="radio" ${f.type === 'radio' ? 'selected' : ''}>Single Choice (Radio Pills)</option>
              <option value="checkbox" ${f.type === 'checkbox' ? 'selected' : ''}>Multi Choice (Checkboxes)</option>
              <option value="select" ${f.type === 'select' ? 'selected' : ''}>Dropdown (Select)</option>
              <option value="rating" ${f.type === 'rating' ? 'selected' : ''}>5-Star Rating</option>
              <option value="date" ${f.type === 'date' ? 'selected' : ''}>Date Picker</option>
              <option value="tel" ${f.type === 'tel' ? 'selected' : ''}>Phone Number</option>
              <option value="email" ${f.type === 'email' ? 'selected' : ''}>Email Address</option>
            </select>
          </div>
        </div>
        <div class="form-grid-2">
          <div class="field-group">
            <label class="field-label">${f.type === 'consent' ? 'Consent Agreement Text' : 'Helper Text (optional)'}</label>
            <input type="text" class="text-input" data-fb-helper="${scopeAttr}" data-fidx="${fIdx}" value="${escapeHtml(f.helperText || '')}" maxlength="240" />
          </div>
          <div class="field-group ${needsOpts ? '' : 'hidden'}">
            <label class="field-label">Options (comma-separated)</label>
            <input type="text" class="text-input" data-fb-opts="${scopeAttr}" data-fidx="${fIdx}" value="${escapeHtml((f.options || []).join(', '))}" placeholder="Yes, No, Maybe" />
          </div>
        </div>
      </div>
    `;
  }

  function renderFormSectionsBuilder() {
    const wrap = $('formSectionsBuilderList');
    if (!wrap) return;
    if (state.draftSections.length === 0) {
      wrap.innerHTML = '<div class="empty-state">This form is currently blank! Click any <strong>+ Add Section</strong> button above to add only the sections you want.</div>';
      return;
    }

    const typeLabels = {
      student_details: 'Student & Parent Details',
      mood: 'Emoji Feeling / Mood Check',
      questions: 'Questions Block',
      detailed_feedback: 'Detailed Feedback Block',
      custom: 'Custom Section'
    };

    wrap.innerHTML = state.draftSections.map((sec, sIdx) => {
      let innerHtml = '';
      if (sec.type === 'student_details') {
        innerHtml = `
          <div class="sec-toggles-row">
            <label class="toggle-card"><input type="checkbox" data-sec-flag="includeStudentName" data-sidx="${sIdx}" ${sec.includeStudentName !== false ? 'checked' : ''} /><span>Include Student Name</span></label>
            <label class="toggle-card"><input type="checkbox" data-sec-flag="includeClass" data-sidx="${sIdx}" ${sec.includeClass !== false ? 'checked' : ''} /><span>Include Class / Grade</span></label>
            <label class="toggle-card"><input type="checkbox" data-sec-flag="includeParentName" data-sidx="${sIdx}" ${sec.includeParentName !== false ? 'checked' : ''} /><span>Include Parent Name</span></label>
          </div>
        `;
      } else if (sec.type === 'mood') {
        innerHtml = `<p class="muted-note">Displays the interactive 5-emoji feeling check ("How are you feeling about school this term?"). Optional custom heading/subtitle below.</p>`;
      } else if (sec.type === 'detailed_feedback') {
        innerHtml = `
          <div class="sec-toggles-row">
            <label class="toggle-card"><input type="checkbox" data-sec-flag="includeStarterChips" data-sidx="${sIdx}" ${sec.includeStarterChips !== false ? 'checked' : ''} /><span>Include Starter Chips</span></label>
            <label class="toggle-card"><input type="checkbox" data-sec-flag="includeMainFeedback" data-sidx="${sIdx}" ${sec.includeMainFeedback !== false ? 'checked' : ''} /><span>Include Main Feedback Box</span></label>
            <label class="toggle-card"><input type="checkbox" data-sec-flag="includeRecommendScale" data-sidx="${sIdx}" ${sec.includeRecommendScale !== false ? 'checked' : ''} /><span>Include 1–10 Recommend Scale</span></label>
          </div>
        `;
      } else if (sec.type === 'questions') {
        const listHtml = state.draftQuestions.length === 0
          ? '<p class="muted-note">No questions yet in this block. Click "+ Add Question".</p>'
          : state.draftQuestions.map((_, fIdx) => renderFieldMiniEditor(state.draftQuestions, fIdx, 'globalq')).join('');
        innerHtml = `
          <div class="questions-builder-list">${listHtml}</div>
          <div><button type="button" class="btn-primary-solid btn-sm" data-sec-add-field="globalq">+ Add Question</button></div>
        `;
      } else if (sec.type === 'custom') {
        const fields = Array.isArray(sec.fields) ? sec.fields : [];
        const listHtml = fields.length === 0
          ? '<p class="muted-note">No fields inside this section yet. Add a consent checkbox, text box, radio choice, date, or phone field!</p>'
          : fields.map((_, fIdx) => renderFieldMiniEditor(fields, fIdx, 'sec_' + sIdx)).join('');
        innerHtml = `
          <div class="questions-builder-list">${listHtml}</div>
          <div><button type="button" class="btn-primary-solid btn-sm" data-sec-add-field="sec_${sIdx}">+ Add Field / Consent / Question</button></div>
        `;
      }

      return `
        <div class="sec-builder-card sec-type-${escapeHtml(sec.type)}">
          <div class="q-builder-head">
            <span class="q-builder-tag">Section ${sIdx + 1}: ${escapeHtml(typeLabels[sec.type] || 'Custom Section')}</span>
            <div class="manager-row-actions">
              <label class="icon-btn" style="gap:5px;"><input type="checkbox" data-sec-vis="${sIdx}" ${sec.visible !== false ? 'checked' : ''} /> Visible</label>
              <button type="button" class="icon-btn" data-sec-move="${sIdx}" data-dir="-1" ${sIdx === 0 ? 'disabled' : ''}>↑</button>
              <button type="button" class="icon-btn" data-sec-move="${sIdx}" data-dir="1" ${sIdx === state.draftSections.length - 1 ? 'disabled' : ''}>↓</button>
              <button type="button" class="icon-btn danger" data-sec-del="${sIdx}">Delete Section</button>
            </div>
          </div>
          <div class="form-grid-2">
            <div class="field-group">
              <label class="field-label">Section Heading ${sec.type === 'custom' ? '' : '(optional override)'}</label>
              <input type="text" class="text-input" data-sec-text="title" data-sidx="${sIdx}" value="${escapeHtml(sec.title || '')}" maxlength="140" placeholder="${sec.type === 'custom' ? 'e.g. Parent Consent Declaration' : 'Leave blank to use default'}" />
            </div>
            <div class="field-group">
              <label class="field-label">Subtitle (optional)</label>
              <input type="text" class="text-input" data-sec-text="subtitle" data-sidx="${sIdx}" value="${escapeHtml(sec.subtitle || '')}" maxlength="260" placeholder="Short instruction for parents" />
            </div>
          </div>
          ${innerHtml}
        </div>
      `;
    }).join('');

    bindFormSectionsBuilderEvents();
  }

  function resolveFieldArrayByScope(scope) {
    if (scope === 'globalq') return state.draftQuestions;
    const m = String(scope || '').match(/^sec_(\d+)$/);
    if (!m) return null;
    const sec = state.draftSections[Number(m[1])];
    if (!sec) return null;
    if (!Array.isArray(sec.fields)) sec.fields = [];
    return sec.fields;
  }

  function bindFormSectionsBuilderEvents() {
    const root = $('formSectionsBuilderList');
    root.querySelectorAll('[data-sec-text]').forEach((el) => {
      el.addEventListener('input', () => {
        const s = state.draftSections[Number(el.getAttribute('data-sidx'))];
        if (s) s[el.getAttribute('data-sec-text')] = el.value;
      });
    });
    root.querySelectorAll('[data-sec-flag]').forEach((cb) => {
      cb.addEventListener('change', () => {
        const s = state.draftSections[Number(cb.getAttribute('data-sidx'))];
        if (s) s[cb.getAttribute('data-sec-flag')] = cb.checked;
      });
    });
    root.querySelectorAll('[data-sec-vis]').forEach((cb) => {
      cb.addEventListener('change', () => {
        const s = state.draftSections[Number(cb.getAttribute('data-sec-vis'))];
        if (s) s.visible = cb.checked;
      });
    });
    root.querySelectorAll('[data-sec-move]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const i = Number(btn.getAttribute('data-sec-move'));
        const dir = Number(btn.getAttribute('data-dir'));
        const j = i + dir;
        if (j < 0 || j >= state.draftSections.length) return;
        [state.draftSections[i], state.draftSections[j]] = [state.draftSections[j], state.draftSections[i]];
        renderFormSectionsBuilder();
      });
    });
    root.querySelectorAll('[data-sec-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const i = Number(btn.getAttribute('data-sec-del'));
        if (!window.confirm('Remove this section from the form?')) return;
        state.draftSections.splice(i, 1);
        renderFormSectionsBuilder();
      });
    });
    root.querySelectorAll('[data-sec-add-field]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const arr = resolveFieldArrayByScope(btn.getAttribute('data-sec-add-field'));
        if (!arr) return;
        arr.push({
          id: 'f_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 5),
          label: 'New Field',
          type: btn.getAttribute('data-sec-add-field') === 'globalq' ? 'rating' : 'consent',
          helperText: '',
          options: [],
          required: false,
          visible: true,
          order: arr.length + 1
        });
        renderFormSectionsBuilder();
      });
    });

    // Inner field editor bindings
    root.querySelectorAll('[data-fb-label]').forEach((el) => {
      el.addEventListener('input', () => {
        const arr = resolveFieldArrayByScope(el.getAttribute('data-fb-label'));
        if (arr) arr[Number(el.getAttribute('data-fidx'))].label = el.value;
      });
    });
    root.querySelectorAll('[data-fb-helper]').forEach((el) => {
      el.addEventListener('input', () => {
        const arr = resolveFieldArrayByScope(el.getAttribute('data-fb-helper'));
        if (arr) arr[Number(el.getAttribute('data-fidx'))].helperText = el.value;
      });
    });
    root.querySelectorAll('[data-fb-type]').forEach((el) => {
      el.addEventListener('change', () => {
        const arr = resolveFieldArrayByScope(el.getAttribute('data-fb-type'));
        if (arr) arr[Number(el.getAttribute('data-fidx'))].type = el.value;
        renderFormSectionsBuilder();
      });
    });
    root.querySelectorAll('[data-fb-opts]').forEach((el) => {
      el.addEventListener('input', () => {
        const arr = resolveFieldArrayByScope(el.getAttribute('data-fb-opts'));
        if (arr) arr[Number(el.getAttribute('data-fidx'))].options = el.value.split(',').map((s) => s.trim()).filter(Boolean);
      });
    });
    root.querySelectorAll('[data-fb-req]').forEach((cb) => {
      cb.addEventListener('change', () => {
        const arr = resolveFieldArrayByScope(cb.getAttribute('data-fb-req'));
        if (arr) arr[Number(cb.getAttribute('data-fidx'))].required = cb.checked;
      });
    });
    root.querySelectorAll('[data-fb-vis]').forEach((cb) => {
      cb.addEventListener('change', () => {
        const arr = resolveFieldArrayByScope(cb.getAttribute('data-fb-vis'));
        if (arr) arr[Number(cb.getAttribute('data-fidx'))].visible = cb.checked;
      });
    });
    root.querySelectorAll('[data-fb-move]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const arr = resolveFieldArrayByScope(btn.getAttribute('data-fb-move'));
        const i = Number(btn.getAttribute('data-fidx'));
        const j = i + Number(btn.getAttribute('data-dir'));
        if (!arr || j < 0 || j >= arr.length) return;
        [arr[i], arr[j]] = [arr[j], arr[i]];
        renderFormSectionsBuilder();
      });
    });
    root.querySelectorAll('[data-fb-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const arr = resolveFieldArrayByScope(btn.getAttribute('data-fb-del'));
        if (!arr) return;
        arr.splice(Number(btn.getAttribute('data-fidx')), 1);
        renderFormSectionsBuilder();
      });
    });
  }

  /* --------------------------------------------------------------------------
   * Admin Tab 2: Branding & Content
   * ------------------------------------------------------------------------ */
  function populateBrandingForm(settings) {
    BRANDING_KEYS.forEach((key) => {
      const el = $('set-' + key);
      if (!el) return;
      if (el.type === 'checkbox') el.checked = Boolean(settings[key]);
      else el.value = settings[key] !== undefined && settings[key] !== null ? String(settings[key]) : '';
    });
    updateBrandingPreviews();
  }

  function updateBrandingPreviews() {
    const h = $('set-logoHeight').value || 54;
    $('logoHeightVal').textContent = h + 'px';
    const src = API.normalizeImageUrl($('set-logoUrl').value);
    const prevImg = $('adminLogoPreview');
    const emptyMsg = $('adminLogoPreviewEmpty');
    if (src) {
      prevImg.src = src;
      prevImg.style.maxHeight = Math.min(90, Number(h)) + 'px';
      prevImg.classList.remove('hidden');
      emptyMsg.classList.add('hidden');
    } else {
      prevImg.classList.add('hidden');
      emptyMsg.classList.remove('hidden');
    }
    ['primaryColor', 'primaryDark', 'accentColor', 'accentLight'].forEach((k) => {
      $('val-' + k).textContent = $('set-' + k).value;
    });
  }

  async function handleSaveBranding(e) {
    e.preventDefault();
    const payload = {};
    BRANDING_KEYS.forEach((key) => {
      const el = $('set-' + key);
      if (!el) return;
      if (el.type === 'checkbox') payload[key] = el.checked;
      else if (el.type === 'number' || el.type === 'range') payload[key] = Number(el.value);
      else payload[key] = el.value.trim();
    });

    const btn = $('saveBrandingBtn');
    btn.disabled = true;
    btn.textContent = 'Saving...';
    try {
      const res = await API.adminSaveSettings(payload);
      if (!res || !res.ok) throw new Error((res && res.error) || 'Failed to save settings.');
      state.dashboard.settings = res.data.settings;
      applyTheme(res.data.settings);
      $('kpiVisitors').textContent = (Number(res.data.settings.visitorCount) || 0).toLocaleString('en-IN');
      showToast('Branding & content saved!', 'success');
    } catch (err) {
      showToast(err && err.message ? err.message : 'Save failed.', 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Save Branding & Content';
    }
  }

  /* --------------------------------------------------------------------------
   * Admin Tab: Admissions 2027-28 & QR Codes
   * ------------------------------------------------------------------------ */
  /* --------------------------------------------------------------------------
   * Admin Tab: Banners, Sliders, Custom Buttons & Sections Builder
   * ------------------------------------------------------------------------ */
  function populateSpotlightsTab(settings) {
    if ($('sp-hdr-show')) $('sp-hdr-show').checked = settings.admissionsShowHeaderBtn !== false;
    if ($('sp-hdr-label')) $('sp-hdr-label').value = settings.admissionsHeaderBtnLabel || '';
    renderSpotlightsEditor();
  }

  function handleAddSpotlightSection() {
    const newSec = {
      id: 'sec_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 5),
      enabled: true,
      placement: 'below-hero',
      theme: 'navy',
      defaultExpanded: false,
      teaserTitle: 'New Announcement / Gallery',
      teaserSub: 'Tap to view photos & details',
      viewLabel: 'View',
      hideLabel: 'Hide',
      badge: 'Highlight',
      title: 'New Custom Section',
      subtitle: 'Add a short description, slider photos, custom buttons with links, and optional QR codes.',
      highlights: '',
      datesLabel: '',
      helpline: '',
      autoPlay: true,
      sliderHeight: 280,
      qrTitle: '',
      qrSub: '',
      photos: [],
      buttons: [],
      qrs: []
    };
    state.draftSpotlights.push(newSec);
    renderSpotlightsEditor();
    showToast('New section created! Add slider photos, buttons & click "Save All Banners & Sections".', 'success');
  }

  function renderSpotlightsEditor() {
    const wrap = $('spotlightsEditorList');
    if (!wrap) return;
    if (state.draftSpotlights.length === 0) {
      wrap.innerHTML = '<div class="admin-card empty-state">No banner sections on the portal yet. Click <strong>+ Create New Section</strong> above to build any banner, photo slider, button bar, or QR section!</div>';
      return;
    }

    wrap.innerHTML = state.draftSpotlights.map((sec, sIdx) => {
      const isMin = state.minimizedSpotlightIds.has(sec.id);
      const photos = sec.photos || [];
      const buttons = sec.buttons || [];
      const qrs = sec.qrs || [];

      const photosHtml = photos.length === 0
        ? '<p class="muted-note">No slider photos yet. Click "+ Add Slider Photo" to add as many as you want!</p>'
        : photos.map((p, pIdx) => {
            const src = API.normalizeImageUrl(p.imageUrl);
            return `
              <div class="q-builder-card" style="background:#ffffff;">
                <div class="q-builder-head">
                  <span class="q-builder-tag">Slide ${pIdx + 1}</span>
                  <div class="manager-row-actions">
                    <label class="icon-btn" style="gap:4px;"><input type="checkbox" data-sp-p-en="${sIdx}:${pIdx}" ${p.enabled !== false ? 'checked' : ''} /> Visible</label>
                    <button type="button" class="icon-btn" data-sp-p-move="${sIdx}:${pIdx}" data-dir="-1" ${pIdx === 0 ? 'disabled' : ''}>↑</button>
                    <button type="button" class="icon-btn" data-sp-p-move="${sIdx}:${pIdx}" data-dir="1" ${pIdx === photos.length - 1 ? 'disabled' : ''}>↓</button>
                    <button type="button" class="icon-btn danger" data-sp-p-del="${sIdx}:${pIdx}">Delete</button>
                  </div>
                </div>
                <div class="form-grid-3">
                  <div class="field-group"><label class="field-label">Slide Title</label><input type="text" class="text-input" data-sp-p-f="title" data-loc="${sIdx}:${pIdx}" value="${escapeHtml(p.title || '')}" /></div>
                  <div class="field-group"><label class="field-label">Badge</label><input type="text" class="text-input" data-sp-p-f="badge" data-loc="${sIdx}:${pIdx}" value="${escapeHtml(p.badge || '')}" /></div>
                  <div class="field-group"><label class="field-label">Caption</label><input type="text" class="text-input" data-sp-p-f="caption" data-loc="${sIdx}:${pIdx}" value="${escapeHtml(p.caption || '')}" /></div>
                </div>
                <div class="form-grid-2">
                  <div class="field-group">
                    <label class="field-label">Image URL / Drive link</label>
                    <input type="url" class="text-input" data-sp-p-f="imageUrl" data-loc="${sIdx}:${pIdx}" value="${escapeHtml(p.imageUrl || '')}" placeholder="https://..." />
                    <input type="url" class="text-input" style="margin-top:6px;" data-sp-p-f="linkUrl" data-loc="${sIdx}:${pIdx}" value="${escapeHtml(p.linkUrl || '')}" placeholder="Optional click link URL (https://...)" />
                    <div class="upload-row">
                      <label class="btn-secondary-outline btn-sm upload-btn">Upload Photo<input type="file" accept="image/*" data-sp-p-upload="${sIdx}:${pIdx}" hidden /></label>
                      <button type="button" class="btn-danger-soft btn-sm" data-sp-p-clear="${sIdx}:${pIdx}">Clear Image</button>
                    </div>
                  </div>
                  <div class="adm-editor-preview">${src ? `<img src="${escapeHtml(src)}" alt="Preview" />` : '<span class="muted-note">Styled poster shown until photo uploaded</span>'}</div>
                </div>
              </div>
            `;
          }).join('');

      const btnsHtml = buttons.length === 0
        ? '<p class="muted-note">No custom buttons yet. Add buttons with links (e.g. Register Now, View Circular, Download PDF).</p>'
        : buttons.map((b, bIdx) => `
            <div class="manager-row" style="background:#ffffff;">
              <div class="form-grid-4" style="flex:1 1 100%;">
                <input type="text" class="text-input" data-sp-b-f="label" data-loc="${sIdx}:${bIdx}" value="${escapeHtml(b.label || '')}" placeholder="Button Text" />
                <input type="url" class="text-input" data-sp-b-f="url" data-loc="${sIdx}:${bIdx}" value="${escapeHtml(b.url || '')}" placeholder="https://target-link..." />
                <select class="select-input" data-sp-b-f="style" data-loc="${sIdx}:${bIdx}">
                  <option value="amber" ${b.style === 'amber' ? 'selected' : ''}>Style: Amber Gold</option>
                  <option value="navy" ${b.style === 'navy' ? 'selected' : ''}>Style: Navy Blue</option>
                  <option value="emerald" ${b.style === 'emerald' ? 'selected' : ''}>Style: Emerald</option>
                  <option value="outline" ${b.style === 'outline' ? 'selected' : ''}>Style: Outline</option>
                </select>
                <div class="manager-row-actions">
                  <label class="icon-btn" style="gap:4px;"><input type="checkbox" data-sp-b-nt="${sIdx}:${bIdx}" ${b.newTab !== false ? 'checked' : ''} /> New tab</label>
                  <button type="button" class="icon-btn" data-sp-b-move="${sIdx}:${bIdx}" data-dir="-1" ${bIdx === 0 ? 'disabled' : ''}>↑</button>
                  <button type="button" class="icon-btn" data-sp-b-move="${sIdx}:${bIdx}" data-dir="1" ${bIdx === buttons.length - 1 ? 'disabled' : ''}>↓</button>
                  <button type="button" class="icon-btn danger" data-sp-b-del="${sIdx}:${bIdx}">Delete</button>
                </div>
              </div>
            </div>
          `).join('');

      const qrsHtml = qrs.length === 0
        ? '<p class="muted-note">No QR codes attached to this section (optional).</p>'
        : qrs.map((qr, qIdx) => {
            const isUp = qr.qrMode === 'upload';
            const prev = isUp && API.normalizeImageUrl(qr.imageUrl) ? API.normalizeImageUrl(qr.imageUrl) : API.buildQrImageUrl(qr.linkUrl, 180);
            return `
              <div class="q-builder-card" style="background:#ffffff;">
                <div class="q-builder-head">
                  <span class="q-builder-tag">QR ${qIdx + 1}</span>
                  <div class="manager-row-actions">
                    <label class="icon-btn" style="gap:4px;"><input type="checkbox" data-sp-q-en="${sIdx}:${qIdx}" ${qr.enabled !== false ? 'checked' : ''} /> Visible</label>
                    <button type="button" class="icon-btn danger" data-sp-q-del="${sIdx}:${qIdx}">Delete</button>
                  </div>
                </div>
                <div class="form-grid-3">
                  <input type="text" class="text-input" data-sp-q-f="title" data-loc="${sIdx}:${qIdx}" value="${escapeHtml(qr.title || '')}" placeholder="QR Title" />
                  <input type="text" class="text-input" data-sp-q-f="badge" data-loc="${sIdx}:${qIdx}" value="${escapeHtml(qr.badge || '')}" placeholder="Badge" />
                  <input type="text" class="text-input" data-sp-q-f="buttonText" data-loc="${sIdx}:${qIdx}" value="${escapeHtml(qr.buttonText || '')}" placeholder="Button Text" />
                </div>
                <div class="form-grid-2">
                  <input type="url" class="text-input" data-sp-q-f="linkUrl" data-loc="${sIdx}:${qIdx}" value="${escapeHtml(qr.linkUrl || '')}" placeholder="Target URL (https://...)" />
                  <input type="text" class="text-input" data-sp-q-f="caption" data-loc="${sIdx}:${qIdx}" value="${escapeHtml(qr.caption || '')}" placeholder="Caption" />
                </div>
                <div class="form-grid-3">
                  <select class="select-input" data-sp-q-f="qrMode" data-loc="${sIdx}:${qIdx}">
                    <option value="auto" ${!isUp ? 'selected' : ''}>Auto-Generate from URL</option>
                    <option value="upload" ${isUp ? 'selected' : ''}>Upload Custom QR</option>
                  </select>
                  <div class="field-group" style="margin-bottom:0;"><label class="field-label">Size: ${qr.qrSize || 170}px</label><input type="range" class="range-input" min="110" max="260" step="5" data-sp-q-f="qrSize" data-loc="${sIdx}:${qIdx}" value="${qr.qrSize || 170}" /></div>
                  <div class="upload-row" style="margin-top:0;"><label class="btn-secondary-outline btn-sm upload-btn">Upload QR<input type="file" accept="image/*" data-sp-q-upload="${sIdx}:${qIdx}" hidden /></label></div>
                </div>
                <div class="adm-editor-preview">${prev ? `<img src="${escapeHtml(prev)}" alt="QR" style="width:96px;height:96px;" />` : '<span class="muted-note">Add URL or upload QR</span>'}</div>
              </div>
            `;
          }).join('');

      return `
        <div class="sp-editor-card ${isMin ? 'is-min' : ''}">
          <div class="admin-card-head admin-card-head-wrap" style="margin-bottom:0;">
            <div>
              <h3>Section ${sIdx + 1}: ${escapeHtml(sec.title || sec.teaserTitle || 'Untitled Section')}</h3>
              <span class="muted-note">${photos.length} Photos • ${buttons.length} Buttons • ${qrs.length} QR Codes • ${escapeHtml(sec.placement)}</span>
            </div>
            <div class="manager-row-actions">
              <label class="icon-btn" style="gap:4px;"><input type="checkbox" data-sp-en="${sIdx}" ${sec.enabled !== false ? 'checked' : ''} /> Enabled</label>
              <button type="button" class="icon-btn" data-sp-min="${escapeHtml(sec.id)}">${isMin ? 'Expand Editor' : 'Collapse Editor'}</button>
              <button type="button" class="icon-btn" data-sp-move="${sIdx}" data-dir="-1" ${sIdx === 0 ? 'disabled' : ''}>↑</button>
              <button type="button" class="icon-btn" data-sp-move="${sIdx}" data-dir="1" ${sIdx === state.draftSpotlights.length - 1 ? 'disabled' : ''}>↓</button>
              <button type="button" class="icon-btn danger" data-sp-del="${sIdx}">Delete Section</button>
            </div>
          </div>

          <div class="sp-editor-body admin-stack">
            <div class="form-grid-4">
              <div class="field-group"><label class="field-label">Placement</label>
                <select class="select-input" data-sp-f="placement" data-sidx="${sIdx}">
                  <option value="below-hero" ${sec.placement === 'below-hero' ? 'selected' : ''}>Below Hero</option>
                  <option value="above-footer" ${sec.placement === 'above-footer' ? 'selected' : ''}>Above Footer</option>
                  <option value="hidden" ${sec.placement === 'hidden' ? 'selected' : ''}>Hidden</option>
                </select>
              </div>
              <div class="field-group"><label class="field-label">Theme Color</label>
                <select class="select-input" data-sp-f="theme" data-sidx="${sIdx}">
                  <option value="amber" ${sec.theme === 'amber' ? 'selected' : ''}>Amber Gold</option>
                  <option value="navy" ${sec.theme === 'navy' ? 'selected' : ''}>Navy Blue</option>
                  <option value="emerald" ${sec.theme === 'emerald' ? 'selected' : ''}>Emerald Green</option>
                  <option value="purple" ${sec.theme === 'purple' ? 'selected' : ''}>Royal Purple</option>
                  <option value="white" ${sec.theme === 'white' ? 'selected' : ''}>Crisp Slate</option>
                </select>
              </div>
              <div class="field-group"><label class="field-label">Slider Height: ${sec.sliderHeight || 280}px</label>
                <input type="range" class="range-input" min="150" max="480" step="10" data-sp-f="sliderHeight" data-sidx="${sIdx}" value="${sec.sliderHeight || 280}" />
              </div>
              <label class="toggle-card" style="align-self:end;"><input type="checkbox" data-sp-flag="defaultExpanded" data-sidx="${sIdx}" ${sec.defaultExpanded ? 'checked' : ''} /><span>Start Expanded</span></label>
            </div>

            <div class="form-grid-4">
              <div class="field-group"><label class="field-label">Teaser Bar Title</label><input type="text" class="text-input" data-sp-f="teaserTitle" data-sidx="${sIdx}" value="${escapeHtml(sec.teaserTitle || '')}" /></div>
              <div class="field-group"><label class="field-label">Teaser Bar Subtitle</label><input type="text" class="text-input" data-sp-f="teaserSub" data-sidx="${sIdx}" value="${escapeHtml(sec.teaserSub || '')}" /></div>
              <div class="field-group"><label class="field-label">Open Button Text</label><input type="text" class="text-input" data-sp-f="viewLabel" data-sidx="${sIdx}" value="${escapeHtml(sec.viewLabel || 'View')}" /></div>
              <div class="field-group"><label class="field-label">Close Button Text</label><input type="text" class="text-input" data-sp-f="hideLabel" data-sidx="${sIdx}" value="${escapeHtml(sec.hideLabel || 'Hide')}" /></div>
            </div>

            <div class="form-grid-3">
              <div class="field-group"><label class="field-label">Badge Label</label><input type="text" class="text-input" data-sp-f="badge" data-sidx="${sIdx}" value="${escapeHtml(sec.badge || '')}" /></div>
              <div class="field-group"><label class="field-label">Banner Title</label><input type="text" class="text-input" data-sp-f="title" data-sidx="${sIdx}" value="${escapeHtml(sec.title || '')}" /></div>
              <label class="toggle-card" style="align-self:end;"><input type="checkbox" data-sp-flag="autoPlay" data-sidx="${sIdx}" ${sec.autoPlay !== false ? 'checked' : ''} /><span>Auto-Play Slider</span></label>
            </div>
            <div class="form-grid-2">
              <div class="field-group"><label class="field-label">Description</label><textarea class="textarea-input" rows="2" data-sp-f="subtitle" data-sidx="${sIdx}">${escapeHtml(sec.subtitle || '')}</textarea></div>
              <div class="field-group"><label class="field-label">Highlight Pills (separated by |)</label><input type="text" class="text-input" data-sp-f="highlights" data-sidx="${sIdx}" value="${escapeHtml(sec.highlights || '')}" placeholder="Point 1|Point 2|Point 3" /></div>
            </div>
            <div class="form-grid-2">
              <div class="field-group"><label class="field-label">Info Line 1 (optional)</label><input type="text" class="text-input" data-sp-f="datesLabel" data-sidx="${sIdx}" value="${escapeHtml(sec.datesLabel || '')}" placeholder="e.g. Date / Venue / Seats notice" /></div>
              <div class="field-group"><label class="field-label">Info Line 2 (optional)</label><input type="text" class="text-input" data-sp-f="helpline" data-sidx="${sIdx}" value="${escapeHtml(sec.helpline || '')}" placeholder="e.g. Contact / Helpline" /></div>
            </div>

            <!-- Unlimited Slider Photos -->
            <div class="sp-sub-section">
              <div class="sp-sub-head">
                <span class="sp-sub-title">Slider Photos (${photos.length})</span>
                <button type="button" class="btn-primary-solid btn-sm" data-sp-add-photo="${sIdx}">+ Add Slider Photo</button>
              </div>
              <div class="questions-builder-list">${photosHtml}</div>
            </div>

            <!-- Custom Buttons with Links -->
            <div class="sp-sub-section">
              <div class="sp-sub-head">
                <span class="sp-sub-title">Custom Buttons &amp; Links (${buttons.length})</span>
                <button type="button" class="btn-primary-solid btn-sm" data-sp-add-btn="${sIdx}">+ Add Button</button>
              </div>
              <div class="manager-list">${btnsHtml}</div>
            </div>

            <!-- Optional QR Codes -->
            <div class="sp-sub-section">
              <div class="sp-sub-head">
                <span class="sp-sub-title">QR Codes (${qrs.length} — optional)</span>
                <button type="button" class="btn-primary-solid btn-sm" data-sp-add-qr="${sIdx}">+ Add QR Code</button>
              </div>
              <div class="form-grid-2">
                <input type="text" class="text-input" data-sp-f="qrTitle" data-sidx="${sIdx}" value="${escapeHtml(sec.qrTitle || '')}" placeholder="QR section heading (optional)" />
                <input type="text" class="text-input" data-sp-f="qrSub" data-sidx="${sIdx}" value="${escapeHtml(sec.qrSub || '')}" placeholder="QR section subtitle (optional)" />
              </div>
              <div class="questions-builder-list">${qrsHtml}</div>
            </div>
          </div>
        </div>
      `;
    }).join('');

    bindSpotlightsEditorEvents();
  }

  function bindSpotlightsEditorEvents() {
    const root = $('spotlightsEditorList');
    const parseLoc = (loc) => String(loc || '').split(':').map(Number);

    root.querySelectorAll('[data-sp-min]').forEach((btn) => btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-sp-min');
      if (state.minimizedSpotlightIds.has(id)) state.minimizedSpotlightIds.delete(id);
      else state.minimizedSpotlightIds.add(id);
      renderSpotlightsEditor();
    }));
    root.querySelectorAll('[data-sp-en]').forEach((cb) => cb.addEventListener('change', () => {
      state.draftSpotlights[Number(cb.getAttribute('data-sp-en'))].enabled = cb.checked;
    }));
    root.querySelectorAll('[data-sp-move]').forEach((btn) => btn.addEventListener('click', () => {
      const i = Number(btn.getAttribute('data-sp-move'));
      const j = i + Number(btn.getAttribute('data-dir'));
      if (j < 0 || j >= state.draftSpotlights.length) return;
      [state.draftSpotlights[i], state.draftSpotlights[j]] = [state.draftSpotlights[j], state.draftSpotlights[i]];
      renderSpotlightsEditor();
    }));
    root.querySelectorAll('[data-sp-del]').forEach((btn) => btn.addEventListener('click', () => {
      const i = Number(btn.getAttribute('data-sp-del'));
      if (!window.confirm(`Delete section "${state.draftSpotlights[i].title || 'Untitled'}" completely?`)) return;
      state.draftSpotlights.splice(i, 1);
      renderSpotlightsEditor();
    }));
    root.querySelectorAll('[data-sp-f]').forEach((el) => {
      const evt = el.tagName === 'SELECT' || el.type === 'range' ? 'change' : 'input';
      el.addEventListener(evt, () => {
        const s = state.draftSpotlights[Number(el.getAttribute('data-sidx'))];
        if (s) s[el.getAttribute('data-sp-f')] = el.type === 'range' ? Number(el.value) : el.value;
      });
    });
    root.querySelectorAll('[data-sp-flag]').forEach((cb) => cb.addEventListener('change', () => {
      const s = state.draftSpotlights[Number(cb.getAttribute('data-sidx'))];
      if (s) s[cb.getAttribute('data-sp-flag')] = cb.checked;
    }));

    // Photos
    root.querySelectorAll('[data-sp-add-photo]').forEach((btn) => btn.addEventListener('click', () => {
      const s = state.draftSpotlights[Number(btn.getAttribute('data-sp-add-photo'))];
      if (!s) return;
      s.photos.push({ id: 'ph_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), enabled: true, title: '', caption: '', badge: '', imageUrl: '', linkUrl: '' });
      renderSpotlightsEditor();
    }));
    root.querySelectorAll('[data-sp-p-f]').forEach((el) => el.addEventListener('input', () => {
      const [si, pi] = parseLoc(el.getAttribute('data-loc'));
      if (state.draftSpotlights[si] && state.draftSpotlights[si].photos[pi]) {
        state.draftSpotlights[si].photos[pi][el.getAttribute('data-sp-p-f')] = el.value;
      }
    }));
    root.querySelectorAll('[data-sp-p-en]').forEach((cb) => cb.addEventListener('change', () => {
      const [si, pi] = parseLoc(cb.getAttribute('data-sp-p-en'));
      if (state.draftSpotlights[si] && state.draftSpotlights[si].photos[pi]) state.draftSpotlights[si].photos[pi].enabled = cb.checked;
    }));
    root.querySelectorAll('[data-sp-p-move]').forEach((btn) => btn.addEventListener('click', () => {
      const [si, pi] = parseLoc(btn.getAttribute('data-sp-p-move'));
      const arr = state.draftSpotlights[si].photos;
      const pj = pi + Number(btn.getAttribute('data-dir'));
      if (pj < 0 || pj >= arr.length) return;
      [arr[pi], arr[pj]] = [arr[pj], arr[pi]];
      renderSpotlightsEditor();
    }));
    root.querySelectorAll('[data-sp-p-del]').forEach((btn) => btn.addEventListener('click', () => {
      const [si, pi] = parseLoc(btn.getAttribute('data-sp-p-del'));
      state.draftSpotlights[si].photos.splice(pi, 1);
      renderSpotlightsEditor();
    }));
    root.querySelectorAll('[data-sp-p-clear]').forEach((btn) => btn.addEventListener('click', () => {
      const [si, pi] = parseLoc(btn.getAttribute('data-sp-p-clear'));
      state.draftSpotlights[si].photos[pi].imageUrl = '';
      renderSpotlightsEditor();
    }));
    root.querySelectorAll('[data-sp-p-upload]').forEach((input) => input.addEventListener('change', async () => {
      const [si, pi] = parseLoc(input.getAttribute('data-sp-p-upload'));
      const file = input.files && input.files[0];
      if (!file) return;
      try {
        const dataUrl = await compressImageFile(file, 820, 0.78);
        state.draftSpotlights[si].photos[pi].imageUrl = dataUrl;
        renderSpotlightsEditor();
        showToast('Photo compressed & added! Click "Save All Banners & Sections".', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      } finally {
        input.value = '';
      }
    }));

    // Buttons
    root.querySelectorAll('[data-sp-add-btn]').forEach((btn) => btn.addEventListener('click', () => {
      const s = state.draftSpotlights[Number(btn.getAttribute('data-sp-add-btn'))];
      if (!s) return;
      s.buttons.push({ id: 'btn_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), enabled: true, label: 'Learn More', url: 'https://', style: 'amber', newTab: true });
      renderSpotlightsEditor();
    }));
    root.querySelectorAll('[data-sp-b-f]').forEach((el) => {
      const evt = el.tagName === 'SELECT' ? 'change' : 'input';
      el.addEventListener(evt, () => {
        const [si, bi] = parseLoc(el.getAttribute('data-loc'));
        if (state.draftSpotlights[si] && state.draftSpotlights[si].buttons[bi]) {
          state.draftSpotlights[si].buttons[bi][el.getAttribute('data-sp-b-f')] = el.value;
        }
      });
    });
    root.querySelectorAll('[data-sp-b-nt]').forEach((cb) => cb.addEventListener('change', () => {
      const [si, bi] = parseLoc(cb.getAttribute('data-sp-b-nt'));
      if (state.draftSpotlights[si] && state.draftSpotlights[si].buttons[bi]) state.draftSpotlights[si].buttons[bi].newTab = cb.checked;
    }));
    root.querySelectorAll('[data-sp-b-move]').forEach((btn) => btn.addEventListener('click', () => {
      const [si, bi] = parseLoc(btn.getAttribute('data-sp-b-move'));
      const arr = state.draftSpotlights[si].buttons;
      const bj = bi + Number(btn.getAttribute('data-dir'));
      if (bj < 0 || bj >= arr.length) return;
      [arr[bi], arr[bj]] = [arr[bj], arr[bi]];
      renderSpotlightsEditor();
    }));
    root.querySelectorAll('[data-sp-b-del]').forEach((btn) => btn.addEventListener('click', () => {
      const [si, bi] = parseLoc(btn.getAttribute('data-sp-b-del'));
      state.draftSpotlights[si].buttons.splice(bi, 1);
      renderSpotlightsEditor();
    }));

    // QR Codes
    root.querySelectorAll('[data-sp-add-qr]').forEach((btn) => btn.addEventListener('click', () => {
      const s = state.draftSpotlights[Number(btn.getAttribute('data-sp-add-qr'))];
      if (!s) return;
      s.qrs.push({ id: 'qr_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), enabled: true, title: 'Scan QR Code', caption: '', badge: 'Scan Now', linkUrl: 'https://', buttonText: 'Open Link', qrMode: 'auto', qrSize: 170, imageUrl: '' });
      renderSpotlightsEditor();
    }));
    root.querySelectorAll('[data-sp-q-f]').forEach((el) => {
      const evt = el.tagName === 'SELECT' || el.type === 'range' ? 'change' : 'input';
      el.addEventListener(evt, () => {
        const [si, qi] = parseLoc(el.getAttribute('data-loc'));
        const field = el.getAttribute('data-sp-q-f');
        state.draftSpotlights[si].qrs[qi][field] = field === 'qrSize' ? Number(el.value) : el.value;
        if (field === 'qrMode' || field === 'qrSize') renderSpotlightsEditor();
      });
    });
    root.querySelectorAll('[data-sp-q-en]').forEach((cb) => cb.addEventListener('change', () => {
      const [si, qi] = parseLoc(cb.getAttribute('data-sp-q-en'));
      state.draftSpotlights[si].qrs[qi].enabled = cb.checked;
    }));
    root.querySelectorAll('[data-sp-q-del]').forEach((btn) => btn.addEventListener('click', () => {
      const [si, qi] = parseLoc(btn.getAttribute('data-sp-q-del'));
      state.draftSpotlights[si].qrs.splice(qi, 1);
      renderSpotlightsEditor();
    }));
    root.querySelectorAll('[data-sp-q-upload]').forEach((input) => input.addEventListener('change', async () => {
      const [si, qi] = parseLoc(input.getAttribute('data-sp-q-upload'));
      const file = input.files && input.files[0];
      if (!file) return;
      try {
        const dataUrl = await compressImageFile(file, 420, 0.9);
        state.draftSpotlights[si].qrs[qi].imageUrl = dataUrl;
        state.draftSpotlights[si].qrs[qi].qrMode = 'upload';
        renderSpotlightsEditor();
        showToast('QR image compressed & ready!', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      } finally {
        input.value = '';
      }
    }));
  }

  async function handleSaveSpotlights() {
    const btn = $('saveSpotlightsBtn');
    btn.disabled = true;
    btn.textContent = 'Saving...';
    try {
      const headerSettings = {
        admissionsShowHeaderBtn: $('sp-hdr-show') ? $('sp-hdr-show').checked : false,
        admissionsHeaderBtnLabel: $('sp-hdr-label') ? $('sp-hdr-label').value.trim() : ''
      };
      const res = await API.adminSaveSpotlights(state.draftSpotlights, headerSettings);
      if (!res || !res.ok) throw new Error((res && res.error) || 'Failed to save banners & sections.');
      state.dashboard.spotlights = res.data.spotlights;
      state.dashboard.settings = res.data.settings;
      state.draftSpotlights = cloneSpotlightsArray(res.data.spotlights);
      renderSpotlightsEditor();
      showToast('All banners, sliders, buttons & sections saved!', 'success');
    } catch (err) {
      showToast(err && err.message ? err.message : 'Save failed.', 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Save All Banners & Sections';
    }
  }

  /* --------------------------------------------------------------------------
   * Admin Tab 3: Top Marquee
   * ------------------------------------------------------------------------ */
  function populateMarqueeForm(settings) {
    $('mq-enabled').checked = Boolean(settings.marqueeEnabled);
    $('mq-messages').value = settings.marqueeMessages || '';
    $('mq-speed').value = settings.marqueeSpeed || 28;
    $('mq-fontSize').value = settings.marqueeFontSize || 13;
    $('mq-direction').value = settings.marqueeDirection === 'right' ? 'right' : 'left';
    $('mq-bgColor').value = settings.marqueeBgColor || '#0a3154';
    $('mq-textColor').value = settings.marqueeTextColor || '#ffffff';
    $('mq-pauseOnHover').checked = settings.marqueePauseOnHover !== false;
    updateMarqueePreview();
  }

  function collectMarqueePayload() {
    return {
      marqueeEnabled: $('mq-enabled').checked,
      marqueeMessages: $('mq-messages').value,
      marqueeSpeed: Number($('mq-speed').value) || 28,
      marqueeFontSize: Number($('mq-fontSize').value) || 13,
      marqueeDirection: $('mq-direction').value === 'right' ? 'right' : 'left',
      marqueeBgColor: $('mq-bgColor').value || '#0a3154',
      marqueeTextColor: $('mq-textColor').value || '#ffffff',
      marqueePauseOnHover: $('mq-pauseOnHover').checked
    };
  }

  function updateMarqueePreview() {
    const cfg = collectMarqueePayload();
    $('mq-speed-val').textContent = cfg.marqueeSpeed + 's';
    $('mq-fontSize-val').textContent = cfg.marqueeFontSize + 'px';
    $('mq-bgColor-val').textContent = cfg.marqueeBgColor;
    $('mq-textColor-val').textContent = cfg.marqueeTextColor;
    renderMarqueeBar($('mqPreviewBar'), $('mqPreviewTrack'), Object.assign({}, cfg, { marqueeEnabled: true }));
  }

  async function handleSaveMarquee(e) {
    e.preventDefault();
    const btn = $('saveMarqueeBtn');
    btn.disabled = true;
    btn.textContent = 'Saving...';
    try {
      const res = await API.adminSaveMarquee(collectMarqueePayload());
      if (!res || !res.ok) throw new Error((res && res.error) || 'Failed to save marquee.');
      state.dashboard.settings = res.data.settings;
      showToast('Top marquee settings saved!', 'success');
    } catch (err) {
      showToast(err && err.message ? err.message : 'Save failed.', 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Save Marquee Settings';
    }
  }

  /* --------------------------------------------------------------------------
   * Admin Tab 4: Popup Notifications (Add, Delete, Enable/Disable, Upload)
   * ------------------------------------------------------------------------ */
  function handleAddPopup() {
    state.draftAds.push({
      id: 'pop_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 5),
      enabled: true,
      imageUrl: '',
      linkUrl: '',
      buttonText: '',
      title: '',
      caption: '',
      badge: '',
      newTab: true,
      order: state.draftAds.length + 1
    });
    renderAdsEditor();
    showToast('New popup notification added! Upload an image & click Save.', 'info');
  }

  function renderAdsEditor() {
    const container = $('adsEditorContainer');
    if (!container) return;

    if (!Array.isArray(state.draftAds) || state.draftAds.length === 0) {
      container.innerHTML = '<div class="admin-card empty-state">No popup notifications yet. Click <strong>+ Add Popup Notification</strong> above to show an auto-sized notice image when visitors open or refresh the site.</div>';
      return;
    }

    container.innerHTML = state.draftAds.map((pop, idx) => {
      const src = API.normalizeImageUrl(pop.imageUrl);
      return `
        <div class="admin-card" data-pop-card="${idx}">
          <div class="admin-card-head admin-card-head-wrap">
            <div>
              <h3>Popup Notice ${idx + 1}${pop.title ? ` — ${escapeHtml(pop.title)}` : ''}</h3>
              <span class="muted-note">${pop.enabled ? '● Enabled (shows on site open / refresh)' : '○ Disabled (hidden from visitors)'}</span>
            </div>
            <div class="manager-row-actions">
              <label class="toggle-card" style="padding:6px 12px;">
                <input type="checkbox" data-pop-field="enabled" data-pidx="${idx}" ${pop.enabled ? 'checked' : ''} />
                <span>Enabled</span>
              </label>
              <button type="button" class="icon-btn" data-pop-move="${idx}" data-dir="-1" ${idx === 0 ? 'disabled' : ''} title="Move up">↑</button>
              <button type="button" class="icon-btn" data-pop-move="${idx}" data-dir="1" ${idx === state.draftAds.length - 1 ? 'disabled' : ''} title="Move down">↓</button>
              <button type="button" class="icon-btn danger" data-pop-del="${idx}">Delete</button>
            </div>
          </div>

          <div class="form-grid-2">
            <div class="field-group">
              <label class="field-label">Popup Image URL (or Drive share link)</label>
              <input type="url" class="text-input" data-pop-field="imageUrl" data-pidx="${idx}" value="${escapeHtml(pop.imageUrl || '')}" placeholder="https://..." />
              <div class="upload-row">
                <label class="btn-secondary-outline btn-sm upload-btn">
                  Upload Image
                  <input type="file" accept="image/*" data-pop-upload="${idx}" hidden />
                </label>
                <button type="button" class="btn-danger-soft btn-sm" data-pop-clear="${idx}">Clear Image</button>
              </div>
              <p class="muted-note" style="margin-top:6px;">Auto-adjusts to portrait, square, or landscape images cleanly on mobile &amp; PC.</p>
            </div>
            <div class="popup-editor-preview" id="pop-preview-${idx}">
              ${src ? `<img src="${escapeHtml(src)}" alt="Popup preview" />` : '<span class="muted-note">Upload an image or paste a URL to preview</span>'}
            </div>
          </div>

          <div class="form-grid-3" style="margin-top:10px;">
            <div class="field-group">
              <label class="field-label">Title (optional)</label>
              <input type="text" class="text-input" data-pop-field="title" data-pidx="${idx}" value="${escapeHtml(pop.title || '')}" placeholder="e.g. Holiday Notice" maxlength="140" />
            </div>
            <div class="field-group">
              <label class="field-label">Badge (optional)</label>
              <input type="text" class="text-input" data-pop-field="badge" data-pidx="${idx}" value="${escapeHtml(pop.badge || '')}" placeholder="e.g. Important" maxlength="60" />
            </div>
            <div class="field-group">
              <label class="field-label">Caption (optional)</label>
              <input type="text" class="text-input" data-pop-field="caption" data-pidx="${idx}" value="${escapeHtml(pop.caption || '')}" placeholder="Short note below the image" maxlength="400" />
            </div>
          </div>

          <div class="form-grid-3">
            <div class="field-group">
              <label class="field-label">Click Link URL (optional)</label>
              <input type="url" class="text-input" data-pop-field="linkUrl" data-pidx="${idx}" value="${escapeHtml(pop.linkUrl || '')}" placeholder="https://..." />
            </div>
            <div class="field-group">
              <label class="field-label">Button Text (optional)</label>
              <input type="text" class="text-input" data-pop-field="buttonText" data-pidx="${idx}" value="${escapeHtml(pop.buttonText || '')}" placeholder="e.g. Register Now" maxlength="60" />
            </div>
            <label class="toggle-card" style="align-self:end;">
              <input type="checkbox" data-pop-field="newTab" data-pidx="${idx}" ${pop.newTab !== false ? 'checked' : ''} />
              <span>Open link in new tab</span>
            </label>
          </div>
        </div>
      `;
    }).join('');

    container.querySelectorAll('[data-pop-field]').forEach((el) => {
      const evt = el.type === 'checkbox' ? 'change' : 'input';
      el.addEventListener(evt, () => {
        const idx = Number(el.getAttribute('data-pidx'));
        const field = el.getAttribute('data-pop-field');
        const item = state.draftAds[idx];
        if (!item) return;
        item[field] = el.type === 'checkbox' ? el.checked : el.value;
        if (field === 'imageUrl') updatePopupEditorPreview(idx);
        if (field === 'enabled') renderAdsEditor();
      });
    });

    container.querySelectorAll('[data-pop-upload]').forEach((input) => {
      input.addEventListener('change', async () => {
        const idx = Number(input.getAttribute('data-pop-upload'));
        const file = input.files && input.files[0];
        if (!file || !state.draftAds[idx]) return;
        try {
          const dataUrl = await compressImageFile(file, 960, 0.8);
          state.draftAds[idx].imageUrl = dataUrl;
          renderAdsEditor();
          showToast('Image compressed & ready! Click "Save Popup Notifications".', 'success');
        } catch (err) {
          showToast(err.message, 'error');
        } finally {
          input.value = '';
        }
      });
    });

    container.querySelectorAll('[data-pop-clear]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.getAttribute('data-pop-clear'));
        if (!state.draftAds[idx]) return;
        state.draftAds[idx].imageUrl = '';
        renderAdsEditor();
      });
    });

    container.querySelectorAll('[data-pop-move]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const i = Number(btn.getAttribute('data-pop-move'));
        const j = i + Number(btn.getAttribute('data-dir'));
        if (j < 0 || j >= state.draftAds.length) return;
        [state.draftAds[i], state.draftAds[j]] = [state.draftAds[j], state.draftAds[i]];
        renderAdsEditor();
      });
    });

    container.querySelectorAll('[data-pop-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const i = Number(btn.getAttribute('data-pop-del'));
        if (!window.confirm('Delete this popup notification?')) return;
        state.draftAds.splice(i, 1);
        renderAdsEditor();
      });
    });
  }

  function updatePopupEditorPreview(idx) {
    const pop = state.draftAds[idx];
    const frame = $('pop-preview-' + idx);
    if (!pop || !frame) return;
    const src = API.normalizeImageUrl(pop.imageUrl);
    frame.innerHTML = src
      ? `<img src="${escapeHtml(src)}" alt="Popup preview" />`
      : '<span class="muted-note">Upload an image or paste a URL to preview</span>';
  }

  async function handleSaveAds(e) {
    e.preventDefault();
    const btn = $('saveAdsBtn');
    btn.disabled = true;
    btn.textContent = 'Saving...';
    try {
      const res = await API.adminSaveAds(state.draftAds.map((p, idx) => Object.assign({}, p, { order: idx + 1 })));
      if (!res || !res.ok) throw new Error((res && res.error) || 'Failed to save popup notifications.');
      state.dashboard.ads = res.data.ads;
      state.draftAds = (res.data.ads || []).map((a) => Object.assign({}, a));
      renderAdsEditor();
      showToast('Popup notifications saved!', 'success');
    } catch (err) {
      showToast(err && err.message ? err.message : 'Save failed.', 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Save Popup Notifications';
    }
  }

  /* --------------------------------------------------------------------------
   * Admin Tab 5: Classes Manager
   * ------------------------------------------------------------------------ */
  function renderClassesManager() {
    const container = $('classesListContainer');
    if (state.draftClasses.length === 0) {
      container.innerHTML = '<div class="empty-state">No classes added yet. Use the box above to add classes.</div>';
      return;
    }

    container.innerHTML = state.draftClasses.map((cls, idx) => `
      <div class="manager-row">
        <div class="manager-row-main">
          <input type="text" class="text-input" data-cls-name="${idx}" value="${escapeHtml(cls.name)}" maxlength="80" />
        </div>
        <div class="manager-row-actions">
          <label class="icon-btn" style="gap:5px;">
            <input type="checkbox" data-cls-vis="${idx}" ${cls.visible !== false ? 'checked' : ''} />
            Visible
          </label>
          <button type="button" class="icon-btn" data-cls-up="${idx}" ${idx === 0 ? 'disabled' : ''} title="Move up">↑</button>
          <button type="button" class="icon-btn" data-cls-down="${idx}" ${idx === state.draftClasses.length - 1 ? 'disabled' : ''} title="Move down">↓</button>
          <button type="button" class="icon-btn danger" data-cls-del="${idx}">Delete</button>
        </div>
      </div>
    `).join('');

    container.querySelectorAll('[data-cls-name]').forEach((input) => {
      input.addEventListener('input', () => {
        state.draftClasses[Number(input.getAttribute('data-cls-name'))].name = input.value;
      });
    });
    container.querySelectorAll('[data-cls-vis]').forEach((cb) => {
      cb.addEventListener('change', () => {
        state.draftClasses[Number(cb.getAttribute('data-cls-vis'))].visible = cb.checked;
      });
    });
    container.querySelectorAll('[data-cls-up]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const i = Number(btn.getAttribute('data-cls-up'));
        if (i <= 0) return;
        [state.draftClasses[i - 1], state.draftClasses[i]] = [state.draftClasses[i], state.draftClasses[i - 1]];
        renderClassesManager();
      });
    });
    container.querySelectorAll('[data-cls-down]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const i = Number(btn.getAttribute('data-cls-down'));
        if (i >= state.draftClasses.length - 1) return;
        [state.draftClasses[i + 1], state.draftClasses[i]] = [state.draftClasses[i], state.draftClasses[i + 1]];
        renderClassesManager();
      });
    });
    container.querySelectorAll('[data-cls-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const i = Number(btn.getAttribute('data-cls-del'));
        state.draftClasses.splice(i, 1);
        renderClassesManager();
      });
    });
  }

  function handleAddClass() {
    const input = $('newClassInput');
    const name = input.value.trim();
    if (!name) return;
    state.draftClasses.push({
      id: 'cls_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 5),
      name,
      visible: true,
      order: state.draftClasses.length + 1
    });
    input.value = '';
    renderClassesManager();
  }

  async function handleSaveClasses() {
    const btn = $('saveClassesBtn');
    btn.disabled = true;
    btn.textContent = 'Saving...';
    try {
      const clean = state.draftClasses
        .filter((c) => c.name && c.name.trim())
        .map((c, idx) => ({ id: c.id, name: c.name.trim(), visible: c.visible !== false, order: idx + 1 }));
      const res = await API.adminSaveClasses(clean);
      if (!res || !res.ok) throw new Error((res && res.error) || 'Failed to save classes.');
      state.dashboard.classes = res.data.classes;
      state.draftClasses = res.data.classes.map((c) => Object.assign({}, c));
      renderClassesManager();
      showToast('Classes saved & updated on form!', 'success');
    } catch (err) {
      showToast(err && err.message ? err.message : 'Save failed.', 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Save Class Order & Changes';
    }
  }

  async function handleSaveQuestions() {
    if (!state.editingQuestionsFormId) {
      showToast('Select a form in Forms Manager first to save.', 'error');
      return;
    }
    const targetForm = ((state.dashboard && state.dashboard.forms) || []).find((f) => f.formId === state.editingQuestionsFormId);
    const formName = targetForm ? targetForm.name : 'This Form';
    const btn = $('saveQuestionsBtn');
    btn.disabled = true;
    btn.textContent = 'Saving...';
    try {
      const cleanQuestions = state.draftQuestions
        .filter((q) => q.label && q.label.trim())
        .map((q, idx) => ({
          id: q.id,
          label: q.label.trim(),
          type: q.type,
          helperText: (q.helperText || '').trim(),
          options: Array.isArray(q.options) ? q.options : [],
          required: Boolean(q.required),
          visible: q.visible !== false,
          order: idx + 1
        }));
      const cleanSections = state.draftSections.map((sec) => Object.assign({}, sec, {
        title: (sec.title || '').trim(),
        subtitle: (sec.subtitle || '').trim(),
        fields: sec.type === 'custom' && Array.isArray(sec.fields)
          ? sec.fields.filter((f) => f && f.label && f.label.trim()).map((f, idx) => ({
              id: f.id,
              label: f.label.trim(),
              type: f.type,
              helperText: (f.helperText || '').trim(),
              options: Array.isArray(f.options) ? f.options : [],
              required: Boolean(f.required),
              visible: f.visible !== false,
              order: idx + 1
            }))
          : []
      }));

      const messages = {};
      FORM_MESSAGE_KEYS.forEach((k) => {
        const el = $('fq-msg-' + k);
        messages[k] = el ? el.value.trim() : '';
      });

      const res = await API.adminSaveFormStructure(state.editingQuestionsFormId, cleanSections, cleanQuestions, messages);
      if (!res || !res.ok) throw new Error((res && res.error) || 'Failed to save form structure.');
      state.dashboard.forms = res.data.forms;
      state.draftSections = (res.data.sections || []).map((s) => Object.assign({}, s, {
        fields: Array.isArray(s.fields) ? s.fields.map((fl) => Object.assign({}, fl, { options: (fl.options || []).slice() })) : []
      }));
      state.draftQuestions = (res.data.questions || []).map((q) => Object.assign({}, q, { options: (q.options || []).slice() }));
      renderFormsManager();
      renderFormSectionsBuilder();
      renderResponsesTab();
      showToast(`Saved "${formName}" sections & questions and synced its Google Sheet!`, 'success');
    } catch (err) {
      showToast(err && err.message ? err.message : 'Save failed.', 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = `Save Form "${formName}"`;
    }
  }

  /* --------------------------------------------------------------------------
   * Admin Tab 7: Security
   * ------------------------------------------------------------------------ */
  function renderSecurityTab() {
    if (!state.admin || !state.dashboard) return;
    $('sec-adminId').value = state.admin.adminId || '';
    $('sec-displayName').value = state.admin.displayName || '';
    $('sec-currentPw').value = '';
    $('sec-newPw').value = '';

    const admins = state.dashboard.admins || [];
    const container = $('adminsListContainer');
    container.innerHTML = admins.map((a) => {
      const isMe = a.adminId.toLowerCase() === state.admin.adminId.toLowerCase();
      return `
        <div class="manager-row">
          <div class="manager-row-main">
            <strong>${escapeHtml(a.displayName)}</strong> <span class="muted-note">(${escapeHtml(a.adminId)})</span>
            ${isMe ? '<span class="q-builder-tag" style="margin-left:6px;">You</span>' : ''}
            <div class="muted-note">Last login: ${a.lastLogin ? escapeHtml(formatDateTime(a.lastLogin)) : 'Never'}</div>
          </div>
          <div class="manager-row-actions">
            ${!isMe ? `<button type="button" class="icon-btn" data-adm-reset="${escapeHtml(a.adminId)}">Reset Password</button>` : ''}
            ${!isMe ? `<button type="button" class="icon-btn danger" data-adm-del="${escapeHtml(a.adminId)}">Remove</button>` : ''}
          </div>
        </div>
      `;
    }).join('');

    container.querySelectorAll('[data-adm-del]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const target = btn.getAttribute('data-adm-del');
        if (!window.confirm(`Remove admin account "${target}"?`)) return;
        try {
          const res = await API.adminDeleteAccount(target);
          if (!res || !res.ok) throw new Error((res && res.error) || 'Failed to remove admin.');
          state.dashboard.admins = res.data.admins;
          renderSecurityTab();
          showToast(`Removed admin "${target}".`, 'success');
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });

    container.querySelectorAll('[data-adm-reset]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const target = btn.getAttribute('data-adm-reset');
        const newPw = window.prompt(`Enter a new password for "${target}" (min 6 characters):`);
        if (newPw === null) return;
        if (newPw.length < 6) {
          showToast('Password must be at least 6 characters.', 'error');
          return;
        }
        try {
          const res = await API.adminResetAccountPassword(target, newPw);
          if (!res || !res.ok) throw new Error((res && res.error) || 'Reset failed.');
          state.dashboard.admins = res.data.admins;
          showToast(`Password reset for "${target}".`, 'success');
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });
  }

  async function handleUpdateSelfAccount(e) {
    e.preventDefault();
    const btn = $('saveSelfAccountBtn');
    btn.disabled = true;
    btn.textContent = 'Updating...';
    try {
      const res = await API.adminUpdateSelf({
        newAdminId: $('sec-adminId').value.trim(),
        displayName: $('sec-displayName').value.trim(),
        currentPassword: $('sec-currentPw').value,
        newPassword: $('sec-newPw').value
      });
      if (!res || !res.ok) throw new Error((res && res.error) || 'Could not update account.');
      state.admin = res.data.admin;
      state.dashboard.admins = res.data.admins;
      $('adminWelcomeText').textContent = `Signed in as ${state.admin.displayName} (${state.admin.adminId})`;
      renderSecurityTab();
      showToast('Your admin account credentials were updated!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Update My Account';
    }
  }

  async function handleAddAdminAccount(e) {
    e.preventDefault();
    const btn = $('addAdminAccountBtn');
    btn.disabled = true;
    btn.textContent = 'Creating...';
    try {
      const res = await API.adminAddAccount({
        adminId: $('newAdm-id').value.trim(),
        displayName: $('newAdm-name').value.trim(),
        password: $('newAdm-pw').value
      });
      if (!res || !res.ok) throw new Error((res && res.error) || 'Could not create account.');
      state.dashboard.admins = res.data.admins;
      $('addAdminForm').reset();
      renderSecurityTab();
      showToast('New admin account created!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Create Admin Account';
    }
  }

  /* --------------------------------------------------------------------------
   * Event Binding
   * ------------------------------------------------------------------------ */
  function bindEvents() {
    // Public form inputs
    ['studentName', 'className', 'parentName'].forEach((id) => {
      const evt = id === 'className' ? 'change' : 'input';
      $(id).addEventListener(evt, () => {
        $(id).classList.remove('input-invalid');
        const er = $('err-' + id);
        if (er) er.textContent = '';
        updateProgressBar();
        updateLiveSummary();
      });
    });

    // Mood check buttons
    document.querySelectorAll('.mood-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.mood-btn').forEach((b) => b.classList.remove('is-selected'));
        btn.classList.add('is-selected');
        const mood = btn.getAttribute('data-mood') || '';
        state.formAnswers.meta_mood = mood;
        const resp = $('moodResponseText');
        resp.textContent = I18N ? I18N.tMood(mood, state.lang).reply : (MOOD_RESPONSES[mood] || 'Thank you for sharing!');
        resp.classList.remove('hidden');
        updateLiveSummary();
      });
    });

    // Bilingual toggle buttons (EN | हिं)
    $('langBtnEn').addEventListener('click', () => switchLanguage('en'));
    $('langBtnHi').addEventListener('click', () => switchLanguage('hi'));

    // Header shortcut jumps to & expands the first visible dynamic banner section
    $('headerAdmissionsBtn').addEventListener('click', () => {
      const firstCard = document.querySelector('.dyn-spotlight-card');
      if (firstCard) {
        firstCard.classList.remove('is-collapsed');
        const toggle = firstCard.querySelector('.adm-teaser-toggle');
        const lbl = firstCard.querySelector('.sp-toggle-label');
        if (toggle) {
          toggle.setAttribute('aria-expanded', 'true');
          if (lbl) lbl.textContent = toggle.getAttribute('data-hide-lbl') || uiT('admHide');
        }
        firstCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });

    // Clear Form button
    $('clearFormBtn').addEventListener('click', () => {
      if (window.confirm(uiT('confirmClear'))) {
        resetPublicForm();
        showToast(uiT('clearedToast'), 'info');
      }
    });

    // Lightbox & QR Zoom modals
    $('closeLightboxBtn').addEventListener('click', () => $('photoLightboxModal').classList.add('hidden'));
    $('photoLightboxModal').addEventListener('click', (e) => {
      if (e.target === $('photoLightboxModal')) $('photoLightboxModal').classList.add('hidden');
    });
    $('closeQrZoomBtn').addEventListener('click', () => $('qrZoomModal').classList.add('hidden'));
    $('qrZoomModal').addEventListener('click', (e) => {
      if (e.target === $('qrZoomModal')) $('qrZoomModal').classList.add('hidden');
    });
    $('qrZoomCopyBtn').addEventListener('click', async () => {
      if (!state.activeQrCopyUrl) return;
      try {
        await navigator.clipboard.writeText(state.activeQrCopyUrl);
        showToast(uiT('copiedToast'), 'success');
      } catch (_) {
        showToast(state.activeQrCopyUrl, 'info');
      }
    });

    $('mainFeedback').addEventListener('input', () => {
      $('mainFeedback').classList.remove('input-invalid');
      $('err-mainFeedback').textContent = '';
      updateCharCounter();
      updateProgressBar();
    });

    $('feedbackForm').addEventListener('submit', handleFormSubmit);
    $('submitAnotherBtn').addEventListener('click', resetPublicForm);
    $('retryLoadBtn').addEventListener('click', loadPublicPortal);

    // Admin open / close triggers
    $('openAdminBtn').addEventListener('click', openAdminEntry);
    $('footerAdminLink').addEventListener('click', openAdminEntry);
    $('footerBottomAdminBtn').addEventListener('click', openAdminEntry);
    $('closeLoginModalBtn').addEventListener('click', closeLoginModal);
    $('adminLoginModal').addEventListener('click', (e) => {
      if (e.target === $('adminLoginModal')) closeLoginModal();
    });
    $('adminLoginForm').addEventListener('submit', handleAdminLoginSubmit);

    // Admin header buttons
    $('adminBackToFormBtn').addEventListener('click', backToPublicPortal);
    $('adminRefreshBtn').addEventListener('click', () => {
      loadAdminDashboard().then(() => showToast('Dashboard refreshed.', 'info'));
    });
    $('adminLogoutBtn').addEventListener('click', handleAdminLogout);

    // Admin tabs
    document.querySelectorAll('.admin-tab').forEach((btn) => {
      btn.addEventListener('click', () => switchAdminTab(btn.getAttribute('data-tab')));
    });

    // Live Auto-Refresh toggle pill
    $('livePollToggleBtn').addEventListener('click', () => {
      state.livePollEnabled = !state.livePollEnabled;
      const btn = $('livePollToggleBtn');
      btn.classList.toggle('is-on', state.livePollEnabled);
      btn.setAttribute('aria-pressed', String(state.livePollEnabled));
      $('livePollLabel').textContent = state.livePollEnabled ? 'Live: ON' : 'Live: OFF';
      if (state.livePollEnabled) {
        startAdminLivePoll();
        loadAdminDashboard(true);
      } else {
        stopAdminLivePoll();
      }
    });

    // Responses tab
    $('responseFormFilter').addEventListener('change', () => {
      state.selectedResponseIds.clear();
      renderResponsesTab();
    });
    $('responseSearchInput').addEventListener('input', renderResponsesTable);
    $('responseClassFilter').addEventListener('change', renderResponsesTable);
    $('bulkDeleteResponsesBtn').addEventListener('click', confirmBulkDeleteResponses);
    $('exportCsvBtn').addEventListener('click', exportResponsesCsv);
    $('closeDetailModalBtn').addEventListener('click', () => $('responseDetailModal').classList.add('hidden'));
    $('detailCloseFooterBtn').addEventListener('click', () => $('responseDetailModal').classList.add('hidden'));
    $('detailDeleteBtn').addEventListener('click', () => confirmDeleteResponse(state.activeDetailId));
    $('responseDetailModal').addEventListener('click', (e) => {
      if (e.target === $('responseDetailModal')) $('responseDetailModal').classList.add('hidden');
    });

    // Forms Manager tab
    $('createFormForm').addEventListener('submit', handleCreateFormSubmit);

    // Branding tab
    $('brandingForm').addEventListener('submit', handleSaveBranding);
    ['set-logoUrl', 'set-logoHeight', 'set-primaryColor', 'set-primaryDark', 'set-accentColor', 'set-accentLight'].forEach((id) => {
      $(id).addEventListener('input', updateBrandingPreviews);
    });
    $('clearLogoBtn').addEventListener('click', () => {
      $('set-logoUrl').value = '';
      updateBrandingPreviews();
    });
    $('logoFileInput').addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        const dataUrl = await compressImageFile(file, 320, 0.86);
        $('set-logoUrl').value = dataUrl;
        updateBrandingPreviews();
        showToast('Logo compressed & ready. Click "Save Branding & Content".', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      } finally {
        e.target.value = '';
      }
    });
    document.querySelectorAll('.preset-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        const preset = THEME_PRESETS[btn.getAttribute('data-preset')];
        if (!preset) return;
        Object.keys(preset).forEach((k) => {
          const el = $('set-' + k);
          if (el) el.value = preset[k];
        });
        updateBrandingPreviews();
      });
    });

    // Marquee tab
    $('marqueeForm').addEventListener('submit', handleSaveMarquee);
    ['mq-enabled', 'mq-messages', 'mq-speed', 'mq-fontSize', 'mq-direction', 'mq-bgColor', 'mq-textColor', 'mq-pauseOnHover'].forEach((id) => {
      const evt = id === 'mq-enabled' || id === 'mq-direction' || id === 'mq-pauseOnHover' ? 'change' : 'input';
      $(id).addEventListener(evt, updateMarqueePreview);
    });

    // Popup Notifications tab & modal controls
    $('addPopupBtn').addEventListener('click', handleAddPopup);
    $('adsForm').addEventListener('submit', handleSaveAds);
    $('closePopupNoticeBtn').addEventListener('click', closePopupNotification);
    $('popupNoticeDismissBtn').addEventListener('click', closePopupNotification);
    $('popupNoticePrevBtn').addEventListener('click', () => stepPopupSlide(-1));
    $('popupNoticeNextBtn').addEventListener('click', () => stepPopupSlide(1));
    $('popupNoticeModal').addEventListener('click', (e) => {
      if (e.target === $('popupNoticeModal')) closePopupNotification();
    });
    // Touch swipe left/right on mobile for multiple popups
    let popupTouchStartX = 0;
    $('popupNoticeDialog').addEventListener('touchstart', (e) => {
      if (e.changedTouches && e.changedTouches[0]) popupTouchStartX = e.changedTouches[0].clientX;
    }, { passive: true });
    $('popupNoticeDialog').addEventListener('touchend', (e) => {
      if (!e.changedTouches || !e.changedTouches[0] || state.activePopups.length <= 1) return;
      const dx = e.changedTouches[0].clientX - popupTouchStartX;
      if (Math.abs(dx) > 48) stepPopupSlide(dx < 0 ? 1 : -1);
    }, { passive: true });

    // Banners & Sections Builder tab
    $('addSpotlightSectionBtn').addEventListener('click', handleAddSpotlightSection);
    $('saveSpotlightsBtn').addEventListener('click', handleSaveSpotlights);

    // Classes tab
    $('addClassBtn').addEventListener('click', handleAddClass);
    $('newClassInput').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); handleAddClass(); }
    });
    $('saveClassesBtn').addEventListener('click', handleSaveClasses);

    // Sections & Questions builder inside Forms Manager tab
    $('saveQuestionsBtn').addEventListener('click', handleSaveQuestions);
    $('closeFqEditorBtn').addEventListener('click', closeFormQuestionsEditor);
    document.querySelectorAll('[data-add-sec]').forEach((btn) => {
      btn.addEventListener('click', () => addSectionToDraft(btn.getAttribute('data-add-sec')));
    });

    // Security tab
    $('selfAccountForm').addEventListener('submit', handleUpdateSelfAccount);
    $('addAdminForm').addEventListener('submit', handleAddAdminAccount);

    // Escape closes modals
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeLoginModal();
        $('responseDetailModal').classList.add('hidden');
        $('photoLightboxModal').classList.add('hidden');
        $('qrZoomModal').classList.add('hidden');
        closePopupNotification();
      }
    });
  }

  document.addEventListener('DOMContentLoaded', bootPortal);
})();
