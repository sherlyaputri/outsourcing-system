"use client";

import React, { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { LogIn, Eye, EyeOff, Copy, Check } from "lucide-react";

const demoAccounts = [
  { role: "VM", email: "vm@wahana.com" },
  { role: "Finance", email: "fin@wahana.com" },
  { role: "SM", email: "sm@wahana.com" },
  { role: "GM", email: "gm@wahana.com" },
  { role: "COO", email: "coo@wahana.com" },
  { role: "Vendor", email: "vendor1@majubersama.co.id" },
  { role: "Vendor 2", email: "vendor2@sejahteramandiri.co.id" },
  { role: "Mitra", email: "mitra1@wahana.com" },
];

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [copiedDemoValue, setCopiedDemoValue] = useState<string | null>(null);
  const [demoCopyError, setDemoCopyError] = useState("");

  async function copyDemoValue(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedDemoValue(value);
      setDemoCopyError("");
      window.setTimeout(() => setCopiedDemoValue((current) => current === value ? null : current), 1500);
    } catch {
      setDemoCopyError("Data demo tidak dapat disalin. Silakan salin secara manual.");
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const result = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });

      if (result?.error) {
        setError(result.error);
      } else {
        router.push("/dashboard");
        router.refresh();
      }
    } catch (err) {
      setError("Terjadi kesalahan. Silakan coba lagi.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto w-16 h-16 bg-primary rounded-full flex items-center justify-center text-white font-bold text-2xl mb-4">
            OS
          </div>
          <CardTitle className="text-2xl">Outsourcing System</CardTitle>
          <CardDescription>Masuk ke dashboard Anda</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-md text-red-700 text-sm">
                {error}
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="nama@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Masukkan password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? (
                <span className="flex items-center gap-2">
                  <span className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></span>
                  Memproses...
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  <LogIn size={18} />
                  Masuk
                </span>
              )}
            </Button>
          </form>

          <p className="mt-4 text-center text-xs text-muted-foreground">Akun Vendor OS baru dibuat oleh VM. Hubungi VM untuk memperoleh akun.</p>

          <div className="mt-6 p-4 bg-muted rounded-lg">
            <p className="text-xs font-medium text-muted-foreground mb-2">Akun Demo:</p>
            <div className="grid grid-cols-[3.5rem_minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
              {demoAccounts.map((account) => (
                <React.Fragment key={account.email}>
                  <span>{account.role}:</span>
                  <span className="min-w-0 break-all">{account.email}</span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 gap-1 px-2 text-[11px]"
                    aria-label={`Salin email ${account.email}`}
                    onClick={() => void copyDemoValue(account.email)}
                  >
                    {copiedDemoValue === account.email ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    {copiedDemoValue === account.email ? "Tersalin" : "Salin"}
                  </Button>
                </React.Fragment>
              ))}
            </div>
            {demoCopyError && <p role="alert" className="mt-2 text-xs text-destructive">{demoCopyError}</p>}
            <div className="mt-2 flex items-center justify-between gap-2 text-xs text-muted-foreground">
              <p>Password: password123</p>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 gap-1 px-2 text-[11px]"
                aria-label="Salin password akun demo"
                onClick={() => void copyDemoValue("password123")}
              >
                {copiedDemoValue === "password123" ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                {copiedDemoValue === "password123" ? "Tersalin" : "Salin"}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
