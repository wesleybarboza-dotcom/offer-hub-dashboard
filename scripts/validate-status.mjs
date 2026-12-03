import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const allowedTopLevel = new Set([
  "schemaVersion",
  "updatedAt",
  "summary",
  "modes",
  "sources",
  "affiliates",
  "latencyMs",
  "delivery",
]);
const allowedHealth = new Set(["HEALTHY", "STALE", "PROBE_ONLY"]);
const allowedAffiliateStatus = new Set(["configured", "pending", "not_configured"]);
const forbiddenKey = /(token|secret|password|credential|affiliate.?id|affiliate.?code|tracking|url|uri|host|hostname|ip|session|path|receipt|email|phone|user|customer|person|cpf|cnpj)/i;
const forbiddenValue = /(https?:\/\/|ssh-rsa|BEGIN [A-Z ]*PRIVATE KEY|\/opt\/|\/home\/|[A-Za-z]:\\|(?:\d{1,3}\.){3}\d{1,3})/i;

function fail(message) {
  throw new Error(message);
}

function assertExactKeys(value, expected, path) {
  const keys = Object.keys(value);
  const unexpected = keys.filter((key) => !expected.includes(key));
  const missing = expected.filter((key) => !keys.includes(key));
  if (unexpected.length || missing.length) {
    fail(`${path}: campos inválidos (extras: ${unexpected.join(", ") || "nenhum"}; ausentes: ${missing.join(", ") || "nenhum"})`);
  }
}

function assertCount(value, path) {
  if (!Number.isInteger(value) || value < 0) fail(`${path}: deve ser inteiro não negativo`);
}

function assertName(value, path) {
  if (typeof value !== "string" || value.length < 1 || value.length > 80 || /[:/\\]/.test(value)) {
    fail(`${path}: nome público inválido`);
  }
}

function scanSensitive(value, path = "$") {
  if (Array.isArray(value)) {
    value.forEach((item, index) => scanSensitive(item, `${path}[${index}]`));
    return;
  }

  if (value && typeof value === "object") {
    for (const [key, nestedValue] of Object.entries(value)) {
      if (forbiddenKey.test(key)) fail(`${path}.${key}: nome de campo sensível`);
      scanSensitive(nestedValue, `${path}.${key}`);
    }
    return;
  }

  if (typeof value === "string" && forbiddenValue.test(value)) {
    fail(`${path}: valor com padrão sensível`);
  }
}

export function validate(data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) fail("$: deve ser objeto");
  assertExactKeys(data, [...allowedTopLevel], "$");
  if (data.schemaVersion !== 1) fail("$.schemaVersion: deve ser 1");
  if (typeof data.updatedAt !== "string" || Number.isNaN(Date.parse(data.updatedAt))) {
    fail("$.updatedAt: data ISO 8601 inválida");
  }

  assertExactKeys(data.summary, ["health", "title", "message"], "$.summary");
  if (!allowedHealth.has(data.summary.health)) fail("$.summary.health: status inválido");
  if (typeof data.summary.title !== "string" || data.summary.title.length > 120) fail("$.summary.title: título inválido");
  if (typeof data.summary.message !== "string" || data.summary.message.length > 240) fail("$.summary.message: mensagem inválida");

  if (!Array.isArray(data.modes) || data.modes.length !== 2) fail("$.modes: Luly e Loot são obrigatórios");
  const modeNames = new Set();
  data.modes.forEach((mode, index) => {
    assertExactKeys(mode, ["name", "health", "offerCount"], `$.modes[${index}]`);
    if (!["Luly", "Loot"].includes(mode.name)) fail(`$.modes[${index}].name: modo inválido`);
    if (modeNames.has(mode.name)) fail(`$.modes[${index}].name: modo duplicado`);
    modeNames.add(mode.name);
    if (!allowedHealth.has(mode.health)) fail(`$.modes[${index}].health: status inválido`);
    assertCount(mode.offerCount, `$.modes[${index}].offerCount`);
  });

  if (!Array.isArray(data.sources) || data.sources.length > 100) fail("$.sources: lista inválida");
  data.sources.forEach((source, index) => {
    assertExactKeys(source, ["store", "source", "health", "offerCount"], `$.sources[${index}]`);
    assertName(source.store, `$.sources[${index}].store`);
    assertName(source.source, `$.sources[${index}].source`);
    if (!allowedHealth.has(source.health)) fail(`$.sources[${index}].health: status inválido`);
    assertCount(source.offerCount, `$.sources[${index}].offerCount`);
  });

  if (!Array.isArray(data.affiliates) || data.affiliates.length > 100) fail("$.affiliates: lista inválida");
  data.affiliates.forEach((affiliate, index) => {
    assertExactKeys(affiliate, ["store", "status"], `$.affiliates[${index}]`);
    assertName(affiliate.store, `$.affiliates[${index}].store`);
    if (!allowedAffiliateStatus.has(affiliate.status)) fail(`$.affiliates[${index}].status: status inválido`);
  });

  assertExactKeys(data.latencyMs, ["p50", "p95"], "$.latencyMs");
  for (const percentile of ["p50", "p95"]) {
    const value = data.latencyMs[percentile];
    if (value !== null && (typeof value !== "number" || value < 0)) fail(`$.latencyMs.${percentile}: métrica inválida`);
  }
  if (data.latencyMs.p50 !== null && data.latencyMs.p95 !== null && data.latencyMs.p50 > data.latencyMs.p95) {
    fail("$.latencyMs: p50 não pode ser maior que p95");
  }

  assertExactKeys(data.delivery, ["confirmed", "duplicatesBlocked"], "$.delivery");
  assertCount(data.delivery.confirmed, "$.delivery.confirmed");
  assertCount(data.delivery.duplicatesBlocked, "$.delivery.duplicatesBlocked");
  scanSensitive(data);
}

if (resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const input = resolve(process.argv[2] ?? "data/status.json");
  const data = JSON.parse(await readFile(input, "utf8"));
  validate(data);
  console.log(`Status público válido: ${input}`);
}
