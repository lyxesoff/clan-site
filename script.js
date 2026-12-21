// Замени в своём script.js функции buildArcAroundBottom, animateArrowTo и spinArrow:

function buildArcAroundBottom(cx, cy, r, sweepDeg) {
  if (sweepDeg <= 0) return "";
  const half = Math.min(sweepDeg, 359) / 2;
  const startDeg = BOTTOM_SVG_DEG + half;
  const endDeg = BOTTOM_SVG_DEG - half;
  const rad = (d) => (d * Math.PI) / 180;
  const x1 = cx + r * Math.cos(rad(startDeg));
  const y1 = cy + r * Math.sin(rad(startDeg));
  const x2 = cx + r * Math.cos(rad(endDeg));
  const y2 = cy + r * Math.sin(rad(endDeg));
  const largeArc = half * 2 > 180 ? 1 : 0;
  return `M ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 0 ${x2} ${y2}`;
}

function animateArrowTo(targetModDeg, duration, onDone) {
  const arrow = document.getElementById("arrow-spinner");
  const currentMod = ((arrowRot % 360) + 360) % 360;
  const delta = ((targetModDeg - currentMod) + 360) % 360;
  const endRot = arrowRot + 1800 + delta;

  if (fast) {
    arrowRot = endRot;
    arrow.setAttribute("transform", `rotate(${(arrowRot + 180) % 360} 160 160)`);
    onDone(targetModDeg);
    return;
  }

  const startRot = arrowRot;
  const t0 = performance.now();
  const tick = (now) => {
    const p = Math.min((now - t0) / duration, 1);
    const ease = 1 - Math.pow(1 - p, 3.2);
    const cur = startRot + (endRot - startRot) * ease;
    arrow.setAttribute("transform", `rotate(${(cur + 180) % 360} 160 160)`);
    if (p < 1) requestAnimationFrame(tick);
    else {
      arrowRot = endRot;
      onDone(((arrowRot % 360) + 360) % 360);
    }
  };
  requestAnimationFrame(tick);
}

function spinArrow(isAutoGold = false) {
  const ch = calcChance();
  const target = GIFTS.find(x => x.id === targetId);
  const my = goldChainActive ? goldChainItem : state.inventory.find(x => x.uid === myUid && !x.withdrawUntil);
  if (ch <= 0 || !target || !my || spinning) return;

  spinning = true;
  document.getElementById("btn-go").disabled = true;

  state.spinStreak = (state.spinStreak || 0) + 1;
  const forceGold = !isAutoGold && (state.spinStreak % GOLD_EVERY === 0);
  const zoneHalfDeg = (ch * 3.6) / 2;

  let stopModDeg = 0;
  if (forceGold) {
    const jitter = (Math.random() * 2 - 1) * Math.max(GOLD_HALF_DEG - 1.5, 0.5);
    stopModDeg = (jitter + 360) % 360;
  } else {
    const wantHit = Math.random() * 100 <= ch;
    const offset = wantHit
      ? (Math.random() * 2 - 1) * Math.max(zoneHalfDeg - 1.5, 0.5)
      : (Math.random() < 0.5 ? -1 : 1) * (Math.min(zoneHalfDeg + 10, 170) + Math.random() * Math.max(170 - zoneHalfDeg, 10));
    stopModDeg = (offset + 360) % 360;
  }

  document.getElementById("status").textContent = goldChainActive
    ? "GOLD X2: авто-прокрут..."
    : "Стрелка крутится...";

  animateArrowTo(stopModDeg, isAutoGold ? 2100 : 3100, (finalModDeg) => {
    const absOffset = Math.abs(signedBottomOffset(finalModDeg));
    const hitGold = absOffset <= GOLD_HALF_DEG;
    const win = hitGold || absOffset <= zoneHalfDeg;

    state.total++;

    if (hitGold) {
      state.defuseKits += 1;
      state.wins++;
      addXP(120);
      goldChainActive = true;
      goldChainChance = 50;
      goldChainItem = { ...(goldChainItem || my), price: Math.max((goldChainItem || my).price, target.price) };
      targetId = pickNextX2Target(goldChainItem.price).id;
      document.querySelectorAll(".mult").forEach(b => b.classList.toggle("active", +b.dataset.mult === 2));
      document.getElementById("status").innerHTML = `<span style="color:#fde047">ЗОЛОТО! +1 Дефуз-кит · Авто X2 (50%)</span>`;
      spinning = false;
      save(); renderSlots(); renderGrids(); renderRing();
      setTimeout(() => { if (!spinning && goldChainActive) spinArrow(true); }, 650);
      return;
    }

    if (win) {
      state.wins++;
      addXP(80);
      const wonItem = { uid: Date.now() + Math.random(), ...target };
      if (!goldChainActive) {
        state.inventory = state.inventory.filter(x => x.uid !== myUid);
        state.inventory.push(wonItem);
        myUid = null;
        document.getElementById("status").innerHTML = `<span style="color:var(--emerald)">УСПЕХ! Выпал ${target.name}</span>`;
        spinning = false;
        save(); renderSlots(); renderGrids(); renderRing();
        return;
      }

      goldChainItem = wonItem;
      targetId = pickNextX2Target(wonItem.price).id;
      document.getElementById("status").innerHTML = `<span style="color:var(--emerald)">GOLD X2 WIN! Дошёл до ${wonItem.name}, крутим дальше...</span>`;
      spinning = false;
      save(); renderSlots(); renderGrids(); renderRing();
      setTimeout(() => { if (!spinning && goldChainActive) spinArrow(true); }, 650);
      return;
    }

    if (state.defuseKits > 0) {
      state.defuseKits -= 1;
      addXP(25);
      document.getElementById("status").innerHTML = `<span style="color:#fde047">ДЕФУЗ-КИТ! Прогресс сохранён, крутим ещё раз</span>`;
      spinning = false;
      save(); renderSlots(); renderGrids(); renderRing();
      setTimeout(() => { if (!spinning) spinArrow(goldChainActive); }, 650);
      return;
    }

    addXP(20);
    if (goldChainActive) {
      const savedItem = goldChainItem || my;
      state.inventory = state.inventory.filter(x => x.uid !== myUid);
      state.inventory.push({ ...savedItem, uid: Date.now() + Math.random(), withdrawUntil: undefined });
      goldChainActive = false;
      goldChainItem = null;
      myUid = null;
      document.querySelectorAll(".mult").forEach(b => b.classList.remove("active"));
      document.getElementById("status").innerHTML = `<span style="color:#fde047">GOLD СТОП — забрал ${savedItem.name}</span>`;
    } else {
      state.inventory = state.inventory.filter(x => x.uid !== myUid);
      myUid = null;
      document.getElementById("status").innerHTML = `<span style="color:var(--rose)">НЕУДАЧА! Предмет сгорел</span>`;
    }
    spinning = false;
    save(); renderSlots(); renderGrids(); renderRing();
  });
}
