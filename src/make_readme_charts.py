"""Draw the charts used in README.md from the saved notebook results.

Run from the project folder:
    python src/make_readme_charts.py
"""
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
OUT, DOCS = ROOT / "outputs", ROOT / "docs"
INK, SOFT, GRID = "#18242b", "#55656d", "#dfe5e6"
ORANGE, GREY, TEAL = "#bf4a12", "#8fa5b0", "#0b5160"
plt.rcParams.update({"font.size": 12, "text.color": INK, "axes.labelcolor": SOFT, "xtick.color": SOFT, "ytick.color": SOFT,
                     "axes.edgecolor": GRID, "axes.spines.top": False, "axes.spines.right": False, "axes.spines.left": False,
                     "axes.grid": True, "axes.grid.axis": "y", "grid.color": GRID, "axes.axisbelow": True})


def finish(fig, ax, title, subtitle, name):
    ax.tick_params(length=0, pad=9)
    fig.suptitle(title, x=0.02, y=0.97, ha="left", fontsize=16, fontweight="bold")
    fig.text(0.02, 0.85, subtitle, color=SOFT, fontsize=11.5)
    fig.tight_layout(rect=(0, 0, 1, 0.88))
    fig.savefig(DOCS / name, dpi=150, facecolor="white")
    plt.close(fig)
    print("Saved docs/" + name)


# Chart 1: electricity cost per week, both plans
weeks = pd.read_csv(OUT / "schedule_all_weeks.csv", parse_dates=["week"])
fig, ax = plt.subplots(figsize=(10, 4.8))
ax.fill_between(weeks["week"], weeks["smart_EUR"], weeks["naive_EUR"], color=ORANGE, alpha=0.12, linewidth=0)
ax.plot(weeks["week"], weeks["naive_EUR"], color=GREY, linewidth=2)
ax.plot(weeks["week"], weeks["smart_EUR"], color=ORANGE, linewidth=2)
end = weeks.iloc[-1]
ax.annotate("Plans that\nignore energy", (end["week"], end["naive_EUR"]), xytext=(10, 16), textcoords="offset points", va="center", color=INK)
ax.annotate("This planner", (end["week"], end["smart_EUR"]), xytext=(10, -10), textcoords="offset points", va="center", color=INK, fontweight="bold")
ax.set_ylim(0)
ax.set_xlim(weeks["week"].iloc[0], weeks["week"].iloc[-1] + pd.Timedelta(days=56))
ax.set_ylabel("Electricity cost per week (EUR)")
months = pd.date_range("2024-01-01", "2024-12-01", freq="MS")
ax.set_xticks(months, [f"{m:%b}" for m in months])
finish(fig, ax, "The planner was cheaper in all 52 full weeks of 2024",
       "Simulation with the same jobs in both plans. Best case: prices known in advance.", "chart_weekly_cost.png")
assert (weeks["smart_EUR"] < weeks["naive_EUR"]).all()

# Chart 2: maintenance cost for different breakdown costs
cost = pd.read_csv(OUT / "maintenance_cost_sensitivity.csv")
fig, ax = plt.subplots(figsize=(10, 4.8))
for column, label, color, weight in [("best_preventive", "Best fixed interval", TEAL, "normal"),
                                     ("predictive", "Predictive", ORANGE, "bold")]:
    ax.plot(cost["ratio"], cost[column], color=color, linewidth=2)
    ax.annotate(label, (cost["ratio"].iloc[-1], cost[column].iloc[-1]), xytext=(8, 0), textcoords="offset points",
                va="center", color=INK, fontweight=weight)
ax.set_ylim(0, 100)
ax.set_xlim(2, 11.9)
ax.set_xticks(range(2, 11), [f"{r}x" for r in range(2, 11)])
ax.set_xlabel("Cost of a breakdown compared with planned maintenance")
ax.set_ylabel("Cost per running cycle (EUR)")
low, high = cost["saving_vs_preventive_%"].min(), cost["saving_vs_preventive_%"].max()
assert (round(low), round(high)) == (24, 31)
finish(fig, ax, "Predictive maintenance cost 24–31% less than the best fixed interval",
       "Simulated NASA engines. Assumed cost of planned maintenance: EUR 10,000.", "chart_maintenance_cost.png")
assert (cost["predictive"] < cost[["run_to_failure", "best_preventive"]].min(axis=1)).all()
