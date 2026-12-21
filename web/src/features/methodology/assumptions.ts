export type AssumptionRow = {
  scope: string;
  assumption: string;
  criterion: string;
  observed: string;
  // null: no formal check was possible; unknownLabel says why.
  passes: boolean | null;
  unknownLabel?: string;
};
