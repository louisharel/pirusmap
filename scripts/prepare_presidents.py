"""Prépare la liste des présidents (photos comprises) à partir du fichier Excel fourni.

Usage (depuis la racine du projet ; bibliothèque standard uniquement) :
    python3 scripts/prepare_presidents.py

Entrée :
    data/US_Presidents_List_1948-2020.xlsx   une ligne par élection : année, photo (image dans la cellule),
                                             nom, parti, photo / nom du successeur, raison de la succession
Sorties :
    public/data/presidents.json              une entrée par année d'élection
    public/img/presidents/*.jpg              photos extraites du fichier

Les photos sont des « images dans la cellule » d'Excel (données enrichies) : openpyxl ne les lit pas,
on suit donc directement la chaîne cellule (vm) → metadata.xml → rdrichvalue.xml → richValueRel → image.
"""
import json
import os
import posixpath
import re
import unicodedata
import xml.etree.ElementTree as ET
import zipfile

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
XLSX = os.path.join(RACINE, "data", "US_Presidents_List_1948-2020.xlsx")
SORTIE_JSON = os.path.join(RACINE, "public", "data", "presidents.json")
SORTIE_IMG = os.path.join(RACINE, "public", "img", "presidents")

NS = {
    "m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main",
    "rd": "http://schemas.microsoft.com/office/spreadsheetml/2017/richdata",
    "rvr": "http://schemas.microsoft.com/office/spreadsheetml/2022/richvaluerel",
    "pr": "http://schemas.openxmlformats.org/package/2006/relationships",
    "xlrd": "http://schemas.microsoft.com/office/spreadsheetml/2017/richdata",
}
R_ID = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id"
VIDE = {"", "—", "-", "–"}


def slug(s):
    s = unicodedata.normalize("NFD", s).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def lire(z, nom):
    return ET.fromstring(z.read(nom))


def images_par_vm(z):
    """Associe chaque index vm (1-based, attribut des cellules) au chemin de l'image dans l'archive."""
    meta = lire(z, "xl/metadata.xml")
    futur = [int(e.get("i")) for e in meta.iterfind(".//m:futureMetadata[@name='XLRICHVALUE']/m:bk//xlrd:rvb", NS)]
    valeurs = [int(rc.get("v")) for rc in meta.iterfind(".//m:valueMetadata/m:bk/m:rc", NS)]
    rv = [int(e.find("rd:v", NS).text) for e in lire(z, "xl/richData/rdrichvalue.xml").iterfind("rd:rv", NS)]
    rels = [e.get(R_ID) for e in lire(z, "xl/richData/richValueRel.xml").iterfind("rvr:rel", NS)]
    cibles = {e.get("Id"): e.get("Target") for e in lire(z, "xl/richData/_rels/richValueRel.xml.rels").iterfind("pr:Relationship", NS)}
    res = {}
    for vm, v in enumerate(valeurs, start=1):
        rel = rels[rv[futur[v]]]
        res[vm] = posixpath.normpath(posixpath.join("xl/richData", cibles[rel]))
    return res


def main():
    os.makedirs(SORTIE_IMG, exist_ok=True)
    with zipfile.ZipFile(XLSX) as z:
        partages = ["".join(t.text or "" for t in si.iterfind(".//m:t", NS))
                    for si in lire(z, "xl/sharedStrings.xml").iterfind("m:si", NS)]
        images = images_par_vm(z)
        feuille = lire(z, "xl/worksheets/sheet1.xml")
        ecrites = {}

        def photo(cellule, nom):
            if cellule is None or not cellule.get("vm"):
                return None
            source = images[int(cellule.get("vm"))]
            if source not in ecrites:
                fichier = slug(nom) + ".jpg"
                with open(os.path.join(SORTIE_IMG, fichier), "wb") as f:
                    f.write(z.read(source))
                ecrites[source] = "/img/presidents/" + fichier
            return ecrites[source]

        presidents = []
        for ligne in feuille.iterfind(".//m:sheetData/m:row", NS):
            if int(ligne.get("r")) < 3:      # titre fusionné puis en-têtes
                continue
            cellules = {re.match(r"[A-Z]+", c.get("r")).group(): c for c in ligne.iterfind("m:c", NS)}

            def valeur(col):
                c = cellules.get(col)
                if c is None or c.find("m:v", NS) is None or c.get("t") == "e":
                    return ""
                v = c.find("m:v", NS).text or ""
                return (partages[int(v)] if c.get("t") == "s" else v).strip()

            annee = valeur("A")
            if not annee:
                continue
            nom = valeur("C")
            entree = {"annee": int(float(annee)), "nom": nom, "parti": valeur("D"), "photo": photo(cellules.get("B"), nom)}
            nom_succ = valeur("F")
            if nom_succ not in VIDE:
                entree["successeur"] = {"nom": nom_succ, "photo": photo(cellules.get("E"), nom_succ),
                                        "raison": valeur("G") if valeur("G") not in VIDE else ""}
            presidents.append(entree)

    with open(SORTIE_JSON, "w", encoding="utf-8") as f:
        json.dump({"source": os.path.basename(XLSX), "presidents": presidents}, f, ensure_ascii=False, indent=1)
    print(f"{len(presidents)} élections, {len(ecrites)} photos → {SORTIE_JSON}")


if __name__ == "__main__":
    main()
