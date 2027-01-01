/* --------------------------------------------------------------------------------------------------
QR code
---------------------------------------------------------------------------------------------------*/

// Version 5-L uses one block with room for 106 bytes in byte mode.
const DATA_BYTES = 108;
const PARITY_BYTES = 26;
const SIZE = 37;
const QUIET_ZONE = 4;
const SVG_NS = "http://www.w3.org/2000/svg";

export function createQRCode(url) {
    const bytes = new TextEncoder().encode(url);
    if (bytes.length > DATA_BYTES - 2) {
        throw new RangeError("Code card URL too long for QR version 5-L");
    }

    // The mode and length occupy 12 bits, leaving four terminator bits after the payload.
    const data = [0x40 | (bytes.length >> 4), (bytes.length & 15) << 4];
    for (const byte of bytes) {
        data[data.length - 1] |= byte >> 4;
        data.push((byte & 15) << 4);
    }
    for (let i = 0; data.length < DATA_BYTES; i++) {
        data.push(i % 2 ? 0x11 : 0xec);
    }
    data.push(...parity(data));
    // Version 5 ends with seven zero bits before masking.
    data.push(0);

    const grid = Array.from({ length: SIZE }, () => Array(SIZE).fill(null));
    for (let i = 0; i < SIZE; i++) {
        grid[6][i] = grid[i][6] = i % 2 === 0;
    }
    for (const [x, y] of [[3, 3], [33, 3], [3, 33], [30, 30]]) {
        const alignment = x === 30;
        const radius = alignment ? 2 : 4;
        for (let dx = -radius; dx <= radius; dx++) {
            for (let dy = -radius; dy <= radius; dy++) {
                const distance = Math.max(Math.abs(dx), Math.abs(dy));
                if (grid[y + dy]?.[x + dx] !== undefined) {
                    grid[y + dy][x + dx] = alignment
                        ? distance !== 1
                        : distance !== 2 && distance !== 4;
                }
            }
        }
    }

    // Error correction L and mask 0 are encoded twice around the finder patterns.
    for (let i = 0; i < 15; i++) {
        const bit = Boolean(0x77c4 & (1 << i));
        if (i < 8) {
            grid[i < 6 ? i : i + 1][8] = bit;
            grid[8][SIZE - 1 - i] = bit;
        } else {
            grid[8][i === 8 ? 7 : 14 - i] = bit;
            grid[SIZE - 15 + i][8] = bit;
        }
    }
    grid[SIZE - 8][8] = true;

    let offset = 0;
    let upwards = true;
    for (let right = SIZE - 1; right > 0; right -= 2) {
        if (right === 6) {
            right--;
        }
        for (let i = 0; i < SIZE; i++) {
            const y = upwards ? SIZE - 1 - i : i;
            for (let x = right; x > right - 2; x--) {
                if (grid[y][x] === null) {
                    const bit = data[offset >> 3] & (0x80 >> (offset % 8));
                    grid[y][x] = Boolean(bit) !== ((x + y) % 2 === 0);
                    offset++;
                }
            }
        }
        upwards = !upwards;
    }
    return renderSVG(grid);
}

/* --------------------------------------------------------------------------------------------------
SVG rendering
---------------------------------------------------------------------------------------------------*/

function renderSVG(grid) {
    const svg = document.createElementNS(SVG_NS, "svg");
    const extent = SIZE + 2 * QUIET_ZONE;
    svg.setAttribute("viewBox", `0 0 ${extent} ${extent}`);
    svg.setAttribute("shape-rendering", "crispEdges");

    const background = document.createElementNS(SVG_NS, "rect");
    background.setAttribute("width", "100%");
    background.setAttribute("height", "100%");
    background.setAttribute("fill", "#fff");

    const modules = document.createElementNS(SVG_NS, "path");
    let path = "";
    grid.forEach((row, y) => {
        row.forEach((dark, x) => {
            if (dark) {
                path += `M${x + QUIET_ZONE} ${y + QUIET_ZONE}h1v1h-1z`;
            }
        });
    });
    modules.setAttribute("d", path);
    modules.setAttribute("fill", "#333");
    svg.append(background, modules);
    return svg;
}

/* --------------------------------------------------------------------------------------------------
Error correction
---------------------------------------------------------------------------------------------------*/

// Reed-Solomon error correction over the QR field with primitive polynomial 0x11d.
function parity(data) {
    const multiply = (a, b) => {
        let product = 0;
        while (b) {
            if (b & 1) {
                product ^= a;
            }
            b >>= 1;
            a = (a << 1) ^ (a & 128 ? 0x11d : 0);
        }
        return product;
    };
    const generator = [1];
    let root = 1;
    for (let i = 0; i < PARITY_BYTES; i++) {
        generator.push(0);
        for (let j = generator.length - 1; j > 0; j--) {
            generator[j] ^= multiply(generator[j - 1], root);
        }
        root = multiply(root, 2);
    }
    const remainder = Array(PARITY_BYTES).fill(0);
    for (const byte of data) {
        const factor = byte ^ remainder.shift();
        remainder.push(0);
        for (let i = 0; i < PARITY_BYTES; i++) {
            remainder[i] ^= multiply(generator[i + 1], factor);
        }
    }
    return remainder;
}
