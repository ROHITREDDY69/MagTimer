/**
 * MagTimer Analytics Logic — v2.1.0
 * Fixes:
 *   - Bug 4: removed duplicate formatTime / isBest function definitions
 *   - Bug 6: fixed edit-modal ID mismatches (edit-cancel → close, penalty-none-btn → edit-penalty-none, etc.)
 *   - Bug 8: replaced Math.min(...array) with safeMin() to avoid call-stack overflow on 100k+ solves
 *   - Bug 9: findBestAo is only called on analytics open, with a loading indicator
 *   - XSS: all user data escaped before innerHTML injection
 *   - Pagination: analytics table shows 50 rows per page with Prev/Next controls
 *   - IndexedDB: uses JrDB for all data access
 */

'use strict';

// ─── Utilities ────────────────────────────────────────────────────────────────
// Lazy getters — JrDB may not be ready at module parse time (app.js async init)
const escHtml = (...a) => (window.JrDB ? window.JrDB.escapeHtml : s => String(s))(...a);
const safeMin = (...a) => (window.JrDB ? window.JrDB.safeMin    : arr => Math.min(...arr))(...a);
// i18n helper for analytics (lazy, called at render time)
const t = (key, ...args) => {
    let s = (window.getI18n ? window.getI18n(key) : null) || key;
    args.forEach((v, i) => { s = s.replace(`{${i}}`, v); });
    return s;
};

// ─── Module state ─────────────────────────────────────────────────────────────
let chartInstances = { distribution: null, trend: null, ao: null };
let analyticsCurrentPage = 0;
const PAGE_SIZE = 50;

// ─── Main entry point ─────────────────────────────────────────────────────────
async function initAnalytics() {
    const container  = document.getElementById('analytics-container');
    if (!container) return;

    const dashboard  = document.getElementById('analytics-dashboard');
    const emptyState = document.getElementById('analytics-empty-state');

    // Check if there is any data at all
    let totalCount = 0;
    try {
        totalCount = window.JrDB ? await window.JrDB.getCount()
                                 : JSON.parse(localStorage.getItem('MagTimer_solves') || '[]').length;
    } catch { totalCount = 0; }

    if (totalCount === 0) {
        if (dashboard)  dashboard.classList.add('hidden');
        if (emptyState) emptyState.classList.remove('hidden');
        return;
    }
    if (dashboard)  dashboard.classList.remove('hidden');
    if (emptyState) emptyState.classList.add('hidden');

    // Ensure pagination controls exist in the DOM
    ensurePaginationControls();

    // Show loading for stats (may be slow with 100k+ rows)
    showStatsLoading(true);

    // Always read fresh from JrDB — don't rely on MagTimer_solves_live which may be
    // empty if app.js async init hasn't finished yet (race condition on first open).
    let recent = [];
    if (window.JrDB) {
        recent = await window.JrDB.getRecentSolves(200);
    } else {
        try { recent = JSON.parse(localStorage.getItem('MagTimer_solves') || '[]'); } catch {}
    }
    // Also keep the live cache updated for subsequent calls
    if (recent.length) window.MagTimer_solves_live = recent;

    renderStats(recent, totalCount);
    renderCharts(recent);
    showStatsLoading(false);

    // Render first page of the table
    analyticsCurrentPage = 0;
    await renderTable(0);

    setupEditModal();

    // For truly global best Ao stats we need all solves — do this async after initial render
    if (totalCount > 200 && window.JrDB) {
        setTimeout(async () => {
            try {
                const all = await window.JrDB.getAllSolves();
                renderGlobalBestAo(all);
            } catch {}
        }, 50);
    }
}
window.initAnalytics = initAnalytics;

// ─── Stats ────────────────────────────────────────────────────────────────────
function renderStats(recent, totalCount) {
    const validTimes = recent.filter(s => s.penalty !== 'DNF').map(s => {
        const t = parseFloat(s.time);
        return s.penalty === '+2' ? t + 2 : t;
    }).filter(t => !isNaN(t));

    // FIX Bug 8: safeMin instead of Math.min(...)
    const best = validTimes.length > 0 ? safeMin(validTimes) : null;
    const mean = validTimes.length > 0 ? validTimes.reduce((a,b) => a+b, 0) / validTimes.length : null;

    // Standard deviation
    let sd = null;
    if (mean !== null && validTimes.length > 1) {
        const variance = validTimes.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / validTimes.length;
        sd = Math.sqrt(variance);
    }

    const fmt = v => v != null ? v.toFixed(2) + 's' : '-';
    setText('analytics-total',   totalCount);
    setText('analytics-best',    best != null ? best.toFixed(2) + 's' : '-');
    setText('analytics-sd',      sd   != null ? sd.toFixed(2)   + 's' : '-');

    // Ao calculations (from recent 200)
    const ao5   = calcAoN(recent, 5);
    const ao12  = calcAoN(recent, 12);
    const ao100 = calcAoN(recent, 100);

    // FIX Bug 4: removed second definitions of formatTime / isBest that were overwriting these
    setText('analytics-current-ao5',    fmtAo(ao5));
    setText('analytics-current-ao12',   fmtAo(ao12));
    setText('analytics-current-ao100-top', fmtAo(ao100));

    // Best Ao from recent 200 (will be updated globally if >200 solves)
    setText('analytics-best-ao5',  fmtAo(calcBestAo(recent, 5)));
    setText('analytics-best-ao12', fmtAo(calcBestAo(recent, 12)));
    setText('analytics-best-ao50', fmtAo(calcBestAo(recent, 50)));
}

function renderGlobalBestAo(allSolves) {
    setText('analytics-best-ao5',  fmtAo(calcBestAo(allSolves, 5)));
    setText('analytics-best-ao12', fmtAo(calcBestAo(allSolves, 12)));
    setText('analytics-best-ao50', fmtAo(calcBestAo(allSolves, 50)));
}

function showStatsLoading(loading) {
    const ids = ['analytics-best-ao5','analytics-best-ao12','analytics-best-ao50'];
    ids.forEach(id => { const el = document.getElementById(id); if (el && loading) el.textContent = '…'; });
}

// ─── Charts ───────────────────────────────────────────────────────────────────
function renderCharts(solves) {
    const isDark     = document.documentElement.classList.contains('dark');
    const gridColor  = isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)';
    const textColor  = isDark ? '#94a3b8' : '#64748b';
    Chart.defaults.font.family = "'Inter','Noto Sans',sans-serif";
    Chart.defaults.color = textColor;

    destroyCharts();

    const validTimes = solves.filter(s => s.penalty !== 'DNF').map(s => {
        const t = parseFloat(s.time);
        return s.penalty === '+2' ? t + 2 : t;
    }).filter(t => !isNaN(t));

    // ── Distribution Chart ──
    if (validTimes.length > 0) {
        const minT = Math.floor(safeMin(validTimes));
        const maxT = Math.ceil(validTimes.reduce((a,b) => a>b?a:b, 0));
        const range = maxT - minT;
        const step  = range > 60 ? 5 : range > 30 ? 3 : range > 15 ? 2 : 1;
        const buckets = {};
        validTimes.forEach(t => { const b = Math.floor(t/step)*step; buckets[b] = (buckets[b]||0)+1; });
        const labels = Object.keys(buckets).sort((a,b) => Number(a)-Number(b));
        chartInstances.distribution = new Chart(document.getElementById('distribution-chart'), {
            type: 'bar',
            data: { labels: labels.map(l=>l+'s'), datasets: [{ label: t('chart_count'), data: labels.map(l=>buckets[l]), backgroundColor:'rgba(19,127,236,0.8)', borderColor:'rgba(19,127,236,1)', borderWidth:1, borderRadius:6, barThickness:'flex', maxBarThickness:40 }] },
            options: { animation:false, responsive:true, maintainAspectRatio:false, plugins:{ legend:{display:false} }, scales:{ y:{ beginAtZero:true, grid:{color:gridColor}, ticks:{stepSize:1} }, x:{ grid:{display:false} } } }
        });
    }

    // ── Progress Chart (downsampled to ≤500 pts) ──
    const chrono    = [...solves].reverse();
    const total     = chrono.length;
    const ds        = Math.ceil(total / 500);
    const progData  = [], progLabels = [];
    for (let i = 0; i < total; i += ds) {
        const chunk  = chrono.slice(i, Math.min(i+ds, total));
        const valid  = chunk.filter(s => s.penalty !== 'DNF');
        progData.push(valid.length ? (valid.reduce((a,b) => {
            const t = parseFloat(b.time);
            return a + (b.penalty==='+2'? t+2 : t);
        }, 0) / valid.length) : null);
        progLabels.push(i+1);
    }
    chartInstances.trend = new Chart(document.getElementById('progress-chart'), {
        type: 'line',
        data: { labels: progLabels, datasets: [{ label:t('chart_time'), data:progData, borderColor:'#22c55e', backgroundColor:'rgba(34,197,94,0.1)', tension:0.2, fill:true, pointRadius:ds>1?0:2, pointHoverRadius:6, borderWidth:1.5 }] },
        options: { animation:false, responsive:true, maintainAspectRatio:false, interaction:{mode:'index',intersect:false}, plugins:{ legend:{display:false}, tooltip:{callbacks:{label:c=>`${t('chart_time')}: ${c.parsed.y?.toFixed(2)}`}} }, scales:{ y:{grid:{color:gridColor}}, x:{grid:{display:false}, title:{display:true,text:'#'}} } }
    });

    // ── Ao Trend Chart ──
    const ao5Data=[], ao12Data=[], aoLabels=[];
    const cds = Math.ceil(total / 500);
    for (let i = 0; i < total; i += cds) {
        ao5Data.push( i>=4  ? fmtAoNum(calcAoN(chrono.slice(Math.max(0,i-4), i+1), 5))  : null);
        ao12Data.push(i>=11 ? fmtAoNum(calcAoN(chrono.slice(Math.max(0,i-11),i+1), 12)) : null);
        aoLabels.push(i+1);
    }
    chartInstances.ao = new Chart(document.getElementById('ao-trend-chart'), {
        type: 'line',
        data: { labels: aoLabels, datasets: [
            { label:'Ao5',  data:ao5Data,  borderColor:'#137fec', backgroundColor:'rgba(19,127,236,0.1)', tension:0.2, fill:false, pointRadius:cds>1?0:1, borderWidth:1.5 },
            { label:'Ao12', data:ao12Data, borderColor:'#a855f7', backgroundColor:'rgba(168,85,247,0.1)', tension:0.2, fill:false, pointRadius:cds>1?0:1, borderWidth:1.5 }
        ]},
        options: { animation:false, responsive:true, maintainAspectRatio:false, interaction:{mode:'index',intersect:false}, plugins:{legend:{position:'top'}}, scales:{ y:{grid:{color:gridColor}}, x:{grid:{display:false},title:{display:true,text:'# 次'}} } }
    });
}

function destroyCharts() {
    ['distribution','trend','ao'].forEach(k => { if (chartInstances[k]) { chartInstances[k].destroy(); chartInstances[k] = null; } });
}

// ─── Paginated Table ──────────────────────────────────────────────────────────
async function renderTable(page) {
    const tableBody = document.getElementById('analytics-table');
    if (!tableBody) return;

    tableBody.innerHTML = `<tr><td colspan="5" class="px-4 py-6 text-center text-slate-400"><span class="inline-block animate-spin mr-2">⏳</span>${escHtml(t('table_loading'))}</td></tr>`;

    let pageSolves, totalCount;
    try {
        if (window.JrDB) {
            [pageSolves, totalCount] = await Promise.all([
                window.JrDB.getSolvesPage(page, PAGE_SIZE),
                window.JrDB.getCount()
            ]);
        } else {
            const all = JSON.parse(localStorage.getItem('MagTimer_solves') || '[]');
            totalCount = all.length;
            pageSolves = all.slice(page * PAGE_SIZE, (page+1) * PAGE_SIZE);
        }
    } catch { pageSolves = []; totalCount = 0; }

    updatePaginationControls(page, Math.ceil(totalCount / PAGE_SIZE), totalCount);

    if (!pageSolves.length) {
        tableBody.innerHTML = `<tr><td colspan="5" class="px-4 py-6 text-center text-slate-400">${escHtml(t('no_table_solves'))}</td></tr>`;
        return;
    }

    tableBody.innerHTML = pageSolves.map((s, i) => {
        const globalNum = totalCount - (page * PAGE_SIZE) - i;
        const isPlus2   = s.penalty === '+2';
        const isDNF     = s.penalty === 'DNF';
        const rawTime   = parseFloat(s.time);
        const dispTime  = isDNF  ? 'DNF'
                        : isPlus2 ? (rawTime + 2).toFixed(2) + '+'
                        : (!isNaN(rawTime) ? rawTime.toFixed(2) : '-');

        const dateStr = (() => { try { return new Date(s.date).toLocaleDateString(); } catch { return '-'; } })();
        // FIX Bug 1: escapeHtml before innerHTML insertion
        const scrSafe  = escHtml(s.scramble || '');
        const scrPrev  = escHtml((s.scramble || '').slice(0, 20));
        const solveId  = s.id != null ? s.id : `idx_${i}`;

        return `
            <tr class="border-b border-slate-100 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                <td class="px-4 py-3 text-slate-400 font-mono text-xs w-12 text-center">${globalNum}</td>
                <td class="px-4 py-3 w-28">
                    <span class="font-mono font-bold text-lg ${isDNF ? 'text-slate-400 dark:text-slate-500' : 'text-slate-900 dark:text-white'}">${escHtml(dispTime)}</span>
                    ${isPlus2 ? '<span class="text-xs text-amber-500 ml-1">+2</span>' : ''}
                    ${isDNF   ? '<span class="text-xs text-red-400 ml-1">DNF</span>' : ''}
                </td>
                <td class="px-4 py-3 text-slate-500 text-xs font-mono max-w-[180px] truncate">
                    <button class="scramble-view-btn text-left w-full hover:text-primary transition-colors cursor-pointer truncate"
                        data-scramble="${scrSafe}" title="點擊查看完整打亂">
                        ${scrPrev || '-'}
                    </button>
                </td>
                <td class="px-4 py-3 text-right text-slate-400 text-xs hidden sm:table-cell whitespace-nowrap">${escHtml(dateStr)}</td>
                <td class="px-4 py-3 text-right">
                    <div class="flex items-center justify-end gap-1">
                        <button data-id="${solveId}" data-penalty="+2"
                            class="penalty-btn px-2 py-0.5 rounded text-xs font-bold transition-colors ${isPlus2?'bg-primary text-white':'bg-slate-200 dark:bg-slate-800 text-slate-500 hover:bg-slate-300'}">+2</button>
                        <button data-id="${solveId}" data-penalty="DNF"
                            class="penalty-btn px-2 py-0.5 rounded text-xs font-bold transition-colors ${isDNF?'bg-slate-500 text-white':'bg-slate-200 dark:bg-slate-800 text-slate-500 hover:bg-slate-300'}">DNF</button>
                        <button data-id="${solveId}"
                            class="delete-btn p-1 rounded text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors" title="刪除">
                            <span class="material-symbols-outlined text-[16px]">close</span>
                        </button>
                    </div>
                </td>
            </tr>`;
    }).join('');

    // Attach event listeners (event delegation safer than inline onclick)
    tableBody.querySelectorAll('.scramble-view-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const scr = btn.getAttribute('data-scramble') || '';
            if (window.showScrambleFromHistory) window.showScrambleFromHistory(scr);
        });
    });

    tableBody.querySelectorAll('.penalty-btn').forEach(btn => {
        btn.addEventListener('click', () => togglePenalty(btn.getAttribute('data-id'), btn.getAttribute('data-penalty')));
    });

    tableBody.querySelectorAll('.delete-btn').forEach(btn => {
        btn.addEventListener('click', () => deleteSolve(btn.getAttribute('data-id')));
    });
}

// ─── Pagination Controls ──────────────────────────────────────────────────────
function ensurePaginationControls() {
    // Always rebuild so language changes are reflected in button text
    const existing = document.getElementById('analytics-pagination');
    if (existing) existing.remove();
    const tableSection = document.querySelector('#analytics-table')?.closest('.bg-white');
    if (!tableSection) return;
    const div = document.createElement('div');
    div.id = 'analytics-pagination';
    div.className = 'flex items-center justify-between px-4 py-3 border-t border-slate-100 dark:border-slate-700 mt-2';
    div.innerHTML = `
        <span id="analytics-page-info" class="text-xs text-slate-400 font-medium"></span>
        <div class="flex gap-2">
            <button id="analytics-prev" class="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 text-xs font-bold hover:bg-slate-200 dark:hover:bg-slate-600 disabled:opacity-40 disabled:cursor-not-allowed transition-colors">${escHtml(t('prev_page'))}</button>
            <button id="analytics-next" class="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 text-xs font-bold hover:bg-slate-200 dark:hover:bg-slate-600 disabled:opacity-40 disabled:cursor-not-allowed transition-colors">${escHtml(t('next_page'))}</button>
        </div>`;
    tableSection.appendChild(div);

    document.getElementById('analytics-prev')?.addEventListener('click', async () => {
        if (analyticsCurrentPage > 0) { analyticsCurrentPage--; await renderTable(analyticsCurrentPage); }
    });
    document.getElementById('analytics-next')?.addEventListener('click', async () => {
        analyticsCurrentPage++; await renderTable(analyticsCurrentPage);
    });
}

function updatePaginationControls(page, totalPages, totalCount) {
    const info = document.getElementById('analytics-page-info');
    const prev = document.getElementById('analytics-prev');
    const next = document.getElementById('analytics-next');
    if (info) info.textContent = t('page_of', page+1, totalPages, totalCount);
    if (prev) prev.disabled = (page === 0);
    if (next) next.disabled = (page >= totalPages - 1);
}

// ─── Penalty / Delete (from analytics table) ──────────────────────────────────
async function togglePenalty(id, type) {
    try {
        const numId = typeof id === 'number' ? id : parseInt(id, 10);
        const solve  = await window.JrDB.getSolveById(numId);
        const newPenalty = solve && solve.penalty === type ? 0 : type;
        await window.JrDB.updateSolveById(numId, { penalty: newPenalty });
        window.dispatchEvent(new Event('solvesUpdated'));
        await renderTable(analyticsCurrentPage);
    } catch (e) { console.error('[Analytics] togglePenalty failed', e); }
}

async function deleteSolve(id) {
    try {
        const numId = typeof id === 'number' ? id : parseInt(id, 10);
        await window.JrDB.deleteSolveById(numId);
        window.dispatchEvent(new Event('solvesUpdated'));
        // If deleting from last item on page, go to previous page
        const totalCount = await window.JrDB.getCount();
        const totalPages = Math.ceil(totalCount / PAGE_SIZE);
        if (analyticsCurrentPage >= totalPages && analyticsCurrentPage > 0) analyticsCurrentPage--;
        await renderTable(analyticsCurrentPage);
        // Refresh stats
        const recent = await window.JrDB.getRecentSolves(200);
        renderStats(recent, totalCount);
    } catch (e) { console.error('[Analytics] deleteSolve failed', e); }
}

// ─── Edit Modal ───────────────────────────────────────────────────────────────
// FIX Bug 6: correct IDs from index.html (edit-penalty-none, edit-penalty-2, edit-penalty-dnf, save-edit-btn)
function setupEditModal() {
    const modal    = document.getElementById('edit-modal');
    const noneBtn  = document.getElementById('edit-penalty-none');
    const plus2Btn = document.getElementById('edit-penalty-2');
    const dnfBtn   = document.getElementById('edit-penalty-dnf');
    const saveBtn  = document.getElementById('save-edit-btn');
    const delBtn   = document.getElementById('delete-solve-btn');
    const commentEl= document.getElementById('edit-comment');

    if (!modal) return;

    let editingId      = null;
    let currentPenalty = 0;

    function highlight() {
        [noneBtn, plus2Btn, dnfBtn].forEach(b => { if(b) b.classList.remove('bg-primary','text-white'); });
        const active = currentPenalty === '+2' ? plus2Btn : currentPenalty === 'DNF' ? dnfBtn : noneBtn;
        if (active) active.classList.add('bg-primary','text-white');
    }
    noneBtn?.addEventListener( 'click', () => { currentPenalty = 0;     highlight(); });
    plus2Btn?.addEventListener('click', () => { currentPenalty = '+2';  highlight(); });
    dnfBtn?.addEventListener(  'click', () => { currentPenalty = 'DNF'; highlight(); });

    saveBtn?.addEventListener('click', async () => {
        if (editingId == null) return;
        try {
            if (window.JrDB) await window.JrDB.updateSolveById(editingId, { penalty: currentPenalty, comment: commentEl?.value || '' });
            window.dispatchEvent(new Event('solvesUpdated'));
            await renderTable(analyticsCurrentPage);
        } catch {}
        modal.classList.add('hidden'); modal.classList.remove('flex');
    });

    delBtn?.addEventListener('click', async () => {
        if (editingId == null) return;
        await deleteSolve(String(editingId));
        modal.classList.add('hidden'); modal.classList.remove('flex');
    });
}

// ─── Ao Calculation Helpers ───────────────────────────────────────────────────
function calcAoN(solvesArr, n) {
    if (!solvesArr || solvesArr.length < n) return null;
    const slice    = solvesArr.slice(0, n);
    const dnfCount = slice.filter(s => s.penalty === 'DNF').length;
    if (dnfCount > 1) return 'DNF';
    const nums    = slice.map(s => {
        if (s.penalty === 'DNF') return Infinity;
        const t = parseFloat(s.time);
        return s.penalty === '+2' ? t + 2 : t;
    }).sort((a,b) => a-b);
    const trimmed = nums.slice(1, n-1);
    if (!trimmed.length) return null;
    return trimmed.reduce((a,b)=>a+b,0) / trimmed.length;
}

function calcBestAo(solvesArr, n) {
    if (!solvesArr || solvesArr.length < n) return null;
    let best = Infinity;
    for (let i = 0; i <= solvesArr.length - n; i++) {
        const w        = solvesArr.slice(i, i+n);
        const dnfCount = w.filter(s => s.penalty === 'DNF').length;
        if (dnfCount > 1) continue;
        const nums    = w.map(s => {
            if (s.penalty === 'DNF') return Infinity;
            const t = parseFloat(s.time);
            return s.penalty === '+2' ? t + 2 : t;
        }).sort((a,b)=>a-b);
        const trimmed = nums.slice(1, n-1);
        const avg     = trimmed.reduce((a,b)=>a+b,0) / trimmed.length;
        if (isFinite(avg) && avg < best) best = avg;
    }
    return best === Infinity ? null : best;
}

// ─── Display Formatters ────────────────────────────────────────────────────────
// FIX Bug 4: only ONE definition of each formatting function
function fmtAo(v) {
    if (v === null || v === undefined) return '-';
    if (v === 'DNF') return 'DNF';
    return typeof v === 'number' ? v.toFixed(2) : v;
}

function fmtAoNum(v) {
    if (v === null || v === 'DNF' || !isFinite(v)) return null;
    return v;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function setText(id, val) {
    const el = document.getElementById(id);
    if (el) el.textContent = val != null ? val : '-';
}

// ─── Listen for external updates ─────────────────────────────────────────────
let _internalUpdate = false;
window.addEventListener('solvesUpdated', async () => {
    if (_internalUpdate) return;
    const modal = document.getElementById('analytics-modal');
    if (modal && !modal.classList.contains('hidden')) {
        await initAnalytics();
    }
});

// Init on page load (in case modal is open on refresh)
document.addEventListener('DOMContentLoaded', () => {
    const modal = document.getElementById('analytics-modal');
    if (modal && !modal.classList.contains('hidden')) initAnalytics();
});
