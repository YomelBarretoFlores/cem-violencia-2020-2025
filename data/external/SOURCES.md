# External sources

## inei_population_department_sex.xlsx

- Title: "Población estimada al 30 de junio, por años calendario y sexo, según departamento, 2000-2026"
- Publisher: Instituto Nacional de Estadística e Informática (INEI), Perú
- Underlying publication: Perú: Estimaciones y Proyecciones de Población Departamental, por Años Calendario y Edad Simple, 1995-2030, Boletín Especial N° 25
- URL: https://m.inei.gob.pe/media/MenuRecursivo/indices_tematicos/proy_03_4.xlsx
- Index page: https://m.inei.gob.pe/estadisticas/indice-tematico/population/
- Retrieved: 2026-12-20
- Used for: female population ("Mujer") by department and year 2020-2025, denominator of rates per 100,000 women.
- SHA-256: 4138ba83babb0ecb96e5f2c2ccc684fa1ce217678f4460fc6e2abcb358be4ae6

## Natural Earth admin-1 (map geometry)

- Title: Natural Earth 1:10m Cultural Vectors, Admin 1 – States, Provinces (v5.1.2)
- URL: https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/ne_10m_admin_1_states_provinces.geojson
- License: public domain (https://www.naturalearthdata.com/about/terms-of-use/)
- Retrieved: 2026-12-20
- SHA-256: 22d0e3ad85eb3e27f17cabf8ba2d50e554fbc27a87796ff891d958185da62fb5 (40.7 MB, not versioned)
- Build: `pnpm build:geo <path>` in `web/` keeps the 26 Peru features, merges "Lima Province" (Lima Metropolitana) into "Lima" as CEM and INEI report it, simplifies all arcs except Callao's, and writes `web/src/data/geo/peru-departments.topo.json` (25 departments, 15 KB gzipped).
- Used for: map display only. Boundaries are generalized, not official cartography.
