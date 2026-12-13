"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AnalysisLoading } from "@/components/analysis/analysis-loading";


const listingSteps = ["상권 데이터 확인", "예상 매출 계산", "수익성 분석", "계약 안정성 분석"] as const;

const compareSteps = ["합정동 2층", "뚝섬역 5번 출구", "연남동 후보 1번"] as const;

type AnalysisStatusBody = {
  status: "PROCESSING" | "COMPLETED" | "FAILED";
};

type AnalysisDetailBody = {
  properties: { propertyAnalysisId: number }[];
};

function wait(ms: number) {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

async function waitForPropertyAnalysis(runId: string, accessToken: string) {
  const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL ?? "";
  const deadline = Date.now() + 90_000;

  while (Date.now() < deadline) {
    const statusResponse = await fetch(`${baseUrl}/api/analyses/${runId}/status`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!statusResponse.ok) throw new Error("분석 상태를 확인하지 못했습니다.");

    const status = (await statusResponse.json()) as AnalysisStatusBody;
    if (status.status === "FAILED") throw new Error("분석에 실패했습니다.");
    if (status.status === "COMPLETED") {
      const detailResponse = await fetch(`${baseUrl}/api/analyses/${runId}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!detailResponse.ok) throw new Error("분석 결과를 불러오지 못했습니다.");

      const detail = (await detailResponse.json()) as AnalysisDetailBody;
      const propertyAnalysisId = detail.properties[0]?.propertyAnalysisId;
      if (!propertyAnalysisId) throw new Error("분석 결과를 찾지 못했습니다.");
      return `/analysis/${propertyAnalysisId}`;
    }

    await wait(1000);
  }

  throw new Error("분석 시간이 초과되었습니다.");
}

function AnalysisLoadingScreen() {
  const params = useSearchParams();
  const isCompare = params.get("flow") === "compare";
  const runId = params.get("run");
  const name = params.get("name");
  const [destination, setDestination] = useState<string>();
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (isCompare || !runId) return;
    let cancelled = false;
    const accessToken = window.localStorage.getItem("accessToken") ?? "";
    if (!accessToken) {
      setLoadError("로그인이 필요합니다.");
      return;
    }

    setDestination(undefined);
    setLoadError(null);
    waitForPropertyAnalysis(runId, accessToken).then(
      (path) => {
        if (!cancelled) setDestination(path);
      },
      (reason: unknown) => {
        if (!cancelled) {
          setLoadError(reason instanceof Error ? reason.message : "분석을 끝내지 못했습니다.");
        }
      },
    );

    return () => {
      cancelled = true;
    };
  }, [isCompare, runId]);

  if (isCompare) {
    const items = params.getAll("item");
    const comparisonConsultId = params.get("comparisonConsultId");
    const next = new URLSearchParams();
    if (name) next.set("name", name);
    if (comparisonConsultId) next.set("comparisonConsultId", comparisonConsultId);
    items.forEach((item) => next.append("item", item));

    return (
      <AnalysisLoading
        title="어떤 매물이 현재 상황에 더 적합한지 비교하고 있어요."
        cardTitle={name || "비교 분석 이름"}
        steps={items.length > 0 ? items : compareSteps}
        nextHref={`/compare/result?${next.toString()}`}
      />
    );
  }

  return (
    <AnalysisLoading
      title="매물의 상권과 재무 상태를 분석하고 있어요."
      cardTitle="분석 진행 상황"
      steps={listingSteps}
      nextHref={destination}
      errorMessage={loadError}
    />
  );
}

export default function AnalysisLoadingPage() {
  return (
    <Suspense fallback={null}>
      <AnalysisLoadingScreen />
    </Suspense>
  );
}

/*http://localhost:3000/analysis/loading?run=분석실행번호 는 매물 분석. 끝나면 /analysis/매물분석번호 로 이동*/
/*http://localhost:3000/analysis/loading?flow=compare 는 비교 분석*/
/*http://localhost:3000/analysis/loading?flow=compare&name=비교이름 은 카드 제목만 비교이름으로 바뀜*/