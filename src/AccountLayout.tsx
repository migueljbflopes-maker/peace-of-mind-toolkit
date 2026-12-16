import { lazy, Suspense } from "react";
import { Outlet } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "@/contexts/AuthContext";
import { EntitlementsProvider } from "@/contexts/EntitlementsContext";
import { VaultKeyProvider } from "@/contexts/VaultKeyContext";

/**
 * The providers only the account screens use (sign-in, dashboard, premium,
 * panic, admin, and the legacy tools that offer a sign-in). Loaded with the
 * first of those screens, not with the landing (SEO_MASTERPLAN S1.10): the
 * Supabase auth client, React Query and the vault key code were about 60 % of
 * the landing's first download. Nothing about how these screens behave
 * changes; they mount inside the same providers as before.
 */

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

// DEV-only: Lazy load AuthDebugPanel
const AuthDebugPanel = import.meta.env.DEV ? lazy(() => import("./components/AuthDebugPanel")) : null;

export default function AccountLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <EntitlementsProvider>
          <VaultKeyProvider>
            <Outlet />
            {import.meta.env.DEV && AuthDebugPanel && (
              <Suspense fallback={null}>
                <AuthDebugPanel />
              </Suspense>
            )}
          </VaultKeyProvider>
        </EntitlementsProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
