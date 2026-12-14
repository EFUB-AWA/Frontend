// app/(shell)/history/page.tsx
'use client';

import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';

interface ComparedProperty {
  propertyId: number;
  analysisRunId?: number;
  name: string;
}

interface HistoryItem {
  id: string;
  comparisonConsultId: number;
  analysisRunId: number;
  analysisRunIds: number[];
  date: string;
  title: string;
  detail: string;
  tag: string;
  isLiked: boolean;
  names: string[];
}

interface ComparisonListResponse {
  consultations?: Array<{
    comparisonConsultId: number;
    analysisRunId?: number;
    properties?: ComparedProperty[];
    completedAt?: string;
  }>;
  hasNext?: boolean;
  nextCursor?: number | null;
}

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? '';
const PAGE_SIZE = 10;
let reissuePromise: Promise<string | null> | null = null;

function clearAuthAndGoLogin() {
  if (typeof window === 'undefined') return;
  localStorage.removeItem('accessToken');
  localStorage.removeItem('authUser');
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

function formatDate(raw?: string): string {
  if (!raw) return '2026.10.10';
  const normalized = raw.slice(0, 10).replace(/-/g, '.');
  return normalized || '2026.10.10';
}

function mapComparisonItems(data: ComparisonListResponse): HistoryItem[] {
  const list = Array.isArray(data.consultations) ? data.consultations : [];

  return list.map((item) => {
    const props = Array.isArray(item.properties) ? item.properties : [];
    const propNames = props.map((p) => p.name).filter(Boolean);
    const title =
      propNames.length > 0
        ? propNames.join(' vs ')
        : `비교 분석 #${item.comparisonConsultId}`;
    const detail =
      propNames.length > 0
        ? `비교 매물 ${propNames.length}곳 · ${propNames.join(' · ')}`
        : `분석 실행 #${item.analysisRunId ?? '-'}`;

  
    const runIds = [...new Set(
      props
        .map((property) => property.analysisRunId)
        .filter((id): id is number => typeof id === 'number' && id > 0)
    )];

    return {
      id: String(item.comparisonConsultId),
      comparisonConsultId: item.comparisonConsultId,
      analysisRunId: runIds[0] ?? 0,
      analysisRunIds: runIds,
      date: formatDate(item.completedAt),
      title,
      detail,
      tag: props[0]?.name ? `${props[0].name} 포함` : `비교 #${item.comparisonConsultId}`,
      isLiked: false,
      names: propNames
    };
  });
}

export default function ComparisonHistoryPage() {
  const router = useRouter();

  const [historyList, setHistoryList] = useState<HistoryItem[]>([]);
  const [hasNext, setHasNext] = useState(false);
  const [nextCursor, setNextCursor] = useState<number | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [onlyLiked, setOnlyLiked] = useState(false);

  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [showToast, setShowToast] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);


  const fetchComparisons = useCallback(
    async ({ cursor, append }: { cursor?: number | null; append: boolean }) => {
      if (append) {
        setIsLoadingMore(true);
      } else {
        setIsLoading(true);
        setErrorMessage(null);
      }

      try {
        const params = new URLSearchParams({ size: String(PAGE_SIZE) });
        if (typeof cursor === 'number') {
          params.set('cursor', String(cursor));
        }

        const res = await authFetch(`/api/consultations/comparisons?${params.toString()}`);

        if (!res.ok) {
          if (res.status === 401) {
            setErrorMessage('인증이 필요합니다.');
            return;
          }
          const errJson = await res.json().catch(() => null);
          throw new Error(errJson?.message || `비교 이력 조회 실패 (${res.status})`);
        }

        const json = (await res.json()) as ComparisonListResponse;
        const mapped = mapComparisonItems(json);

        setHistoryList((prev) => {
          if (!append) return mapped;
          const existingIds = new Set(prev.map((item) => item.id));
          return [...prev, ...mapped.filter((item) => !existingIds.has(item.id))];
        });
        setHasNext(Boolean(json.hasNext));
        setNextCursor(typeof json.nextCursor === 'number' ? json.nextCursor : null);
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : '비교 이력을 불러오는 중 오류가 발생했습니다.'
        );
      } finally {
        setIsLoading(false);
        setIsLoadingMore(false);
      }
    },
    []
  );

  useEffect(() => {
    fetchComparisons({ append: false });
  }, [fetchComparisons]);

  const toggleLike = (id: string) => {
    setHistoryList((prev) =>
      prev.map((item) => (item.id === id ? { ...item, isLiked: !item.isLiked } : item))
    );
  };

  const handleConfirmDelete = async () => {
    if (!deleteId || isDeleting) return;

    const target = historyList.find((item) => item.id === deleteId);
    if (!target || target.analysisRunIds.length === 0) {
      setDeleteError('삭제할 분석 ID가 응답에 없습니다.');
      return;
    }

    setIsDeleting(true);
    setDeleteError(null);

    try {
      for (const runId of target.analysisRunIds) {
        const res = await authFetch(`/api/analysis/${runId}`, { method: 'DELETE' });
        if (res.status === 204) continue;

        const errJson = await res.json().catch(() => null);
        throw new Error(errJson?.message || `비교 이력 삭제 실패 (${res.status})`);
      }

      setHistoryList((prev) => prev.filter((item) => item.id !== deleteId));
      setDeleteId(null);
      setShowToast(true);
      setTimeout(() => setShowToast(false), 2500);
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : '비교 이력을 삭제하는 중 오류가 발생했습니다.'
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const filteredHistory = useMemo(() => {
    return historyList.filter((item) => {
      const matchesSearch =
        item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.detail.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.tag.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesLike = onlyLiked ? item.isLiked : true;
      return matchesSearch && matchesLike;
    });
  }, [historyList, searchQuery, onlyLiked]);

  return (
    <div className="min-h-screen bg-white pt-12 pb-24 relative">
      <div className="max-w-5xl mx-auto px-4 sm:px-6">
        <header className="text-center mb-14">
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 tracking-tight mb-3">
            이전에 비교한 내용을 다시 확인해보세요.
          </h1>
          <p className="text-sm text-gray-500">
            매물끼리 비교 분석한 내용을 여기서 확인할 수 있어요.
          </p>
        </header>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <h2 className="text-base font-bold text-gray-900">내 비교 분석 목록</h2>

          <div className="flex flex-wrap items-center gap-4">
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
              <span>관심 비교 분석만 보기</span>
            </button>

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
          </div>
        </div>

        <section className="space-y-3">
          {isLoading ? (
            <div className="py-16 text-center text-sm text-gray-400 border border-dashed border-gray-200 rounded-2xl">
              비교 이력을 불러오는 중입니다...
            </div>
          ) : errorMessage ? (
            <div className="py-12 px-4 text-center border border-red-200 bg-red-50/40 rounded-2xl">
              <p className="text-sm text-red-600 mb-3">{errorMessage}</p>
              <button
                type="button"
                onClick={() => fetchComparisons({ append: false })}
                className="px-4 py-2 bg-[#18181B] text-white text-xs font-medium rounded-lg cursor-pointer"
              >
                다시 시도
              </button>
            </div>
          ) : filteredHistory.length > 0 ? (
            filteredHistory.map((item, idx) => {
              const prevDate = idx > 0 ? filteredHistory[idx - 1].date : null;
              const showDateHeader = idx === 0 || prevDate !== item.date;

              return (
                <React.Fragment key={item.id}>
                  {showDateHeader && (
                    <p className="text-xs font-bold text-gray-700 pt-3 pb-1">
                      {item.date}
                    </p>
                  )}
                  <div
                    onClick={() => {
                      const params = new URLSearchParams();
                      params.set("comparisonConsultId", String(item.comparisonConsultId));
                      item.names.forEach((name) => params.append("item", name));
                      router.push(`/compare/result?${params.toString()}`);
                    }}
                    className="border border-gray-200 rounded-2xl px-6 py-5 flex items-center justify-between hover:border-gray-300 transition-all bg-white cursor-pointer"
                  >
                    <div>
                      <h3 className="text-base font-bold text-gray-900 mb-1.5">
                        {item.title}
                      </h3>
                      <p className="text-xs text-gray-500">
                        {item.detail}
                      </p>
                    </div>

                    <div
                      className="flex items-center gap-3"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <span className="px-3.5 py-1.5 bg-[#1D74F5] text-white text-xs font-medium rounded-lg">
                        {item.tag}
                      </span>

                      <button
                        type="button"
                        onClick={() => toggleLike(item.id)}
                        aria-label="관심 비교 등록"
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
                        onClick={() => {
                          setDeleteError(null);
                          setDeleteId(item.id);
                        }}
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
              비교 이력 내역이 없습니다.
            </div>
          )}
        </section>

        {hasNext && nextCursor !== null && (
          <div className="flex items-center justify-center mt-10">
            <button
              type="button"
              disabled={isLoadingMore}
              onClick={() => fetchComparisons({ cursor: nextCursor, append: true })}
              className="px-5 py-2.5 bg-[#18181B] hover:bg-black disabled:opacity-50 text-white text-xs sm:text-sm font-medium rounded-xl transition-colors cursor-pointer"
            >
              {isLoadingMore ? '불러오는 중...' : '더 보기'}
            </button>
          </div>
        )}
      </div>

      {deleteId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4"
          onClick={() => setDeleteId(null)}
        >
          <div
            className="w-full max-w-[360px] bg-white rounded-3xl p-7 text-center shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-lg font-bold text-gray-900 mb-2.5">
              이 비교 분석 결과를 삭제할까요?
            </h2>
            <p className="text-sm text-gray-500 mb-7">
              삭제한 분석 결과는 복구할 수 없어요.
            </p>

            {deleteError && (
              <p className="text-sm text-red-600 mb-4">{deleteError}</p>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteId(null)}
                className="py-3.5 bg-[#F2F3F5] hover:bg-gray-200 text-gray-700 font-semibold text-sm rounded-xl transition-colors cursor-pointer"
              >
                취소
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmDelete}
                className="py-3.5 bg-[#111111] hover:bg-black text-white font-semibold text-sm rounded-xl transition-colors cursor-pointer"
              >
                {isDeleting ? '삭제 중...' : '확인'}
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