// app/(shell)/mypage/page.tsx
'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';

interface UserProfileResponse {
  id?: number;
  userId?: number;
  nickname?: string;
  email?: string;
  loginEmail?: string;
  profileImageUrl?: string | null;
}

interface StartupConditionResponse {
  startupConditionId?: number;
  title?: string;
  industryId?: number;
  industryName?: string;
  preferredRegionCode?: string;
  preferredRegionName?: string;
  totalCapital?: number;
  availableCapital?: number;
  loanAmount?: number;
}

interface ApiErrorPayload {
  code?: string;
  message?: string;
}

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? '';
let reissuePromise: Promise<string | null> | null = null;

function clearAuthStorage() {
  if (typeof window === 'undefined') return;
  localStorage.removeItem('accessToken');
  localStorage.removeItem('authUser');
}

function clearAuthAndGoLogin() {
  if (typeof window === 'undefined') return;
  clearAuthStorage();
  window.location.replace('/login');
}

async function reissueAccessToken(): Promise<string | null> {
  if (reissuePromise) return reissuePromise;

  reissuePromise = (async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/auth/reissue`, {
        method: 'POST',
        credentials: 'include',
      });

      if (!res.ok) {
        clearAuthAndGoLogin();
        return null;
      }

      const data = await res.json().catch(() => null);
      if (!data?.accessToken) {
        clearAuthAndGoLogin();
        return null;
      }

      localStorage.setItem('accessToken', data.accessToken);
      return data.accessToken as string;
    } catch {
      clearAuthAndGoLogin();
      return null;
    } finally {
      reissuePromise = null;
    }
  })();

  return reissuePromise;
}

async function authFetch(path: string, init: RequestInit = {}) {
  const token = typeof window !== 'undefined' ? localStorage.getItem('accessToken') : null;
  const headers = new Headers(init.headers);

  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  let response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers,
    credentials: 'include',
  });

  if (response.status === 401) {
    const newToken = await reissueAccessToken();
    if (!newToken) {
      return response;
    }

    const retryHeaders = new Headers(init.headers);
    retryHeaders.set('Authorization', `Bearer ${newToken}`);
    if (init.body && !retryHeaders.has('Content-Type')) {
      retryHeaders.set('Content-Type', 'application/json');
    }

    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers: retryHeaders,
      credentials: 'include',
    });

    if (response.status === 401) {
      clearAuthAndGoLogin();
    }
  }

  return response;
}

function formatCapitalKrw(amount?: number): string {
  if (typeof amount !== 'number' || Number.isNaN(amount)) return '-';
  if (amount >= 100_000_000) {
    const eok = amount / 100_000_000;
    return `예산 ${Number.isInteger(eok) ? eok : eok.toFixed(1)}억원`;
  }
  if (amount >= 10_000) {
    const man = Math.round(amount / 10_000);
    return `예산 ${man.toLocaleString()}만원`;
  }
  return `예산 ${amount.toLocaleString()}원`;
}

export default function MyPage() {
  const router = useRouter();

  // 프로필 상태
  const [nickname, setNickname] = useState('');
  const [draftNickname, setDraftNickname] = useState('');
  const [email, setEmail] = useState('');
  const [profileImageUrl, setProfileImageUrl] = useState<string | null>(null);
  const [isEditingNickname, setIsEditingNickname] = useState(false);
  const [isSavingNickname, setIsSavingNickname] = useState(false);
  const [nicknameError, setNicknameError] = useState<string | null>(null);

  // 나의 창업 조건 상태
  const [conditionTitle, setConditionTitle] = useState('등록된 창업 조건이 없습니다.');
  const [conditionSummary, setConditionSummary] = useState(
    '창업 조건을 등록하고 맞춤 분석을 받아보세요.'
  );
  const [hasCondition, setHasCondition] = useState(false);

  // 페이지 로딩 및 로그아웃 상태
  const [isLoading, setIsLoading] = useState(true);
  const [pageError, setPageError] = useState<string | null>(null);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isEditingNickname && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isEditingNickname]);

  const loadMyPageData = useCallback(async () => {
    setIsLoading(true);
    setPageError(null);

    try {
      const [userRes, conditionRes] = await Promise.all([
        authFetch('/api/users/me'),
        authFetch('/api/startup-conditions/me'),
      ]);

      if (userRes.status === 401 || conditionRes.status === 401) {
        return;
      }

      if (!userRes.ok) {
        const errPayload = (await userRes.json().catch(() => null)) as ApiErrorPayload | null;
        throw new Error(errPayload?.message || '내 회원 정보를 불러오지 못했습니다.');
      }

      const userData = (await userRes.json()) as UserProfileResponse;
      const resolvedNickname = userData.nickname ?? '사용자';
      const resolvedEmail = userData.email ?? userData.loginEmail ?? '';

      setNickname(resolvedNickname);
      setDraftNickname(resolvedNickname);
      setEmail(resolvedEmail);
      setProfileImageUrl(userData.profileImageUrl ?? null);

      if (conditionRes.ok) {
        const condData = (await conditionRes.json()) as StartupConditionResponse;
        setHasCondition(true);
        setConditionTitle(condData.title || '내 창업 조건');

        const parts = [
          condData.industryName,
          condData.preferredRegionName,
          formatCapitalKrw(condData.availableCapital),
        ].filter(Boolean);

        setConditionSummary(
          parts.length > 0 ? parts.join(' · ') : '상세 조건 정보가 등록되어 있습니다.'
        );
      } else if (conditionRes.status === 404) {
        setHasCondition(false);
        setConditionTitle('등록된 창업 조건이 없습니다.');
        setConditionSummary('창업 조건을 등록하고 맞춤 분석을 받아보세요.');
      } else {
        const condErr = (await conditionRes.json().catch(() => null)) as ApiErrorPayload | null;
        setHasCondition(false);
        setConditionTitle('창업 조건을 불러오지 못했습니다.');
        setConditionSummary(condErr?.message || '잠시 후 다시 시도해 주세요.');
      }
    } catch (err) {
      setPageError(
        err instanceof Error ? err.message : '마이페이지 정보를 불러오는 중 오류가 발생했습니다.'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMyPageData();
  }, [loadMyPageData]);

  const handleStartEdit = () => {
    setNicknameError(null);
    setDraftNickname(nickname);
    setIsEditingNickname(true);
  };

  const handleSaveNickname = async () => {
    if (isSavingNickname) return;

    const trimmed = draftNickname.trim();
    if (!trimmed) {
      setNicknameError('닉네임을 입력해주세요.');
      inputRef.current?.focus();
      return;
    }
    if (trimmed.length > 20) {
      setNicknameError('닉네임은 최대 20자까지 입력할 수 있습니다.');
      inputRef.current?.focus();
      return;
    }

    setIsSavingNickname(true);
    setNicknameError(null);

    try {
      const res = await authFetch('/api/users/me/nickname', {
        method: 'PATCH',
        body: JSON.stringify({ nickname: trimmed }),
      });

      if (res.status === 401) {
        return;
      }

      if (!res.ok) {
        const errPayload = (await res.json().catch(() => null)) as ApiErrorPayload | null;
        throw new Error(errPayload?.message || '닉네임 변경에 실패했습니다.');
      }

      const data = (await res.json().catch(() => null)) as { nickname?: string } | null;
      const updatedName = data?.nickname ?? trimmed;

      setNickname(updatedName);
      setDraftNickname(updatedName);
      setIsEditingNickname(false);
    } catch (err) {
      setNicknameError(
        err instanceof Error ? err.message : '닉네임 변경 중 오류가 발생했습니다.'
      );
    } finally {
      setIsSavingNickname(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSaveNickname();
    } else if (e.key === 'Escape') {
      setNicknameError(null);
      setDraftNickname(nickname);
      setIsEditingNickname(false);
    }
  };

  const handleLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);

    try {
      await authFetch('/api/auth/logout', {
        method: 'POST',
      });
    } catch {
      // 네트워크 오류가 발생하더라도 클라이언트 토큰은 정리합니다.
    } finally {
      clearAuthStorage();
      setIsLoggingOut(false);
      router.replace('/');
    }
  };

  return (
    <div className="min-h-screen bg-white pt-12 pb-24">
      <div className="max-w-5xl mx-auto px-4 sm:px-6">
        {/* 1. 페이지 타이틀 */}
        <header className="mb-10">
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 tracking-tight">
            마이페이지
          </h1>
        </header>

        {pageError ? (
          <div className="py-12 px-6 text-center border border-red-200 bg-red-50/40 rounded-2xl mb-10">
            <p className="text-sm text-red-600 mb-3">{pageError}</p>
            <button
              type="button"
              onClick={loadMyPageData}
              className="px-4 py-2 bg-[#18181B] text-white text-xs font-medium rounded-lg cursor-pointer"
            >
              다시 시도
            </button>
          </div>
        ) : null}

        {/* 2. 프로필 섹션 */}
        <section className="mb-10">
          <h2 className="text-sm font-bold text-gray-900 mb-3.5">프로필</h2>

          <div className="bg-[#F6F8FB] rounded-2xl px-6 py-5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-4 flex-1 min-w-0">
              {/* 프로필 아바타 */}
              {profileImageUrl ? (
                <img
                  src={profileImageUrl}
                  alt="프로필 이미지"
                  className="w-11 h-11 rounded-full object-cover shrink-0 bg-[#DCE1E7]"
                />
              ) : (
                <div className="w-11 h-11 rounded-full bg-[#DCE1E7] flex items-center justify-center shrink-0">
                  <svg
                    className="w-6 h-6 text-white fill-white"
                    viewBox="0 0 24 24"
                  >
                    <path d="M12 12c2.76 0 5-2.24 5-5s-2.24-5-5-5-5 2.24-5 5 2.24 5 5 5zm0 2c-3.33 0-10 1.67-10 5v2h20v-2c0-3.33-6.67-5-10-5z" />
                  </svg>
                </div>
              )}

              {/* 닉네임 & 로그인 계정 정보 */}
              <div className="flex-1 max-w-md min-w-0">
                {isEditingNickname ? (
                  <input
                    ref={inputRef}
                    type="text"
                    value={draftNickname}
                    onChange={(e) => setDraftNickname(e.target.value)}
                    onKeyDown={handleKeyDown}
                    maxLength={20}
                    disabled={isSavingNickname}
                    aria-label="닉네임 수정"
                    className="w-full bg-transparent text-sm font-bold text-gray-900 pb-1 border-b border-gray-400 focus:border-[#1D74F5] focus:outline-none mb-1.5"
                  />
                ) : (
                  <p className="text-sm font-bold text-gray-900 mb-1.5 truncate">
                    {isLoading ? '불러오는 중...' : nickname}
                  </p>
                )}

                <p className="text-xs text-gray-500 truncate">
                  {email ? `카카오 로그인 (${email})` : '카카오 로그인'}
                </p>

                {nicknameError ? (
                  <p className="text-xs text-red-500 mt-1">{nicknameError}</p>
                ) : null}
              </div>
            </div>

            {/* 우측 액션 버튼 ('수정' ↔ 브랜드 컬러 '저장') */}
            {isEditingNickname ? (
              <button
                type="button"
                onClick={handleSaveNickname}
                disabled={isSavingNickname}
                className="px-4 py-2 bg-[#1D74F5] hover:bg-[#1560D1] disabled:opacity-50 text-white text-xs font-semibold rounded-lg transition-colors shrink-0 cursor-pointer"
              >
                {isSavingNickname ? '저장 중...' : '저장'}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleStartEdit}
                disabled={isLoading}
                className="px-3.5 py-2 bg-[#ECEEF2] hover:bg-[#E2E5EA] disabled:opacity-50 text-gray-700 text-xs font-medium rounded-lg transition-colors shrink-0 cursor-pointer"
              >
                수정
              </button>
            )}
          </div>
        </section>

        {/* 3. 나의 창업 조건 섹션 */}
        <section className="mb-16">
          <h2 className="text-sm font-bold text-gray-900 mb-3.5">나의 창업 조건</h2>

          <div className="bg-white border border-gray-200 rounded-2xl px-6 py-5 flex items-center justify-between gap-4 hover:border-gray-300 transition-colors">
            <div>
              <h3 className="text-sm font-bold text-gray-900 mb-1.5">
                {isLoading ? '불러오는 중...' : conditionTitle}
              </h3>
              <p className="text-xs text-gray-500">
                {isLoading ? '창업 조건을 확인하고 있어요.' : conditionSummary}
              </p>
            </div>

            <button
              type="button"
              onClick={() =>
                router.push(
                  hasCondition ? '/onboarding?edit=condition' : '/onboarding'
                )
              }
              className="px-3.5 py-2 bg-[#F4F5F7] hover:bg-gray-200 text-gray-700 text-xs font-medium rounded-lg transition-colors shrink-0 cursor-pointer"
            >
              {hasCondition ? '수정' : '등록'}
            </button>
          </div>
        </section>

        {/* 4. 하단 로그아웃 버튼 */}
        <div className="flex justify-center pt-4">
          <button
            type="button"
            onClick={handleLogout}
            disabled={isLoggingOut}
            className="px-7 py-3 bg-[#F4F5F7] hover:bg-gray-200 disabled:opacity-50 text-gray-700 text-xs font-semibold rounded-xl transition-colors cursor-pointer"
          >
            {isLoggingOut ? '로그아웃 중...' : '로그아웃'}
          </button>
        </div>
      </div>
    </div>
  );
}