import React, { useState } from "react";

const SYMBOLS = [
  { icon: "💎", multiplier: 1, weight: 15 },
  { icon: "🔔", multiplier: 2, weight: 15 },
  { icon: "🍒", multiplier: 3, weight: 20 },
  { icon: "⭐", multiplier: 5, weight: 15 },
  { icon: "7️⃣", multiplier: 10, weight: 5 },
  { icon: "🃏", type: "WILD", multiplier: 2, weight: 10 },
  { icon: "🎁", type: "BONUS", weight: 5 }
];

const BETS = [10, 20, 40, 80, 160, 300, 500, 1000, 1600, 2000];
const REEL_HEIGHT = 3;
const CELL_HEIGHT = 60;
const SPIN_CYCLE = 10;

export default function App() {
  const [reels, setReels] = useState(generateInitialReels());
  const [spinning, setSpinning] = useState(false);
  const [winningCells, setWinningCells] = useState([]);
  const [balance, setBalance] = useState(10000);
  const [bet, setBet] = useState(10);
  const [freeSpins, setFreeSpins] = useState(0);

  // Статистика
  const [totalSpins, setTotalSpins] = useState(0);
  const [winSpins, setWinSpins] = useState(0);
  const [totalBonus, setTotalBonus] = useState(0);
  const [totalWin, setTotalWin] = useState(0);

  function generateInitialReels() {
    return Array.from({ length: 5 }, () => ({
      symbols: Array.from({ length: REEL_HEIGHT }, () => getRandomSymbol()),
      offset: 0
    }));
  }

  function getRandomSymbol() {
    const totalWeight = SYMBOLS.reduce((sum, s) => sum + s.weight, 0);
    let rand = Math.random() * totalWeight;
    for (let s of SYMBOLS) {
      if (rand < s.weight) return s;
      rand -= s.weight;
    }
    return SYMBOLS[0];
  }

  function spin() {
    if (spinning) return;

    if (freeSpins > 0) {
      setFreeSpins(prev => prev - 1);
    } else if (balance < bet) {
      alert("Недостаточно средств!");
      return;
    } else {
      setBalance(prev => prev - bet);
    }

    setSpinning(true);
    setWinningCells([]);
    setTotalSpins(prev => prev + 1);

    const finalSymbols = Array.from({ length: 5 }, () =>
      Array.from({ length: REEL_HEIGHT }, () => getRandomSymbol())
    );

    const spinningReels = reels.map((reel, i) => {
      const currentVisible = reel.symbols.slice(0, REEL_HEIGHT);
      const randomSymbols = Array.from({ length: SPIN_CYCLE }, () => getRandomSymbol());
      const reelSymbols = [...currentVisible, ...randomSymbols, ...finalSymbols[i]];
      return {
        symbols: reelSymbols,
        finalIndex: currentVisible.length + SPIN_CYCLE,
        offset: 0,
        finalSymbols: finalSymbols[i]
      };
    });

    setReels(spinningReels);

    spinningReels.forEach((reel, i) => {
      setTimeout(() => {
        reel.offset = reel.finalIndex * CELL_HEIGHT;
        setReels([...spinningReels]);
      }, i * 200);
    });

    setTimeout(() => {
      const stoppedReels = finalSymbols.map(symbols => ({ symbols, offset: 0 }));
      setReels(stoppedReels);
      setSpinning(false);
      const winAmount = checkWins(finalSymbols);
      if (winAmount > 0) setWinSpins(prev => prev + 1);
      setTotalWin(prev => prev + winAmount);
    }, 2500);
  }

  function checkWins(finalSymbols) {
    let winCells = [];
    let lineWin = 0;

    // Горизонтали
    for (let row = 0; row < REEL_HEIGHT; row++) {
      let first = null;
      for (let r = 0; r < 5; r++) {
        if (finalSymbols[r][row].type !== "WILD" && finalSymbols[r][row].type !== "BONUS") {
          first = finalSymbols[r][row];
          break;
        }
      }
      if (!first) continue;

      let count = 0;
      let multiplier = 1;
      for (let reel = 0; reel < 5; reel++) {
        const curr = finalSymbols[reel][row];
        if (curr.type === "BONUS") continue;
        if (curr.type === "WILD") {
          count++;
          multiplier *= curr.multiplier || 1;
        } else if (curr.icon === first.icon) count++;
        else break;
      }
      if (count >= 3) {
        markWinningCells(winCells, row, 0, count);
        const base = first.multiplier || 1;
        lineWin += base * count * (bet / 10) * multiplier;
      }
    }

    // Диагонали
    const diagonals = [
      [[0,0],[1,1],[2,2],[3,1],[4,0]],
      [[0,2],[1,1],[2,0],[3,1],[4,2]]
    ];
    diagonals.forEach(line => {
      let first = null;
      for (let [r,c] of line) {
        if (finalSymbols[r][c].type !== "WILD" && finalSymbols[r][c].type !== "BONUS") {
          first = finalSymbols[r][c];
          break;
        }
      }
      if (!first) return;

      let count = 0;
      let multiplier = 1;
      for (let i = 0; i < line.length; i++) {
        const [r,c] = line[i];
        const curr = finalSymbols[r][c];
        if (curr.type === "BONUS") continue;
        if (curr.type === "WILD") {
          count++;
          multiplier *= curr.multiplier || 1;
        } else if (curr.icon === first.icon) count++;
        else break;
      }
      if (count >= 3) {
        markWinningCellsFromCoords(winCells, line, 0, count);
        const base = first.multiplier || 1;
        lineWin += base * count * (bet / 10) * multiplier;
      }
    });

    // BONUS
    let bonusCount = 0;
    finalSymbols.forEach(reel => reel.forEach(s => {
      if (s.type === "BONUS") bonusCount++;
    }));
    if (bonusCount >= 3) {
      setFreeSpins(prev => prev + 5); // начисляем 5 бесплатных спинов
      setTotalBonus(prev => prev + bonusCount);
      alert(`🎁 Активированы ${bonusCount >= 3 ? 5 : bonusCount} фриспинов!`);
    }

    setWinningCells([]);
    if (lineWin > 0) animateWinCells(winCells);
    setBalance(prev => prev + lineWin);

    return lineWin;
  }

  function markWinningCells(cells, row, startReel, count) {
    for (let i = startReel; i < startReel + count; i++) {
      cells.push({ reel: i, row });
    }
  }

  function markWinningCellsFromCoords(cells, line, startIndex, count) {
    for (let i = startIndex; i < startIndex + count; i++) {
      const [reel, row] = line[i];
      cells.push({ reel, row });
    }
  }

  function animateWinCells(cells) {
    let delay = 0;
    cells.forEach(c => {
      setTimeout(() => {
        setWinningCells(prev => [...prev, c]);
      }, delay);
      delay += 100;
    });
  }

  function isWinningCell(reel, row) {
    return winningCells.some(c => c.reel === reel && c.row === row);
  }

  return (
    <div className="container">
      <h1>🎰 Slot Machine 5x3</h1>
      <p>💰 Баланс: {balance} | 🎁 Фриспины: {freeSpins} | Ставка: {bet}</p>
      <p>📊 Спины: {totalSpins} | Выигрышные: {winSpins} | Всего бонусов: {totalBonus} | Общий выигрыш: {totalWin} | RTP: {totalSpins ? ((totalWin / (totalSpins * bet)) * 100).toFixed(2) : 0}%</p>

      <div className="bets">
        <button onClick={() => setBet(prev => {
          const idx = BETS.indexOf(prev);
          return idx > 0 ? BETS[idx-1] : prev;
        })} disabled={spinning}>−</button>

        {BETS.map(b => (
          <button key={b} className={`bet-btn ${b === bet ? "active" : ""}`} onClick={() => setBet(b)} disabled={spinning}>
            {b}
          </button>
        ))}

        <button onClick={() => setBet(prev => {
          const idx = BETS.indexOf(prev);
          return idx < BETS.length-1 ? BETS[idx+1] : prev;
        })} disabled={spinning}>+</button>
      </div>

      <div className="slot-grid">
        {reels.map((reel, i) => (
          <div className="reel" key={i}>
            <div
              className="symbols"
              style={{
                transform: `translateY(-${reel.offset}px)`,
                transition: spinning ? "transform 1s cubic-bezier(0.68, -0.55, 0.27, 1.55)" : "none"
              }}
            >
              {reel.symbols.map((s, j) => (
                <div key={j} className={`cell ${isWinningCell(i,j) ? "win" : ""}`}>
                  {s.icon}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      <button className="spin-btn" onClick={spin} disabled={spinning || balance < bet}>
        {spinning ? "Крутим..." : "SPIN"}
      </button>
    </div>
  );
}
