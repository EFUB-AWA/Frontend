export type ComparisonProperty = {
  propertyId: number;
  name: string;
};

export type ComparisonConsult = {
  comparisonConsultId: number;
  analysisRunId: number;
  properties: ComparisonProperty[];
  summary: string;
  description: string;
  prosAndCons: string;
  status: string;
  completedAt: string;
  savedAt: string;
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


export async function getComparisonConsultList(accessToken: string, nextCursor?: number) {
  const query = new URLSearchParams({ size: "10" });
  if (nextCursor !== undefined) query.set("cursor", String(nextCursor));

  const response = await fetch(`/api/consultations/comparisons?${query.toString()}`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (response.status !== 200) return null;

  const list = (await response.json()) as ComparisonConsultList;
  return list;
}

export async function getComparisonConsult(comparisonConsultId: number, accessToken: string) {
  const response = await fetch(`/api/consultations/comparisons/${comparisonConsultId}`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (response.status !== 200) return null;

  const consult = (await response.json()) as ComparisonConsult;
  return consult;
}

export async function saveComparisonConsult(comparisonConsultId: number, accessToken: string) {
  const response = await fetch(`/api/consultations/comparisons/${comparisonConsultId}/save`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (response.status !== 200) return null;

  const saved = (await response.json()) as ComparisonConsultSave;
  return saved;
}