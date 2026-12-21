import type { Cube } from "../data/schemas";

// Hand-built cube with known answers; row = [year, month, department, type, risk, cases].
export const fixtureCube: Cube = {
  dimensions: ["year", "month", "department", "violence_type", "risk_level"],
  values: {
    year: [2024, 2025],
    month: [1, 2, 3],
    department: ["Lima", "Cusco", "Sin información"],
    violence_type: ["Física", "Psicológica"],
    risk_level: ["Leve", "Moderado", "Severo"],
  },
  rows: [
    [0, 0, 0, 0, 2, 10],
    [0, 0, 0, 1, 0, 20],
    [0, 1, 1, 0, 1, 5],
    [1, 0, 0, 0, 2, 30],
    [1, 1, 1, 1, 0, 15],
    [1, 2, 2, 1, 1, 4],
    [1, 0, 1, 0, 0, 6],
  ],
};

export const fixtureMonths = { "2024": [1, 2], "2025": [1, 2, 3] };

export const fixturePopulation = {
  rows: [
    { department: "Lima", year: 2024, women: 1000 },
    { department: "Cusco", year: 2024, women: 500 },
    { department: "Lima", year: 2025, women: 1000 },
    { department: "Cusco", year: 2025, women: 500 },
  ],
};
