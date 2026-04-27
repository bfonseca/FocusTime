
import React, { createContext, useContext, useState, useEffect } from 'react';
import { INITIAL_TRANSLATIONS } from '../constants/initialTranslations';
import { io } from 'socket.io-client';

export type Language = 'pt' | 'en' | 'fr' | 'es' | 'de';

interface TranslationData {
  [key: string]: {
    [K in Language]?: string;
  };
}

interface I18nContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string, params?: Record<string, string | number>) => string;
  translations: TranslationData;
  isLoading: boolean;
  refreshTranslations: () => Promise<void>;
}

const I18nContext = createContext<I18nContextType | undefined>(undefined);

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<Language>('pt');
  const [dynamicTranslations, setDynamicTranslations] = useState<TranslationData>(INITIAL_TRANSLATIONS);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const socket = io();
    socket.on('translation_updated', ({ key, lang, newValue }) => {
      setDynamicTranslations(prev => {
        const updated = { ...prev };
        if (!updated[key]) updated[key] = {};
        updated[key][lang] = newValue;
        return updated;
      });
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  const fetchTranslations = async () => {
    try {
      const response = await fetch('/api/translations');
      if (response.ok) {
        const contentType = response.headers.get('content-type');
        if (contentType && contentType.includes('application/json')) {
          const data = await response.json();
          if (data && typeof data === 'object' && Object.keys(data).length > 0) {
            setDynamicTranslations(data);
          }
        } else {
          console.warn('Expected JSON response for translations, but got:', contentType);
        }
      }
    } catch (error) {
      console.error('Error fetching translations:', error);
      // Fallback to INITIAL_TRANSLATIONS (already in state)
    } finally {
      setIsLoading(false);
    }
  };

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    localStorage.setItem('focustime_lang', lang);
    document.documentElement.lang = lang;
  };

  useEffect(() => {
    const savedLang = localStorage.getItem('focustime_lang') as Language;
    if (savedLang && ['pt', 'en', 'fr', 'es', 'de'].includes(savedLang)) {
      setLanguage(savedLang);
    } else {
      const browserLang = navigator.language.split('-')[0] as Language;
      if (['pt', 'en', 'fr', 'es', 'de'].includes(browserLang)) {
        setLanguage(browserLang);
      } else {
        setLanguage('pt'); // Default fallback
      }
    }
    
    fetchTranslations();
  }, []);

  const t = (key: string, params?: Record<string, string | number>) => {
    const translationList = dynamicTranslations[key] || INITIAL_TRANSLATIONS[key];
    let text = translationList?.[language] || INITIAL_TRANSLATIONS[key]?.[language] || key;

    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        text = text.replace(new RegExp(`{{${k}}}`, 'g'), String(v));
      });
    }

    return text;
  };

  return (
    <I18nContext.Provider value={{ 
      language, 
      setLanguage, 
      t, 
      translations: dynamicTranslations, 
      isLoading,
      refreshTranslations: fetchTranslations
    }}>
      {children}
    </I18nContext.Provider>
  );
};

export const useI18n = () => {
  const context = useContext(I18nContext);
  if (!context) throw new Error('useI18n must be used within I18nProvider');
  return context;
};
