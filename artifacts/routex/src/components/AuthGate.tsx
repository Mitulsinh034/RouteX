import { useEffect } from "react";
import { useLocation } from "wouter";
import { useGetMe, getGetMeQueryKey } from "@workspace/api-client-react";
import { getToken, clearToken } from "@/lib/auth";

export function AuthGate({ children }: { children: React.ReactNode }) {
  const [, setLocation] = useLocation();
  const hasToken = !!getToken();
  const { data, isLoading, isError } = useGetMe({
    query: { enabled: hasToken, queryKey: getGetMeQueryKey(), retry: false },
  });

  useEffect(() => {
    if (!hasToken) {
      setLocation("/login");
      return;
    }
    if (isError) {
      clearToken();
      setLocation("/login");
    }
  }, [hasToken, isError, setLocation]);

  if (!hasToken || isLoading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <img src="/logo.png" alt="RouteX" className="h-16 w-16 animate-pulse object-contain" />
          <p className="text-xs uppercase tracking-widest text-muted-foreground">Connecting to RouteX</p>
        </div>
      </div>
    );
  }
  if (!data) return null;
  return <>{children}</>;
}
