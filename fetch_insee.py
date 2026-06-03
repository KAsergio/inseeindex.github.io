#!/usr/bin/env python3
"""
Mise à jour des indices BT depuis l'API INSEE BDM.

Usage :
    python fetch_insee.py

Prérequis : créer un fichier .env (voir .env.example) avec :
    INSEE_CLIENT_ID=...
    INSEE_CLIENT_SECRET=...
"""

import os
import json
import base64
import urllib.request
import urllib.parse
from pathlib import Path

try:
    from dotenv import load_dotenv
    load_dotenv(Path(__file__).parent / '.env')
except ImportError:
    pass

CLIENT_ID = os.environ.get('INSEE_CLIENT_ID', '')
CLIENT_SECRET = os.environ.get('INSEE_CLIENT_SECRET', '')

TOKEN_URL = 'https://api.insee.fr/token'
DATA_URL = 'https://api.insee.fr/series/BDM/V1/data/SERIES_BDM/{}'
DATA_PATH = Path(__file__).parent / 'data' / 'indices.json'

# Séries INSEE réelles (010764184_bt49 est synthétique : copié depuis 010764184)
SERIES_IDS = [
    '001565188', '001711534', '011816634', '001711011', '001711012',
    '010764184', '010764136', '010764306', '010763847', '010765503',
    '010763849', '010766236', '010763887', '001710985', '001710981',
]

STATUS_MAP = {'P': 'Provisoire', 'E': 'Estimée'}


def get_token():
    creds = base64.b64encode(f'{CLIENT_ID}:{CLIENT_SECRET}'.encode()).decode()
    req = urllib.request.Request(
        TOKEN_URL,
        data=urllib.parse.urlencode({'grant_type': 'client_credentials'}).encode(),
        headers={
            'Authorization': f'Basic {creds}',
            'Content-Type': 'application/x-www-form-urlencoded',
        }
    )
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read())['access_token']


def fetch_sdmx(token, series_id):
    req = urllib.request.Request(
        DATA_URL.format(series_id),
        headers={
            'Authorization': f'Bearer {token}',
            'Accept': 'application/json',
        }
    )
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read())


def parse_records(sdmx):
    structure = sdmx['structure']
    dataset = sdmx['dataSets'][0]

    # Toutes les dimensions pour localiser TIME_PERIOD par keyPosition
    all_dims = (
        structure['dimensions'].get('dataset', [])
        + structure['dimensions'].get('series', [])
        + structure['dimensions'].get('observation', [])
    )
    time_dim = next(d for d in all_dims if d['id'] == 'TIME_PERIOD')
    time_pos = time_dim['keyPosition']
    time_values = [v['id'] for v in time_dim['values']]

    # Position de OBS_STATUS dans les attributs d'observation
    obs_attrs = structure['attributes'].get('observation', [])
    status_pos = None
    status_codes = []
    for i, attr in enumerate(obs_attrs):
        if attr['id'] == 'OBS_STATUS':
            status_pos = i
            status_codes = [v['id'] for v in attr['values']]
            break

    records = []
    for key, obs in dataset['observations'].items():
        value = obs[0]
        if value is None:
            continue

        period = time_values[int(key.split(':')[time_pos])]

        type_str = 'Définitive'
        if status_pos is not None and len(obs) > 1 + status_pos:
            idx = obs[1 + status_pos]
            if idx is not None and idx < len(status_codes):
                type_str = STATUS_MAP.get(status_codes[idx], 'Définitive')

        records.append({
            'Période': period,
            'Valeur': round(float(value), 4),
            'Type': type_str,
        })

    return sorted(records, key=lambda x: x['Période'], reverse=True)


def run_update():
    """Télécharge les données INSEE et met à jour data/indices.json.
    Lève une RuntimeError si les identifiants sont manquants."""
    if not CLIENT_ID or not CLIENT_SECRET:
        raise RuntimeError(
            'INSEE_CLIENT_ID et INSEE_CLIENT_SECRET non définis. '
            'Créez un fichier .env (voir .env.example).'
        )

    token = get_token()

    with open(DATA_PATH, encoding='utf-8') as f:
        data = json.load(f)

    results = {'updated': 0, 'errors': []}

    for sid in SERIES_IDS:
        try:
            records = parse_records(fetch_sdmx(token, sid))
            if sid in data:
                data[sid]['records'] = records
            # 010764184_bt49 utilise les mêmes données que 010764184
            if sid == '010764184' and '010764184_bt49' in data:
                data['010764184_bt49']['records'] = records
            results['updated'] += 1
            print(f'  {sid} OK ({len(records)} périodes)')
        except Exception as exc:
            results['errors'].append({'id': sid, 'error': str(exc)})
            print(f'  {sid} ERREUR : {exc}')

    with open(DATA_PATH, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, indent=2)

    return results


def main():
    print('Mise à jour des indices INSEE BT...')
    try:
        results = run_update()
    except RuntimeError as exc:
        print(f'Erreur : {exc}')
        return 1
    errors = results['errors']
    print(f'\nTerminé : {results["updated"]} séries OK, {len(errors)} erreur(s).')
    return 0 if not errors else 1


if __name__ == '__main__':
    raise SystemExit(main())
