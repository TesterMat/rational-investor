export type DecisionEntry = {
  id: string; time: string; ticker: string; decision: string; thesis: string; price: number; value: number;
  against: string; invalidation: string; exitPlan: string; emotion: string; checks: boolean[]; outcome?: string;
};

export const journalDecisions = ["Nie robię nic (czekam)", "Rozważam zakup", "Rozważam sprzedaż", "Odrzucam tezę"];
export const journalKey = "dziennik";
