// app/login/page.tsx
'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';

export default function LoginPage() {
  const [isRedirecting, setIsRedirecting] = useState(false);

  const handleKakaoLogin = () => {
    const restApiKey = process.env.NEXT_PUBLIC_KAKAO_REST_API_KEY;
    const redirectUri = process.env.NEXT_PUBLIC_KAKAO_REDIRECT_URI;

    if (!restApiKey || !redirectUri) {
      alert(
        '.env.local에 NEXT_PUBLIC_KAKAO_REST_API_KEY와 NEXT_PUBLIC_KAKAO_REDIRECT_URI를 설정해주세요.'
      );
      return;
    }

    setIsRedirecting(true);

    const params = new URLSearchParams({
      client_id: restApiKey,
      redirect_uri: redirectUri,
      response_type: 'code',
    });

    window.location.href = `https://kauth.kakao.com/oauth/authorize?${params.toString()}`;
  };

  return (
    <div className="min-h-screen bg-white flex flex-col justify-center items-center px-4">
      <div className="w-full max-w-[420px] bg-white border border-gray-200 rounded-3xl p-8 sm:p-10 text-center">
        <Link href="/" className="inline-block mb-6">
          <Image
            src="/logo.svg/Group 2.svg"
            alt="이리ON 로고"
            width={110}
            height={36}
            className="mx-auto"
            priority
          />
        </Link>

        <h1 className="text-xl sm:text-2xl font-bold text-gray-900 tracking-tight mb-2.5">
          내 창업 조건에 딱 맞는 상가 찾기
        </h1>
        <p className="text-sm text-gray-500 leading-relaxed mb-9">
          카카오 계정으로 3초 만에 시작하고
          <br />
          저장한 매물과 비교 분석 결과를 관리해보세요.
        </p>

        <button
          type="button"
          onClick={handleKakaoLogin}
          disabled={isRedirecting}
          className="w-full py-3.5 px-5 bg-[#FEE500] hover:bg-[#F5DC00] active:bg-[#EBD300] disabled:opacity-60 text-[#191919] font-semibold text-sm sm:text-base rounded-xl flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
        >
          <svg
            className="w-5 h-5 shrink-0"
            viewBox="0 0 24 24"
            fill="#191919"
            aria-hidden="true"
          >
            <path d="M12 3C6.477 3 2 6.463 2 10.731c0 2.723 1.802 5.115 4.518 6.473-.199.742-.721 2.688-.826 3.103-.13.516.189.509.398.37.164-.109 2.607-1.769 3.663-2.487.734.104 1.484.159 2.247.159 5.523 0 10-3.463 10-7.618C22 6.463 17.523 3 12 3z" />
          </svg>
          <span>{isRedirecting ? '카카오로 이동 중...' : '카카오로 시작하기'}</span>
        </button>

        <div className="mt-7 pt-6 border-t border-gray-100">
          <Link
            href="/"
            className="text-xs text-gray-400 hover:text-gray-600 transition-colors"
          >
            메인 화면으로 돌아가기
          </Link>
        </div>
      </div>
    </div>
  );
}