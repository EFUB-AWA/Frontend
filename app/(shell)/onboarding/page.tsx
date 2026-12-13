'use client';

import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

type Step = 'basic' | 'fund' | 'expense';
type DropdownField = 'businessType' | 'subBusinessType' | 'region' | null;

interface IndustryItem {
  industryId: number;
  code: string;
  category: string;
  name: string;
}

interface RegionItem {
  code: string;
  name: string;
}

interface CostBenchmarkResponse {
  costBenchmarkId: number;
  industryId: number;
  monthlyLaborCost: number;
  costOfSalesRate: number;
  monthlyOtherOperatingCost: number;
  monthlyTotalOperatingCost: number;
  benchmarkType: 'INDUSTRY_AVERAGE' | 'OVERALL_AVERAGE' | string;
  externalDataSnapshotIds: number[];
}

interface StartupConditionRequest {
  title: string;
  industryId: number;
  preferredRegionCode: string;
  totalCapital: number;
  availableCapital: number;
  loanAmount: number;
  monthlyLaborCost: number;
  costOfSalesRate: number;
  monthlyOtherOperatingCost: number;
}

interface OnboardingForm {
  title: string;
  businessType: string;
  subBusinessId: number | null;
  subBusinessType: string;
  regionCode: string;
  region: string;
  currentCapital: string;
  availableCapital: string;
  expectedLoan: string;
  expenseMode: 'auto' | 'manual';
  monthlyLabor: string;
  costRate: string;
  monthlyFixed: string;
}

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8080';

// 프로젝트의 토큰 저장 방식(쿠키/Zustand/localStorage 등)에 맞게 수정하세요.
function getAccessToken(): string | null {
  if (typeof window === 'undefined') return null;
  return (
    localStorage.getItem('accessToken') ||
    localStorage.getItem('access_token') ||
    localStorage.getItem('token') ||
    sessionStorage.getItem('accessToken') ||
    sessionStorage.getItem('access_token')
  );
}

async function apiRequest<T>(
  path: string,
  options: RequestInit & { auth?: boolean } = {}
): Promise<T> {
  const { auth = false, headers, ...rest } = options;
  const reqHeaders = new Headers(headers);

  if (!reqHeaders.has('Content-Type') && rest.body) {
    reqHeaders.set('Content-Type', 'application/json');
  }

  if (auth) {
    const token = getAccessToken();
    if (token) {
      reqHeaders.set('Authorization', `Bearer ${token}`);
    }
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...rest,
    headers: reqHeaders,
  });

  if (!res.ok) {
    let errorMessage = `요청 실패 (${res.status})`;
    try {
      const errBody = await res.json();
      if (errBody?.message) {
        errorMessage = errBody.message;
      }
    } catch {
      // JSON 파싱 실패 시 기본 메시지 유지
    }
    throw new Error(errorMessage);
  }

  return res.json();
}

export default function OnboardingPage() {
  const router = useRouter();
  const [isEdit, setIsEdit] = useState(false);
  const [currentStep, setCurrentStep] = useState<Step>('basic');
  const [openDropdown, setOpenDropdown] = useState<DropdownField>(null);
  const dropdownContainerRef = useRef<HTMLDivElement>(null);

  const [industries, setIndustries] = useState<IndustryItem[]>([]);
  const [regions, setRegions] = useState<RegionItem[]>([]);
  const [isLoadingOptions, setIsLoadingOptions] = useState<boolean>(true);
  const [isLoadingBenchmark, setIsLoadingBenchmark] = useState<boolean>(false);
  const [benchmarkType, setBenchmarkType] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [form, setForm] = useState<OnboardingForm>({
    title: '',
    businessType: '',
    subBusinessId: null,
    subBusinessType: '',
    regionCode: '',
    region: '',
    currentCapital: '',
    availableCapital: '',
    expectedLoan: '',
    expenseMode: 'manual',
    monthlyLabor: '',
    costRate: '',
    monthlyFixed: '',
  });

  // 1. 업종 목록 & 2. 지역 목록 초기 조회
  useEffect(() => {
    let isMounted = true;

    async function fetchInitialData() {
      setIsLoadingOptions(true);
      setErrorMsg(null);
      try {
        const [industriesRes, regionsRes] = await Promise.all([
          apiRequest<{ industries: IndustryItem[] }>('/api/industries'),
          apiRequest<{ regions: RegionItem[] }>('/api/regions'),
        ]);

        if (!isMounted) return;
        setIndustries(industriesRes.industries || []);
        setRegions(regionsRes.regions || []);
      } catch (error) {
        if (!isMounted) return;
        const message =
          error instanceof Error
            ? error.message
            : '업종 및 지역 목록을 불러오지 못했습니다.';
        setErrorMsg(message);
      } finally {
        if (isMounted) setIsLoadingOptions(false);
      }
    }

    fetchInitialData();
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
  const params = new URLSearchParams(window.location.search);
  setIsEdit(params.has('edit'));
}, []);

useEffect(() => {
  if (!isEdit || isLoadingOptions) return;

  let isMounted = true;

  async function loadMyCondition() {
    try {
      const mine = await apiRequest<{
        title: string;
        industryId: number;
        preferredRegionCode: string;
        totalCapital: number;
        availableCapital: number;
        loanAmount: number;
        monthlyLaborCost: number;
        costOfSalesRate: number;
        monthlyOtherOperatingCost: number;
      }>('/api/startup-conditions/me', { auth: true });

      if (!isMounted) return;

      const industry = industries.find((item) => item.industryId === mine.industryId);
      const region = regions.find((item) => item.code === mine.preferredRegionCode);

      setForm((prev) => ({
        ...prev,
        title: mine.title ?? '',
        businessType: industry?.category ?? '',
        subBusinessId: mine.industryId,
        subBusinessType: industry?.name ?? '',
        regionCode: mine.preferredRegionCode,
        region: region?.name ?? '',
        currentCapital: String(mine.totalCapital ?? 0),
        availableCapital: String(mine.availableCapital ?? 0),
        expectedLoan: String(mine.loanAmount ?? 0),
        expenseMode: 'manual',
        monthlyLabor: String(mine.monthlyLaborCost ?? 0),
        costRate: String(mine.costOfSalesRate ?? 0),
        monthlyFixed: String(mine.monthlyOtherOperatingCost ?? 0),
      }));
    } catch (error) {
      if (!isMounted) return;
      setErrorMsg(error instanceof Error ? error.message : '창업 조건을 불러오지 못했습니다.');
    }
  }

  loadMyCondition();
  return () => {
    isMounted = false;
  };
}, [isEdit, isLoadingOptions, industries, regions]);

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

  // 대분류(category) 목록 추출
  const businessCategories = useMemo(() => {
    const set = new Set<string>();
    industries.forEach((item) => {
      if (item.category) set.add(item.category);
    });
    return Array.from(set);
  }, [industries]);

  // 선택된 대분류에 해당하는 세부 업종 목록
  const availableSubIndustries = useMemo(() => {
    if (!form.businessType) return [];
    return industries.filter((item) => item.category === form.businessType);
  }, [industries, form.businessType]);

  // 3. 평균 운영비 조회 (GET /api/cost-benchmarks?industryId=...)
  const fetchCostBenchmark = async (industryId: number) => {
    setIsLoadingBenchmark(true);
    setErrorMsg(null);
    try {
      const data = await apiRequest<CostBenchmarkResponse>(
        `/api/cost-benchmarks?industryId=${industryId}`,
        { auth: true }
      );

      setForm((prev) => ({
        ...prev,
        expenseMode: 'auto',
        monthlyLabor: String(data.monthlyLaborCost ?? 0),
        costRate: String(data.costOfSalesRate ?? 0),
        monthlyFixed: String(data.monthlyOtherOperatingCost ?? 0),
      }));
      setBenchmarkType(data.benchmarkType || null);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : '평균 운영비 정보를 불러오지 못했습니다.';
      setErrorMsg(message);
      setForm((prev) => ({ ...prev, expenseMode: 'manual' }));
    } finally {
      setIsLoadingBenchmark(false);
    }
  };

  const handleChange = (field: keyof OnboardingForm, value: string) => {
    if (field === 'monthlyLabor' || field === 'costRate' || field === 'monthlyFixed') {
      setBenchmarkType(null);
    }
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  // 업종 대분류 선택 시 세부 업종 초기화
  const handleSelectBusinessType = (category: string) => {
    setForm((prev) => ({
      ...prev,
      businessType: category,
      subBusinessId: null,
      subBusinessType: '',
    }));
    setBenchmarkType(null);
    setOpenDropdown(null);
  };

  // 세부 업종 선택 시 industryId 저장
  const handleSelectSubIndustry = (item: IndustryItem) => {
    setForm((prev) => ({
      ...prev,
      subBusinessId: item.industryId,
      subBusinessType: item.name,
    }));
    setBenchmarkType(null);
    setOpenDropdown(null);
  };

  // 희망 지역 선택 시 code와 name 저장
  const handleSelectRegion = (regionItem: RegionItem) => {
    setForm((prev) => ({
      ...prev,
      regionCode: regionItem.code,
      region: regionItem.name,
    }));
    setOpenDropdown(null);
  };

  // '업종 평균값으로 계산하기' 탭 클릭 시 API 호출
  const handleSelectExpenseMode = async (mode: 'auto' | 'manual') => {
    if (mode === 'manual') {
      setForm((prev) => ({ ...prev, expenseMode: 'manual' }));
      return;
    }

    if (!form.subBusinessId) {
      alert('1단계(기본 정보)에서 세부 업종을 먼저 선택해 주세요.');
      return;
    }

    await fetchCostBenchmark(form.subBusinessId);
  };

  // 예상 월 운영비: 월 인건비 + 기타 고정비 (매출 원가율 제외)
  const totalExpense =
    Number(form.monthlyLabor || 0) + Number(form.monthlyFixed || 0);

  // 4. 창업 조건 등록 (POST /api/startup-conditions)
  const handleSave = async () => {
    setErrorMsg(null);

    if (!form.title.trim()) {
      alert('창업 조건 제목을 입력해 주세요.');
      setCurrentStep('basic');
      return;
    }
    if (!form.subBusinessId) {
      alert('세부 업종을 선택해 주세요.');
      setCurrentStep('basic');
      return;
    }
    if (!form.regionCode) {
      alert('희망 지역을 선택해 주세요.');
      setCurrentStep('basic');
      return;
    }
    if (!form.availableCapital) {
      alert('창업에 사용할 수 있는 자금을 입력해 주세요.');
      setCurrentStep('fund');
      return;
    }

    const payload: StartupConditionRequest = {
      title: form.title.trim(),
      industryId: form.subBusinessId,
      preferredRegionCode: form.regionCode,
      totalCapital: Number(form.currentCapital || 0),
      availableCapital: Number(form.availableCapital || 0),
      loanAmount: Number(form.expectedLoan || 0),
      monthlyLaborCost: Number(form.monthlyLabor || 0),
      costOfSalesRate: Number(form.costRate || 0),
      monthlyOtherOperatingCost: Number(form.monthlyFixed || 0),
    };

    setIsSubmitting(true);
    try {
      const created = await apiRequest<{
        startupConditionId: number;
        title: string;
        createdAt?: string;
        updatedAt?: string;
      }>(isEdit ? '/api/startup-conditions/me' : '/api/startup-conditions', {
        method: isEdit ? 'PUT' : 'POST',
        auth: true,
        body: JSON.stringify(payload),
      });

      try {
        localStorage.setItem(
          'latestStartupCondition',
          JSON.stringify({ ...created, ...payload })
        );
      } catch {
        // 스토리지 접근 불가 시 무시
      }

      router.push('/home');
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : '창업 조건 등록 중 오류가 발생했습니다.';
      setErrorMsg(message);
      alert(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  // 각 탭 완료 여부
  const isBasicCompleted = Boolean(
    form.title.trim() &&
    form.businessType &&
    form.subBusinessId &&
    form.regionCode
  );
  const isFundCompleted = Boolean(form.availableCapital);

  return (
    <main className="min-h-screen bg-white pb-24">
      {/* 상단 타이틀 영역 */}
      <div className="pt-16 pb-8 text-center px-4">
        <h1 className="text-2xl md:text-3xl font-bold text-gray-900 mb-2">
          {currentStep === 'basic' && '어떤 창업을 준비하고 계신가요?'}
          {currentStep === 'fund' && '창업에 사용할 수 있는 자금을 알려주세요.'}
          {currentStep === 'expense' && '예상 월 운영비를 알려주세요.'}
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
          className={`px-6 py-3 rounded-full font-medium transition-all flex items-center gap-1.5 cursor-pointer ${currentStep === 'basic' || isBasicCompleted
            ? 'bg-[#3b82f6] text-white shadow-sm'
            : 'bg-gray-100 text-gray-400 hover:bg-gray-200'
            }`}
        >
          기본 정보 {isBasicCompleted && currentStep !== 'basic' && '✓'}
        </button>

        <button
          type="button"
          onClick={() => setCurrentStep('fund')}
          className={`px-6 py-3 rounded-full font-medium transition-all flex items-center gap-1.5 cursor-pointer ${currentStep === 'fund' || isFundCompleted
            ? 'bg-[#3b82f6] text-white shadow-sm'
            : 'bg-gray-100 text-gray-400 hover:bg-gray-200'
            }`}
        >
          자금 {isFundCompleted && currentStep !== 'fund' && '✓'}
        </button>

        <button
          type="button"
          onClick={() => setCurrentStep('expense')}
          className={`px-6 py-3 rounded-full font-medium transition-all flex items-center gap-1.5 cursor-pointer ${currentStep === 'expense'
            ? 'bg-[#3b82f6] text-white shadow-sm'
            : 'bg-gray-100 text-gray-400 hover:bg-gray-200'
            }`}
        >
          운영비
        </button>
      </div>

      {/* 메인 콘텐츠 영역 */}
      <div className="max-w-2xl mx-auto bg-white px-4 py-2">
        {errorMsg && (
          <div className="mb-6 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-600">
            {errorMsg}
          </div>
        )}

        {/* Step 1: 기본 정보 */}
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

            {/* 1. 업종(대분류) 드롭다운 리스트 */}
            <div className="flex flex-col gap-2 relative">
              <label className="text-sm font-semibold text-gray-800">업종</label>
              <button
                type="button"
                disabled={isLoadingOptions}
                onClick={() =>
                  setOpenDropdown((prev) =>
                    prev === 'businessType' ? null : 'businessType'
                  )
                }
                className={`w-full px-4 py-3.5 text-left text-sm rounded-xl border bg-white transition-colors flex items-center justify-between cursor-pointer disabled:opacity-60 ${openDropdown === 'businessType'
                  ? 'border-gray-400'
                  : 'border-gray-200 hover:border-gray-300'
                  }`}
              >
                <span
                  className={
                    form.businessType
                      ? 'text-gray-900 font-medium'
                      : 'text-gray-400'
                  }
                >
                  {isLoadingOptions
                    ? '업종 목록을 불러오는 중...'
                    : form.businessType || '업종을 선택해 주세요.'}
                </span>
                <svg
                  className={`w-4 h-4 text-gray-400 transition-transform ${openDropdown === 'businessType' ? 'rotate-180' : ''
                    }`}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M19 9l-7 7-7-7"
                  />
                </svg>
              </button>

              {openDropdown === 'businessType' && (
                <ul className="w-full border border-gray-200 rounded-xl bg-white divide-y divide-gray-200 overflow-hidden shadow-sm">
                  {businessCategories.map((category) => {
                    const isSelected = form.businessType === category;
                    return (
                      <li key={category}>
                        <button
                          type="button"
                          onClick={() => handleSelectBusinessType(category)}
                          className={`w-full px-4 py-3.5 text-left text-sm transition-colors cursor-pointer ${isSelected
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
              <label className="text-sm font-semibold text-gray-800">
                세부 업종
              </label>
              <button
                type="button"
                disabled={isLoadingOptions}
                onClick={() => {
                  if (!form.businessType) {
                    alert('업종을 먼저 선택해 주세요.');
                    return;
                  }
                  setOpenDropdown((prev) =>
                    prev === 'subBusinessType' ? null : 'subBusinessType'
                  );
                }}
                className={`w-full px-4 py-3.5 text-left text-sm rounded-xl border bg-white transition-colors flex items-center justify-between cursor-pointer disabled:opacity-60 ${openDropdown === 'subBusinessType'
                  ? 'border-gray-400'
                  : 'border-gray-200 hover:border-gray-300'
                  }`}
              >
                <span
                  className={
                    form.subBusinessType
                      ? 'text-gray-900 font-medium'
                      : 'text-gray-400'
                  }
                >
                  {form.subBusinessType || '세부 업종을 선택해 주세요.'}
                </span>
                <svg
                  className={`w-4 h-4 text-gray-400 transition-transform ${openDropdown === 'subBusinessType' ? 'rotate-180' : ''
                    }`}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M19 9l-7 7-7-7"
                  />
                </svg>
              </button>

              {openDropdown === 'subBusinessType' && (
                <ul className="w-full border border-gray-200 rounded-xl bg-white divide-y divide-gray-200 overflow-hidden shadow-sm max-h-60 overflow-y-auto">
                  {availableSubIndustries.map((sub) => {
                    const isSelected = form.subBusinessId === sub.industryId;
                    return (
                      <li key={sub.industryId}>
                        <button
                          type="button"
                          onClick={() => handleSelectSubIndustry(sub)}
                          className={`w-full px-4 py-3.5 text-left text-sm transition-colors cursor-pointer ${isSelected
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
              <label className="text-sm font-semibold text-gray-800">
                희망 지역
              </label>
              <button
                type="button"
                disabled={isLoadingOptions}
                onClick={() =>
                  setOpenDropdown((prev) =>
                    prev === 'region' ? null : 'region'
                  )
                }
                className={`w-full px-4 py-3.5 text-left text-sm rounded-xl border bg-white transition-colors flex items-center justify-between cursor-pointer disabled:opacity-60 ${openDropdown === 'region'
                  ? 'border-gray-400'
                  : 'border-gray-200 hover:border-gray-300'
                  }`}
              >
                <span
                  className={
                    form.region ? 'text-gray-900 font-medium' : 'text-gray-400'
                  }
                >
                  {isLoadingOptions
                    ? '지역 목록을 불러오는 중...'
                    : form.region || '창업 희망 지역을 선택해 주세요.'}
                </span>
                <svg
                  className={`w-4 h-4 text-gray-400 transition-transform ${openDropdown === 'region' ? 'rotate-180' : ''
                    }`}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M19 9l-7 7-7-7"
                  />
                </svg>
              </button>

              {openDropdown === 'region' && (
                <ul className="w-full border border-gray-200 rounded-xl bg-white divide-y divide-gray-200 overflow-hidden shadow-sm max-h-60 overflow-y-auto">
                  {regions.map((regionItem) => {
                    const isSelected = form.regionCode === regionItem.code;
                    return (
                      <li key={regionItem.code}>
                        <button
                          type="button"
                          onClick={() => handleSelectRegion(regionItem)}
                          className={`w-full px-4 py-3.5 text-left text-sm transition-colors cursor-pointer ${isSelected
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
                type="number"
                placeholder="숫자만 입력 (원)"
                unit="원"
                value={form.currentCapital}
                onChange={(e) => handleChange('currentCapital', e.target.value)}
              />
            </div>

            <div className="flex flex-col gap-2">
              <label className="text-sm font-semibold text-gray-800">
                창업에 사용할 수 있는 자금
              </label>
              <Input
                type="number"
                placeholder="숫자만 입력 (원)"
                unit="원"
                value={form.availableCapital}
                onChange={(e) =>
                  handleChange('availableCapital', e.target.value)
                }
              />
            </div>

            <div className="flex flex-col gap-2">
              <label className="text-sm font-semibold text-gray-800">
                대출 예정 금액
              </label>
              <Input
                type="number"
                placeholder="숫자만 입력 (원)"
                unit="원"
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
                disabled={isLoadingBenchmark}
                className={`flex-1 py-3 rounded-lg text-sm font-medium transition-all cursor-pointer disabled:opacity-60 ${form.expenseMode === 'auto'
                  ? 'bg-white text-blue-600 shadow-sm border border-blue-200'
                  : 'text-gray-500 hover:text-gray-800 border border-transparent'
                  }`}
                onClick={() => handleSelectExpenseMode('auto')}
              >
                {isLoadingBenchmark
                  ? '평균값 불러오는 중...'
                  : '업종 평균값으로 계산하기'}
              </button>
              <button
                type="button"
                className={`flex-1 py-3 rounded-lg text-sm font-medium transition-all cursor-pointer ${form.expenseMode === 'manual'
                  ? 'bg-white text-blue-600 shadow-sm border border-blue-200'
                  : 'text-gray-500 hover:text-gray-800 border border-transparent'
                  }`}
                onClick={() => handleSelectExpenseMode('manual')}
              >
                직접 입력하기
              </button>
            </div>

            {benchmarkType === 'OVERALL_AVERAGE' && (
              <p className="text-xs text-blue-600 bg-blue-50 px-3.5 py-2 rounded-lg">
                선택한 업종에 일치하는 별도 통계가 없어 서울시 전산업 평균값이
                적용되었습니다. 필요한 항목은 직접 수정할 수 있습니다.
              </p>
            )}

            <div className="flex flex-col gap-2">
              <label className="text-sm font-semibold text-gray-800">
                월 인건비
              </label>
              <Input
                type="number"
                placeholder="숫자만 입력 (원)"
                unit="원"
                value={form.monthlyLabor}
                onChange={(e) => handleChange('monthlyLabor', e.target.value)}
              />
            </div>

            <div className="flex flex-col gap-2">
              <label className="text-sm font-semibold text-gray-800">
                매출 원가율
              </label>
              <Input
                type="number"
                step="0.01"
                placeholder="숫자만 입력 (%)"
                unit="%"
                value={form.costRate}
                onChange={(e) => handleChange('costRate', e.target.value)}
              />
            </div>

            <div className="flex flex-col gap-2">
              <label className="text-sm font-semibold text-gray-800">
                기타 고정비 (임대료, 관리비 등)
              </label>
              <Input
                type="number"
                placeholder="숫자만 입력 (원)"
                unit="원"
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
                  원
                </div>
                <div className="text-xs text-gray-500">
                  인건비 {Number(form.monthlyLabor || 0).toLocaleString()} 원 +
                  기타 고정비 {Number(form.monthlyFixed || 0).toLocaleString()}{' '}
                  원
                </div>
              </div>
            </div>

            <div className="flex justify-center gap-4 pt-8">
              <Button
                variant="gray"
                onClick={() => setCurrentStep('fund')}
                disabled={isSubmitting}
                className="w-1/2 md:w-40 py-3.5 rounded-xl font-medium bg-gray-100 text-gray-700 hover:bg-gray-200"
              >
                이전
              </Button>
              <Button
                variant="black"
                onClick={handleSave}
                disabled={isSubmitting}
                className="w-1/2 md:w-40 py-3.5 rounded-xl font-medium bg-[#111] text-white hover:bg-black disabled:opacity-60"
              >
                {isSubmitting ? '저장 중...' : '저장하기'}
              </Button>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}