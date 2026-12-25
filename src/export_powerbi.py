"""Write tidy CSV tables for a Power BI dashboard to outputs/powerbi/.

Uses only files already saved by notebooks 02 to 05. Nothing is modelled again here.
Run from the project folder:
    python src/export_powerbi.py
"""
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "outputs"
PROFILE = ROOT / "data" / "processed" / "energy_profile_2024.csv"
TARGET = OUT / "powerbi"

SOURCES = {
    OUT / "rul_test_predictions.csv": "02_rul_prediction",
    OUT / "maintenance_cost_sensitivity.csv": "03_maintenance_cost",
    PROFILE: "04_energy_profile",
    OUT / "co2_benchmark_comparison.csv": "04_energy_profile",
    OUT / "schedule_all_weeks.csv": "05_scheduler",
    OUT / "schedule_comparison.csv": "05_scheduler",
}
missing = [f"  {p.relative_to(ROOT)}  (run notebook {nb})" for p, nb in SOURCES.items() if not p.exists()]
if missing:
    raise SystemExit("These files are missing:\n" + "\n".join(missing))
TARGET.mkdir(exist_ok=True)


def save(table, name):
    table.to_csv(TARGET / name, index=False)
    print(f"  {name:28s} {len(table):5d} rows")


print("Writing to outputs/powerbi/")

# (2) weekly savings
weeks = pd.read_csv(OUT / "schedule_all_weeks.csv")
weekly = weeks.rename(columns={"week": "week_start", "saved_EUR": "saved_eur", "saved_kg": "saved_kg_co2"})
save(weekly[["week_start", "saved_eur", "saved_kg_co2"]], "weekly_savings.csv")

# (3) price and CO2 for every hour, in Czech local time; seasons as in notebook 04
profile = pd.read_csv(PROFILE)
local = pd.to_datetime(profile["time_utc"], utc=True).dt.tz_convert("Europe/Prague").dt.tz_localize(None)
season = {12: "Winter", 1: "Winter", 2: "Winter", 3: "Spring", 4: "Spring", 5: "Spring",
          6: "Summer", 7: "Summer", 8: "Summer", 9: "Autumn", 10: "Autumn", 11: "Autumn"}
hourly = pd.DataFrame({
    "timestamp": local.dt.strftime("%Y-%m-%d %H:%M:%S"),
    "month": local.dt.month,
    "season": local.dt.month.map(season),
    "hour": local.dt.hour,
    "price_eur_per_mwh": profile["price_eur_per_MWh"],
    "co2_g_per_kwh": profile["co2_g_per_kWh"].round(1),
})
save(hourly, "hourly_energy.csv")

# (4) maintenance cost: one row per cost ratio and strategy
wide = pd.read_csv(OUT / "maintenance_cost_sensitivity.csv")
names = {"run_to_failure": "Run-to-failure", "best_preventive": "Preventive (best interval)", "predictive": "Predictive"}
sensitivity = wide.melt(id_vars="ratio", value_vars=list(names), var_name="strategy", value_name="cost_per_cycle_eur")
sensitivity["strategy"] = sensitivity["strategy"].map(names)
sensitivity = sensitivity.rename(columns={"ratio": "cost_ratio"}).sort_values(["cost_ratio", "strategy"])
save(sensitivity, "maintenance_sensitivity.csv")

# (5) failure prediction on the 100 test engines
rul = pd.read_csv(OUT / "rul_test_predictions.csv").rename(
    columns={"unit": "engine", "true_RUL": "true_rul", "predicted_RUL": "predicted_rul"})
save(rul[["engine", "true_rul", "predicted_rul"]], "rul_test.csv")

# (1) headline results, summed up from the same files
error = rul["predicted_rul"] - rul["true_rul"]
near = rul["true_rul"] <= 50
total = weeks.sum(numeric_only=True)
example = pd.read_csv(OUT / "schedule_comparison.csv", index_col=0).loc["Energy-aware"]
co2 = pd.read_csv(OUT / "co2_benchmark_comparison.csv", index_col=0)["g_CO2_per_kWh"]
ours = co2[co2.index.str.contains("used from here on")].iloc[0]
benchmark = co2[co2.index.str.startswith("Benchmark")].iloc[0]
saving = wide["saving_vs_preventive_%"]

BEST_CASE = "Best case: invented jobs, prices known in advance, grid fees and taxes left out"
ASSUMED = "Assumed example costs, simulated engines; breakdown cost 2x to 10x planned cost"
SIMULATED = "Simulated NASA engines (C-MAPSS FD001)"
kpis = pd.DataFrame([
    ("Electricity cost saving, 52 weeks", 100 * total["saved_EUR"] / total["naive_EUR"], "%", "05_scheduler", BEST_CASE),
    ("CO2 saving, 52 weeks", 100 * total["saved_kg"] / total["naive_kg"], "%", "05_scheduler", BEST_CASE),
    ("Electricity cost saved, 52 weeks", total["saved_EUR"], "EUR", "05_scheduler", BEST_CASE),
    ("CO2 saved, 52 weeks", total["saved_kg"], "kg", "05_scheduler", BEST_CASE),
    ("Electricity cost saving, example week", example["cost_saving_%"], "%", "05_scheduler", "Week of 24 June 2024. " + BEST_CASE),
    ("CO2 saving, example week", example["CO2_saving_%"], "%", "05_scheduler", "Week of 24 June 2024. " + BEST_CASE),
    ("Predictive vs best preventive, lowest saving", saving.min(), "%", "03_maintenance_cost", ASSUMED),
    ("Predictive vs best preventive, highest saving", saving.max(), "%", "03_maintenance_cost", ASSUMED),
    ("Prediction error (MAE), 100 test engines", error.abs().mean(), "cycles", "02_rul_prediction", SIMULATED),
    ("Prediction error (RMSE), 100 test engines", (error ** 2).mean() ** 0.5, "cycles", "02_rul_prediction", SIMULATED),
    ("Prediction error (MAE), true RUL 50 or less", error[near].abs().mean(), "cycles", "02_rul_prediction", f"{near.sum()} engines. " + SIMULATED),
    ("Too optimistic, true RUL 50 or less", (error[near] > 0).sum(), "engines", "02_rul_prediction", f"Out of {near.sum()} engines. " + SIMULATED),
    ("Average CO2 intensity 2024", ours, "g/kWh", "04_energy_profile", "Our calculation; imports ignored"),
    ("Average CO2 intensity 2024, benchmark", benchmark, "g/kWh", "04_energy_profile", "Electricity Maps figure, noted by the author, not recalculated"),
], columns=["kpi", "value", "unit", "source_notebook", "note"])
kpis["value"] = kpis["value"].astype(float).round(1)
save(kpis, "kpis.csv")
