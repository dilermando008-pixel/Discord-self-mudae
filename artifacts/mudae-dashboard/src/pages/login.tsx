import React, { useState } from "react";
import { useLocation } from "wouter";
import { motion } from "framer-motion";
import { Terminal, AlertCircle, Loader2, Eye, EyeOff } from "lucide-react";
import { useLogin } from "@workspace/api-client-react";
import { useAuth } from "@/lib/auth";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export default function Login() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const [, setLocation] = useLocation();
  const { login } = useAuth();
  const { mutate, isPending } = useLogin();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    if (!username || !password) {
      setErrorMsg("Preencha usuário e senha.");
      return;
    }
    mutate(
      { data: { username, password } },
      {
        onSuccess: (data: any) => {
          if (data.success) {
            login(data.token || "", data.username || username, data.isAdmin ?? false);
            setLocation("/");
          } else {
            setErrorMsg(data.message || "Acesso negado.");
          }
        },
        onError: (err: any) => {
          setErrorMsg(err?.response?.data?.error || "Usuário ou senha incorretos.");
        },
      }
    );
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4">
      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.45, ease: "easeOut" }}
        className="w-full max-w-md"
      >
        <Card className="border-primary/20 shadow-[0_0_50px_rgba(0,0,0,0.9)] relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-[2px] bg-gradient-to-r from-transparent via-primary to-transparent" />
          <div className="absolute bottom-0 left-0 w-full h-[2px] bg-gradient-to-r from-transparent via-accent to-transparent" />

          <CardHeader className="text-center pb-6 pt-10">
            <div className="mx-auto w-16 h-16 rounded-2xl bg-secondary/50 border border-primary/30 flex items-center justify-center mb-5 shadow-[0_0_24px_hsl(var(--primary)/0.3)]">
              <Terminal className="w-8 h-8 text-primary" />
            </div>
            <CardTitle className="text-3xl neon-text mb-1">LOGIN</CardTitle>
            <CardDescription className="uppercase tracking-widest text-xs">
              Mudae Painel de Controle
            </CardDescription>
          </CardHeader>

          <CardContent className="pb-8">
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="space-y-2">
                <label className="text-xs font-display uppercase tracking-widest text-muted-foreground ml-1">
                  Usuário
                </label>
                <Input
                  type="text"
                  placeholder="Digite seu usuário"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="font-mono bg-background/80"
                  autoComplete="username"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-display uppercase tracking-widest text-muted-foreground ml-1">
                  Senha
                </label>
                <div className="relative">
                  <Input
                    type={showPass ? "text" : "password"}
                    placeholder="Digite sua senha"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="font-mono bg-background/80 pr-10"
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass(!showPass)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                  >
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {errorMsg && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  className="bg-destructive/10 border border-destructive/50 text-destructive text-sm px-4 py-3 rounded-md flex items-center gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <p>{errorMsg}</p>
                </motion.div>
              )}

              <Button
                type="submit"
                className="w-full h-12 text-base shadow-[0_0_20px_hsl(var(--primary)/0.25)]"
                disabled={isPending}
              >
                {isPending ? (
                  <>
                    <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                    Entrando...
                  </>
                ) : (
                  "Entrar"
                )}
              </Button>
            </form>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}
