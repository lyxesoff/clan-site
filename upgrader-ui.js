import { UpgraderEngine } from './upgrader-engine.js';

export function mountUpgrader(container, { chance = 50, onResult } = {}) {
  const engine = new UpgraderEngine(chance);

  container.innerHTML = `
    <div class="upg-box">
      <div class="upg-wheel-wrap">
        <div class="upg-pointer"></div>
        <div class="upg-wheel"></div>
        <div class="upg-center"><span class="upg-pct"></span></div>
      </div>
      <button class="upg-spin-btn">КРУТИТИ</button>
      <div class="upg-msg"></div>
    </div>
  `;

  const wheel = container.querySelector('.upg-wheel');
  const pct = container.querySelector('.upg-pct');
  const btn = container.querySelector('.upg-spin-btn');
  const msg = container.querySelector('.upg-msg');

  const renderSector = () => {
    const winDeg = engine.getWinDegrees();
    wheel.style.background = `conic-gradient(#22c55e 0deg ${winDeg}deg, #1f2433 ${winDeg}deg 360deg)`;
    pct.textContent = `${engine.chance}%`;
  };

  renderSector();

  btn.addEventListener('click', () => {
    if (engine.spinning) return;
    btn.disabled = true;
    msg.textContent = 'Крутиться...';
    msg.className = 'upg-msg';

    engine.spin({
      duration: 4200,
      extraTurns: 6,
      onFrame: (angle) => {
        wheel.style.transform = `rotate(${angle}deg)`;
      },
      onDone: (res) => {
        btn.disabled = false;
        msg.textContent = res.win ? 'ВИГРАШ!' : 'ПРОГРАШ';
        msg.className = `upg-msg ${res.win ? 'win' : 'lose'}`;
        if (onResult) onResult(res);
      },
    });
  });

  return {
    setChance(next) {
      engine.setChance(next);
      renderSector();
    },
  };
}
