/**
 * ============================================================================
 * DAV NTPC Public School, Jamthal — Bilingual Dictionary (English <-> Hindi)
 * Complete 100% live translation for the Parent Feedback Portal,
 * Admissions 2027-28 Showcase, QR Codes, Validation, Modals & Footer.
 *
 * Canonical English values are preserved in form submissions so Google Sheets
 * columns, Admin filters, and charts stay 100% unified across both languages.
 * ============================================================================
 */

(function (global) {
  'use strict';

  const LANG_STORAGE_KEY = 'dav_ntpc_lang_v1';

  const HI_SETTINGS = {
    schoolName: 'डी.ए.वी. एन.टी.पी.सी. पब्लिक स्कूल, जमथल',
    schoolTagline: 'ज्ञान का प्रकाश • चरित्र निर्माण • उज्ज्वल भविष्य',
    headerAdminBtnLabel: 'एडमिन',
    heroEyebrow: 'अभिभावक सहभागिता पोर्टल',
    heroTitle: 'अपने विचार साझा करें, बच्चे का भविष्य संवारें',
    heroSubtitle:
      'आपका बहुमूल्य फ़ीडबैक हमें यह समझने में मदद करता है कि क्या बेहतर हो रहा है और हम शिक्षा, देखभाल व परिसर जीवन को और बेहतर कैसे बना सकते हैं।',
    trustBadge1: '~2 मिनट',
    trustBadge2: 'सुरक्षित एवं गोपनीय',
    trustBadge3: 'उज्ज्वल भविष्य की ओर',
    section1Title: 'विद्यार्थी एवं अभिभावक विवरण',
    section1Subtitle: 'कृपया बताएं कि यह फ़ीडबैक किस विद्यार्थी के संबंध में है।',
    studentNameLabel: 'विद्यार्थी का नाम',
    studentNamePlaceholder: 'विद्यार्थी का पूरा नाम दर्ज करें',
    classLabel: 'कक्षा / वर्ग',
    classPlaceholder: 'कक्षा चुनें',
    parentNameLabel: 'अभिभावक / संरक्षक का नाम',
    parentNamePlaceholder: 'अभिभावक या संरक्षक का नाम दर्ज करें',
    section2Title: 'त्वरित अनुभव मूल्यांकन',
    section2Subtitle: 'इस सत्र के अनुभव को साझा करने के लिए स्टार या विकल्प चुनें।',
    section3Title: 'आपका विस्तृत फ़ीडबैक',
    section3Subtitle: 'त्वरित संकेत चुनें या अपने शब्दों में स्पष्ट रूप से लिखें।',
    starterLabel: 'त्वरित संकेत — जोड़ने के लिए दबाएं:',
    starterChips:
      'उत्कृष्ट शिक्षण सहयोग|अभिभावकों से स्पष्ट संवाद|मेरा बच्चा खुशी से स्कूल जाता है|गृहकार्य संतुलित है|गतिविधियों के लिए सुझाव|परिवहन एवं सुरक्षा संबंधी नोट',
    feedbackLabel: 'मुख्य फ़ीडबैक',
    feedbackPlaceholder:
      'अपनी सराहना, सुझाव, शिक्षक के प्रति आभार या कोई भी सुधार का बिंदु यहाँ लिखें...',
    submitButtonText: 'फ़ीडबैक जमा करें',
    clearFormBtnText: 'फ़ॉर्म साफ़ करें',
    submitNote: 'आपका फ़ीडबैक विद्यालय नेतृत्व की समीक्षा हेतु सुरक्षित रूप से दर्ज किया जाता है।',
    progressLabelStart: 'चलिए शुरुआत करें',
    progressLabelGreat: 'बढ़िया शुरुआत!',
    progressLabelHalf: 'आधा रास्ता पूरा!',
    progressLabelAlmost: 'बस पूरा होने वाला है!',
    progressLabelReady: 'जमा करने के लिए तैयार! 🎉',
    ratingPromptLabel: 'रेट करने के लिए स्टार दबाएं',
    ratingLabel1: 'ध्यान आवश्यक',
    ratingLabel2: 'सामान्य',
    ratingLabel3: 'अच्छा',
    ratingLabel4: 'बहुत अच्छा',
    ratingLabel5: 'उत्कृष्ट!',
    showMoodCheck: true,
    moodCheckTitle: 'इस सत्र में विद्यालय के बारे में आप कैसा महसूस कर रहे हैं?',
    moodCheckSubtitle: 'एक सेकंड में शुरुआत करने के लिए इमोजी चुनें।',
    recommendScaleTitle: 'आप इस विद्यालय की अनुशंसा अन्य परिवारों से कितनी संभावना से करेंगे?',
    recommendScaleSubtitle: '1 (कम संभावना) से 10 (अत्यधिक संभावना) तक स्कोर चुनें।',
    recommendLowLabel: 'कम संभावना',
    recommendHighLabel: 'अत्यधिक संभावना',
    liveSummaryTitle: 'आपके फ़ीडबैक की झलक',
    thankYouEyebrow: 'फ़ीडबैक प्राप्त हुआ',
    thankYouTitle: 'फ़ीडबैक साझा करने के लिए धन्यवाद!',
    thankYouMessage:
      'आपकी आवाज़ डी.ए.वी. एन.टी.पी.सी. पब्लिक स्कूल, जमथल को और अधिक खुशहाल, मजबूत व उज्ज्वल बनाने में प्रत्यक्ष योगदान देती है।',
    thankYouRefLabel: 'संदर्भ संख्या (Reference ID)',
    thankYouAnotherBtn: 'एक और फ़ीडबैक भेजें',
    footerDescription:
      'समग्र शिक्षा, उत्कृष्ट संस्कार तथा शिक्षकों, विद्यार्थियों एवं अभिभावकों के बीच आत्मीय साझेदारी के लिए प्रतिबद्ध।',
    footerCol2Title: 'त्वरित लिंक',
    footerCol3Title: 'संपर्क एवं परिसर',
    footerFeedbackLinkLabel: 'अभिभावक फ़ीडबैक फ़ॉर्म',
    footerWebsiteLabel: 'आधिकारिक विद्यालय वेबसाइट',
    footerAdminLinkLabel: 'एडमिन पोर्टल',
    footerBottomAdminLabel: 'एडमिन लॉगिन',
    footerAddress: 'डी.ए.वी. एन.टी.पी.सी. पब्लिक स्कूल, जमथल, बिलासपुर, हिमाचल प्रदेश',
    footerCopyright: '© 2026 डी.ए.वी. एन.टी.पी.सी. पब्लिक स्कूल, जमथल। सर्वाधिकार सुरक्षित।',
    visitorCounterLabel: 'पोर्टल दर्शक',
    marqueeMessages:
      'अभिभावक फ़ीडबैक पोर्टल में आपका स्वागत है — डी.ए.वी. एन.टी.पी.सी. पब्लिक स्कूल, जमथल|आपका प्रत्येक सुझाव हमें एक बेहतर एवं खुशहाल शिक्षण वातावरण बनाने में मदद करता है|पीटीएम एवं सत्र संबंधी सुझावों की साप्ताहिक समीक्षा विद्यालय नेतृत्व द्वारा की जाती है|आपके बच्चे के उज्ज्वल भविष्य की साझेदारी के लिए धन्यवाद!',
    admissionsHeaderBtnLabel: 'प्रवेश 2027–28',
    admissionsBadge: 'प्रवेश प्रारंभ • सत्र 2027–28',
    admissionsTitle: 'सत्र 2027–28 के लिए प्रवेश प्रारंभ',
    admissionsSubtitle:
      'स्मार्ट क्लासरूम, अनुभवी शिक्षकों, मजबूत शिक्षा एवं समग्र सह-पाठ्यचर्या गतिविधियों से युक्त संस्कारमय परिसर में अपने बच्चे का नामांकन कराएं।',
    admissionsHighlights:
      'नर्सरी से कक्षा XII|स्मार्ट क्लासरूम एवं लैब|सुरक्षित परिसर एवं परिवहन|खेल, योग एवं कला',
    admissionsDatesLabel: 'पंजीकरण प्रारंभ — सीमित सीटें उपलब्ध',
    admissionsHelpline: 'प्रवेश डेस्क: +91 1978 260 000 (सोम–शनि, प्रातः 9 – दोपहर 2)',
    admissionsCtaText: 'ऑनलाइन पंजीकरण शुरू करें',
    admissionsQrSectionTitle: 'त्वरित ऑनलाइन पंजीकरण हेतु QR कोड स्कैन करें',
    admissionsQrSectionSub: 'नीचे किसी भी QR कोड को अपने मोबाइल कैमरे से स्कैन करें या बड़ा करके देखें।'
  };

  const HI_QUESTIONS = {
    q_overall_exp: {
      label: 'समग्र विद्यालय अनुभव',
      helperText: 'इस वर्ष अपने बच्चे के समग्र विद्यालय अनुभव से आप कितने संतुष्ट हैं?'
    },
    q_overall_rating: {
      label: 'आप अपने बच्चे के समग्र विद्यालय अनुभव से कितने संतुष्ट हैं?',
      helperText: ''
    },
    q_academic_progress: {
      label: 'शैक्षणिक प्रगति एवं शिक्षण गुणवत्ता',
      helperText: 'शिक्षकों के सहयोग से आपका बच्चा शैक्षणिक रूप से कैसी प्रगति कर रहा है?'
    },
    q_happiness_safety: {
      label: 'दैनिक खुशी, देखभाल एवं सुरक्षा',
      helperText: 'आपका बच्चा विद्यालय में कितना खुश, सम्मानित और सुरक्षित महसूस करता है?'
    },
    q_child_happiness: {
      label: 'आपका बच्चा प्रतिदिन विद्यालय आते समय कितना खुश, सुरक्षित और आत्मविश्वासी महसूस करता है?',
      helperText: ''
    },
    q_communication: {
      label: 'शिक्षक–अभिभावक संवाद',
      helperText: 'शिक्षकों और विद्यालय से मिलने वाली जानकारी कितनी समयबद्ध व उपयोगी है?'
    },
    q_homework_load: {
      label: 'गृहकार्य एवं अध्ययन का भार',
      helperText: 'आपके बच्चे के लिए दैनिक गृहकार्य की मात्रा कैसी लगती है?'
    },
    q_standout_aspects: {
      label: 'आपको सबसे अच्छा क्या लगता है?',
      helperText: 'वे सभी पहलू चुनें जिनकी आपका परिवार सबसे अधिक सराहना करता है।'
    },
    q_impressed_areas: {
      label: 'आपके बच्चे के विद्यालय अनुभव के किन पहलुओं ने आपको सबसे अधिक प्रभावित किया है?',
      helperText: ''
    },
    q_facilities: {
      label: 'परिसर सुविधाओं से संतुष्टि',
      helperText: 'कक्षाओं, प्रयोगशालाओं, पुस्तकालय और खेल के मैदान के बारे में अपनी राय चुनें।'
    },
    q_favorite_moment: {
      label: 'पसंदीदा पल या कोई सुझाव',
      helperText: 'वैकल्पिक: अपने बच्चे का कोई गर्वित पल या विद्यालय को बेहतर बनाने का एक सुझाव साझा करें।'
    },
    q_child_favorite: {
      label: 'आपके बच्चे को विद्यालय की कौन सी बात सबसे अधिक पसंद है, या हमारे लिए कोई सुझाव?',
      helperText: ''
    }
  };

  const HI_OPTIONS = {
    // Communication
    'Excellent': 'उत्कृष्ट',
    'Good': 'अच्छा',
    'Fair': 'संतोषजनक',
    'Needs Improvement': 'सुधार की आवश्यकता',
    // Homework
    'Too Light': 'बहुत कम',
    'Just Right': 'बिल्कुल सही',
    'Slightly Heavy': 'थोड़ा अधिक',
    'Too Heavy': 'बहुत अधिक',
    // Standout aspects (new + legacy labels)
    'Caring Teachers': 'संवेदनशील शिक्षक',
    'Strong Academics': 'मजबूत शिक्षा',
    'Teaching Quality': 'शिक्षण गुणवत्ता',
    'Sports & Yoga': 'खेल एवं योग',
    'Sports & Games': 'खेलकूद',
    'Arts & Culture': 'कला एवं संस्कृति',
    'Arts, Music & Clubs': 'कला, संगीत एवं क्लब',
    'Discipline & Values': 'अनुशासन एवं संस्कार',
    'Values & Discipline': 'संस्कार एवं अनुशासन',
    'Safe Campus': 'सुरक्षित परिसर',
    'Safety & Cleanliness': 'सुरक्षा एवं स्वच्छता',
    'Individual Attention': 'व्यक्तिगत ध्यान',
    // Facilities
    'Outstanding': 'उत्कृष्ट',
    'Very Good': 'बहुत अच्छा',
    'Satisfactory': 'संतोषजनक',
    'Could Be Improved': 'सुधार संभव',
    'Not Sure': 'निश्चित नहीं'
  };

  const HI_MOODS = {
    'Delighted 🤩': { short: 'अत्यंत प्रसन्न', reply: 'शानदार! यह जानकर हमें बेहद खुशी हुई कि आपका परिवार प्रसन्न है।' },
    'Happy 😊': { short: 'खुश', reply: 'धन्यवाद! आपकी सकारात्मकता हमारे विद्यालय परिवार को ऊर्जा देती है।' },
    'Satisfied 🙂': { short: 'संतुष्ट', reply: 'अच्छा लगा — बताएं कि इसे और बेहतर कैसे बना सकते हैं!' },
    'Neutral 😐': { short: 'सामान्य', reply: 'आपकी ईमानदारी के लिए आभार। हमें बताएं कि हम क्या बेहतर करें।' },
    'Concerned 😔': { short: 'चिंतित', reply: 'आवाज़ उठाने के लिए धन्यवाद। प्रत्येक चिंता की नेतृत्व द्वारा गंभीर समीक्षा होती है।' }
  };

  const EN_MOODS = {
    'Delighted 🤩': { short: 'Delighted', reply: 'Wonderful! We love hearing what makes your family proud.' },
    'Happy 😊': { short: 'Happy', reply: 'Thank you! Your positive energy brightens our school community.' },
    'Satisfied 🙂': { short: 'Satisfied', reply: 'Great to know — tell us what would make it even better!' },
    'Neutral 😐': { short: 'Neutral', reply: 'We appreciate your honesty. Share how we can serve your child better.' },
    'Concerned 😔': { short: 'Concerned', reply: 'Thank you for speaking up. Every concern is carefully reviewed by leadership.' }
  };

  const HI_ADMISSION_ITEMS = {
    adm_photo_1: {
      title: 'प्रवेश प्रारंभ 2027–28',
      caption: 'नर्सरी से कक्षा XII तक जिज्ञासा, संस्कार एवं शैक्षणिक उत्कृष्टता का विकास।',
      badge: 'सत्र 2027–28'
    },
    adm_photo_2: {
      title: 'स्मार्ट क्लासरूम एवं आधुनिक लैब',
      caption: 'इंटरैक्टिव डिजिटल शिक्षण, विज्ञान प्रयोगशालाएँ एवं समृद्ध पुस्तकालय।',
      badge: 'शैक्षणिक'
    },
    adm_photo_3: {
      title: 'खेल, योग एवं आनंदमय परिसर जीवन',
      caption: 'खेलकूद, योग, संगीत, कला एवं सांस्कृतिक उत्सवों द्वारा संतुलित विकास।',
      badge: 'परिसर जीवन'
    },
    adm_qr_1: {
      title: 'ऑनलाइन पंजीकरण 2027–28',
      caption: 'ऑनलाइन प्रवेश पूछताछ एवं पंजीकरण फ़ॉर्म भरने हेतु स्कैन करें।',
      badge: 'पंजीकरण हेतु स्कैन करें',
      buttonText: 'पंजीकरण लिंक खोलें'
    },
    adm_qr_2: {
      title: 'प्रवेश विवरणिका एवं शुल्क जानकारी',
      caption: 'प्रवेश दिशा-निर्देश, आवश्यक दस्तावेज़ एवं प्रमुख तिथियां देखने हेतु स्कैन करें।',
      badge: 'त्वरित मार्गदर्शिका',
      buttonText: 'विवरणिका देखें'
    }
  };

  const UI_STRINGS = {
    en: {
      chooseOption: 'Choose an option',
      yourAnswer: 'Your answer',
      writeThoughts: 'Write your thoughts here...',
      admTeaserSub: 'Tap to view photos & registration QR codes',
      politeSubmitText:
        'Your few words mean the world to our teachers and students. Please kindly submit your valuable feedback — together we help every child shine brighter!',
      tySmileText:
        'Because of thoughtful and caring parents like you, our school truly feels like a joyful second home. You just made our teachers smile — thank you for being your child’s biggest cheerleader!',
      otherHeroEyebrow: 'School Parent Portal',
      otherHeroSubtitle: 'Please fill out the details below and submit the form. Thank you for your cooperation!',
      otherPoliteSubmitText:
        'Thank you for your time and cooperation! Please review your details and submit this form below.',
      otherSubmitBtn: 'Submit Form',
      otherSubmitNote: 'Thank you! Your response is securely recorded by the school.',
      otherTyEyebrow: 'Response Received',
      otherTyTitle: 'Thank You!',
      otherTySmileText:
        'Thank you so much for your prompt response and kind cooperation! We truly appreciate your support and partnership. 😊 🙏',
      otherTyMessage: 'Your submission has been safely received by DAV NTPC Public School, Jamthal.',
      admView: 'View',
      admHide: 'Hide',
      zoomHint: 'Tap photo to expand',
      zoomQr: 'Zoom QR',
      copyLink: 'Copy Link',
      copiedToast: 'Registration link copied!',
      openRegLink: 'Open Registration Link',
      confirmClear: 'Clear all entered feedback fields?',
      clearedToast: 'Form cleared.',
      submittedOn: 'Submitted on',
      thankYouGreeting: (parent, student, cls) =>
        `Dear ${parent}, thank you for sharing feedback for ${student} (${cls}).`,
      errStudent: 'Please enter the student name.',
      errClass: 'Please select a class / grade.',
      errParent: 'Please enter the parent or guardian name.',
      errRequiredQ: 'This question is required.',
      errFeedback: 'Please write your feedback (at least 3 characters).',
      errConnTitle: 'Could not connect to the school server.',
      retry: 'Retry',
      loadingTitle: 'Loading Feedback Portal',
      sumStudent: 'Student',
      sumParent: 'Parent',
      sumFeeling: 'Feeling',
      sumAvgStars: 'Avg Stars',
      sumRecommend: 'Recommend',
      loginTitle: 'Admin Control Center',
      loginSub: 'Sign in with your school administrator credentials.',
      loginIdLabel: 'Admin ID',
      loginPwLabel: 'Password',
      loginBtn: 'Sign In to Dashboard',
      loginSigningIn: 'Signing in...',
      formClosedTitle: 'This Feedback Form is Currently Closed',
      formClosedMsg: 'Thank you for your interest! This form is not accepting responses right now. Please contact the school office or visit another open form below.',
      formNotFoundTitle: 'Feedback Form Not Found',
      formNotFoundMsg: 'The feedback link you opened does not match any active form. Please check the link or select an open form below.'
    },
    hi: {
      chooseOption: 'कोई विकल्प चुनें',
      yourAnswer: 'आपका उत्तर',
      writeThoughts: 'अपने विचार यहाँ लिखें...',
      admTeaserSub: 'फ़ोटो एवं पंजीकरण QR कोड देखने हेतु दबाएं',
      politeSubmitText:
        'आपके कुछ शब्द हमारे शिक्षकों और बच्चों के लिए अत्यंत महत्वपूर्ण हैं। कृपया एक क्षण निकालकर अपना बहुमूल्य फ़ीडबैक अवश्य जमा करें — हम सब मिलकर हर बच्चे का भविष्य उज्ज्वल बनाते हैं!',
      tySmileText:
        'आप जैसे संवेदनशील और स्नेही अभिभावकों के कारण ही हमारा विद्यालय एक खुशहाल दूसरे घर जैसा लगता है। आपने अभी हमारे शिक्षकों के चेहरे पर मुस्कान ला दी — अपने बच्चे की सबसे बड़ी ताकत बनने के लिए दिल से धन्यवाद!',
      otherHeroEyebrow: 'विद्यालय अभिभावक पोर्टल',
      otherHeroSubtitle: 'कृपया नीचे दिया गया विवरण भरें और फ़ॉर्म जमा करें। आपके सहयोग के लिए धन्यवाद!',
      otherPoliteSubmitText:
        'आपके समय और सहयोग के लिए धन्यवाद! कृपया अपने विवरण जांचें और यह फ़ॉर्म पूरा करने के लिए नीचे जमा करें पर क्लिक करें।',
      otherSubmitBtn: 'फ़ॉर्म जमा करें',
      otherSubmitNote: 'धन्यवाद! आपका उत्तर विद्यालय द्वारा सुरक्षित रूप से दर्ज किया जाता है।',
      otherTyEyebrow: 'उत्तर प्राप्त हुआ',
      otherTyTitle: 'धन्यवाद!',
      otherTySmileText:
        'आपके त्वरित उत्तर और स्नेही सहयोग के लिए हृदय से धन्यवाद! हम आपके समर्थन और साझेदारी की बहुत सराहना करते हैं। 😊 🙏',
      otherTyMessage: 'आपका फ़ॉर्म डी.ए.वी. एन.टी.पी.सी. पब्लिक स्कूल, जमथल द्वारा सुरक्षित रूप से प्राप्त कर लिया गया है।',
      admView: 'देखें',
      admHide: 'छिपाएं',
      zoomHint: 'बड़ा देखने हेतु दबाएं',
      zoomQr: 'QR बड़ा करें',
      copyLink: 'लिंक कॉपी करें',
      copiedToast: 'पंजीकरण लिंक कॉपी हो गया!',
      openRegLink: 'पंजीकरण लिंक खोलें',
      confirmClear: 'क्या आप फ़ॉर्म में भरा सभी विवरण साफ़ करना चाहते हैं?',
      clearedToast: 'फ़ॉर्म साफ़ हो गया।',
      submittedOn: 'जमा दिनांक',
      thankYouGreeting: (parent, student, cls) =>
        `प्रिय ${parent}, ${student} (${cls}) के लिए फ़ीडबैक साझा करने हेतु धन्यवाद।`,
      errStudent: 'कृपया विद्यार्थी का नाम दर्ज करें।',
      errClass: 'कृपया कक्षा / वर्ग चुनें।',
      errParent: 'कृपया अभिभावक या संरक्षक का नाम दर्ज करें।',
      errRequiredQ: 'इस प्रश्न का उत्तर देना आवश्यक है।',
      errFeedback: 'कृपया कम से कम 3 अक्षरों में अपना फ़ीडबैक लिखें।',
      errConnTitle: 'विद्यालय सर्वर से संपर्क नहीं हो सका।',
      retry: 'पुनः प्रयास करें',
      loadingTitle: 'फ़ीडबैक पोर्टल लोड हो रहा है',
      sumStudent: 'विद्यार्थी',
      sumParent: 'अभिभावक',
      sumFeeling: 'भावना',
      sumAvgStars: 'औसत स्टार',
      sumRecommend: 'अनुशंसा',
      loginTitle: 'एडमिन नियंत्रण केंद्र',
      loginSub: 'कृपया अपने एडमिन क्रेडेंशियल से साइन इन करें।',
      loginIdLabel: 'एडमिन आईडी',
      loginPwLabel: 'पासवर्ड',
      loginBtn: 'डैशबोर्ड में साइन इन करें',
      loginSigningIn: 'साइन इन हो रहा है...',
      formClosedTitle: 'यह फ़ीडबैक फ़ॉर्म अभी बंद है',
      formClosedMsg: 'आपकी रुचि के लिए धन्यवाद! यह फ़ॉर्म अभी उत्तर स्वीकार नहीं कर रहा है। कृपया विद्यालय कार्यालय से संपर्क करें या नीचे दिया गया कोई खुला फ़ॉर्म चुनें।',
      formNotFoundTitle: 'फ़ीडबैक फ़ॉर्म नहीं मिला',
      formNotFoundMsg: 'आपने जो लिंक खोला है वह किसी सक्रिय फ़ॉर्म से मेल नहीं खाता। कृपया लिंक जांचें या नीचे उपलब्ध खुला फ़ॉर्म चुनें।'
    }
  };

  function getLang() {
    try {
      const saved = localStorage.getItem(LANG_STORAGE_KEY);
      return saved === 'hi' ? 'hi' : 'en';
    } catch (_) {
      return 'en';
    }
  }

  function setLang(lang) {
    const clean = lang === 'hi' ? 'hi' : 'en';
    try {
      localStorage.setItem(LANG_STORAGE_KEY, clean);
    } catch (_) {
      // ignore storage errors
    }
    document.documentElement.lang = clean;
    return clean;
  }

  function tSetting(key, englishVal, lang) {
    const active = lang || getLang();
    if (active === 'hi' && Object.prototype.hasOwnProperty.call(HI_SETTINGS, key)) {
      return HI_SETTINGS[key];
    }
    return englishVal;
  }

  function tOption(optText, lang) {
    const active = lang || getLang();
    if (active === 'hi' && HI_OPTIONS[optText]) return HI_OPTIONS[optText];
    return optText;
  }

  function tClassName(className, lang) {
    const active = lang || getLang();
    if (active !== 'hi') return className;
    const s = String(className || '');
    return s
      .replace(/^Nursery$/i, 'नर्सरी')
      .replace(/^LKG$/i, 'एल.के.जी. (LKG)')
      .replace(/^UKG$/i, 'यू.के.जी. (UKG)')
      .replace(/^Class\s+/i, 'कक्षा ')
      .replace(/\s*-\s*Science$/i, ' - विज्ञान')
      .replace(/\s*-\s*Commerce$/i, ' - वाणिज्य')
      .replace(/\s*-\s*Humanities$/i, ' - कला');
  }

  function tQuestion(q, lang) {
    const active = lang || getLang();
    if (active === 'hi' && q && HI_QUESTIONS[q.id]) {
      return {
        label: HI_QUESTIONS[q.id].label,
        helperText: HI_QUESTIONS[q.id].helperText
      };
    }
    return {
      label: (q && q.label) || '',
      helperText: (q && q.helperText) || ''
    };
  }

  function tAdmissionItem(item, lang) {
    const active = lang || getLang();
    if (active === 'hi' && item && HI_ADMISSION_ITEMS[item.id]) {
      const h = HI_ADMISSION_ITEMS[item.id];
      return {
        title: h.title || item.title,
        caption: h.caption || item.caption,
        badge: h.badge || item.badge,
        buttonText: h.buttonText || item.buttonText
      };
    }
    return {
      title: (item && item.title) || '',
      caption: (item && item.caption) || '',
      badge: (item && item.badge) || '',
      buttonText: (item && item.buttonText) || ''
    };
  }

  function tMood(moodKey, lang) {
    const active = lang || getLang();
    const map = active === 'hi' ? HI_MOODS : EN_MOODS;
    return map[moodKey] || { short: moodKey, reply: active === 'hi' ? 'साझा करने के लिए धन्यवाद!' : 'Thank you for sharing!' };
  }

  function ui(key, lang) {
    const active = lang || getLang();
    const dict = UI_STRINGS[active] || UI_STRINGS.en;
    return dict[key] !== undefined ? dict[key] : UI_STRINGS.en[key];
  }

  global.PortalI18N = {
    getLang,
    setLang,
    tSetting,
    tOption,
    tClassName,
    tQuestion,
    tAdmissionItem,
    tMood,
    ui
  };
})(window);
