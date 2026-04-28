import React, { useState } from "react";
import { useLocation } from "wouter";
import { motion } from "framer-motion";
import { Sword, AlertCircle, Loader2, Eye, EyeOff } from "lucide-react";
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
            login(data.token || "", data.username || username, data.isAdmin ?? false, data.isViewer ?? false, data.viewerGuildId ?? "");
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
        initial={{ opacity: 0, y: 28, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
        className="w-full max-w-md"
      >
        {/* Outer glow ring */}
        <div className="relative">
          <div className="absolute -inset-px rounded-xl bg-gradient-to-b from-primary/30 via-transparent to-accent/20 pointer-events-none z-0" />

          <Card className="relative z-10 border-primary/20 bg-card/80 backdrop-blur-xl shadow-[0_0_60px_rgba(0,0,0,0.9),0_0_30px_hsl(207_100%_55%/0.08)] overflow-hidden sao-panel">

            {/* Top blue accent line */}
            <div className="absolute top-0 left-0 w-full h-[2px] bg-gradient-to-r from-transparent via-primary to-transparent z-20" />

            {/* Bottom orange accent line */}
            <div className="absolute bottom-0 left-0 w-full h-[2px] bg-gradient-to-r from-transparent via-accent/60 to-transparent z-20" />

            {/* Background shimmer */}
            <div className="absolute inset-0 bg-gradient-to-b from-primary/5 via-transparent to-transparent pointer-events-none" />

            <CardHeader className="text-center pb-6 pt-10 relative z-10">
              <motion.div
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: 0.15, duration: 0.4 }}
                className="mx-auto w-16 h-16 rounded-xl bg-primary/10 border border-primary/40 flex items-center justify-center mb-5 shadow-[0_0_28px_hsl(207_100%_55%/0.35)]"
              >
                <Sword className="w-8 h-8 text-primary" />
              </motion.div>

              <CardTitle className="font-title text-3xl tracking-[0.2em] sao-title mb-1 uppercase">
                Login
              </CardTitle>
              <CardDescription className="font-display text-[0.6rem] uppercase tracking-[0.35em] text-muted-foreground">
                Sword Art Online · Control System
              </CardDescription>
            </CardHeader>

            <CardContent className="pb-8 relative z-10">
              <form onSubmit={handleSubmit} className="space-y-5">
                <div className="space-y-2">
                  <label className="text-[0.65rem] font-display uppercase tracking-widest text-muted-foreground ml-1">
                    Usuário
                  </label>
                  <Input
                    type="text"
                    placeholder="Digite seu usuário"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="font-mono bg-background/60 border-primary/20 focus:border-primary/60"
                    autoComplete="username"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-[0.65rem] font-display uppercase tracking-widest text-muted-foreground ml-1">
                    Senha
                  </label>
                  <div className="relative">
                    <Input
                      type={showPass ? "text" : "password"}
                      placeholder="Digite sua senha"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="font-mono bg-background/60 border-primary/20 focus:border-primary/60 pr-10"
                      autoComplete="current-password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass(!showPass)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-primary transition-colors"
                    >
                      {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {errorMsg && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    className="bg-destructive/10 border border-destructive/40 text-destructive text-sm px-4 py-3 rounded-md flex items-center gap-2"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <p>{errorMsg}</p>
                  </motion.div>
                )}

                <Button
                  type="submit"
                  className="w-full h-12 text-sm font-display tracking-widest uppercase shadow-[0_0_22px_hsl(207_100%_55%/0.25)] hover:shadow-[0_0_30px_hsl(207_100%_55%/0.4)] transition-shadow"
                  disabled={isPending}
                >
                  {isPending ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Acessando...
                    </>
                  ) : (
                    "Entrar"
                  )}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </motion.div>
    </div>
  );
}
