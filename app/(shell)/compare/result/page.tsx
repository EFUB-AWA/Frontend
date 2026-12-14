"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AnalysisPanel } from "@/components/analysis/analysis-panel";
import { CompareHeading } from "@/components/compare/compare-heading";
import { readCompareNames, recommendedName } from "@/components/compare/compare-names";
import { getComparisonConsult, saveComparisonConsult, type ComparisonConsult } from "@/components/compare/comparison-consult";
import { CompareSavedModal } from "@/components/compare/compare-saved-modal";
import { Button } from "@/components/ui/button";

const rows = ["안정성", "예상 매출", "초기 비용", "월 고정비", "예상순이익", "BEP", "생존기간"];

function manWon(won: number | null | undefined) {
  if (won == null) return "";
  return `${(won / 10000).toLocaleString("ko-KR")}만 원`;
}

function tableValue(row: string, property: ComparisonConsult["properties"][number] | undefined) {
  const money = property?.financialResult;
  if (!money) return "";
  if (row === "안정성") return money.safetyGrade ?? "";
  if (row === "예상 매출") return manWon(money.expectedMonthlySales);
  if (row === "초기 비용") return manWon(money.initialRequiredCash);
  if (row === "월 고정비") return manWon(money.monthlyFixedCost);
  if (row === "예상순이익") return manWon(money.monthlyOperatingProfit);
  if (row === "BEP") return manWon(money.breakEvenSales);
  return "";
}

function comparisonConsultIdFrom(params: { get: (name: string) => string | null }) {
  const raw = params.get("comparisonConsultId");
  if (raw === null) return null;
  const id = Number(raw);
  return Number.isInteger(id) ? id : null;
}

function CompareResultScreen() {
  const router = useRouter();
  const params = useSearchParams();
  const names = readCompareNames(params);
  const comparisonConsultId = comparisonConsultIdFrom(params);
  const [consult, setConsult] = useState<ComparisonConsult | null>(null);
  const recommended =
    consult?.properties.find((property) => property.propertyAnalysisId === consult.recommendedPropertyAnalysisId)?.name ??
    recommendedName(names);
  const [savedOpen, setSavedOpen] = useState(false);
  const query = params.toString();

  useEffect(() => {
    // 로그인 전이라 accessToken은 null.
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

  async function saveResult() {
    const accessToken = window.localStorage.getItem("accessToken");
    if (accessToken === null || comparisonConsultId === null) return;

    const saved = await saveComparisonConsult(comparisonConsultId, accessToken);
    if (!saved) return;

    setSavedOpen(true);
  }

  return (
    <section className="analysis-result">
      <CompareHeading backLabel="목록으로" onBack={() => router.push("/compare")} names={names} recommended={recommended} />
      <section className="analysis-block">
        <h2 className="analysis-block-title">요약 인사이트</h2>
        <AnalysisPanel variant="fill">
          {consult ? (
            <div className="compare-summary">
              <p className="compare-summary-lead">{consult.summary}</p>
              {consult.description ? <p className="compare-summary-note">{consult.description}</p> : null}
            </div>
          ) : (
            <div className="compare-summary">
              <p className="compare-summary-lead">
                현재 자금 상황에서는 <span className="analysis-title-name">{recommended}</span>이 상대적으로 안정적입니다.
              </p>
              <p className="compare-summary-note">초기 투자 비용이 낮고 매출 -20% 상황에서도 더 오래 버틸 수 있어요.</p>
            </div>
          )}
        </AnalysisPanel>
      </section>
      <section className="analysis-block">
        <h2 className="analysis-block-title">비교 테이블</h2>
        {/* 비교 테이블 필드*/}
        <div className="compare-table">
          <table>
            <thead>
              <tr>
                <th scope="col">항목</th>
                {names.map((name, index) => (
                  <th key={`${name}-${index}`} scope="col">
                    {name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row}>
                  <th scope="row">{row}</th>
                  {names.map((name, index) => (
                    <td key={`${row}-${name}-${index}`}>{tableValue(row, consult?.properties.find((property) => property.name === name))}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <div className="analysis-actions">
        <Button variant="gray" onClick={() => router.push(query ? `/compare/report?${query}` : "/compare/report")}>
          AI 리포트 확인하기
        </Button>
        <Button onClick={() => void saveResult()}>분석 결과 저장하기</Button>
      </div>
      <CompareSavedModal open={savedOpen} onClose={() => setSavedOpen(false)} />
    </section>
  );
}

export default function CompareResultPage() {
  return (
    <Suspense fallback={null}>
      <CompareResultScreen />
    </Suspense>
  );
}