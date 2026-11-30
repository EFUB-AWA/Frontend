// app/(shell)/onboarding/page.tsx
'use client';

import React, { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

type Step = 'basic' | 'fund' | 'expense';
type DropdownField = 'businessType' | 'subBusinessType' | 'region' | null;

interface OnboardingForm {
  title: string;
  businessType: string;
  subBusinessType: string;
  region: string;
  currentCapital: string;
  availableCapital: string;
  expectedLoan: string;
  expenseMode: 'auto' | 'manual';
  monthlyLabor: string;
  costRate: string;
  monthlyFixed: string;
}

// 추후 GET /api/industries, GET /api/regions 응답 구조에 맞춰 바로 교체 가능한 목업 데이터
const BUSINESS_CATEGORIES = ['외식업', '서비스업', '소매업'] as const;

const SUB_INDUSTRIES_MAP: Record<string, { id: number; name: string }[]> = {
  외식업: [
    { id: 1, name: '카페/디저트' },
    { id: 2, name: '한식' },
    { id: 3, name: '일식/중식/양식' },
    { id: 4, name: '주점/호프' },
  ],
  서비스업: [
    { id: 5, name: '미용/네일' },
    { id: 6, name: '운동/필라테스' },
    { id: 7, name: '스터디카페/독서실' },
    { id: 8, name: '세탁/수선' },
  ],
  소매업: [
    { id: 9, name: '소품샵/잡화' },
    { id: 10, name: '의류/패션' },
    { id: 11, name: '편의점/슈퍼마켓' },
    { id: 12, name: '꽃집/식물' },
  ],
};

const REGION_OPTIONS = [
  { code: '11440', name: '마포구' },
  { code: '11410', name: '서대문구' },
  { code: '11200', name: '성동구' },
  { code: '11680', name: '강남구' },
];

export default function OnboardingPage() {
  const router = useRouter();
  const [currentStep, setCurrentStep] = useState<Step>('basic');
  const [openDropdown, setOpenDropdown] = useState<DropdownField>(null);
  const dropdownContainerRef = useRef<HTMLDivElement>(null);

  const [form, setForm] = useState<OnboardingForm>({
    title: '',
    businessType: '',
    subBusinessType: '',
    region: '',
    currentCapital: '',
    availableCapital: '',
    expectedLoan: '',
    expenseMode: 'manual',
    monthlyLabor: '',
    costRate: '',
    monthlyFixed: '',
  });

  // 드롭다운 바깥 클릭 시 자동 닫기
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        dropdownContainerRef.current &&
        !dropdownContainerRef.current.contains(e.target as Node)
      ) {
        setOpenDropdown(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleChange = (field: keyof OnboardingForm, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  // 업종 선택 시 세부 업종 초기화
  const handleSelectBusinessType = (category: string) => {
    setForm((prev) => ({
      ...prev,
      businessType: category,
      subBusinessType: '',
    }));
    setOpenDropdown(null);
  };

  // 예상 월 운영비: 월 인건비 + 기타 고정비 (매출 원가율 제외)[cite: 9]
  const totalExpense =
    Number(form.monthlyLabor || 0) + Number(form.monthlyFixed || 0);

  // 저장하기 클릭 시 데이터 저장 후 홈(/home)으로 이동
  const handleSave = () => {
    const savedPayload = {
      ...form,
      totalExpense,
      savedAt: new Date().toISOString(),
    };

    try {
      const existingRaw = localStorage.getItem('onboardingConditions');
      const existingList = existingRaw ? JSON.parse(existingRaw) : [];
      const updatedList = Array.isArray(existingList)
        ? [savedPayload, ...existingList]
        : [savedPayload];

      localStorage.setItem('onboardingConditions', JSON.stringify(updatedList));
      localStorage.setItem('latestOnboardingCondition', JSON.stringify(savedPayload));
    } catch (error) {
      console.error('온보딩 정보 로컬 저장 실패:', error);
    }

    router.push('/home');
  };

  // 각 탭이 완료되었는지 여부 확인
  const isBasicCompleted = Boolean(
    form.title && form.businessType && form.subBusinessType && form.region
  );
  const isFundCompleted = Boolean(form.availableCapital);

  // 현재 선택된 업종에 해당하는 세부 업종 리스트
  const availableSubIndustries = form.businessType
    ? SUB_INDUSTRIES_MAP[form.businessType] || []
    : [];

  return (
    <main className="min-h-screen bg-white pb-24">
      {/* 상단 타이틀 영역 */}
      <div className="pt-16 pb-8 text-center px-4">
        <h1 className="text-2xl md:text-3xl font-bold text-gray-900 mb-2">
          {currentStep === 'basic' && '어떤 창업을 준비하고 계신가요?'}
          {currentStep === 'fund' && '창업에 사용할 수 있는 자금을 알려주세요.'}
          {currentStep === 'expense' && '창업에 사용할 수 있는 자금을 알려주세요.'}
        </h1>
        <p className="text-sm text-gray-500">
          {currentStep === 'basic' && '기본 정보를 먼저 알려주세요.'}
          {currentStep === 'fund' && '자금 정보를 입력해주세요.'}
          {currentStep === 'expense' && '예상치로 작성해도 괜찮아요.'}
        </p>
      </div>

      {/* 상단 탭 네비게이션 */}
      <div className="flex justify-center items-center gap-3 mb-10 px-4">
        <button
          type="button"
          onClick={() => setCurrentStep('basic')}
          className={`px-6 py-3 rounded-full font-medium transition-all flex items-center gap-1.5 cursor-pointer ${
            currentStep === 'basic' || isBasicCompleted
              ? 'bg-[#3b82f6] text-white shadow-sm'
              : 'bg-gray-100 text-gray-400 hover:bg-gray-200'
          }`}
        >
          기본 정보 {isBasicCompleted && currentStep !== 'basic' && '✓'}
        </button>

        <button
          type="button"
          onClick={() => setCurrentStep('fund')}
          className={`px-6 py-3 rounded-full font-medium transition-all flex items-center gap-1.5 cursor-pointer ${
            currentStep === 'fund' || isFundCompleted
              ? 'bg-[#3b82f6] text-white shadow-sm'
              : 'bg-gray-100 text-gray-400 hover:bg-gray-200'
          }`}
        >
          자금 {isFundCompleted && currentStep !== 'fund' && '✓'}
        </button>

        <button
          type="button"
          onClick={() => setCurrentStep('expense')}
          className={`px-6 py-3 rounded-full font-medium transition-all flex items-center gap-1.5 cursor-pointer ${
            currentStep === 'expense'
              ? 'bg-[#3b82f6] text-white shadow-sm'
              : 'bg-gray-100 text-gray-400 hover:bg-gray-200'
          }`}
        >
          운영비
        </button>
      </div>

      {/* 메인 콘텐츠 영역 */}
      <div className="max-w-2xl mx-auto bg-white px-4 py-2">
        {/* Step 1: 기본 정보 (리스트 선택 UI 적용) */}
        {currentStep === 'basic' && (
          <div ref={dropdownContainerRef} className="flex flex-col gap-6">
            {/* 창업 조건 제목 */}
            <div className="flex flex-col gap-2">
              <label className="text-sm font-semibold text-gray-800">
                창업 조건 제목
              </label>
              <Input
                placeholder="20261010 연남동"
                value={form.title}
                onChange={(e) => handleChange('title', e.target.value)}
                helperText="이름을 구별할 수 있도록 작성해주세요."
              />
            </div>

            {/* 1. 업종 드롭다운 리스트 */}
            <div className="flex flex-col gap-2 relative">
              <label className="text-sm font-semibold text-gray-800">업종</label>
              <button
                type="button"
                onClick={() =>
                  setOpenDropdown((prev) =>
                    prev === 'businessType' ? null : 'businessType'
                  )
                }
                className={`w-full px-4 py-3.5 text-left text-sm rounded-xl border bg-white transition-colors flex items-center justify-between cursor-pointer ${
                  openDropdown === 'businessType'
                    ? 'border-gray-400'
                    : 'border-gray-200 hover:border-gray-300'
                }`}
              >
                <span className={form.businessType ? 'text-gray-900 font-medium' : 'text-gray-400'}>
                  {form.businessType || '업종을 선택해 주세요.'}
                </span>
                <svg
                  className={`w-4 h-4 text-gray-400 transition-transform ${
                    openDropdown === 'businessType' ? 'rotate-180' : ''
                  }`}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                </svg>
              </button>

              {openDropdown === 'businessType' && (
                <ul className="w-full border border-gray-200 rounded-xl bg-white divide-y divide-gray-200 overflow-hidden shadow-sm">
                  {BUSINESS_CATEGORIES.map((category) => {
                    const isSelected = form.businessType === category;
                    return (
                      <li key={category}>
                        <button
                          type="button"
                          onClick={() => handleSelectBusinessType(category)}
                          className={`w-full px-4 py-3.5 text-left text-sm transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-gray-100 font-semibold text-gray-900'
                              : 'text-gray-800 hover:bg-gray-50'
                          }`}
                        >
                          {category}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {/* 2. 세부 업종 드롭다운 리스트 */}
            <div className="flex flex-col gap-2 relative">
              <label className="text-sm font-semibold text-gray-800">세부 업종</label>
              <button
                type="button"
                onClick={() => {
                  if (!form.businessType) {
                    alert('업종을 먼저 선택해 주세요.');
                    return;
                  }
                  setOpenDropdown((prev) =>
                    prev === 'subBusinessType' ? null : 'subBusinessType'
                  );
                }}
                className={`w-full px-4 py-3.5 text-left text-sm rounded-xl border bg-white transition-colors flex items-center justify-between cursor-pointer ${
                  openDropdown === 'subBusinessType'
                    ? 'border-gray-400'
                    : 'border-gray-200 hover:border-gray-300'
                }`}
              >
                <span className={form.subBusinessType ? 'text-gray-900 font-medium' : 'text-gray-400'}>
                  {form.subBusinessType || '세부 업종을 선택해 주세요.'}
                </span>
                <svg
                  className={`w-4 h-4 text-gray-400 transition-transform ${
                    openDropdown === 'subBusinessType' ? 'rotate-180' : ''
                  }`}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                </svg>
              </button>

              {openDropdown === 'subBusinessType' && (
                <ul className="w-full border border-gray-200 rounded-xl bg-white divide-y divide-gray-200 overflow-hidden shadow-sm">
                  {availableSubIndustries.map((sub) => {
                    const isSelected = form.subBusinessType === sub.name;
                    return (
                      <li key={sub.id}>
                        <button
                          type="button"
                          onClick={() => {
                            handleChange('subBusinessType', sub.name);
                            setOpenDropdown(null);
                          }}
                          className={`w-full px-4 py-3.5 text-left text-sm transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-gray-100 font-semibold text-gray-900'
                              : 'text-gray-800 hover:bg-gray-50'
                          }`}
                        >
                          {sub.name}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {/* 3. 희망 지역 드롭다운 리스트 */}
            <div className="flex flex-col gap-2 relative">
              <label className="text-sm font-semibold text-gray-800">희망 지역</label>
              <button
                type="button"
                onClick={() =>
                  setOpenDropdown((prev) => (prev === 'region' ? null : 'region'))
                }
                className={`w-full px-4 py-3.5 text-left text-sm rounded-xl border bg-white transition-colors flex items-center justify-between cursor-pointer ${
                  openDropdown === 'region'
                    ? 'border-gray-400'
                    : 'border-gray-200 hover:border-gray-300'
                }`}
              >
                <span className={form.region ? 'text-gray-900 font-medium' : 'text-gray-400'}>
                  {form.region || '창업 희망 지역을 선택해 주세요.'}
                </span>
                <svg
                  className={`w-4 h-4 text-gray-400 transition-transform ${
                    openDropdown === 'region' ? 'rotate-180' : ''
                  }`}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                </svg>
              </button>

              {openDropdown === 'region' && (
                <ul className="w-full border border-gray-200 rounded-xl bg-white divide-y divide-gray-200 overflow-hidden shadow-sm">
                  {REGION_OPTIONS.map((regionItem) => {
                    const isSelected = form.region === regionItem.name;
                    return (
                      <li key={regionItem.code}>
                        <button
                          type="button"
                          onClick={() => {
                            handleChange('region', regionItem.name);
                            setOpenDropdown(null);
                          }}
                          className={`w-full px-4 py-3.5 text-left text-sm transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-gray-100 font-semibold text-gray-900'
                              : 'text-gray-800 hover:bg-gray-50'
                          }`}
                        >
                          {regionItem.name}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {/* 버튼 가운데 정렬 */}
            <div className="flex justify-center pt-8">
              <Button
                variant="black"
                onClick={() => setCurrentStep('fund')}
                className="w-full md:w-auto px-12 py-3.5 rounded-xl font-medium bg-[#111] text-white hover:bg-black"
              >
                다음으로
              </Button>
            </div>
          </div>
        )}

        {/* Step 2: 자금 정보 */}
        {currentStep === 'fund' && (
          <div className="flex flex-col gap-6">
            <div className="flex flex-col gap-2">
              <label className="text-sm font-semibold text-gray-800">
                현재 내가 보유하고 있는 자금
              </label>
              <Input
                placeholder="숫자만 입력"
                unit="0원"
                value={form.currentCapital}
                onChange={(e) => handleChange('currentCapital', e.target.value)}
              />
            </div>

            <div className="flex flex-col gap-2">
              <label className="text-sm font-semibold text-gray-800">
                창업에 사용할 수 있는 자금
              </label>
              <Input
                placeholder="숫자만 입력"
                unit="0원"
                value={form.availableCapital}
                onChange={(e) => handleChange('availableCapital', e.target.value)}
              />
            </div>

            <div className="flex flex-col gap-2">
              <label className="text-sm font-semibold text-gray-800">
                대출 예정 금액
              </label>
              <Input
                placeholder="숫자만 입력"
                unit="0원"
                value={form.expectedLoan}
                onChange={(e) => handleChange('expectedLoan', e.target.value)}
              />
            </div>

            <div className="flex justify-center gap-4 pt-8">
              <Button
                variant="gray"
                onClick={() => setCurrentStep('basic')}
                className="w-1/2 md:w-40 py-3.5 rounded-xl font-medium bg-gray-100 text-gray-700 hover:bg-gray-200"
              >
                이전
              </Button>
              <Button
                variant="black"
                onClick={() => setCurrentStep('expense')}
                className="w-1/2 md:w-40 py-3.5 rounded-xl font-medium bg-[#111] text-white hover:bg-black"
              >
                다음으로
              </Button>
            </div>
          </div>
        )}

        {/* Step 3: 운영비 */}
        {currentStep === 'expense' && (
          <div className="flex flex-col gap-6">
            <div className="flex gap-2 p-1 bg-gray-50/60 rounded-xl mb-2">
              <button
                type="button"
                className={`flex-1 py-3 rounded-lg text-sm font-medium transition-all ${
                  form.expenseMode === 'auto'
                    ? 'bg-white text-blue-600 shadow-sm border border-blue-200'
                    : 'text-gray-500 hover:text-gray-800 border border-transparent'
                }`}
                onClick={() => handleChange('expenseMode', 'auto')}
              >
                업종 평균값으로 계산하기
              </button>
              <button
                type="button"
                className={`flex-1 py-3 rounded-lg text-sm font-medium transition-all ${
                  form.expenseMode === 'manual'
                    ? 'bg-white text-blue-600 shadow-sm border border-blue-200'
                    : 'text-gray-500 hover:text-gray-800 border border-transparent'
                }`}
                onClick={() => handleChange('expenseMode', 'manual')}
              >
                직접 입력하기
              </button>
            </div>

            <div className="flex flex-col gap-2">
              <label className="text-sm font-semibold text-gray-800">월 인건비</label>
              <Input
                placeholder="숫자만 입력"
                unit="0원"
                value={form.monthlyLabor}
                onChange={(e) => handleChange('monthlyLabor', e.target.value)}
              />
            </div>

            <div className="flex flex-col gap-2">
              <label className="text-sm font-semibold text-gray-800">매출 원가율</label>
              <Input
                placeholder="숫자만 입력"
                unit="0%"
                value={form.costRate}
                onChange={(e) => handleChange('costRate', e.target.value)}
              />
            </div>

            <div className="flex flex-col gap-2">
              <label className="text-sm font-semibold text-gray-800">
                기타 고정비 (임대료, 관리비 등)
              </label>
              <Input
                placeholder="숫자만 입력"
                unit="0원"
                value={form.monthlyFixed}
                onChange={(e) => handleChange('monthlyFixed', e.target.value)}
              />
            </div>

            <div className="mt-4 p-5 bg-gray-50/80 rounded-2xl border border-gray-100 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-gray-800 flex items-center gap-1.5">
                  🧮 예상 월 운영비
                </span>
                <span className="text-xs text-gray-400 bg-gray-200/60 px-2.5 py-0.5 rounded-md">
                  자동계산
                </span>
              </div>
              <div className="flex flex-col md:flex-row md:items-center justify-between pt-2 border-t border-gray-200/60 gap-2">
                <div className="text-xl font-bold text-gray-900">
                  총{' '}
                  <span className="text-blue-600 font-extrabold">
                    {totalExpense.toLocaleString()}
                  </span>{' '}
                  만원
                </div>
                <div className="text-xs text-gray-500">
                  인건비 {form.monthlyLabor || 0} 만원 + 기타 고정비{' '}
                  {form.monthlyFixed || 0} 만원
                </div>
              </div>
            </div>

            <div className="flex justify-center gap-4 pt-8">
              <Button
                variant="gray"
                onClick={() => setCurrentStep('fund')}
                className="w-1/2 md:w-40 py-3.5 rounded-xl font-medium bg-gray-100 text-gray-700 hover:bg-gray-200"
              >
                이전
              </Button>
              <Button
                variant="black"
                onClick={handleSave}
                className="w-1/2 md:w-40 py-3.5 rounded-xl font-medium bg-[#111] text-white hover:bg-black"
              >
                저장하기
              </Button>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}