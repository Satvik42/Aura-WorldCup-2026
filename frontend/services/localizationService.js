/**
 * Aura - Localization Service
 * Manages translation loading, caching, DOM updates, persistence, and fallback strategies.
 */

class LocalizationService {
  constructor() {
    this.currentLanguage = 'en';
    this.translations = {};
    this.supportedLanguages = ['en', 'es', 'fr', 'de', 'pt', 'ja', 'ko', 'ar', 'hi', 'it'];
    this.autoDetectBlocked = false;
    this.langCache = {}; // Cache translation objects in-memory
  }

  /**
   * Initializes the localization manager
   */
  async init() {
    // Load from local storage
    const savedLang = localStorage.getItem('preferredLanguage');
    const systemLang = navigator.language ? navigator.language.split('-')[0] : 'en';
    const initialLang = savedLang || (this.supportedLanguages.includes(systemLang) ? systemLang : 'en');
    
    this.autoDetectBlocked = localStorage.getItem('autoDetectBlocked') === 'true';
    
    await this.setLanguage(initialLang);
    console.log(`[LocalizationService] Initialized active language: ${this.currentLanguage}`);
  }

  /**
   * Loads a language pack
   * @param {string} lang 
   */
  async loadLanguage(lang) {
    if (!this.supportedLanguages.includes(lang)) {
      lang = 'en'; // Fallback
    }

    if (this.langCache[lang]) {
      this.translations = this.langCache[lang];
      this.currentLanguage = lang;
      return;
    }

    try {
      // Lazy load translation file
      const response = await fetch(`./locales/${lang}.json`);
      if (!response.ok) throw new Error(`Could not load translations for ${lang}`);
      const data = await response.json();
      
      this.langCache[lang] = data;
      this.translations = data;
      this.currentLanguage = lang;
    } catch (error) {
      console.warn(`[LocalizationService] Error loading language "${lang}", using fallback.`, error.message);
      // Fallback to English if not already attempting English
      if (lang !== 'en') {
        await this.loadLanguage('en');
      }
    }
  }

  /**
   * Resolves dot-notation strings in nested translation dictionary
   * @param {string} path 
   * @returns {string|null}
   */
  getTranslation(path) {
    if (!this.translations) return null;
    const value = path.split('.').reduce((acc, part) => acc && acc[part], this.translations);
    return typeof value === 'string' ? value : null;
  }

  /**
   * Set interface language and apply changes
   * @param {string} lang 
   */
  async setLanguage(lang) {
    await this.loadLanguage(lang);
    localStorage.setItem('preferredLanguage', this.currentLanguage);
    this.applyTranslations();
    
    // Dispatch custom event to notify other scripts (like app.js for voice settings)
    const event = new CustomEvent('languageChanged', { detail: { language: this.currentLanguage } });
    document.dispatchEvent(event);
  }

  /**
   * Re-renders the visible interface by replacing text based on data attributes
   */
  applyTranslations() {
    // 1. Localize text contents
    const textElements = document.querySelectorAll('[data-i18n]');
    textElements.forEach(el => {
      const key = el.getAttribute('data-i18n');
      const translation = this.getTranslation(key);
      if (translation !== null) {
        // Safe replacement preserving SVGs/nested tags if the key target is text-only
        if (el.children.length === 0) {
          el.textContent = translation;
        } else {
          // If there are child nodes, replace only the direct Text nodes
          Array.from(el.childNodes).forEach(node => {
            if (node.nodeType === Node.TEXT_NODE && node.nodeValue.trim() !== '') {
              node.nodeValue = translation;
            }
          });
        }
      }
    });

    // 2. Localize placeholders
    const placeholderElements = document.querySelectorAll('[data-i18n-placeholder]');
    placeholderElements.forEach(el => {
      const key = el.getAttribute('data-i18n-placeholder');
      const translation = this.getTranslation(key);
      if (translation !== null) {
        el.setAttribute('placeholder', translation);
      }
    });

    // 3. Localize ARIA labels
    const ariaElements = document.querySelectorAll('[data-i18n-aria]');
    ariaElements.forEach(el => {
      const key = el.getAttribute('data-i18n-aria');
      const translation = this.getTranslation(key);
      if (translation !== null) {
        el.setAttribute('aria-label', translation);
      }
    });
    
    // 4. Update html lang attribute for screen readers & localization crawlers
    document.documentElement.setAttribute('lang', this.currentLanguage);
  }

  /**
   * Block language auto-detect prompt
   */
  blockAutoDetect() {
    this.autoDetectBlocked = true;
    localStorage.setItem('autoDetectBlocked', 'true');
  }

  /**
   * Enable language auto-detect prompt
   */
  enableAutoDetect() {
    this.autoDetectBlocked = false;
    localStorage.setItem('autoDetectBlocked', 'false');
  }
}

export const localizationService = new LocalizationService();
export default localizationService;
