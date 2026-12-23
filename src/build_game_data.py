"""Collect the numbers the "Beat the Planner" game needs and write docs/data.js.

Run from the project folder, after notebooks 02, 04 and 05:
    python src/build_game_data.py
"""
import json
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "outputs"
DAY_START, DAY_HOURS = 6, 16          # working time 06:00-22:00, as in notebook 05

plan = pd.read_csv(OUT / "schedule_one_week.csv", parse_dates=["start_time"])
planner = plan[plan["plan"] == "Energy-aware"]
monday = planner["start_time"].min().normalize()
assert monday.day_of_week == 0

profile = pd.read_csv(ROOT / "data" / "processed" / "energy_profile_2024.csv")
profile["time"] = (pd.to_datetime(profile["time_utc"], utc=True)
                   .dt.tz_convert("Europe/Prague").dt.tz_localize(None))
hours = profile[(profile["time"] >= monday) & (profile["time"] < monday + pd.Timedelta(days=5))
                & profile["time"].dt.hour.between(DAY_START, DAY_START + DAY_HOURS - 1)]
assert len(hours) == 5 * DAY_HOURS

# the machine: same rule as notebook 05 (predicted remaining life closest to 50 cycles)
engines = pd.read_csv(OUT / "rul_test_predictions.csv")
machine = engines.loc[(engines["predicted_RUL"] - 50).abs().idxmin()]

comparison = pd.read_csv(OUT / "schedule_comparison.csv", index_col=0)
naive = comparison.loc["Naive (average of 500 orders)"]
smart = comparison.loc["Energy-aware"]
weeks = pd.read_csv(OUT / "schedule_all_weeks.csv").sum(numeric_only=True)

# every hour of 2024 as one character (0 = cheapest, z = most expensive), for the picture at the top
year = profile.assign(day=profile["time"].dt.day_of_year, hour=profile["time"].dt.hour,
                      rank=(profile["price_eur_per_MWh"].rank(pct=True) * 35).round().astype(int))
grid = year.pivot_table(index="day", columns="hour", values="rank", aggfunc="first").ffill(axis=1).astype(int)
assert grid.shape == (366, 24)
heatmap = "".join("0123456789abcdefghijklmnopqrstuvwxyz"[v] for v in grid.to_numpy().ravel())

maintenance = pd.read_csv(OUT / "maintenance_cost_sensitivity.csv")["saving_vs_preventive_%"]

data = {
    "monday": f"{monday:%Y-%m-%d}",
    "dayStart": DAY_START,
    "dayHours": DAY_HOURS,
    "price": hours["price_eur_per_MWh"].round(2).tolist(),
    "co2": hours["co2_g_per_kWh"].round(1).tolist(),
    "planner": [{"job": r.job, "hours": int(r.hours), "kW": int(r.kW),
                 "start": (r.start_time.normalize() - monday).days * DAY_HOURS + r.start_time.hour - DAY_START}
                for r in planner.itertuples()],
    "machine": {"engine": int(machine["unit"]), "predicted": float(machine["predicted_RUL"]),
                "actual": int(machine["true_RUL"]), "margin": 30, "limit": 20},
    # margin -> % of similar training moments where the machine fails too early (notebook 05, Cell 2)
    "tooLate": {"40": 0.0, "30": 1.9, "20": 10.6, "10": 26.9, "0": 53.9},
    "breakdownCost": 50000,           # ASSUMED EXAMPLE COST (notebook 03)
    "naive": {"eur": float(naive["electricity_cost_EUR"]), "kg": float(naive["CO2_kg"])},
    "smart": {"eur": float(smart["electricity_cost_EUR"]), "kg": float(smart["CO2_kg"])},
    "heatmap": heatmap,
    "maintenance": [round(float(maintenance.min())), round(float(maintenance.max()))],
    "year": {"weeks": 52,
             "cost": round(float(100 * weeks["saved_EUR"] / weeks["naive_EUR"]), 1),
             "co2": round(float(100 * weeks["saved_kg"] / weeks["naive_kg"]), 1)},
}
target = ROOT / "docs" / "data.js"
target.write_text("// Made by src/build_game_data.py. Do not edit by hand.\nconst DATA = "
                  + json.dumps(data, indent=1) + ";\n", encoding="utf-8")
print(f"Wrote {target.relative_to(ROOT)}: week of {monday:%d %B %Y}, {len(data['planner'])} blocks, year {data['year']}")
