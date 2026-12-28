/* Roadmap · den egna ordningen, som räkning.
 *
 * Rena funktioner utan DOM och utan lagring, så att prov.ts kan köra dem som
 * de är. Motorn (motor.js) ritar, tar emot dragen och sparar.
 *
 * **Dokumentet äger posterna, sidan äger ordningen.** Det som sparas är två
 * saker: vilka poster som dragits till en annan fas, och i vilken följd en fas
 * ska stå. Båda bär med sig hur dokumentet såg ut när de sparades, och har
 * dokumentet ändrats på just den punkten sedan dess vinner dokumentet. Utan
 * den regeln hade ett gammalt drag legat kvar för alltid ovanpå en post som
 * sedan byggts klart, och en ny ordning i filen hade aldrig synts.
 *
 *   { faser: { nu: { lista: [nyckel…], bas: [nyckel…] } },
 *     flytt: { nyckel: { ur: 'sedan', till: 'nu' } } }
 *
 * `kall` är genomgående posterna i dokumentets ordning: [{ n: nyckel, fas }].
 */
  const ordEgen = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

  /** Rubriken som nyckel. Posterna har inget id, och rubriken är det de grep:as på. */
  function ordNycklar(rubriker) {
    const sedda = new Map();
    return rubriker.map(t => {
      const bas = 'p-' + String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 90);
      const nr = (sedda.get(bas) || 0) + 1;
      sedda.set(bas, nr);
      return nr === 1 ? bas : bas + '--' + nr;
    });
  }

  /** Det sparade, tvättat: bara det som har rätt form kommer vidare. */
  function ordTvatta(ra, fasOrdning) {
    const ut = { faser: {}, flytt: {} };
    const strangar = (l) => Array.isArray(l) ? [...new Set(l.filter(x => typeof x === 'string'))] : [];
    const faser = ra && ra.faser || {}, flytt = ra && ra.flytt || {};
    fasOrdning.forEach(f => {
      const v = ordEgen(faser, f) ? faser[f] : null;
      if (v && Array.isArray(v.lista)) ut.faser[f] = { lista: strangar(v.lista), bas: strangar(v.bas) };
    });
    Object.keys(flytt).forEach(n => {
      const v = flytt[n];
      if (n.startsWith('p-') && v && fasOrdning.includes(v.ur) && fasOrdning.includes(v.till) && v.ur !== v.till)
        ut.flytt[n] = { ur: v.ur, till: v.till };
    });
    return ut;
  }

  /** Alla poster i visad ordning, med den fas de visas i. */
  function ordRakna(kall, o, fasOrdning) {
    const fasFor = (p) => {
      const f = ordEgen(o.flytt, p.n) ? o.flytt[p.n] : null;
      return f && f.ur === p.fas ? f.till : p.fas;
    };
    const ut = [];
    fasOrdning.forEach(fas => {
      const har = kall.filter(p => fasFor(p) === fas).map(p => p.n);
      const sparad = ordEgen(o.faser, fas) ? o.faser[fas] : null;
      let ordnad = har;
      if (sparad) {
        // Har dokumentets egen ordning ändrats sedan listan sparades?
        const nuI = kall.filter(p => p.fas === fas).map(p => p.n);
        const bada = (l, m) => l.filter(n => m.includes(n)).join('\n');
        if (bada(nuI, sparad.bas) === bada(sparad.bas, nuI)) {
          ordnad = sparad.lista.filter(n => har.includes(n));
          // En post som tillkommit ställs efter den hon står efter i dokumentet.
          har.forEach((n, i) => {
            if (ordnad.includes(n)) return;
            let j = i - 1;
            while (j >= 0 && !ordnad.includes(har[j])) j--;
            ordnad.splice(j < 0 ? 0 : ordnad.indexOf(har[j]) + 1, 0, n);
          });
        }
      }
      ordnad.forEach(n => ut.push({ n, fas }));
    });
    return ut;
  }

  /**
   * En post till en ny plats. `plats` är `{ fore: nyckel }`, `{ efter: nyckel }`
   * eller tomt, som är sist. Ger ett nytt läge, eller samma om inget ändrades.
   */
  function ordFlytta(kall, o, fasOrdning, n, till, plats) {
    const nu = ordRakna(kall, o, fasOrdning);
    const post = nu.find(p => p.n === n), kalla = kall.find(p => p.n === n);
    if (!post || !kalla || !fasOrdning.includes(till)) return o;
    const forut = nu.filter(p => p.fas === till).map(p => p.n);
    const lista = forut.filter(x => x !== n);
    let i = lista.length;
    if (plats && plats.fore && lista.includes(plats.fore)) i = lista.indexOf(plats.fore);
    else if (plats && plats.efter && lista.includes(plats.efter)) i = lista.indexOf(plats.efter) + 1;
    lista.splice(i, 0, n);
    if (post.fas === till && lista.join('\n') === forut.join('\n')) return o;
    const ny = { faser: Object.assign({}, o.faser), flytt: Object.assign({}, o.flytt) };
    ny.faser[till] = { lista, bas: kall.filter(p => p.fas === till).map(p => p.n) };
    if (till === kalla.fas) delete ny.flytt[n]; else ny.flytt[n] = { ur: kalla.fas, till };
    return ny;
  }

  /** Det som skiljer två lägen, i den form `update` vill ha. `null` är borttaget. */
  function ordPatch(fran, till) {
    const patch = {};
    ['faser', 'flytt'].forEach(del => {
      new Set([...Object.keys(fran[del]), ...Object.keys(till[del])]).forEach(k => {
        const a = ordEgen(fran[del], k) ? fran[del][k] : null, b = ordEgen(till[del], k) ? till[del][k] : null;
        const form = (v) => v && (del === 'faser' ? JSON.stringify([v.lista, v.bas]) : v.ur + '>' + v.till);
        if (form(a) !== form(b)) (patch[del] = patch[del] || {})[k] = b;
      });
    });
    return Object.keys(patch).length ? patch : null;
  }

  /** Vad som skiljer sidan från dokumentet: flyttade poster och omkastade faser. */
  function ordSkillnad(kall, o, fasOrdning) {
    const nu = ordRakna(kall, o, fasOrdning);
    const ur = new Map(kall.map(p => [p.n, p.fas]));
    const flyttade = nu.filter(p => ur.get(p.n) !== p.fas).map(p => ({ n: p.n, fran: ur.get(p.n), till: p.fas }));
    const omkastade = fasOrdning.filter(fas => {
      const kvar = nu.filter(p => p.fas === fas && ur.get(p.n) === fas).map(p => p.n);
      return kvar.join('\n') !== kall.filter(p => kvar.includes(p.n)).map(p => p.n).join('\n');
    });
    // Listan en session behöver: fram till den sista posten som inte redan
    // står rätt. Svansen är som i dokumentet och behöver inte räknas upp.
    const berorda = fasOrdning.filter(f => omkastade.includes(f) || flyttade.some(x => x.till === f)).map(fas => {
      const lista = nu.filter(p => p.fas === fas).map(p => p.n);
      const dok = kall.filter(p => p.fas === fas && lista.includes(p.n)).map(p => p.n);
      let s = 0;
      while (s < lista.length && s < dok.length && lista[lista.length - 1 - s] === dok[dok.length - 1 - s]) s++;
      return { fas, lista: lista.slice(0, lista.length - s), resten: s };
    });
    return { flyttade, omkastade, berorda };
  }
