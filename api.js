/**
 * ============================================================================
 * DAV NTPC Public School, Jamthal — Frontend API Connector (window.FeedbackAPI)
 * ============================================================================
 * Paste your deployed Google Apps Script Web App URL below (ending in /exec).
 * As long as "YOUR_DEPLOYMENT_ID" remains in API_URL, the portal automatically
 * runs in localStorage Demo Mode so you can preview every feature immediately.
 * (No "Demo Mode" badge is ever shown on the public parent feedback form.)
 */

const API_URL = 'https://script.google.com/macros/s/AKfycbyQRhA1Ohx9Hv3I_tZD2lz0bgBBtoS-7nGCU-6ObX6VU_2DLciotkIkpMVFc9XDhXCrTg/exec';

const REQUEST_TIMEOUT_MS = 20000;
const DEMO_STORAGE_KEY = 'dav_ntpc_feedback_demo_store_v2';
const DEMO_SESSION_KEY = 'dav_ntpc_feedback_demo_session_v1';
const SESSION_TOKEN_KEY = 'dav_ntpc_admin_session_token';

(function (global) {
  'use strict';

  function isDemoMode() {
    const url = String(API_URL || '').trim();
    return !url || url.includes('YOUR_DEPLOYMENT_ID');
  }

  function getStoredToken() {
    try {
      return sessionStorage.getItem(SESSION_TOKEN_KEY) || '';
    } catch (_) {
      return '';
    }
  }

  function setStoredToken(token) {
    try {
      if (token) sessionStorage.setItem(SESSION_TOKEN_KEY, token);
      else sessionStorage.removeItem(SESSION_TOKEN_KEY);
    } catch (_) {
      // Ignore storage errors
    }
  }

  /* --------------------------------------------------------------------------
   * URL helper (normalizes Google Drive share links for direct image display)
   * ------------------------------------------------------------------------ */
  function normalizeImageUrl(rawUrl) {
    const url = String(rawUrl || '').trim();
    if (!url) return '';
    if (/^data:image\//i.test(url)) return url;

    // Match Google Drive share patterns
    const m1 = url.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/i);
    if (m1) return 'https://drive.google.com/thumbnail?id=' + m1[1] + '&sz=w1000';

    const m2 = url.match(/drive\.google\.com\/(?:open|uc)\?(?:[^#]*&)?id=([a-zA-Z0-9_-]+)/i);
    if (m2) return 'https://drive.google.com/thumbnail?id=' + m2[1] + '&sz=w1000';

    return url;
  }

  function buildQrImageUrl(targetUrl, size) {
    const clean = String(targetUrl || '').trim();
    if (!clean) return '';
    const px = Math.min(500, Math.max(120, Math.round(Number(size) || 260)));
    return 'https://api.qrserver.com/v1/create-qr-code/?size=' + px + 'x' + px + '&margin=10&color=0f172a&bgcolor=ffffff&data=' + encodeURIComponent(clean);
  }

  /* --------------------------------------------------------------------------
   * Pure-JS fallback hash (used only in localStorage Demo Mode if crypto.subtle
   * is unavailable, e.g., when previewing directly from file://)
   * ------------------------------------------------------------------------ */
  async function sha256Hex(text) {
    if (global.crypto && global.crypto.subtle && global.TextEncoder) {
      try {
        const data = new TextEncoder().encode(text);
        const buf = await global.crypto.subtle.digest('SHA-256', data);
        return Array.from(new Uint8Array(buf))
          .map((b) => b.toString(16).padStart(2, '0'))
          .join('');
      } catch (_) {
        // Fallback below
      }
    }
    // Lightweight deterministic fallback hash for offline file:// Demo Mode
    let h1 = 0xdeadbeef ^ text.length;
    let h2 = 0x41c6ce57 ^ text.length;
    for (let i = 0; i < text.length; i++) {
      const ch = text.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0') + 'demo';
  }

  function randomId(prefix) {
    return (prefix || 'id') + '_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  }

  /* --------------------------------------------------------------------------
   * Default Demo Data (mirrors google-apps-script/Code.gs)
   * ------------------------------------------------------------------------ */
  function createDefaultSettings() {
    return {
      schoolName: 'DAV NTPC Public School, Jamthal',
      schoolTagline: 'Inspiring Minds • Building Character • Shaping Futures',
      logoUrl: '',
      logoHeight: 54,
      primaryColor: '#0f4c81',
      primaryDark: '#0a3154',
      accentColor: '#b45309',
      accentLight: '#d97706',
      successColor: '#047857',
      bgStyle: 'ocean',
      showProgressBar: true,
      showFloatingShapes: true,
      heroEyebrow: 'Parent Partnership Portal',
      heroTitle: 'Share Your Voice, Shape Your Child’s Journey',
      heroSubtitle:
        'Your thoughtful feedback helps us celebrate what works best and continuously improve learning, care, and campus life at DAV NTPC Public School.',
      trustBadge1: '~2 minutes',
      trustBadge2: 'Safe & confidential',
      trustBadge3: 'Shapes your child’s future',
      section1Title: 'Student & Parent Details',
      section1Subtitle: 'Tell us who this feedback is about so our team can follow up meaningfully.',
      studentNameLabel: 'Student Name',
      studentNamePlaceholder: 'Enter full name of the student',
      classLabel: 'Class / Grade',
      classPlaceholder: 'Select class / grade',
      parentNameLabel: 'Parent / Guardian Name',
      parentNamePlaceholder: 'Enter parent or guardian name',
      section2Title: 'Quick Experience Check',
      section2Subtitle: 'Tap a star or option below to share how things are going this term.',
      section3Title: 'Your Detailed Feedback',
      section3Subtitle: 'Pick a quick starter chip or write freely in your own words.',
      feedbackLabel: 'Main Feedback',
      feedbackPlaceholder:
        'Share highlights, suggestions, teacher appreciation, or anything you would like us to improve...',
      starterChips:
        'Great teaching support|Clear parent communication|My child loves going to school|Homework feels balanced|Suggestions for activities|Transport & safety note',
      submitButtonText: 'Submit Feedback',
      thankYouTitle: 'Thank You for Sharing Your Feedback!',
      thankYouMessage:
        'Your voice directly helps DAV NTPC Public School, Jamthal nurture a happier, stronger, and brighter learning community.',
      footerDescription:
        'Committed to holistic education, strong values, and a caring partnership between teachers, students, and parents.',
      footerWebsiteLabel: 'Official School Website',
      footerWebsiteUrl: '',
      footerAddress: 'DAV NTPC Public School, Jamthal, Bilaspur, Himachal Pradesh',
      footerPhone: '+91 1978 260 000',
      footerEmail: 'feedback@davntpcjamthal.edu.in',
      footerCopyright: '© 2026 DAV NTPC Public School, Jamthal. All rights reserved.',
      showVisitorCounter: true,
      visitorCounterLabel: 'Portal Visitors',
      visitorCount: 0,
      marqueeEnabled: true,
      marqueeMessages:
        'Welcome to the Parent Feedback Portal — DAV NTPC Public School, Jamthal|Every suggestion helps us create a happier, stronger learning environment|PTM highlights and term updates are reviewed weekly by the school leadership|Thank you for partnering in your child’s bright future!',
      marqueeSpeed: 28,
      marqueeFontSize: 13,
      marqueeDirection: 'left',
      marqueeBgColor: '#0a3154',
      marqueeTextColor: '#ffffff',
      marqueePauseOnHover: true,
      headerAdminBtnLabel: 'Admin',
      starterLabel: 'Quick sparks — tap to add:',
      submitNote: 'Your feedback is securely recorded for school leadership review.',
      clearFormBtnText: 'Clear Form',
      progressLabelStart: 'Let’s get started',
      progressLabelGreat: 'Great start!',
      progressLabelHalf: 'Halfway there!',
      progressLabelAlmost: 'Almost done!',
      progressLabelReady: 'Ready to submit! 🎉',
      ratingPromptLabel: 'Tap a star to rate',
      ratingLabel1: 'Needs Attention',
      ratingLabel2: 'Fair',
      ratingLabel3: 'Good',
      ratingLabel4: 'Very Good',
      ratingLabel5: 'Outstanding!',
      thankYouEyebrow: 'Feedback Received',
      thankYouRefLabel: 'Reference ID',
      thankYouAnotherBtn: 'Submit Another Response',
      footerCol2Title: 'Quick Links',
      footerCol3Title: 'Contact & Campus',
      footerFeedbackLinkLabel: 'Parent Feedback Form',
      footerAdminLinkLabel: 'Admin Portal',
      footerBottomAdminLabel: 'Admin Login',
      showMoodCheck: true,
      moodCheckTitle: 'How are you feeling about school this term?',
      moodCheckSubtitle: 'Tap an emoji to kick off your feedback in one second.',
      showRecommendScale: true,
      recommendScaleTitle: 'How likely are you to recommend our school to another family?',
      recommendScaleSubtitle: 'Tap a score from 1 (Not likely) to 10 (Highly likely).',
      recommendLowLabel: 'Not likely',
      recommendHighLabel: 'Highly likely',
      showLiveSummary: true,
      liveSummaryTitle: 'Your Feedback Snapshot',
      admissionsEnabled: true,
      admissionsPlacement: 'below-hero',
      admissionsHeaderBtnLabel: 'Admissions 2027–28',
      admissionsShowHeaderBtn: true,
      admissionsBadge: 'Admissions Open • Session 2027–28',
      admissionsTeaserTitle: 'Admissions Open • Session 2027–28',
      admissionsTeaserSub: 'Tap to view photos & registration QR codes',
      admissionsTeaserViewLabel: 'View',
      admissionsTeaserHideLabel: 'Hide',
      admissionsDefaultExpanded: false,
      admissionsTitle: 'Admissions Open for Session 2027–28',
      admissionsSubtitle: 'Enroll your child in a joyful, value-driven campus with smart classrooms, caring mentors, strong academics, and vibrant co-curricular life.',
      admissionsHighlights: 'Nursery to Class XII|Smart Classrooms & Labs|Safe Campus & Transport|Holistic Sports & Arts',
      admissionsDatesLabel: 'Registrations Open Now — Limited Seats Available',
      admissionsHelpline: 'Admission Desk: +91 1978 260 000 (Mon–Sat, 9 AM – 2 PM)',
      admissionsCtaText: 'Start Online Registration',
      admissionsCtaUrl: 'https://davntpcjamthal.edu.in',
      admissionsAutoPlay: true,
      admissionsQrSectionTitle: 'Scan QR Codes for Quick Online Registration',
      admissionsQrSectionSub: 'Point your phone camera at any QR code below or tap to zoom, download, or open the link directly.'
    };
  }

  function createDefaultSpotlights(settings, items) {
    const s = settings || createDefaultSettings();
    const list = items || createDefaultAdmissionItems();
    const buttons = [];
    if (s.admissionsCtaText && s.admissionsCtaUrl) {
      buttons.push({ id: 'btn_adm_cta', enabled: true, label: s.admissionsCtaText, url: s.admissionsCtaUrl, style: 'amber', newTab: true });
    }
    return [{
      id: 'sec_admissions_default',
      enabled: s.admissionsEnabled !== false,
      placement: s.admissionsPlacement || 'below-hero',
      theme: 'amber',
      defaultExpanded: Boolean(s.admissionsDefaultExpanded),
      teaserTitle: s.admissionsTeaserTitle || s.admissionsBadge || 'Admissions Open • Session 2027–28',
      teaserSub: s.admissionsTeaserSub || 'Tap to view photos & registration QR codes',
      viewLabel: s.admissionsTeaserViewLabel || 'View',
      hideLabel: s.admissionsTeaserHideLabel || 'Hide',
      badge: s.admissionsBadge || 'Admissions Open • Session 2027–28',
      title: s.admissionsTitle || 'Admissions Open for Session 2027–28',
      subtitle: s.admissionsSubtitle || '',
      highlights: s.admissionsHighlights || '',
      datesLabel: s.admissionsDatesLabel || '',
      helpline: s.admissionsHelpline || '',
      autoPlay: s.admissionsAutoPlay !== false,
      sliderHeight: 280,
      qrTitle: s.admissionsQrSectionTitle || 'Scan QR Codes for Quick Online Registration',
      qrSub: s.admissionsQrSectionSub || '',
      photos: list.filter((i) => i.kind === 'photo').map((p) => ({
        id: p.id, enabled: p.enabled !== false, title: p.title, caption: p.caption, badge: p.badge, imageUrl: p.imageUrl, linkUrl: p.linkUrl || ''
      })),
      buttons,
      qrs: list.filter((i) => i.kind === 'qr').map((q) => ({
        id: q.id, enabled: q.enabled !== false, title: q.title, caption: q.caption, badge: q.badge, linkUrl: q.linkUrl, buttonText: q.buttonText, qrMode: q.qrMode, qrSize: q.qrSize, imageUrl: q.imageUrl
      }))
    }];
  }

  function createDefaultAdmissionItems() {
    return [
      {
        id: 'adm_photo_1',
        kind: 'photo',
        enabled: true,
        title: 'Admissions Open 2027–28',
        caption: 'Nurturing curiosity, values, and academic excellence from Nursery to Class XII.',
        badge: 'Session 2027–28',
        imageUrl: '',
        linkUrl: '',
        buttonText: '',
        qrMode: 'auto',
        qrSize: 170,
        order: 1
      },
      {
        id: 'adm_photo_2',
        kind: 'photo',
        enabled: true,
        title: 'Smart Classrooms & Modern Labs',
        caption: 'Interactive digital learning, science laboratories, and a vibrant reading library.',
        badge: 'Academics',
        imageUrl: '',
        linkUrl: '',
        buttonText: '',
        qrMode: 'auto',
        qrSize: 170,
        order: 2
      },
      {
        id: 'adm_photo_3',
        kind: 'photo',
        enabled: true,
        title: 'Sports, Yoga & Joyful Campus Life',
        caption: 'Balanced growth through athletics, yoga, music, art, and cultural festivals.',
        badge: 'Campus Life',
        imageUrl: '',
        linkUrl: '',
        buttonText: '',
        qrMode: 'auto',
        qrSize: 170,
        order: 3
      },
      {
        id: 'adm_qr_1',
        kind: 'qr',
        enabled: true,
        title: 'Online Registration 2027–28',
        caption: 'Scan to fill the online admission inquiry & registration form.',
        badge: 'Scan to Register',
        imageUrl: '',
        linkUrl: 'https://davntpcjamthal.edu.in/admissions-2027-28',
        buttonText: 'Open Registration Link',
        qrMode: 'auto',
        qrSize: 170,
        order: 4
      },
      {
        id: 'adm_qr_2',
        kind: 'qr',
        enabled: true,
        title: 'Admission Prospectus & Fee Info',
        caption: 'Scan to view admission guidelines, documents required & key dates.',
        badge: 'Quick Guide',
        imageUrl: '',
        linkUrl: 'https://davntpcjamthal.edu.in/prospectus-2027-28',
        buttonText: 'View Prospectus',
        qrMode: 'auto',
        qrSize: 170,
        order: 5
      }
    ];
  }

  function createDefaultFormSections() {
    return [
      { id: 'sec_mood', type: 'mood', title: '', subtitle: '', visible: true, fields: [] },
      { id: 'sec_student', type: 'student_details', title: '', subtitle: '', visible: true, includeStudentName: true, includeClass: true, includeParentName: true, fields: [] },
      { id: 'sec_questions', type: 'questions', title: '', subtitle: '', visible: true, fields: [] },
      { id: 'sec_feedback', type: 'detailed_feedback', title: '', subtitle: '', visible: true, includeStarterChips: true, includeMainFeedback: true, includeRecommendScale: true, fields: [] }
    ];
  }

  function createDefaultClasses() {
    const names = [
      'Nursery', 'LKG', 'UKG',
      'Class I', 'Class II', 'Class III', 'Class IV', 'Class V',
      'Class VI', 'Class VII', 'Class VIII', 'Class IX', 'Class X',
      'Class XI - Science', 'Class XI - Commerce', 'Class XI - Humanities',
      'Class XII - Science', 'Class XII - Commerce', 'Class XII - Humanities'
    ];
    return names.map((name, i) => ({
      id: 'cls_' + (i + 1),
      name,
      visible: true,
      order: i + 1
    }));
  }

  function createDefaultQuestions() {
    return [
      {
        id: 'q_overall_exp',
        label: 'Overall School Experience',
        type: 'rating',
        helperText: 'How satisfied are you with your child’s overall experience this year?',
        options: [],
        required: true,
        visible: true,
        order: 1
      },
      {
        id: 'q_academic_progress',
        label: 'Academic Progress & Teaching Quality',
        type: 'rating',
        helperText: 'How well is your child progressing academically with teacher support?',
        options: [],
        required: true,
        visible: true,
        order: 2
      },
      {
        id: 'q_happiness_safety',
        label: 'Daily Happiness, Care & Safety',
        type: 'rating',
        helperText: 'How happy, welcomed, and safe does your child feel at school?',
        options: [],
        required: true,
        visible: true,
        order: 3
      },
      {
        id: 'q_communication',
        label: 'Teacher–Parent Communication',
        type: 'radio',
        helperText: 'How timely and helpful are updates from teachers and the school?',
        options: ['Excellent', 'Good', 'Fair', 'Needs Improvement'],
        required: false,
        visible: true,
        order: 4
      },
      {
        id: 'q_homework_load',
        label: 'Homework & Study Load',
        type: 'radio',
        helperText: 'How does the daily homework volume feel for your child?',
        options: ['Too Light', 'Just Right', 'Slightly Heavy', 'Too Heavy'],
        required: false,
        visible: true,
        order: 5
      },
      {
        id: 'q_standout_aspects',
        label: 'What Stands Out Most?',
        type: 'checkbox',
        helperText: 'Select all aspects your family appreciates most.',
        options: ['Caring Teachers', 'Strong Academics', 'Sports & Yoga', 'Arts & Culture', 'Discipline & Values', 'Safe Campus'],
        required: false,
        visible: true,
        order: 6
      },
      {
        id: 'q_facilities',
        label: 'Campus Facilities Satisfaction',
        type: 'select',
        helperText: 'Rate your impression of classrooms, labs, library, and playground.',
        options: ['Outstanding', 'Very Good', 'Satisfactory', 'Could Be Improved', 'Not Sure'],
        required: false,
        visible: true,
        order: 7
      },
      {
        id: 'q_favorite_moment',
        label: 'Favorite Moment or One Suggestion',
        type: 'textarea',
        helperText: 'Optional: share a proud moment your child had or one idea to make school even better.',
        options: [],
        required: false,
        visible: true,
        order: 8
      }
    ];
  }

  function createDefaultAds() {
    return [];
  }

  async function loadDemoStore() {
    try {
      const raw = localStorage.getItem(DEMO_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.settings && Array.isArray(parsed.classes) && Array.isArray(parsed.questions)) {
          // Backfill any newly added default settings keys or admission items smoothly
          parsed.settings = Object.assign(createDefaultSettings(), parsed.settings);
          if (!Array.isArray(parsed.admissionItems) || parsed.admissionItems.length === 0) {
            parsed.admissionItems = createDefaultAdmissionItems();
          }
          if (!Array.isArray(parsed.forms) || parsed.forms.length === 0) {
            parsed.forms = [
              {
                formId: 'default',
                name: 'Parent Feedback Form',
                slug: 'parent-feedback',
                sheetName: 'Responses',
                status: 'open',
                description: 'General parent feedback for DAV NTPC Public School, Jamthal',
                isDefault: true,
                createdAt: new Date().toISOString(),
                questions: createDefaultQuestions(),
                sections: createDefaultFormSections()
              }
            ];
          }
          if (!Array.isArray(parsed.spotlights)) {
            parsed.spotlights = createDefaultSpotlights(parsed.settings, parsed.admissionItems);
          }
          parsed.forms.forEach((f) => {
            if (!Array.isArray(f.sections)) {
              f.sections = f.isDefault ? createDefaultFormSections() : [];
            }
          });
          return parsed;
        }
      }
    } catch (_) {
      // Recreate below
    }

    const store = {
      settings: createDefaultSettings(),
      classes: createDefaultClasses(),
      questions: createDefaultQuestions(),
      ads: createDefaultAds(),
      admissionItems: createDefaultAdmissionItems(),
      spotlights: createDefaultSpotlights(),
      forms: [
        {
          formId: 'default',
          name: 'Parent Feedback Form',
          slug: 'parent-feedback',
          sheetName: 'Responses',
          status: 'open',
          description: 'General parent feedback for DAV NTPC Public School, Jamthal',
          isDefault: true,
          createdAt: new Date().toISOString(),
          questions: createDefaultQuestions(),
          sections: createDefaultFormSections()
        }
      ],
      responses: [],
      admins: [
        {
          adminId: 'admin',
          displayName: 'School Administrator',
          password: 'admin123',
          createdAt: new Date().toISOString(),
          lastLogin: ''
        }
      ]
    };
    saveDemoStore(store);
    return store;
  }

  function saveDemoStore(store) {
    try {
      localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(store));
    } catch (_) {
      throw new Error('Browser storage is full. Please use a smaller image or an image URL.');
    }
  }

  function getDemoSession(token) {
    try {
      const raw = sessionStorage.getItem(DEMO_SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && parsed.token && parsed.token === token) return parsed.admin;
    } catch (_) {
      // ignore
    }
    return null;
  }

  function setDemoSession(token, admin) {
    try {
      if (token && admin) {
        sessionStorage.setItem(DEMO_SESSION_KEY, JSON.stringify({ token, admin }));
      } else {
        sessionStorage.removeItem(DEMO_SESSION_KEY);
      }
    } catch (_) {
      // ignore
    }
  }

  /* --------------------------------------------------------------------------
   * Demo Mode Handler
   * ------------------------------------------------------------------------ */
  async function handleDemoRequest(action, payload) {
    const store = await loadDemoStore();

    if (action === 'ping') {
      return { ok: true, service: 'Demo Mode', version: '1.0.0', timestamp: new Date().toISOString() };
    }

    if (action === 'getPublicConfig') {
      const reqKey = String(payload.formSlug || payload.formId || '').trim().toLowerCase();
      const forms = store.forms || [];
      let activeForm = null;
      if (reqKey) {
        activeForm = forms.find((f) => f.formId.toLowerCase() === reqKey || f.slug.toLowerCase() === reqKey) || null;
      } else {
        activeForm = forms.find((f) => f.isDefault && f.status === 'open') || forms.find((f) => f.status === 'open') || forms[0] || null;
      }
      const activeQuestions = activeForm && Array.isArray(activeForm.questions)
        ? activeForm.questions.filter((q) => q.visible !== false).sort((a, b) => (a.order || 0) - (b.order || 0))
        : [];
      const activeSections = activeForm && Array.isArray(activeForm.sections)
        ? activeForm.sections.filter((s) => s.visible !== false)
        : [];
      return {
        ok: true,
        data: {
          settings: Object.assign({}, store.settings),
          classes: store.classes.filter((c) => c.visible).sort((a, b) => a.order - b.order),
          questions: activeQuestions,
          sections: activeSections,
          ads: store.ads.map((a) => Object.assign({}, a)),
          admissionItems: store.admissionItems.filter((item) => item.enabled !== false).sort((a, b) => a.order - b.order),
          spotlights: (Array.isArray(store.spotlights) ? store.spotlights : []).filter((s) => s.enabled !== false && s.placement !== 'hidden'),
          activeForm: activeForm ? {
            formId: activeForm.formId,
            name: activeForm.name,
            slug: activeForm.slug,
            status: activeForm.status,
            description: activeForm.description,
            isDefault: activeForm.isDefault,
            messages: activeForm.messages || {}
          } : null,
          formNotFound: Boolean(reqKey) && !activeForm,
          openForms: forms.filter((f) => f.status === 'open').map((f) => ({
            formId: f.formId, name: f.name, slug: f.slug, description: f.description, isDefault: f.isDefault
          })),
          demoMode: true
        }
      };
    }

    if (action === 'recordVisit') {
      store.settings.visitorCount = Math.max(0, Number(store.settings.visitorCount) || 0) + 1;
      saveDemoStore(store);
      return { ok: true, data: { visitorCount: store.settings.visitorCount } };
    }

    if (action === 'submitFeedback') {
      const d = payload.data || {};
      const studentName = String(d.studentName || '').trim();
      const className = String(d.className || '').trim();
      const parentName = String(d.parentName || '').trim();
      const feedback = String(d.feedback || '').trim();
      const answersInput = d.answers || {};

      const formsListEarly = store.forms || [];
      const reqEarlyKey = String(d.formId || d.formSlug || '').trim().toLowerCase();
      const targetFormEarly = reqEarlyKey
        ? formsListEarly.find((f) => f.formId.toLowerCase() === reqEarlyKey || f.slug.toLowerCase() === reqEarlyKey)
        : (formsListEarly.find((f) => f.isDefault && f.status === 'open') || formsListEarly.find((f) => f.status === 'open') || formsListEarly[0]);
      if (!targetFormEarly) throw new Error('This feedback form was not found.');
      if (targetFormEarly.status !== 'open') throw new Error('This feedback form is currently closed.');

      const fSections = Array.isArray(targetFormEarly.sections) ? targetFormEarly.sections : [];
      const stuSec = fSections.find((s) => s.visible !== false && s.type === 'student_details');
      const fbSec = fSections.find((s) => s.visible !== false && s.type === 'detailed_feedback');
      const qSecActive = fSections.some((s) => s.visible !== false && s.type === 'questions');

      if (stuSec && stuSec.includeStudentName !== false && !studentName) throw new Error('Please enter the student name.');
      if (stuSec && stuSec.includeClass !== false && !className) throw new Error('Please select a class / grade.');
      if (stuSec && stuSec.includeParentName !== false && !parentName) throw new Error('Please enter the parent or guardian name.');
      if (fbSec && fbSec.includeMainFeedback !== false && feedback.length < 3) throw new Error('Please enter your feedback (at least 3 characters).');

      const visibleQuestions = [];
      if (qSecActive) {
        (Array.isArray(targetFormEarly.questions) ? targetFormEarly.questions : []).forEach((q) => {
          if (q.visible !== false) visibleQuestions.push(q);
        });
      }
      fSections.forEach((sec) => {
        if (sec.visible !== false && sec.type === 'custom' && Array.isArray(sec.fields)) {
          sec.fields.forEach((f) => {
            if (f.visible !== false) visibleQuestions.push(f);
          });
        }
      });
      let ratingSum = 0;
      let ratingCount = 0;
      const answerList = [];
      const answersClean = {};

      for (const q of visibleQuestions) {
        const raw = answersInput[q.id];
        const val = Array.isArray(raw) ? raw.filter(Boolean).join(', ') : String(raw || '').trim();
        if (q.required && !val) throw new Error('Please answer: ' + q.label);
        if (q.type === 'rating' && val) {
          const r = Number(val);
          if (r >= 1 && r <= 5) {
            ratingSum += r;
            ratingCount++;
          }
        }
        answersClean[q.id] = val;
        if (val) answerList.push({ id: q.id, label: q.label, value: val });
      }

      if (answersInput.meta_mood) {
        const mv = String(answersInput.meta_mood).trim();
        answersClean.meta_mood = mv;
        answerList.push({ id: 'meta_mood', label: 'Parent Feeling', value: mv });
      }
      if (answersInput.meta_nps) {
        const nv = String(answersInput.meta_nps).trim();
        answersClean.meta_nps = nv;
        answerList.push({ id: 'meta_nps', label: 'Recommend Score (1-10)', value: nv });
      }

      const avg = ratingCount > 0 ? Math.round((ratingSum / ratingCount) * 100) / 100 : null;
      const now = new Date();
      const dateCode =
        String(now.getFullYear()).slice(-2) +
        String(now.getMonth() + 1).padStart(2, '0') +
        String(now.getDate()).padStart(2, '0');
      const submissionId = 'DAV-' + dateCode + '-' + Math.floor(1000 + Math.random() * 9000);

      const submittedDate = now.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
      const submittedTime = now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' }).toUpperCase() + ' IST';
      answersClean.meta_sub_date = submittedDate;
      answersClean.meta_sub_time = submittedTime;

      const formsList = store.forms || [];
      const reqFKey = String(d.formId || d.formSlug || '').trim().toLowerCase();
      const targetForm = reqFKey
        ? formsList.find((f) => f.formId.toLowerCase() === reqFKey || f.slug.toLowerCase() === reqFKey)
        : (formsList.find((f) => f.isDefault && f.status === 'open') || formsList.find((f) => f.status === 'open') || formsList[0]);
      if (!targetForm) throw new Error('This feedback form was not found.');
      if (targetForm.status !== 'open') throw new Error('This feedback form is currently closed.');

      const demoHeaders = ['Submission ID', 'Submission Date [meta_sub_date]', 'Submission Time (IST) [meta_sub_time]'];
      if (stuSec) {
        if (stuSec.includeStudentName !== false) demoHeaders.push('Student Name');
        if (stuSec.includeClass !== false) demoHeaders.push('Class / Grade');
        if (stuSec.includeParentName !== false) demoHeaders.push('Parent / Guardian Name');
      }
      if (fSections.some((s) => s.visible !== false && s.type === 'mood')) demoHeaders.push('Parent Feeling [meta_mood]');
      let hasRatingDemo = false;
      visibleQuestions.forEach((q) => {
        if (q.type === 'rating') hasRatingDemo = true;
        demoHeaders.push(q.label + ' [' + q.id + ']');
      });
      if (hasRatingDemo) demoHeaders.push('Average Rating');
      if (fbSec) {
        if (fbSec.includeMainFeedback !== false) demoHeaders.push('Main Feedback');
        if (fbSec.includeRecommendScale !== false) demoHeaders.push('Recommend Score (1-10) [meta_nps]');
      }

      const rowCells = {
        'Submission ID': submissionId,
        'Submission Date [meta_sub_date]': submittedDate,
        'Submission Time (IST) [meta_sub_time]': submittedTime
      };
      if (stuSec) {
        if (stuSec.includeStudentName !== false) rowCells['Student Name'] = studentName;
        if (stuSec.includeClass !== false) rowCells['Class / Grade'] = className;
        if (stuSec.includeParentName !== false) rowCells['Parent / Guardian Name'] = parentName;
      }
      if (fSections.some((s) => s.visible !== false && s.type === 'mood')) rowCells['Parent Feeling [meta_mood]'] = answersClean.meta_mood || '';
      visibleQuestions.forEach((q) => { rowCells[q.label + ' [' + q.id + ']'] = answersClean[q.id] || ''; });
      if (hasRatingDemo) rowCells['Average Rating'] = avg === null ? '' : String(avg);
      if (fbSec) {
        if (fbSec.includeMainFeedback !== false) rowCells['Main Feedback'] = feedback;
        if (fbSec.includeRecommendScale !== false) rowCells['Recommend Score (1-10) [meta_nps]'] = answersClean.meta_nps || '';
      }

      store.responses.unshift({
        submissionId,
        formId: targetForm.formId,
        formName: targetForm.name,
        sheetName: targetForm.sheetName,
        submittedAt: now.toISOString(),
        submittedDate,
        submittedTime,
        studentName,
        className,
        parentName,
        feedback,
        averageRating: avg,
        answers: answersClean,
        answerList,
        rowCells,
        sheetHeaders: demoHeaders
      });
      saveDemoStore(store);

      return {
        ok: true,
        data: { submissionId, formId: targetForm.formId, formName: targetForm.name, submittedAt: now.toISOString(), submittedDate, submittedTime, studentName, parentName, className, averageRating: avg }
      };
    }

    if (action === 'adminLogin') {
      const id = String(payload.adminId || '').trim();
      const pw = String(payload.password || '');
      const found = store.admins.find((a) => a.adminId.toLowerCase() === id.toLowerCase());
      if (!found) return { ok: false, error: 'Invalid Admin ID or Password.' };
      if (typeof found.password === 'string') {
        if (found.password !== pw) return { ok: false, error: 'Invalid Admin ID or Password.' };
      } else {
        const computed = await sha256Hex(found.salt + '::' + pw);
        if (computed !== found.passwordHash) return { ok: false, error: 'Invalid Admin ID or Password.' };
      }

      found.lastLogin = new Date().toISOString();
      saveDemoStore(store);
      const token = randomId('demo_tok');
      const adminObj = { adminId: found.adminId, displayName: found.displayName };
      setDemoSession(token, adminObj);
      return { ok: true, data: { token, admin: adminObj, demoMode: true } };
    }

    if (action === 'adminLogout') {
      setDemoSession('', null);
      return { ok: true };
    }

    // Protected Demo Admin Actions
    const session = getDemoSession(payload.token);
    if (!session) {
      return { ok: false, code: 'UNAUTHORIZED', error: 'Your admin session has expired. Please sign in again.' };
    }

    if (action === 'adminVerifySession') {
      return { ok: true, data: { admin: session, demoMode: true } };
    }

    if (action === 'adminGetDashboard') {
      return {
        ok: true,
        data: {
          admin: session,
          settings: Object.assign({}, store.settings),
          classes: store.classes.slice().sort((a, b) => a.order - b.order),
          questions: store.questions.slice().sort((a, b) => a.order - b.order),
          ads: store.ads.map((a) => Object.assign({}, a)),
          admissionItems: store.admissionItems.slice().sort((a, b) => a.order - b.order),
          spotlights: (Array.isArray(store.spotlights) ? store.spotlights : []).slice(),
          forms: (store.forms || []).map((f) => {
            const fResps = store.responses.filter((r) => (r.formId || 'default') === f.formId);
            return Object.assign({}, f, {
              responseCount: fResps.length,
              sheetHeaders: fResps.length > 0 && Array.isArray(fResps[0].sheetHeaders) ? fResps[0].sheetHeaders : []
            });
          }),
          responses: store.responses.slice(),
          admins: store.admins.map((a) => ({
            adminId: a.adminId,
            displayName: a.displayName,
            createdAt: a.createdAt,
            lastLogin: a.lastLogin
          })),
          demoMode: true
        }
      };
    }

    if (action === 'adminSaveSettings') {
      const incoming = payload.settings || {};
      Object.keys(incoming).forEach((k) => {
        if (!k.startsWith('marquee') && !k.startsWith('admissions')) {
          store.settings[k] = k === 'visitorCount' ? Math.max(0, Math.floor(Number(incoming[k]) || 0)) : incoming[k];
        }
      });
      saveDemoStore(store);
      return { ok: true, data: { settings: Object.assign({}, store.settings) } };
    }

    if (action === 'adminSaveMarquee') {
      const m = payload.marquee || {};
      store.settings.marqueeEnabled = Boolean(m.marqueeEnabled);
      store.settings.marqueeMessages = String(m.marqueeMessages || '');
      store.settings.marqueeSpeed = Math.min(60, Math.max(6, Number(m.marqueeSpeed) || 28));
      store.settings.marqueeFontSize = Math.min(22, Math.max(11, Number(m.marqueeFontSize) || 13));
      store.settings.marqueeDirection = m.marqueeDirection === 'right' ? 'right' : 'left';
      store.settings.marqueeBgColor = String(m.marqueeBgColor || '#0a3154');
      store.settings.marqueeTextColor = String(m.marqueeTextColor || '#ffffff');
      store.settings.marqueePauseOnHover = Boolean(m.marqueePauseOnHover);
      saveDemoStore(store);
      return { ok: true, data: { settings: Object.assign({}, store.settings) } };
    }

    if (action === 'adminSaveAds') {
      const list = Array.isArray(payload.ads) ? payload.ads : [];
      store.ads = list
        .filter((item) => item && typeof item === 'object')
        .map((item, idx) => ({
          id: String(item.id || randomId('pop')),
          enabled: Boolean(item.enabled),
          imageUrl: String(item.imageUrl || '').trim(),
          linkUrl: String(item.linkUrl || '').trim(),
          buttonText: String(item.buttonText || '').trim().slice(0, 60),
          title: String(item.title || '').trim().slice(0, 140),
          caption: String(item.caption || '').trim().slice(0, 400),
          badge: String(item.badge || '').trim().slice(0, 60),
          newTab: item.newTab !== false,
          order: idx + 1
        }));
      saveDemoStore(store);
      return { ok: true, data: { ads: store.ads.slice() } };
    }

    if (action === 'adminSaveSpotlights') {
      const h = payload.headerSettings || {};
      if (Object.prototype.hasOwnProperty.call(h, 'admissionsShowHeaderBtn')) {
        store.settings.admissionsShowHeaderBtn = Boolean(h.admissionsShowHeaderBtn);
      }
      if (Object.prototype.hasOwnProperty.call(h, 'admissionsHeaderBtnLabel')) {
        store.settings.admissionsHeaderBtnLabel = String(h.admissionsHeaderBtnLabel || '');
      }
      store.spotlights = Array.isArray(payload.spotlights) ? payload.spotlights : [];
      saveDemoStore(store);
      return {
        ok: true,
        data: {
          spotlights: store.spotlights.slice(),
          settings: Object.assign({}, store.settings)
        }
      };
    }

    if (action === 'adminSaveAdmissions') {
      const incoming = payload.admissions || {};
      const s = incoming.settings || {};
      const placementRaw = String(s.admissionsPlacement || 'below-hero').toLowerCase().trim();
      store.settings.admissionsEnabled = Boolean(s.admissionsEnabled);
      store.settings.admissionsPlacement = ['below-hero', 'above-footer', 'hidden'].includes(placementRaw) ? placementRaw : 'below-hero';
      store.settings.admissionsHeaderBtnLabel = String(s.admissionsHeaderBtnLabel || 'Admissions 2027–28');
      store.settings.admissionsShowHeaderBtn = Boolean(s.admissionsShowHeaderBtn);
      store.settings.admissionsBadge = String(s.admissionsBadge || '');
      store.settings.admissionsTeaserTitle = String(s.admissionsTeaserTitle || '');
      store.settings.admissionsTeaserSub = String(s.admissionsTeaserSub || '');
      store.settings.admissionsTeaserViewLabel = String(s.admissionsTeaserViewLabel || 'View');
      store.settings.admissionsTeaserHideLabel = String(s.admissionsTeaserHideLabel || 'Hide');
      store.settings.admissionsDefaultExpanded = Boolean(s.admissionsDefaultExpanded);
      store.settings.admissionsTitle = String(s.admissionsTitle || '');
      store.settings.admissionsSubtitle = String(s.admissionsSubtitle || '');
      store.settings.admissionsHighlights = String(s.admissionsHighlights || '');
      store.settings.admissionsDatesLabel = String(s.admissionsDatesLabel || '');
      store.settings.admissionsHelpline = String(s.admissionsHelpline || '');
      store.settings.admissionsCtaText = String(s.admissionsCtaText || '');
      store.settings.admissionsCtaUrl = String(s.admissionsCtaUrl || '');
      store.settings.admissionsAutoPlay = Boolean(s.admissionsAutoPlay);
      store.settings.admissionsQrSectionTitle = String(s.admissionsQrSectionTitle || '');
      store.settings.admissionsQrSectionSub = String(s.admissionsQrSectionSub || '');

      const rawItems = Array.isArray(incoming.items) ? incoming.items : [];
      store.admissionItems = rawItems.map((item, idx) => ({
        id: item.id || randomId('adm_' + (item.kind === 'qr' ? 'qr' : 'photo')),
        kind: item.kind === 'qr' ? 'qr' : 'photo',
        enabled: item.enabled !== false,
        title: String(item.title || '').trim(),
        caption: String(item.caption || '').trim(),
        badge: String(item.badge || '').trim(),
        imageUrl: String(item.imageUrl || '').trim(),
        linkUrl: String(item.linkUrl || '').trim(),
        buttonText: String(item.buttonText || '').trim(),
        qrMode: item.qrMode === 'upload' ? 'upload' : 'auto',
        qrSize: Math.min(280, Math.max(110, Number(item.qrSize) || 170)),
        order: idx + 1
      }));
      saveDemoStore(store);
      return {
        ok: true,
        data: {
          settings: Object.assign({}, store.settings),
          admissionItems: store.admissionItems.slice()
        }
      };
    }

    if (action === 'adminSaveClasses') {
      const list = Array.isArray(payload.classes) ? payload.classes : [];
      store.classes = list
        .filter((c) => c && String(c.name || '').trim())
        .map((c, idx) => ({
          id: c.id || randomId('cls'),
          name: String(c.name).trim(),
          visible: c.visible !== false,
          order: idx + 1
        }));
      saveDemoStore(store);
      return { ok: true, data: { classes: store.classes.slice() } };
    }

    if (action === 'adminSaveQuestions') {
      const list = Array.isArray(payload.questions) ? payload.questions : [];
      store.questions = list
        .filter((q) => q && String(q.label || '').trim())
        .map((q, idx) => ({
          id: q.id || randomId('q'),
          label: String(q.label).trim(),
          type: q.type || 'text',
          helperText: String(q.helperText || '').trim(),
          options: Array.isArray(q.options)
            ? q.options.map((o) => String(o).trim()).filter(Boolean)
            : [],
          required: Boolean(q.required),
          visible: q.visible !== false,
          order: idx + 1
        }));
      saveDemoStore(store);
      return { ok: true, data: { questions: store.questions.slice() } };
    }

    if (action === 'adminDeleteResponse') {
      const targetId = String(payload.submissionId || '');
      const before = store.responses.length;
      store.responses = store.responses.filter((r) => r.submissionId !== targetId);
      if (store.responses.length === before) throw new Error('Submission not found.');
      saveDemoStore(store);
      return { ok: true, data: { deleted: targetId } };
    }

    if (action === 'adminDeleteResponsesBulk') {
      const ids = Array.isArray(payload.submissionIds) ? payload.submissionIds.map((x) => String(x || '').trim()).filter(Boolean) : [];
      const set = new Set(ids);
      const deletedIds = store.responses.filter((r) => set.has(r.submissionId)).map((r) => r.submissionId);
      store.responses = store.responses.filter((r) => !set.has(r.submissionId));
      saveDemoStore(store);
      return { ok: true, data: { deletedIds, deletedCount: deletedIds.length } };
    }

    if (action === 'adminCreateForm') {
      const d = payload.data || {};
      const name = String(d.name || '').trim().slice(0, 90);
      if (!name) return { ok: false, error: 'Please enter a form name.' };
      const description = String(d.description || '').trim().slice(0, 260);
      const status = d.status === 'closed' ? 'closed' : 'open';
      const slugBase = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'form';
      let slug = slugBase;
      let sIdx = 2;
      while ((store.forms || []).some((f) => f.slug.toLowerCase() === slug.toLowerCase())) {
        slug = slugBase + '-' + sIdx++;
      }
      const created = {
        formId: randomId('frm'),
        name,
        slug,
        sheetName: name.replace(/[\\\/\?\*\[\]\:]/g, ' ').trim().slice(0, 95),
        status,
        description,
        isDefault: false,
        createdAt: new Date().toISOString(),
        questions: [],
        sections: [],
        messages: {
          submitButtonText: String(d.submitButtonText || (d.messages && d.messages.submitButtonText) || '').trim(),
          thankYouTitle: String(d.thankYouTitle || (d.messages && d.messages.thankYouTitle) || '').trim(),
          thankYouMessage: String(d.thankYouMessage || (d.messages && d.messages.thankYouMessage) || '').trim(),
          thankYouEyebrow: String((d.messages && d.messages.thankYouEyebrow) || '').trim(),
          submitNote: String((d.messages && d.messages.submitNote) || '').trim(),
          smileText: String((d.messages && d.messages.smileText) || '').trim()
        },
        responseCount: 0
      };
      store.forms.push(created);
      saveDemoStore(store);
      return {
        ok: true,
        data: {
          created,
          forms: store.forms.map((f) => Object.assign({}, f, {
            responseCount: store.responses.filter((r) => (r.formId || 'default') === f.formId).length
          }))
        }
      };
    }

    if (action === 'adminUpdateForm') {
      const d = payload.data || {};
      const target = (store.forms || []).find((f) => f.formId === d.formId);
      if (!target) return { ok: false, error: 'Form not found.' };
      const newName = String(d.name || '').trim().slice(0, 90);
      if (!newName) return { ok: false, error: 'Form name is required.' };
      target.name = newName;
      if (d.renameSheet !== false && !target.isDefault) {
        target.sheetName = newName.replace(/[\\\/\?\*\[\]\:]/g, ' ').trim().slice(0, 95);
      }
      target.description = String(d.description || '').trim().slice(0, 260);
      saveDemoStore(store);
      return {
        ok: true,
        data: {
          forms: store.forms.map((f) => Object.assign({}, f, {
            responseCount: store.responses.filter((r) => (r.formId || 'default') === f.formId).length
          }))
        }
      };
    }

    if (action === 'adminSetFormStatus') {
      const target = (store.forms || []).find((f) => f.formId === payload.formId);
      if (!target) return { ok: false, error: 'Form not found.' };
      target.status = payload.status === 'closed' ? 'closed' : 'open';
      saveDemoStore(store);
      return {
        ok: true,
        data: {
          forms: store.forms.map((f) => Object.assign({}, f, {
            responseCount: store.responses.filter((r) => (r.formId || 'default') === f.formId).length
          }))
        }
      };
    }

    if (action === 'adminSaveFormQuestions') {
      const target = (store.forms || []).find((f) => f.formId === payload.formId);
      if (!target) return { ok: false, error: 'Form not found.' };
      const list = Array.isArray(payload.questions) ? payload.questions : [];
      target.questions = list
        .filter((q) => q && String(q.label || '').trim())
        .map((q, idx) => ({
          id: q.id || randomId('q'),
          label: String(q.label).trim(),
          type: q.type || 'text',
          helperText: String(q.helperText || '').trim(),
          options: Array.isArray(q.options) ? q.options.map((o) => String(o).trim()).filter(Boolean) : [],
          required: Boolean(q.required),
          visible: q.visible !== false,
          order: idx + 1
        }));
      saveDemoStore(store);
      return {
        ok: true,
        data: {
          formId: target.formId,
          questions: target.questions.slice(),
          forms: store.forms.map((f) => Object.assign({}, f, {
            responseCount: store.responses.filter((r) => (r.formId || 'default') === f.formId).length
          }))
        }
      };
    }

    if (action === 'adminSaveFormStructure') {
      const target = (store.forms || []).find((f) => f.formId === payload.formId);
      if (!target) return { ok: false, error: 'Form not found.' };
      const secs = Array.isArray(payload.sections) ? payload.sections : [];
      const qs = Array.isArray(payload.questions) ? payload.questions : [];
      target.sections = secs.map((s) => Object.assign({}, s, {
        fields: s.type === 'custom' && Array.isArray(s.fields)
          ? s.fields.filter((f) => f && String(f.label || '').trim()).map((f, idx) => Object.assign({}, f, { id: f.id || randomId('f'), order: idx + 1 }))
          : []
      }));
      target.questions = qs
        .filter((q) => q && String(q.label || '').trim())
        .map((q, idx) => Object.assign({}, q, { id: q.id || randomId('q'), order: idx + 1 }));
      if (payload.messages && typeof payload.messages === 'object') {
        target.messages = Object.assign({}, payload.messages);
      }
      saveDemoStore(store);
      return {
        ok: true,
        data: {
          formId: target.formId,
          sections: target.sections,
          questions: target.questions,
          messages: target.messages || {},
          forms: store.forms.map((f) => Object.assign({}, f, {
            responseCount: store.responses.filter((r) => (r.formId || 'default') === f.formId).length
          }))
        }
      };
    }

    if (action === 'adminDeleteForm') {
      const target = (store.forms || []).find((f) => f.formId === payload.formId);
      if (!target) return { ok: false, error: 'Form not found.' };
      if (target.isDefault) return { ok: false, error: 'The default form cannot be deleted (you can close or rename it).' };
      store.forms = store.forms.filter((f) => f.formId !== target.formId);
      if (payload.deleteSheet) {
        store.responses = store.responses.filter((r) => r.formId !== target.formId);
      }
      saveDemoStore(store);
      return {
        ok: true,
        data: {
          forms: store.forms.map((f) => Object.assign({}, f, {
            responseCount: store.responses.filter((r) => (r.formId || 'default') === f.formId).length
          }))
        }
      };
    }

    if (action === 'adminUpdateSelf') {
      const d = payload.data || {};
      const newId = String(d.newAdminId || session.adminId).trim();
      const displayName = String(d.displayName || session.displayName).trim();
      const currentPassword = String(d.currentPassword || '');
      const newPassword = String(d.newPassword || '');

      if (!/^[a-zA-Z0-9._-]{3,40}$/.test(newId)) {
        return { ok: false, error: 'Admin ID must be 3–40 characters (letters, numbers, dot, underscore, hyphen).' };
      }
      const me = store.admins.find((a) => a.adminId.toLowerCase() === session.adminId.toLowerCase());
      if (!me) return { ok: false, error: 'Current account not found.' };
      const dup = store.admins.find(
        (a) => a !== me && a.adminId.toLowerCase() === newId.toLowerCase()
      );
      if (dup) return { ok: false, error: 'That Admin ID is already taken.' };
      const curOk = typeof me.password === 'string'
        ? (currentPassword === me.password)
        : ((await sha256Hex(me.salt + '::' + currentPassword)) === me.passwordHash);
      if (!curOk) return { ok: false, error: 'Current password is incorrect.' };
      if (newPassword && newPassword.length < 6) {
        return { ok: false, error: 'New password must be at least 6 characters.' };
      }

      me.adminId = newId;
      me.displayName = displayName || newId;
      if (newPassword) {
        me.password = newPassword;
        delete me.passwordHash;
        delete me.salt;
      }
      saveDemoStore(store);
      const updatedAdmin = { adminId: me.adminId, displayName: me.displayName };
      const newToken = randomId('demo_tok');
      setDemoSession(newToken, updatedAdmin);
      return {
        ok: true,
        data: {
          token: newToken,
          admin: updatedAdmin,
          admins: store.admins.map((a) => ({
            adminId: a.adminId,
            displayName: a.displayName,
            createdAt: a.createdAt,
            lastLogin: a.lastLogin
          }))
        }
      };
    }

    if (action === 'adminAddAccount') {
      const d = payload.data || {};
      const id = String(d.adminId || '').trim();
      const displayName = String(d.displayName || id).trim();
      const pw = String(d.password || '');
      if (!/^[a-zA-Z0-9._-]{3,40}$/.test(id)) {
        return { ok: false, error: 'Admin ID must be 3–40 characters (letters, numbers, dot, underscore, hyphen).' };
      }
      if (pw.length < 6) return { ok: false, error: 'Password must be at least 6 characters.' };
      if (store.admins.some((a) => a.adminId.toLowerCase() === id.toLowerCase())) {
        return { ok: false, error: 'An admin account with this ID already exists.' };
      }
      store.admins.push({
        adminId: id,
        displayName,
        password: pw,
        createdAt: new Date().toISOString(),
        lastLogin: ''
      });
      saveDemoStore(store);
      return {
        ok: true,
        data: {
          admins: store.admins.map((a) => ({
            adminId: a.adminId,
            displayName: a.displayName,
            createdAt: a.createdAt,
            lastLogin: a.lastLogin
          }))
        }
      };
    }

    if (action === 'adminDeleteAccount') {
      const target = String(payload.adminId || '').trim();
      if (target.toLowerCase() === session.adminId.toLowerCase()) {
        return { ok: false, error: 'You cannot delete the account you are currently signed in with.' };
      }
      if (store.admins.length <= 1) {
        return { ok: false, error: 'At least one admin account must remain.' };
      }
      store.admins = store.admins.filter((a) => a.adminId.toLowerCase() !== target.toLowerCase());
      saveDemoStore(store);
      return {
        ok: true,
        data: {
          admins: store.admins.map((a) => ({
            adminId: a.adminId,
            displayName: a.displayName,
            createdAt: a.createdAt,
            lastLogin: a.lastLogin
          }))
        }
      };
    }

    if (action === 'adminResetAccountPassword') {
      const target = String(payload.adminId || '').trim();
      const pw = String(payload.newPassword || '');
      if (pw.length < 6) return { ok: false, error: 'New password must be at least 6 characters.' };
      const acc = store.admins.find((a) => a.adminId.toLowerCase() === target.toLowerCase());
      if (!acc) return { ok: false, error: 'Admin account not found.' };
      acc.password = pw;
      delete acc.passwordHash;
      delete acc.salt;
      saveDemoStore(store);
      return {
        ok: true,
        data: {
          admins: store.admins.map((a) => ({
            adminId: a.adminId,
            displayName: a.displayName,
            createdAt: a.createdAt,
            lastLogin: a.lastLogin
          }))
        }
      };
    }

    return { ok: false, error: 'Unknown action: ' + action };
  }

  /* --------------------------------------------------------------------------
   * Core Transport (CORS Simple POST using text/plain;charset=utf-8)
   * ------------------------------------------------------------------------ */
  async function request(action, bodyData = {}, options = {}) {
    const token = options.skipToken ? '' : getStoredToken();
    const payload = Object.assign({ action }, bodyData);
    if (token) payload.token = token;

    if (isDemoMode()) {
      // Tiny simulated latency so transitions & loading states feel crisp
      await new Promise((res) => setTimeout(res, 120));
      return handleDemoRequest(action, payload);
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), options.timeoutMs || REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch(API_URL, {
        method: 'POST',
        headers: {
          // Simple CORS header avoids OPTIONS preflight failure on Apps Script
          'Content-Type': 'text/plain;charset=utf-8'
        },
        body: JSON.stringify(payload),
        redirect: 'follow',
        signal: controller.signal
      });

      const text = await response.text();
      const trimmed = text.trim();

      if (!response.ok) {
        throw new Error(
          'Server responded with HTTP ' + response.status + '. Please verify your Google Apps Script Web App deployment.'
        );
      }

      // Detect HTML response (e.g., Google login page, wrong deployment URL, or script error page)
      if (/^<!doctype\s+html|^<html/i.test(trimmed) || trimmed.includes('accounts.google.com/ServiceLogin')) {
        throw new Error(
          'Received an HTML page instead of JSON from Google Apps Script. Make sure the Web App is deployed with "Execute as: Me" and "Who has access: Anyone", and that API_URL ends with /exec.'
        );
      }

      let parsed;
      try {
        parsed = JSON.parse(trimmed);
      } catch (_) {
        throw new Error(
          'Invalid JSON returned from backend. Verify Code.gs is deployed as a Web App and check your latest deployment version.'
        );
      }

      if (parsed && parsed.code === 'UNAUTHORIZED') {
        setStoredToken('');
      }
      return parsed;
    } catch (err) {
      if (err && err.name === 'AbortError') {
        throw new Error('Request timed out. Please check your internet connection and try again.');
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }

  /* --------------------------------------------------------------------------
   * Exposed Public Interface
   * ------------------------------------------------------------------------ */
  global.FeedbackAPI = {
    API_URL,
    isDemoMode,
    getToken: getStoredToken,
    setToken: setStoredToken,
    normalizeImageUrl,
    buildQrImageUrl,

    ping: () => request('ping', {}, { skipToken: true }),
    getPublicConfig: (formKey) => request('getPublicConfig', formKey ? { formSlug: formKey } : {}, { skipToken: true }),
    recordVisit: () => request('recordVisit', {}, { skipToken: true }),
    submitFeedback: (data) => request('submitFeedback', { data }, { skipToken: true }),

    adminLogin: async (adminId, password) => {
      const res = await request('adminLogin', { adminId, password }, { skipToken: true });
      if (res && res.ok && res.data && res.data.token) {
        setStoredToken(res.data.token);
      }
      return res;
    },
    adminLogout: async () => {
      try {
        await request('adminLogout', {});
      } finally {
        setStoredToken('');
      }
    },
    adminVerifySession: () => request('adminVerifySession', {}),
    adminGetDashboard: () => request('adminGetDashboard', {}),
    adminSaveSettings: (settings) => request('adminSaveSettings', { settings }),
    adminSaveMarquee: (marquee) => request('adminSaveMarquee', { marquee }),
    adminSaveAds: (ads) => request('adminSaveAds', { ads }),
    adminSaveAdmissions: (admissions) => request('adminSaveAdmissions', { admissions }),
    adminSaveSpotlights: (spotlights, headerSettings) => request('adminSaveSpotlights', { spotlights, headerSettings }),
    adminSaveClasses: (classes) => request('adminSaveClasses', { classes }),
    adminSaveQuestions: (questions) => request('adminSaveQuestions', { questions }),
    adminDeleteResponse: (submissionId, formId) => request('adminDeleteResponse', { submissionId, formId }),
    adminDeleteResponsesBulk: (submissionIds, formId) => request('adminDeleteResponsesBulk', { submissionIds, formId }),
    adminCreateForm: (data) => request('adminCreateForm', { data }),
    adminUpdateForm: (data) => request('adminUpdateForm', { data }),
    adminSetFormStatus: (formId, status) => request('adminSetFormStatus', { formId, status }),
    adminSaveFormQuestions: (formId, questions) => request('adminSaveFormQuestions', { formId, questions }),
    adminSaveFormStructure: (formId, sections, questions, messages) => request('adminSaveFormStructure', { formId, sections, questions, messages }),
    adminDeleteForm: (formId, deleteSheet) => request('adminDeleteForm', { formId, deleteSheet }),
    adminUpdateSelf: async (data) => {
      const res = await request('adminUpdateSelf', { data });
      if (res && res.ok && res.data && res.data.token) {
        setStoredToken(res.data.token);
      }
      return res;
    },
    adminAddAccount: (data) => request('adminAddAccount', { data }),
    adminDeleteAccount: (adminId) => request('adminDeleteAccount', { adminId }),
    adminResetAccountPassword: (adminId, newPassword) =>
      request('adminResetAccountPassword', { adminId, newPassword })
  };
})(window);
