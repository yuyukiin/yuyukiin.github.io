"""Gera os arquivos estáticos do Fluxo a partir da API Pix do BCB."""
import argparse
from datetime import datetime
from decimal import Decimal
import gzip
import hashlib
import json
from pathlib import Path
import sqlite3
from urllib.request import urlopen
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parent
API = ("https://olinda.bcb.gov.br/olinda/servico/Pix_DadosAbertos/versao/v1/"
       "odata/TransacoesPixPorMunicipio(DataBase=@DataBase)")
UFS = dict(zip(
    (11,12,13,14,15,16,17,21,22,23,24,25,26,27,28,29,31,32,33,35,41,42,43,50,51,52,53),
    "RO AC AM RR PA AP TO MA PI CE RN PB PE AL SE BA MG ES RJ SP PR SC RS MS MT GO DF".split()
))
FIELDS = [f"{kind}_{side}{person}" for person in ("PF", "PJ")
          for side in ("Recebedor", "Pagador") for kind in ("VL", "QT")]
COLUMNS = ", ".join(FIELDS)


def months(end, count):
    year, month = divmod(end, 100)
    now = datetime.now(ZoneInfo("America/Sao_Paulo"))
    if not 1 <= month <= 12 or end >= now.year * 100 + now.month or count < 1:
        raise ValueError("Use somente meses encerrados e uma janela positiva")
    last = year * 12 + month - 1
    return [n // 12 * 100 + n % 12 + 1 for n in range(last - count + 1, last + 1)]


def extract(month, cache, refresh):
    pointer = cache / f"{month}.sha256"
    if pointer.exists() and not refresh:
        digest = pointer.read_text().strip()
        raw = gzip.decompress((cache / f"{digest}.json.gz").read_bytes())
        if hashlib.sha256(raw).hexdigest() != digest:
            raise ValueError("Cache corrompido")
    else:
        query = f"?@DataBase='{month}'&%24format=json&%24filter=AnoMes%20eq%20{month}"
        with urlopen(API + query, timeout=90) as response:
            raw = response.read()
        digest = hashlib.sha256(raw).hexdigest()
        path = cache / f"{digest}.json.gz"
        if not path.exists():
            path.write_bytes(gzip.compress(raw))
    payload = json.loads(raw, parse_float=Decimal)
    if any(key.endswith("nextLink") for key in payload):
        raise ValueError("Resposta paginada, carga interrompida")
    return payload["value"], digest


def measure(value, money):
    if type(value) not in (Decimal, int) or value < 0:
        raise ValueError(f"Medida inválida {value}")
    units = value * (100 if money else 1)
    if units != int(units) or units >= 2**53:
        raise ValueError(f"Precisão inválida {value}")
    return int(units)


def city_name(name):
    lower = {"de", "da", "do", "dos", "das", "e"}
    return " ".join(w if w in lower else w.title() for w in name.lower().split())


def transform(month, rows):
    found = set()
    for row in rows:
        code = row["Municipio_Ibge"]
        state = row["Estado_Ibge"]
        if row["AnoMes"] != month or code in found:
            raise ValueError(f"Competência incorreta ou município duplicado em {month}")
        found.add(code)
        if code is None and state is None and row["Municipio"] == "N/D":
            code, uf = 0, "ND"
        elif type(code) is int and code // 100000 == state and state in UFS:
            uf = UFS[state]
        else:
            raise ValueError(f"Geografia inválida {code}")
        values = [measure(row[k], k.startswith("VL")) for k in FIELDS]
        yield month, code, uf, city_name(row["Municipio"]), *values


def load(db, month, rows):
    definitions = ", ".join(f"{k} INTEGER NOT NULL" for k in FIELDS)
    db.execute(f"""CREATE TABLE IF NOT EXISTS pix(
        mes INTEGER, ibge INTEGER, uf TEXT, nome TEXT, {definitions},
        PRIMARY KEY(mes, ibge))""")
    db.execute("DELETE FROM pix WHERE mes = ?", (month,))
    db.executemany("INSERT INTO pix VALUES (?,?,?,?,?,?,?,?,?,?,?,?)", transform(month, rows))
    codes = {c for c, in db.execute("SELECT ibge FROM pix WHERE mes=?", (month,))}
    if len(codes) != 5572 or 0 not in codes:
        raise ValueError(f"Cobertura inesperada em {month}. Revise a malha municipal.")
    return codes


def export(db, period, out):
    bounds = (period[0], period[-1])
    cities = db.execute("""SELECT ibge, nome, uf FROM pix
        WHERE mes=? AND ibge<>0 ORDER BY ibge""", (period[-1],)).fetchall()
    totals = {}
    sums = ", ".join(f"SUM({k})" for k in FIELDS)
    for uf, month, *values in db.execute(f"""SELECT uf, mes, {sums} FROM pix
            WHERE mes BETWEEN ? AND ? GROUP BY uf, mes ORDER BY uf, mes""", bounds):
        totals.setdefault(uf, []).append(values)
    if set(totals) != set(UFS.values()) | {"ND"}:
        raise ValueError("UF ausente")
    out.mkdir(exist_ok=True, parents=True)

    def save(name, data):
        text = json.dumps(data, separators=(",", ":"), ensure_ascii=False)
        (out / f"{name}.json").write_text(text + "\n", encoding="utf-8")

    for uf in UFS.values():
        series = {}
        for code, *values in db.execute(f"""SELECT ibge, {COLUMNS} FROM pix
                WHERE uf=? AND mes BETWEEN ? AND ? ORDER BY ibge, mes""", (uf, *bounds)):
            series.setdefault(code, []).append(values)
        save(uf, {"meses": period, "series": series})
        if uf == "RS":
            # Só os recebimentos de Santa Maria são necessários na página inicial.
            receipts = [[r[0] + r[4], r[1] + r[5]] for r in series[4316907]]
            save("santa-maria", {"ibge": 4316907, "meses": period, "recebidos": receipts})
    save("indice", dict(meses=period, cidades=cities, totais=totals, ufs=UFS))


def run(period, cache, out, refresh=False):
    cache.mkdir(exist_ok=True, parents=True)
    db = sqlite3.connect(cache / "pix.sqlite")
    versions = {}
    try:
        with db:
            reference = None
            for month in period:
                rows, digest = extract(month, cache, refresh)
                codes = load(db, month, rows)
                if reference is not None and codes != reference:
                    raise ValueError(f"Municípios divergentes em {month}")
                reference = codes
                versions[month] = digest
        for month, digest in versions.items():
            (cache / f"{month}.sha256").write_text(digest)
        export(db, period, out)
    finally:
        db.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--ate", type=int, required=True, help="Último mês, AAAAMM")
    parser.add_argument("--atualizar", action="store_true", help="Consultar revisões no BCB")
    parser.add_argument("--cache", type=Path, default=ROOT / ".cache")
    args = parser.parse_args()
    run(months(args.ate, 13), args.cache, ROOT / "dados", args.atualizar)
