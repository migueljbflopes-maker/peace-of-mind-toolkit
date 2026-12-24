import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';

// The Supabase client (about 480 KB) is loaded after the page has rendered,
// not with the landing's first download (SEO_MASTERPLAN S1.10). The signed-in
// user, if any, is read from the stored session, so this hook no longer needs
// the AuthProvider, which only wraps the account screens.
const loadSupabase = () => import('@/integrations/supabase/client').then((m) => m.supabase);

// Generate or retrieve session ID
function getSessionId(): string {
  let sessionId = sessionStorage.getItem('analytics_session_id');
  if (!sessionId) {
    sessionId = crypto.randomUUID();
    sessionStorage.setItem('analytics_session_id', sessionId);
  }
  return sessionId;
}

export function usePageTracking() {
  const location = useLocation();
  const lastPathRef = useRef<string | null>(null);

  useEffect(() => {
    // Don't track the same path twice in a row
    if (lastPathRef.current === location.pathname) {
      return;
    }
    lastPathRef.current = location.pathname;

    // Don't track admin pages
    if (location.pathname.startsWith('/admin')) {
      return;
    }

    const trackPageView = async () => {
      try {
        const supabase = await loadSupabase();
        const { data } = await supabase.auth.getSession();
        const user = data.session?.user ?? null;
        await supabase.from('page_views').insert({
          path: location.pathname,
          // Without its query: /unlock and /success carry the purchase's token there.
          referrer: document.referrer.split(/[?#]/)[0] || null,
          user_agent: navigator.userAgent,
          session_id: getSessionId(),
          user_id: user?.id || null,
        });
      } catch (error) {
        // Silently fail - analytics shouldn't break the app
        console.debug('Page tracking error:', error);
      }
    };

    trackPageView();
  }, [location.pathname]);
}
