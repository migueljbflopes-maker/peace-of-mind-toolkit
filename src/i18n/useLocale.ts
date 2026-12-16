import React, { useState, useEffect, useCallback, createContext, useContext, ReactNode } from 'react';
import { translations, Locale, TranslationKeys } from './translations';

// Loaded only when the language can change (forceLocale unset), so the
// Supabase client is not part of the landing's first download (SEO S1.10).
const loadSupabase = () => import('@/integrations/supabase/client').then((m) => m.supabase);

const LOCALE_STORAGE_KEY = 'resilient_locale';

interface LocaleContextValue {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: TranslationKeys;
}

const LocaleContext = createContext<LocaleContextValue | null>(null);

/**
 * `forceLocale` pins the app to one language (conversion sprint: English
 * only, see src/config/flags.ts). When it is set, the device language, a
 * stored choice and the profile are ignored, setLocale does nothing and the
 * profile is never read.
 */
export function LocaleProvider({ children, forceLocale }: { children: ReactNode; forceLocale?: Locale }) {
  const [locale, setLocaleState] = useState<Locale>(() => {
    if (forceLocale) return forceLocale;
    const stored = localStorage.getItem(LOCALE_STORAGE_KEY);
    if (stored === 'en' || stored === 'pt') return stored;
    const browserLang = navigator.language.toLowerCase();
    if (browserLang.startsWith('pt')) return 'pt';
    return 'en';
  });

  const setLocale = useCallback(async (newLocale: Locale) => {
    if (forceLocale) return;
    setLocaleState(newLocale);
    localStorage.setItem(LOCALE_STORAGE_KEY, newLocale);
    const supabase = await loadSupabase();
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      await supabase
        .from('user_profiles')
        .upsert({ user_id: user.id, locale: newLocale, updated_at: new Date().toISOString() })
        .select();
    }
  }, [forceLocale]);

  useEffect(() => {
    if (forceLocale) return;
    let active = true;
    const timers = new Set<ReturnType<typeof setTimeout>>();

    let unsubscribe: (() => void) | null = null;

    const applyProfileLocale = async (userId: string) => {
      const supabase = await loadSupabase();
      const { data } = await supabase
        .from('user_profiles')
        .select('locale')
        .eq('user_id', userId)
        .single();
      if (!active) return;
      if (data?.locale && (data.locale === 'en' || data.locale === 'pt')) {
        setLocaleState(data.locale);
        localStorage.setItem(LOCALE_STORAGE_KEY, data.locale);
      }
    };

    // This listener must stay synchronous and must not start a Supabase call
    // (backlog A-08). The auth client awaits its listeners while holding its
    // lock, and every Supabase call first waits for that lock: a call awaited
    // in here never answers, and the sign-in that fired the event never
    // completes. The profile is read after the listener has returned.
    loadSupabase().then((supabase) => {
      if (!active) return;
      const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
        const userId = session?.user?.id;
        if (!userId) return;
        const timer = setTimeout(() => {
          timers.delete(timer);
          applyProfileLocale(userId).catch(() => {
            // Offline or refused: the language of the device stays.
          });
        }, 0);
        timers.add(timer);
      });
      unsubscribe = () => subscription.unsubscribe();
    });

    return () => {
      active = false;
      timers.forEach(clearTimeout);
      unsubscribe?.();
    };
  }, [forceLocale]);

  const t = translations[locale] as TranslationKeys;

  return React.createElement(
    LocaleContext.Provider,
    { value: { locale, setLocale, t } },
    children
  );
}

export function useLocale() {
  const context = useContext(LocaleContext);
  if (!context) {
    throw new Error('useLocale must be used within a LocaleProvider');
  }
  return context;
}
