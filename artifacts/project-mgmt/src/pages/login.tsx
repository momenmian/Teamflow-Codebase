import { useState } from "react";
import { useLocation } from "wouter";
import { useCurrentMember } from "@/hooks/use-current-member";
import { useLogin } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";

export default function LoginPage() {
  const [, setLocation] = useLocation();
  const { login } = useCurrentMember();
  const { toast } = useToast();
  const [name, setName] = useState("");
  const [role, setRole] = useState<"admin" | "member">("member");

  const loginMutation = useLogin({
    mutation: {
      onSuccess: (data) => {
        login(data);
        setLocation("/dashboard");
      },
      onError: () => {
        toast({ title: "Login failed", description: "Please try again.", variant: "destructive" });
      },
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    loginMutation.mutate({ data: { name: name.trim(), role } });
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background via-background to-accent/20 p-4">
      <div className="w-full max-w-sm space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-xl bg-primary flex items-center justify-center mx-auto">
            <span className="text-primary-foreground text-lg font-bold">TF</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight">TeamFlow</h1>
          <p className="text-sm text-muted-foreground">Project management for focused teams</p>
        </div>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Sign in to your workspace</CardTitle>
            <CardDescription className="text-xs">Enter your name to continue. New names create a new account.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4" data-testid="login-form">
              <div className="space-y-1.5">
                <Label htmlFor="name" className="text-xs font-medium">Your name</Label>
                <Input
                  id="name"
                  data-testid="input-name"
                  placeholder="e.g. Alice Chen"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoFocus
                  className="h-9 text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium">Sign in as</Label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    data-testid="role-member"
                    onClick={() => setRole("member")}
                    className={`px-3 py-2 rounded-md text-xs font-medium border transition-colors ${
                      role === "member"
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-background border-border text-muted-foreground hover:bg-muted"
                    }`}
                  >
                    Member
                  </button>
                  <button
                    type="button"
                    data-testid="role-admin"
                    onClick={() => setRole("admin")}
                    className={`px-3 py-2 rounded-md text-xs font-medium border transition-colors ${
                      role === "admin"
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-background border-border text-muted-foreground hover:bg-muted"
                    }`}
                  >
                    Admin
                  </button>
                </div>
              </div>

              <Button
                type="submit"
                className="w-full h-9 text-sm"
                disabled={!name.trim() || loginMutation.isPending}
                data-testid="button-submit"
              >
                {loginMutation.isPending ? "Signing in..." : "Continue"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <div className="text-center">
          <p className="text-xs text-muted-foreground">Try signing in as <strong>Alice Chen</strong> (Admin) or <strong>Bob Martinez</strong> (Member)</p>
        </div>
      </div>
    </div>
  );
}
