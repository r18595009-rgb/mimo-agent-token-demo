const taskText = document.querySelector("#taskText");
const taskSelect = document.querySelector("#taskSelect");
const outputPanel = document.querySelector("#outputPanel");
const tokenCount = document.querySelector("#tokenCount");
const dailyTokenCount = document.querySelector("#dailyTokenCount");
const contextScale = document.querySelector("#contextScale");
const dailyRuns = document.querySelector("#dailyRuns");
const canvas = document.querySelector("#flowCanvas");
const ctx = canvas.getContext("2d");

const outputs = {
  plan: {
    title: "Agent 执行计划",
    pill: "6 steps",
    items: [
      "解析需求：识别库存、销量、交期、权限、报表、任务队列和验收指标等跨模块实体。",
      "读取上下文：扫描路由、组件、API、数据库 schema、历史任务、测试目录和接口文档，建立修改范围。",
      "多 Agent 规划：规划 Agent 输出执行图，代码 Agent 生成变更，审查 Agent 逐项检查风险。",
      "生成代码：先产出可测试的业务函数，再接入 UI、接口、导出任务和权限校验。",
      "测试闭环：运行单元测试、接口测试和构建检查，依据报错继续定位并修正。",
      "沉淀文档：输出接口字段、公式说明、上线清单、审查结论和 token 消耗复盘。"
    ]
  },
  code: {
    title: "拟生成代码片段",
    pill: "reviewable",
    code: `export function suggestReplenishment(item) {
  const leadTimeDemand = item.dailySales * item.leadTimeDays;
  const targetStock = leadTimeDemand + item.safetyStock;
  const gap = targetStock - item.currentStock;

  return {
    sku: item.sku,
    suggestedQty: Math.max(0, Math.ceil(gap)),
    reason: gap > 0 ? "below target stock" : "stock is sufficient"
  };
}`
  },
  tests: {
    title: "测试与验证",
    pill: "pass",
    items: [
      "suggestReplenishment returns 0 when current stock covers lead-time demand.",
      "suggestReplenishment includes safety stock in the target quantity.",
      "UI disables export when no SKU is selected.",
      "API contract test validates permission, pagination, and supplier lead-time fields.",
      "Build check passes with no type or lint errors in the touched modules.",
      "Reviewer Agent produces a release checklist and rollback notes."
    ]
  },
  budget: {
    title: "Token 预算拆解",
    pill: "high-context",
    items: [
      "全仓上下文读取：大型项目需要分批读取路由、组件、API、schema、测试和文档，单轮约 4M 到 12M token。",
      "长链推理规划：跨模块任务需要保留需求、依赖关系、风险清单和实现图，约 2M 到 5M token。",
      "多 Agent 协作：规划、编码、审查、测试、文档 5 类 Agent 互相复核，约 3M 到 8M token。",
      "测试修复循环：每轮需要读取报错、相关文件和修改 diff，通常 2 到 5 轮，约 2M 到 10M token。",
      "批量文档生成：接口文档、验收清单、上线说明和复盘日志，约 1M 到 3M token。"
    ]
  },
  log: {
    title: "运行日志",
    pill: "local demo",
    items: [
      "[00:00] planner: created implementation graph from requirement text.",
      "[00:23] context-reader: selected route, component, API, schema, test, and docs batches.",
      "[01:15] planner-agent: expanded task graph into 18 implementation and verification nodes.",
      "[02:40] coder-agent: generated replenishment calculator, API contract, and table action draft.",
      "[04:12] tester-agent: added cases for stock gaps, permissions, export state, and edge values.",
      "[05:35] reviewer-agent: checked formula explainability, rollback risk, and migration safety.",
      "[06:20] writer-agent: produced README section, API notes, release checklist, and token budget."
    ]
  }
};

let activeTab = "plan";
let runState = 0;

function drawFlow() {
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  ctx.fillStyle = "#fdfbf2";
  ctx.fillRect(0, 0, w, h);

  const nodes = [
    ["需求理解", 92, 116, "#126b5a"],
    ["全仓检索", 252, 252, "#376eaa"],
    ["多Agent规划", 438, 116, "#d7a437"],
    ["代码生成", 620, 252, "#c85f4c"],
    ["测试修复", 792, 116, "#126b5a"],
    ["文档复盘", 900, 252, "#376eaa"]
  ];

  ctx.lineWidth = 4;
  ctx.strokeStyle = "#cfd8d3";
  ctx.setLineDash([10, 9]);
  ctx.beginPath();
  ctx.moveTo(nodes[0][1], nodes[0][2]);
  for (let i = 1; i < nodes.length; i += 1) ctx.lineTo(nodes[i][1], nodes[i][2]);
  ctx.stroke();
  ctx.setLineDash([]);

  const activeIndex = runState % nodes.length;
  ctx.strokeStyle = "#126b5a";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(nodes[0][1], nodes[0][2]);
  for (let i = 1; i <= activeIndex; i += 1) ctx.lineTo(nodes[i][1], nodes[i][2]);
  ctx.stroke();

  nodes.forEach(([label, x, y, color], index) => {
    const active = index <= activeIndex;
    ctx.beginPath();
    ctx.arc(x, y, active ? 38 : 32, 0, Math.PI * 2);
    ctx.fillStyle = active ? color : "#ffffff";
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = active ? "#ffffff" : color;
    ctx.font = "800 20px system-ui";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(index + 1), x, y);

    ctx.fillStyle = "#17211f";
    ctx.font = "800 18px system-ui";
    ctx.fillText(label, x, y + 62);
  });

  ctx.fillStyle = "#66736f";
  ctx.font = "700 14px system-ui";
  ctx.textAlign = "left";
  ctx.fillText("Token budget trace: prompt context -> reasoning -> tool output -> verification", 44, 370);
}

function renderOutput() {
  const data = outputs[activeTab];
  const header = `<div class="output-title"><h3>${data.title}</h3><span class="pill">${data.pill}</span></div>`;

  if (data.code) {
    outputPanel.innerHTML = `${header}<pre><code>${data.code}</code></pre>`;
    return;
  }

  const className = activeTab === "log" ? "log-list" : "check-list";
  outputPanel.innerHTML = `${header}<ul class="${className}">${data.items
    .map((item, index) => `<li><span class="badge">${index + 1}</span><span>${item}</span></li>`)
    .join("")}</ul>`;
}

function estimate() {
  const scaleMap = {
    medium: 5600000,
    large: 14800000,
    huge: 32600000
  };
  const base = scaleMap[contextScale.value] + taskText.value.length * 18000;
  const modeMap = {
    feature: 1.15,
    review: 1.28,
    docs: 0.92,
    migration: 1.65
  };
  const mode = modeMap[taskSelect.value] || 1;
  const options = [
    document.querySelector("#deepReasoning").checked,
    document.querySelector("#multiAgent").checked,
    document.querySelector("#testLoop").checked
  ].filter(Boolean).length;
  const tokens = Math.max(4800000, Math.round((base * mode + options * 1800000) / 10000) * 10000);
  const daily = tokens * Math.max(1, Number(dailyRuns.value || 1));
  tokenCount.textContent = `${(tokens / 1000000).toFixed(2)}M`;
  dailyTokenCount.textContent = `${(daily / 1000000).toFixed(2)}M`;
}

document.querySelectorAll(".tab").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelector(".tab.active").classList.remove("active");
    button.classList.add("active");
    activeTab = button.dataset.tab;
    renderOutput();
  });
});

document.querySelector("#runAgent").addEventListener("click", () => {
  runState += 1;
  estimate();
  drawFlow();
});

document.querySelector("#resetRun").addEventListener("click", () => {
  runState = 0;
  activeTab = "plan";
  document.querySelector(".tab.active").classList.remove("active");
  document.querySelector('[data-tab="plan"]').classList.add("active");
  renderOutput();
  estimate();
  drawFlow();
});

[taskText, taskSelect, contextScale, dailyRuns, ...document.querySelectorAll(".run-options input")].forEach((element) => {
  element.addEventListener("input", estimate);
  element.addEventListener("change", estimate);
});

renderOutput();
estimate();
drawFlow();
