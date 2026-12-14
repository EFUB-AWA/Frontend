"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AnalysisPanel } from "@/components/analysis/analysis-panel";
import { CompareHeading } from "@/components/compare/compare-heading";
import { readCompareNames, recommendedName } from "@/components/compare/compare-names";
import { getComparisonConsult, saveComparisonConsult, type ComparisonConsult } from "@/components/compare/comparison-consult";
import { CompareSavedModal } from "@/components/compare/compare-saved-modal";
import { Button } from "@/components/ui/button";

const opinion = "현재 자금 기준 계약은 가능하지만 초기 투자금 비중이 높은 편이에요.";



function comparisonConsultIdFrom(params: { get: (name: string) => string | null }) {
  const raw = params.get("comparisonConsultId");
  if (raw === null) return null;
  const id = Number(raw);
  return Number.isInteger(id) ? id : null;
}

function CompareReportScreen() {
  const router = useRouter();
  const params = useSearchParams();
  const names = readCompareNames(params);
  const comparisonConsultId = comparisonConsultIdFrom(params);
  const [consult, setConsult] = useState<ComparisonConsult | null>(null);
  const [savedOpen, setSavedOpen] = useState(false);
  const query = params.toString();
  const recommended =
    consult?.properties.find((property) => property.propertyAnalysisId === consult.recommendedPropertyAnalysisId)?.name ??
    recommendedName(names);
  const sections = [
    { title: "주요 위험 요인", items: consult?.riskFactors ?? [] },
    { title: "긍정 요인", items: consult?.positiveFactors ?? [] },
    { title: "권장 계약 조건", items: consult?.recommendedContractConditions ?? [] },
  ];


  useEffect(() => {
    const accessToken = window.localStorage.getItem("accessToken");
    if (!accessToken || comparisonConsultId === null) return;

    let ignore = false;

    getComparisonConsult(comparisonConsultId, accessToken).then((result) => {
      if (!ignore && result) setConsult(result);
    });

    return () => {
      ignore = true;
    };
  }, [comparisonConsultId]);

  async function saveReport() {
    const accessToken = window.localStorage.getItem("accessToken");
    if (accessToken === null || comparisonConsultId === null) return;

    const saved = await saveComparisonConsult(comparisonConsultId, accessToken);
    if (!saved) return;

    setSavedOpen(true);
  }

  return (
    <section className="analysis-result">
      <CompareHeading
        backLabel="이전으로"
        onBack={() => router.push(query ? `/compare/result?${query}` : "/compare/result")}
        names={names}
        recommended={recommended}
      />
      <section className="analysis-block">
        <h2 className="analysis-block-title">AI 분석 종합 의견</h2>
        <AnalysisPanel variant="fill">
          <span className="analysis-panel-note">{consult ? consult.summary : opinion}</span>
        </AnalysisPanel>
      </section>
      {/* 주요 위험 요인, 긍정 요인, 권장 계약 조건*/}
      {sections.map((section) => (
        <section key={section.title} className="analysis-block">
          <h2 className="analysis-block-title">{section.title}</h2>
          <AnalysisPanel layout="list">
            {section.items.map((item, index) => (
              <p key={`${section.title}-${index}`} className="insight-row">
                <img src="/icon.svg/check.svg" width={20} height={20} alt="" />
                {item}
              </p>
            ))}
          </AnalysisPanel>
        </section>
      ))}
      <div className="analysis-actions">
        <Button variant="gray" onClick={() => router.push(query ? `/compare/result?${query}` : "/compare/result")}>
          이전
        </Button>
        <Button onClick={() => void saveReport()}>분석 결과 저장하기</Button>
      </div>
      <CompareSavedModal open={savedOpen} onClose={() => setSavedOpen(false)} />
    </section>
  );
}

export default function CompareReportPage() {
  return (
    <Suspense fallback={null}>
      <CompareReportScreen />
    </Suspense>
  );
}