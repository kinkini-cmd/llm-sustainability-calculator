const models = [
  { id: "mistral-7b", name: "Mistral-7B", params: 7, quality: 91, baseTps: 138, memory: 14 },
  { id: "llama3-8b", name: "Llama 3 8B", params: 8, quality: 93, baseTps: 128, memory: 16 },
  { id: "gemma-2b", name: "Gemma 2B", params: 2, quality: 86, baseTps: 265, memory: 4 },
  { id: "flan-t5-xl", name: "Flan-T5 XL", params: 3, quality: 88, baseTps: 232, memory: 6 },
  { id: "phi-3-mini", name: "Phi-3 Mini", params: 3.8, quality: 89, baseTps: 218, memory: 7.6 },
  { id: "gpt-oss", name: "GPT-OSS", params: 20, quality: 94, baseTps: 72, memory: 40 },
  { id: "deepseek", name: "DeepSeek", params: 16, quality: 92, baseTps: 82, memory: 32 },
  { id: "tinyllama", name: "TinyLlama", params: 1.1, quality: 79, baseTps: 330, memory: 2.2 }
];

const tasks = [
  { id: "classification", name: "Text Classification", multiplier: 0.68 },
  { id: "sentiment", name: "Sentiment Analysis", multiplier: 0.6 },
  { id: "translation", name: "Translation", multiplier: 1.05 },
  { id: "summarization", name: "Summarization", multiplier: 1.18 },
  { id: "qa", name: "Question Answering", multiplier: 0.92 },
  { id: "chatbot", name: "Chatbot", multiplier: 1 },
  { id: "code", name: "Code Generation", multiplier: 1.28 }
];

const quantizations = [
  { id: "fp32", name: "FP32", energy: 1.25, speed: 0.72, qualityPenalty: 0 },
  { id: "fp16", name: "FP16", energy: 1, speed: 1, qualityPenalty: 0.5 },
  { id: "int8", name: "INT8", energy: 0.7, speed: 1.35, qualityPenalty: 1.7 },
  { id: "int4", name: "INT4", energy: 0.52, speed: 1.65, qualityPenalty: 4.2 }
];

const hardware = [
  { id: "rtx4090", name: "NVIDIA RTX 4090", watts: 320, rate: 0.42, speed: 1.35 },
  { id: "a100", name: "NVIDIA A100", watts: 400, rate: 0.68, speed: 1.65 },
  { id: "t4", name: "NVIDIA T4", watts: 70, rate: 0.18, speed: 0.64 },
  { id: "m2ultra", name: "Apple M2 Ultra", watts: 120, rate: 0.22, speed: 0.86 },
  { id: "xeon", name: "Intel Xeon CPU", watts: 165, rate: 0.11, speed: 0.22 }
];

const regions = [
  { id: "global", name: "Global Average", intensity: 0.42 },
  { id: "us", name: "United States", intensity: 0.37 },
  { id: "eu", name: "European Union", intensity: 0.25 },
  { id: "india", name: "India", intensity: 0.71 },
  { id: "sri-lanka", name: "Sri Lanka", intensity: 0.47 },
  { id: "renewables", name: "Renewables PPA", intensity: 0.05 }
];

const defaultState = {
  task: "chatbot",
  model: "mistral-7b",
  quantization: "fp16",
  hardware: "rtx4090",
  region: "global",
  inputTokens: 500,
  outputTokens: 100,
  batchSize: 8,
  requests: 10000,
  electricityPrice: 0.12
};

let state = loadState();
let currentResult = null;

const fields = [
  "task",
  "model",
  "quantization",
  "hardware",
  "region",
  "inputTokens",
  "outputTokens",
  "batchSize",
  "requests",
  "electricityPrice"
];

function byId(id) {
  return document.getElementById(id);
}

function loadState() {
  try {
    return { ...defaultState, ...JSON.parse(localStorage.getItem("llm-sustainability-state") || "{}") };
  } catch {
    return { ...defaultState };
  }
}

function saveState() {
  localStorage.setItem("llm-sustainability-state", JSON.stringify(state));
}

function getSelected(collection, id) {
  return collection.find((item) => item.id === id) || collection[0];
}

function populateSelect(id, collection) {
  const select = byId(id);
  select.innerHTML = collection.map((item) => `<option value="${item.id}">${item.name}</option>`).join("");
  select.value = state[id] || collection[0].id;
}

function initForm() {
  populateSelect("task", tasks);
  populateSelect("model", models);
  populateSelect("quantization", quantizations);
  populateSelect("hardware", hardware);
  populateSelect("region", regions);

  ["inputTokens", "outputTokens", "batchSize", "requests", "electricityPrice"].forEach((id) => {
    byId(id).value = state[id];
  });

  fields.forEach((id) => {
    byId(id).addEventListener("input", () => {
      const element = byId(id);
      state[id] = element.type === "number" ? Number(element.value) : element.value;
      saveState();
      renderAll(true);
    });
  });
}

function calculate(input) {
  const model = getSelected(models, input.model);
  const task = getSelected(tasks, input.task);
  const quant = getSelected(quantizations, input.quantization);
  const gpu = getSelected(hardware, input.hardware);
  const region = getSelected(regions, input.region);
  const inputTokens = Math.max(1, Number(input.inputTokens));
  const outputTokens = Math.max(1, Number(input.outputTokens));
  const batchSize = Math.max(1, Number(input.batchSize));
  const requests = Math.max(1, Number(input.requests));
  const electricityPrice = Math.max(0, Number(input.electricityPrice));
  const totalTokens = inputTokens + outputTokens;
  const batchEfficiency = 0.62 + Math.min(0.58, Math.log2(batchSize + 1) * 0.105);
  const modelLoad = Math.max(0.28, 1 - model.params / 120);
  const tokensPerSecond = model.baseTps * gpu.speed * quant.speed * batchEfficiency * modelLoad / task.multiplier;
  const secondsPerRequest = totalTokens / Math.max(1, tokensPerSecond);
  const executionHours = secondsPerRequest / 3600;
  const powerModifier = quant.energy * (0.78 + model.params / 42);
  const energyWh = gpu.watts * powerModifier * executionHours * requests / Math.min(batchSize, 32);
  const energyKwh = energyWh / 1000;
  const carbonKg = energyKwh * region.intensity;
  const cost = energyKwh * electricityPrice + (executionHours * requests * gpu.rate) / Math.min(batchSize, 32);
  const latencyMs = secondsPerRequest * 1000 * (1 + Math.max(0, batchSize - 1) * 0.025);
  const quality = Math.max(40, model.quality - quant.qualityPenalty - Math.max(0, task.multiplier - 1) * 2);

  const scores = normalizeMetrics({ energyKwh, carbonKg, cost, latencyMs }, input);
  const sustainabilityScore = Math.round(
    scores.energy * 0.4 + scores.carbon * 0.3 + scores.cost * 0.2 + scores.latency * 0.1
  );

  return {
    model,
    task,
    quant,
    gpu,
    region,
    inputTokens,
    outputTokens,
    batchSize,
    requests,
    totalTokens,
    tokensPerSecond,
    energyWh,
    energyKwh,
    carbonKg,
    cost,
    latencyMs,
    quality,
    sustainabilityScore,
    scores
  };
}

function normalizeMetrics(metrics, input) {
  const baseline = {
    ...input,
    model: "gpt-oss",
    quantization: "fp32",
    hardware: "a100"
  };
  const best = {
    ...input,
    model: "tinyllama",
    quantization: "int4",
    hardware: "t4"
  };
  const baselineResult = rawMetrics(baseline);
  const bestResult = rawMetrics(best);
  return {
    energy: inverseScore(metrics.energyKwh, bestResult.energyKwh, baselineResult.energyKwh),
    carbon: inverseScore(metrics.carbonKg, bestResult.carbonKg, baselineResult.carbonKg),
    cost: inverseScore(metrics.cost, bestResult.cost, baselineResult.cost),
    latency: inverseScore(metrics.latencyMs, bestResult.latencyMs, baselineResult.latencyMs)
  };
}

function rawMetrics(input) {
  const model = getSelected(models, input.model);
  const task = getSelected(tasks, input.task);
  const quant = getSelected(quantizations, input.quantization);
  const gpu = getSelected(hardware, input.hardware);
  const region = getSelected(regions, input.region);
  const totalTokens = Math.max(1, Number(input.inputTokens)) + Math.max(1, Number(input.outputTokens));
  const batchSize = Math.max(1, Number(input.batchSize));
  const requests = Math.max(1, Number(input.requests));
  const batchEfficiency = 0.62 + Math.min(0.58, Math.log2(batchSize + 1) * 0.105);
  const modelLoad = Math.max(0.28, 1 - model.params / 120);
  const tokensPerSecond = model.baseTps * gpu.speed * quant.speed * batchEfficiency * modelLoad / task.multiplier;
  const secondsPerRequest = totalTokens / Math.max(1, tokensPerSecond);
  const executionHours = secondsPerRequest / 3600;
  const powerModifier = quant.energy * (0.78 + model.params / 42);
  const energyKwh = (gpu.watts * powerModifier * executionHours * requests / Math.min(batchSize, 32)) / 1000;
  const carbonKg = energyKwh * region.intensity;
  const cost = energyKwh * Math.max(0, Number(input.electricityPrice)) + (executionHours * requests * gpu.rate) / Math.min(batchSize, 32);
  const latencyMs = secondsPerRequest * 1000 * (1 + Math.max(0, batchSize - 1) * 0.025);
  return { energyKwh, carbonKg, cost, latencyMs };
}

function inverseScore(value, best, worst) {
  if (worst <= best) return 100;
  return clamp(100 - ((value - best) / (worst - best)) * 100, 0, 100);
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function formatNumber(value, digits = 2) {
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits
  }).format(value);
}

function renderMetrics(result) {
  const metrics = [
    ["Energy Consumption", `${formatNumber(result.energyKwh, 2)} kWh`, `${formatNumber(result.energyWh, 1)} Wh total`],
    ["Carbon Emissions", `${formatNumber(result.carbonKg, 2)} kg`, `${result.region.name} grid`],
    ["Estimated Cost", `$${formatNumber(result.cost, 2)}`, `${result.gpu.name}`],
    ["Average Latency", `${Math.round(result.latencyMs)} ms`, `${formatNumber(result.tokensPerSecond, 1)} tokens/sec`],
    ["Sustainability Score", `${result.sustainabilityScore} / 100`, scoreLabel(result.sustainabilityScore)],
    ["Model Quality", `${formatNumber(result.quality, 1)}%`, `${result.quant.name} adjusted`]
  ];
  const template = byId("metricTemplate");
  const grid = byId("metricGrid");
  grid.innerHTML = "";
  metrics.forEach(([label, value, detail]) => {
    const node = template.content.cloneNode(true);
    node.querySelector(".metric-label").textContent = label;
    node.querySelector(".metric-value").textContent = value;
    node.querySelector(".metric-detail").textContent = detail;
    grid.appendChild(node);
  });
}

function scoreLabel(score) {
  if (score >= 85) return "Excellent efficiency";
  if (score >= 70) return "Strong efficiency";
  if (score >= 55) return "Moderate efficiency";
  return "High impact workload";
}

function renderRecommendations(result) {
  const recs = [];
  if (result.quant.id === "fp16" || result.quant.id === "fp32") {
    const int8 = calculate({ ...state, quantization: "int8" });
    const saving = Math.max(0, 100 - (int8.energyKwh / result.energyKwh) * 100);
    recs.push(`Switching to INT8 could reduce energy by about ${Math.round(saving)}% with a small quality trade-off.`);
  }
  if (result.batchSize < 16) {
    const b16 = calculate({ ...state, batchSize: 16 });
    const saving = Math.max(0, 100 - (b16.energyKwh / result.energyKwh) * 100);
    recs.push(`Batch size 16 improves hardware utilization and may cut energy by about ${Math.round(saving)}%.`);
  }
  const greener = rankModels(state)[0];
  if (greener.model.id !== result.model.id) {
    recs.push(`${greener.model.name} is the greenest option for ${result.task.name} under this workload.`);
  }
  if (result.region.intensity > 0.4) {
    recs.push("Running in a lower-carbon region or renewable-backed cloud zone would reduce emissions directly.");
  }
  if (!recs.length) {
    recs.push("This scenario is already well optimized for the selected workload.");
  }
  byId("recommendations").innerHTML = recs.map((rec) => `<li>${rec}</li>`).join("");
}

function chatbotReply(question) {
  const text = question.toLowerCase();
  const result = currentResult || calculate(state);
  const ranked = rankModels(state);
  const greenest = ranked[0];
  const int8 = calculate({ ...state, quantization: "int8" });
  const int4 = calculate({ ...state, quantization: "int4" });
  const batch16 = calculate({ ...state, batchSize: 16 });
  const lowCarbon = calculate({ ...state, region: "renewables" });
  const energySavingInt8 = percentSaving(result.energyKwh, int8.energyKwh);
  const energySavingBatch = percentSaving(result.energyKwh, batch16.energyKwh);
  const carbonSavingRegion = percentSaving(result.carbonKg, lowCarbon.carbonKg);

  if (matches(text, ["energy", "power", "kwh", "reduce"])) {
    return `For this workload, ${result.model.name} uses about ${formatNumber(result.energyKwh, 2)} kWh. The biggest quick wins are INT8 quantization, which could save about ${energySavingInt8}%, and batch size 16, which could save about ${energySavingBatch}% in this estimate.`;
  }

  if (matches(text, ["carbon", "co2", "emission", "region"])) {
    return `Estimated emissions are ${formatNumber(result.carbonKg, 2)} kg CO2e using ${result.region.name}. Moving the same workload to renewable-backed electricity would reduce emissions by about ${carbonSavingRegion}%.`;
  }

  if (matches(text, ["cost", "price", "cheap", "money"])) {
    return `Estimated cost is $${formatNumber(result.cost, 2)}. Smaller models, INT8 or INT4 quantization, and higher batching usually reduce cost because they shorten execution time and lower energy use.`;
  }

  if (matches(text, ["latency", "speed", "fast", "tokens", "throughput"])) {
    return `Average latency is ${Math.round(result.latencyMs)} ms and throughput is ${formatNumber(result.tokensPerSecond, 1)} tokens/sec. For lower latency, use faster hardware, reduce output length, or select a smaller model. Very large batches improve efficiency but can increase per-request latency.`;
  }

  if (matches(text, ["greenest", "best model", "which model", "leaderboard", "recommend model"])) {
    return `${greenest.model.name} is currently ranked greenest for ${result.task.name}, with ${formatNumber(greenest.energyKwh, 2)} kWh, ${formatNumber(greenest.carbonKg, 2)} kg CO2e, and a score of ${greenest.sustainabilityScore}/100.`;
  }

  if (matches(text, ["int8", "quantization", "quantize"])) {
    return `INT8 is a practical default for many deployments. In this scenario it estimates ${formatNumber(int8.energyKwh, 2)} kWh versus ${formatNumber(result.energyKwh, 2)} kWh now, with a modeled quality score of ${formatNumber(int8.quality, 1)}%. INT4 saves more energy but has a larger quality penalty.`;
  }

  if (matches(text, ["int4"])) {
    return `INT4 gives the lowest estimated energy among quantization modes here: ${formatNumber(int4.energyKwh, 2)} kWh and ${formatNumber(int4.carbonKg, 2)} kg CO2e. Use it when quality loss is acceptable or when the model has been validated after quantization.`;
  }

  if (matches(text, ["score", "sustainability"])) {
    return `The sustainability score is ${result.sustainabilityScore}/100. It combines normalized energy efficiency, carbon emissions, cost, and latency with weights of 40%, 30%, 20%, and 10%.`;
  }

  if (matches(text, ["formula", "calculate", "method", "how"])) {
    return `The calculator estimates energy as hardware watts x execution time x requests, then converts Wh to kWh. Carbon is energy kWh x regional carbon intensity. The final score normalizes energy, carbon, cost, and latency.`;
  }

  return `Current estimate: ${result.model.name} on ${result.gpu.name} uses ${formatNumber(result.energyKwh, 2)} kWh, emits ${formatNumber(result.carbonKg, 2)} kg CO2e, costs $${formatNumber(result.cost, 2)}, and scores ${result.sustainabilityScore}/100. Ask about energy, carbon, cost, latency, INT8, or the greenest model.`;
}

function matches(text, keywords) {
  return keywords.some((keyword) => text.includes(keyword));
}

function percentSaving(current, improved) {
  if (current <= 0) return 0;
  return Math.max(0, Math.round(100 - (improved / current) * 100));
}

function addChatMessage(role, message) {
  const list = byId("chatMessages");
  const bubble = document.createElement("div");
  bubble.className = `chat-message ${role}`;
  bubble.textContent = message;
  list.appendChild(bubble);
  list.scrollTop = list.scrollHeight;
}

function askChatbot(question) {
  const trimmed = question.trim();
  if (!trimmed) return;
  addChatMessage("user", trimmed);
  addChatMessage("bot", chatbotReply(trimmed));
}

function rankModels(baseState) {
  return models
    .map((model) => calculate({ ...baseState, model: model.id }))
    .sort((a, b) => b.sustainabilityScore - a.sustainabilityScore);
}

function drawAxes(ctx, width, height, padding) {
  ctx.strokeStyle = cssVar("--line");
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padding, padding);
  ctx.lineTo(padding, height - padding);
  ctx.lineTo(width - padding, height - padding);
  ctx.stroke();
}

function setupCanvas(canvas) {
  const ratio = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  const width = Math.max(320, rect.width);
  const height = Number(canvas.getAttribute("height")) || 220;
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  const ctx = canvas.getContext("2d");
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.font = "12px Inter, system-ui, sans-serif";
  ctx.fillStyle = cssVar("--muted");
  return { ctx, width, height };
}

function drawLineChart(canvasId, labels, values, color) {
  const canvas = byId(canvasId);
  const { ctx, width, height } = setupCanvas(canvas);
  const padding = 38;
  const max = Math.max(...values) * 1.15 || 1;
  drawAxes(ctx, width, height, padding);

  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  values.forEach((value, index) => {
    const x = padding + (index / Math.max(1, values.length - 1)) * (width - padding * 2);
    const y = height - padding - (value / max) * (height - padding * 2);
    if (index === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();

  values.forEach((value, index) => {
    const x = padding + (index / Math.max(1, values.length - 1)) * (width - padding * 2);
    const y = height - padding - (value / max) * (height - padding * 2);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = cssVar("--muted");
    ctx.fillText(labels[index], x - 12, height - 12);
  });
}

function drawBarChart(canvasId, labels, values, colors) {
  const canvas = byId(canvasId);
  const { ctx, width, height } = setupCanvas(canvas);
  const padding = 40;
  const max = Math.max(...values) * 1.2 || 1;
  const gap = 18;
  const barWidth = (width - padding * 2 - gap * (values.length - 1)) / values.length;
  drawAxes(ctx, width, height, padding);

  values.forEach((value, index) => {
    const x = padding + index * (barWidth + gap);
    const barHeight = (value / max) * (height - padding * 2);
    const y = height - padding - barHeight;
    ctx.fillStyle = colors[index % colors.length];
    ctx.fillRect(x, y, barWidth, barHeight);
    ctx.fillStyle = cssVar("--muted");
    ctx.fillText(labels[index], x, height - 12);
    ctx.fillText(formatNumber(value, 2), x, y - 8);
  });
}

function drawRadarChart(canvasId, datasets) {
  const canvas = byId(canvasId);
  const { ctx, width, height } = setupCanvas(canvas);
  const labels = ["Energy", "Carbon", "Cost", "Latency", "Quality"];
  const centerX = width / 2;
  const centerY = height / 2 + 8;
  const radius = Math.min(width, height) * 0.33;

  ctx.strokeStyle = cssVar("--line");
  ctx.fillStyle = cssVar("--muted");
  for (let ring = 1; ring <= 4; ring += 1) {
    ctx.beginPath();
    labels.forEach((_, index) => {
      const angle = -Math.PI / 2 + (index / labels.length) * Math.PI * 2;
      const x = centerX + Math.cos(angle) * radius * (ring / 4);
      const y = centerY + Math.sin(angle) * radius * (ring / 4);
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.stroke();
  }

  labels.forEach((label, index) => {
    const angle = -Math.PI / 2 + (index / labels.length) * Math.PI * 2;
    ctx.fillText(label, centerX + Math.cos(angle) * (radius + 18) - 18, centerY + Math.sin(angle) * (radius + 18));
  });

  datasets.forEach((dataset) => {
    ctx.beginPath();
    dataset.values.forEach((value, index) => {
      const angle = -Math.PI / 2 + (index / labels.length) * Math.PI * 2;
      const x = centerX + Math.cos(angle) * radius * (value / 100);
      const y = centerY + Math.sin(angle) * radius * (value / 100);
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.fillStyle = dataset.fill;
    ctx.strokeStyle = dataset.color;
    ctx.lineWidth = 2;
    ctx.fill();
    ctx.stroke();
  });
}

function cssVar(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

function renderScenarioCharts(result) {
  const requestMultipliers = [0.25, 0.5, 1, 1.5, 2];
  drawLineChart(
    "requestsChart",
    requestMultipliers.map((item) => `${Math.round((state.requests * item) / 1000)}k`),
    requestMultipliers.map((item) => calculate({ ...state, requests: state.requests * item }).energyKwh),
    cssVar("--green")
  );

  const batches = [1, 4, 8, 16, 32];
  drawLineChart(
    "batchChart",
    batches.map(String),
    batches.map((batchSize) => calculate({ ...state, batchSize }).sustainabilityScore),
    cssVar("--blue")
  );
}

function initComparison() {
  const selects = [byId("compareA"), byId("compareB")];
  selects.forEach((select) => {
    select.innerHTML = models.map((model) => `<option value="${model.id}">${model.name}</option>`).join("");
    select.addEventListener("input", renderComparison);
  });
  byId("compareA").value = "mistral-7b";
  byId("compareB").value = "flan-t5-xl";
}

function renderComparison() {
  const a = calculate({ ...state, model: byId("compareA").value });
  const b = calculate({ ...state, model: byId("compareB").value });
  byId("compareAName").textContent = a.model.name;
  byId("compareBName").textContent = b.model.name;
  const rows = [
    ["Accuracy", `${formatNumber(a.quality, 1)}%`, `${formatNumber(b.quality, 1)}%`],
    ["Energy", `${formatNumber(a.energyKwh, 2)} kWh`, `${formatNumber(b.energyKwh, 2)} kWh`],
    ["Cost", `$${formatNumber(a.cost, 2)}`, `$${formatNumber(b.cost, 2)}`],
    ["Latency", `${Math.round(a.latencyMs)} ms`, `${Math.round(b.latencyMs)} ms`],
    ["Carbon", `${formatNumber(a.carbonKg, 2)} kg`, `${formatNumber(b.carbonKg, 2)} kg`],
    ["Sustainability Score", `${a.sustainabilityScore}/100`, `${b.sustainabilityScore}/100`]
  ];
  byId("comparisonTable").innerHTML = rows.map((row) => `<tr><td>${row[0]}</td><td>${row[1]}</td><td>${row[2]}</td></tr>`).join("");
  drawRadarChart("radarChart", [
    {
      color: cssVar("--green"),
      fill: colorWithAlpha(cssVar("--green"), 0.22),
      values: [a.scores.energy, a.scores.carbon, a.scores.cost, a.scores.latency, a.quality]
    },
    {
      color: cssVar("--blue"),
      fill: colorWithAlpha(cssVar("--blue"), 0.18),
      values: [b.scores.energy, b.scores.carbon, b.scores.cost, b.scores.latency, b.quality]
    }
  ]);
  drawBarChart("energyBarChart", [a.model.name, b.model.name], [a.energyKwh, b.energyKwh], [cssVar("--green"), cssVar("--blue")]);
  drawBarChart("carbonBarChart", [a.model.name, b.model.name], [a.carbonKg, b.carbonKg], [cssVar("--amber"), cssVar("--red")]);
}

function colorWithAlpha(color, alpha) {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = color;
  const parsed = ctx.fillStyle;
  if (parsed.startsWith("#")) {
    const hex = parsed.slice(1);
    const value = parseInt(hex.length === 3 ? hex.split("").map((char) => char + char).join("") : hex, 16);
    return `rgba(${(value >> 16) & 255}, ${(value >> 8) & 255}, ${value & 255}, ${alpha})`;
  }
  return color;
}

function saveCalculation(result) {
  const history = getHistory();
  const item = {
    id: Date.now(),
    date: new Date().toLocaleString(),
    model: result.model.name,
    task: result.task.name,
    energyKwh: result.energyKwh,
    carbonKg: result.carbonKg,
    cost: result.cost,
    score: result.sustainabilityScore
  };
  history.unshift(item);
  localStorage.setItem("llm-sustainability-history", JSON.stringify(history.slice(0, 12)));
}

function getHistory() {
  try {
    return JSON.parse(localStorage.getItem("llm-sustainability-history") || "[]");
  } catch {
    return [];
  }
}

function renderHistory() {
  const history = getHistory();
  byId("historyCount").textContent = String(history.length);
  byId("historyList").innerHTML = history.length
    ? history
        .map(
          (item) => `
          <article class="history-item">
            <div>
              <strong>${item.model}</strong>
              <small>${item.task} | ${formatNumber(item.energyKwh, 2)} kWh | ${formatNumber(item.carbonKg, 2)} kg CO2e</small>
            </div>
            <span class="score-badge">${item.score}</span>
          </article>`
        )
        .join("")
    : `<p class="metric-detail">Calculations are saved automatically as you adjust the calculator.</p>`;
  drawLineChart(
    "historyChart",
    history.map((_, index) => `#${history.length - index}`).reverse(),
    history.map((item) => item.energyKwh).reverse(),
    cssVar("--amber")
  );
}

function renderLeaderboard() {
  const ranked = rankModels(state);
  byId("leaderboardContext").textContent = getSelected(tasks, state.task).name;
  byId("leaderboardList").innerHTML = ranked
    .map(
      (item, index) => `
      <article class="leaderboard-item">
        <div>
          <strong>${index + 1}. ${item.model.name}</strong>
          <small>${formatNumber(item.energyKwh, 2)} kWh | ${formatNumber(item.carbonKg, 2)} kg CO2e | $${formatNumber(item.cost, 2)} | ${Math.round(item.latencyMs)} ms</small>
        </div>
        <span class="score-badge">${item.sustainabilityScore}</span>
      </article>`
    )
    .join("");
}

function exportCsv() {
  const rows = [
    ["Model", "Task", "Quantization", "Hardware", "Region", "Requests", "Energy kWh", "Carbon kgCO2e", "Cost USD", "Latency ms", "Tokens/sec", "Score"],
    [
      currentResult.model.name,
      currentResult.task.name,
      currentResult.quant.name,
      currentResult.gpu.name,
      currentResult.region.name,
      currentResult.requests,
      currentResult.energyKwh,
      currentResult.carbonKg,
      currentResult.cost,
      currentResult.latencyMs,
      currentResult.tokensPerSecond,
      currentResult.sustainabilityScore
    ]
  ];
  downloadFile("llm-sustainability-estimate.csv", rows.map((row) => row.join(",")).join("\n"), "text/csv");
}

function exportReport() {
  const report = [
    "LLM Sustainability Estimate",
    "",
    `Model: ${currentResult.model.name}`,
    `Task: ${currentResult.task.name}`,
    `Quantization: ${currentResult.quant.name}`,
    `Hardware: ${currentResult.gpu.name}`,
    `Energy: ${formatNumber(currentResult.energyKwh, 2)} kWh`,
    `Carbon: ${formatNumber(currentResult.carbonKg, 2)} kg CO2e`,
    `Cost: $${formatNumber(currentResult.cost, 2)}`,
    `Latency: ${Math.round(currentResult.latencyMs)} ms`,
    `Tokens/sec: ${formatNumber(currentResult.tokensPerSecond, 1)}`,
    `Sustainability Score: ${currentResult.sustainabilityScore}/100`
  ].join("\n");
  downloadFile("llm-sustainability-report.txt", report, "text/plain");
}

function downloadFile(filename, content, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function initNavigation() {
  document.querySelectorAll(".nav-button").forEach((button) => {
    button.addEventListener("click", () => {
      document.querySelectorAll(".nav-button").forEach((item) => item.classList.remove("active"));
      document.querySelectorAll(".page").forEach((item) => item.classList.remove("active"));
      button.classList.add("active");
      byId(button.dataset.page).classList.add("active");
      renderAll(false);
    });
  });
}

function initTheme() {
  const stored = localStorage.getItem("llm-sustainability-theme") || "light";
  document.documentElement.dataset.theme = stored;
  byId("themeIcon").textContent = stored === "dark" ? "Sun" : "Moon";
  byId("themeToggle").addEventListener("click", () => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    byId("themeIcon").textContent = next === "dark" ? "Sun" : "Moon";
    localStorage.setItem("llm-sustainability-theme", next);
    renderAll(false);
  });
}

let saveTimer = null;

function renderAll(shouldSaveHistory) {
  currentResult = calculate(state);
  renderMetrics(currentResult);
  renderRecommendations(currentResult);
  renderScenarioCharts(currentResult);
  renderComparison();
  renderLeaderboard();
  renderHistory();
  if (shouldSaveHistory) {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      saveCalculation(currentResult);
      renderHistory();
    }, 900);
  }
}

function initActions() {
  byId("exportCsv").addEventListener("click", exportCsv);
  byId("exportReport").addEventListener("click", exportReport);
  byId("chatForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const input = byId("chatInput");
    askChatbot(input.value);
    input.value = "";
  });
  document.querySelectorAll(".quick-prompts button").forEach((button) => {
    button.addEventListener("click", () => askChatbot(button.dataset.prompt));
  });
  byId("clearHistory").addEventListener("click", () => {
    localStorage.removeItem("llm-sustainability-history");
    renderHistory();
  });
  window.addEventListener("resize", () => renderAll(false));
}

initForm();
initComparison();
initNavigation();
initTheme();
initActions();
renderAll(false);
addChatMessage(
  "bot",
  "Ask me about reducing energy, carbon emissions, cost, latency, quantization, or the greenest model for the current workload."
);
