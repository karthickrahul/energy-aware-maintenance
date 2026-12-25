# Energy-aware maintenance planning

This project plans one week of work for one machine. It predicts when the machine is likely to fail, schedules maintenance before that point, and puts energy-heavy jobs into hours when electricity is cheap and low in CO₂. It uses real Czech electricity data from 2024 and simulated machine wear. It is a student portfolio project, not a tool that has been used in a factory.

**Demo: [karthickrahul.github.io/energy-aware-maintenance](https://karthickrahul.github.io/energy-aware-maintenance/)**. Plan the week yourself and compare your result with the planner.

[![One planned week. Bars show the electricity price for each hour, and blocks show the jobs. Energy-heavy jobs sit in the cheap midday hours, and maintenance is on Monday evening, when electricity is expensive.](docs/preview.png)](https://karthickrahul.github.io/energy-aware-maintenance/)

*The planner's week of 24 June 2024. Bars show the electricity price for each hour. Darker blocks use more power. The striped block is maintenance.*

## Results

**Energy:** in a 52-week simulation, the planner cut electricity cost by **32%** and CO₂ by **10%** compared with energy-unaware plans. This is a best case with prices known in advance.

![Line chart of weekly electricity cost in 2024. The planner is below the plans that ignore energy in all 52 weeks.](docs/chart_weekly_cost.png)

**Maintenance:** predictive maintenance was **24–31%** cheaper than the best fixed interval, on simulated engine data under assumed costs.

![Line chart of maintenance cost per running cycle. Predictive maintenance is below the best fixed interval for every breakdown cost from 2 to 10 times the cost of planned maintenance.](docs/chart_maintenance_cost.png)

## Power BI dashboard

The saved results are also shown in a Power BI dashboard with three pages.

**Overview:** the headline savings and the total EUR and kg of CO₂ saved over the 52 weeks. The energy savings come from a 52-week simulation and are a best case with prices known in advance. The maintenance savings use simulated engine data and assumed costs.

![Power BI overview page with the headline savings and the total EUR and kg of CO₂ saved in 2024.](docs/powerbi_overview.png)

**Energy:** the average electricity price and CO₂ for each hour of the day in 2024. In spring and summer, both are lowest around midday. CO₂ is calculated from electricity produced in Czechia and ignores imports.

![Power BI energy page with price and CO₂ by hour and season, and a table of average prices by month and hour.](docs/powerbi_energy.png)

**Maintenance:** the cost of predictive maintenance against the best fixed interval, under assumed costs, and the predicted against the real remaining life of 100 simulated NASA test engines.

![Power BI maintenance page with maintenance cost by cost ratio, and a scatter chart of predicted and real remaining life.](docs/powerbi_maintenance.png)

To explore it, download [`dashboard/energy_dashboard.pbix`](dashboard/energy_dashboard.pbix) and open it in Power BI Desktop, which is free and runs on Windows. The tables behind it are explained in [`outputs/powerbi/`](outputs/powerbi/README.md).

## How it works

Each step is one notebook.

1. **[Check the data](notebooks/01_load_data.ipynb).** Load both datasets, look for errors and repair them. The electricity file had broken rows at the autumn clock change.
2. **[Predict failure](notebooks/02_rul_prediction.ipynb).** A model reads the sensor values and estimates how many running cycles are left. On 100 test engines it was wrong by 13.4 cycles on average. Close to failure it was often too optimistic.
3. **[Compare maintenance strategies](notebooks/03_maintenance_cost.ipynb).** Compare the cost of repairing after a breakdown, servicing at a fixed interval, and servicing when the model predicts failure.
4. **[Find cheap, low-CO₂ hours](notebooks/04_energy_profile.ipynb).** Combine the electricity price with a calculated CO₂ value for every hour of 2024.
5. **[Plan the week](notebooks/05_scheduler.ipynb).** Set a maintenance deadline with a safety margin of 30 cycles, because the prediction can be too optimistic. Then find the timetable with the lowest electricity cost and CO₂, and compare it with the average of 500 random job orders that follow the same maintenance rule.

## Limitations

- **Simulated wear.** The machine data come from NASA's simulated aircraft engines, used as a stand-in for the wear of a factory machine. One engine cycle is treated as one running hour.
- **Assumed costs.** Planned maintenance is set at EUR 10,000, and a breakdown at 2 to 10 times that amount. These are example values, not costs from a real plant.
- **Assumed jobs.** The job list, power use and working hours (Monday to Friday, 06:00–22:00) are invented. There is only one machine.
- **CO₂ ignores imports.** CO₂ is calculated from electricity produced in Czechia. The 2024 average is 14% below the figure noted from Electricity Maps.
- **Prices known in advance.** The planner sees all prices for the week. A real planner would need forecasts, so real savings would probably be lower.
- **Market price only.** Grid fees and taxes are left out, so the percentage saved on a full electricity bill would be smaller.

## Data sources

- **Machine wear:** NASA C-MAPSS turbofan engine simulation, dataset FD001 ([download](https://data.nasa.gov/docs/legacy/CMAPSSData.zip)).
- **Electricity:** Czech hourly data for 2024 from ENTSO-E, published on Zenodo, [DOI 10.5281/zenodo.17866870](https://doi.org/10.5281/zenodo.17866870), licence [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Changes made: clock-change rows repaired, empty columns removed, CO₂ values added.
- **CO₂ factors:** mainly IPCC 2014, with the factor for Czech coal from [Electricity Maps](https://github.com/electricitymaps/electricitymaps-contrib). [Full list](outputs/co2_emission_factors.csv).

## How to run it

You need Python 3.12. These commands are for Windows.

1. Get the code and install the libraries:

   ```
   git clone https://github.com/karthickrahul/energy-aware-maintenance.git
   cd energy-aware-maintenance
   py -3.12 -m venv .venv
   .venv\Scripts\activate
   pip install -r requirements.txt
   ```

2. Download the raw data, which is not stored in this repository:
   - Unzip `CMAPSSData.zip` into `data/raw/cmapss/CMAPSSData/`
   - Put `CZ-Combined-2024-hourly-xborder-export.csv` into `data/raw/energy/`

3. Open the notebooks in VS Code, choose the `.venv` kernel, and run them in order from 01 to 05.

The results are saved in `outputs/`, and the website is in `docs/`.

## About

By Karthickk Rahul Srinivasan, M.Sc. student of Industrial Engineering at VŠB-TU Ostrava.

**The code was written with AI assistance (Claude).** I chose the topic, approved the methods and assumptions, and ran the analysis.
