// app/oauth/kakao/callback/page.tsx
'use client';

import React, { useEffect, useRef, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';

interface AuthUser {
  userId: number;
  nickname: string;
  email: string;
  profileImageUrl: string;
}

interface KakaoLoginResponse {
  accessToken: string;
  tokenType: string;
  expiresIn: number;
  isNewUser: boolean;
  user: AuthUser;
}

interface ApiErrorBody {
  message?: string;
}

function KakaoCallbackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const code = searchParams.get('code');
  const oauthError = searchParams.get('error');

  const [statusMessage, setStatusMessage] = useState(
    '카카오 계정으로 로그인하는 중입니다...'
  );
  const processedRef = useRef(false);

  useEffect(() => {
    if (processedRef.current) return;
    processedRef.current = true;

    if (oauthError) {
      alert('카카오 로그인이 취소되었거나 실패했습니다.');
      router.replace('/login');
      return;
    }

    if (!code) {
      alert('인가 코드가 전달되지 않았습니다. 다시 시도해주세요.');
      router.replace('/login');
      return;
    }

    const loginWithKakao = async () => {
      const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL ?? '';

      try {
        setStatusMessage('회원 정보를 확인하고 있어요...');

        const response = await fetch(`${baseUrl}/api/auth/kakao/login`, {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ authorizationCode: code }),
        });

        if (!response.ok) {
          const errBody = (await response
            .json()
            .catch(() => null)) as ApiErrorBody | null;
          throw new Error(
            errBody?.message || `로그인 처리에 실패했습니다. (${response.status})`
          );
        }

        const data = (await response.json()) as KakaoLoginResponse;

        if (data?.accessToken) {
          localStorage.setItem('accessToken', data.accessToken);
        }
        if (data?.user) {
          localStorage.setItem('authUser', JSON.stringify(data.user));
        }

        if (data?.isNewUser) {
          router.replace('/onboarding');
        } else {
          router.replace('/home');
        }
      } catch (err) {
        console.error('카카오 로그인 에러:', err);
        alert(
          err instanceof Error
            ? err.message
            : '로그인 처리 중 오류가 발생했습니다.'
        );
        router.replace('/login');
      }
    };

    loginWithKakao();
  }, [code, oauthError, router]);

  return (
    <div className="min-h-screen bg-white flex flex-col items-center justify-center px-4">
      <div className="w-10 h-10 border-4 border-gray-200 border-t-[#1D74F5] rounded-full animate-spin mb-4" />
      <p className="text-sm font-medium text-gray-700">{statusMessage}</p>
    </div>
  );
}

export default function KakaoCallbackPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-white flex items-center justify-center">
          <div className="w-8 h-8 border-4 border-gray-200 border-t-[#1D74F5] rounded-full animate-spin" />
        </div>
      }
    >
      <KakaoCallbackContent />
    </Suspense>
  );
}