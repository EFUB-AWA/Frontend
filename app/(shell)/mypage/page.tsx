// app/(shell)/mypage/page.tsx
'use client';

import React, { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';

interface StoredAuthUser {
  userId?: number;
  nickname?: string;
  email?: string;
  profileImageUrl?: string;
}

export default function MyPage() {
  const router = useRouter();

  // 프로필 상태 (로그인 시 저장된 authUser가 있으면 우선 반영)
  const [nickname, setNickname] = useState('김냥냥');
  const [draftNickname, setDraftNickname] = useState('김냥냥');
  const [email, setEmail] = useState('dfskdfhsj@naver.com');
  const [isEditingNickname, setIsEditingNickname] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  useEffect(() => {
    try {
      const rawUser = localStorage.getItem('authUser');
      if (!rawUser) return;
      const parsed = JSON.parse(rawUser) as StoredAuthUser;
      if (parsed.nickname) {
        setNickname(parsed.nickname);
        setDraftNickname(parsed.nickname);
      }
      if (parsed.email) {
        setEmail(parsed.email);
      }
    } catch {
      // 파싱 실패 시 기본값 유지
    }
  }, []);

  // 수정 모드 진입 시 인풋에 자동 포커스
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isEditingNickname && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isEditingNickname]);

  // '수정' 버튼 클릭 -> 수정 모드 활성화 및 밑줄 인풋 노출
  const handleStartEdit = () => {
    setDraftNickname(nickname);
    setIsEditingNickname(true);
  };

  // '저장' 버튼 클릭 -> 닉네임 반영 및 일반 모드로 복귀
  const handleSaveNickname = async () => {
    const trimmed = draftNickname.trim();
    if (!trimmed) {
      alert('닉네임을 입력해주세요.');
      inputRef.current?.focus();
      return;
    }

    // TODO: 닉네임 수정 API 명세가 생기면 여기서 PATCH/PUT 요청 후 응답 반영
    setNickname(trimmed);
    setIsEditingNickname(false);

    try {
      const rawUser = localStorage.getItem('authUser');
      const currentUser = rawUser ? (JSON.parse(rawUser) as StoredAuthUser) : {};
      localStorage.setItem(
        'authUser',
        JSON.stringify({ ...currentUser, nickname: trimmed })
      );
    } catch {
      // 스토리지 업데이트 실패 무시
    }
  };

  // Enter로 저장, Esc로 수정 취소 지원
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSaveNickname();
    } else if (e.key === 'Escape') {
      setDraftNickname(nickname);
      setIsEditingNickname(false);
    }
  };

  // 로그아웃 핸들러 (/api/auth/logout 연동)
  const handleLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);

    const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL ?? '';
    const accessToken = localStorage.getItem('accessToken');

    try {
      const response = await fetch(`${baseUrl}/api/auth/logout`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        },
      });

      if (!response.ok && response.status !== 401) {
        const errBody = await response.json().catch(() => null);
        console.warn('로그아웃 응답 경고:', errBody?.message || response.status);
      }
    } catch (error) {
      console.error('로그아웃 요청 실패:', error);
    } finally {
      localStorage.removeItem('accessToken');
      localStorage.removeItem('authUser');
      setIsLoggingOut(false);
      router.replace('/login');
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

        {/* 2. 프로필 섹션 */}
        <section className="mb-10">
          <h2 className="text-sm font-bold text-gray-900 mb-3.5">프로필</h2>

          <div className="bg-[#F6F8FB] rounded-2xl px-6 py-5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-4 flex-1 min-w-0">
              {/* 프로필 기본 아바타 */}
              <div className="w-11 h-11 rounded-full bg-[#DCE1E7] flex items-center justify-center shrink-0">
                <svg
                  className="w-6 h-6 text-white fill-white"
                  viewBox="0 0 24 24"
                >
                  <path d="M12 12c2.76 0 5-2.24 5-5s-2.24-5-5-5-5 2.24-5 5 2.24 5 5 5zm0 2c-3.33 0-10 1.67-10 5v2h20v-2c0-3.33-6.67-5-10-5z" />
                </svg>
              </div>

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
                    aria-label="닉네임 수정"
                    className="w-full bg-transparent text-sm font-bold text-gray-900 pb-1 border-b border-gray-400 focus:border-[#1D74F5] focus:outline-none mb-1.5"
                  />
                ) : (
                  <p className="text-sm font-bold text-gray-900 mb-1.5 truncate">
                    {nickname}
                  </p>
                )}

                <p className="text-xs text-gray-500 truncate">
                  카카오 로그인 ({email})
                </p>
              </div>
            </div>

            {/* 우측 액션 버튼 ('수정' ↔ 브랜드 컬러 '저장') */}
            {isEditingNickname ? (
              <button
                type="button"
                onClick={handleSaveNickname}
                className="px-4 py-2 bg-[#1D74F5] hover:bg-[#1560D1] text-white text-xs font-semibold rounded-lg transition-colors shrink-0 cursor-pointer"
              >
                저장
              </button>
            ) : (
              <button
                type="button"
                onClick={handleStartEdit}
                className="px-3.5 py-2 bg-[#ECEEF2] hover:bg-[#E2E5EA] text-gray-700 text-xs font-medium rounded-lg transition-colors shrink-0 cursor-pointer"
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
                조건 제목
              </h3>
              <p className="text-xs text-gray-500">
                카페 · 서울 성동구 · 예산 8,000만원
              </p>
            </div>

            <button
              type="button"
              onClick={() => router.push('/onboarding?edit=condition')}
              className="px-3.5 py-2 bg-[#F4F5F7] hover:bg-gray-200 text-gray-700 text-xs font-medium rounded-lg transition-colors shrink-0 cursor-pointer"
            >
              수정
            </button>
          </div>
        </section>

        {/* 4. 하단 로그아웃 버튼 */}
        <div className="flex justify-center pt-4">
          <button
            type="button"
            onClick={handleLogout}
            disabled={isLoggingOut}
            className="px-7 py-3 bg-[#F4F5F7] hover:bg-gray-200 disabled:opacity-60 text-gray-700 text-xs font-semibold rounded-xl transition-colors cursor-pointer"
          >
            {isLoggingOut ? '로그아웃 중...' : '로그아웃'}
          </button>
        </div>
      </div>
    </div>
  );
}