import importlib.util
import unittest
from pathlib import Path


MODULE_PATH = Path(__file__).parents[1] / "scripts" / "export_public_status.py"
SPEC = importlib.util.spec_from_file_location("export_public_status", MODULE_PATH)
assert SPEC is not None and SPEC.loader is not None
EXPORTER = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(EXPORTER)


class ExportPublicStatusTest(unittest.TestCase):
    def test_exports_only_mapped_public_aggregates(self) -> None:
        raw = {
            "health": "HEALTHY",
            "token": "must-never-be-copied",
            "modes": {
                "Luly": {"health": "HEALTHY", "offer_count": 12, "session": "private"},
                "Loot": {"health": "PROBE_ONLY", "offer_count": 3},
            },
            "sources": [
                {
                    "store_key": "safe-store",
                    "source_key": "safe-source",
                    "health": "HEALTHY",
                    "offer_count": 15,
                    "internal_url": "https://private.example",
                },
                {
                    "store_key": "unmapped-store",
                    "source_key": "safe-source",
                    "health": "HEALTHY",
                    "offer_count": 999,
                },
            ],
            "affiliates": [
                {"store_key": "safe-store", "status": "configured", "affiliate_id": "private"},
                {"store_key": "safe-store", "status": "configured:secret"},
            ],
            "latency_ms": {"p50": 120, "p95": 400, "raw_samples": [1, 2, 3]},
            "delivery": {
                "confirmed": 8,
                "duplicates_blocked": 2,
                "receipts": ["private"],
            },
        }
        labels = {
            "stores": {"safe-store": "Loja pública"},
            "sources": {"safe-source": "Fonte pública"},
        }

        result = EXPORTER.build_status(raw, labels)
        serialized = str(result)

        self.assertEqual(result["summary"]["health"], "HEALTHY")
        self.assertEqual(result["sources"], [{
            "store": "Loja pública",
            "source": "Fonte pública",
            "health": "HEALTHY",
            "offerCount": 15,
        }])
        self.assertEqual(result["affiliates"], [{"store": "Loja pública", "status": "configured"}])
        self.assertEqual(result["delivery"], {"confirmed": 8, "duplicatesBlocked": 2})
        self.assertNotIn("private", serialized)
        self.assertNotIn("unmapped", serialized)

    def test_invalid_metrics_fall_back_without_leaking_values(self) -> None:
        result = EXPORTER.build_status(
            {
                "health": "UNKNOWN",
                "modes": {},
                "latency_ms": {"p50": 500, "p95": 100},
                "delivery": {"confirmed": -1, "duplicates_blocked": "secret"},
            },
            {"stores": {}, "sources": {}},
        )

        self.assertEqual(result["summary"]["health"], "STALE")
        self.assertEqual(result["latencyMs"], {"p50": None, "p95": None})
        self.assertEqual(result["delivery"], {"confirmed": 0, "duplicatesBlocked": 0})


if __name__ == "__main__":
    unittest.main()
