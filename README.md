# Tableau de Suivi — Index INSEE Construction

Application web Flask reproduisant le tableau de bord Excel de suivi des index INSEE de la construction (BT 49, BT 53 et composantes).

## Structure du projet

```
insee_app/
├── app.py               # Serveur Flask (routes & logique)
├── requirements.txt     # Dépendances Python
├── data/
│   └── indices.json     # Données extraites du fichier INSEE
├── templates/
│   └── index.html       # Template HTML principal
└── static/
    ├── css/style.css    # Styles CSS
    └── js/app.js        # Logique JavaScript (Chart.js)
```

## Installation & Lancement

### 1. Prérequis
- Python 3.9+
- pip

### 2. Installation

```bash
# Cloner / dézipper le projet
cd insee_app

# Créer un environnement virtuel (recommandé)
python -m venv venv
source venv/bin/activate        # Linux/Mac
venv\Scripts\activate           # Windows

# Installer les dépendances
pip install -r requirements.txt
```

### 3. Lancement en développement

```bash
python app.py
```

L'application sera accessible sur **http://localhost:5000**

### 4. Déploiement en production

#### Avec Gunicorn (Linux/Mac)

```bash
pip install gunicorn
gunicorn -w 4 -b 0.0.0.0:8000 app:app
```

#### Avec Waitress (Windows)

```bash
pip install waitress
waitress-serve --port=8000 app:app
```

#### Docker

```dockerfile
FROM python:3.11-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install -r requirements.txt gunicorn
COPY . .
EXPOSE 8000
CMD ["gunicorn", "-w", "4", "-b", "0.0.0.0:8000", "app:app"]
```

```bash
docker build -t insee-app .
docker run -p 8000:8000 insee-app
```

## Mise à jour des données

Pour mettre à jour avec un nouveau fichier Excel INSEE :

```python
# Exécuter le script d'extraction (à adapter selon le format du nouveau fichier)
python scripts/extract_data.py nouveau_fichier.xlsx
```

Ou remplacer directement `data/indices.json` avec les nouvelles données au même format JSON.

## Fonctionnalités

- **Tableau de bord** : Dernières valeurs publiées + évolution vs mois précédent
- **Évaluation personnalisée** : Comparaison de deux mois au choix
- **Historique** : Graphique interactif + tableau de tous les indices
- **Notice** : Documentation utilisateur
- Filtrage par type d'indice (BT49, BT53, Commun)
- Indicateurs Provisoire / Définitif
- Identification des indices approximatifs

## Technologies

- **Backend** : Python / Flask
- **Frontend** : HTML5, CSS3, JavaScript vanilla
- **Graphiques** : Chart.js 4.4
- **Données** : JSON statique (extrait du fichier Excel INSEE)
