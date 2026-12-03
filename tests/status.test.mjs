import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { validate } from "../scripts/validate-status.mjs";

const validStatus = JSON.parse(await readFile(new URL("../data/status.json", import.meta.url), "utf8"));

test("aceita o snapshot público atual", () => {
  assert.doesNotThrow(() => validate(structuredClone(validStatus)));
});

test("rejeita campos sensíveis mesmo quando aninhados", () => {
  const status = structuredClone(validStatus);
  status.sources.push({
    store: "Loja",
    source: "Feed",
    health: "HEALTHY",
    offerCount: 1,
    affiliateCode: "segredo",
  });
  assert.throws(() => validate(status), /campos inválidos|sensível/);
});

test("rejeita URL, IP, caminho e chave privada em valores públicos", () => {
  for (const sensitiveValue of [
    "https://internal.example/status",
    "10.0.0.42",
    "/opt/monitor-projects/offer-hub",
    "C:\\secrets\\offer-hub",
    "-----BEGIN OPENSSH PRIVATE KEY-----",
  ]) {
    const status = structuredClone(validStatus);
    status.summary.message = sensitiveValue;
    assert.throws(() => validate(status), /padrão sensível/);
  }
});

test("rejeita status de afiliado com identificador", () => {
  const status = structuredClone(validStatus);
  status.affiliates = [{ store: "Loja", status: "configured:abc123" }];
  assert.throws(() => validate(status), /status inválido/);
});

test("rejeita percentis incoerentes", () => {
  const status = structuredClone(validStatus);
  status.latencyMs = { p50: 900, p95: 100 };
  assert.throws(() => validate(status), /p50 não pode ser maior/);
});
