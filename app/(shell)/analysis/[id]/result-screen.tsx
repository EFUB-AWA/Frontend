"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { AnalysisPanel } from "@/components/analysis/analysis-panel";
import { AnalysisTitle } from "@/components/analysis/analysis-title";
import { Breadcrumb } from "@/components/analysis/breadcrumb";
import { SaveNotice } from "@/components/analysis/save-notice";
import { SelectButton } from "@/components/analysis/select-button";
import { SummaryCard } from "@/components/analysis/summary-card";
import type { SummaryTone } from "@/components/analysis/summary-card";
import { TabGroup } from "@/components/analysis/tab-group";
import { Button } from "@/components/ui/button";
import { ConfirmModal } from "@/components/ui/confirm-modal";

const tabs = [
  { id: "summary", label: "종합 분석" },
  { id: "stress", label: "스트레스 테스트" },
  { id: "consulting", label: "AI 컨설팅" },
];

const fundScale = [0, 20, 40, 60, 80, 100];

const months = ["1월", "2월", "3월", "4월", "5월", "6월", "7월", "8월", "9월", "10월", "11월", "12월"];

// 피그마 세로선 위치.
const monthX = [109, 200, 283, 366, 456, 539, 629, 711, 802, 884, 981, 1063];

const monthTicks = [
  { label: "100", y: 27 },
  { label: "75", y: 53 },
  { label: "50", y: 78 },
  { label: "25", y: 104 },
  { label: "0", y: 129 },
];

const chartWidth = 1200;
const plotTop = 27;
const plotHeight = 102;

const stressPresets = ["0%", "10%", "20%", "30%"];

// POST /api/consultations/properties
// GET /api/consultations/properties/{propertyConsultId}

type ConsultationRisk = {
  level: string;
  content: string;
};

type ConsultationSuggestion = {
  priority: number;
  content: string;
};

type PropertyConsultation = {
  propertyConsultId: number;
  propertyAnalysisId: number;
  summary: string | null;
  riskFactors: ConsultationRisk[] | null;
  improvementSuggestions: ConsultationSuggestion[] | null;
  contractConsiderations: string | null;
  status: "PENDING" | "COMPLETED" | "FAILED";
};

type SummaryItem = {
  label: string;
  value: string;
  score?: string;
  tone: SummaryTone;
};

type FundRow = {
  label: string;
  amount: string;
};

type MonthSeries = {
  label: string;
  color: string;
  marker: string;
  values: (number | null)[];
};

type PropertyAnalysis = {
  propertyName: string;
  address: string;
  industryName: string;
  summary: {
    safetyScore: number;
    safetyGrade: string;
    monthlyOperatingProfit: number;
    survivalMonths: number | null;
    breakEvenSales: number;
  };
  capitalBreakdown: {
    totalCapital: number;
    initialRequiredCash: number;
    initialOperatingCash: number;
    monthlyTotalOperatingCost: number | null;
    monthlyManagementFee: number;
    expectedMonthlySales: number;
  };
  quarterlyProfitForecast: {
    quarterCode: string;
    quarterLabel: string;
    monthlyOperatingProfitWon: number;
  }[];
  commercialTrend: {
    points: {
      quarterCode: string;
      reportedSalesAmountWon: number;
      openingRatePercent: number;
      closureRatePercent: number | null;
    }[];
  } | null;
};

function manWon(won: number) {
  return `${(won / 10000).toLocaleString("ko-KR")}만 원`;
}

function signedManWon(won: number) {
  if (won > 0) return `+${manWon(won)}`;
  return manWon(won);
}

// safetyGrade는 주의, 경고, 안정.
function safetyGradeLabel(grade: string) {
  if (grade === "A" || grade === "안정") return "안정";
  if (grade === "B" || grade === "주의") return "주의";
  if (grade === "C" || grade === "경고") return "경고";
  return grade;
}

function safetyTone(grade: string): SummaryTone {
  const label = safetyGradeLabel(grade);
  if (label === "경고") return "danger";
  if (label === "주의") return "caution";
  if (label === "안정") return "stable";
  return "brand";
}

function fundRows(capital: PropertyAnalysis["capitalBreakdown"]): FundRow[] {
  return [
    { label: "보유자금", amount: manWon(capital.totalCapital) },
    { label: "초기비용", amount: manWon(capital.initialRequiredCash) },
    { label: "잔여운영자금", amount: manWon(capital.initialOperatingCash) },
    {
      label: "예상운영비",
      amount: capital.monthlyTotalOperatingCost == null ? "" : manWon(capital.monthlyTotalOperatingCost),
    },
    { label: "관리비", amount: manWon(capital.monthlyManagementFee) },
    { label: "예상매출", amount: manWon(capital.expectedMonthlySales) },
  ];
}

const emptyFunds: FundRow[] = [
  { label: "보유자금", amount: "" },
  { label: "초기비용", amount: "" },
  { label: "잔여운영자금", amount: "" },
  { label: "예상운영비", amount: "" },
  { label: "관리비", amount: "" },
  { label: "예상매출", amount: "" },
];

// GET /api/property-analyses/{propertyAnalysisId}
async function getPropertyAnalysis(propertyAnalysisId: number, accessToken: string) {
  const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL ?? "";
  const response = await fetch(`${baseUrl}/api/property-analyses/${propertyAnalysisId}`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (response.status !== 200) return null;

  const analysis = (await response.json()) as PropertyAnalysis;
  return analysis;
}

type StressScenario = {
  stressTestId: number;
  salesDeclineRate: number;
  depletionStatus: string;
  depletionMonthIndex: number | null;
  safetyScore: number;
  safetyGrade: string;
};

type StressList = {
  propertyAnalysisId: number;
  scenarios: StressScenario[];
};

type StressDetail = {
  stressTestId: number;
  propertyAnalysisId: number;
  salesDeclineRate: number;
  depletionStatus: string;
  depletionMonthIndex: number | null;
  safetyScore: number;
  safetyGrade: string;
};

type CashFlow = {
  monthIndex: number;
  openingCash: number;
  sales: number;
  variableCost: number;
  fixedCost: number;
  loanInterest: number;
  loanPrincipal: number;
  netCashFlow: number;
  closingCash: number;
};

type CashFlowResponse = {
  stressTestId: number;
  salesDeclineRate: number;
  cashFlows: CashFlow[];
};
function isNotDepleted(detail: Pick<StressDetail, "depletionStatus" | "depletionMonthIndex">) {
  return detail.depletionStatus === "NOT_DEPLETED" || detail.depletionMonthIndex === null;
}

function survivalLabel(detail: Pick<StressDetail, "depletionStatus" | "depletionMonthIndex">) {
  if (isNotDepleted(detail)) return "12개월 이상";
  return `창업 후 ${detail.depletionMonthIndex}개월 차`;
}

function depletionLabel(detail: Pick<StressDetail, "depletionStatus" | "depletionMonthIndex">) {
  if (isNotDepleted(detail)) return "12개월 내 미소진";
  return `창업 후 ${detail.depletionMonthIndex}개월 차`;
}

function scenarioCell(scenario: StressScenario, month?: CashFlow) {
  return {
    sales: month ? manWon(month.sales) : "—",
    profit: month ? signedManWon(month.sales - month.variableCost - month.fixedCost) : "—",
    survival: survivalLabel(scenario),
    depletion: depletionLabel(scenario),
  };
}

function monthValue(cashFlows: CashFlow[], pick: (row: CashFlow) => number) {
  const values = Array.from({ length: 12 }, () => null as number | null);
  cashFlows.forEach((row) => {
    if (row.monthIndex >= 1 && row.monthIndex <= 12) values[row.monthIndex - 1] = pick(row);
  });
  return values;
}

function scaleToAxis(groups: (number | null)[][]) {
  const numbers = groups.flat().filter((value): value is number => value !== null);
  const min = Math.min(...numbers, 0);
  const max = Math.max(...numbers, 0);
  const span = max - min || 1;
  return groups.map((group) => group.map((value) => (value === null ? null : ((value - min) / span) * 100)));
}

// GET /api/property-analyses/{propertyAnalysisId}/stress-tests
async function getStressScenarios(propertyAnalysisId: number, accessToken: string) {
  const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL ?? "";
  const response = await fetch(`${baseUrl}/api/property-analyses/${propertyAnalysisId}/stress-tests`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (response.status !== 200) return [];

  const list = (await response.json()) as StressList;
  return list.scenarios;
}

// GET /api/property-analyses/{propertyAnalysisId}/stress-tests/{stressTestId}
async function getStressDetail(propertyAnalysisId: number, stressTestId: number, accessToken: string) {
  const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL ?? "";
  const response = await fetch(`${baseUrl}/api/property-analyses/${propertyAnalysisId}/stress-tests/${stressTestId}`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (response.status !== 200) return null;

  const detail = (await response.json()) as StressDetail;
  return detail;
}

// GET /api/stress-tests/{stressTestId}/cash-flows
async function getCashFlows(stressTestId: number, accessToken: string) {
  const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL ?? "";
  const response = await fetch(`${baseUrl}/api/stress-tests/${stressTestId}/cash-flows`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (response.status !== 200) return [];

  const body = (await response.json()) as CashFlowResponse;
  return body.cashFlows;
}

function wait(ms: number) {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

async function readApiError(response: Response, fallback: string) {
  const failed = (await response.json().catch(() => null)) as { message?: string } | null;
  if (response.status === 401) return "로그인이 필요합니다.";
  return failed?.message || fallback;
}

async function requestPropertyConsultation(propertyAnalysisId: number, accessToken: string) {
  const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL ?? "";
  const response = await fetch(`${baseUrl}/api/consultations/properties`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({ propertyAnalysisId }),
  });

  if (response.status !== 200 && response.status !== 201) {
    throw new Error(await readApiError(response, "AI 컨설팅을 불러오지 못했습니다."));
  }

  return (await response.json()) as PropertyConsultation;
}

async function getPropertyConsultation(propertyConsultId: number, accessToken: string) {
  const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL ?? "";
  const response = await fetch(`${baseUrl}/api/consultations/properties/${propertyConsultId}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!response.ok) {
    throw new Error(await readApiError(response, "AI 컨설팅을 불러오지 못했습니다."));
  }

  return (await response.json()) as PropertyConsultation;
}

async function loadPropertyConsultation(propertyAnalysisId: number, accessToken: string) {
  const created = await requestPropertyConsultation(propertyAnalysisId, accessToken);
  if (created.status !== "PENDING") return created;

  const deadline = Date.now() + 90_000;
  while (Date.now() < deadline) {
    await wait(1000);
    const detail = await getPropertyConsultation(created.propertyConsultId, accessToken);
    if (detail.status !== "PENDING") return detail;
  }

  throw new Error("AI 컨설팅 작성 시간이 초과되었습니다.");
}

function riskLevelLabel(level: string) {
  if (level === "HIGH") return "높음";
  if (level === "MEDIUM") return "보통";
  if (level === "LOW") return "낮음";
  return level;
}

function plotY(value: number) {
  return plotTop + plotHeight * (1 - value / 100);
}

function hasPoint(values: (number | null)[]) {
  return values.some((value) => value !== null);
}


function profitFromCashFlows(flows: CashFlow[]) {
  const values = Array.from({ length: 12 }, () => null as number | null);
  flows.forEach((row) => {
    if (row.monthIndex >= 1 && row.monthIndex <= 12) {
      values[row.monthIndex - 1] = row.sales - row.variableCost - row.fixedCost;
    }
  });
  return values;
}

function quarterLabel(code: string) {
  if (code.length < 5) return code;
  return `${code.slice(2, 4)}.${code.slice(4)}분기`;
}

function fundAmount(text: string) {
  const value = Number(text.replace(/[^\d.-]/g, ""));
  return Number.isFinite(value) ? value : 0;
}

function niceStep(maxAmount: number) {
  const raw = Math.max(maxAmount, 1) / 5;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const residual = raw / magnitude;
  const nice = residual <= 1 ? 1 : residual <= 2 ? 2 : residual <= 5 ? 5 : 10;
  return nice * magnitude;
}

function formatMan(value: number) {
  if (value === 0) return "0";
  return `${value.toLocaleString("ko-KR")}만`;
}

function FundChart({ rows, legend }: { rows: FundRow[]; legend: string }) {
  const amounts = rows.map((row) => fundAmount(row.amount));
  const max = Math.max(...amounts, 0);
  const step = niceStep(max);
  const top = step * 5;
  const ticks = [0, 1, 2, 3, 4, 5].map((index) => step * index);

  return (
    <div className="fund-chart">
      <div className="fund-chart-axis">
        {ticks.map((tick) => (
          <span key={tick} style={{ left: `${(tick / top) * 100}%` }}>
            {formatMan(tick)}
          </span>
        ))}
      </div>
      <div className="fund-chart-track">
        {ticks.map((tick) => (
          <span key={tick} className="fund-chart-grid" style={{ left: `${(tick / top) * 100}%` }} />
        ))}
        <div className="fund-chart-rows">
          {rows.map((row, index) => {
            const width = (amounts[index] / top) * 100;
            return (
              <div key={row.label} className="fund-chart-barline">
                <span className="fund-chart-label">{row.label}</span>
                <span className="fund-chart-bar" style={{ width: `${width}%` }} />
                <span className="fund-chart-value" style={{ left: `calc(${width}% + 6px)` }}>
                  {row.amount}
                </span>
              </div>
            );
          })}
        </div>
      </div>
      {legend ? (
        <div className="fund-chart-legend">
          <span className="fund-chart-swatch" />
          {legend}
        </div>
      ) : null}
    </div>
  );
}

function MonthChart({
  series,
  tall = false,
  labels = months,
}: {
  series: MonthSeries[];
  tall?: boolean;
  labels?: string[];
}) {
  const chartClass = tall ? "analysis-chart analysis-chart-tall" : "analysis-chart";
  const keyed = series[0];
  const axisX =
    labels.length === monthX.length
      ? monthX
      : labels.map((_, index) => Math.round(((index + 1) / (labels.length + 1)) * chartWidth));

  return (
    <div className={chartClass}>
      {monthTicks.map((tick) => (
        <span key={tick.label} className="month-grid-x" style={{ top: tick.y }} />
      ))}
      {axisX.map((x) => (
        <span key={x} className="month-grid-y" style={{ left: `${(x / chartWidth) * 100}%` }} />
      ))}
      {monthTicks.map((tick) => (
        <span key={tick.label} className="month-ylabel" style={{ top: tick.y }}>
          {tick.label}
        </span>
      ))}
      {labels.map((label, index) => (
        <span key={label} className="month-xlabel" style={{ left: `${(axisX[index] / chartWidth) * 100}%` }}>
          {label}
        </span>
      ))}
      <svg className="month-chart-line" viewBox={`0 0 ${chartWidth} 171`} preserveAspectRatio="none" aria-hidden="true">
        {series.map((item) => (
          <polyline
            key={item.label}
            points={item.values
              .map((value, index) => (value === null ? null : `${axisX[index]},${plotY(value)}`))
              .filter((point) => point !== null)
              .join(" ")} fill="none"
            stroke={item.color}
            strokeWidth={2}
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </svg>
      {series.map((item) =>
        item.values.map((value, index) =>
          value === null ? null : (
            <span
              key={`${item.label}-${labels[index]}`}
              className="month-chart-dot"
              style={{
                left: `${(axisX[index] / chartWidth) * 100}%`,
                top: plotY(value),
                borderColor: item.color,
              }}
            />
          ),
        ),
      )}
      {tall ? (
        <div className="month-chart-pills">
          {series.map((item) => (
            <span key={item.label} className="month-chart-pill">
              <img src={item.marker} width={18} height={10} alt="" />
              {item.label}
            </span>
          ))}
        </div>
      ) : keyed ? (
        <div className="chart-key chart-key-lower">
          <img src={keyed.marker} width={18} height={10} alt="" />
          {keyed.label}
        </div>
      ) : null}
    </div>
  );
}

function ResultActions({
  saved,
  near,
  onSave,
  onLeave,
}: {
  saved: boolean;
  near: boolean;
  onSave: () => void;
  onLeave: () => void;
}) {
  const placement = near ? "analysis-actions analysis-actions-near" : "analysis-actions";

  return (
    <div className={placement}>
      {saved ? (
        <div className="analysis-save-slot">
          <SaveNotice message="저장이 완료되었어요." />
        </div>
      ) : null}
      <Button variant="gray" onClick={onLeave}>
        다른 매물 분석하기
      </Button>
      <Button onClick={onSave}>저장하기</Button>
    </div>
  );
}

export function AnalysisResultScreen() {
  const router = useRouter();
  const params = useParams();
  const propertyAnalysisId = Number(params.id);
  const [tab, setTab] = useState("summary");
  const [saved, setSaved] = useState(false);
  const [analysis, setAnalysis] = useState<PropertyAnalysis | null>(null);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [preset, setPreset] = useState("0%");
  const [scenarios, setScenarios] = useState<StressScenario[]>([]);
  const [stressDetail, setStressDetail] = useState<StressDetail | null>(null);
  const [cashFlows, setCashFlows] = useState<CashFlow[]>([]);
  const [scenarioCells, setScenarioCells] = useState<Record<number, ReturnType<typeof scenarioCell>>>({});
  const [consultation, setConsultation] = useState<PropertyConsultation | null>(null);
  const [consultationError, setConsultationError] = useState<string | null>(null);
  const [consultationLoading, setConsultationLoading] = useState(false);

  useEffect(() => {
    if (!saved) return;

    const timer = window.setTimeout(() => setSaved(false), 2000);
    return () => window.clearTimeout(timer);
  }, [saved]);

  useEffect(() => {
    const accessToken = window.localStorage.getItem("accessToken");
    if (!accessToken || !Number.isInteger(propertyAnalysisId)) return;

    let ignore = false;
    const rate = Number(preset.replace("%", ""));

    getPropertyAnalysis(propertyAnalysisId, accessToken).then((result) => {
      if (!ignore && result) setAnalysis(result);
    });

    getStressScenarios(propertyAnalysisId, accessToken).then(async (result) => {
      if (ignore) return;
      setScenarios(result);

      const loaded = await Promise.all(
        result.map(async (scenario) => {
          const flows = await getCashFlows(scenario.stressTestId, accessToken);
          return { scenario, flows };
        }),
      );
      if (ignore) return;

      setScenarioCells(
        Object.fromEntries(
          loaded.map(({ scenario, flows }) => [
            scenario.salesDeclineRate,
            scenarioCell(scenario, flows[0]),
          ]),
        ),
      );

      const selected = loaded.find(({ scenario }) => scenario.salesDeclineRate === rate);
      if (!selected) {
        setStressDetail(null);
        setCashFlows([]);
        return;
      }

      const detail = await getStressDetail(propertyAnalysisId, selected.scenario.stressTestId, accessToken);
      if (ignore) return;
      setStressDetail(detail);
      setCashFlows(selected.flows);
    });

    return () => {
      ignore = true;
    };
  }, [preset, propertyAnalysisId]);

  useEffect(() => {
    if (tab !== "consulting") return;
    if (consultation?.propertyAnalysisId === propertyAnalysisId && consultation.status !== "PENDING") return;

    const accessToken = window.localStorage.getItem("accessToken");
    if (!accessToken || !Number.isInteger(propertyAnalysisId)) {
      setConsultationError("로그인이 필요합니다.");
      return;
    }

    let ignore = false;
    setConsultationLoading(true);
    setConsultationError(null);
    loadPropertyConsultation(propertyAnalysisId, accessToken).then(
      (result) => {
        if (!ignore) setConsultation(result);
      },
      (reason: unknown) => {
        if (!ignore) {
          setConsultationError(reason instanceof Error ? reason.message : "AI 컨설팅을 불러오지 못했습니다.");
        }
      },
    ).finally(() => {
      if (!ignore) setConsultationLoading(false);
    });

    return () => {
      ignore = true;
    };
  }, [tab, propertyAnalysisId, consultation]);

  const summary = analysis?.summary;
  const breakEven = summary ? manWon(summary.breakEvenSales) : "";
  const cards: SummaryItem[] = [
    {
      label: "계약 안정성",
      value: summary ? safetyGradeLabel(summary.safetyGrade) : "",
      score: summary ? `${summary.safetyScore}점` : undefined,
      tone: summary ? safetyTone(summary.safetyGrade) : "caution",
    },
    {
      label: "예상 월 수익",
      value: summary ? signedManWon(summary.monthlyOperatingProfit) : "",
      tone: "brand",
    },
    {
      label: "생존 가능 기간",
      value: stressDetail ? survivalLabel(stressDetail) : "",
      tone: "brand",
    },
    {
      label: "손익분기 매출",
      value: breakEven,
      tone: "brand",
    },
  ];

  // 매물별 분석 저장 API가 없는 거 같음
  // 저장하기는 서버에 보내는 게 아니고 저장 안내만 잠깐 보여 주는거
  function markSaved() {
    setSaved(true);
  }

  const profitPoints = analysis?.quarterlyProfitForecast ?? [];
  const profitValues =
    profitPoints.length > 0
      ? profitPoints.map((point) => point.monthlyOperatingProfitWon)
      : profitFromCashFlows(cashFlows);
  const profitLabels =
    profitPoints.length > 0
      ? profitPoints.map((point) => point.quarterLabel || quarterLabel(point.quarterCode))
      : undefined;

  const commercialPoints = analysis?.commercialTrend?.points ?? [];
  const scaledProfit = scaleToAxis([profitValues])[0];
  const scaledSales = scaleToAxis([commercialPoints.map((point) => point.reportedSalesAmountWon)])[0];
  const [scaledOpening, scaledClosure] = scaleToAxis([
    commercialPoints.map((point) => point.openingRatePercent),
    commercialPoints.map((point) => point.closureRatePercent),
  ]);

  return (
    <div className="analysis-result">
      <div className="analysis-result-head">
        <Breadcrumb label="뒤로 가기" onClick={() => router.back()} />
        <AnalysisTitle
          name={analysis?.propertyName ?? ""}
          area={analysis?.address ?? ""}
          category={analysis?.industryName ?? ""}
        />
        <TabGroup items={tabs} selectedId={tab} onSelect={setTab} />
      </div>
      {tab === "summary" ? (
        <>
          <div className="summary-row">
            {cards.map((card) => (
              <SummaryCard
                key={card.label}
                label={card.label}
                value={card.value}
                score={card.score}
                tone={card.tone}
              />
            ))}
          </div>
          <section className="analysis-block">
            <h2 className="analysis-block-title">자금 구성</h2>
            {/* capitalBreakdown은 원. 화면에는 만 원으로 보이게. monthlyTotalOperatingCost는 없으면 null. */}
            <FundChart rows={analysis ? fundRows(analysis.capitalBreakdown) : emptyFunds} legend={analysis?.propertyName ?? ""} />
          </section>
          <section className="analysis-block">
            <h2 className="analysis-block-title">예상 월 수익</h2>
            {hasPoint(profitValues) ? (
              <section className="analysis-block">
                <h2 className="analysis-block-title">예상 월 수익</h2>
                {hasPoint(profitValues) ? (
                  <MonthChart
                    labels={profitLabels}
                    series={[
                      {
                        label: "예상 월 수익",
                        color: "#186ded",
                        marker: "/icon.svg/chart-marker-blue.svg",
                        values: scaledProfit,
                      },
                    ]}
                  />
                ) : null}
              </section>

            ) : null}
          </section>
          <section className="analysis-block">
            <h2 className="analysis-block-title">상권 분석</h2>
            {commercialPoints.length > 0 ? (
              <>
                <MonthChart
                  labels={commercialPoints.map((point) => quarterLabel(point.quarterCode))}
                  series={[
                    {
                      label: "분기 매출",
                      color: "#186ded",
                      marker: "/icon.svg/chart-marker-blue.svg",
                      values: scaledSales,
                    },
                  ]}
                />
                <MonthChart
                  tall
                  labels={commercialPoints.map((point) => quarterLabel(point.quarterCode))}
                  series={[
                    {
                      label: "매출 추이",
                      color: "#186ded",
                      marker: "/icon.svg/chart-marker-blue.svg",
                      values: scaledSales,
                    },
                    {
                      label: "개업률",
                      color: "#00bf63",
                      marker: "/icon.svg/chart-marker-green.svg",
                      values: scaledOpening,
                    },
                    {
                      label: "폐업률",
                      color: "#f59e0b",
                      marker: "/icon.svg/chart-marker-amber.svg",
                      values: scaledClosure,
                    },
                  ]}
                />
              </>
            ) : null}
          </section>
          <section className="analysis-block">
            <h2 className="analysis-block-title">손익분기점</h2>
            <AnalysisPanel layout="row">
              {breakEven ? (
                <>
                  <span className="analysis-panel-strong">{`월 ${breakEven} 이상`}</span>
                  <span className="analysis-panel-note">이면 손실 없이 운영 가능해요</span>
                </>
              ) : null}
            </AnalysisPanel>
          </section>
          <ResultActions saved={saved} near={false} onSave={markSaved} onLeave={() => setLeaveOpen(true)} />
        </>
      ) : null}
      {tab === "stress" ? (
        <>
          {/*
            스트레스 테스트 자리
            목록 GET /api/property-analyses/{propertyAnalysisId}/stress-tests
            상세 GET /api/property-analyses/{propertyAnalysisId}/stress-tests/{stressTestId}
            월별 현금흐름 GET /api/stress-tests/{stressTestId}/cash-flows
            
            생존 가능 기간은 추가 보완 예정.
            
            monthIndex는 개월 차이고 화면 축은 1월~12월. 공지상 기간은 12개월.
            시나리오 비교 UI는 아직 없음.
      
            예상 매출 #00bf63, 월 손익 #f59e0b.
          */}
          <div className="stress-controls">
            {stressPresets.map((label) => (
              <SelectButton
                key={label}
                className="select-button-compact"
                selected={preset === label}
                onClick={() => setPreset(label)}
              >
                {label}
              </SelectButton>
            ))}
          </div>
          <div className="summary-row">
            <SummaryCard
              label="예상 매출"
              value={cashFlows[0] ? manWon(cashFlows[0].sales) : ""}
              tone="brand"
            />
            <SummaryCard
              label="월 손익"
              value={
                cashFlows[0]
                  ? signedManWon(cashFlows[0].sales - cashFlows[0].variableCost - cashFlows[0].fixedCost)
                  : ""
              }
              tone="brand"
            />
            <SummaryCard label="생존 가능 기간" value={stressDetail ? survivalLabel(stressDetail) : ""} tone="brand" />
            <SummaryCard label="자금 소진 예상 일자" value={stressDetail ? depletionLabel(stressDetail) : ""} tone="brand" />
          </div>
          <section className="analysis-block">
            <h2 className="analysis-block-title">운영 자금 변화</h2>
            {/*예상 매출은 sales. 월 손익은 sales - variableCost - fixedCost.*/}
            {cashFlows.length > 0 ? (
              <MonthChart
                tall
                series={(() => {
                  const sales = monthValue(cashFlows, (row) => row.sales);
                  const profit = monthValue(cashFlows, (row) => row.sales - row.variableCost - row.fixedCost);
                  const [scaledSales, scaledProfit] = scaleToAxis([sales, profit]);
                  return [
                    {
                      label: "예상 매출",
                      color: "#00bf63",
                      marker: "/icon.svg/chart-marker-green.svg",
                      values: scaledSales,
                    },
                    {
                      label: "월 손익",
                      color: "#f59e0b",
                      marker: "/icon.svg/chart-marker-amber.svg",
                      values: scaledProfit,
                    },
                  ];
                })()}
              />
            ) : null}
          </section>
          <section className="analysis-block">
            <h2 className="analysis-block-title">시나리오 비교</h2>
            <div className="scenario-table">
              <table>
                <thead>
                  <tr>
                    <th scope="col">매출 감소율</th>
                    <th scope="col">0%</th>
                    <th scope="col">10%</th>
                    <th scope="col">20%</th>
                    <th scope="col">30%</th>
                  </tr>
                </thead>
                <tbody>
                  {(
                    [
                      ["예상 매출", "sales"],
                      ["월 손익", "profit"],
                      ["생존 가능 기간", "survival"],
                      ["자금 소진 예상 일자", "depletion"],
                    ] as const
                  ).map(([label, key]) => (
                    <tr key={label}>
                      <th scope="row">{label}</th>
                      {[0, 10, 20, 30].map((rate) => (
                        <td key={rate}>{scenarioCells[rate]?.[key] ?? "—"}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <ResultActions saved={saved} near onSave={markSaved} onLeave={() => setLeaveOpen(true)} />
        </>
      ) : null}
      {tab === "consulting" ? (
        <>
          <section className="analysis-block">
            <h2 className="analysis-block-title">종합 의견</h2>
            <AnalysisPanel variant="fill">
              <span className="analysis-panel-note">
                {consultationLoading
                  ? "AI 컨설팅을 작성하고 있어요."
                  : consultationError
                    ? consultationError
                    : consultation?.status === "FAILED"
                      ? "AI 컨설팅을 만들지 못했습니다."
                      : consultation?.summary || ""}
              </span>
            </AnalysisPanel>
          </section>
          <section className="analysis-block">
            <h2 className="analysis-block-title">주요 위험 요인</h2>
            <AnalysisPanel layout="list">
              {(consultation?.riskFactors ?? []).map((item) => (
                <span key={`${item.level}-${item.content}`} className="analysis-panel-note">
                  {`${riskLevelLabel(item.level)} · ${item.content}`}
                </span>
              ))}
            </AnalysisPanel>
          </section>
          <section className="analysis-block">
            <h2 className="analysis-block-title">개선 제안</h2>
            <AnalysisPanel layout="list">
              {(consultation?.improvementSuggestions ?? []).map((item) => (
                <span key={`${item.priority}-${item.content}`} className="analysis-panel-note">
                  {item.content}
                </span>
              ))}
            </AnalysisPanel>
          </section>
          <section className="analysis-block">
            <h2 className="analysis-block-title">권장 계약 조건</h2>
            <AnalysisPanel>
              <span className="analysis-panel-note">{consultation?.contractConsiderations || ""}</span>
            </AnalysisPanel>
          </section>
          <ResultActions saved={saved} near={false} onSave={markSaved} onLeave={() => setLeaveOpen(true)} />
        </>
      ) : null}
      <ConfirmModal
        open={leaveOpen}
        title="다른 매물을 분석할까요?"
        description={"현재 분석 결과를 저장하지 않으면\n나중에 다시 확인할 수 없어요."}
        cancelLabel="취소"
        confirmLabel="나가기"
        onCancel={() => setLeaveOpen(false)}
        onConfirm={() => router.push("/listings/new")}
      />
    </div>
  );
}
