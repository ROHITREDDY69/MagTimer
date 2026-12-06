/**
 * MagTimer 3x3 Cube Logic & Visualization
 * Handles state simulation for scramble preview
 */

class CubeState {
    constructor() {
        // Faces: U, R, F, D, L, B
        // Colors: w, r, g, y, o, b (standard scheme)
        // 0: U (White), 1: R (Red), 2: F (Green), 3: D (Yellow), 4: L (Orange), 5: B (Blue)
        this.reset();
    }

    reset() {
        // 6 faces, 9 stickers each
        this.state = [
            Array(9).fill('c-w'), // U
            Array(9).fill('c-r'), // R
            Array(9).fill('c-g'), // F
            Array(9).fill('c-y'), // D
            Array(9).fill('c-o'), // L
            Array(9).fill('c-b')  // B
        ];
    }

    apply(scramble) {
        this.reset();
        const moves = scramble.trim().split(/\s+/);
        moves.forEach(move => {
            if (!move) return;
            this.move(move);
        });
    }

    move(moveStr) {
        const base = moveStr[0];
        const mod = moveStr.length > 1 ? moveStr[1] : '';

        let times = 1;
        if (mod === '2') times = 2;
        else if (mod === "'") times = 3;

        for (let i = 0; i < times; i++) {
            this.rotateFace(base);
        }
    }

    rotateFace(face) {
        // 3x3 Rotation Logic
        // Sticker indices on each face:
        // 0 1 2
        // 3 4 5
        // 6 7 8
        // Faces: 0=U(white), 1=R(red), 2=F(green), 3=D(yellow), 4=L(orange), 5=B(blue)

        const rotateGrid = (faceIdx) => {
            const f = this.state[faceIdx];
            const temp = [...f];
            // Clockwise rotation of the face itself
            f[0] = temp[6]; f[1] = temp[3]; f[2] = temp[0];
            f[3] = temp[7]; f[4] = temp[4]; f[5] = temp[1];
            f[6] = temp[8]; f[7] = temp[5]; f[8] = temp[2];
        };

        const s = this.state;
        let temp;

        switch (face) {
            case 'U':
                rotateGrid(0);
                // Cycle: F[0,1,2] → R[0,1,2] → B[0,1,2] → L[0,1,2] → F
                temp = [s[2][0], s[2][1], s[2][2]];
                s[2][0] = s[1][0]; s[2][1] = s[1][1]; s[2][2] = s[1][2];
                s[1][0] = s[5][0]; s[1][1] = s[5][1]; s[1][2] = s[5][2];
                s[5][0] = s[4][0]; s[5][1] = s[4][1]; s[5][2] = s[4][2];
                s[4][0] = temp[0]; s[4][1] = temp[1]; s[4][2] = temp[2];
                break;
            case 'D':
                rotateGrid(3);
                // Cycle: F[6,7,8] → L[6,7,8] → B[6,7,8] → R[6,7,8] → F
                temp = [s[2][6], s[2][7], s[2][8]];
                s[2][6] = s[4][6]; s[2][7] = s[4][7]; s[2][8] = s[4][8];
                s[4][6] = s[5][6]; s[4][7] = s[5][7]; s[4][8] = s[5][8];
                s[5][6] = s[1][6]; s[5][7] = s[1][7]; s[5][8] = s[1][8];
                s[1][6] = temp[0]; s[1][7] = temp[1]; s[1][8] = temp[2];
                break;
            case 'F':
                rotateGrid(2);
                // Cycle: U[6,7,8] → R[0,3,6] → D[2,1,0] → L[8,5,2] → U
                temp = [s[0][6], s[0][7], s[0][8]];
                s[0][6] = s[4][8]; s[0][7] = s[4][5]; s[0][8] = s[4][2];
                s[4][8] = s[3][2]; s[4][5] = s[3][1]; s[4][2] = s[3][0];
                s[3][2] = s[1][0]; s[3][1] = s[1][3]; s[3][0] = s[1][6];
                s[1][0] = temp[0]; s[1][3] = temp[1]; s[1][6] = temp[2];
                break;
            case 'B':
                rotateGrid(5);
                // Cycle: U[2,1,0] → L[0,3,6] → D[6,7,8] → R[8,5,2] → U
                temp = [s[0][2], s[0][1], s[0][0]];
                s[0][2] = s[1][8]; s[0][1] = s[1][5]; s[0][0] = s[1][2];
                s[1][8] = s[3][6]; s[1][5] = s[3][7]; s[1][2] = s[3][8];
                s[3][6] = s[4][0]; s[3][7] = s[4][3]; s[3][8] = s[4][6];
                s[4][0] = temp[0]; s[4][3] = temp[1]; s[4][6] = temp[2];
                break;
            case 'L':
                rotateGrid(4);
                // Cycle: U[0,3,6] → F[0,3,6] → D[0,3,6] → B[8,5,2] → U
                temp = [s[0][0], s[0][3], s[0][6]];
                s[0][0] = s[5][8]; s[0][3] = s[5][5]; s[0][6] = s[5][2];
                s[5][8] = s[3][0]; s[5][5] = s[3][3]; s[5][2] = s[3][6];
                s[3][0] = s[2][0]; s[3][3] = s[2][3]; s[3][6] = s[2][6];
                s[2][0] = temp[0]; s[2][3] = temp[1]; s[2][6] = temp[2];
                break;
            case 'R':
                rotateGrid(1);
                // Cycle: U[8,5,2] → B[0,3,6] → D[8,5,2] → F[8,5,2] → U
                temp = [s[0][8], s[0][5], s[0][2]];
                s[0][8] = s[2][8]; s[0][5] = s[2][5]; s[0][2] = s[2][2];
                s[2][8] = s[3][8]; s[2][5] = s[3][5]; s[2][2] = s[3][2];
                s[3][8] = s[5][0]; s[3][5] = s[5][3]; s[3][2] = s[5][6];
                s[5][0] = temp[0]; s[5][3] = temp[1]; s[5][6] = temp[2];
                break;
        }
    }
}

class Cube2State extends CubeState {
    constructor() {
        super();
        this.reset();
    }

    reset() {
        // 6 faces, 4 stickers each
        // Sticker layout for 2x2:
        // 0 1
        // 2 3
        this.state = [
            Array(4).fill('c-w'), // U
            Array(4).fill('c-r'), // R
            Array(4).fill('c-g'), // F
            Array(4).fill('c-y'), // D
            Array(4).fill('c-o'), // L
            Array(4).fill('c-b')  // B
        ];
    }

    rotateFace(face) {
        // 2x2 Rotation Logic
        // Sticker indices: 0 1 / 2 3
        // Faces: 0=U, 1=R, 2=F, 3=D, 4=L, 5=B

        const rotateGrid = (faceIdx) => {
            const f = this.state[faceIdx];
            const temp = [...f];
            // Clockwise: 0←2, 1←0, 2←3, 3←1
            f[0] = temp[2]; f[1] = temp[0]; f[2] = temp[3]; f[3] = temp[1];
        };

        const s = this.state;
        let temp;

        switch (face) {
            case 'U':
                rotateGrid(0);
                // F[0,1] → R[0,1] → B[0,1] → L[0,1] → F
                temp = [s[2][0], s[2][1]];
                s[2][0] = s[1][0]; s[2][1] = s[1][1];
                s[1][0] = s[5][0]; s[1][1] = s[5][1];
                s[5][0] = s[4][0]; s[5][1] = s[4][1];
                s[4][0] = temp[0]; s[4][1] = temp[1];
                break;
            case 'D':
                rotateGrid(3);
                // F[2,3] → L[2,3] → B[2,3] → R[2,3] → F
                temp = [s[2][2], s[2][3]];
                s[2][2] = s[4][2]; s[2][3] = s[4][3];
                s[4][2] = s[5][2]; s[4][3] = s[5][3];
                s[5][2] = s[1][2]; s[5][3] = s[1][3];
                s[1][2] = temp[0]; s[1][3] = temp[1];
                break;
            case 'F':
                rotateGrid(2);
                // U[2,3] → R[0,2] → D[1,0] → L[3,1] → U
                temp = [s[0][2], s[0][3]];
                s[0][2] = s[4][3]; s[0][3] = s[4][1];
                s[4][3] = s[3][1]; s[4][1] = s[3][0];
                s[3][1] = s[1][0]; s[3][0] = s[1][2];
                s[1][0] = temp[0]; s[1][2] = temp[1];
                break;
            case 'B':
                rotateGrid(5);
                // U[1,0] → L[0,2] → D[2,3] → R[3,1] → U
                temp = [s[0][1], s[0][0]];
                s[0][1] = s[1][3]; s[0][0] = s[1][1];
                s[1][3] = s[3][2]; s[1][1] = s[3][3];
                s[3][2] = s[4][0]; s[3][3] = s[4][2];
                s[4][0] = temp[0]; s[4][2] = temp[1];
                break;
            case 'L':
                rotateGrid(4);
                // U[0,2] → F[0,2] → D[0,2] → B[3,1] → U
                temp = [s[0][0], s[0][2]];
                s[0][0] = s[5][3]; s[0][2] = s[5][1];
                s[5][3] = s[3][0]; s[5][1] = s[3][2];
                s[3][0] = s[2][0]; s[3][2] = s[2][2];
                s[2][0] = temp[0]; s[2][2] = temp[1];
                break;
            case 'R':
                rotateGrid(1);
                // U[3,1] → B[0,2] → D[3,1] → F[3,1] → U
                temp = [s[0][3], s[0][1]];
                s[0][3] = s[2][3]; s[0][1] = s[2][1];
                s[2][3] = s[3][3]; s[2][1] = s[3][1];
                s[3][3] = s[5][0]; s[3][1] = s[5][2];
                s[5][0] = temp[0]; s[5][2] = temp[1];
                break;
        }
    }
}

window.CubeState = CubeState;
window.Cube2State = Cube2State;

// Generic NxN Cube State for 4x4, 5x5, 6x6, 7x7
class CubeNxNState {
    constructor(n) {
        this.n = n;
        this.reset();
    }

    reset() {
        // 6 faces, n*n stickers each
        const colors = ['c-w', 'c-r', 'c-g', 'c-y', 'c-o', 'c-b'];
        this.state = colors.map(c => Array(this.n * this.n).fill(c));
    }

    apply(scramble) {
        this.reset();
        const moves = scramble.trim().split(/\s+/);
        moves.forEach(move => {
            if (!move) return;
            this.move(move);
        });
    }

    move(moveStr) {
        // Parse move: handle R, R', R2, Rw, Rw', Rw2, 3Rw, 3Rw', 3Rw2
        let depth = 1; // How many layers
        let base = '';
        let isWide = false;
        let times = 1;

        // Check for leading number (e.g., 3Rw)
        let i = 0;
        if (/\d/.test(moveStr[0])) {
            depth = parseInt(moveStr[0]);
            i = 1;
        }

        base = moveStr[i];
        i++;

        // Check for 'w' (wide move)
        if (moveStr[i] === 'w') {
            isWide = true;
            if (depth === 1) depth = 2; // Rw means 2 layers
            i++;
        }

        // Check for modifier (' or 2)
        if (moveStr[i] === "'") times = 3;
        else if (moveStr[i] === "2") times = 2;

        // Apply move
        for (let t = 0; t < times; t++) {
            for (let l = 0; l < depth; l++) {
                this.rotateSlice(base, l);
            }
        }
    }

    idx(row, col) {
        return row * this.n + col;
    }

    rotateSlice(face, l) {
        const n = this.n;
        const s = this.state;

        // Rotate the face itself clockwise if it's the outermost layer (l === 0)
        const rotateGrid = (faceIdx) => {
            const f = s[faceIdx];
            const newFace = Array(n * n);
            for (let r = 0; r < n; r++) {
                for (let c = 0; c < n; c++) {
                    newFace[c * n + (n - 1 - r)] = f[r * n + c];
                }
            }
            for (let i = 0; i < n * n; i++) s[faceIdx][i] = newFace[i];
        };

        // Get a row/column from a face
        const getRow = (faceIdx, row) => {
            const result = [];
            for (let c = 0; c < n; c++) result.push(s[faceIdx][row * n + c]);
            return result;
        };
        const setRow = (faceIdx, row, vals) => {
            for (let c = 0; c < n; c++) s[faceIdx][row * n + c] = vals[c];
        };
        const getCol = (faceIdx, col) => {
            const result = [];
            for (let r = 0; r < n; r++) result.push(s[faceIdx][r * n + col]);
            return result;
        };
        const setCol = (faceIdx, col, vals) => {
            for (let r = 0; r < n; r++) s[faceIdx][r * n + col] = vals[r];
        };

        let temp;
        switch (face) {
            case 'U':
                if (l === 0) rotateGrid(0);
                temp = getRow(2, l);
                setRow(2, l, getRow(1, l));
                setRow(1, l, getRow(5, l));
                setRow(5, l, getRow(4, l));
                setRow(4, l, temp);
                break;
            case 'D':
                if (l === 0) rotateGrid(3);
                temp = getRow(2, n - 1 - l);
                setRow(2, n - 1 - l, getRow(4, n - 1 - l));
                setRow(4, n - 1 - l, getRow(5, n - 1 - l));
                setRow(5, n - 1 - l, getRow(1, n - 1 - l));
                setRow(1, n - 1 - l, temp);
                break;
            case 'R':
                if (l === 0) rotateGrid(1);
                temp = getCol(0, n - 1 - l);
                setCol(0, n - 1 - l, getCol(2, n - 1 - l));
                setCol(2, n - 1 - l, getCol(3, n - 1 - l));
                setCol(3, n - 1 - l, getCol(5, l).reverse());
                setCol(5, l, temp.reverse());
                break;
            case 'L':
                if (l === 0) rotateGrid(4);
                temp = getCol(0, l);
                setCol(0, l, getCol(5, n - 1 - l).reverse());
                setCol(5, n - 1 - l, getCol(3, l).reverse());
                setCol(3, l, getCol(2, l));
                setCol(2, l, temp);
                break;
            case 'F':
                if (l === 0) rotateGrid(2);
                temp = getRow(0, n - 1 - l);
                setRow(0, n - 1 - l, getCol(4, n - 1 - l).reverse());
                setCol(4, n - 1 - l, getRow(3, l));
                setRow(3, l, getCol(1, l).reverse());
                setCol(1, l, temp);
                break;
            case 'B':
                if (l === 0) rotateGrid(5);
                temp = getRow(0, l);
                setRow(0, l, getCol(1, n - 1 - l));
                setCol(1, n - 1 - l, getRow(3, n - 1 - l).reverse());
                setRow(3, n - 1 - l, getCol(4, l));
                setCol(4, l, temp.reverse());
                break;
        }
    }
}

window.CubeNxNState = CubeNxNState;
