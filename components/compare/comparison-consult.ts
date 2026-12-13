export type ComparisonFinancialResult = {
  expectedMonthlySales: number | null;
  monthlyFixedCost: number | null;
  monthlyOperatingProfit: number | null;
  breakEvenSales: number | null;
  initialRequiredCash: number | null;
  safetyGrade: string | null;
};

export type ComparisonProperty = {
  propertyAnalysisId: number;
  candidatePropertyId: number;
  name: string;
  financialResult: ComparisonFinancialResult | null;
};

export type ComparisonConsult = {
  comparisonConsultId: number;
  recommendedPropertyAnalysisId: number | null;
  properties: ComparisonProperty[];
  summary: string | null;
  description: string | null;
  riskFactors: string[] | null;
  positiveFactors: string[] | null;
  recommendedContractConditions: string[] | null;
};

export type ComparisonConsultList = {
  consultations: {
    comparisonConsultId: number;
    analysisRunId: number;
    properties: ComparisonProperty[];
    completedAt: string;
  }[];
  hasNext: boolean;
  nextCursor: number;
};

export type ComparisonConsultSave = {
  comparisonConsultId: number;
  savedAt: string;
};


// GET /api/consultations/comparisons
export async function getComparisonConsultList(accessToken: string, nextCursor?: number) {
  const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL ?? "";
  const query = new URLSearchParams({ size: "10" });
  if (nextCursor !== undefined) query.set("cursor", String(nextCursor));

  const response = await fetch(`${baseUrl}/api/consultations/comparisons?${query.toString()}`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (response.status !== 200) return null;

  const list = (await response.json()) as ComparisonConsultList;
  return list;
}

// GET /api/consultations/comparisons/{comparisonConsultId}
export async function getComparisonConsult(comparisonConsultId: number, accessToken: string) {
  const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL ?? "";
  const response = await fetch(`${baseUrl}/api/consultations/comparisons/${comparisonConsultId}`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (response.status !== 200) return null;

  const consult = (await response.json()) as ComparisonConsult;
  return consult;
}

// POST /api/consultations/comparisons/{comparisonConsultId}/save
export async function saveComparisonConsult(comparisonConsultId: number, accessToken: string) {
  const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL ?? "";
  const response = await fetch(`${baseUrl}/api/consultations/comparisons/${comparisonConsultId}/save`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (response.status !== 200) return null;

  const saved = (await response.json()) as ComparisonConsultSave;
  return saved;
}