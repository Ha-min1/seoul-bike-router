"use client";

import { useState } from "react";
import { Check } from "lucide-react";

interface ConsentModalProps {
  open: boolean;
  saving: boolean;
  error: string;
  onAccept: () => void;
  onCancel: () => void;
}

export function ConsentModal({
  open,
  saving,
  error,
  onAccept,
  onCancel,
}: ConsentModalProps) {
  const [checked, setChecked] = useState(false);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="consent-modal-title"
    >
      <div className="w-full max-w-md rounded-t-3xl border border-slate-200 bg-white p-5 shadow-2xl sm:rounded-3xl dark:border-slate-800 dark:bg-slate-900">
        <h2
          id="consent-modal-title"
          className="text-lg font-extrabold text-slate-900 dark:text-slate-100"
        >
          개인정보 수집·이용 동의
        </h2>
        <p className="mt-1 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
          즐겨찾기 기능을 사용하기 위해 아래 내용을 확인해 주세요.
        </p>

        <dl className="mt-5 space-y-3 rounded-2xl bg-slate-50 p-4 text-sm dark:bg-slate-800/70">
          <div>
            <dt className="font-bold text-slate-800 dark:text-slate-200">
              수집 항목
            </dt>
            <dd className="mt-1 text-slate-600 dark:text-slate-400">
              이메일(또는 소셜 계정 식별자), 즐겨찾기 대여소 정보
            </dd>
          </div>
          <div>
            <dt className="font-bold text-slate-800 dark:text-slate-200">
              이용 목적
            </dt>
            <dd className="mt-1 text-slate-600 dark:text-slate-400">
              로그인 회원 식별 및 즐겨찾기 대여소 저장·불러오기
            </dd>
          </div>
          <div>
            <dt className="font-bold text-slate-800 dark:text-slate-200">
              보유 기간
            </dt>
            <dd className="mt-1 text-slate-600 dark:text-slate-400">
              회원 탈퇴 또는 동의 철회 시까지
            </dd>
          </div>
        </dl>

        <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-700">
          <input
            type="checkbox"
            checked={checked}
            onChange={(event) => setChecked(event.target.checked)}
            className="mt-0.5 h-4 w-4 accent-emerald-700"
          />
          <span className="font-semibold text-slate-700 dark:text-slate-200">
            개인정보 수집·이용에 동의합니다. <span className="text-red-600">(필수)</span>
          </span>
        </label>

        {error && (
          <p role="alert" className="mt-3 text-sm text-red-600">
            {error}
          </p>
        )}

        <div className="mt-4 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={saving}
            className="rounded-xl border border-slate-200 px-3 py-3 text-sm font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            취소(로그아웃)
          </button>
          <button
            type="button"
            onClick={onAccept}
            disabled={!checked || saving}
            className="flex items-center justify-center gap-2 rounded-xl bg-brand-600 px-3 py-3 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Check size={16} />
            {saving ? "저장 중…" : "동의하고 시작하기"}
          </button>
        </div>
      </div>
    </div>
  );
}
