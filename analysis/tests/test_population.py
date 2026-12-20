import polars as pl
import pytest
from openpyxl import Workbook

from cem import population


@pytest.fixture
def inei_file(tmp_path):
    wb = Workbook()
    wb.remove(wb.active)
    for title, years in [("2018-2020", [2018, 2019, 2020]), ("2021-2023", [2021, 2022, 2023])]:
        ws = wb.create_sheet(title)
        ws.append(["POBLACIÓN ESTIMADA AL 30 DE JUNIO"])
        ws.append([])
        ws.append(["Ubigeo", "Departamento", years[0], None, None, years[1], None, None, years[2]])
        ws.append([None, None, *["Total ", "Hombre", "Mujer"] * 3])
        ws.append([])
        ws.append(["000000", "Perú", *[300, 140, 160] * 3])
        ws.append([])
        ws.append(["150000", "Lima", *[200, 90, 110] * 3])
        ws.append(["070000", "Prov. Const. del Callao ", *[100, 50, 50] * 3])
        ws.append([])
        ws.append(["Fuente: INEI"])
    path = tmp_path / "inei.xlsx"
    wb.save(path)
    return path


def test_read_inei_returns_women_by_department_and_year(inei_file):
    df = population.read_inei(inei_file, years=range(2020, 2023))

    assert df.columns == ["department", "year", "women"]
    assert df.filter(pl.col("year") == 2021).sort("department").rows() == [
        ("Callao", 2021, 50),
        ("Lima", 2021, 110),
    ]
    assert sorted(df["year"].unique().to_list()) == [2020, 2021, 2022]


def test_read_inei_rejects_departments_that_do_not_add_up_to_national(inei_file, tmp_path):
    from openpyxl import load_workbook

    wb = load_workbook(inei_file)
    wb["2021-2023"]["E8"] = 999
    broken = tmp_path / "broken.xlsx"
    wb.save(broken)

    with pytest.raises(ValueError, match="do not add up"):
        population.read_inei(broken, years=[2021])


def test_poisson_exact_interval_known_values():
    low, high = population.poisson_interval(10)

    assert low == pytest.approx(4.7954, abs=1e-4)
    assert high == pytest.approx(18.3904, abs=1e-4)
    assert population.poisson_interval(0)[0] == 0.0


def test_department_rates_per_100k_with_national_ratio():
    cases = pl.DataFrame(
        {"department": ["A", "A", "B"], "year": [2021, 2021, 2021], "cases": [1, 1, 1]}
    )
    women = pl.DataFrame({"department": ["A", "B"], "year": [2021, 2021], "women": [1000, 2000]})

    out = population.department_rates(cases, women).sort("department")

    assert out["rate"].to_list() == pytest.approx([200.0, 50.0])
    assert out["ratio_to_national"].to_list() == pytest.approx([2.0, 0.5])
    assert (out["ci_low"] < out["rate"]).all() and (out["rate"] < out["ci_high"]).all()


def test_missing_population_is_an_error():
    cases = pl.DataFrame({"department": ["Z"], "year": [2021], "cases": [1]})
    women = pl.DataFrame({"department": ["A"], "year": [2021], "women": [1000]})

    with pytest.raises(ValueError, match="No population for: Z"):
        population.department_rates(cases, women)
