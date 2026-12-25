# Tables for Power BI

Made by `src/export_powerbi.py` from the saved results of notebooks 02 to 05. Don't edit the CSV files by hand: run the script again instead.

**Format:** comma-separated, decimal point (`12.5`), dates as `YYYY-MM-DD`. If your computer uses a decimal comma (for example Czech settings), choose **English (United States)** as the locale when you set the column types in Power BI. Otherwise numbers can be read wrongly.

## kpis.csv: headline results, one row per number
| Column | Meaning |
|---|---|
| `kpi` | Name of the result |
| `value` | The number, rounded to 1 decimal |
| `unit` | %, EUR, kg, cycles, engines or g/kWh. Units differ between rows, so never add up this column. |
| `source_notebook` | Notebook the number comes from |
| `note` | Limits of the number. Show it on the dashboard. |

## weekly_savings.csv: 52 full weeks of 2024
| Column | Meaning |
|---|---|
| `week_start` | Monday of the week |
| `saved_eur` | Electricity cost saved by the energy-aware plan (EUR), compared with the average of 500 random job orders |
| `saved_kg_co2` | CO₂ saved (kg), same comparison |

Best case: the jobs are invented, prices are known in advance, and grid fees and taxes are left out.

## hourly_energy.csv: all 8,784 hours of 2024 in Czechia
| Column | Meaning |
|---|---|
| `timestamp` | Start of the hour, Czech local time. 27 October 02:00 appears twice and 31 March 02:00 is missing, because of the clock changes. |
| `month` | 1 to 12 |
| `season` | Winter = Dec to Feb, Spring = Mar to May, Summer = Jun to Aug, Autumn = Sep to Nov |
| `hour` | Hour of the day, 0 to 23 |
| `price_eur_per_mwh` | Day-ahead electricity price (EUR/MWh). Can be negative. |
| `co2_g_per_kwh` | Calculated CO₂ intensity of Czech generation (g/kWh). Imports are ignored. |

The simple average of `co2_g_per_kwh` is 413.3. The 423.9 in `kpis.csv` gives more weight to hours with more generation, so the two differ on purpose.

## maintenance_sensitivity.csv: 17 cost ratios × 3 strategies
| Column | Meaning |
|---|---|
| `cost_ratio` | Breakdown cost divided by planned maintenance cost, from 2 to 10 |
| `strategy` | Run-to-failure, Preventive (best interval) or Predictive |
| `cost_per_cycle_eur` | Maintenance cost per running cycle (EUR) |

Based on an **assumed** planned maintenance cost of EUR 10,000 and simulated engines.

## rul_test.csv: 100 NASA test engines
| Column | Meaning |
|---|---|
| `engine` | Engine number in the C-MAPSS FD001 test set |
| `true_rul` | Real remaining useful life (cycles) |
| `predicted_rul` | Predicted remaining useful life (cycles). The model cannot predict above 125. |

## Data credit
Electricity data: ENTSO-E via [Zenodo, DOI 10.5281/zenodo.17866870](https://doi.org/10.5281/zenodo.17866870), CC BY 4.0, cleaned and combined with calculated CO₂ values. Engine data: NASA C-MAPSS (simulated).
