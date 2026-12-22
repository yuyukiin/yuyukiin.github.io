"""Casos unitários e reconciliação do conjunto estático, sem rede."""
import json
import sqlite3
import unittest
from decimal import Decimal

from pipeline import ROOT, FIELDS, UFS, load, measure, months, transform


def sample():
    return dict(AnoMes=202611, Municipio_Ibge=4316907, Estado_Ibge=43,
                Municipio="SANTA MARIA", **dict.fromkeys(FIELDS, 1))


class PipelineTest(unittest.TestCase):
    def test_units(self):
        self.assertEqual(measure(Decimal("1290195298.82"), True), 129019529882)
        for value in (None, -1, Decimal("0.001"), 0.5):
            with self.assertRaises(ValueError):
                measure(value, True)
        with self.assertRaises(ValueError):
            measure(Decimal("0.5"), False)

    def test_months(self):
        self.assertEqual(months(202601, 3), [202511, 202512, 202601])
        for month in (202613, 999912):
            with self.assertRaises(ValueError):
                months(month, 13)

    def test_invalid_rows(self):
        for rows in ([sample(), sample()], [dict(sample(), AnoMes=202610)],
                     [dict(sample(), Estado_Ibge=42)]):
            with self.assertRaises(ValueError):
                list(transform(202611, rows))

    def test_replace_and_rollback(self):
        db = sqlite3.connect(":memory:")
        self.addCleanup(db.close)
        records = [dict(sample(), Municipio_Ibge=4300000+i) for i in range(5571)]
        records.append(dict(sample(), Municipio_Ibge=None, Estado_Ibge=None, Municipio="N/D"))
        for _ in range(2):
            with db:
                load(db, 202611, records)
        self.assertEqual(db.execute("SELECT count(*) FROM pix").fetchone()[0], 5572)
        records[0]["VL_PagadorPF"] = Decimal("1.23")
        with db:
            load(db, 202611, records)
        with self.assertRaises(ValueError), db:
            load(db, 202611, records[:2])
        self.assertEqual(db.execute("SELECT count(*), sum(VL_PagadorPF) FROM pix").fetchone(),
                         (5572, 557223))

    def test_portfolio_series(self):
        data = ROOT / "dados"
        rs = json.loads((data / "RS.json").read_text(encoding="utf-8"))
        preview = json.loads((data / "santa-maria.json").read_text(encoding="utf-8"))
        self.assertEqual(preview["ibge"], 4316907)
        self.assertEqual(preview["meses"], rs["meses"])
        self.assertEqual(preview["recebidos"], [
            [sum(row[::4]), sum(row[1::4])] for row in rs["series"]["4316907"]
        ])

    def test_published_totals(self):
        def read(key):
            return json.loads((ROOT / "dados" / f"{key}.json").read_text(encoding="utf-8"))

        index = read("indice")
        self.assertEqual(len(index["cidades"]), 5571)
        self.assertEqual(len(index["meses"]), 13)
        self.assertIn("ND", index["totais"])
        for uf in UFS.values():
            data = read(uf)
            self.assertEqual(data["meses"], index["meses"])
            series = data["series"]
            self.assertEqual(set(series), {str(c) for c, _, state in index["cidades"] if state == uf})
            for i, totals in enumerate(index["totais"][uf]):
                self.assertEqual(len(totals), 8)
                self.assertEqual(totals, [sum(row[i][j] for row in series.values()) for j in range(8)])


if __name__ == "__main__":
    unittest.main()
