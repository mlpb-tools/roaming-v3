/* ROAMING | Recherche locale. Le classement existant reste utilisable sans script. */
(() => {
  'use strict';
  const pages = {
    'plusloin-v93-boite': ['outil', 'Rechercher une fiche', 'Budget, candidature, R02…', 'fiche'],
    'conclusion-v76-atlas': ['annuaire', 'Rechercher une structure', 'Ville, région, organisme, mission…', 'structure'],
    'conclusion-v73-glossaire': ['lexique', 'Rechercher un sigle ou un terme', 'CES, PACEA, référent…', 'entrée']
  };
  const keywords = {
    R01:'premier entretien projet motivation', R02:'envie hésitation hésiter envies explorer Nora',
    R03:'freins préjugés clichés collectif', P01:'dispositif éligibilité orientation',
    P02:'planning échéances dates', P03:'responsabilités interlocuteurs répartition rôles',
    P04:'argent coût trésorerie caution dépenses bourse avance frais logement Malik',
    P05:'allocation indemnités statut CEJ PACEA France Travail', P06:'préparer départ vérification',
    P07:'comparer choisir pistes', P08:'lettre CV motivation postuler', P09:'passeport identité visa assurance papiers CEAM',
    P10:'famille parents accord', T01:'train transport trajet', T02:'colocation logement conflit',
    T03:'arrivée installation accueil', T04:'langue anglais communication', T05:'interculturel adaptation',
    T06:'ressenti peur anxiété émotions', T07:'équilibre bien être', S01:'suivi à distance point étape Clara',
    S02:'urgences danger problème relais', S03:'journal traces souvenirs', V01:'bilan retour apprentissages',
    V02:'compétences situation transférabilité Hugo', V03:'orientation bilan suite',
    V04:'entretien recrutement embauche emploi CV', V05:'portfolio preuves attestations badges',
    V06:'témoignage témoigner partager'
  };
  const fold = value => String(value || '').toLowerCase().normalize('NFD')
    .replace(/[\u0300-\u036f]/g,'').replace(/œ/g,'oe').replace(/[^a-z0-9]+/g,' ').trim();
  const matches = (index, terms) => terms.every(t => index.split(' ').some(w => w.startsWith(t)));
  const all = (root, selector) => Array.from(root.querySelectorAll(selector));
  const node = (type,cls,value) => {
    const el = document.createElement(type);
    if (cls) el.className = cls;
    if (value) el.textContent = value;
    return el;
  };
  function enhance(page) {
    const config = pages[page.dataset.rvPage];
    if (!Array.isArray(config) || page.querySelector('.rm-find')) return;
    const [mode, title, placeholder, noun] = config;
    const tools = mode === 'outil', atlas = mode === 'annuaire';
    const target = page.querySelector(tools ? '.tb' : atlas ? '.rv-toc' : '.r12-gloss');
    if (!target) return;
    const secondary = [], groups = [], records = [];
    function record(el, group, text) {
      records.push({el,group,index:fold(text)});
    }
    function group(el) {
      const row = {el,summary:el.querySelector('summary'),original:'',initial:false};
      row.original = row.summary.firstChild.nodeValue;
      groups.push(row);
      return row;
    }
    let top = null, wasOpen = false;
    if (tools) {
      const [primary, situations, resources] = all(target, '.tb-entry');
      if (!primary || !situations || !resources) return;
      top = primary;
      secondary.push(situations, resources);
      const uses = {};
      for (const situation of all(situations,'.tb-sit')) {
        const label = situation.querySelector('summary').textContent;
        for (const card of all(situation,'[data-tool]')) {
          const key = card.dataset.tool;
          uses[key] = (uses[key] || '') + ' ' + label;
        }
      }
      for (const stage of all(primary,'.tb-stage')) {
        const g = group(stage);
        for (const el of all(stage,'article[data-tool]')) {
          const id = el.dataset.tool;
          const fields = all(el,'h4,.tb-use,.tb-meta,.tb-fmt').map(n=>n.textContent);
          record(el,g,[id,keywords[id],uses[id],g.original,...fields].join(' '));
        }
      }
    } else if (atlas) {
      const map = page.querySelector('.rv-atlas');
      if (map) secondary.push(map, map.nextElementSibling);
      for (const section of all(target,'details')) {
        const g = group(section);
        for (const el of all(section,'.ro-v55-detailbody > div')) {
          record(el,g,[g.original,...all(el,'p').map(p=>p.textContent)].join(' '));
        }
      }
    } else {
      for (const el of all(page,'.r12-gloss > p, .note li')) record(el,null,el.textContent);
    }
    if (!records.length) return;
    const bar = node('div','rm-find'), label = node('label','',title);
    bar.setAttribute('role','search');
    bar.setAttribute('aria-label',title);
    const input = node('input'), line = node('div','rm-line'), status = node('span'), reset = node('button','','Effacer');
    input.type = 'search';
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.placeholder = placeholder;
    reset.type = 'button';
    status.setAttribute('role','status');
    status.setAttribute('aria-live','polite');
    status.setAttribute('aria-atomic','true');
    label.append(input);
    line.append(status,reset);
    bar.append(label,line);
    (atlas ? page.querySelector('.rv-atlas') || target : target).before(bar);
    let searching = false;
    const glossNote = !tools && !atlas && page.querySelector('.note');
    const small = tools && top.querySelector('summary small');
    function update() {
      const q = fold(input.value).replace(/\b([rptsv])\s+(\d\d)\b/g,'$1$2');
      const terms = q ? q.split(' ') : [];
      const active = terms.length > 0;
      if (active && !searching) {
        if (top) wasOpen = top.open;
        for (const g of groups) g.initial = g.el.open;
      }
      let count = 0;
      const totals = new Map();
      for (const row of records) {
        row.el.hidden = active && !matches(row.index,terms);
        if (!row.el.hidden) {
          count++;
          totals.set(row.group,(totals.get(row.group)||0)+1);
        }
      }
      if (active || searching) {
        for (const el of secondary) if(el) el.hidden = active;
        for (const g of groups) {
          const total = totals.get(g)||0;
          g.el.hidden = active && !total;
          g.el.open = active ? total > 0 : g.initial;
          const sub = g.summary.querySelector('small');
          if (sub) sub.hidden = active;
          if (atlas && g.original) g.summary.firstChild.nodeValue = active ?
            g.original.replace(/—\s*\d+\s*$/, '— ' + total) : g.original;
        }
        if (top) {
          top.hidden = active && !count;
          top.open = active ? count > 0 : wasOpen;
          if (small) small.hidden = active;
        }
        if (glossNote) {
          glossNote.hidden = active && !glossNote.querySelector('li:not([hidden])');
          target.hidden = active && !target.querySelector('p:not([hidden])');
        }
      }
      searching = active;
      reset.hidden = !input.value;
      status.textContent = count ? count+' '+noun+(count>1?'s':'')+(active?' sur '+records.length:'') :
        'Aucun résultat. Essayez un autre mot ou effacez la recherche.';
    }
    function clear() { input.value = ''; update(); input.focus(); }
    input.addEventListener('input',update);
    input.addEventListener('keydown',e=>{
      if (e.key === 'Escape' && input.value) {e.preventDefault();e.stopPropagation();clear();}
      if (['ArrowLeft','ArrowRight','Home','End',' '].includes(e.key)) e.stopPropagation();
    });
    reset.addEventListener('click',clear);
    update();
  }
  const selector = Object.keys(pages).map(id=>'[data-rv-page="'+id+'"]').join(',');
  function scan(root) {
    if (root.nodeType !== 1) return;
    if (root.matches(selector)) enhance(root);
    else root.querySelectorAll(selector).forEach(enhance);
  }
  const app = document.getElementById('app');
  if (app) {
    scan(app);
    new MutationObserver(changes=>{
      for (const change of changes) change.addedNodes.forEach(scan);
    }).observe(app,{childList:true,subtree:true});
  }
})();

/* Présentation du titre. Le lecteur garde ses propres liens, onglets et commandes. */
(() => {
  const app = document.getElementById('app');
  if (!app) return;
  const heading = '.epoc-title h3, .sidebar-epoc-title, .toc-header-title';
  function styleTitle(el) {
    if (el.childNodes.length !== 1 || el.firstChild.nodeType !== Node.TEXT_NODE) return;
    if (!el.textContent.startsWith('ROAMING ')) return;
    const mark = document.createElement('span');
    mark.className = 'rm-wordmark';
    mark.textContent = 'ROAMING ';
    el.firstChild.deleteData(0, mark.textContent.length);
    el.prepend(mark);
  }
  function decorate(el) {
    if (el.nodeType !== Node.ELEMENT_NODE) return;
    if (el.matches(heading)) styleTitle(el);
    else el.querySelectorAll(heading).forEach(styleTitle);
  }
  decorate(app);
  new MutationObserver(records => {
    for (const change of records) {
      if (change.target.matches(heading)) styleTitle(change.target);
      change.addedNodes.forEach(decorate);
    }
  }).observe(app, {subtree:true, childList:true});
})();

/* Rendre les commandes d’ouverture ePoc accessibles au clavier, sans recréer la navigation. */
(() => {
  const app = document.getElementById('app');
  if (!app) return;
  function connect(chapter) {
    const trigger = chapter.querySelector('.toc-chapter-info-details');
    if (!trigger) return;
    if (!trigger.hasAttribute('role')) {
      trigger.setAttribute('role', 'button');
      trigger.tabIndex = 0;
      trigger.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          if (!e.repeat) trigger.click();
        }
      });
    }
    const label = chapter.querySelector('.toc-chapter-info-label')?.textContent || '';
    trigger.setAttribute('aria-expanded', String(!!chapter.querySelector('.toc-chapter-details')));
    trigger.setAttribute('aria-label', trigger.textContent.trim() + ' · ' + label);
  }
  const lookup = node => {
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const chapter = node.closest('.toc-chapter');
    if (chapter) connect(chapter);
    else node.querySelectorAll('.toc-chapter').forEach(connect);
  };
  lookup(app);
  new MutationObserver(records => {
    for (const change of records) {
      if (change.target.closest('.toc-chapter')) lookup(change.target);
      else change.addedNodes.forEach(lookup);
    }
  }).observe(app,{subtree:true, childList:true});
})();

/* Quatre raccourcis vers les chapitres existants du lecteur. */
(() => {
  const app = document.getElementById('app');
  if (!app) return;
  const modules = [
    ['reperer', 'Repérer', 'Explorer une envie'],
    ['preparer', 'Préparer', 'Organiser le départ'],
    ['suivre', 'Suivre', 'Ajuster le suivi'],
    ['valoriser', 'Valoriser', 'Faire valoir ses acquis']
  ];
  function mount(cover) {
    if (cover.querySelector('.rm-itineraire')) return;
    const image = cover.querySelector('.epoc-trailer img[src*="rv87_accueil"]');
    const id = image?.getAttribute('src')?.match(/epocs\/([^/]+)/)?.[1];
    if (!id || !/^ROAMING[-\w]+$/.test(id)) return;
    const nav = document.createElement('nav');
    nav.className = 'rm-itineraire';
    nav.setAttribute('aria-label','Accès direct aux quatre modules');
    modules.forEach(([slug,title,purpose],index) => {
      const link = document.createElement('a');
      const route = '/epoc/play/' + id + '/' + slug + '-v60-ch';
      link.href = new URL('.'+route,document.baseURI).href;
      link.className = 'rm-etape';
      link.dataset.station = slug;
      link.setAttribute('aria-label','Module '+(index+1)+' · '+title+' — '+purpose);
      const text = document.createElement('span');
      text.className = 'rm-legende';
      const name = document.createElement('strong');
      name.textContent = title;
      const hint = document.createElement('small');
      hint.textContent = purpose;
      text.append(name,hint);
      link.append(text);
      link.addEventListener('click', event => {
        if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.defaultPrevented) return;
        // Préférer le routeur déjà monté. Le lien reste utilisable sans celui-ci.
        const router = app.__vue_app__?.config?.globalProperties?.$router;
        if (!router?.push || !router.hasRoute?.('Player')) return;
        event.preventDefault();
        router.push(route).catch(() => location.assign(link.href));
      });
      nav.append(link);
    });
    const details = cover.querySelector('.epoc-specs');
    if (details) {
      details.after(nav);
    }
  }
  function find(node) {
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const trailer = '.epoc-trailer img[src*="rv87_accueil"]';
    const img = node.matches(trailer) ? node : node.querySelector(trailer);
    const cover = img?.closest('.wrapper');
    if (cover) mount(cover);
  }
  find(app);
  new MutationObserver(changes => {
    for (const change of changes) change.addedNodes.forEach(find);
  }).observe(app,{subtree:true,childList:true});
})();

/* Le dessin reste une image native avec son texte alternatif. */
(() => {
  const app = document.getElementById('app');
  if (!app) return;
  const selector = '.rm-hero > img.hero[data-rm-scene]';
  function frame(image) {
    if (!image.matches(selector)) return;
    if (image.closest('[data-rv-page="preparer-v60-b01"]') && image.getAttribute('src')?.endsWith('/v60_preparer_01.jpg')) {
      image.src = image.src.replace('v60_preparer_01.jpg','v60_preparer_09.jpg');
      image.alt = "Samir prépare sa valise. Ses documents, son argent et une photo de ses proches sont devant lui.";
    }
    const figure = document.createElement('div');
    figure.className = 'rv-fig rv-fig--blob rm-vignette';
    image.before(figure);
    figure.append(image);
  }
  function decorate(el) {
    if (el.nodeType !== Node.ELEMENT_NODE) return;
    if (el.matches(selector)) frame(el);
    else el.querySelectorAll(selector).forEach(frame);
  }
  decorate(app);
  new MutationObserver(records=>{
    for (const change of records) change.addedNodes.forEach(decorate);
  }).observe(app,{subtree:true,childList:true});
})();
