/** The plan of every candidate who didn't buy one. */
export const FREE_PLAN_KEY = "free";

/** Null means "not decided yet", or for a price "not sold for that period". */
export type PublicPlan = {
  key: string;
  name: string;
  monthlyPriceInPaise: number | null;
  yearlyPriceInPaise: number | null;
  creditsOnSignUp: number | null;
  creditsPerMonth: number | null;
  features: string[];
};
