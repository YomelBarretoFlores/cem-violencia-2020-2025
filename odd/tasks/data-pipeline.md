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
- S8 Engineering: "seguir las buenas prácticas", "Siempre verificar las implementaciones, hacer los test correspondientes", "No quiero que comentes demasiado el código", commits without co-author.

## Tasks

- [x] T1 S1,S2,S8 — scaffold (uv, ruff, pytest) + ingest Excel → raw Parquet with schema checks — inline — decff2f
- [x] T2 S3,S4 — quality profiling report (nulls, sentinels, ranges, duplicates, categories by year) — inline — decff2f
- [x] T3 S4 — cleaning/normalization → clean Parquet — inline — (next commit)
- [ ] T4 S5 — statistical tests with assumptions and effect sizes — inline
- [ ] T5 S6 — modeling: preprocessing, CV, KNN vs RF vs LR vs HGB vs baseline — inline
- [ ] T6 S3,S5,S6 — export artifacts for the web — inline

## Log

- L1 (2026-12-20) User request: "Se debe de realizar un sistema con nuestra base de violencia CEM 2020–2025. El público debe poder elegir año, departamento, tipo de violencia y nivel de riesgo; ver cifras, tablas y gráficos que cambien con su selección; tocar un departamento en el mapa para ver su información; comparar años y departamentos usando los mismos meses; leer explicaciones sencillas de los resultados y descargar un reporte. En un apartado técnico separado dejemos la carga del archivo y revisión de errores o datos faltantes, cómo preparamos la base, las pruebas estadísticas y la comparación de KNN con los demás modelos, incluyendo sus resultados y limitaciones."
- L2 Stack agreed: Python for analysis; Astro + React + D3 static site, Tailwind, shadcn, pnpm; no backend.
- L3 Old `VIOLENCIA_.xlsx` deleted per user (not raw; lacked `Sexo de la persona atendida`). New file moved to `data/raw/`.
- L4 T1-T2 evidence: 80 MB xlsx → 6.5 MB Parquet in ~6 s (fastexcel). 22 tests pass, ruff clean.
- L5 Quality findings: `sex` constant "Mujer" (base covers women only); `cases` always 1 (row = case); 2020 lacks April-June (months 3, 7-9 very low); 15,084 fully duplicated rows in 6,490 groups (kept: no person ID, may be distinct women); age 0 = 1,804 and age >= 100 = 19 (kept, flagged); 92 rows with department "Sin información"; no true nulls except `additional_modality` (4 values, dropped).
- L6 Cleaning decisions (no imputation): Title Case variants unified to most frequent spelling (aggressor_bond, education_level); `prior_protection` "Sin información" with prior_complaint "No" → "No aplica" (160,975); `disability` fully-unknown months (2020 to mid 2021) → "No recogida en esta versión" (166,630); `violence_modality` collected only from Oct 2023; aggression forms split into a list (58 forms, "Sin forma marcada" → empty list). Rows and cases preserved: 798,329.
