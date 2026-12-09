# Apprentissage interprétable des Profiles of Individual Radicalization in the United States (PIRUS) · 1948–2022

Carte interactive des états américains construite à partir du fichier **PIRUS V5** (*Profiles of Individual Radicalization in the United States*, consortium START, Université du Maryland). Elle reprend l'esprit de la carte des communes de France de référence (carte sans fond, bandeau clair à liseré bleu, fenêtres flottantes par zone, similarité en heatmap), avec deux différences : les données sont celles de PIRUS, et la carte évolue **année par année grâce à un curseur de 1948 à 2022**.

## Aperçu

![Carte interactive PIRUS](public/img/captures/page-principale.jpg)

## Fonctionnalités

- **Curseur des années 1948 → 2022**, avec un histogramme du total national par année au-dessus, des boutons année précédente / suivante et une lecture animée. Deux modes : *Année* (individus de l'année seule) ou *Cumul depuis 1948*.
- **Présidents sur la frise** : la piste du curseur est colorée en bleu (Démocrates) ou rouge (Républicains) selon le parti du président en exercice. Les années d'élection (1948 → 2020) sont marquées d'un point ; en les survolant, une bulle montre la photo du président élu, et un clic ouvre sa fiche (nom complet, parti, réélection, et pour Kennedy et Nixon le successeur et la raison de la succession), d'après `data/US_Presidents_List_1948-2020.xlsx`.
- **Carte légendée** (50 états, Washington D.C. et Porto Rico ; Alaska, Hawaï et Porto Rico en encarts, et cases cliquables à droite pour D.C. et les petits états de la côte Est). On choisit ce qui est compté : tous les individus ou l'un des 18 indicateurs (violents, idéologies, projets réussis, rôle d'Internet, femmes, anciens militaires…), en nombre, en % (du total national ou des individus de l'état) ou en % des habitants de l'état (population annuelle 1948–2022). L'échelle des couleurs peut être commune à toutes les années (pour comparer pendant l'animation) ou propre à l'année affichée.
- **Deux façons de placer un individu** : par le lieu de son activité extrémiste, ou par son lieu d'habitation.
- **Fenêtres d'état** (jusqu'à 6 en même temps, chacune avec sa couleur) : chiffres clés, tableau des indicateurs avec courbes de 1948 à 2022, détail de toutes les variables retenues regroupées par thème, et liste des individus. On peut les déplacer, les redimensionner, les réduire ou zoomer dessus.
- **Similarité entre états** (cosinus, Jaccard, Sørensen-Dice, Tversky) sur les indicateurs choisis, affichée en heatmap avec le classement des 10 états les plus proches.
- **Matrices de similarité (bouton « Matrices »)** : fenêtre d'exploration temporelle en dégradé de bleu avec surlignement au survol et navigation au clic vers l'année ou l'état sélectionné, proposant deux vues :
  - *Année × année (1948–2022)* : compare le profil de la référence (état sélectionné ou total national) entre chaque paire d'années.
  - *État × année* : compare chaque état à la référence année par année, avec tri par similarité moyenne (« Plus similaires ») ou par ordre alphabétique (« A → Z »).
- **Recherche** d'un état par son nom (français ou anglais) ou par son code à deux lettres, et une fenêtre **Explications** complète, en français.

## Données

- Seules les colonnes à en-tête **vert** ou **jaune** du fichier Excel sont utilisées (103 colonnes). Les 21 colonnes à en-tête **rouge** sont exclues dès la conversion et n'apparaissent jamais dans l'application.
- Les libellés des codes viennent du [codebook officiel PIRUS V5](https://www.start.umd.edu/sites/default/files/files/research/PIRUS%20V5%20Codebook.pdf).
- Contours des états : jeu GeoJSON du domaine public (PublicaMundi), simplifié.

## Technologies

Site statique en HTML, CSS et JavaScript (modules ES), sans étape de construction, avec [Leaflet](https://leafletjs.com/) 1.9 pour la carte. Les données sont converties une fois par un script Python (`openpyxl`). Hébergement sur Netlify (dossier `public/`).

## Lancer en local

```bash
# Servir le dossier public/ avec n'importe quel serveur statique, par exemple :
npx serve public
# ou avec la CLI Netlify :
netlify dev
```

## Mettre à jour les données

Remplacer `data/PIRUS V5.xlsx` (en gardant les couleurs d'en-tête), puis :

```bash
pip install openpyxl
python3 scripts/prepare_data.py
```

Le script régénère `public/data/pirus.json` (colonnes vertes et jaunes), `public/data/etats.json` (contours et encarts) et `public/data/population.json` (habitants par état et par année, d'après `data/Population US 1948-2022.xlsx`).

La liste des présidents se régénère sans dépendance externe (les photos sont des images intégrées aux cellules Excel) :

```bash
python3 scripts/prepare_presidents.py   # → public/data/presidents.json et public/img/presidents/
```

## Structure

```
data/                    sources : fichier Excel fourni et contours bruts des états
scripts/prepare_presidents.py  liste des présidents et photos extraites du fichier Excel
scripts/prepare_data.py  conversion Excel → JSON (exclusion des colonnes rouges, nettoyage) et encarts
public/index.html        page, bandeau, curseur des années, Explications
public/style.css         styles
public/js/codebook.js    libellés français des variables et des codes, 18 indicateurs
public/js/app.js         carte, agrégations par état et par année, fenêtres, similarité
public/data/             données générées servies au navigateur
public/img/presidents/   portraits des présidents extraits du fichier Excel
```