/* Roadmap · motorn. Tre vyer, sök, filter, gruppering, sortering och
   kanban-drag. Den känner inte till något projekt: allt sådant kommer ur
   K (konfig.js) och ITEMS (data.js), som byggs in före den här filen.
   Se verktyg/roadmap/README.md. */
  // Motorn känner inte till något projekt. Allt den behöver kommer ur K
  // (konfig.js) och ITEMS (data.js), som båda byggs in före den här filen.
  // Aliasen finns för att kroppen nedan ska vara ordagrant den som körde
  // före uppdelningen — en omdöpning här hade blivit en diff överallt.
  // REPO och REGLER har inga alias: de deklareras i konfigen, och ett
  // andra const med samma namn i samma svep stoppar hela sidan.
  const FAS = K.faser;
  const FAS_ORDNING = K.fasOrdning;
  const OMRADE_ORDNING = K.omradeOrdning;
  const PRIO_ORDNING = K.prioOrdning;
  const VAL_NYCKEL = K.nyckel + '-val';
  const TEMA_NYCKEL = K.nyckel + '-tema';
  /**
   * Flaggan «obesvarad»: en post vars nästa steg inte är ett bygge.
   *
   * Den är ett **tillstånd på posten och inte en fas**, eftersom frågan eller
   * väntan hör till den leverans den blockerar. Låg den som en egen fas gick
   * det inte att se vad den stod i vägen för — bara att den fanns.
   *
   * Två lägen, inte ett: «fraga» är nästa steg ett svar från någon i teamet,
   * «extern» är nästa steg någon utanför det — en leverantör, en myndighet, en
   * kund. Skillnaden är vem som håller bollen, och den påverkar vad man gör
   * medan man väntar, så den förtjänar sitt eget läge i stället för att gömmas
   * i beskrivningen.
   *
   * Etiketterna är projektets, med ett förval vardera: motorn känner inget
   * projekt, men «öppen fråga» och «väntar på extern part» är allmänna nog
   * begrepp för att inte kräva konfiguration av den som bara vill komma igång.
   */
  const OBESVARAD = Object.assign(
    { label: 'Öppen fråga', desc: 'Nästa steg är ett svar, inte kod. Den blockerar leveransen den står i.', color: 'var(--serious)' },
    K.obesvarad || {},
  );
  const OBESVARAD_EXTERN = Object.assign(
    { label: 'Väntar på extern part', desc: 'Nästa steg ligger hos någon utanför teamet, inte hos oss. Den blockerar leveransen den står i.', color: 'var(--warn)' },
    K.obesvaradExtern || {},
  );
  const OBESVARAD_LAGE = { fraga: OBESVARAD, extern: OBESVARAD_EXTERN };

  /**
   * Vilket läge posten bär: `'fraga'`, `'extern'`, eller `null` om ingen
   * flagga är satt.
   *
   * `obesvarad: true` är kvar som ett alias för `'fraga'` — den stavningen är
   * vad varje post som redan finns bär, i alla tre projekten, och den ska
   * fortsätta betyda samma sak efter den här ändringen.
   */
  function obesvaradLage(it) {
    if (it.obesvarad === true || it.obesvarad === 'fraga') return 'fraga';
    if (it.obesvarad === 'extern') return 'extern';
    return null;
  }

  /**
   * Snabbvalet «Skippa»: ett klick i vilken vy som helst som lägger posten i
   * den fas projektet använder för det aktivt bortvalda.
   *
   * Motorn känner inget projekt, men **`levererat` och `uteslutet` är
   * tillstånd och inte leveranser** — de två nycklarna är redan en konvention
   * i konfigen, och `uteslutet` är därför förvalet här. Ett projekt som kallar
   * hinken något annat pekar om den med `K.skippa`.
   *
   * `ord` är verbet på knappen och `fas` är hinken den lägger posten i. Saknas
   * hinken i `K.faser` ritas snabbvalet inte alls — hellre ingen knapp än en
   * knapp som pekar på en fas som inte finns.
   */
  const SKIPPA = Object.assign({ fas: 'uteslutet', ord: 'Skippa' }, K.skippa || {});
  const kanSkippa = (it) => !!FAS[SKIPPA.fas] && it.fas !== SKIPPA.fas;

  /**
   * Faserna delade i två sorter: **leveranser och tillstånd**.
   *
   * Konfigen säger det redan, utan att ha ett fält för det: `levererat` och
   * `uteslutet` är tillstånd, resten är leveranser, och den första leveransen
   * är per definition den som pågår. Ett projekt som döpt om den bortvalda
   * hinken pekar om den med `K.skippa.fas`, så den räknas hit också.
   *
   * Delningen finns för att de två sorterna ska kunna behandlas olika i
   * översikten: leveranserna är det man prioriterar mellan och ligger framme,
   * tillstånden är det avslutade och ligger bakom en fällning.
   */
  const ARKIV_FASER = FAS_ORDNING.filter(
    k => k === 'levererat' || k === 'uteslutet' || k === SKIPPA.fas);
  const LEVERANSER = FAS_ORDNING.filter(k => !ARKIV_FASER.includes(k));
  /** Den pågående leveransen: den första som inte är ett tillstånd. */
  const PAGAENDE = LEVERANSER[0] || null;
  const arArkiv = (fas) => ARKIV_FASER.includes(fas);

  /** Prioritetsorden i konfigens egen ordning — motorn hittar inte på några. */
  const PRIO_ORD = Object.keys(PRIO_ORDNING || {})
    .sort((a, b) => PRIO_ORDNING[a] - PRIO_ORDNING[b]);
  const prioRang = (it) => PRIO_ORDNING[it.prio] ?? 99;

  const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;' }[c]));

  // Escapa och markera sökträffar — skiftlägesokänsligt, alla förekomster.
  function hl(text) {
    const e = esc(text);
    if (!fraga) return e;
    const q = esc(fraga);
    const lc = e.toLowerCase(), ql = q.toLowerCase();
    let ut = '', pos = 0, i = lc.indexOf(ql);
    if (i === -1) return e;
    while (i !== -1) {
      ut += e.slice(pos, i) + '<mark>' + e.slice(i, i + q.length) + '</mark>';
      pos = i + q.length;
      i = lc.indexOf(ql, pos);
    }
    return ut + e.slice(pos);
  }

  /**
   * Fetstil, kursiv och kod i en beskrivning.
   *
   * **Körs på en redan escapad sträng**, aldrig på rå text — det är hela
   * skyddet. `esc` har då gjort om varje `<` till `&lt;`, så den enda HTML som
   * kan finnas i resultatet är de taggar som skrivs här. Vänd på ordningen och
   * en beskrivning blir en väg in för godtycklig HTML.
   *
   * Strängen kan innehålla `<mark>` från `hl`, och det gör ingen skada:
   * uttrycken matchar inte över en asterisk, och taggarna har inga.
   *
   * Tre former, medvetet inte fler. En roadmap-post är en mening om vad som
   * ska byggas, inte ett dokument — rubriker, listor och länkar hör hemma i
   * filen posten kommer ur, och `k` pekar dit.
   */
  function md(escapat) {
    return escapat
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
      .replace(/(^|[\s(«"'—–])\*([^*\n]+)\*(?=$|[\s)»"'.,;:!?—–])/g, '$1<i>$2</i>');
  }


  // ── Den egna ordningen ──────────────────────────────────────────
  /**
   * `K.sparaOrdning` låter läsaren dra korten i valfri ordning, också inom en
   * fas, och sidan minns det. Räkningen står i ordning.js; här bor läget.
   *
   * Lagringen är artefaktens egen databas (`db`). Den finns bara i en
   * publicerad sida som deklarerat den, kommer först en stund efter att sidan
   * ritats, och kan utebli helt. **Sidan ritas därför alltid utan den**, och
   * utan den beter sig Kanban precis som för ett projekt som inte slagit på
   * ordningen: ett släpp i en annan kolumn öppnar en session.
   *
   *   av      projektet har inte slagit på det
   *   vantar  lagringen har inte svarat än: visa, men låt ingen ändra
   *   klar    det sparade är läst och går att ändra
   *   lasbar  läsaren får se ordningen men inte ändra den
   *   saknas  ingen lagring i den här vyn
   *   bruten  lagringen försvann medan sidan var öppen
   */
  let ordLage = K.sparaOrdning === true ? 'vantar' : 'av';
  const ORD_PA = ordLage !== 'av';
  const ORD_DOKUMENT = 'ordning/roadmap';
  /** Fasen i dokumentet. `it.fas` är fasen som visas, och den kan vara flyttad. */
  const ordKallfas = new Map(ITEMS.map(it => [it, it.fas]));
  const ordNamn = ordNycklar(ITEMS.map(it => it.t));
  const ordPost = new Map(ITEMS.map((it, i) => [ordNamn[i], it]));
  const ordNyckel = new Map(ITEMS.map((it, i) => [it, ordNamn[i]]));
  const ordKall = ITEMS.map((it, i) => ({ n: ordNamn[i], fas: it.fas }));
  let ordNu = { faser: {}, flytt: {} };     // det som visas
  let ordSparad = ordNu;                    // det lagringen senast bekräftat
  let ordHistorik = [];                     // för «Ångra», bara det här besöket
  let ordSparar = false, ordFel = false, ordSen = false, ordNyss = false;
  let ordRef = null, ordFinns = false, ordVantandeSnap = null;
  const kanOrdna = () => ordLage === 'klar';

  /** Räknar fram ordningen och ställer ITEMS i den. Alla vyer läser ITEMS. */
  function ordTillampa() {
    if (!ORD_PA) return;
    ITEMS.splice(0, ITEMS.length, ...ordRakna(ordKall, ordNu, FAS_ORDNING).map(p => {
      const it = ordPost.get(p.n);
      it.fas = p.fas;
      return it;
    }));
  }

  /**
   * Hela skillnaden mot dokumentet, som en uppgift till en session. Det är så
   * ordningen kommer tillbaka dit posterna bor; sidan skriver aldrig dit själv.
   */
  function ordPrompt() {
    const d = ordSkillnad(ordKall, ordNu, FAS_ORDNING);
    const t = (n) => ordPost.get(n).t;
    const rader = [];
    if (d.flyttade.length) {
      rader.push('Flytta mellan faserna:');
      d.flyttade.forEach(x => rader.push(`- "${t(x.n)}": från ${FAS[x.fran].label} till ${FAS[x.till].label}`));
      if (d.flyttade.some(x => x.till === SKIPPA.fas))
        rader.push(`Fråga mig varför det som hamnar i ${FAS[SKIPPA.fas].label} valdes bort, och skriv in skälet.`);
      rader.push('');
    }
    d.berorda.forEach(b => {
      rader.push(`Ordningen i ${FAS[b.fas].label}:`);
      b.lista.forEach((n, i) => rader.push(`${i + 1}. ${t(n)}`));
      if (b.resten) rader.push(`Därefter ${b.resten === 1 ? 'den sista posten' : `de övriga ${b.resten}`} som förut.`);
      rader.push('');
    });
    const lista = rader.join('\n').trim();
    return K.prompt.ordning ? K.prompt.ordning(lista, FAS)
      : `Jag har ändrat ordningen på roadmapsidan. För in den i det dokument posterna kommer ur, ` +
        `och ändra ingenting annat.\n\n${lista}\n\n${K.regler || ''}`.trimEnd();
  }

  function ordRitaRad() {
    const rad = document.getElementById('ordningsrad');
    if (!rad) return;
    const d = ORD_PA ? ordSkillnad(ordKall, ordNu, FAS_ORDNING) : null;
    const skiljer = !!d && (d.flyttade.length > 0 || d.omkastade.length > 0);
    rad.hidden = !(ordFel || (ORD_PA && ordLage !== 'vantar' && ordLage !== 'saknas' && (skiljer || ordNyss || ordHistorik.length)));
    if (rad.hidden) return;
    const delar = [];
    if (d.flyttade.length) delar.push(`${d.flyttade.length} ${d.flyttade.length === 1 ? 'flyttad post' : 'flyttade poster'}`);
    if (d.omkastade.length) delar.push('ny ordning i ' + d.omkastade.map(f => FAS[f].label).join(', '));
    const status = ordFel ? 'Inte sparat.' : ordSparar ? 'Sparar …' : ordLage === 'bruten' ? 'Kontakten är bruten.' : 'Sparat.';
    const text = ordFel ? 'Ändringen ligger kvar här tills du försöker igen.'
      : ordLage === 'bruten' ? 'Ladda om sidan för att kunna ändra ordningen igen.'
      : skiljer ? `Skiljer sig från dokumentet: ${delar.join(', ')}.` : 'Samma ordning som i dokumentet.';
    document.getElementById('ordning-text').innerHTML = `<b>${status}</b> ${esc(text)}`;
    rad.toggleAttribute('data-fel', ordFel || ordLage === 'bruten');
    document.getElementById('ordning-igen').hidden = !ordFel;
    document.getElementById('ordning-angra').hidden = !(kanOrdna() && ordHistorik.length);
    document.getElementById('ordning-aterstall').hidden = !(kanOrdna() && skiljer);
    const lanken = document.getElementById('ordning-for-in');
    lanken.hidden = !skiljer || ordFel;
    if (skiljer) lanken.href = lank(ordPrompt());
  }

  /** Byter läge, ritar direkt och sparar efteråt. */
  function ordSatt(ny) {
    ordNu = ny;
    ordTillampa();
    ordSpara();
    ritaAllt();
  }
  function ordAndra(ny) {
    if (ny === ordNu || !kanOrdna()) return false;
    ordHistorik.push(ordNu);
    ordSatt(ny);
    return true;
  }
  const ordFlyttaPost = (it, till, plats) =>
    ordAndra(ordFlytta(ordKall, ordNu, FAS_ORDNING, ordNyckel.get(it), till, plats));

  /**
   * En skrivning i taget. Dras fler kort medan en pågår skrivs skillnaden
   * efteråt, i ett svep, och bara de faser som rörts: två personer som ordnar
   * varsin fas skriver då inte över varandra.
   */
  async function ordSpara() {
    if (ordSparar || !ordRef) return;
    ordSparar = true; ordFel = false;
    const lageForut = ordLage;
    let omforsok = 0;
    for (;;) {
      const mal = ordNu, patch = ordPatch(ordSparad, mal);
      if (!patch) break;
      ordVantandeSnap = null;
      try {
        if (ordFinns) await ordRef.update(patch);
        else await ordRef.set({ faser: mal.faser, flytt: mal.flytt });
        ordFinns = true; ordSparad = mal; ordNyss = true; omforsok = 0;
      } catch (e) {
        const kod = e && e.code;
        if (kod === 'invalid_argument' && ordFinns) { ordFinns = false; continue; } // borttaget av någon annan
        if (kod === 'invalid_argument') {   // läsaren får inte skriva
          ordLage = 'lasbar'; ordNu = ordSparad; ordHistorik = []; ordTillampa();
          break;
        }
        if (kod === 'unavailable' && omforsok++ < 1) {
          await new Promise(k => setTimeout(k, 400 + Math.random() * 800));
          continue;
        }
        ordFel = true;
        break;
      }
    }
    ordSparar = false;
    const snap = ordVantandeSnap; ordVantandeSnap = null;
    if (snap && !ordFel) ordTaEmot(snap);
    // Korten står redan rätt; bara raden har något nytt att säga. Att rita om
    // allt här hade dessutom ryckt undan ett drag som hunnit börja.
    if (ordLage !== lageForut) ritaAllt(); else ordRitaRad();
  }

  /** Det lagringen säger. Väntar medan något dras eller sparas. */
  function ordTaEmot(snap) {
    if (ordSparar || ordFel || drag) { ordVantandeSnap = snap; return; }
    const sakert = !(snap.metadata && snap.metadata.fromCache);
    if (!sakert && !snap.exists) return;    // en tom kopia säger inget om vad som är sparat
    const ny = ordTvatta(snap.exists ? snap.data() : null, FAS_ORDNING);
    const forut = ordLage;
    if (sakert) {
      ordFinns = snap.exists; ordSen = false;
      if (ordLage === 'vantar') ordLage = 'klar';
    }
    const nytt = !!ordPatch(ordNu, ny);
    ordSparad = ny;
    if (nytt) { ordNu = ny; ordHistorik = []; ordTillampa(); }
    if (nytt || forut !== ordLage) ritaAllt();
  }

  async function ordStarta() {
    if (!ORD_PA) return;
    document.getElementById('fot-ordning').hidden = false;
    let db = null;
    if (window.claude && typeof window.claude.use === 'function') {
      setTimeout(() => { if (ordLage === 'vantar') { ordSen = true; ritaKanban(); } }, 10000);
      try { db = await window.claude.use('db'); } catch (e) { db = null; }
    }
    if (!db) { ordLage = 'saknas'; ritaAllt(); return; }
    ordRef = db.doc(ORD_DOKUMENT);
    ordRef.onSnapshot(ordTaEmot, () => { ordLage = 'bruten'; ritaAllt(); });
  }

  // ── Djuplänkar · öppnar en session med posten förifylld ──────────
  // Prompten skickas inte automatiskt, och texten i den hör till projektet,
  // inte till motorn — den står i konfigens prompt-block.
  const lank = (prompt) => 'https://claude.ai/code?' + new URLSearchParams({ prompt, repositories: K.repo }).toString();

  /**
   * Posten i klartext, lagd sist i varje prompt.
   *
   * Konfigens prompttexter är korta av en anledning: de skrivs en gång och ska
   * gå att läsa. Men en session som bara får «jag vill jobba på "X"» får en
   * rubrik och ingenting annat — **beskrivningen, som är hela innehållet i en
   * roadmap-post, följde inte med**, och sessionen börjar med att gissa eller
   * med att leta. Det är motorn som har posten, så det är motorn som lägger på
   * fakta; konfigen får fortsätta handla om vad sessionen ska göra.
   *
   * Blocket är märkt och står sist, så att det går att läsa som en bilaga och
   * inte blandas ihop med uppdraget. Ett projekt som hellre skriver sina egna
   * fakta stänger av det med `promptKontext: false` i konfigen.
   */
  function promptKontext(it) {
    const f = FAS[it.fas];
    const urFas = ordKallfas.get(it);
    const rader = [
      '',
      '--- Posten, ur roadmapen ---',
      `Rubrik: ${it.t}`,
      `Beskrivning: ${it.d}`,
      `Leverans: ${f.label}${f.desc ? ` — ${f.desc}` : ''}`,
      `Område: ${it.omr}`,
    ];
    if (urFas && urFas !== it.fas)
      rader.push(`Obs: posten är flyttad på sidan. I dokumentet står den ännu i ${FAS[urFas].label}.`);
    if (it.prio) rader.push(`Prio: ${it.prio} (ordningen inom ${f.label}, inte mellan leveranser)`);
    rader.push(`Källa: ${it.k} — posten kommer därifrån, så det dokumentet ändras först.`);
    const lage = obesvaradLage(it);
    if (lage) rader.push(`Flagga: ${OBESVARAD_LAGE[lage].label} — ${OBESVARAD_LAGE[lage].desc}`);
    return rader.join('\n');
  }
  const medKontext = (text, it) => K.promptKontext === false ? text : `${text}\n${promptKontext(it)}`;

  const sessionURL = (it) => lank(medKontext(K.prompt.session(it, FAS), it));
  const flyttURL   = (it, till) => lank(medKontext(K.prompt.flytt(it, till, grupp, FAS), it));

  // ── Läge ────────────────────────────────────────────────────────
  let fasFilter = null;
  let obesvaradFilter = null; // null | 'fraga' | 'extern'
  let prioFilter = null; // null | ett ord ur K.prioOrdning
  let visaArkiv = false; // «Klart & bortvalt» utfällt
  /**
   * «Nästa upp» — en lins och inte ett filter.
   *
   * Den pågående leveransen, minus det som väntar på svar, sorterat på prio.
   * Det är frågan man öppnar sidan för, och den gick förut inte att ställa
   * alls: prio fanns bara att sortera på i tabellen, aldrig att välja på.
   *
   * Linsen ersätter de andra filtren i stället för att läggas ovanpå dem —
   * annars blir «Nästa upp» plus en vald fas ett tomt urval som ingen
   * begärde. Den säger alltid själv vad den gör, på filterraden under.
   */
  let linsen = false;
  let fraga = '';        // normaliserad sökning
  let fragaRa = '';      // som skriven, för visning
  let vy = 'kort';       // 'kort' | 'tabell' | 'kanban'
  let grupp = 'tid';     // 'tid' (fas) | 'omrade'
  let dragIndex = null;
  // Sant medan ett kanbankort dras. Rubriken öppnar panelen, och utan den här
  // skulle ett släpp som råkar bli ett klick göra båda sakerna. Flaggan nollas
  // både av `dragend` och av nästa `pointerdown`: fastnade den skulle rubriken
  // sluta öppna panelen — tyst, och för alltid.
  let dragPagar = false;
  let sortNyckel = 'fas';
  let sortRiktning = 'asc';

  function sparaVal() {
    try { localStorage.setItem(VAL_NYCKEL, JSON.stringify({ vy, grupp, sortNyckel, sortRiktning })); }
    catch (e) { /* lagring kan vara blockerad — strunta */ }
  }
  function lasVal() {
    try {
      const p = JSON.parse(localStorage.getItem(VAL_NYCKEL) || '{}');
      if (['kort', 'tabell', 'kanban'].includes(p.vy)) vy = p.vy;
      if (p.grupp === 'tid' || p.grupp === 'omrade') grupp = p.grupp;
      if (['rubrik', 'fas', 'omrade', 'prio'].includes(p.sortNyckel)) sortNyckel = p.sortNyckel;
      if (p.sortRiktning === 'asc' || p.sortRiktning === 'desc') sortRiktning = p.sortRiktning;
    } catch (e) { /* trasig lagring — behåll standard */ }
  }

  const traffar = (it) => {
    if (!fraga) return true;
    const lage = obesvaradLage(it);
    return (it.t + ' ' + it.d + ' ' + it.omr + ' ' + it.k + ' ' + FAS[it.fas].label +
      (lage ? ' ' + OBESVARAD_LAGE[lage].label : '')).toLowerCase().includes(fraga);
  };

  /**
   * Urvalet, i den ordning filtren är tänkta att läsas.
   *
   * **Det avslutade är dolt som förval** — levererat och bortvalt ska inte
   * konkurrera med det som återstår. En sökning, en vald hink eller en utfälld
   * «Klart & bortvalt» tar fram det igen.
   */
  const synliga = () => {
    if (linsen) {
      return ITEMS
        .filter(i => i.fas === PAGAENDE && !obesvaradLage(i))
        .filter(traffar)
        // Har projektet en egen ordning är det den som gäller: ITEMS står redan i den.
        .sort((a, b) => ORD_PA ? 0 : (prioRang(a) - prioRang(b)) || a.t.localeCompare(b.t, 'sv'));
    }
    return (fasFilter ? ITEMS.filter(i => i.fas === fasFilter)
      : ITEMS.filter(i => fraga || visaArkiv || !arArkiv(i.fas)))
      .filter(i => !obesvaradFilter || obesvaradLage(i) === obesvaradFilter)
      .filter(i => !prioFilter || i.prio === prioFilter)
      .filter(traffar);
  };

  /** Brickan som säger att posten är obesvarad. Tom sträng när den inte är det. */
  function obesvaradHTML(it) {
    const lage = obesvaradLage(it);
    if (!lage) return '';
    const o = OBESVARAD_LAGE[lage];
    return `<span class="obesvarad${lage === 'extern' ? ' extern' : ''}" title="${esc(o.desc)}">${esc(o.label)}</span>`;
  }

  function prioHTML(it, tom) {
    if (!it.prio) return tom ? '<span class="t-tom">—</span>' : '';
    return `<span class="prio" data-p="${it.prio}" title="Prioritet: ${it.prio}">` +
      `<span class="staplar"><i></i><i></i><i></i></span><span class="ord">${it.prio}</span></span>`;
  }

  /**
   * Snabbvalet, ritat i alla tre vyerna.
   *
   * Det öppnar panelen med hinken redan omställd i utkastet — det vill säga
   * **samma mekanik och samma skydd mot att trycka fel som en flytt i
   * Kanban**, inte en genväg förbi dem. Sidan sparar ingenting, så ett klick
   * som direkt öppnat en session hade varit det enda stället i motorn där ett
   * misstag inte gick att ta tillbaka innan det lämnade sidan.
   *
   * `klass` skiljer bara på formen i de tre vyerna; beteendet är ett.
   */
  function skippaHTML(it, klass, text) {
    if (!kanSkippa(it)) return '';
    return `<button type="button" class="${klass}" draggable="false" data-skippa="${ITEMS.indexOf(it)}" ` +
      `title="${esc(SKIPPA.ord)} — lägger posten i «${esc(FAS[SKIPPA.fas].label)}». Du får se ändringen innan sessionen öppnas." ` +
      `aria-label="${esc(SKIPPA.ord)} ${esc(it.t)}">${text}</button>`;
  }

  /** Pennan · öppnar posten i panelen med rubrik och beskrivning redigerbara. */
  function andraHTML(it, klass, text) {
    return `<button type="button" class="${klass}" draggable="false" data-andra="${ITEMS.indexOf(it)}" ` +
      `title="Ändra rubrik, beskrivning, leverans, område eller prio" ` +
      `aria-label="Ändra ${esc(it.t)}">${text}</button>`;
  }

  function kortHTML(it) {
    const f = FAS[it.fas];
    return `
      <article class="kort" style="--c:${f.color}">
        <h3 role="button" tabindex="0" data-oppna="${ITEMS.indexOf(it)}"
            aria-label="Öppna posten ${esc(it.t)}">${hl(it.t)}</h3>
        <p class="brod">${md(hl(it.d))}</p>
        <div class="fot">
          <span class="bricka"><span class="bprick"></span>${f.label}</span>
          ${obesvaradHTML(it)}
          ${prioHTML(it, false)}
          <span class="kategori">${hl(it.omr)}</span>
        </div>
        <p class="kalla" style="margin:0"><b>Källa</b> · ${hl(it.k)}</p>
        <div class="atgarder">
          <a class="starta" href="${esc(sessionURL(it))}" target="_blank" rel="noopener"
             title="Öppnar claude.ai/code med en förifylld prompt — du granskar den innan sessionen startar">
            Starta session <span class="pil" aria-hidden="true">→</span>
          </a>
          ${skippaHTML(it, 'skippa', esc(SKIPPA.ord) + ' <span aria-hidden="true">⊘</span>')}
          ${andraHTML(it, 'andra', 'Ändra ✎')}
        </div>
      </article>`;
  }

  function grupperna(items) {
    if (grupp === 'omrade') {
      const omr = [...new Set([...OMRADE_ORDNING, ...items.map(i => i.omr)])];
      return omr.map(o => ({ nyckel: o, label: o, farg: null, items: items.filter(i => i.omr === o) }))
        .filter(g => g.items.length);
    }
    return FAS_ORDNING.map(k => ({ nyckel: k, label: FAS[k].label, farg: FAS[k].color, items: items.filter(i => i.fas === k) }))
      .filter(g => g.items.length);
  }

  function ritaKort() {
    const el = document.getElementById('panel-kort');
    const items = synliga();
    if (!items.length) { el.innerHTML = tomtHTML(); return; }
    el.innerHTML = grupperna(items).map(g => {
      const inre = grupp === 'omrade'
        ? [...g.items].sort((a, b) => FAS_ORDNING.indexOf(a.fas) - FAS_ORDNING.indexOf(b.fas))
        : g.items;
      const spar = (grupp === 'tid' && g.nyckel === 'nartid') ? '<span class="spar">näst på tur</span>' : '';
      return `
        <section class="faltgrupp">
          <div class="faltgrupp-huvud" style="--c:${g.farg || 'var(--accent)'}">
            <span class="hprick" aria-hidden="true"></span>
            <h2>${esc(g.label)}</h2>
            ${spar}
            <span class="antal">${g.items.length} ${g.items.length === 1 ? 'post' : 'poster'}</span>
          </div>
          <div class="rutnat">${inre.map(kortHTML).join('')}</div>
        </section>`;
    }).join('');
  }

  function tomtHTML() {
    return `
      <div class="tomt">
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="11" cy="11" r="7" stroke="currentColor" stroke-width="2"></circle>
          <path d="M20 20l-3.2-3.2" stroke="currentColor" stroke-width="2" stroke-linecap="round"></path>
        </svg>
        <div>Ingenting matchar <b>"${esc(fragaRa)}"</b>.
          <span class="lapp">Prova ett kortare ord, eller rensa sökningen för att se hela roadmapen.</span>
        </div>
      </div>`;
  }

  /**
   * Ett chip i filterraden. `c` är färgen, `ring` ritar en ihålig prick.
   *
   * Formen bär sorten, och det är hela poängen med den: **fylld prick =
   * leverans** (hinkarna utesluter varandra), **ihålig prick och streckad ram
   * = flagga** (filtrerar på tvären), **tyst = det avslutade**. Nio likadana
   * rutor kunde inte säga det, och man fick prova sig fram till vilken sort
   * man klickat på.
   */
  function chipHTML(o) {
    const prick = o.ring
      ? '<span class="ring" aria-hidden="true"></span>'
      : (o.c ? `<span class="prick" style="background:${o.c}" aria-hidden="true"></span>` : '');
    return `<button type="button" class="fchip${o.klass ? ' ' + o.klass : ''}" ` +
      `data-chip="${esc(o.k)}" aria-pressed="${!!o.pa}"` +
      (o.c ? ` style="--c:${o.c}"` : '') +
      (o.titel ? ` title="${esc(o.titel)}"` : '') + '>' +
      prick + esc(o.label) +
      (o.n === undefined ? '' : ` <span class="n">${o.n}</span>`) + '</button>';
  }

  /**
   * Översikten: **en rad, inte nio rutor**.
   *
   * Rutorna var ett inventarium — de svarade på «hur många ligger var», och
   * tog två rader och ett par hundra pixlar på att göra det, innan en enda
   * post syntes. Raden svarar på samma fråga i förbigående och lämnar plats åt
   * den fråga man faktiskt kom med: vad tar jag härnäst.
   *
   * Ryms raden inte i bredden scrollar den i sidled, som tabellen — den bryter
   * aldrig, eftersom en radbrytning som hamnar mitt i en sort säger något
   * falskt om vad sakerna är.
   */
  function ritaOversikt() {
    const ov = document.getElementById('oversikt');
    let html = '';

    // Linsen först: den är inte ett filter bland de andra, och står därför
    // före avdelaren och ser annorlunda ut.
    if (PAGAENDE) {
      html += `<button type="button" class="lins" id="lins" aria-pressed="${linsen}" ` +
        `title="${esc(FAS[PAGAENDE].label)} — utan det som väntar på svar, ${ORD_PA ? 'i din ordning' : 'sorterat på prio'}">` +
        'Nästa upp</button><span class="avdelare" aria-hidden="true"></span>';
    }

    const inget = !fasFilter && !obesvaradFilter && !prioFilter && !linsen;
    html += chipHTML({ k: '', label: 'Alla', n: ITEMS.length, pa: inget, klass: 'allt',
      titel: 'Visa allt — rensar filtren' });

    LEVERANSER.forEach(k => {
      const n = ITEMS.filter(i => i.fas === k).length;
      if (!n) return;
      html += chipHTML({ k: 'fas:' + k, label: FAS[k].label, n: n, c: FAS[k].color,
        pa: fasFilter === k && !linsen,
        titel: `${FAS[k].desc} Klicka för att visa bara ${FAS[k].label.toLowerCase()}.` });
    });

    // Flaggorna filtrerar på tvären mot hinkarna — en fråga har både en
    // leverans och ett av de här tillstånden — så de utesluter inte varandra,
    // och de räknas **inom det valda**. Att fyra av fem öppna frågor ligger i
    // den leverans som pågår är det som gör talet användbart; «5 totalt» sa
    // bara att de fanns.
    const inom = fasFilter ? ITEMS.filter(i => i.fas === fasFilter)
      : ITEMS.filter(i => visaArkiv || !arArkiv(i.fas));
    let avdelad = false;
    for (const lage of ['fraga', 'extern']) {
      if (!ITEMS.some(i => obesvaradLage(i) === lage)) continue;
      const o = OBESVARAD_LAGE[lage];
      if (!avdelad) { html += '<span class="avdelare" aria-hidden="true"></span>'; avdelad = true; }
      html += chipHTML({ k: 'flagga:' + lage, label: o.label,
        n: inom.filter(i => obesvaradLage(i) === lage).length,
        c: o.color, ring: true, klass: 'flagga',
        pa: obesvaradFilter === lage && !linsen,
        titel: `${o.desc} Talet räknar inom det valda urvalet.` });
    }

    // Det avslutade sist, bakom en fällning: tillstånd, inte leveranser.
    const arkiv = ARKIV_FASER.filter(k => ITEMS.some(i => i.fas === k));
    if (arkiv.length) {
      html += '<span class="avdelare" aria-hidden="true"></span>';
      if (visaArkiv) {
        arkiv.forEach(k => {
          html += chipHTML({ k: 'fas:' + k, label: FAS[k].label,
            n: ITEMS.filter(i => i.fas === k).length, c: FAS[k].color,
            pa: fasFilter === k && !linsen, titel: FAS[k].desc });
        });
        html += chipHTML({ k: 'arkiv', label: 'Dölj', klass: 'tyst', titel: 'Fäll ihop det avslutade igen' });
      } else {
        const n = ITEMS.filter(i => arArkiv(i.fas)).length;
        html += chipHTML({ k: 'arkiv', label: `Klart & bortvalt ${n} ▾`, klass: 'tyst',
          titel: 'Det avslutade är dolt som förval — klicka för att ta fram det' });
      }
    }

    ov.innerHTML = html;
    const lins = document.getElementById('lins');
    if (lins) lins.addEventListener('click', () => {
      linsen = !linsen;
      if (linsen) { fasFilter = null; obesvaradFilter = null; prioFilter = null; visaArkiv = false; }
      ritaAllt();
    });
    ov.querySelectorAll('.fchip').forEach(btn => btn.addEventListener('click', () => {
      const k = btn.dataset.chip;
      linsen = false;
      if (k === 'arkiv') {
        visaArkiv = !visaArkiv;
        if (!visaArkiv && arArkiv(fasFilter)) fasFilter = null;
      } else if (k.startsWith('flagga:')) {
        const lage = k.slice(7);
        obesvaradFilter = obesvaradFilter === lage ? null : lage;
      } else if (k === '') {
        fasFilter = null; obesvaradFilter = null; prioFilter = null;   // «Alla» rensar allt
      } else {
        const fas = k.slice(4);
        fasFilter = fasFilter === fas ? null : fas;
      }
      ritaAllt();
    }));
  }

  /**
   * Prio-filtret · det som saknades för att kunna prioritera.
   *
   * Posterna har burit `prio` hela tiden och tabellen har kunnat sortera på
   * den, men det gick inte att **välja** på den någonstans — alltså fanns den
   * axel man prioriterar längs inte i vyerna. Orden och deras ordning kommer
   * ur `K.prioOrdning`; motorn hittar inte på några egna, och ett projekt utan
   * prioOrdning får ingen kontroll alls i stället för en tom.
   */
  function ritaPrioFilter() {
    const blk = document.getElementById('prio-blk');
    const seg = document.getElementById('prio-filter');
    if (!blk || !seg) return;
    if (!PRIO_ORD.length) { blk.hidden = true; return; }
    blk.hidden = false;
    seg.innerHTML = [''].concat(PRIO_ORD).map(p =>
      `<button type="button" data-prio="${esc(p)}" aria-pressed="${(prioFilter || '') === p && !linsen}">` +
      `${p === '' ? 'Alla' : esc(p)}</button>`).join('');
    seg.querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
      linsen = false;
      prioFilter = b.dataset.prio || null;
      ritaAllt();
    }));
  }

  /** Filterraden i ord — varje urval förklarar sig självt, linsen först. */
  function ritaFilterrad() {
    const el = document.getElementById('filterrad');
    if (linsen) {
      const blockerade = ITEMS.filter(i => i.fas === PAGAENDE && obesvaradLage(i)).length;
      el.hidden = false;
      el.innerHTML = `<b>Nästa upp</b> — ${esc(FAS[PAGAENDE].label)}, utan det som väntar på svar, ` +
        (ORD_PA ? 'i din ordning.' : 'sorterat på prio.') +
        (blockerade ? ` ${blockerade} blockerade ${blockerade === 1 ? 'post är' : 'poster är'} undantagna.` : '') +
        ` Klicka «Nästa upp» igen, eller «Alla», för att rensa.`;
      return;
    }
    const delar = [];
    if (fasFilter) delar.push(`<b>${FAS[fasFilter].label}</b> — ${esc(FAS[fasFilter].desc)}`);
    if (obesvaradFilter) {
      const o = OBESVARAD_LAGE[obesvaradFilter];
      delar.push(`<b>${esc(o.label)}</b> — ${esc(o.desc)}`);
    }
    if (prioFilter) {
      delar.push(`<b>prio ${esc(prioFilter)}</b> — poster utan prio faller ur urvalet`);
    }
    if (delar.length) {
      el.hidden = false;
      el.innerHTML = `Visar bara ${delar.join(' och ')} ` +
        `Klicka valet igen, eller «Alla», för att rensa.`;
    } else {
      el.hidden = true;
      el.innerHTML = '';
    }
  }

  function sortera(items) {
    const r = sortRiktning === 'asc' ? 1 : -1;
    return [...items].sort((a, b) => {
      let d = 0;
      if (sortNyckel === 'rubrik') d = a.t.localeCompare(b.t, 'sv');
      else if (sortNyckel === 'fas') d = FAS_ORDNING.indexOf(a.fas) - FAS_ORDNING.indexOf(b.fas);
      else if (sortNyckel === 'omrade') {
        const ai = OMRADE_ORDNING.indexOf(a.omr), bi = OMRADE_ORDNING.indexOf(b.omr);
        d = (ai < 0 ? 99 : ai) - (bi < 0 ? 99 : bi);
        if (d === 0) d = a.omr.localeCompare(b.omr, 'sv');
      } else if (sortNyckel === 'prio') {
        d = (PRIO_ORDNING[a.prio] ?? 3) - (PRIO_ORDNING[b.prio] ?? 3);
      }
      if (d === 0) d = ORD_PA ? ITEMS.indexOf(a) - ITEMS.indexOf(b) : a.t.localeCompare(b.t, 'sv');
      return d * r;
    });
  }

  function radHTML(it) {
    const f = FAS[it.fas];
    return `
      <tr style="--c:${f.color}">
        <td class="t-rubrik-cell"><button type="button" class="t-start" data-oppna="${ITEMS.indexOf(it)}"
              aria-label="Öppna posten ${esc(it.t)}"
              >${hl(it.t)} <span class="pil" aria-hidden="true">→</span></button></td>
        <td><span class="bricka" style="--c:${f.color}"><span class="bprick"></span>${f.label}</span>${obesvaradHTML(it)}</td>
        <td class="t-mono">${hl(it.omr)}</td>
        <td>${prioHTML(it, true)}</td>
        <td class="t-mono t-kalla">${hl(it.k)}</td>
        <td class="t-atg-bred"><a class="t-starta-ord" href="${esc(sessionURL(it))}" target="_blank" rel="noopener"
              title="Öppnar claude.ai/code med en förifylld prompt" aria-label="Starta session för ${esc(it.t)}"
              >Starta <span class="pil" aria-hidden="true">→</span></a>${skippaHTML(it, 't-lank', '⊘')}${andraHTML(it, 't-lank', '✎')}</td>
      </tr>`;
  }

  function ritaTabell() {
    const el = document.getElementById('panel-tabell');
    const items = synliga();
    if (!items.length) { el.innerHTML = tomtHTML(); return; }
    const kolumner = [
      { nyckel: 'rubrik', label: 'Rubrik' },
      { nyckel: 'fas',    label: 'Fas' },
      { nyckel: 'omrade', label: 'Område' },
      { nyckel: 'prio',   label: 'Prio' },
    ];
    const sortAttr = (k) => sortNyckel === k ? (sortRiktning === 'asc' ? 'ascending' : 'descending') : 'none';
    const pil = (k) => sortNyckel === k ? `<span class="pilspets" aria-hidden="true">${sortRiktning === 'asc' ? '▲' : '▼'}</span>` : '';
    const huvud = kolumner.map(c =>
      `<th class="sorterbar" data-sort="${c.nyckel}" aria-sort="${sortAttr(c.nyckel)}" role="button" tabindex="0" title="Sortera på ${c.label}">${c.label}${pil(c.nyckel)}</th>`
    ).join('') + '<th>Källa</th><th class="t-atg-bred">Åtgärd</th>';
    const kropp = grupperna(items).map(g => {
      const rader = sortera(g.items).map(radHTML).join('');
      const prickStil = `background:${g.farg || 'var(--accent)'}`;
      return `<tr class="grupprad"><td colspan="6"><span class="gprick" style="${prickStil}"></span>${esc(g.label)}<span class="gantal">${g.items.length}</span></td></tr>${rader}`;
    }).join('');
    el.innerHTML = `<div class="tabellram"><table class="roadmap"><thead><tr>${huvud}</tr></thead><tbody>${kropp}</tbody></table></div>`;
  }

  function kkortHTML(it) {
    const f = FAS[it.fas];
    const meta = grupp === 'omrade'
      ? `<span class="bricka" style="--c:${f.color}"><span class="bprick"></span>${f.label}</span>`
      : `<span class="kategori" style="margin:0">${hl(it.omr)}</span>`;
    const flyttbar = kanOrdna() && grupp === 'tid';
    // Handtaget är vägen in för fingret och för tangentbordet. Med mus går hela
    // kortet att dra; på en telefon måste kortet få rulla sidan i stället.
    const handtag = flyttbar
      ? `<button type="button" class="kdra" data-dra="${ITEMS.indexOf(it)}" aria-describedby="kdra-hjalp" ` +
        `title="Dra för att flytta" aria-label="Flytta ${esc(it.t)}">` +
        '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="currentColor"><circle cx="9" cy="6" r="1.7"/><circle cx="15" cy="6" r="1.7"/>' +
        '<circle cx="9" cy="12" r="1.7"/><circle cx="15" cy="12" r="1.7"/><circle cx="9" cy="18" r="1.7"/><circle cx="15" cy="18" r="1.7"/></g></svg></button>'
      : '';
    return `
      <article class="kkort${flyttbar ? ' flyttbar' : ''}" draggable="${slappOppnarSession()}" data-i="${ITEMS.indexOf(it)}" style="--c:${f.color}">
        ${handtag}
        <div class="krubrik" role="button" tabindex="0" data-oppna="${ITEMS.indexOf(it)}"
             aria-label="Öppna posten ${esc(it.t)}">${hl(it.t)}</div>
        <div class="kmeta">${obesvaradHTML(it)}${prioHTML(it, false)}${meta}
          <a class="kstarta" href="${esc(sessionURL(it))}" draggable="false" target="_blank" rel="noopener"
             title="Öppnar claude.ai/code med en förifylld prompt" aria-label="Starta session för ${esc(it.t)}"
             >Starta <span class="pil" aria-hidden="true">→</span></a>${skippaHTML(it, 'kandra', '⊘')}${andraHTML(it, 'kandra', '✎')}</div>
      </article>`;
  }

  /** Utan sparad ordning, och i grupperingen på område, öppnar släppet en session. */
  const slappOppnarSession = () => grupp === 'omrade' || ordLage === 'av' || ordLage === 'saknas';

  function kanbanHjalp() {
    if (slappOppnarSession())
      return 'Dra ett kort till en annan kolumn för att flytta det — sidan sparar ingenting, men släppet öppnar direkt en session med en förifylld prompt som gör ändringen i dokumentet.' +
        (ordLage === 'saknas' ? ' Den egna ordningen går inte att nå i den här vyn.'
          : ORD_PA ? ' Ordningen ändrar du när sidan är grupperad på tid.' : '');
    if (ordLage === 'vantar')
      return ordSen ? 'Den sparade ordningen svarar inte än. Korten går att flytta så snart den är hämtad.' : 'Hämtar den sparade ordningen …';
    if (ordLage === 'lasbar') return 'Du ser den sparade ordningen, men kan inte ändra den.';
    if (ordLage === 'bruten') return 'Kontakten med den sparade ordningen är bruten. Ladda om sidan för att ändra.';
    return 'Dra ett kort dit du vill ha det, uppåt, nedåt eller till en annan kolumn. Ordningen sparas direkt. På en telefon drar du i prickarna.';
  }

  function ritaKanban() {
    const el = document.getElementById('panel-kanban');
    const sidled = el.querySelector('.kbord')?.scrollLeft || 0;
    const iFokus = el.contains(document.activeElement) && document.activeElement.closest('.kdra');
    const fokusPost = iFokus ? iFokus._post : null;
    const items = synliga();
    if (!items.length) { el.innerHTML = tomtHTML(); return; }
    let grupperna_ = [];
    if (grupp === 'tid') {
      // Tillstånden får bara en kolumn när något ligger där — utom hinken
      // snabbvalet pekar på, som alltid står kvar som släppyta. Utan den gick
      // det inte längre att dra ett kort till «Skippat» sedan det avslutade
      // blev dolt som förval.
      const nycklar = FAS_ORDNING.filter(
        k => !arArkiv(k) || k === SKIPPA.fas || items.some(i => i.fas === k));
      grupperna_ = nycklar.map(k => ({ nyckel: k, label: FAS[k].label, farg: FAS[k].color, items: items.filter(i => i.fas === k) }));
    } else {
      grupperna_ = grupperna(items);
    }
    const spalter = grupperna_.map(g => {
      const kort = g.items.map(kkortHTML).join('') || '<div class="ktomt">Inga poster</div>';
      return `
        <div class="kspalt" data-nyckel="${esc(g.nyckel)}" style="--c:${g.farg || 'var(--accent)'}">
          <div class="kspalt-huvud"><span class="hprick" aria-hidden="true"></span><h2>${esc(g.label)}</h2><span class="antal">${g.items.length}</span></div>
          <div class="kspalt-kropp">${kort}</div>
        </div>`;
    }).join('');
    el.innerHTML = `
      <p class="klapp">
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 9l-3 3 3 3M9 5l3-3 3 3M15 19l-3 3-3-3M19 9l3 3-3 3M2 12h20M12 2v20" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"></path></svg>
        ${kanbanHjalp()}
      </p>
      <span id="kdra-hjalp" hidden>Pil upp och ned byter plats, pil vänster och höger byter kolumn.</span>
      <div class="kbord">${spalter}</div>`;
    if (sidled) el.querySelector('.kbord').scrollLeft = sidled;
    // Numren i data-dra gäller bara den här ritningen, så handtaget minns posten.
    el.querySelectorAll('.kdra').forEach(h => { h._post = ITEMS[+h.dataset.dra]; });
    if (fokusPost) el.querySelector(`[data-dra="${ITEMS.indexOf(fokusPost)}"]`)?.focus({ preventScroll: true });
  }

  // Släppet öppnar sessionen direkt — till skillnad från panelens ändringar,
  // som väntar på ett eget klick, eftersom ett kortdrag redan är en tydlig
  // gest i sig. Banderollen är därför en kvittens och inte en fråga: den säger
  // vad som öppnades, och «Stäng» tar bara bort den, den avbryter ingenting.
  function visaFlytt(it, till) {
    window.open(flyttURL(it, till), '_blank', 'noopener');
    const panel = document.getElementById('panel-kanban');
    let banner = panel.querySelector('.kflytt');
    if (!banner) { banner = document.createElement('div'); banner.className = 'kflytt'; panel.prepend(banner); }
    const fran = grupp === 'omrade' ? it.omr : FAS[it.fas].label;
    const tillEtikett = grupp === 'omrade' ? till : FAS[till].label;
    banner.innerHTML =
      `<span class="text">Öppnade en session som flyttar <b>${esc(it.t)}</b> från <b>${esc(fran)}</b> till <b>${esc(tillEtikett)}</b>.</span>` +
      `<button class="avbryt" type="button">Stäng</button>`;
    banner.querySelector('.avbryt').onclick = () => banner.remove();
  }

  function ritaSokmeta() {
    const antal = document.getElementById('traffar');
    const rensaKnapp = document.getElementById('rensa');
    if (fraga) {
      const n = synliga().length;
      antal.hidden = false;
      antal.textContent = n === 1 ? '1 träff' : `${n} träffar`;
      rensaKnapp.hidden = false;
    } else {
      antal.hidden = true; antal.textContent = ''; rensaKnapp.hidden = true;
    }
  }

  function ritaAllt() {
    ritaOversikt(); ritaPrioFilter(); ritaFilterrad();
    ritaKort(); ritaTabell(); ritaKanban(); ritaSokmeta(); ordRitaRad(); visaVy();
  }

  // ── Sökfältet ───────────────────────────────────────────────────
  const sokInput = document.getElementById('sok');
  const rensaKnapp = document.getElementById('rensa');
  sokInput.addEventListener('input', () => {
    fragaRa = sokInput.value.trim();
    fraga = fragaRa.toLowerCase();
    ritaAllt();
  });
  sokInput.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && sokInput.value) { e.preventDefault(); rensaSok(true); }
  });
  rensaKnapp.addEventListener('click', () => rensaSok(true));
  function rensaSok(fokus) {
    sokInput.value = ''; fragaRa = ''; fraga = '';
    ritaAllt();
    if (fokus) sokInput.focus();
  }

  // Rubriken och beskrivningen redigeras i panelen och inte i kortet. Ett
  // inbäddat formulär i ett kort ger tre rader att skriva en beskrivning i,
  // mitt i ett rutnät som hoppar när kortet växer — och det fanns bara i
  // kortvyn, så pennan i tabellen och i Kanban ledde någon annanstans. Panelen
  // är ett svar på båda: samma yta i alla tre vyerna, och plats att skriva i.
  document.addEventListener('submit', (e) => { if (e.target.closest('.pp-red')) e.preventDefault(); });

  // ── Vy och gruppering ───────────────────────────────────────────
  const vyKort = document.getElementById('vy-kort');
  const vyTabell = document.getElementById('vy-tabell');
  const vyKanban = document.getElementById('vy-kanban');

  function visaVy() {
    vyKort.setAttribute('aria-selected', String(vy === 'kort'));
    vyTabell.setAttribute('aria-selected', String(vy === 'tabell'));
    vyKanban.setAttribute('aria-selected', String(vy === 'kanban'));
    const visa = (id, pa) => {
      const el = document.getElementById(id);
      el.hidden = !pa; el.classList.toggle('pa', pa);
    };
    visa('panel-kort', vy === 'kort');
    visa('panel-tabell', vy === 'tabell');
    visa('panel-kanban', vy === 'kanban');
  }
  vyKort.addEventListener('click', () => { vy = 'kort'; visaVy(); sparaVal(); });
  vyTabell.addEventListener('click', () => { vy = 'tabell'; visaVy(); sparaVal(); });
  vyKanban.addEventListener('click', () => { vy = 'kanban'; visaVy(); sparaVal(); });

  const gruppTid = document.getElementById('grupp-tid');
  const gruppOmr = document.getElementById('grupp-omrade');
  function sattGrupp(g) {
    if (g === grupp) return;
    grupp = g;
    gruppTid.setAttribute('aria-pressed', String(g === 'tid'));
    gruppOmr.setAttribute('aria-pressed', String(g === 'omrade'));
    ritaKort(); ritaTabell(); ritaKanban(); sparaVal();
  }
  gruppTid.addEventListener('click', () => sattGrupp('tid'));
  gruppOmr.addEventListener('click', () => sattGrupp('omrade'));

  // ── Kanban: dra och släpp ───────────────────────────────────────
  const kanban = document.getElementById('panel-kanban');
  kanban.addEventListener('dragstart', (e) => {
    const kort = e.target.closest('.kkort');
    if (!kort) return;
    dragIndex = +kort.dataset.i;
    dragPagar = true;
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', kort.dataset.i);
    kort.classList.add('dras');
  });
  kanban.addEventListener('dragend', (e) => {
    dragPagar = false;
    const kort = e.target.closest('.kkort');
    if (kort) kort.classList.remove('dras');
    kanban.querySelectorAll('.kspalt.slappyta').forEach(s => s.classList.remove('slappyta'));
  });
  kanban.addEventListener('dragover', (e) => {
    const spalt = e.target.closest('.kspalt');
    if (!spalt) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (!spalt.classList.contains('slappyta')) {
      kanban.querySelectorAll('.kspalt.slappyta').forEach(s => s.classList.remove('slappyta'));
      spalt.classList.add('slappyta');
    }
  });
  kanban.addEventListener('drop', (e) => {
    const spalt = e.target.closest('.kspalt');
    if (!spalt) return;
    e.preventDefault();
    spalt.classList.remove('slappyta');
    const ra = e.dataTransfer.getData('text/plain');
    const i = ra !== '' ? +ra : dragIndex;
    const it = ITEMS[i];
    const till = spalt.dataset.nyckel;
    const nu = grupp === 'omrade' ? (it && it.omr) : (it && it.fas);
    if (it && till && till !== nu) visaFlytt(it, till);
  });

  // ── Kanban: den egna ordningen ──────────────────────────────────
  /**
   * Pekarhändelser och inte HTML5-drag: det senare finns inte på en telefon.
   * Kortet självt ligger kvar, nedtonat; en kopia följer pekaren och en linje
   * visar var kortet hamnar. Ingenting ändras förrän det släpps.
   */
  let drag = null;
  const dragKort = () => kanban.querySelector(`.kkort[data-i="${ITEMS.indexOf(drag.it)}"]`);

  kanban.addEventListener('pointerdown', (e) => {
    if (drag || !kanOrdna() || grupp !== 'tid' || e.button !== 0) return;
    const kort = e.target.closest('.kkort');
    if (!kort) return;
    const handtag = e.target.closest('.kdra');
    if (!handtag && (e.pointerType !== 'mouse' || e.target.closest('a, button'))) return;
    drag = { it: ITEMS[+kort.dataset.i], pekare: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY };
  });

  function dragBorja() {
    const kort = dragKort();
    const r = kort.getBoundingClientRect();
    drag.dx = drag.x0 - r.left; drag.dy = drag.y0 - r.top;
    drag.kopia = kort.cloneNode(true);
    drag.kopia.className = 'kkort flyttbar kkopia';
    drag.kopia.style.width = r.width + 'px';
    drag.kopia.setAttribute('aria-hidden', 'true');
    document.body.appendChild(drag.kopia);
    drag.linje = document.createElement('div');
    drag.linje.className = 'kmarkor';
    kort.classList.add('dras');
    document.documentElement.setAttribute('data-drar', '');
    drag.igang = dragPagar = true;
    dragSteg();
  }

  /** En bildruta: kopian under pekaren, linjen på plats, och rullning vid kanterna. */
  function dragSteg() {
    if (!drag || !drag.igang) return;
    drag.kopia.style.transform = `translate(${drag.x - drag.dx}px, ${drag.y - drag.dy}px)`;
    const bord = kanban.querySelector('.kbord'), b = bord.getBoundingClientRect();
    const kant = (v, min, max) => v < min + 56 ? -Math.min(14, (min + 56 - v) / 4) : v > max - 56 ? Math.min(14, (v - max + 56) / 4) : 0;
    // Sidhuvudet ligger kvar överst, så det är under det som listan börjar.
    scrollBy(0, kant(drag.y, document.querySelector('header.topp').getBoundingClientRect().bottom, innerHeight));
    bord.scrollLeft += kant(drag.x, Math.max(0, b.left), Math.min(innerWidth, b.right));

    // Kolumnen väljs på sidled bara: en kort kolumn bredvid en lång ska gå att
    // släppa i också nedanför sitt sista kort.
    const spalt = [...kanban.querySelectorAll('.kspalt')].find(s => {
      const r = s.getBoundingClientRect();
      return drag.x >= r.left && drag.x <= r.right;
    }) || null;
    kanban.querySelectorAll('.kspalt.slappyta').forEach(s => { if (s !== spalt) s.classList.remove('slappyta'); });
    drag.spalt = spalt;
    if (spalt) {
      spalt.classList.add('slappyta');
      const korten = [...spalt.querySelectorAll('.kkort:not(.dras)')];
      const nasta = korten.find(k => { const r = k.getBoundingClientRect(); return drag.y < r.top + r.height / 2; }) || null;
      drag.nasta = nasta; drag.sista = korten[korten.length - 1] || null;
      const kropp = spalt.querySelector('.kspalt-kropp');
      if (drag.linje.parentNode !== kropp || drag.linje.nextElementSibling !== nasta) kropp.insertBefore(drag.linje, nasta);
    } else drag.linje.remove();
    drag.ruta = requestAnimationFrame(dragSteg);
  }

  function dragSluta(slapp) {
    const d = drag;
    drag = null;
    if (!d) return;
    if (d.igang) {
      cancelAnimationFrame(d.ruta);
      d.kopia.remove(); d.linje.remove();
      document.documentElement.removeAttribute('data-drar');
      // Klicket som följer på släppet ska inte öppna posten.
      setTimeout(() => { if (!drag) dragPagar = false; }, 60);
      const n = (k) => ordNyckel.get(ITEMS[+k.dataset.i]);
      const flyttat = slapp && d.spalt && ordFlyttaPost(d.it, d.spalt.dataset.nyckel,
        d.nasta ? { fore: n(d.nasta) } : d.sista ? { efter: n(d.sista) } : {});
      if (!flyttat) ritaKanban();
    }
    // Det som kom från lagringen under tiden.
    if (ordVantandeSnap && !ordSparar) { const s = ordVantandeSnap; ordVantandeSnap = null; ordTaEmot(s); }
  }

  document.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.pekare) return;
    drag.x = e.clientX; drag.y = e.clientY;
    if (!drag.igang && Math.hypot(drag.x - drag.x0, drag.y - drag.y0) > 5) dragBorja();
  });
  document.addEventListener('pointerup', (e) => { if (drag && e.pointerId === drag.pekare) dragSluta(true); });
  document.addEventListener('pointercancel', (e) => { if (drag && e.pointerId === drag.pekare) dragSluta(false); });
  addEventListener('blur', () => dragSluta(false));

  document.addEventListener('keydown', (e) => {
    if (drag) { if (e.key === 'Escape') dragSluta(false); return; }
    const h = e.target.closest?.('.kdra');
    if (!h || !kanOrdna()) return;
    const riktning = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
    if (!riktning) return;
    e.preventDefault();
    const it = ITEMS[+h.dataset.dra];
    const spalt = h.closest('.kspalt');
    let till = it.fas, plats = {};
    if (riktning[1]) {
      const korten = [...spalt.querySelectorAll('.kkort')];
      const granne = korten[korten.indexOf(h.closest('.kkort')) + riktning[1]];
      if (!granne) return;
      plats = { [riktning[1] < 0 ? 'fore' : 'efter']: ordNyckel.get(ITEMS[+granne.dataset.i]) };
    } else {
      const spalter = [...kanban.querySelectorAll('.kspalt')];
      const granne = spalter[spalter.indexOf(spalt) + riktning[0]];
      if (!granne) return;
      till = granne.dataset.nyckel;
    }
    if (!ordFlyttaPost(it, till, plats)) return;
    const nytt = kanban.querySelector(`[data-dra="${ITEMS.indexOf(it)}"]`);
    if (!nytt) return;
    nytt.focus({ preventScroll: true });
    nytt.closest('.kkort').scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const i = ITEMS.filter(x => x.fas === it.fas).indexOf(it) + 1;
    document.getElementById('ordning-lage').textContent = `${it.t}: plats ${i} i ${FAS[it.fas].label}`;
  });

  document.getElementById('ordning-angra').addEventListener('click', () => {
    if (kanOrdna() && ordHistorik.length) ordSatt(ordHistorik.pop());
  });
  document.getElementById('ordning-aterstall').addEventListener('click', () => ordAndra({ faser: {}, flytt: {} }));
  document.getElementById('ordning-igen').addEventListener('click', () => { ordSpara(); ordRitaRad(); });

  // ── Tabellsortering ─────────────────────────────────────────────
  function sorteraPa(th) {
    const k = th.dataset.sort;
    if (sortNyckel === k) sortRiktning = sortRiktning === 'asc' ? 'desc' : 'asc';
    else { sortNyckel = k; sortRiktning = 'asc'; }
    ritaTabell(); sparaVal();
  }
  document.addEventListener('click', (e) => {
    const th = e.target.closest('#panel-tabell th.sorterbar');
    if (th) sorteraPa(th);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      const th = e.target.closest('#panel-tabell th.sorterbar');
      if (th) { e.preventDefault(); sorteraPa(th); }
    }
  });

  // ── Mörkt och ljust ─────────────────────────────────────────────
  /**
   * Tre lägen, i den ordningen: **läsarens eget val, värdsidans stämpel,
   * systemets läge.** Ljust ligger i botten av temafilen.
   *
   * Det mellersta och det sista är nytt, och det sista fungerade förut inte
   * alls: `sattTema` stämplade alltid `data-theme` på `<html>`, och den
   * stämpeln slår ut temafilens `@media (prefers-color-scheme)`. Kommentaren
   * lovade «annars telefonens läge», men mediefrågan nåddes aldrig.
   *
   * Därför stämplas **ingenting** när läsaren inte valt själv — då gäller
   * temafilens `:root` och dess mediefråga, alltså systemet. Och stämpeln som
   * redan står på sidan när motorn startar lämnas i fred: en artefaktsida får
   * den av värden när läsaren gjort ett uttalat temaval där, och att skriva
   * över den vore att köra över ett val som redan är gjort.
   */
  const temaMork = document.getElementById('tema-mork');
  const temaLjus = document.getElementById('tema-ljus');
  const morkMedia = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  function visaTemaval(mork) {
    temaMork.setAttribute('aria-pressed', String(mork));
    temaLjus.setAttribute('aria-pressed', String(!mork));
  }
  function sattTema(t, spara) {
    document.documentElement.dataset.theme = t;
    visaTemaval(t === 'dark');
    if (spara) { try { localStorage.setItem(TEMA_NYCKEL, t); } catch (e) { /* strunta */ } }
  }
  /** Inget val gjort: stämpla ingenting, och låt vippan visa vad systemet gav. */
  function speglaSystemet() {
    visaTemaval(!!(morkMedia && morkMedia.matches));
  }
  function sparatTema() {
    try { return localStorage.getItem(TEMA_NYCKEL); } catch (e) { return null; }
  }

  temaMork.addEventListener('click', () => sattTema('dark', true));
  temaLjus.addEventListener('click', () => sattTema('light', true));

  let tema = sparatTema();
  if (tema !== 'dark' && tema !== 'light') {
    const stampel = document.documentElement.dataset.theme;
    tema = (stampel === 'dark' || stampel === 'light') ? stampel : null;
  }
  if (tema) sattTema(tema, false);
  else speglaSystemet();

  // Byter läsaren läge i systemet mitt i allt ska vippan sluta ljuga.
  if (morkMedia && morkMedia.addEventListener) {
    morkMedia.addEventListener('change', () => {
      const sparat = sparatTema();
      if (sparat !== 'dark' && sparat !== 'light' && !document.documentElement.dataset.theme) {
        speglaSystemet();
      }
    });
  }

  // ── Posten, öppnad från sin rubrik ──────────────────────────────
  /**
   * Förklaringen bakom en post låg förut i webbläsarens `title`-tooltip. Den
   * bryter aldrig rad, kommer efter en sekunds hovrande, försvinner när musen
   * rör sig, och **på en telefon finns den inte alls** — det går inte att
   * hovra. Ingenting av det går att styla, så den är utbytt och inte
   * förbättrad.
   *
   * Panelen svarar dessutom på tre saker tooltipen inte kunde: vad hinken
   * betyder (texten står i konfigen och syntes bara som ännu en tooltip), vad
   * prio betyder *inom* hinken, och vilken leverans en öppen fråga blockerar.
   *
   * **Sidan sparar ingenting.** Den byggs om ur repot, så ett sparat värde
   * hade skrivits över tyst vid nästa bygge. Ett val i panelen skriver därför
   * om prompten, aldrig posten — samma mekanik som en flytt i Kanban, och
   * samma skydd mot att trycka fel: ändringen går genom en session som
   * läsaren granskar först.
   *
   * **Panelen bär också rubriken och beskrivningen.** De redigerades förut i
   * ett formulär inne i kortet: tre rader att skriva en beskrivning i, i ett
   * rutnät som hoppade när kortet växte — och bara i kortvyn, så pennan i
   * tabellen och i Kanban ledde till en session i stället för till en
   * redigering. Här får texten hela bladets bredd, och de sex fälten ligger
   * på samma ställe oavsett vilken vy man kom från.
   */
  const slöja = document.getElementById('slöja');
  const postpanel = document.getElementById('postpanel');
  const valjare = document.getElementById('valjare');
  const ppRed = document.getElementById('pp-red');
  const ppRedVipp = document.getElementById('pp-red-vipp');

  let aktiv = null;      // posten som visas
  let utkast = {};       // valt men inte skickat
  let sistFokus = null;  // dit fokus går tillbaka när panelen stängs
  let redigerar = false; // står textfälten framme?

  const ppNu = (falt) =>
    falt in utkast ? utkast[falt] : falt === 'obesvarad' ? (obesvaradLage(aktiv) || false) : aktiv[falt];

  /** Fälten som går att ändra, och vad väljaren erbjuder för var och en. */
  const PP_FALT = {
    fas: () => ({
      rubrik: kanOrdna() ? 'Vilken leverans? Sparas direkt' : 'Vilken leverans?',
      val: FAS_ORDNING.map(k => ({ v: k, label: FAS[k].label, farg: FAS[k].color })),
    }),
    omr: () => ({
      rubrik: 'Vilket område?',
      // Konfigens ordning först, sedan områden som bara finns i datan.
      val: [...new Set([...OMRADE_ORDNING, ...ITEMS.map(i => i.omr)])]
        .map(o => ({ v: o, label: o, farg: 'var(--ink-3)' })),
    }),
    prio: () => ({
      rubrik: 'Ordningen inom leveransen',
      val: Object.keys(PRIO_ORDNING).map(p => ({ v: p, label: p, farg: 'var(--ink-3)' })),
    }),
    obesvarad: () => ({
      rubrik: 'Är posten blockerad?',
      val: [
        { v: false, label: 'Nej — nästa steg är att bygga', farg: 'var(--ink-3)' },
        { v: 'fraga', label: 'Ja — ' + OBESVARAD_LAGE.fraga.label.toLowerCase(), farg: OBESVARAD_LAGE.fraga.color },
        { v: 'extern', label: 'Ja — ' + OBESVARAD_LAGE.extern.label.toLowerCase(), farg: OBESVARAD_LAGE.extern.color },
      ],
    }),
  };

  const ppUrsprung = (falt) => (falt === 'obesvarad' ? (obesvaradLage(aktiv) || false) : aktiv[falt]);

  /** Ändringarna i ord — samma meningar går in i prompten och i raden. */
  function ppAndringar() {
    const lista = [];
    if ('t' in utkast)
      lista.push(`byt rubrik från "${aktiv.t}" till "${utkast.t}"`);
    if ('d' in utkast)
      lista.push(`skriv om beskrivningen till: "${utkast.d}"`);
    if ('fas' in utkast)
      // Snabbvalet är en flytt som alla andra, med ett tillägg: hinken finns
      // för det aktivt bortvalda, och utan skälet är den en skräphög.
      lista.push(utkast.fas === SKIPPA.fas
        ? `flytta från leveransen "${FAS[aktiv.fas].label}" till "${FAS[SKIPPA.fas].label}" — ` +
          `fråga mig varför den valdes bort och skriv in skälet, så att det går att förstå i efterhand`
        : `flytta från leveransen "${FAS[aktiv.fas].label}" till "${FAS[utkast.fas].label}"`);
    if ('omr' in utkast)
      lista.push(`byt område från "${aktiv.omr}" till "${utkast.omr}"`);
    if ('prio' in utkast)
      lista.push(`sätt prio till ${utkast.prio} (den var ${aktiv.prio || 'inte satt'})`);
    if ('obesvarad' in utkast) {
      const nyttLage = utkast.obesvarad;
      lista.push(nyttLage
        ? `markera posten som ${OBESVARAD_LAGE[nyttLage].label.toLowerCase()} — ${nyttLage === 'fraga'
            ? 'nästa steg är ett svar, inte kod'
            : 'nästa steg ligger hos någon utanför teamet, inte hos oss'}`
        : `ta bort flaggan ${OBESVARAD_LAGE[obesvaradLage(aktiv)].label.toLowerCase()}`);
    }
    return lista;
  }

  /**
   * Prompten är projektets, precis som överallt annars i motorn. Tre lägen,
   * och alla tre står i konfigen: en konkret ändring skickas som `uppdatera`,
   * en öppnad redigering utan ändring som `andra` — det är just den frågan
   * pennan ställer — och allt annat som `session`.
   */
  function ppPrompt() {
    const lista = ppAndringar();
    if (lista.length) return medKontext(K.prompt.uppdatera(aktiv, lista), aktiv);
    if (redigerar) return medKontext(K.prompt.andra(aktiv, FAS), aktiv);
    return medKontext(K.prompt.session(aktiv, FAS), aktiv);
  }

  function ppRitaAndringar() {
    const lista = ppAndringar();
    const primar = document.getElementById('pp-primar');
    primar.innerHTML = (lista.length ? 'Öppna session med ändringen'
      : redigerar ? 'Öppna session för att ändra' : 'Starta session') +
      ' <span class="pil" aria-hidden="true">→</span>';
    primar.href = lank(ppPrompt());
    const rutan = document.getElementById('pp-andringar');
    if (!lista.length) { rutan.removeAttribute('data-öppen'); return; }
    rutan.setAttribute('data-öppen', '');
    document.getElementById('pp-andringar-text').innerHTML =
      `<b>Inte sparat.</b> ${esc(lista.join('; '))} — ändringen görs av sessionen, i det ` +
      `dokument som äger uppgiften och i posternas fil.`;
  }

  function ppVisaPrompt(behall) {
    const rutan = document.getElementById('pp-promptruta');
    if (rutan.innerHTML && !behall) { rutan.innerHTML = ''; return; }
    rutan.innerHTML = `<div class="pp-prompt">${esc(ppPrompt())}</div>`;
  }

  function ppRita() {
    const f = FAS[ppNu('fas')];
    const obesLage = ppNu('obesvarad'); // false | 'fraga' | 'extern'
    const o = obesLage ? OBESVARAD_LAGE[obesLage] : null;
    const andrad = (falt) => (falt in utkast ? ' data-andrad' : '');
    postpanel.style.setProperty('--c', f.color);

    document.getElementById('pp-brickor').innerHTML =
      `<button type="button" class="bricka" data-valj="fas"${andrad('fas')} style="--c:${f.color}" ` +
        `title="Byt leverans"><span class="bprick"></span>${esc(f.label)}` +
        `<span class="karet" aria-hidden="true">▾</span></button>` +
      `<button type="button" class="obesvarad${o ? '' : ' tom'}${obesLage === 'extern' ? ' extern' : ''}" ` +
        `data-valj="obesvarad"${andrad('obesvarad')} ` +
        `title="${o ? 'Ta bort flaggan' : 'Markera posten som blockerad'}">` +
        `${esc(o ? o.label : 'Blockerad?')}<span class="karet" aria-hidden="true">▾</span></button>`;

    // Rubriken och brödtexten visar utkastet och inte posten: skriver man om
    // dem i formuläret nedan ska panelen visa det man skickar, inte det som
    // stod i filen. Blir de tomma faller de tillbaka på posten — ett halvt
    // raderat fält är inte en ändring.
    document.getElementById('pp-titel').textContent = ppNu('t');

    document.getElementById('pp-flagga').innerHTML = o
      ? `<div class="pp-flagga${obesLage === 'extern' ? ' extern' : ''}"><span class="tecken" aria-hidden="true">⚑</span><div>` +
        `<b>${esc(o.desc)}</b> Den blockerar ${esc(f.label)}.</div></div>`
      : '';

    // Brödtexten står inte kvar bredvid rutan som redigerar den — samma text
    // två gånger, med två svar på vad som gäller.
    const brod = document.getElementById('pp-brod');
    brod.innerHTML = md(esc(ppNu('d')));
    brod.hidden = redigerar;

    document.getElementById('pp-hink').innerHTML =
      `<span class="etikett" style="--c:${f.color}">${esc(f.label)}</span><p>${esc(f.desc)}</p>`;

    const prio = ppNu('prio');
    document.getElementById('pp-fakta').innerHTML =
      `<dt>Område</dt><dd><button type="button" class="faltknapp" data-valj="omr"${andrad('omr')} title="Byt område">` +
        `<span class="stark">${esc(ppNu('omr'))}</span><span class="karet" aria-hidden="true">▾</span></button></dd>` +
      `<dt>Prio</dt><dd>` +
        `<button type="button" class="faltknapp" data-valj="prio"${andrad('prio')} title="Byt prio">` +
        (prio ? `<span class="prio" data-p="${esc(prio)}" aria-hidden="true">` +
                `<span class="staplar"><i></i><i></i><i></i></span></span>&nbsp;` : '') +
        `<span class="stark">${esc(prio || 'inte satt')}</span>&nbsp;` +
        `<span class="inom">— ordningen inom ${esc(f.label)}</span>` +
        `<span class="karet" aria-hidden="true">▾</span></button></dd>` +
      `<dt>Källa</dt><dd class="kalla">${esc(aktiv.k)}</dd>`;

    ppRitaAndringar();
    if (document.getElementById('pp-promptruta').innerHTML) ppVisaPrompt(true);
  }

  function ppOppnaValjare(falt, ankare) {
    const { rubrik, val } = PP_FALT[falt]();
    const aktuellt = ppNu(falt);
    valjare.dataset.falt = falt;
    valjare.innerHTML = `<span class="rubrik">${esc(rubrik)}</span>` + val.map(o =>
      `<button type="button" role="option" aria-checked="${o.v === aktuellt}" data-v="${esc(o.v)}" ` +
      `style="--c:${o.farg}"><span class="markor" aria-hidden="true"></span>${esc(o.label)}` +
      (o.v === ppUrsprung(falt) ? '<span class="nu">nu</span>' : '') + `</button>`
    ).join('');

    const r = ankare.getBoundingClientRect();
    valjare.setAttribute('data-öppen', '');
    const h = valjare.offsetHeight, b = valjare.offsetWidth;
    valjare.style.top = (r.bottom + 8 + h > innerHeight ? Math.max(8, r.top - h - 8) : r.bottom + 8) + 'px';
    valjare.style.left = Math.max(8, Math.min(r.left, innerWidth - b - 8)) + 'px';
    valjare.querySelector('button')?.focus();
  }

  const ppStangValjare = () => valjare.removeAttribute('data-öppen');

  /** Textfälten fram eller undan. Fälten fylls ur utkastet, aldrig tvärtom. */
  function ppSattRed(pa) {
    redigerar = pa;
    ppRed.hidden = !pa;
    ppRedVipp.setAttribute('aria-expanded', String(pa));
    ppRedVipp.textContent = pa ? 'Dölj textfälten' : 'Ändra rubrik och beskrivning ✎';
    if (pa) { ppRed.elements.t.value = ppNu('t'); ppRed.elements.d.value = ppNu('d'); }
  }

  /**
   * Läser textfälten in i utkastet.
   *
   * Ett tomt fält är ingen ändring utan en halvt raderad rad — «byt rubrik
   * till ""» är inte något en session kan göra något vettigt av. Samma regel
   * som väljaren följer: skrivs ursprunget tillbaka finns ingen ändring kvar.
   */
  function ppLasRed() {
    ['t', 'd'].forEach(falt => {
      const v = ppRed.elements[falt].value.trim();
      if (!v || v === aktiv[falt]) delete utkast[falt]; else utkast[falt] = v;
    });
    document.getElementById('pp-titel').textContent = ppNu('t');
    ppRitaAndringar();
    if (document.getElementById('pp-promptruta').innerHTML) ppVisaPrompt(true);
  }

  /**
   * `opt.utkast` är förvalda ändringar — snabbvalet «Skippa» kommer in den
   * vägen, och panelen öppnas då med ändringsraden redan framme och fokus på
   * knappen som skickar den. `opt.redigera` öppnar textfälten, vilket är vad
   * pennan i de tre vyerna gör.
   */
  function ppOppna(it, fran, opt) {
    aktiv = it;
    utkast = Object.assign({}, opt && opt.utkast);
    sistFokus = fran || null;
    document.getElementById('pp-promptruta').innerHTML = '';
    ppSattRed(!!(opt && opt.redigera));
    ppRita();
    slöja.setAttribute('data-öppen', '');
    slöja.setAttribute('aria-hidden', 'false');
    document.documentElement.setAttribute('data-panel', '');
    document.getElementById('pp-kropp').scrollTop = 0;
    if (redigerar) ppRed.elements.t.focus();
    else if (opt && opt.utkast) document.getElementById('pp-primar').focus();
    else document.getElementById('pp-stang').focus();
  }

  function ppStang() {
    slöja.removeAttribute('data-öppen');
    slöja.setAttribute('aria-hidden', 'true');
    document.documentElement.removeAttribute('data-panel');
    ppStangValjare();
    if (sistFokus && document.contains(sistFokus)) sistFokus.focus();
    sistFokus = null;
  }

  valjare.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-v]');
    if (!b) return;
    const falt = valjare.dataset.falt;
    // «obesvarad» har ett falskt värde i valen (`false`), och det är det enda
    // fältet där data-v-strängen inte redan är det riktiga värdet.
    const varde = falt === 'obesvarad' && b.dataset.v === 'false' ? false : b.dataset.v;
    // Med sparad ordning är leveransen en flytt som alla andra: den görs här,
    // sist i den nya fasen, i stället för att bli en rad i prompten.
    if (falt === 'fas' && kanOrdna()) { delete utkast.fas; ordFlyttaPost(aktiv, varde); }
    // Väljs ursprungsvärdet tillbaka finns ingen ändring kvar att skicka.
    else
    if (varde === ppUrsprung(falt)) delete utkast[falt]; else utkast[falt] = varde;
    ppStangValjare();
    ppRita();
    postpanel.querySelector(`[data-valj="${falt}"]`)?.focus();
  });

  postpanel.addEventListener('click', (e) => {
    const knapp = e.target.closest('[data-valj]');
    if (!knapp) return;
    if (valjare.hasAttribute('data-öppen') && valjare.dataset.falt === knapp.dataset.valj) ppStangValjare();
    else ppOppnaValjare(knapp.dataset.valj, knapp);
  });

  document.getElementById('pp-angra').addEventListener('click', () => {
    utkast = {};
    if (redigerar) ppSattRed(true);   // fälten tillbaka till postens text
    ppRita();
  });
  document.getElementById('pp-visa-prompt').addEventListener('click', () => ppVisaPrompt(false));
  document.getElementById('pp-stang').addEventListener('click', ppStang);
  ppRedVipp.addEventListener('click', () => { ppSattRed(!redigerar); ppRita(); if (redigerar) ppRed.elements.t.focus(); });
  ppRed.addEventListener('input', ppLasRed);
  slöja.addEventListener('click', (e) => { if (e.target === slöja) ppStang(); });
  addEventListener('resize', ppStangValjare);

  /* Rubriken i alla tre vyerna. Delegerat, eftersom vyerna ritas om.
     I Kanban är det **bara rubriken** som öppnar — kortet i övrigt är
     dragbart, och de två gesterna skulle annars krocka på en telefon.
     dragIndex är satt under ett pågående drag och stänger dörren. */
  // En ny nedtryckning är en ny gest: skulle `dragend` ha uteblivit står
  // flaggan inte i vägen för nästa klick.
  document.addEventListener('pointerdown', () => { dragPagar = false; }, true);

  document.addEventListener('click', (e) => {
    if (dragPagar) return;
    // Pennan och snabbvalet, i alla tre vyerna. Båda öppnar samma panel —
    // skillnaden är vad den står öppnad på.
    const red = e.target.closest('[data-andra]');
    if (red) { e.preventDefault(); ppOppna(ITEMS[+red.dataset.andra], red, { redigera: true }); return; }
    const sk = e.target.closest('[data-skippa]');
    if (sk) { e.preventDefault(); ppOppna(ITEMS[+sk.dataset.skippa], sk, { utkast: { fas: SKIPPA.fas } }); return; }
    const traff = e.target.closest('[data-oppna]');
    if (!traff) return;
    e.preventDefault();
    ppOppna(ITEMS[+traff.dataset.oppna], traff);
  });

  document.addEventListener('keydown', (e) => {
    const traff = e.target.closest?.('[data-oppna]');
    if (traff && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      ppOppna(ITEMS[+traff.dataset.oppna], traff);
      return;
    }
    if (e.key !== 'Escape') return;
    // Escape i ett textfält stänger inte panelen. Den som skrivit ett stycke
    // och råkar trycka Escape ska inte förlora det på en tangenttryckning —
    // fokus lämnar fältet, och nästa Escape stänger som vanligt.
    if (e.target.closest?.('.pp-red')) { e.preventDefault(); ppRedVipp.focus(); return; }
    if (valjare.hasAttribute('data-öppen')) ppStangValjare();
    else if (slöja.hasAttribute('data-öppen')) ppStang();
  });

  lasVal();
  gruppTid.setAttribute('aria-pressed', String(grupp === 'tid'));
  gruppOmr.setAttribute('aria-pressed', String(grupp === 'omrade'));
  ritaAllt();
  ordStarta();
