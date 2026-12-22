"""Avalia respostas JSONL, em ordem, sobre os pedidos de references/casos.jsonl."""
import argparse
import json
import sys
from pathlib import Path

sys.dont_write_bytecode = True
from thox import HOME, read, parse, validate
from revisar import review


def lines(path):
    return read(path).splitlines()


def equal(a, b):
    # Diferencie true de 1. Preserve a equivalência entre 2 e 2.0 no traço.
    return (isinstance(a,dict) and a.keys()==b.keys() and
            all(v==b[k] and (type(v) is type(b[k]) or
                (k=="weight" and type(v) in (int,float))) for k,v in a.items()))


def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument("respostas",type=Path,help="Uma resposta JSON por linha. Para uma saída inválida, grave null.")
    ap.add_argument("--casos",type=Path,default=HOME/"references/casos.jsonl")
    args=ap.parse_args()
    cases=[json.loads(x) for x in lines(args.casos)]
    replies=lines(args.respostas)
    if not cases or len(cases)!=len(replies):
        raise ValueError(f"Recebi {len(replies)} linhas para {len(cases)} pedidos.")
    style=valid=exact=assisted=0
    for i,(case,text) in enumerate(zip(cases,replies),start=1):
        expected=case["expected"]
        validate(expected)
        try:
            raw=parse(text)
            if not isinstance(raw,dict):
                raise ValueError("esperava objeto")
        except ValueError as exc:
            print(f"{i:02d} | inválida | {exc}")
            continue
        style+=raw.get("style")==expected["style"]
        try:
            validate(raw)
            valid+=1
        except ValueError:
            pass
        hit=equal(raw,expected)
        exact+=hit
        try:
            suggested,_,doubts=review(case["input"],raw)
            corrected=not doubts and equal(suggested,expected)
        except ValueError:
            corrected=False
        assisted+=corrected
        if not (hit and corrected):
            keys=sorted(k for k in set(raw)|set(expected) if not equal(
                {k:raw[k]} if k in raw else {},{k:expected[k]} if k in expected else {}))
            print(f"{i:02d} | divergências diretas em {', '.join(keys) or 'nenhum campo'} | revisão {'exata' if corrected else 'pendente'}")
    n=len(cases)
    for label,total in [("Estilo",style),("Pedido válido",valid),("Resposta exata",exact),("Após revisão",assisted)]:
        print(f"{label} {total}/{n}")


if __name__=="__main__":
    try:
        main()
    except (OSError,ValueError,KeyError) as exc:
        sys.exit("Thox: "+str(exc))
