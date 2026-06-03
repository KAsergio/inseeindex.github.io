/* ====================================
   INSEE Construction — Frontend App
==================================== */

// ------- TAB NAVIGATION -------
document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(t => t.classList.add('hidden'));
    btn.classList.add('active');
    const tab = btn.dataset.tab;
    document.getElementById('tab-' + tab).classList.remove('hidden');
    if (tab === 'evaluation' && !periodesLoaded) loadPeriodes();
    if (tab === 'historique' && !histoLoaded) loadHistoControls();
  });
});

// ------- UTILS -------
function fmtNum(v, decimals = 2) {
  if (v === null || v === undefined || isNaN(v)) return '—';
  return parseFloat(v).toFixed(decimals).replace('.', ',');
}

function evoBadge(pts, pct) {
  if (pts === null || pts === undefined) return '<span class="evo-na">Données indisponibles</span>';
  const sign = pts > 0 ? '+' : '';
  const cls = pts > 0 ? 'evo-pos' : pts < 0 ? 'evo-neg' : 'evo-neu';
  const arrow = pts > 0 ? '▲' : pts < 0 ? '▼' : '=';
  const pctStr = pct !== null ? ` (${sign}${fmtNum(pct, 2)} %)` : '';
  return `<span class="${cls}">${arrow} ${sign}${fmtNum(pts, 2)} pts${pctStr}</span>`;
}

function typeBadge(t) {
  if (!t) return '';
  const c = t.toLowerCase().includes('prov') ? 'prov' : 'def';
  return `<span class="badge ${c}">${t}</span>`;
}

function categBadge(type, bt) {
  if (type === 'Index') return `<span class="badge index">Index</span>`;
  if (Array.isArray(bt) && bt.length === 2) return `<span class="badge commun">Commun</span>`;
  if (Array.isArray(bt) && bt.includes('BT53')) return `<span class="badge bt53">BT 53</span>`;
  if (Array.isArray(bt) && bt.includes('BT49')) return `<span class="badge bt49">BT 49</span>`;
  return '';
}

// ------- DASHBOARD -------
let dashboardData = null;

async function loadDashboard() {
  const wrap = document.getElementById('dashboard-table-wrap');
  wrap.innerHTML = '<div class="loader">Chargement des données…</div>';
  try {
    const resp = await fetch('/api/dashboard');
    dashboardData = await resp.json();
    renderDashboard(dashboardData);
    // Update header last update
    const periods = dashboardData.map(d => d.derniere_periode).filter(Boolean).sort().reverse();
    if (periods.length) {
      document.getElementById('last-update').textContent = 'Dernières données : ' + periods[0];
    }
  } catch (e) {
    wrap.innerHTML = '<p class="placeholder">Erreur lors du chargement des données.</p>';
  }
}

function renderDashboard(data) {
  const filter = document.getElementById('filter-bt').value;
  let filtered = data;
  if (filter !== 'all') {
    filtered = data.filter(d => {
      if (filter === 'Index') return d.type === 'Index';
      if (filter === 'Commun') return Array.isArray(d.bt) && d.bt.length >= 2 && d.type !== 'Index';
      if (filter === 'BT53') return Array.isArray(d.bt) && d.bt.includes('BT53') && d.bt.length === 1;
      if (filter === 'BT49') return Array.isArray(d.bt) && d.bt.includes('BT49') && d.bt.length === 1;
      return true;
    });
  }

  // Group rows
  const groups = [
    { key: 'Index', label: '📊 Index synthétiques', icon: '' },
    { key: 'Commun', label: '🔗 Composantes communes — BT 49 & BT 53', icon: '' },
    { key: 'BT53', label: '🏗️ Composantes spécifiques — BT 53 (Étanchéité)', icon: '' },
    { key: 'BT49', label: '🔩 Composantes spécifiques — BT 49 (Couverture/Bardage)', icon: '' },
  ];

  function getGroupKey(d) {
    if (d.type === 'Index') return 'Index';
    if (Array.isArray(d.bt) && d.bt.length >= 2) return 'Commun';
    if (Array.isArray(d.bt) && d.bt.includes('BT53') && d.bt.length === 1) return 'BT53';
    if (Array.isArray(d.bt) && d.bt.includes('BT49') && d.bt.length === 1) return 'BT49';
    return 'Commun';
  }

  let html = `<table>
    <thead><tr>
      <th>Indice</th>
      <th class="center">Catégorie</th>
      <th class="center">Dernière période</th>
      <th class="right">Dernière valeur</th>
      <th class="center">Type</th>
      <th class="center">Période précédente</th>
      <th class="right">Valeur précédente</th>
      <th>Évolution (pts &amp; %)</th>
    </tr></thead><tbody>`;

  let rowCount = 0;
  for (const g of groups) {
    const rows = filtered.filter(d => getGroupKey(d) === g.key);
    if (rows.length === 0) continue;
    html += `<tr class="row-group-header"><td colspan="8">${g.label}</td></tr>`;
    for (const d of rows) {
      const approxBadge = d.approx ? ' <span class="badge approx">APPROX</span>' : '';
      html += `<tr>
        <td><strong>${d.short}</strong>${approxBadge}<br><small style="color:var(--gray-500)">${d.label}</small></td>
        <td class="center">${categBadge(d.type, d.bt)}</td>
        <td class="center">${d.derniere_periode || '—'}</td>
        <td class="right"><strong>${fmtNum(d.derniere_valeur, 1)}</strong></td>
        <td class="center">${typeBadge(d.type_donnee)}</td>
        <td class="center">${d.periode_precedente || '—'}</td>
        <td class="right">${fmtNum(d.valeur_precedente, 1)}</td>
        <td>${evoBadge(d.evolution_pts, d.evolution_pct)}</td>
      </tr>`;
      rowCount++;
    }
  }
  html += '</tbody></table>';

  if (rowCount === 0) {
    document.getElementById('dashboard-table-wrap').innerHTML = '<p class="placeholder">Aucun indice ne correspond au filtre sélectionné.</p>';
    return;
  }
  document.getElementById('dashboard-table-wrap').innerHTML = html;
}

document.getElementById('filter-bt').addEventListener('change', () => {
  if (dashboardData) renderDashboard(dashboardData);
});

// ------- EVALUATION -------
let periodesLoaded = false;

async function loadPeriodes() {
  const resp = await fetch('/api/periodes');
  const periodes = await resp.json();
  ['mois-eval', 'mois-ref'].forEach((id, i) => {
    const sel = document.getElementById(id);
    periodes.forEach(p => {
      const opt = document.createElement('option');
      opt.value = p;
      opt.textContent = p;
      sel.appendChild(opt);
    });
    // Defaults: eval = most recent, ref = second most recent
    if (periodes.length > i) sel.value = periodes[i];
  });
  periodesLoaded = true;
}

document.getElementById('btn-eval').addEventListener('click', async () => {
  const moisEval = document.getElementById('mois-eval').value;
  const moisRef = document.getElementById('mois-ref').value;
  if (!moisEval || !moisRef) {
    alert('Veuillez sélectionner les deux mois.');
    return;
  }
  const wrap = document.getElementById('eval-table-wrap');
  wrap.innerHTML = '<div class="loader">Calcul en cours…</div>';
  const resp = await fetch(`/api/evaluation?mois_eval=${moisEval}&mois_ref=${moisRef}`);
  const data = await resp.json();
  renderEvalTable(data, moisEval, moisRef);
});

function renderEvalTable(data, moisEval, moisRef) {
  const groups = [
    { key: 'Index', label: '📊 Index synthétiques' },
    { key: 'Commun', label: '🔗 Composantes communes' },
    { key: 'BT53', label: '🏗️ Composantes BT 53' },
    { key: 'BT49', label: '🔩 Composantes BT 49' },
  ];
  function getGroupKey(d) {
    if (d.type === 'Index') return 'Index';
    if (Array.isArray(d.bt) && d.bt.length >= 2) return 'Commun';
    if (Array.isArray(d.bt) && d.bt.includes('BT53')) return 'BT53';
    if (Array.isArray(d.bt) && d.bt.includes('BT49')) return 'BT49';
    return 'Commun';
  }

  let html = `<div style="margin-bottom:.75rem;font-size:.88rem;color:var(--gray-500)">
    Comparaison : <strong>${moisRef}</strong> → <strong>${moisEval}</strong>
  </div>
  <table>
    <thead><tr>
      <th>Indice</th>
      <th class="center">Catégorie</th>
      <th class="right">Valeur ${moisRef}</th>
      <th class="right">Valeur ${moisEval}</th>
      <th>Évolution (pts &amp; %)</th>
      <th class="center">Type ${moisEval}</th>
    </tr></thead><tbody>`;

  for (const g of groups) {
    const rows = data.filter(d => getGroupKey(d) === g.key);
    if (!rows.length) continue;
    html += `<tr class="row-group-header"><td colspan="6">${g.label}</td></tr>`;
    for (const d of rows) {
      const approxBadge = d.approx ? ' <span class="badge approx">APPROX</span>' : '';
      const na = !d.disponible;
      html += `<tr>
        <td><strong>${d.short}</strong>${approxBadge}<br><small style="color:var(--gray-500)">${d.label}</small></td>
        <td class="center">${categBadge(d.type, d.bt)}</td>
        <td class="right">${na ? '<span class="evo-na">—</span>' : fmtNum(d.valeur_ref, 1)}</td>
        <td class="right">${na ? '<span class="evo-na">—</span>' : fmtNum(d.valeur_eval, 1)}</td>
        <td>${evoBadge(d.evolution_pts, d.evolution_pct)}</td>
        <td class="center">${na ? '<span class="evo-na">—</span>' : typeBadge(d.type_eval)}</td>
      </tr>`;
    }
  }
  html += '</tbody></table>';
  document.getElementById('eval-table-wrap').innerHTML = html;
}

// ------- HISTORIQUE -------
let histoLoaded = false;
let histoChart = null;
const CHART_COLORS = [
  '#2563a8','#16a34a','#dc2626','#ea580c','#7c3aed',
  '#0891b2','#db2777','#65a30d','#c2410c','#4338ca',
  '#0d9488','#b45309','#be123c','#1d4ed8','#15803d'
];

async function loadHistoControls() {
  const resp = await fetch('/api/dashboard');
  const data = await resp.json();
  const container = document.getElementById('index-checkboxes');
  container.innerHTML = '';
  data.forEach(d => {
    const label = document.createElement('label');
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.value = d.id;
    cb.dataset.label = d.short;
    // Pre-check index synthétiques
    if (d.type === 'Index') cb.checked = true;
    const span = document.createElement('span');
    span.textContent = d.short;
    label.appendChild(cb);
    label.appendChild(span);
    container.appendChild(label);
  });
  histoLoaded = true;
}

document.getElementById('btn-plot').addEventListener('click', async () => {
  const checked = [...document.querySelectorAll('#index-checkboxes input:checked')];
  if (!checked.length) { alert('Sélectionnez au moins un indice.'); return; }

  const datasets = [];
  const allPeriodes = new Set();

  for (let i = 0; i < checked.length; i++) {
    const id = checked[i].value;
    const label = checked[i].dataset.label;
    const resp = await fetch(`/api/historique/${id}`);
    const data = await resp.json();
    data.records.forEach(r => allPeriodes.add(r.Période));
    datasets.push({ id, label, records: data.records });
  }

  const periodes = [...allPeriodes].sort();
  const chartDatasets = datasets.map((ds, i) => {
    const map = {};
    ds.records.forEach(r => { map[r.Période] = r.Valeur; });
    return {
      label: ds.label,
      data: periodes.map(p => map[p] ?? null),
      borderColor: CHART_COLORS[i % CHART_COLORS.length],
      backgroundColor: CHART_COLORS[i % CHART_COLORS.length] + '22',
      tension: 0.3,
      pointRadius: periodes.length > 60 ? 0 : 3,
      pointHoverRadius: 5,
      borderWidth: 2,
      spanGaps: true,
    };
  });

  if (histoChart) histoChart.destroy();
  const ctx = document.getElementById('histoChart').getContext('2d');
  histoChart = new Chart(ctx, {
    type: 'line',
    data: { labels: periodes, datasets: chartDatasets },
    options: {
      responsive: true,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { position: 'top', labels: { font: { size: 12 }, boxWidth: 16 } },
        tooltip: {
          callbacks: {
            label: ctx => `${ctx.dataset.label}: ${ctx.parsed.y !== null ? ctx.parsed.y.toFixed(1) : '—'}`
          }
        }
      },
      scales: {
        x: {
          ticks: {
            maxTicksLimit: 24,
            maxRotation: 45,
            font: { size: 11 }
          },
          grid: { color: '#e2e8f0' }
        },
        y: {
          grid: { color: '#e2e8f0' },
          ticks: { font: { size: 11 } }
        }
      }
    }
  });

  // Also render a summary table
  let tableHtml = `<div class="table-wrap" style="margin-top:1rem">
    <table><thead><tr><th>Période</th>`;
  datasets.forEach(ds => { tableHtml += `<th class="right">${ds.label}</th>`; });
  tableHtml += `</tr></thead><tbody>`;
  [...periodes].reverse().forEach(p => {
    tableHtml += `<tr><td>${p}</td>`;
    datasets.forEach(ds => {
      const map = {};
      ds.records.forEach(r => { map[r.Période] = r.Valeur; });
      const v = map[p];
      tableHtml += `<td class="right">${v !== undefined ? fmtNum(v, 1) : '—'}</td>`;
    });
    tableHtml += '</tr>';
  });
  tableHtml += '</tbody></table></div>';
  const wrap = document.getElementById('histo-table-wrap');
  wrap.innerHTML = tableHtml;
  wrap.classList.remove('hidden');
});

// ------- REFRESH INSEE -------
document.getElementById('btn-refresh').addEventListener('click', async () => {
  const btn = document.getElementById('btn-refresh');
  const label = btn.querySelector('.refresh-label');
  btn.disabled = true;
  btn.classList.add('loading');
  label.textContent = 'Mise à jour…';

  try {
    const resp = await fetch('/api/refresh', { method: 'POST' });
    const result = await resp.json();
    if (result.success) {
      const errCount = result.errors ? result.errors.length : 0;
      label.textContent = errCount > 0
        ? `✓ ${result.updated} OK, ${errCount} erreur(s)`
        : `✓ ${result.updated} séries mises à jour`;
      // Rechargement complet des données
      await loadDashboard();
      periodesLoaded = false;
      histoLoaded = false;
    } else {
      label.textContent = '✗ ' + (result.error || 'Erreur');
    }
  } catch {
    label.textContent = '✗ Erreur réseau';
  } finally {
    btn.classList.remove('loading');
    btn.disabled = false;
    setTimeout(() => { label.textContent = 'Rafraîchir'; }, 4000);
  }
});

// ------- INIT -------
loadDashboard();
