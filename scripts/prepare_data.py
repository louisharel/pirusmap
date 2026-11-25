"""Prépare les données de la carte à partir du fichier Excel PIRUS et des contours des états.

Usage (depuis la racine du projet) :
    pip install openpyxl
    python3 scripts/prepare_data.py

Entrées :
    data/PIRUS V5.xlsx              fichier fourni (une ligne par individu)
    data/us-states-source.geojson   contours des états (PublicaMundi, domaine public)
    data/Population US 1948-2022.xlsx  population de chaque état par année (en milliers d'habitants)
Sorties :
    public/data/pirus.json          colonnes VERTES et JAUNES uniquement (les colonnes à en-tête ROUGE sont exclues)
    public/data/etats.json          contours simplifiés, Alaska / Hawaï / Porto Rico déplacés en encarts
    public/data/population.json     habitants par état et par année (1948-2022)
"""
import json
import math
import os
import re
import sys

import openpyxl

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
XLSX = os.path.join(RACINE, "data", "PIRUS V5.xlsx")
GEO = os.path.join(RACINE, "data", "us-states-source.geojson")
POP = os.path.join(RACINE, "data", "Population US 1948-2022.xlsx")
SORTIE = os.path.join(RACINE, "public", "data")

ROUGE = "FFFF0000"
JAUNE = "FFFFC000"

# Colonnes en texte libre (lieux, pays) : on garde le texte tel quel
TEXTE = {
    "Loc_Plot_State1", "Loc_Plot_City1", "Loc_Plot_State2", "Loc_Plot_City2",
    "Loc_Habitation_State1", "Loc_Habitation_City1", "Loc_Habitation_State2", "Loc_Habitation_City2",
    "Citizenship", "Nativity", "Immigrant_Source",
}
# Colonnes continues (mesures de réseau) : on garde les décimales
CONTINU = {"Component_Density", "Betweenness_Centrality", "Closeness_Centrality"}

CORRECTIONS_ETAT = {"alifornia": "California"}
CORRECTIONS_PAYS = {"United States": "United States of America"}


def couleur_entete(cellule):
    f = cellule.fill.fgColor
    if f.type == "rgb" and f.rgb == ROUGE:
        return "rouge"
    if f.type == "rgb" and f.rgb == JAUNE:
        return "jaune"
    return "vert"


def nombre(v):
    """Convertit une cellule codée en nombre ; renvoie None si vide, -99 si illisible."""
    if v is None or v == "":
        return None
    if isinstance(v, bool):
        return int(v)
    if isinstance(v, (int, float)):
        if isinstance(v, float) and v.is_integer():
            return int(v)
        return v
    s = str(v).strip().lstrip("=")
    m = re.fullmatch(r"Age:\s*(\d+)", s)
    if m:  # Gang_Age_Joined « Age: X » -> période de développement du codebook
        age = int(m.group(1))
        return 1 if age <= 8 else 2 if age <= 12 else 3 if age <= 19 else 4 if age <= 39 else 5 if age <= 64 else 6
    try:
        x = float(s)
        return int(x) if x.is_integer() else x
    except ValueError:
        return -99  # valeur saisie par erreur (ex. un nom d'état dans une colonne codée) -> inconnu


def texte(v, nom):
    if v is None or v == "":
        return None
    if isinstance(v, (int, float)):
        return int(v)  # -99 / -88
    s = str(v).strip()
    if nom.startswith("Loc_") and "State" in nom:
        s = CORRECTIONS_ETAT.get(s, s)
    if nom in ("Citizenship", "Nativity", "Immigrant_Source"):
        s = "; ".join(CORRECTIONS_PAYS.get(p.strip(), p.strip()) for p in s.split(";"))
    return s


def preparer_pirus():
    wb = openpyxl.load_workbook(XLSX, data_only=True)  # data_only : valeurs calculées des formules
    ws = wb.worksheets[0]
    entetes = [(c.value, couleur_entete(c)) for c in ws[1]]
    garder = [(i, nom, coul) for i, (nom, coul) in enumerate(entetes) if nom and coul != "rouge"]
    exclues = [nom for nom, coul in entetes if coul == "rouge"]

    lignes = []
    for r in ws.iter_rows(min_row=2, values_only=True):
        if r[0] is None:
            continue
        ligne = []
        for i, nom, _ in garder:
            v = r[i]
            if nom in TEXTE:
                ligne.append(texte(v, nom))
            else:
                x = nombre(v)
                if isinstance(x, float):
                    x = round(x, 6 if nom in CONTINU else 4)
                ligne.append(x)
        lignes.append(ligne)

    sortie = {
        "source": "PIRUS V5 (START, Université du Maryland)",
        "colonnes": [nom for _, nom, _ in garder],
        "couleurs": {nom: coul for _, nom, coul in garder},
        "exclues": exclues,
        "lignes": lignes,
    }
    with open(os.path.join(SORTIE, "pirus.json"), "w", encoding="utf-8") as f:
        json.dump(sortie, f, ensure_ascii=False, separators=(",", ":"))
    print(f"pirus.json : {len(lignes)} individus, {len(garder)} colonnes gardées, {len(exclues)} rouges exclues")


# ---------- Contours des états ----------
ABREV = {
    "Alabama": "AL", "Alaska": "AK", "Arizona": "AZ", "Arkansas": "AR", "California": "CA", "Colorado": "CO",
    "Connecticut": "CT", "Delaware": "DE", "District of Columbia": "DC", "Florida": "FL", "Georgia": "GA",
    "Hawaii": "HI", "Idaho": "ID", "Illinois": "IL", "Indiana": "IN", "Iowa": "IA", "Kansas": "KS",
    "Kentucky": "KY", "Louisiana": "LA", "Maine": "ME", "Maryland": "MD", "Massachusetts": "MA",
    "Michigan": "MI", "Minnesota": "MN", "Mississippi": "MS", "Missouri": "MO", "Montana": "MT",
    "Nebraska": "NE", "Nevada": "NV", "New Hampshire": "NH", "New Jersey": "NJ", "New Mexico": "NM",
    "New York": "NY", "North Carolina": "NC", "North Dakota": "ND", "Ohio": "OH", "Oklahoma": "OK",
    "Oregon": "OR", "Pennsylvania": "PA", "Puerto Rico": "PR", "Rhode Island": "RI", "South Carolina": "SC",
    "South Dakota": "SD", "Tennessee": "TN", "Texas": "TX", "Utah": "UT", "Vermont": "VT", "Virginia": "VA",
    "Washington": "WA", "West Virginia": "WV", "Wisconsin": "WI", "Wyoming": "WY",
}
NOM_FR = {
    "California": "Californie", "District of Columbia": "District de Columbia", "Florida": "Floride",
    "Georgia": "Géorgie", "Hawaii": "Hawaï", "Louisiana": "Louisiane", "New Mexico": "Nouveau-Mexique",
    "North Carolina": "Caroline du Nord", "North Dakota": "Dakota du Nord", "Pennsylvania": "Pennsylvanie",
    "Puerto Rico": "Porto Rico", "South Carolina": "Caroline du Sud", "South Dakota": "Dakota du Sud",
    "Virginia": "Virginie", "West Virginia": "Virginie-Occidentale",
}


def mercator_y(lat):
    return math.log(math.tan(math.pi / 4 + math.radians(lat) / 2))


def inv_mercator_y(y):
    return math.degrees(2 * math.atan(math.exp(y)) - math.pi / 2)


def encart(centre_src, centre_dst, echelle):
    """Déplace une zone en conservant sa forme dans la projection Mercator utilisée par Leaflet."""
    cx, cy = centre_src[0], mercator_y(centre_src[1])
    dx, dy = centre_dst[0], mercator_y(centre_dst[1])
    k = echelle * math.pi / 180  # degrés de longitude -> unités Mercator

    def f(lon, lat):
        if lon > 0:
            lon -= 360  # îles Aléoutiennes au-delà de l'antiméridien
        x = dx + (lon - cx) * echelle
        y = dy + (mercator_y(lat) - cy) * echelle
        return x, inv_mercator_y(y)

    return f


ENCARTS = {
    "Alaska": encart((-152, 62), (-118.5, 24.2), 0.31),
    "Hawaii": encart((-157.5, 20.5), (-104.5, 24.6), 1.0),
    "Puerto Rico": encart((-66.4, 18.2), (-77.5, 24.2), 1.8),
}


def transformer(coords, f):
    if isinstance(coords[0], (int, float)):
        x, y = f(coords[0], coords[1]) if f else (coords[0], coords[1])
        return [round(x, 3), round(y, 3)]
    pts = [transformer(c, f) for c in coords]
    if pts and isinstance(pts[0][0], (int, float)):  # anneau : on retire les points répétés
        propres = [pts[0]]
        for p in pts[1:]:
            if p != propres[-1]:
                propres.append(p)
        return propres
    return pts


def preparer_etats():
    with open(GEO, encoding="utf-8") as f:
        geo = json.load(f)
    features = []
    for ft in geo["features"]:
        nom = ft["properties"]["name"]
        g = ft["geometry"]
        features.append({
            "type": "Feature",
            "properties": {"nom": nom, "nom_fr": NOM_FR.get(nom, nom), "code": ABREV[nom],
                           "encart": nom in ENCARTS},
            "geometry": {"type": g["type"], "coordinates": transformer(g["coordinates"], ENCARTS.get(nom))},
        })
    with open(os.path.join(SORTIE, "etats.json"), "w", encoding="utf-8") as f:
        json.dump({"type": "FeatureCollection", "features": features}, f, ensure_ascii=False, separators=(",", ":"))
    print(f"etats.json : {len(features)} zones")


# ---------- Population des états ----------
CORRECTIONS_POP = {"District of Colombia": "District of Columbia", "Porto Rico": "Puerto Rico"}


def preparer_population():
    """Une colonne par état, une ligne par année ; les valeurs sont en milliers d'habitants."""
    ws = openpyxl.load_workbook(POP, data_only=True).worksheets[0]
    lignes = list(ws.iter_rows(values_only=True))
    noms = [CORRECTIONS_POP.get(str(n).strip(), str(n).strip()) for n in lignes[0][1:]]
    annees, etats = [], {n: [] for n in noms}
    for r in lignes[1:]:
        if r[0] is None:
            continue
        annees.append(r[0].year if hasattr(r[0], "year") else int(r[0]))
        for n, v in zip(noms, r[1:]):
            etats[n].append(round(v * 1000) if isinstance(v, (int, float)) else None)
    inconnus = [n for n in noms if n not in ABREV]
    if inconnus:
        raise SystemExit(f"Population : états inconnus {inconnus}")
    sortie = {"source": "Population des états américains 1948-2022 (fichier fourni)", "annees": annees, "etats": etats}
    with open(os.path.join(SORTIE, "population.json"), "w", encoding="utf-8") as f:
        json.dump(sortie, f, ensure_ascii=False, separators=(",", ":"))
    absents = sorted(set(ABREV) - set(noms))
    print(f"population.json : {len(etats)} états, {annees[0]}-{annees[-1]} ; sans données : {', '.join(absents)}")


if __name__ == "__main__":
    os.makedirs(SORTIE, exist_ok=True)
    preparer_pirus()
    preparer_etats()
    preparer_population()
    sys.exit(0)
