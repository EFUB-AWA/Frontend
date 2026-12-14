// app/(shell)/home/page.tsx
'use client';

import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';

interface ConditionItem {
  id: string;
  date: string;
  title: string;
  category: string;
  location: string;
  budget: string;
  isLiked: boolean;
}

interface PropertyItem {
  id: string;
  date: string;
  title: string;
  address: string;
  addressDetail: string;
  mappingStatus: string;
  isLiked: boolean;
}

interface StartupConditionResponse {
  startupConditionId: number;
  title: string;
  industryId?: number;
  industryName?: string;
  preferredRegionCode?: string;
  preferredRegionName?: string;
  totalCapital?: number;
  availableCapital?: number;
  loanAmount?: number;
  monthlyLaborCost?: number;
  costOfSalesRate?: number;
  monthlyOtherOperatingCost?: number;
  monthlyTotalOperatingCost?: number;
  createdAt?: string;
  updatedAt?: string;
}

interface PropertyListResponse {
  properties?: Array<{
    propertyId: number;
    name: string;
    address: string;
    addressDetail?: string | null;
    mappingStatus?: string;
    createdAt?: string;
    updatedAt?: string;
  }>;
  total?: number;
}

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? '';
let reissuePromise: Promise<string | null> | null = null;

function clearAuthAndGoLogin() {
  if (typeof window === 'undefined') return;
  localStorage.removeItem('accessToken');
  localStorage.removeItem('authUser');
  // window.location.replace('/login');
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

function formatDate(raw?: string): string {
  if (!raw) return '2026.10.10';
  const normalized = raw.slice(0, 10).replace(/-/g, '.');
  return normalized || '2026.10.10';
}

function formatCapital(amount?: number): string {
  if (typeof amount !== 'number' || Number.isNaN(amount)) return '가용자금 정보 없음';
  return `가용자금 ${amount.toLocaleString('ko-KR')}원`;
}

function mapConditionItem(data: StartupConditionResponse): ConditionItem {
  return {
    id: String(data.startupConditionId),
    date: formatDate(data.createdAt ?? data.updatedAt),
    title: data.title || '조건 제목',
    category: data.industryName || '업종 미지정',
    location: data.preferredRegionName || '지역 미지정',
    budget: formatCapital(data.availableCapital),
    isLiked: false,
  };
}

function mapPropertyItems(data: PropertyListResponse): PropertyItem[] {
  const list = Array.isArray(data.properties) ? data.properties : [];
  return list.map((prop) => ({
    id: String(prop.propertyId),
    date: formatDate(prop.createdAt ?? prop.updatedAt),
    title: prop.name || '상가 매물',
    address: prop.address || '주소 정보 없음',
    addressDetail: prop.addressDetail ?? '',
    mappingStatus: prop.mappingStatus || 'MAPPED',
    isLiked: false,
  }));
}

export default function HomeDashboardPage() {
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<'conditions' | 'properties'>('conditions');
  const [conditions, setConditions] = useState<ConditionItem[]>([]);
  const [properties, setProperties] = useState<PropertyItem[]>([]);
  const [propertyTotal, setPropertyTotal] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [onlyLiked, setOnlyLiked] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);

  const [deleteTarget, setDeleteTarget] = useState<{
    type: 'condition' | 'property';
    id: string;
  } | null>(null);

  const [showToast, setShowToast] = useState(false);

  const fetchDashboardData = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);

    try {
      const condRes = await authFetch('/api/startup-conditions/me');

      if (condRes.status === 404) {
        setConditions([]);
        setProperties([]);
        setPropertyTotal(0);
        return;
      }

      if (!condRes.ok) {
        const errJson = await condRes.json().catch(() => null);
        throw new Error(errJson?.message || `창업 조건 조회 실패 (${condRes.status})`);
      }

      const condJson = (await condRes.json()) as StartupConditionResponse;
      const mappedCondition = mapConditionItem(condJson);
      setConditions([mappedCondition]);

      const propRes = await authFetch(
        `/api/startup-conditions/${encodeURIComponent(mappedCondition.id)}/properties`
      );

      if (!propRes.ok) {
        const errJson = await propRes.json().catch(() => null);
        throw new Error(errJson?.message || `후보 매물 조회 실패 (${propRes.status})`);
      }

      const propJson = (await propRes.json()) as PropertyListResponse;
      setProperties(mapPropertyItems(propJson));
      setPropertyTotal(
        typeof propJson.total === 'number'
          ? propJson.total
          : (propJson.properties?.length ?? 0)
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : '데이터를 불러오는 중 오류가 발생했습니다.'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  async function openPropertyResult(propertyId: string) {
    const listRes = await authFetch("/api/analyses");
    if (!listRes.ok) return;

    const json = await listRes.json();
    const analyses = Array.isArray(json.analyses) ? json.analyses : [];

    for (const run of analyses) {
      if (run.status && run.status !== "COMPLETED") continue;
      const rows = Array.isArray(run.properties) ? run.properties : [];
      const row = rows.find(
        (property: { candidatePropertyId?: number; propertyId?: number }) =>
          String(property.candidatePropertyId ?? property.propertyId) === propertyId,
      );
      if (!row) continue;

      if (row.propertyAnalysisId) {
        router.push(`/analysis/${row.propertyAnalysisId}`);
        return;
      }

      const analysisId = run.analysisId ?? run.analysisRunId;
      if (!analysisId) continue;

      const detailRes = await authFetch(`/api/analysis/${analysisId}`);
      if (!detailRes.ok) continue;

      const detail = await detailRes.json();
      const detailRow = (detail.properties ?? []).find(
        (property: { propertyId?: number; candidatePropertyId?: number }) =>
          String(property.propertyId ?? property.candidatePropertyId) === propertyId,
      );
      if (detailRow?.propertyAnalysisId) {
        router.push(`/analysis/${detailRow.propertyAnalysisId}`);
        return;
      }
    }
  }

  const handleTabChange = (tab: 'conditions' | 'properties') => {
    setActiveTab(tab);
    setSearchQuery('');
    setOnlyLiked(false);
    setCurrentPage(1);
  };

  const toggleConditionLike = (id: string) => {
    setConditions((prev) =>
      prev.map((item) => (item.id === id ? { ...item, isLiked: !item.isLiked } : item))
    );
  };

  const togglePropertyLike = (id: string) => {
    setProperties((prev) =>
      prev.map((item) => (item.id === id ? { ...item, isLiked: !item.isLiked } : item))
    );
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;

    if (deleteTarget.type === 'condition') {
      setConditions((prev) => prev.filter((item) => item.id !== deleteTarget.id));
    } else {
      setProperties((prev) => {
        const next = prev.filter((item) => item.id !== deleteTarget.id);
        setPropertyTotal((total) => Math.max(0, total - (prev.length - next.length)));
        return next;
      });
    }

    setDeleteTarget(null);
    setShowToast(true);

    setTimeout(() => {
      setShowToast(false);
    }, 2500);
  };

  const filteredConditions = useMemo(() => {
    return conditions.filter((item) => {
      const matchesSearch =
        item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.location.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.category.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesLike = onlyLiked ? item.isLiked : true;
      return matchesSearch && matchesLike;
    });
  }, [conditions, searchQuery, onlyLiked]);

  const filteredProperties = useMemo(() => {
    return properties.filter((item) => {
      const matchesSearch =
        item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.address.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.addressDetail.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesLike = onlyLiked ? item.isLiked : true;
      return matchesSearch && matchesLike;
    });
  }, [properties, searchQuery, onlyLiked]);

  return (
    <div className="min-h-screen bg-white pt-12 pb-24 relative">
      <div className="max-w-5xl mx-auto px-4 sm:px-6">
        <header className="mb-8">
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 tracking-tight mb-2">
            내 창업 한 눈에 보기
          </h1>
          <p className="text-sm text-gray-500">
            저장한 창업 조건과 관심 매물을 한 곳에서 관리할 수 있어요.
          </p>
        </header>

        <section className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-10">
          <div
            onClick={() => handleTabChange('conditions')}
            className="bg-[#F0F6FF] rounded-2xl p-6 cursor-pointer transition-all hover:bg-[#E6F0FF]"
          >
            <p className="text-xs font-medium text-gray-600 mb-2">등록된 조건</p>
            <p className="text-2xl sm:text-3xl font-extrabold text-[#1D74F5]">
              {conditions.length}건
            </p>
          </div>

          <div
            onClick={() => handleTabChange('properties')}
            className="bg-[#F0F6FF] rounded-2xl p-6 cursor-pointer transition-all hover:bg-[#E6F0FF]"
          >
            <p className="text-xs font-medium text-gray-600 mb-2">저장한 매물</p>
            <p className="text-2xl sm:text-3xl font-extrabold text-[#1D74F5]">
              {propertyTotal}건
            </p>
          </div>
        </section>

        <div className="flex border-b border-gray-200 mb-6">
          <button
            type="button"
            onClick={() => handleTabChange('conditions')}
            className={`px-6 py-3 text-sm font-semibold transition-all relative cursor-pointer ${activeTab === 'conditions'
              ? 'text-[#1D74F5]'
              : 'text-gray-600 hover:text-gray-900'
              }`}
          >
            내 조건 목록
            {activeTab === 'conditions' && (
              <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#1D74F5]" />
            )}
          </button>

          <button
            type="button"
            onClick={() => handleTabChange('properties')}
            className={`px-6 py-3 text-sm font-semibold transition-all relative cursor-pointer ${activeTab === 'properties'
              ? 'text-[#1D74F5]'
              : 'text-gray-600 hover:text-gray-900'
              }`}
          >
            내 매물 목록
            {activeTab === 'properties' && (
              <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#1D74F5]" />
            )}
          </button>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div className="flex flex-wrap items-center gap-4">
            <div className="relative w-64 sm:w-72">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="검색어를 입력해주세요"
                className="w-full pl-4 pr-10 py-2.5 bg-[#F4F5F7] text-sm text-gray-900 placeholder-gray-400 rounded-full focus:outline-none focus:ring-2 focus:ring-blue-500/30"
              />
              <svg
                className="w-4 h-4 text-gray-500 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                viewBox="0 0 24 24"
              >
                <circle cx="11" cy="11" r="8" />
                <path strokeLinecap="round" d="M21 21l-4.35-4.35" />
              </svg>
            </div>

            <button
              type="button"
              onClick={() => setOnlyLiked((prev) => !prev)}
              className="flex items-center gap-1.5 text-xs sm:text-sm text-gray-600 hover:text-gray-900 cursor-pointer select-none"
            >
              <span
                className={`w-4 h-4 rounded-full flex items-center justify-center border transition-colors ${onlyLiked
                  ? 'bg-[#1D74F5] border-[#1D74F5] text-white'
                  : 'border-gray-300 text-gray-400 bg-white'
                  }`}
              >
                <svg className="w-2.5 h-2.5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              </span>
              <span>{activeTab === 'conditions' ? '관심 조건만 보기' : '관심 매물만 보기'}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() =>
              router.push(activeTab === 'conditions' ? '/onboarding' : '/listings/new')
            }
            className="self-start sm:self-auto px-4 py-2.5 bg-[#18181B] hover:bg-black text-white text-xs sm:text-sm font-medium rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <span className="text-base leading-none">+</span>
            <span>{activeTab === 'conditions' ? '분석 정보 추가하기' : '매물 정보 추가하기'}</span>
          </button>
        </div>

        <section className="space-y-3">
          {isLoading ? (
            <div className="py-16 text-center text-sm text-gray-400 border border-dashed border-gray-200 rounded-2xl">
              데이터를 불러오는 중입니다...
            </div>
          ) : errorMessage ? (
            <div className="py-12 px-4 text-center border border-red-200 bg-red-50/40 rounded-2xl">
              <p className="text-sm text-red-600 mb-3">{errorMessage}</p>
              <button
                type="button"
                onClick={fetchDashboardData}
                className="px-4 py-2 bg-[#18181B] text-white text-xs font-medium rounded-lg cursor-pointer"
              >
                다시 시도
              </button>
            </div>
          ) : activeTab === 'conditions' ? (
            filteredConditions.length > 0 ? (
              filteredConditions.map((item, idx) => {
                const showDateHeader = idx === 0;
                return (
                  <React.Fragment key={item.id}>
                    {showDateHeader && (
                      <p className="text-xs font-bold text-gray-700 pt-2 pb-1">
                        {item.date}
                      </p>
                    )}
                    <div className="border border-gray-200 rounded-2xl px-6 py-5 flex items-center justify-between hover:border-gray-300 transition-all bg-white">
                      <div>
                        <h3 className="text-base font-bold text-gray-900 mb-1.5">
                          {item.title}
                        </h3>
                        <p className="text-xs text-gray-500">
                          {item.category} · {item.location} · {item.budget}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => toggleConditionLike(item.id)}
                          aria-label="관심 조건 등록"
                          className="p-2 text-gray-400 hover:text-red-500 transition-colors cursor-pointer"
                        >
                          {item.isLiked ? (
                            <svg className="w-5 h-5 text-red-500 fill-red-500" viewBox="0 0 24 24">
                              <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                            </svg>
                          ) : (
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.6" viewBox="0 0 24 24">
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"
                              />
                            </svg>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => router.push(`/onboarding?edit=${item.id}`)}
                          className="px-3.5 py-2 bg-[#F4F5F7] hover:bg-gray-200 text-xs font-medium text-gray-700 rounded-lg transition-colors cursor-pointer"
                        >
                          수정
                        </button>

                        <button
                          type="button"
                          onClick={() => setDeleteTarget({ type: 'condition', id: item.id })}
                          className="px-3.5 py-2 bg-[#F4F5F7] hover:bg-gray-200 text-xs font-medium text-gray-700 rounded-lg transition-colors cursor-pointer"
                        >
                          삭제
                        </button>
                      </div>
                    </div>
                  </React.Fragment>
                );
              })
            ) : (
              <div className="py-16 text-center text-sm text-gray-400 border border-dashed border-gray-200 rounded-2xl">
                조건 내역이 없습니다.
              </div>
            )
          ) : filteredProperties.length > 0 ? (
            filteredProperties.map((item, idx) => {
              const showDateHeader = idx === 0;
              const fullAddress = item.addressDetail
                ? `${item.address} ${item.addressDetail}`
                : item.address;

              return (
                <React.Fragment key={item.id}>
                  {showDateHeader && (
                    <p className="text-xs font-bold text-gray-700 pt-2 pb-1">
                      {item.date}
                    </p>
                  )}
                  <div onClick={() => void openPropertyResult(item.id)} className="border border-gray-200 rounded-2xl px-6 py-5 flex items-center justify-between hover:border-gray-300 transition-all bg-white">
                    <div>
                      <h3 className="text-base font-bold text-gray-900 mb-1.5">
                        {item.title}
                      </h3>
                      <p className="text-xs text-gray-500">
                        {fullAddress} · {item.mappingStatus}
                      </p>
                    </div>

                    <div className="flex items-center gap-2" onClick={(event) => event.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => togglePropertyLike(item.id)}
                        aria-label="관심 매물 등록"
                        className="p-2 text-gray-400 hover:text-red-500 transition-colors cursor-pointer"
                      >
                        {item.isLiked ? (
                          <svg className="w-5 h-5 text-red-500 fill-red-500" viewBox="0 0 24 24">
                            <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                          </svg>
                        ) : (
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.6" viewBox="0 0 24 24">
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"
                            />
                          </svg>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => router.push(`/listings/new?edit=${item.id}`)}
                        className="px-3.5 py-2 bg-[#F4F5F7] hover:bg-gray-200 text-xs font-medium text-gray-700 rounded-lg transition-colors cursor-pointer"
                      >
                        수정
                      </button>

                      <button
                        type="button"
                        onClick={() => setDeleteTarget({ type: 'property', id: item.id })}
                        className="px-3.5 py-2 bg-[#F4F5F7] hover:bg-gray-200 text-xs font-medium text-gray-700 rounded-lg transition-colors cursor-pointer"
                      >
                        삭제
                      </button>
                    </div>
                  </div>
                </React.Fragment>
              );
            })
          ) : (
            <div className="py-16 text-center text-sm text-gray-400 border border-dashed border-gray-200 rounded-2xl">
              저장된 매물이 없습니다.
            </div>
          )}
        </section>

        <div className="flex items-center justify-center gap-2 mt-12">
          {[1, 2].map((page) => (
            <button
              key={page}
              type="button"
              onClick={() => setCurrentPage(page)}
              className={`w-7 h-7 rounded-md text-xs font-semibold transition-colors cursor-pointer ${currentPage === page
                ? 'bg-[#18181B] text-white'
                : 'text-gray-600 hover:bg-gray-100'
                }`}
            >
              {page}
            </button>
          ))}
        </div>
      </div>

      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4"
          onClick={() => setDeleteTarget(null)}
        >
          <div
            className="w-full max-w-[360px] bg-white rounded-3xl p-7 text-center shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-lg font-bold text-gray-900 mb-2.5">
              {deleteTarget.type === 'property'
                ? '이 매물을 삭제할까요?'
                : '이 조건을 삭제할까요?'}
            </h2>
            <p className="text-sm text-gray-500 mb-7">
              {deleteTarget.type === 'property'
                ? '삭제한 매물 정보는 복구할 수 없어요.'
                : '삭제한 조건 정보는 복구할 수 없어요.'}
            </p>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="py-3.5 bg-[#F2F3F5] hover:bg-gray-200 text-gray-700 font-semibold text-sm rounded-xl transition-colors cursor-pointer"
              >
                취소
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="py-3.5 bg-[#111111] hover:bg-black text-white font-semibold text-sm rounded-xl transition-colors cursor-pointer"
              >
                확인
              </button>
            </div>
          </div>
        </div>
      )}

      {showToast && (
        <div className="fixed bottom-10 left-1/2 -translate-x-1/2 z-50 bg-[#3B3B3B] text-white px-6 py-3.5 rounded-2xl shadow-lg flex items-center gap-2.5 text-sm font-medium transition-all">
          <svg
            className="w-5 h-5 text-white shrink-0"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            viewBox="0 0 24 24"
          >
            <circle cx="12" cy="12" r="9" />
            <path strokeLinecap="round" strokeLinejoin="round" d="M8.5 12.5l2.5 2.5 4.5-5" />
          </svg>
          <span>삭제되었습니다.</span>
        </div>
      )}
    </div>
  );
}