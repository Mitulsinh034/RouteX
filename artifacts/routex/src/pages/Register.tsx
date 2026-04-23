import { useState } from "react";
import { useLocation, Link } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { useRegister } from "@workspace/api-client-react";
import { setToken } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LogoLockup } from "@/components/Logo";
import { useToast } from "@/hooks/use-toast";

export default function RegisterPage() {
  const [, setLocation] = useLocation();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const queryClient = useQueryClient();
  const register = useRegister();
  const { toast } = useToast();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    register.mutate(
      { data: { name, email, password } },
      {
        onSuccess: (data) => {
          setToken(data.token);
          queryClient.invalidateQueries();
          setLocation("/");
        },
        onError: (err) =>
          toast({
            title: "Sign up failed",
            description: err instanceof Error ? err.message : "Try again",
            variant: "destructive",
          }),
      },
    );
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background text-foreground px-6">
      <form onSubmit={submit} className="w-full max-w-sm space-y-6">
        <LogoLockup size="md" />
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Request access</h2>
          <p className="mt-1 text-sm text-muted-foreground">Create an operator account.</p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="name">Name</Label>
          <Input id="name" required value={name} onChange={(e) => setName(e.target.value)} data-testid="input-name" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} data-testid="input-email" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">Password</Label>
          <Input id="password" type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} data-testid="input-password" />
        </div>
        <Button type="submit" className="w-full" disabled={register.isPending} data-testid="button-register">
          {register.isPending ? "Creating account…" : "Create account"}
        </Button>
        <p className="text-center text-xs text-muted-foreground">
          Already have access?{" "}
          <Link href="/login" className="text-primary hover:underline">Sign in</Link>
        </p>
      </form>
    </div>
  );
}
