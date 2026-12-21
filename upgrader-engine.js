export class UpgraderEngine {
  constructor(chance = 50) {
    this.chance = this._clamp(chance);
    this.currentAngle = 0; // 0..360 (0° — верх, під стрілкою)
    this.spinning = false;
  }

  _clamp(val) {
    return Math.max(1, Math.min(95, Number(val) || 1));
  }

  setChance(chance) {
    if (this.spinning) return this.chance;
    this.chance = this._clamp(chance);
    return this.chance;
  }

  getWinDegrees() {
    return (this.chance / 100) * 360;
  }

  // Який градус колеса зараз фізично під стрілкою
  getAngleUnderPointer(angle = this.currentAngle) {
    const norm = ((angle % 360) + 360) % 360;
    return (360 - norm) % 360;
  }

  _easeOutCubic(t) {
    return 1 - Math.pow(1 - t, 3);
  }

  // forcedResult: true / false (якщо результат приходить із сервера), або null (локально)
  spin({ duration = 4200, extraTurns = 6, forcedResult = null, onFrame, onDone }) {
    if (this.spinning) return;
    this.spinning = true;

    const winDeg = this.getWinDegrees();
    const pad = Math.min(2, winDeg * 0.08);
    const willWin = forcedResult !== null ? Boolean(forcedResult) : Math.random() * 100 < this.chance;

    const targetPointerDeg = willWin
      ? pad + Math.random() * Math.max(0.1, winDeg - pad * 2)
      : (winDeg + pad) + Math.random() * Math.max(0.1, (360 - winDeg) - pad * 2);

    const currentPointerDeg = this.getAngleUnderPointer(this.currentAngle);
    const delta = (currentPointerDeg - targetPointerDeg + 360) % 360;
    const startAngle = this.currentAngle;
    const endAngle = startAngle + extraTurns * 360 + delta;
    const t0 = performance.now();

    const tick = (now) => {
      const p = Math.min(1, (now - t0) / duration);
      const angle = startAngle + (endAngle - startAngle) * this._easeOutCubic(p);

      if (onFrame) onFrame(angle);

      if (p < 1) {
        requestAnimationFrame(tick);
      } else {
        this.currentAngle = endAngle % 360;
        if (onFrame) onFrame(this.currentAngle);

        // Фінальна перевірка строго ПО ФАКТУ зупинки
        const finalDeg = this.getAngleUnderPointer(this.currentAngle);
        const win = finalDeg < winDeg;

        this.spinning = false;
        if (onDone) onDone({ win, chance: this.chance, finalDeg });
      }
    };

    requestAnimationFrame(tick);
  }
}
