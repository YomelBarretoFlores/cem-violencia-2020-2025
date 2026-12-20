export const UNKNOWN = "Sin información";
export const NOT_COLLECTED = "No recogida en esta versión";

export const RISK_LEVELS = ["Leve", "Moderado", "Severo"] as const;
export type RiskLevel = (typeof RISK_LEVELS)[number];
