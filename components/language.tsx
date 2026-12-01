'use client';

import { createContext, useContext, useEffect, useMemo, useState } from 'react';

export type Locale = 'en' | 'bn';
type Dictionary = Record<string, { en: string; bn: string }>;
const dictionary: Dictionary = {
  workspace: { en: 'Workspace', bn: 'ওয়ার্কস্পেস' },
  repositories: { en: 'Repositories', bn: 'রিপোজিটরি' },
  projects: { en: 'Projects', bn: 'প্রজেক্ট' },
  createRepository: { en: 'Create repository', bn: 'রিপোজিটরি তৈরি করুন' },
  repositoryName: { en: 'Repository name', bn: 'রিপোজিটরির নাম' },
  description: { en: 'Description', bn: 'বিবরণ' },
  visibility: { en: 'Visibility', bn: 'দৃশ্যমানতা' },
  private: { en: 'Private', bn: 'ব্যক্তিগত' },
  public: { en: 'Public', bn: 'সর্বজনীন' },
  save: { en: 'Save', bn: 'সংরক্ষণ' },
  delete: { en: 'Delete', bn: 'মুছুন' },
  signInRequired: { en: 'Sign in to manage your repositories.', bn: 'রিপোজিটরি পরিচালনা করতে সাইন ইন করুন।' },
  loading: { en: 'Loading…', bn: 'লোড হচ্ছে…' },
  adminDashboard: { en: 'Admin dashboard', bn: 'অ্যাডমিন ড্যাশবোর্ড' },
  platformMetrics: { en: 'Platform metrics', bn: 'প্ল্যাটফর্ম পরিসংখ্যান' },
};
type LanguageContextValue = { locale: Locale; setLocale: (locale: Locale) => void; t: (key: keyof typeof dictionary) => string };
const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>('en');
  useEffect(() => {
    const stored = localStorage.getItem('obh-locale');
    const value: Locale = stored === 'bn' ? 'bn' : 'en';
    setLocaleState(value);
    document.documentElement.lang = value;
  }, []);
  const setLocale = (value: Locale) => {
    setLocaleState(value);
    localStorage.setItem('obh-locale', value);
    document.documentElement.lang = value;
  };
  const value = useMemo(() => ({ locale, setLocale, t: (key: keyof typeof dictionary) => dictionary[key][locale] }), [locale]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) throw new Error('useLanguage must be used within LanguageProvider');
  return context;
}

export function LanguageToggle() {
  const { locale, setLocale } = useLanguage();
  return <div aria-label="Language" className="inline-flex rounded-lg border border-[#dfe8e2] bg-white p-1 text-xs"><button type="button" aria-pressed={locale === 'en'} onClick={() => setLocale('en')} className={`rounded-md px-2.5 py-1.5 ${locale === 'en' ? 'bg-[#13795b] text-white' : 'text-[#647269]'}`}>English</button><button type="button" aria-pressed={locale === 'bn'} onClick={() => setLocale('bn')} className={`rounded-md px-2.5 py-1.5 ${locale === 'bn' ? 'bg-[#13795b] text-white' : 'text-[#647269]'}`}>বাংলা</button></div>;
}
