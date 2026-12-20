# Feature: data pipeline (ETL, quality, statistics, models)

Objective: reproducible Python pipeline from the raw CEM Excel to Parquet, quality report, statistical tests and model comparison, exporting artifacts for the static site.
Branch: `feat/data-pipeline` · Delivery: ask-on-risk · Runner: `uv run pytest` (analysis/)

## Specs

- S1 Source: `data/raw/Violencia_cem.xlsx` (sheet "Base de violencia", 798,329 rows x 25 cols). User: "usaremos eso, elimina el otro archivo excel, porque me comentaron que no era la BD cruda". The raw file is never modified.
- S2 Convert to Parquet: "el excel es demasiado grande, debes de usar un archivo más cómodo y óptimo como parquet."
- S3 Quality: "la carga del archivo y revisión de errores o datos faltantes, cómo preparamos la base" — documented, no backend ("Documentar cómo cargamos el Excel, sin backend").
- S4 Missing data: "ver campos vacíos, tomar decisión de cómo inputarlos (si es necesario) con el método correcto". Public figures keep "Sin información" as its own category; structural "No recogida en esta versión" is never imputed; any imputation lives inside model pipelines fitted on training folds only.
- S5 Statistics: "las pruebas estadísticas", "analizar los supuestos de cada modelo, ver los resultados". Report effect sizes alongside p-values.
- S6 Models: "(KNN, Random Forest, logisticRegressuon  y HIST Gradient Boosting ). Pero igual puedes agregar lo que has mencionado." Target Y = `Nivel de riesgo` (accepted). Add a most-frequent baseline. Exclude `Grupo de edad` (redundant) and `Tentativa de feminicidio` (leakage).
- S7 Process: "analizar todo de la manera correcta, los supuestas, etc. Lo importante en el proceso de análisis, es el punto central."
- S9 Rates: user chose "Casos y tasa (Recomendado)": absolute cases and rate per 100k women using INEI population by department and year.
- S8 Engineering: "seguir las buenas prácticas", "Siempre verificar las implementaciones, hacer los test correspondientes", "No quiero que comentes demasiado el código", commits without co-author.

## Tasks

- [x] T1 S1,S2,S8 — scaffold (uv, ruff, pytest) + ingest Excel → raw Parquet with schema checks — inline — decff2f
- [x] T2 S3,S4 — quality profiling report (nulls, sentinels, ranges, duplicates, categories by year) — inline — decff2f
- [x] T3 S4 — cleaning/normalization → clean Parquet — inline — baf8eac
- [x] T4 S5 — statistical tests with assumptions and effect sizes — inline — 25f1f5a
- [x] T5 S4,S6,S7 — modeling: preprocessing, CV, KNN vs RF vs LR vs HGB vs baseline — delegated (context backstop) — (next commit)
- [ ] T6 S3,S5,S6,S9 — INEI female population, department rates with exact Poisson CI, cubes and web artifacts — inline

## Log

- L1 (2026-12-20) User request: "Se debe de realizar un sistema con nuestra base de violencia CEM 2020–2025. El público debe poder elegir año, departamento, tipo de violencia y nivel de riesgo; ver cifras, tablas y gráficos que cambien con su selección; tocar un departamento en el mapa para ver su información; comparar años y departamentos usando los mismos meses; leer explicaciones sencillas de los resultados y descargar un reporte. En un apartado técnico separado dejemos la carga del archivo y revisión de errores o datos faltantes, cómo preparamos la base, las pruebas estadísticas y la comparación de KNN con los demás modelos, incluyendo sus resultados y limitaciones."
- L2 Stack agreed: Python for analysis; Astro + React + D3 static site, Tailwind, shadcn, pnpm; no backend.
- L3 Old `VIOLENCIA_.xlsx` deleted per user (not raw; lacked `Sexo de la persona atendida`). New file moved to `data/raw/`.
- L4 T1-T2 evidence: 80 MB xlsx → 6.5 MB Parquet in ~6 s (fastexcel). 22 tests pass, ruff clean.
- L5 Quality findings: `sex` constant "Mujer" (base covers women only); `cases` always 1 (row = case); 2020 lacks April-June (months 3, 7-9 very low); 15,084 fully duplicated rows in 6,490 groups (kept: no person ID, may be distinct women); age 0 = 1,804 and age >= 100 = 19 (kept, flagged); 92 rows with department "Sin información"; no true nulls except `additional_modality` (4 values, dropped).
- L6 Cleaning decisions (no imputation): Title Case variants unified to most frequent spelling (aggressor_bond, education_level); `prior_protection` "Sin información" with prior_complaint "No" → "No aplica" (160,975); `disability` fully-unknown months (2020 to mid 2021) → "No recogida en esta versión" (166,630); `violence_modality` collected only from Oct 2023; aggression forms split into a list (58 forms, "Sin forma marcada" → empty list). Rows and cases preserved: 798,329.
- L7 (2026-12-20) User: "Y ahora sí la variable respuesta sería la violencia contra la mujer cierto?" Answered: no, it is constant (all rows are women); Y stays `risk_level`. User confirmed presenting the site as violence against women.
- L8 Plan approved: ~/.claude/plans/drifting-wibbling-orbit-of-f408ddd9-1b09-45f6-a6d5-b68469a0ccd8.md. Model window Jul 2021-Dec 2025 (disability collected from 2021-07): dev Jul 2021-Dec 2024 (489,891), out-of-time test 2025 (141,808). Department rates move to T6 because they need INEI population.
- L9 T4 results (reports/stats.json, n=798,329, Holm over the primary family): every association with risk is significant but small or negligible. Strongest: violence_type V=0.195 (small), department V=0.146 (small); bond 0.086, education 0.072, attention 0.070; prior complaint, protection, disability, paid work, age group negligible. Sensitivity on "Nuevo" only gives the same picture (violence_type 0.214). Age by risk: normality OK (|skew|<1), variance ratio 1.21 → classic ANOVA, eta²=0.0045 (negligible); Kruskal agrees (eps²=0.0047). Kendall tau-b education/age vs risk ≈ -0.05 (negligible). Risk composition by year V=0.065 (negligible).
- L10 Yearly counts assumption failure found and fixed: with 2020 included, Poisson dispersion 449 and 2020 residuals show a structured pattern (+40 Jan/Feb, -59 Aug): a lockdown break violating the shared-seasonality assumption. Main model now uses complete years 2021-2025 (12 months, ref 2021): dispersion 36 → NB; 2022 IRR 0.947 [0.912, 0.984], 2023-2025 ≈ 1.01 (n.s.). 2020 kept as sensitivity with residual evidence (mean |Pearson| 38.4 vs 6-10). statsmodels joint NB MLE did not converge (BFGS) or returned NaN (Newton) for tiny alpha; replaced by profile likelihood over log(alpha) + NB GLM; alpha matches converged MLE values (0.00220, 0.03758). 47 tests pass.
- L11 T5 results (2025 out-of-time test, n=141,808): macro-F1 HGB 0.510, RF 0.501, LR 0.486, KNN 0.442, dummy 0.227. Severo recall: LR 0.608, HGB 0.605, RF 0.562, KNN 0.285. Every model beats KNN (paired bootstrap CI excludes 0; Nadeau-Bengio p<=0.0002). KNN best: k=15, distance, manhattan, form category counts; learning curve still rising at 100k (sample not sufficient for KNN). RF overfits (train-CV gap 0.20). Age linear in log-odds is adequate (spline gain 0.0017). bond vs bond_detail V=0.99996 (excluded). prior_complaint x prior_protection V=1.0 (structural, "No aplica"). Top importance: aggression_forms, violence_type, department. No imputation needed: 88 sentinel rows of 631,699 (0.014%). Verified by parent: 136 tests, ruff clean, excluded columns absent, dummy macro-F1 recomputed by hand (0.2266). Full run ~10 min.
