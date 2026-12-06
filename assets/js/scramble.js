/**
 * MagTimer Scramble Generator
 * Supports all WCA Events with official notation standards
 */
const Scramble = {
    // Current Event State
    currentEvent: '333',

    // Main Generate Function
    generate(event) {
        this.currentEvent = event || this.currentEvent;
        // Normalize event code
        const code = this.currentEvent.toLowerCase();

        if (code === '333fm') {
            // FMC scramble uses R' U' F prefix/suffix without cancellations
            let middleScramble, oriented, moves;
            do {
                middleScramble = this.generateRandomMoves(['R', 'L', 'U', 'D', 'F', 'B'], 20, ["'", '2']);
                oriented = this.applyOrientation(middleScramble);
                moves = oriented.split(' ');
            } while (moves[0].startsWith('F') || moves[moves.length - 1].startsWith('R'));
            return `R' U' F ${oriented} R' U' F`;
        }

        if (code === '333bf' || code === '333mbf') {
            // 3x3 BLD / Multi-BLD uses 3x3 scramble with randomized orientation
            return this.applyOrientation(this.get3x3Scramble());
        }

        if (code === '444bf') {
            // 4x4 BLD uses 4x4 scramble with randomized orientation
            return this.applyOrientation(this.get4x4Scramble());
        }

        if (code === '555bf') {
            // 5x5 BLD uses 5x5 scramble with randomized orientation
            return this.applyOrientation(this.get5x5Scramble());
        }

        switch (code) {
            case '222': return this.get2x2Scramble();
            case '333': return this.get3x3Scramble();
            case '444': return this.get4x4Scramble();
            case '555': return this.get5x5Scramble();
            case '666': return this.get6x6Scramble();
            case '777': return this.get7x7Scramble();
            case 'pyram': return this.getPyraminxScramble();
            case 'minx': return this.getMegaminxScramble();
            case 'skewb': return this.getSkewbScramble();
            case 'sq1': return this.getSquare1Scramble();
            case 'clock': return this.getClockScramble();
            default: return this.get3x3Scramble();
        }
    },

    // --- Scramble Logic Implementations ---

    get2x2Scramble() {
        // WCA length: 9-11 moves usually, we'll do 11 for good mix
        return this.generateRandomMoves(['R', 'U', 'F'], 11, ["'", '2']);
    },

    get3x3Scramble(type) {
        // WCA: 3x3=20ish usually. BLD=20ish.
        // We use random state approximation (filtering obvious bad moves)
        const len = (type === '333fm') ? 25 : 20;
        return this.generateRandomMoves(['R', 'L', 'U', 'D', 'F', 'B'], len, ["'", '2']);
    },

    get4x4Scramble() {
        // WCA: 40 moves.
        const moves = ['R', 'L', 'U', 'D', 'F', 'B', 'Rw', 'Lw', 'Uw', 'Dw', 'Fw', 'Bw'];
        return this.generateRandomMoves(moves, 40, ["'", '2']);
    },

    get5x5Scramble() {
        // WCA: 60 moves.
        const moves = ['R', 'L', 'U', 'D', 'F', 'B', 'Rw', 'Lw', 'Uw', 'Dw', 'Fw', 'Bw'];
        return this.generateRandomMoves(moves, 60, ["'", '2']);
    },

    get6x6Scramble() {
        // WCA: 80 moves.
        const moves = ['R', 'L', 'U', 'D', 'F', 'B', 'Rw', 'Lw', 'Uw', 'Dw', 'Fw', 'Bw', '3Rw', '3Lw', '3Uw', '3Dw', '3Fw', '3Bw'];
        return this.generateRandomMoves(moves, 80, ["'", '2']);
    },

    get7x7Scramble() {
        // WCA: 100 moves.
        const moves = ['R', 'L', 'U', 'D', 'F', 'B', 'Rw', 'Lw', 'Uw', 'Dw', 'Fw', 'Bw', '3Rw', '3Lw', '3Uw', '3Dw', '3Fw', '3Bw'];
        return this.generateRandomMoves(moves, 100, ["'", '2']);
    },

    getPyraminxScramble() {
        // Moves: U L R B and tips u l r b
        // WCA: ~25 moves? Actually usually shorter 
        // Random state is complex, random move approximation:
        const moves = ['U', 'L', 'R', 'B'];
        const scramble = this.generateRandomMoves(moves, 11, ["'", '']);

        // Add random tips
        const tips = ['u', 'l', 'r', 'b'];
        let tipStr = '';
        tips.forEach(tip => {
            if (Math.random() > 0.5) {
                const mod = Math.random() > 0.5 ? "'" : "";
                tipStr += ' ' + tip + mod;
            }
        });
        return scramble + tipStr;
    },

    getSkewbScramble() {
        // Moves: R L U B (Fixed corner notation)
        // WCA: 25ish
        // Skewb usually just uses R L U B
        return this.generateRandomMoves(['R', 'L', 'U', 'B'], 11, ["'", '']);
    },

    getMegaminxScramble() {
        // R++ D++ R-- D-- U sequence
        // Length: usually 7 lines of 10 moves + U
        // We will generate a simplified version for this JS logic (70 moves is a lot to render)
        // Format: (R++ D++ R-- D++) x 5 ... U
        // Let's do 7 blocks of 10 moves (WCA standard is 70 moves)

        let scramble = '';
        const lines = 7;
        for (let i = 0; i < lines; i++) {
            for (let j = 0; j < 10; j++) {
                // Alternating R and D
                // move is either R++ or R--
                // then D++ or D--
                const rMove = Math.random() > 0.5 ? 'R++' : 'R--';
                const dMove = Math.random() > 0.5 ? 'D++' : 'D--';

                // Usually it's pairs? checking WCA syntax
                // Standard: R++ D++ R-- D++ R++ D-- R-- D++ R++ D-- U'
                if (j % 2 === 0) scramble += rMove + ' ';
                else scramble += dMove + ' ';
            }
            const uMove = Math.random() > 0.5 ? 'U' : "U'";
            scramble += uMove + '\n'; // Line break for display (use CSS white-space:pre-wrap)
        }
        return scramble;
    },

    getSquare1Scramble() {
        // Complex (x,y) / (x,y) ...
        // Simplified generator for browsing:
        // Need ensuring valid shapes usually, but for "random move" we just do random slices
        // (x, y) where x,y are -5 to 6. Also / (slice)
        // This is HARD to get valid without shape logic.
        // We will do a very basic "valid-ish" generator:
        // (top, bottom) / ...
        // Top/Bottom must sum % 12?? No.
        // Just generating consistent syntax
        let s = '';
        for (let i = 0; i < 12; i++) {
            // Generate valid random turn
            // range -5 to 6, excluding 0 sometimes?
            const top = Math.floor(Math.random() * 12) - 5;
            const bot = Math.floor(Math.random() * 12) - 5;

            // Just verify boundaries (visual approximation)
            if (top === 0 && bot === 0) continue;

            s += `(${top},${bot}) / `;
        }
        return s;
    },

    getClockScramble() {
        const getClockMove = (d) => {
            const rot = Math.floor(Math.random() * 12) - 5; // -5 to 6
            if (rot >= 0) {
                return `${d}${rot}+`;
            } else {
                return `${d}${Math.abs(rot)}-`;
            }
        };

        const dials1 = ['UR', 'DR', 'DL', 'UL', 'U', 'R', 'D', 'L', 'ALL'];
        const dials2 = ['U', 'R', 'D', 'L', 'ALL'];
        let moves = [];
        
        dials1.forEach(d => {
            moves.push(getClockMove(d));
        });
        moves.push('y2');
        dials2.forEach(d => {
            moves.push(getClockMove(d));
        });
        
        return moves.join(' ');
    },

    // --- Helpers ---

    generateRandomMoves(moveSet, length, modifiers) {
        let scramble = [];
        let lastBase = null;
        let secondLastBase = null;

        while (scramble.length < length) {
            const move = moveSet[Math.floor(Math.random() * moveSet.length)];
            const base = this.getBaseFace(move);

            // Avoid same face
            if (base === lastBase) continue;
            // Avoid commuting filtering (R L R)
            if (this.isSameAxis(base, lastBase) && base === secondLastBase) continue;

            const mod = modifiers[Math.floor(Math.random() * modifiers.length)];
            scramble.push(move + mod);

            secondLastBase = lastBase;
            lastBase = base;
        }
        return scramble.join(' ');
    },

    getBaseFace(move) {
        if (!move) return null;
        // Strip suffixes like w, 3w
        if (move.includes('w')) return move; // Treat Rw distinct from R for simplicity in simple check? 
        // Actually for 4x4, R and Rw are distinct but on same axis?
        // Standard scramble logic treats random moves as... just avoiding same layer.
        // Simple regex to get the letter
        const match = move.match(/^[2-9]*[RLUDFB]/);
        return match ? match[0] : move;
    },

    isSameAxis(f1, f2) {
        if (!f1 || !f2) return false;
        // Strip wide prefixes for axis check
        const clean1 = f1.replace(/[2-9w]*/g, '');
        const clean2 = f2.replace(/[2-9w]*/g, '');
        const axis = { 'R': 'x', 'L': 'x', 'U': 'y', 'D': 'y', 'F': 'z', 'B': 'z' };
        return axis[clean1] && axis[clean2] && axis[clean1] === axis[clean2];
    },

    getRandomOrientationMap() {
        let m = { 'U': 'U', 'D': 'D', 'R': 'R', 'L': 'L', 'F': 'F', 'B': 'B' };
        for (let i = 0; i < 40; i++) {
            const r = Math.floor(Math.random() * 3);
            if (r === 0) {
                m = { 'U': m['F'], 'D': m['B'], 'F': m['D'], 'B': m['U'], 'R': m['R'], 'L': m['L'] };
            } else if (r === 1) {
                m = { 'U': m['U'], 'D': m['D'], 'F': m['R'], 'R': m['B'], 'B': m['L'], 'L': m['F'] };
            } else {
                m = { 'U': m['L'], 'R': m['U'], 'D': m['R'], 'L': m['D'], 'F': m['F'], 'B': m['B'] };
            }
        }
        return m;
    },

    applyOrientation(scramble) {
        const map = this.getRandomOrientationMap();
        return scramble.split(' ').map(move => {
            return move.replace(/([RLUDFB])/, (match, face) => {
                return map[face] || face;
            });
        }).join(' ');
    },

    setEvent(e) {
        this.currentEvent = e;
    },

    // Helper to get formatted name
    getEventName(code) {
        const map = {
            '222': '2x2x2', '333': '3x3x3', '444': '4x4x4', '555': '5x5x5', '666': '6x6x6', '777': '7x7x7',
            '333bf': '3x3 BLD', '333fm': '3x3 FMC', '333oh': '3x3 OH',
            'clock': 'Clock', 'minx': 'Megaminx', 'pyram': 'Pyraminx', 'skewb': 'Skewb', 'sq1': 'Square-1',
            '444bf': '4x4 BLD', '555bf': '5x5 BLD', '333mbf': 'Multi-Blind'
        };
        return map[code] || code;
    }
};

window.Scramble = Scramble;
