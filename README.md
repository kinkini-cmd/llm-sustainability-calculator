# LLM Sustainability and Energy Efficiency Calculator

A browser-based dashboard for estimating the environmental impact of LLM inference workloads.

## Run

Open `index.html` in a browser. The app is static and does not require a build step.

## Included Features

- Workload calculator for task, model, quantization, hardware, batch size, token lengths, requests, electricity price, and carbon region.
- Estimated energy, carbon emissions, cost, latency, tokens per second, model quality, and sustainability score.
- Model comparison table with radar, energy, and carbon charts.
- Analytics page with locally saved calculation history.
- Leaderboard ranking the greenest models for the current scenario.
- Local Green AI chatbot that explains the current estimate and suggests improvements.
- Dark and light mode.
- CSV and text report export.

## Estimation Model

The dashboard uses planning estimates based on:

```text
Energy Wh = hardware watts x execution hours x requests
CO2e kg = energy kWh x regional carbon intensity
Score = 40% energy + 30% carbon + 20% cost + 10% latency
```

Throughput, batching, model size, quantization, hardware speed, and task complexity are modeled with local coefficients in `app.js`.
These values are intentionally transparent so they can be replaced with benchmark data, Hugging Face metadata, cloud pricing, or direct NVML measurements later.

## Suggested Next Steps

- Split the calculation engine into a FastAPI service.
- Store calculation history and model metadata in PostgreSQL.
- Add user accounts for saved reports.
- Replace heuristic coefficients with measured benchmark data.
- Add PDF export using a server-side report renderer.
