"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { SavedListItem } from "@/components/compare/saved-list-item";
import { Button } from "@/components/ui/button";
import { CompareStartModal, type CompareChip } from "@/components/compare/compare-start-modal";

type StartupCondition = {
  startupConditionId: number;
};

type PropertyResponse = {
  propertyId: number;
  name: string;
  address: string;
  addressDetail: string;
  mappingStatus: string;
  createdAt: string;
  updatedAt: string;
};

type PropertyListResponse = {
  properties: PropertyResponse[];
  total: number;
};

type PropertyItem = {
  propertyId: number;
  propertyAnalysisId: number | null;
  name: string;
  address: string;
  addressDetail: string;
  createdAt: string;
  favorite: boolean;
  selected: boolean;
};

// Content JSON 키 : comparisonConsultId
// 조회, 저장, 목록은 comparisonConsultId
type CreatedComparison = {
  comparisonConsultId: number;
  analysisRunId: number;
  propertyIds: number[];
  summary: string;
  description: string;
  prosAndCons: string;
  status: string;
  isSaved: boolean;
  completedAt: string;
};

function createdDate(createdAt: string) {
  return createdAt.slice(0, 10).replaceAll("-", ".");
}

function propertyDetail(item: PropertyItem) {
  if (item.addressDetail.length === 0) return item.address;
  return `${item.address} · ${item.addressDetail}`;
}

// GET /api/startup-conditions/me
async function getMyStartupConditionId(accessToken: string) {
  const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL ?? "";
  const response = await fetch(`${baseUrl}/api/startup-conditions/me`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (response.status !== 200) return null;

  const condition = (await response.json()) as StartupCondition;
  return condition.startupConditionId;
}

// GET /api/startup-conditions/{startupConditionId}/properties
async function getProperties(startupConditionId: number, accessToken: string) {
  const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL ?? "";
  const response = await fetch(`${baseUrl}/api/startup-conditions/${startupConditionId}/properties`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (response.status !== 200) return [];

  const list = (await response.json()) as PropertyListResponse;
  return list.properties;
}

// POST /api/consultations/comparisons
type AnalysisHistory = {
  analyses: {
    status: string;
    properties: {
      propertyAnalysisId: number | null;
      candidatePropertyId: number;
    }[];
  }[];
};

async function getLatestAnalysisIds(accessToken: string) {
  const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL ?? "";
  const response = await fetch(`${baseUrl}/api/analyses`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (response.status !== 200) return new Map<number, number>();

  const history = (await response.json()) as AnalysisHistory;
  const ids = new Map<number, number>();

  for (const run of history.analyses) {
    if (run.status !== "COMPLETED") continue;
    for (const property of run.properties) {
      if (property.propertyAnalysisId == null || ids.has(property.candidatePropertyId)) continue;
      ids.set(property.candidatePropertyId, property.propertyAnalysisId);
    }
  }

  return ids;
}

async function createComparison(propertyAnalysisIds: number[], accessToken: string) {
  const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL ?? "";
  const response = await fetch(`${baseUrl}/api/consultations/comparisons`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({ propertyAnalysisIds }),
  });

  if (response.status !== 201 && response.status !== 200) return null;

  const created = (await response.json()) as CreatedComparison;
  return created;
}

export default function ComparePage() {
  const router = useRouter();
  const [items, setItems] = useState<PropertyItem[]>([]);
  const [favoriteOnly, setFavoriteOnly] = useState(false);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [startOpen, setStartOpen] = useState(false);
  const [analysisName, setAnalysisName] = useState("");
  const [chips, setChips] = useState<CompareChip[]>([]);

  useEffect(() => {
    const accessToken = window.localStorage.getItem("accessToken");
    if (!accessToken) return;

    let ignore = false;

    getMyStartupConditionId(accessToken).then(async (startupConditionId) => {
      if (ignore || startupConditionId === null) return;

      const [properties, analysisIds] = await Promise.all([
        getProperties(startupConditionId, accessToken),
        getLatestAnalysisIds(accessToken),
      ]);
      if (ignore) return;

      setItems(
        properties.map((property) => ({
          propertyId: property.propertyId,
          propertyAnalysisId: analysisIds.get(property.propertyId) ?? null,
          name: property.name,
          address: property.address,
          addressDetail: property.addressDetail,
          createdAt: property.createdAt,
          favorite: false,
          selected: false,
        })),
      );
    });

    return () => {
      ignore = true;
    };
  }, []);

  const visibleGroups = useMemo(() => {
    const keyword = query.trim();
    const visible = items.filter((item) => {
      // 관심 여부는 응답에 없음. 하트만 거름
      const matchesFavorite = !favoriteOnly || item.favorite;
      // 목록 API에 검색 쿼리는 없음
      const detail = propertyDetail(item);
      const matchesQuery = keyword.length === 0 || item.name.includes(keyword) || detail.includes(keyword);
      return matchesFavorite && matchesQuery;
    });

    const groups: { date: string; items: PropertyItem[] }[] = [];

    visible.forEach((item) => {
      const date = createdDate(item.createdAt);
      const group = groups.find((entry) => entry.date === date);
      if (group) group.items.push(item);
      else groups.push({ date, items: [item] });
    });

    return groups;
  }, [favoriteOnly, items, query]);

  function updateItem(propertyId: number, patch: Partial<Pick<PropertyItem, "favorite" | "selected">>) {
    setItems((current) => current.map((item) => (item.propertyId === propertyId ? { ...item, ...patch } : item)));
  }

  async function startComparison() {
    const accessToken = window.localStorage.getItem("accessToken");
    const included = chips.filter((chip) => chip.included);
    const propertyAnalysisIds = included.flatMap((chip) => {
      const item = items.find((entry) => String(entry.propertyId) === chip.id);
      return item?.propertyAnalysisId == null ? [] : [item.propertyAnalysisId];
    });
    if (!accessToken || included.length < 2 || included.length > 3 || propertyAnalysisIds.length !== included.length) return;

    const created = await createComparison(propertyAnalysisIds, accessToken);
    if (!created) return;

    const params = new URLSearchParams({ flow: "compare" });
    params.set("comparisonConsultId", String(created.comparisonConsultId));
    const trimmed = analysisName.trim();
    if (trimmed) params.set("name", trimmed);
    included.forEach((chip) => params.append("item", chip.name));
    router.push(`/analysis/loading?${params.toString()}`);
  }

  return (
    <section className="compare-picker">
      <header className="compare-picker-head">
        <h1 className="compare-picker-title">비교 분석할 매물을 선택해주세요.</h1>
        <p className="compare-picker-sub">선택된 매물들 간의 조건을 비교하여 가장 좋은 매물을 추천해드려요.</p>
      </header>

      <div className="compare-list-head">
        <h2 className="compare-list-title">내 매물 목록</h2>
        <div className="compare-list-tools">
          <button type="button" className="compare-filter" aria-pressed={favoriteOnly} onClick={() => setFavoriteOnly((current) => !current)}>
            <img
              src={favoriteOnly ? "/icon.svg/Selected=on,%20Size=20.svg" : "/icon.svg/Selected=off,%20Size=20.svg"}
              width={20}
              height={20}
              alt=""
            />
            관심 매물만 보기
          </button>
          <label className="compare-search">
            <input
              type="search"
              placeholder="검색어를 입력해주세요"
              aria-label="내 매물 검색"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setPage(1);
              }}
            />
            <img src="/icon.svg/search-line.svg" alt="" />
          </label>
        </div>
      </div>

      <div className="compare-groups">
        {visibleGroups.map((group) => (
          <section key={group.date} className="compare-group" aria-label={group.date}>
            <h3 className="compare-date">{group.date}</h3>
            {group.items.map((item) => (
              <SavedListItem
                key={item.propertyId}
                name={item.name}
                detail={propertyDetail(item)}
                favorite={item.favorite}
                selected={item.selected}
                onFavorite={() => updateItem(item.propertyId, { favorite: !item.favorite })}
                onSelect={() => updateItem(item.propertyId, { selected: !item.selected })}
              />
            ))}
          </section>
        ))}
      </div>

      {/* 목록 응답에 페이지 번호는 없고 상위 N개를 한 번에 받음*/}
      <div className="compare-pages" aria-label="페이지">
        {[1, 2].map((number) => (
          <button
            key={number}
            type="button"
            className={number === page ? "compare-page compare-page-current" : "compare-page"}
            aria-current={number === page ? "page" : undefined}
            onClick={() => setPage(number)}
          >
            {number}
          </button>
        ))}
      </div>

      <Button
        className="compare-start"
        onClick={() => {
          setChips(
            items.filter((item) => item.selected).map((item) => ({ id: String(item.propertyId), name: item.name, included: true })),
          );
          setStartOpen(true);
        }}
      >
        비교 분석 시작하기
      </Button>
      <CompareStartModal
        open={startOpen}
        chips={chips}
        name={analysisName}
        onNameChange={setAnalysisName}
        onToggleChip={(id) =>
          setChips((current) => current.map((chip) => (chip.id === id ? { ...chip, included: !chip.included } : chip)))
        }
        onCancel={() => setStartOpen(false)}
        onConfirm={() => void startComparison()}
      />
    </section>
  );
}