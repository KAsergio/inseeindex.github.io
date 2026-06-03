from flask import Flask, render_template, jsonify, request
import json
import os

app = Flask(__name__)

DATA_PATH = os.path.join(os.path.dirname(__file__), 'data', 'indices.json')

def load_data():
    with open(DATA_PATH, 'r', encoding='utf-8') as f:
        return json.load(f)

# Configuration des indices et leur appartenance aux index BT
INDICES_CONFIG = {
    # Communs BT49 + BT53
    '001565188': {'short': 'Travail', 'type': 'Commun', 'bt': ['BT49', 'BT53']},
    '001711534': {'short': 'Matériel', 'type': 'Commun', 'bt': ['BT49', 'BT53']},
    '011816634': {'short': 'Énergie', 'type': 'Commun', 'bt': ['BT49', 'BT53']},
    '001711011': {'short': 'Frais divers', 'type': 'Commun', 'bt': ['BT49', 'BT53']},
    '001711012': {'short': 'Transport', 'type': 'Commun', 'bt': ['BT49', 'BT53']},
    '010764184': {'short': 'Autres prod. minéraux', 'type': 'Commun', 'bt': ['BT49', 'BT53']},
    # Spécifiques BT53
    '010764136': {'short': 'Bitume', 'type': 'BT53', 'bt': ['BT53']},
    '010764306': {'short': 'Déchets', 'type': 'BT53', 'bt': ['BT53']},
    '010763847': {'short': 'Plastique alvéolaire', 'type': 'BT53', 'bt': ['BT53'], 'approx': True},
    '010765503': {'short': 'Sables/graviers', 'type': 'BT53', 'bt': ['BT53']},
    '010763849': {'short': 'Produits plastiques constr.', 'type': 'BT53', 'bt': ['BT53']},
    # Spécifiques BT49
    '010766236': {'short': 'Barres crénelées acier', 'type': 'BT49', 'bt': ['BT49']},
    '010763887': {'short': 'Alu demi-produits', 'type': 'BT49', 'bt': ['BT49']},
    '010764184_bt49': {'short': 'Autres min. BT49', 'type': 'BT49', 'bt': ['BT49']},
    # Index synthétiques
    '001710985': {'short': 'BT 53', 'type': 'Index', 'bt': ['BT53']},
    '001710981': {'short': 'BT 49', 'type': 'Index', 'bt': ['BT49']},
}

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/dashboard')
def api_dashboard():
    """Retourne les données du tableau de bord : dernières valeurs et évolutions."""
    data = load_data()
    result = []
    for idx_id, idx_data in data.items():
        records = idx_data['records']
        if len(records) < 2:
            continue
        last = records[0]
        prev = records[1]
        evolution_pts = None
        evolution_pct = None
        if last['Valeur'] is not None and prev['Valeur'] is not None:
            evolution_pts = round(last['Valeur'] - prev['Valeur'], 4)
            if prev['Valeur'] != 0:
                evolution_pct = round((last['Valeur'] - prev['Valeur']) / prev['Valeur'] * 100, 4)
        cfg = INDICES_CONFIG.get(idx_id, {})
        result.append({
            'id': idx_id,
            'short': idx_data['short'],
            'label': idx_data['label'],
            'type': idx_data.get('type', 'Commun'),
            'bt': cfg.get('bt', []),
            'approx': cfg.get('approx', False),
            'derniere_periode': last['Période'],
            'derniere_valeur': last['Valeur'],
            'type_donnee': last['Type'],
            'periode_precedente': prev['Période'],
            'valeur_precedente': prev['Valeur'],
            'evolution_pts': evolution_pts,
            'evolution_pct': evolution_pct,
        })
    return jsonify(result)

@app.route('/api/evaluation')
def api_evaluation():
    """Compare deux mois choisis par l'utilisateur."""
    mois_eval = request.args.get('mois_eval', '')
    mois_ref = request.args.get('mois_ref', '')
    if not mois_eval or not mois_ref:
        return jsonify({'error': 'Paramètres manquants'}), 400

    data = load_data()
    result = []
    for idx_id, idx_data in data.items():
        records = {r['Période']: r for r in idx_data['records']}
        val_eval = records.get(mois_eval)
        val_ref = records.get(mois_ref)
        cfg = INDICES_CONFIG.get(idx_id, {})
        entry = {
            'id': idx_id,
            'short': idx_data['short'],
            'label': idx_data['label'],
            'type': idx_data.get('type', 'Commun'),
            'bt': cfg.get('bt', []),
            'approx': cfg.get('approx', False),
            'disponible': val_eval is not None and val_ref is not None,
        }
        if val_eval and val_ref:
            v1 = val_eval['Valeur']
            v0 = val_ref['Valeur']
            entry['valeur_eval'] = v1
            entry['type_eval'] = val_eval['Type']
            entry['valeur_ref'] = v0
            entry['type_ref'] = val_ref['Type']
            entry['evolution_pts'] = round(v1 - v0, 4) if v1 and v0 else None
            entry['evolution_pct'] = round((v1 - v0) / v0 * 100, 4) if v1 and v0 and v0 != 0 else None
        else:
            entry['valeur_eval'] = None
            entry['valeur_ref'] = None
            entry['evolution_pts'] = None
            entry['evolution_pct'] = None
        result.append(entry)
    return jsonify(result)

@app.route('/api/historique/<idx_id>')
def api_historique(idx_id):
    """Retourne l'historique complet d'un indice."""
    data = load_data()
    if idx_id not in data:
        return jsonify({'error': 'Indice non trouvé'}), 404
    idx = data[idx_id]
    return jsonify({
        'id': idx_id,
        'label': idx['label'],
        'nom': idx['nom'],
        'records': sorted(idx['records'], key=lambda x: x['Période'])
    })

@app.route('/api/periodes')
def api_periodes():
    """Retourne toutes les périodes disponibles (union de tous les indices)."""
    data = load_data()
    periodes = set()
    for idx in data.values():
        for r in idx['records']:
            periodes.add(r['Période'])
    return jsonify(sorted(periodes, reverse=True))

@app.route('/api/refresh', methods=['POST'])
def api_refresh():
    """Déclenche une mise à jour des données depuis l'API INSEE."""
    try:
        import fetch_insee
        import importlib
        importlib.reload(fetch_insee)
        results = fetch_insee.run_update()
        return jsonify({
            'success': True,
            'updated': results['updated'],
            'errors': results['errors'],
        })
    except Exception as exc:
        return jsonify({'success': False, 'error': str(exc)}), 500

if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)
