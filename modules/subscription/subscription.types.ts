export type PublicPlan = {
  code: string;
  kind: "plan" | "topup";
  name: string;
  pricePaise: number | null;
  monthlyCredits: number | null;
  features: string[];
  voice: boolean;
};
export type PublicCost = { key: string; label: string; credits: number | null; plans: string[] };
export type CostKey = "resume_analysis" | "interview_text" | "interview_voice" | "skill_gap" | "role_suggestions";
