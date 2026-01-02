// user/lang.js
// Simple client-side language translations (EN / HI)

const STRINGS = {
  en: {
    greeting: "Hello",
    postJob: "Post a Job",
    activeJobs: "Active Jobs",
    editLocation: "Edit",
    instant: "Instant Job",
    schedule: "Schedule Job",
    permanent: "Permanent / Long-Term",
    logout: "Logout",
    detectLocation: "Detecting location...",
    jobTitle: "Job title",
    price: "Price (₹)",
    submit: "Submit",
    cancel: "Cancel",
    date: "Date",
    time: "Time",
    workerType: "Worker Type",
    skilled: "Skilled",
    nonskilled: "Non-skilled",
    mode: "Mode",
    auto: "Auto assign",
    manual: "Manual select",
    locationRequired: "Location is required"
  },
  hi: {
    greeting: "नमस्ते",
    postJob: "नौकरी पोस्ट करें",
    activeJobs: "सक्रिय नौकरियाँ",
    editLocation: "संपादित करें",
    instant: "तुरंत (Instant)",
    schedule: "शेड्यूल",
    permanent: "स्थायी / दीर्घकालिन",
    logout: "लॉगआउट",
    detectLocation: "स्थान ढूँढा जा रहा है...",
    jobTitle: "कार्य का शीर्षक",
    price: "मूल्य (₹)",
    submit: "जमा करें",
    cancel: "रद्द करें",
    date: "तारीख",
    time: "समय",
    workerType: "कर्मचारी प्रकार",
    skilled: "कुशल",
    nonskilled: "अकुशल",
    mode: "मोड",
    auto: "ऑटो असाइन",
    manual: "मैन्युअल चुनें",
    locationRequired: "स्थान आवश्यक है"
  }
};

const DEFAULT_LANG = 'en';

function getLang() {
  return localStorage.getItem('tw_lang') || DEFAULT_LANG;
}

function setLang(lang) {
  localStorage.setItem('tw_lang', lang);
  applyLang();
}

function t(key) {
  const lang = getLang();
  return (STRINGS[lang] && STRINGS[lang][key]) || STRINGS.en[key] || key;
}

function applyLang(root = document) {
  const lang = getLang();
  // Update static elements by ID
  const map = {
    'greeting': 'greeting',
    'post-job-title': 'postJob',
    'active-jobs-title': 'activeJobs',
    'edit-location': 'editLocation',
    'post-job': 'postJob'
  };
  Object.keys(map).forEach(id => {
    const el = root.getElementById ? root.getElementById(id) : document.getElementById(id);
    if (el) el.textContent = t(map[id]);
  });

  // Update buttons with data-job
  document.querySelectorAll('[data-job]').forEach(btn => {
    const job = btn.getAttribute('data-job');
    if (job === 'instant') btn.textContent = '⚡ ' + t('instant');
    if (job === 'schedule') btn.textContent = '🕒 ' + t('schedule');
    if (job === 'permanent') btn.textContent = '🏗️ ' + t('permanent');
  });

  // Update lang toggle text
  const lt = document.getElementById('lang-toggle');
  if (lt) lt.textContent = lang === 'en' ? 'EN | हिंदी' : 'EN | हिंदी';
}

// Expose functions
export { getLang, setLang, t, applyLang };

// Auto-apply on load
document.addEventListener('DOMContentLoaded', () => applyLang());
