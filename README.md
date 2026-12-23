# Energy-aware maintenance planning

**Service the machine before it breaks. Run it when power is cheap.**

This project predicts when a machine will fail, then plans a production week so that maintenance happens in time and energy-heavy jobs run in cheap, low-CO₂ hours.

### ▶ [Try to beat the planner in your browser](https://karthickrahul.github.io/energy-aware-maintenance/)

Plan the week yourself, then compare your result with the algorithm.

[![The planner's solution for one week. Bars show the hourly electricity price, and blocks show the jobs. Energy-heavy jobs sit under low bars.](docs/preview.png)](https://karthickrahul.github.io/energy-aware-maintenance/)

*The planner's solution for the week of 24 June 2024. Bars show the electricity price per hour. Darker blocks use more power. The striped block is maintenance.*

## Results

| Question | Result |
|---|---|
| How much electricity cost does the plan save? | **32.1%** over all 52 full weeks of 2024, compared with the average plan that ignores energy |
| How much CO₂ does it save? | **9.8%** over the same weeks |
| Is servicing on prediction cheaper than a fixed interval? | Yes, **24–31%** lower cost per running cycle than the best fixed interval, for breakdown costs from 2 to 10 times the planned cost |
| How accurate is the failure prediction? | Wrong by **13.4 cycles** on average (RMSE 18.4) on 100 test engines |

**The energy savings are a best case.** The jobs are invented, all prices are known in advance, and grid fees and taxes are left out. The maintenance saving uses assumed costs and simulated engines.

## How it works

1. **Predict.** A random forest reads 15 sensors and estimates how many running cycles are left. It is often too optimistic close to failure: this happened for 25 of the 33 test engines with 50 cycles or fewer left.
2. **Protect.** Because of that, the plan keeps a safety margin of 30 cycles. In similar cases, the machine would still have failed too early 1.9% of the time. With a margin of 20, it would have been 10.6%.
3. **Plan.** A solver (mixed-integer programming) places 23 jobs and one maintenance stop in the week with the lowest electricity cost and CO₂.
4. **Compare.** The result is measured against the average of 500 random job orders with the same jobs and the same maintenance rule.

## What is real and what is assumed

| | |
|---|---|
| **Real** | Hourly Czech electricity prices and power generation, 2024 |
| **Calculated** | CO₂ per hour, from the power generated in Czechia by each source. Imports are ignored. The 2024 average is 423.9 g/kWh, 14% below the Electricity Maps figure of 492.8. The likely reason is different input data, but this is not proven. |
| **Simulated** | Machine wear. NASA's simulated aircraft engines stand in for a factory machine, and one engine cycle counts as one running hour. |
| **Assumed** | The jobs and their power, working hours (Monday to Friday, 06:00–22:00), and costs of EUR 10,000 for planned maintenance and EUR 50,000 for a breakdown |

## Notebooks

| Notebook | What it does |
|---|---|
| [01 Load data](notebooks/01_load_data.ipynb) | Checks both datasets and repairs the broken rows at the autumn clock change |
| [02 RUL prediction](notebooks/02_rul_prediction.ipynb) | Predicts the remaining useful life (RUL) and tests it on 100 unseen engines |
| [03 Maintenance cost](notebooks/03_maintenance_cost.ipynb) | Compares run-to-failure, fixed-interval and predictive maintenance |
| [04 Energy profile](notebooks/04_energy_profile.ipynb) | Calculates price and CO₂ for every hour of 2024 |
| [05 Scheduler](notebooks/05_scheduler.ipynb) | Plans the week and tests the plan on 52 weeks |

The website is in `docs/`, and the main results are saved in `outputs/`.

## Run it yourself

You need Python 3.12.

1. Download the code and install the libraries (Windows):

   ```
   git clone https://github.com/karthickrahul/energy-aware-maintenance.git
   cd energy-aware-maintenance
   python -m venv .venv
   .venv\Scripts\activate
   pip install -r requirements.txt
   ```

2. Download the raw data, which is not stored here:
   - [CMAPSSData.zip](https://data.nasa.gov/docs/legacy/CMAPSSData.zip): unzip it into `data/raw/cmapss/CMAPSSData/`
   - `CZ-Combined-2024-hourly-xborder-export.csv` from [Zenodo](https://doi.org/10.5281/zenodo.17866870): put it into `data/raw/energy/`

3. Open the notebooks in VS Code and run them in order, from 01 to 05.

4. Optional: run `python src/build_game_data.py` to rebuild the numbers used by the website.

## Data sources

- **Electricity:** Czech hourly data for 2024 from ENTSO-E, published on [Zenodo, DOI 10.5281/zenodo.17866870](https://doi.org/10.5281/zenodo.17866870), licence [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Changes made: clock-change rows repaired, empty columns removed, CO₂ intensity added.
- **Machine wear:** [NASA C-MAPSS](https://data.nasa.gov/docs/legacy/CMAPSSData.zip) turbofan engine simulation, dataset FD001.
- **CO₂ factors:** mainly IPCC 2014 (Annex III, lifecycle medians). For Czech lignite: 1,052.75 g/kWh from [Electricity Maps](https://github.com/electricitymaps/electricitymaps-contrib). The full list is in [`outputs/co2_emission_factors.csv`](outputs/co2_emission_factors.csv).

## About

A portfolio project by Karthickk Rahul Srinivasan, M.Sc. student of Industrial Engineering at VŠB-TU Ostrava. I chose the topic, approved the methods and assumptions, and ran the analysis. An AI assistant (Claude) wrote the code.
