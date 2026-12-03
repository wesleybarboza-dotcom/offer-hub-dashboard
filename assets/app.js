const STATUS_LABELS = {
  HEALTHY: "HEALTHY",
  STALE: "STALE",
  PROBE_ONLY: "PROBE_ONLY",
};

const AFFILIATE_LABELS = {
  configured: "Configurado",
  pending: "Pendente",
  not_configured: "Não configurado",
};

const numberFormatter = new Intl.NumberFormat("pt-BR");

function badge(status) {
  const className = status.toLowerCase().replaceAll("_", "-");
  return `<span class="badge badge-${className}">${STATUS_LABELS[status] ?? status}</span>`;
}

function metric(label, value, note) {
  return `
    <article class="metric">
      <p class="metric-label">${label}</p>
      <strong class="metric-value">${value}</strong>
      <p class="metric-note">${note}</p>
    </article>
  `;
}

function formatLatency(value) {
  return value === null ? "—" : `${numberFormatter.format(value)} ms`;
}

function render(data) {
  const updatedAt = new Date(data.updatedAt);
  const updatedElement = document.querySelector("#last-updated");
  updatedElement.dateTime = data.updatedAt;
  updatedElement.textContent = updatedAt.toLocaleString("pt-BR", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "America/Sao_Paulo",
  });

  document.querySelector("#status-title").textContent = data.summary.title;
  document.querySelector("#status-message").textContent = data.summary.message;

  const overallBadge = document.querySelector("#overall-badge");
  overallBadge.className = `badge badge-${data.summary.health.toLowerCase().replaceAll("_", "-")}`;
  overallBadge.textContent = data.summary.health;

  const totalOffers = data.sources.reduce((total, source) => total + source.offerCount, 0);
  document.querySelector("#metrics").innerHTML = [
    metric("Ofertas disponíveis", numberFormatter.format(totalOffers), "Total agregado publicado"),
    metric("Latência p50", formatLatency(data.latencyMs.p50), "Metade dos ciclos abaixo deste tempo"),
    metric("Latência p95", formatLatency(data.latencyMs.p95), "95% dos ciclos abaixo deste tempo"),
    metric("Entregas confirmadas", numberFormatter.format(data.delivery.confirmed), "No período agregado"),
    metric("Duplicidades bloqueadas", numberFormatter.format(data.delivery.duplicatesBlocked), "Evitadas antes da entrega"),
  ].join("");

  document.querySelector("#modes").innerHTML = data.modes.map((mode) => `
    <div class="status-row">
      <div>
        <span class="status-name">${mode.name}</span>
        <span class="status-detail">${numberFormatter.format(mode.offerCount)} ofertas</span>
      </div>
      ${badge(mode.health)}
    </div>
  `).join("");

  document.querySelector("#affiliates").innerHTML = data.affiliates.map((affiliate) => `
    <div class="status-row">
      <span class="status-name">${affiliate.store}</span>
      <span class="badge badge-neutral">${AFFILIATE_LABELS[affiliate.status]}</span>
    </div>
  `).join("");

  const sources = document.querySelector("#sources");
  sources.innerHTML = data.sources.length === 0
    ? '<p class="hero-copy">Nenhuma contagem segura foi publicada ainda.</p>'
    : data.sources.map((source) => `
      <article class="source-card">
        <strong>${source.store}</strong>
        <span>${source.source}</span>
        <strong class="source-count">${numberFormatter.format(source.offerCount)}</strong>
        ${badge(source.health)}
      </article>
    `).join("");
}

async function loadStatus() {
  try {
    const response = await fetch("data/status.json", { cache: "no-store" });
    if (!response.ok) {
      throw new Error(`Falha HTTP ${response.status}`);
    }

    render(await response.json());
  } catch (error) {
    console.error("Falha ao carregar o status público:", error);
    document.querySelector("#error").hidden = false;
    document.querySelector("#status-title").textContent = "Status temporariamente indisponível";
    document.querySelector("#overall-badge").textContent = "STALE";
    document.querySelector("#overall-badge").className = "badge badge-stale";
  }
}

loadStatus();
