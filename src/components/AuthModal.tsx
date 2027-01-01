"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Mail, X } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
}

export function AuthModal({ open, onClose }: AuthModalProps) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [authLoading, setAuthLoading] = useState(false);

  if (!open) return null;

  const signInWithOAuth = async (provider: "google" | "kakao") => {
    setAuthError("");
    setAuthLoading(true);
    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setAuthError("Supabase 환경변수가 설정되지 않았습니다.");
      setAuthLoading(false);
      return;
    }
    const redirectTo = `${window.location.origin}/auth/callback`;
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo },
    });
    if (error) {
      setAuthError(error.message);
      setAuthLoading(false);
    }
  };

  const signInWithEmail = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setAuthError("");
    setAuthLoading(true);
    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setAuthError("Supabase 환경변수가 설정되지 않았습니다.");
      setAuthLoading(false);
      return;
    }
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) {
      setAuthError(error.message);
      setAuthLoading(false);
    } else {
      onClose();
      router.push("/");
      router.refresh();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <button
        type="button"
        className="absolute inset-0 cursor-default"
        aria-label="로그인 창 닫기"
        onClick={onClose}
      />
      <div className="relative w-full max-w-md rounded-t-3xl border border-slate-200 bg-white p-5 shadow-2xl sm:rounded-3xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="auth-modal-title"
              className="text-lg font-extrabold text-slate-900 dark:text-slate-100"
            >
              따릉이 즐겨찾기 로그인
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              자주 이용하는 대여소를 계정에 저장합니다.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="rounded-full p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X size={18} />
          </button>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={authLoading}
            onClick={() => void signInWithOAuth("google")}
            className="rounded-xl border border-slate-200 px-3 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Google
          </button>
          <button
            type="button"
            disabled={authLoading}
            onClick={() => void signInWithOAuth("kakao")}
            className="rounded-xl bg-[#fee500] px-3 py-3 text-sm font-bold text-[#191919] hover:brightness-95 disabled:opacity-50"
          >
            Kakao
          </button>
        </div>

        <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
          <span className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
          이메일 로그인
          <span className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
        </div>

        <form className="space-y-3" onSubmit={signInWithEmail}>
          <label className="block text-xs font-semibold text-slate-500">
            이메일
            <input
              type="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-3 text-sm text-slate-800 outline-none focus:border-brand-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </label>
          <label className="block text-xs font-semibold text-slate-500">
            비밀번호
            <input
              type="password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-3 text-sm text-slate-800 outline-none focus:border-brand-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </label>
          {authError && (
            <p role="alert" className="text-xs text-red-600">
              {authError}
            </p>
          )}
          <button
            type="submit"
            disabled={authLoading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-3 text-sm font-bold text-white disabled:opacity-50"
          >
            <Mail size={16} />
            이메일로 로그인
          </button>
        </form>
      </div>
    </div>
  );
}
