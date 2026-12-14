const commonPath = [
    [7,1],[7,2],[7,3],[7,4],[7,5],[7,6],[6,7],[5,7],[4,7],[3,7],[2,7],[1,7],[1,8],[1,9],[2,9],[3,9],[4,9],[5,9],[6,9],
    [7,10],[7,11],[7,12],[7,13],[7,14],[7,15],[8,15],[9,15],[9,14],[9,13],[9,12],[9,11],[9,10],[10,9],[11,9],[12,9],[13,9],[14,9],[15,9],
    [15,8],[15,7],[14,7],[13,7],[12,7],[11,7],[10,7],[9,6],[9,5],[9,4],[9,3],[9,2],[9,1],[8,1]
];

const homePaths = {
    blue:   [[14,8],[13,8],[12,8],[11,8],[10,8]],
    red:    [[8,2],[8,3],[8,4],[8,5],[8,6]],
    green:  [[2,8],[3,8],[4,8],[5,8],[6,8]],
    yellow: [[8,14],[8,13],[8,12],[8,11],[8,10]]
};

const specialCells = {
    '14-7': 'path-blue star-cell', '14-8': 'path-blue', '13-8': 'path-blue', '12-8': 'path-blue', '11-8': 'path-blue', '10-8': 'path-blue',
    '7-2': 'path-red star-cell', '8-2': 'path-red', '8-3': 'path-red', '8-4': 'path-red', '8-5': 'path-red', '8-6': 'path-red',
    '2-9': 'path-green star-cell', '2-8': 'path-green', '3-8': 'path-green', '4-8': 'path-green', '5-8': 'path-green', '6-8': 'path-green',
    '9-14': 'path-yellow star-cell', '8-14': 'path-yellow', '8-13': 'path-yellow', '8-12': 'path-yellow', '8-11': 'path-yellow', '8-10': 'path-yellow',
    '3-7': 'star-cell marker-green', '7-13': 'star-cell marker-purple', '13-9': 'star-cell marker-blue', '9-3': 'star-cell marker-red',
    '15-7': 'arrow-blue', '7-1': 'arrow-red', '1-9': 'arrow-green', '9-15': 'arrow-yellow'
};

// Each token must leave the base on the colored START cell, not the white arrow cell.
// Arrow cells are only visual entry markers and are intentionally not used as token positions.
const startOffsets = { red: 1, green: 14, yellow: 27, blue: 40 };

function makeTokens() {
    return Array.from({length: tokenCount}, (_, id) => ({id, pos: -1, loopBack: false}));
}

let tokens = {
    blue: makeTokens(),
    red: makeTokens(),
    green: makeTokens(),
    yellow: makeTokens()
};

const cells = {};

function createGrid() {
    const board = document.getElementById('board');
    for (let r = 1; r <= 15; r++) {
        for (let c = 1; c <= 15; c++) {
            if ((r <= 6 && c <= 6) || (r <= 6 && c >= 10) || (r >= 10 && c <= 6) || (r >= 10 && c >= 10) || (r >= 7 && r <= 9 && c >= 7 && c <= 9)) continue;
            
            const cell = document.createElement('div');
            cell.className = 'cell';
            cell.style.gridRow = r; cell.style.gridColumn = c;
            
            const key = `${r}-${c}`;
            if (specialCells[key]) cell.className += ' ' + specialCells[key];
            board.appendChild(cell);
            cells[key] = cell;
        }
    }
}
createGrid();

function updateCardsUI() {
    const currentColor = activePlayers[currentPlayerIndex];
    ['blue', 'red', 'green', 'yellow'].forEach(color => {
        const card = document.getElementById(`card-${color}`);
        const base = document.querySelector(`.player-base.${color}-base`);
        // V109: court label oriented toward that player's side.
        const label = base ? base.querySelector('.v109-court-label') : null;
        if (label && typeof playerNames !== 'undefined' && playerNames[color]) {
            label.textContent = playerNames[color];
        }

        if (color === currentColor) {
            card.classList.add('active');
            if (base) base.classList.add('active-turn-base');
        } else {
            card.classList.remove('active');
            if (base) base.classList.remove('active-turn-base');
        }
    });
}

// V56 safe fallback: token design must never block initial game startup.
if (typeof window.getV56TokenDesign !== 'function') {
  window.getV56TokenDesign = function () {
    try {
      const d = localStorage.getItem('eLudu_token_design_v93');
      return ['classic','coin','spinpin','pawn'].includes(d) ? d : 'spinpin';
    } catch (e) { return 'spinpin'; }
  };
}


