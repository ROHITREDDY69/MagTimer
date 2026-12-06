/**
 * MagTimer Puzzle Visualization
 * Supports all WCA puzzle types with appropriate visualizations
 */

class PuzzleVisualizer {
    constructor(containerId) {
        this.container = document.getElementById(containerId);
        this.currentEvent = '333';
    }

    setEvent(event) {
        this.currentEvent = event;
    }

    // Generate visualization HTML based on event type
    render(event) {
        if (!this.container) return;

        const code = (event || this.currentEvent).toLowerCase();

        // Determine puzzle type
        if (code === '333bf' || code === '333mbf' || code === '333oh' || code === '333fm') {
            // 3x3 BLD, OH, FMC use 3x3 visualization
            this.renderNxN(3);
        } else if (code === '222') {
            this.renderNxN(2);
        } else if (code === '333' || code === '333mbf') {
            this.renderNxN(3);
        } else if (code === '444' || code === '444bf') {
            this.renderNxN(4);
        } else if (code === '555' || code === '555bf') {
            this.renderNxN(5);
        } else if (code === '666') {
            this.renderNxN(6);
        } else if (code === '777') {
            this.renderNxN(7);
        } else if (code === 'pyram') {
            this.renderPyraminx();
        } else if (code === 'minx') {
            this.renderMegaminx();
        } else if (code === 'skewb') {
            this.renderSkewb();
        } else if (code === 'sq1') {
            this.renderSquare1();
        } else if (code === 'clock') {
            this.renderClock();
        } else {
            this.renderNxN(3); // Default to 3x3
        }
    }

    // NxN Cube Visualization (2x2 through 7x7) - CSS Grid Layout
    renderNxN(n) {
        // Balanced face sizes for good visibility
        const cellSize = Math.max(8, Math.floor(36 / n));
        const faceSize = cellSize * n + (n - 1) * 1 + 2; // cells + gaps + padding
        const gap = 1;

        const colors = {
            U: 'c-w', R: 'c-r', F: 'c-g', D: 'c-y', L: 'c-o', B: 'c-b'
        };

        const createFace = (faceId, colorClass) => {
            let cells = '';
            for (let i = 0; i < n * n; i++) {
                cells += `<div class="cube-sticker ${colorClass}" data-index="${i}"></div>`;
            }
            return `<div class="cube-face" data-face="${faceId}" style="width:${faceSize}px;height:${faceSize}px;display:grid;grid-template-columns:repeat(${n},1fr);gap:1px;padding:0;">${cells}</div>`;
        };

        // Total size: 4 faces wide (LFRB row), 3 faces tall
        const totalWidth = faceSize * 4 + gap * 3;
        const totalHeight = faceSize * 3 + gap * 2;

        // Reset container styles - no background on empty cells
        this.container.style.width = 'auto';
        this.container.style.height = 'auto';
        this.container.style.display = 'grid';
        this.container.style.gridTemplateColumns = `repeat(4, ${faceSize}px)`;
        this.container.style.gridTemplateRows = `repeat(3, ${faceSize}px)`;
        this.container.style.gap = gap + 'px';
        this.container.style.background = 'transparent';

        // Create the net layout using CSS Grid positioning
        // Row 0: empty, U, empty, empty
        // Row 1: L, F, R, B
        // Row 2: empty, D, empty, empty
        this.container.innerHTML = `
            <div style="grid-column:2;grid-row:1;">${createFace('U', colors.U)}</div>
            <div style="grid-column:1;grid-row:2;">${createFace('L', colors.L)}</div>
            <div style="grid-column:2;grid-row:2;">${createFace('F', colors.F)}</div>
            <div style="grid-column:3;grid-row:2;">${createFace('R', colors.R)}</div>
            <div style="grid-column:4;grid-row:2;">${createFace('B', colors.B)}</div>
            <div style="grid-column:2;grid-row:3;">${createFace('D', colors.D)}</div>
        `;
    }

    // Pyraminx Visualization - Compact
    renderPyraminx() {
        this.container.style.width = 'auto';
        this.container.style.height = 'auto';
        this.container.style.display = 'flex';

        this.container.innerHTML = `
            <div style="display:flex;gap:4px;align-items:flex-end;">
                <div class="pyra-face" data-face="F">
                    <svg viewBox="0 0 40 35" width="40" height="35">
                        <polygon points="20,0 40,35 0,35" fill="#22c55e" stroke="#1e293b" stroke-width="2"/>
                    </svg>
                </div>
                <div class="pyra-face" data-face="L">
                    <svg viewBox="0 0 40 35" width="40" height="35">
                        <polygon points="20,0 40,35 0,35" fill="#3b82f6" stroke="#1e293b" stroke-width="2"/>
                    </svg>
                </div>
                <div class="pyra-face" data-face="R">
                    <svg viewBox="0 0 40 35" width="40" height="35">
                        <polygon points="20,0 40,35 0,35" fill="#ef4444" stroke="#1e293b" stroke-width="2"/>
                    </svg>
                </div>
                <div class="pyra-face" data-face="B">
                    <svg viewBox="0 0 40 35" width="40" height="35">
                        <polygon points="20,0 40,35 0,35" fill="#fbbf24" stroke="#1e293b" stroke-width="2"/>
                    </svg>
                </div>
            </div>
        `;
    }

    // Megaminx Visualization - Compact (simplified - shows 4 faces)
    renderMegaminx() {
        this.container.style.width = 'auto';
        this.container.style.height = 'auto';
        this.container.style.display = 'flex';

        this.container.innerHTML = `
            <div style="display:flex;gap:4px;align-items:center;">
                <div class="minx-face">
                    <svg viewBox="0 0 40 38" width="40" height="38">
                        <polygon points="20,0 38,12 31,35 9,35 2,12" fill="#ffffff" stroke="#1e293b" stroke-width="2"/>
                    </svg>
                </div>
                <div class="minx-face">
                    <svg viewBox="0 0 40 38" width="40" height="38">
                        <polygon points="20,0 38,12 31,35 9,35 2,12" fill="#22c55e" stroke="#1e293b" stroke-width="2"/>
                    </svg>
                </div>
                <div class="minx-face">
                    <svg viewBox="0 0 40 38" width="40" height="38">
                        <polygon points="20,0 38,12 31,35 9,35 2,12" fill="#ef4444" stroke="#1e293b" stroke-width="2"/>
                    </svg>
                </div>
                <div class="minx-face">
                    <svg viewBox="0 0 40 38" width="40" height="38">
                        <polygon points="20,0 38,12 31,35 9,35 2,12" fill="#3b82f6" stroke="#1e293b" stroke-width="2"/>
                    </svg>
                </div>
            </div>
        `;
    }

    // Skewb Visualization - CSS Grid Layout (same as NxN)
    renderSkewb() {
        const faceSize = 28;
        const gap = 1;

        const createFace = (faceId, bgColor) => {
            return `<div class="skewb-face" data-face="${faceId}" style="width:${faceSize}px;height:${faceSize}px;background:${bgColor};border:2px solid #1e293b;border-radius:3px;"></div>`;
        };

        const totalWidth = faceSize * 4 + gap * 3;
        const totalHeight = faceSize * 3 + gap * 2;

        this.container.style.width = totalWidth + 'px';
        this.container.style.height = totalHeight + 'px';
        this.container.style.display = 'grid';
        this.container.style.gridTemplateColumns = `repeat(4, ${faceSize}px)`;
        this.container.style.gridTemplateRows = `repeat(3, ${faceSize}px)`;
        this.container.style.gap = gap + 'px';

        this.container.innerHTML = `
            <div style="grid-column:2;grid-row:1;">${createFace('U', '#ffffff')}</div>
            <div style="grid-column:1;grid-row:2;">${createFace('L', '#f97316')}</div>
            <div style="grid-column:2;grid-row:2;">${createFace('F', '#22c55e')}</div>
            <div style="grid-column:3;grid-row:2;">${createFace('R', '#ef4444')}</div>
            <div style="grid-column:4;grid-row:2;">${createFace('B', '#3b82f6')}</div>
            <div style="grid-column:2;grid-row:3;">${createFace('D', '#fbbf24')}</div>
        `;
    }

    // Square-1 Visualization - Compact
    renderSquare1() {
        this.container.style.width = 'auto';
        this.container.style.height = 'auto';
        this.container.style.display = 'flex';

        this.container.innerHTML = `
            <div style="display:flex;gap:6px;align-items:center;">
                <div style="display:flex;flex-direction:column;gap:2px;">
                    <div style="width:40px;height:18px;background:linear-gradient(90deg,#fbbf24 50%,#ef4444 50%);border:2px solid #1e293b;border-radius:3px;"></div>
                    <div style="width:40px;height:8px;background:#1e293b;border-radius:2px;"></div>
                    <div style="width:40px;height:18px;background:linear-gradient(90deg,#22c55e 50%,#f97316 50%);border:2px solid #1e293b;border-radius:3px;"></div>
                </div>
            </div>
        `;
    }

    // Clock Visualization - Compact
    renderClock() {
        this.container.style.width = 'auto';
        this.container.style.height = 'auto';
        this.container.style.display = 'flex';

        const createClockFace = (side) => {
            let clocks = '';
            for (let i = 0; i < 9; i++) {
                clocks += `<div style="width:10px;height:10px;background:#1e40af;border-radius:50%;border:1px solid #1e293b;"></div>`;
            }
            return `<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:1px;padding:3px;background:#3b82f6;border-radius:4px;">${clocks}</div>`;
        };

        this.container.innerHTML = `
            <div style="display:flex;gap:6px;align-items:center;">
                ${createClockFace('front')}
                ${createClockFace('back')}
            </div>
        `;
    }
    // Update visualization with new state
    updateState(state) {
        if (!this.container || !state) return;

        // Handle NxN updates (array of faces)
        if (Array.isArray(state) && state.length === 6) {
            const faceMap = { 0: 'U', 1: 'R', 2: 'F', 3: 'D', 4: 'L', 5: 'B' };

            state.forEach((faceColors, faceIdx) => {
                const faceName = faceMap[faceIdx];
                const faceEl = this.container.querySelector(`[data-face="${faceName}"]`);
                if (!faceEl) return;

                const stickers = faceEl.querySelectorAll('.cube-sticker');
                faceColors.forEach((colorClass, i) => {
                    if (stickers[i]) {
                        // Remove existing color classes
                        stickers[i].className = stickers[i].className.replace(/c-[wrygob]/g, '').trim();
                        // Add new color class
                        stickers[i].classList.add(colorClass);
                    }
                });
            });
        }
    }
}

window.PuzzleVisualizer = PuzzleVisualizer;
