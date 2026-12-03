#!/usr/bin/env python3
"""Exporta somente agregados permitidos para o painel público do Offer Hub."""

from __future__ import annotations

import argparse
import json
import re
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

HEALTH = {"HEALTHY", "STALE", "PROBE_ONLY"}
AFFILIATE_STATUS = {"configured", "pending", "not_configured"}
PUBLIC_NAME = re.compile(r"^[^:/\\]{1,80}$")


def load_json(path: Path) -> dict[str, Any]:
    with path.open(encoding="utf-8") as file:
        value = json.load(file)
    if not isinstance(value, dict):
        raise ValueError(f"{path}: o conteúdo deve ser um objeto JSON")
    return value


def health(value: Any) -> str:
    return value if value in HEALTH else "STALE"


def count(value: Any) -> int:
    if isinstance(value, bool) or not isinstance(value, int) or value < 0:
        return 0
    return value


def metric(value: Any) -> float | None:
    if isinstance(value, bool) or not isinstance(value, (int, float)) or value < 0:
        return None
    return value


def public_label(mapping: dict[str, Any], key: Any) -> str | None:
    if not isinstance(key, str):
        return None
    label = mapping.get(key)
    if not isinstance(label, str) or not PUBLIC_NAME.fullmatch(label):
        return None
    return label


def safe_rows(value: Any) -> list[dict[str, Any]]:
    if not isinstance(value, list):
        return []
    return [row for row in value if isinstance(row, dict)]


def build_status(raw: dict[str, Any], labels: dict[str, Any]) -> dict[str, Any]:
    stores = labels.get("stores", {})
    sources = labels.get("sources", {})
    if not isinstance(stores, dict) or not isinstance(sources, dict):
        raise ValueError("O arquivo de rótulos deve conter objetos 'stores' e 'sources'")

    overall_health = health(raw.get("health"))
    title_by_health = {
        "HEALTHY": "Operação atualizada",
        "STALE": "Atualização atrasada",
        "PROBE_ONLY": "Operação em observação",
    }
    message_by_health = {
        "HEALTHY": "Os agregados públicos mais recentes foram processados normalmente.",
        "STALE": "Os agregados públicos não foram renovados no intervalo esperado.",
        "PROBE_ONLY": "As fontes estão sendo observadas sem coleta completa de ofertas.",
    }

    raw_modes = raw.get("modes", {})
    if not isinstance(raw_modes, dict):
        raw_modes = {}
    modes = []
    for mode_name in ("Luly", "Loot"):
        mode = raw_modes.get(mode_name, {})
        if not isinstance(mode, dict):
            mode = {}
        modes.append(
            {
                "name": mode_name,
                "health": health(mode.get("health")),
                "offerCount": count(mode.get("offer_count")),
            }
        )

    public_sources = []
    for row in safe_rows(raw.get("sources")):
        store = public_label(stores, row.get("store_key"))
        source = public_label(sources, row.get("source_key"))
        if store is None or source is None:
            continue
        public_sources.append(
            {
                "store": store,
                "source": source,
                "health": health(row.get("health")),
                "offerCount": count(row.get("offer_count")),
            }
        )

    affiliates = []
    for row in safe_rows(raw.get("affiliates")):
        store = public_label(stores, row.get("store_key"))
        status = row.get("status")
        if store is None or status not in AFFILIATE_STATUS:
            continue
        affiliates.append({"store": store, "status": status})

    latency = raw.get("latency_ms", {})
    if not isinstance(latency, dict):
        latency = {}
    p50 = metric(latency.get("p50"))
    p95 = metric(latency.get("p95"))
    if p50 is not None and p95 is not None and p50 > p95:
        p50 = None
        p95 = None

    delivery = raw.get("delivery", {})
    if not isinstance(delivery, dict):
        delivery = {}

    return {
        "schemaVersion": 1,
        "updatedAt": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
        "summary": {
            "health": overall_health,
            "title": title_by_health[overall_health],
            "message": message_by_health[overall_health],
        },
        "modes": modes,
        "sources": public_sources,
        "affiliates": affiliates,
        "latencyMs": {"p50": p50, "p95": p95},
        "delivery": {
            "confirmed": count(delivery.get("confirmed")),
            "duplicatesBlocked": count(delivery.get("duplicates_blocked")),
        },
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", type=Path, required=True, help="JSON operacional local")
    parser.add_argument("--labels", type=Path, required=True, help="Mapa local de rótulos públicos")
    parser.add_argument("--output", type=Path, required=True, help="Destino do JSON sanitizado")
    args = parser.parse_args()

    status = build_status(load_json(args.input), load_json(args.labels))
    args.output.parent.mkdir(parents=True, exist_ok=True)
    temporary = args.output.with_suffix(f"{args.output.suffix}.tmp")
    temporary.write_text(json.dumps(status, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    temporary.replace(args.output)


if __name__ == "__main__":
    main()
