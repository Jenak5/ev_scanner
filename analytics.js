/* Pure leak-finder + steam-guard helpers.
   Browser: loaded before app.js. Node tests: require('./analytics.js'). */
(function(root){
  const LEAK_BUCKET_MIN_N = 8;
  const LEAK_ALERT_MIN_GRADED = 12;
  const DEFAULT_STEAM = {enabled:true, cents:5, points:2};

  function americanToProb(odds){
    if(odds==null||odds===''||isNaN(odds)||Number(odds)===0)return null;
    const n=Number(odds);
    return n>0?100/(n+100):Math.abs(n)/(Math.abs(n)+100);
  }
  function fmtOdds(n){
    if(n==null||n==='')return '—';
    return (n>0?'+':'')+n;
  }
  function namesMatch(a,b){
    const na=String(a||'').toLowerCase().replace(/[^a-z0-9 ]/g,'').replace(/\s+/g,' ').trim();
    const nb=String(b||'').toLowerCase().replace(/[^a-z0-9 ]/g,'').replace(/\s+/g,' ').trim();
    if(!na||!nb)return false;
    if(na===nb||na.includes(nb)||nb.includes(na))return true;
    const la=na.split(' ').pop(), lb=nb.split(' ').pop();
    const generic={team:1,fc:1,sc:1,united:1,city:1,club:1};
    if(generic[la]||generic[lb])return false;
    return la.length>3&&lb.length>3&&la===lb;
  }
  function parseSpreadLine(pick){
    if(pick==null)return null;
    if(pick.line!==''&&pick.line!=null&&!isNaN(Number(pick.line))&&pick.marketKey!=='h2h')return Number(pick.line);
    const dir=String((pick.direction||'')+' '+(pick.dir||''));
    const m=dir.match(/([+-]?\d+(?:\.\d+)?)/);
    if(m && (pick.marketKey==='spreads'||pick.stat==='Spread'||/[+-]/.test(dir)))return Number(m[1]);
    return null;
  }
  function parseTotalLine(pick){
    if(pick==null)return null;
    if(pick.line!==''&&pick.line!=null&&!isNaN(Number(pick.line)))return Number(pick.line);
    const dir=String(pick.direction||pick.dir||'');
    const m=dir.match(/(\d+(?:\.\d+)?)/);
    return m?Number(m[1]):null;
  }
  function marketType(pick){
    const key=String(pick.marketKey||'');
    const stat=String(pick.stat||'');
    if(key==='h2h'||stat==='Moneyline'||pick.dir==='ML'||pick.direction==='ML')return 'Moneyline';
    if(key==='spreads'||stat==='Spread')return 'Spread';
    if(key==='totals'||stat==='Total')return 'Total';
    if(key.indexOf('player_')===0||key.indexOf('batter_')===0||key.indexOf('pitcher_')===0)return 'Props';
    if(stat && stat!=='Moneyline' && stat!=='Spread' && stat!=='Total')return 'Props';
    return stat||'Other';
  }
  function homeAwayRole(pick){
    const mkt=marketType(pick);
    if(mkt==='Total'||mkt==='Props')return null;
    const side=pick.outcomeName||pick.player||'';
    if(pick.homeTeam && namesMatch(side, pick.homeTeam))return 'Home';
    if(pick.awayTeam && namesMatch(side, pick.awayTeam))return 'Away';
    return null;
  }
  function favoriteRole(pick){
    const mkt=marketType(pick);
    if(mkt==='Total'){
      const d=String((pick.direction||'')+' '+(pick.dir||'')+' '+(pick.outcomeName||'')).toUpperCase();
      if(d.indexOf('OVER')>=0)return 'Over';
      if(d.indexOf('UNDER')>=0)return 'Under';
      return null;
    }
    if(mkt==='Spread'){
      const line=parseSpreadLine(pick);
      if(line==null)return null;
      if(line<0)return 'Favorite';
      if(line>0)return 'Underdog';
      return 'Pick';
    }
    const price=pick.takenOdds!=null?pick.takenOdds:pick.price!=null?pick.price:pick.bestPrice;
    if(price==null)return null;
    if(Number(price)<0)return 'Favorite';
    if(Number(price)>0)return 'Underdog';
    return 'Pick';
  }
  function edgeBand(ev){
    const n=Number(ev);
    if(isNaN(n))return 'Unknown edge';
    if(n<0.03)return 'Edge <3%';
    if(n<0.05)return 'Edge 3–5%';
    if(n<0.08)return 'Edge 5–8%';
    return 'Edge 8%+';
  }
  function gradedStraight(results){
    return (results||[]).filter(r=>r && r.status!=='pending' && r.type!=='parlay' && (r.hit===true||r.hit===false||r.status==='won'||r.status==='lost'));
  }
  function pickProfit(r){
    const wager=Number(r.wager)||0;
    if(r.hit===true||r.status==='won')return (Number(r.payout)||0)-wager;
    return -wager;
  }
  function summarizeBucket(label, group, picks){
    const n=picks.length;
    const wins=picks.filter(r=>r.hit===true||r.status==='won').length;
    const losses=n-wins;
    const wagered=picks.reduce((s,r)=>s+(Number(r.wager)||0),0);
    const profit=picks.reduce((s,r)=>s+pickProfit(r),0);
    const roi=wagered?profit/wagered*100:0;
    const avgWager=n?wagered/n:0;
    const units=avgWager?profit/avgWager:0;
    const withEv=picks.filter(r=>r.ev!=null&&!isNaN(r.ev));
    const avgEdge=withEv.length?withEv.reduce((s,r)=>s+Number(r.ev),0)/withEv.length:null;
    const withClv=picks.filter(r=>r.clvPct!=null&&!isNaN(r.clvPct));
    const avgClv=withClv.length?withClv.reduce((s,r)=>s+Number(r.clvPct),0)/withClv.length:null;
    const avgCents=withClv.length?withClv.reduce((s,r)=>s+Number(r.clvCents||0),0)/withClv.length:null;
    const status=leakStatus({n,roi,avgClv,profit});
    return {group,label,n,wins,losses,record:wins+'-'+losses,wagered,profit,roi,units,avgEdge,avgClv,avgCents,clvN:withClv.length,status};
  }
  function leakStatus(bucket){
    const n=bucket.n||0;
    const roi=bucket.roi||0;
    const clv=bucket.avgClv;
    if(n<LEAK_BUCKET_MIN_N)return 'Watch';
    const clvNeg=clv!=null && clv<0;
    const clvPos=clv!=null && clv>0;
    if(roi<0 && (clv==null || clvNeg || roi<=-8))return 'Actionable Leak';
    if(roi>=0 && (clv==null || clvPos || roi>=5) && !(clv!=null && clv<=-2 && roi<3))return 'Working';
    return 'Watch';
  }
  function addToMap(map, group, label, pick){
    if(!label)return;
    const key=group+'|'+label;
    if(!map[key])map[key]={group,label,picks:[]};
    map[key].picks.push(pick);
  }
  function buildLeakFinder(results, opts){
    opts=opts||{};
    const minGraded=opts.minGraded!=null?opts.minGraded:LEAK_ALERT_MIN_GRADED;
    const graded=gradedStraight(results);
    const pending=(results||[]).filter(r=>r && r.status==='pending').length;
    const map={};
    graded.forEach(pick=>{
      addToMap(map,'League / Sport', pick.sport||'Unknown', pick);
      const ha=homeAwayRole(pick);
      if(ha)addToMap(map,'Side / Role', ha, pick);
      const fav=favoriteRole(pick);
      if(fav)addToMap(map,'Side / Role', fav, pick);
      addToMap(map,'Market type', marketType(pick), pick);
      if(pick.verdict)addToMap(map,'Edge tier / Skeptic', pick.verdict, pick);
      addToMap(map,'Edge tier / Skeptic', edgeBand(pick.ev), pick);
    });
    const buckets=Object.keys(map).map(k=>summarizeBucket(map[k].label, map[k].group, map[k].picks));
    buckets.sort((a,b)=>{
      const rank={ 'Actionable Leak':0, Watch:1, Working:2 };
      if(rank[a.status]!==rank[b.status])return rank[a.status]-rank[b.status];
      if(a.roi!==b.roi)return a.roi-b.roi;
      return b.n-a.n;
    });
    const groups=['League / Sport','Side / Role','Market type','Edge tier / Skeptic'].map(name=>({
      name,
      buckets:buckets.filter(b=>b.group===name)
    })).filter(g=>g.buckets.length);
    const leaks=buckets.filter(b=>b.status==='Actionable Leak');
    const biggest=leaks.length?leaks.slice().sort((a,b)=>a.roi-b.roi || b.n-a.n)[0]:null;
    const ready=graded.length>=minGraded;
    return {
      gradedN:graded.length,
      pendingN:pending,
      minGraded,
      bucketMinN:LEAK_BUCKET_MIN_N,
      ready,
      empty:graded.length===0,
      starter:!ready,
      buckets,
      groups,
      biggestLeak:ready?biggest:null,
      note: leakNote(graded.length, minGraded, ready?biggest:null)
    };
  }
  function leakNote(gradedN, minGraded, biggest){
    if(!gradedN){
      return 'Leak-Finder activates after '+minGraded+' graded straight bets. Grade W/L on logged plays, or load sample CLV bets to preview the buckets. Do not retune the scanner from an empty history.';
    }
    if(gradedN<minGraded){
      return 'Only '+gradedN+' graded pick'+(gradedN===1?'':'s')+' so far. Leak alerts stay in Watch until '+minGraded+' graded straight bets. Small samples swing wildly — do not patch a league or market off 2–3 results.';
    }
    if(biggest){
      return 'Out-of-sample discipline: fix the single biggest leak first ('+biggest.group+': '+biggest.label+', N='+biggest.n+', ROI '+(biggest.roi>=0?'+':'')+biggest.roi.toFixed(1)+'%). Ignore tiny Watch buckets even if they look ugly.';
    }
    return 'No Actionable Leak yet. Keep grading. A bucket needs at least '+LEAK_BUCKET_MIN_N+' graded picks and persistently negative ROI/CLV before it is worth changing process.';
  }

  function snapshotKey(parts){
    const eventId=parts.eventId||parts.event||'';
    const market=parts.marketKey||parts.stat||'';
    let side=parts.outcomeName||parts.player||parts.dir||parts.direction||'';
    if(marketType(parts)==='Props' && parts.player){
      side=parts.player+'|'+(parts.outcomeName||parts.direction||parts.dir||'');
    }
    return [eventId, market, side].join('|');
  }
  function upsertSnapshot(store, key, tick){
    if(!store||!key||!tick||tick.price==null)return store?store[key]:null;
    const at=tick.at||new Date().toISOString();
    const prev=store[key];
    if(!prev){
      store[key]={
        openingPrice: tick.openPrice!=null?tick.openPrice:tick.price,
        openingLine: tick.openLine!=null?tick.openLine:(tick.line!=null?tick.line:null),
        openingSource: tick.openPrice!=null||tick.openLine!=null?(tick.source||'feed-open'):'first-seen',
        priorPrice:null, priorLine:null,
        currentPrice:tick.price,
        currentLine:tick.line!=null?tick.line:null,
        updatedAt:at
      };
      return store[key];
    }
    if(tick.openPrice!=null){
      prev.openingPrice=tick.openPrice;
      prev.openingSource=tick.source||'feed-open';
    }
    if(tick.openLine!=null)prev.openingLine=tick.openLine;
    const priceMoved=prev.currentPrice!==tick.price;
    const lineMoved=(tick.line!=null||prev.currentLine!=null) && Number(prev.currentLine)!==Number(tick.line);
    if(priceMoved||lineMoved){
      prev.priorPrice=prev.currentPrice;
      prev.priorLine=prev.currentLine;
    }
    prev.currentPrice=tick.price;
    if(tick.line!=null)prev.currentLine=tick.line;
    prev.updatedAt=at;
    return prev;
  }
  function impliedCents(fromOdds, toOdds){
    const a=americanToProb(fromOdds), b=americanToProb(toOdds);
    if(a==null||b==null)return null;
    return (b-a)*100;
  }
  function lineMoveAgainst(pick, openLine, currentLine){
    if(openLine==null||currentLine==null||isNaN(openLine)||isNaN(currentLine))return 0;
    const mkt=marketType(pick);
    if(mkt==='Spread'){
      // Smaller / more negative number is worse for the side being bet.
      return Number(openLine)-Number(currentLine);
    }
    if(mkt==='Total'||mkt==='Props'){
      const d=String(pick.direction||pick.dir||pick.outcomeName||'').toUpperCase();
      if(d.indexOf('UNDER')>=0)return Number(openLine)-Number(currentLine);
      return Number(currentLine)-Number(openLine);
    }
    return 0;
  }
  function steamSettings(raw){
    const s=Object.assign({}, DEFAULT_STEAM, raw||{});
    s.cents=Math.max(0.5, Number(s.cents)||DEFAULT_STEAM.cents);
    s.points=Math.max(0.5, Number(s.points)||DEFAULT_STEAM.points);
    s.enabled=s.enabled!==false;
    return s;
  }
  function movementLabel(evald){
    if(!evald||!evald.hasHistory)return '';
    const bits=[];
    if(evald.openingPrice!=null && evald.currentPrice!=null && evald.openingPrice!==evald.currentPrice){
      bits.push(fmtOdds(evald.openingPrice)+' → '+fmtOdds(evald.currentPrice));
    }else if(evald.priorPrice!=null && evald.currentPrice!=null && evald.priorPrice!==evald.currentPrice){
      bits.push(fmtOdds(evald.priorPrice)+' → '+fmtOdds(evald.currentPrice));
    }
    if(evald.openingLine!=null && evald.currentLine!=null && Number(evald.openingLine)!==Number(evald.currentLine)){
      bits.push(evald.openingLine+' → '+evald.currentLine);
    }else if(evald.priorLine!=null && evald.currentLine!=null && Number(evald.priorLine)!==Number(evald.currentLine)){
      bits.push(evald.priorLine+' → '+evald.currentLine);
    }
    if(evald.centsAgainst!=null && Math.abs(evald.centsAgainst)>=0.05){
      bits.push((evald.centsAgainst>=0?'+':'')+evald.centsAgainst.toFixed(1)+'¢');
    }
    if(evald.pointsAgainst && Math.abs(evald.pointsAgainst)>=0.05){
      if(evald.pointsAgainst>0)bits.push('+'+Number(evald.pointsAgainst).toFixed(1)+' pts against');
      else bits.push(Math.abs(Number(evald.pointsAgainst)).toFixed(1)+' pts with you');
    }
    return bits.join(' · ');
  }
  function evaluateSteamGuard(pick, snap, rawSettings){
    const settings=steamSettings(rawSettings);
    const currentPrice=pick.bestPrice!=null?pick.bestPrice:pick.price;
    let currentLine=marketType(pick)==='Spread'?parseSpreadLine(pick):(marketType(pick)==='Total'||marketType(pick)==='Props'?parseTotalLine(pick):null);
    if(currentLine==null && snap && snap.currentLine!=null)currentLine=Number(snap.currentLine);
    const openingPrice=snap&&snap.openingPrice!=null?snap.openingPrice:(pick.openingPrice!=null?pick.openingPrice:null);
    const openingLine=snap&&snap.openingLine!=null?snap.openingLine:(pick.openingLine!=null?pick.openingLine:null);
    const priorPrice=snap&&snap.priorPrice!=null?snap.priorPrice:(pick.priorPrice!=null?pick.priorPrice:null);
    const priorLine=snap&&snap.priorLine!=null?snap.priorLine:(pick.priorLine!=null?pick.priorLine:null);
    const hasOpen=openingPrice!=null && currentPrice!=null && (openingPrice!==currentPrice || (openingLine!=null && currentLine!=null && Number(openingLine)!==Number(currentLine)));
    const hasPrior=priorPrice!=null && currentPrice!=null && (priorPrice!==currentPrice || (priorLine!=null && currentLine!=null && Number(priorLine)!==Number(currentLine)));
    const hasHistory=!!(hasOpen||hasPrior);
    const fromPrice=hasOpen?openingPrice:(hasPrior?priorPrice:null);
    const fromLine=hasOpen?openingLine:(hasPrior?priorLine:null);
    const cents=fromPrice!=null?impliedCents(fromPrice, currentPrice):null;
    const centsAgainst=cents==null?0:cents; // positive = price shortened against the bettor
    const pointsAgainst=lineMoveAgainst(pick, fromLine, currentLine);
    const pastFair=pick.fairProb!=null && pick.bookProb!=null && pick.bookProb+1e-9>=pick.fairProb;
    const steamedCents=centsAgainst>=settings.cents;
    const steamedPoints=pointsAgainst>=settings.points;
    const triggered=settings.enabled && hasHistory && (steamedCents || steamedPoints || (pastFair && (centsAgainst>0.4 || pointsAgainst>0.24)));
    let severity=null;
    if(triggered){
      const severe=pastFair || centsAgainst>=settings.cents*2 || pointsAgainst>=settings.points*2;
      severity=severe?'drop':'recheck';
    }
    const moveFrom=hasOpen?'Opening':'Prior';
    const label=movementLabel({
      hasHistory, openingPrice, openingLine, priorPrice, priorLine, currentPrice, currentLine, centsAgainst:hasHistory?centsAgainst:null, pointsAgainst:hasHistory?pointsAgainst:0
    });
    let reason='';
    if(triggered){
      reason='Unless: line already steamed '+moveFrom+' → Current';
      if(label)reason+=' ('+label+')';
      if(pastFair)reason+=' — current price is through fair value';
      else reason+=' — do not chase a move that is already in the number';
    }
    return {
      hasHistory,
      triggered:!!triggered,
      severity,
      pastFair:!!pastFair,
      centsAgainst:hasHistory?centsAgainst:0,
      pointsAgainst:hasHistory?pointsAgainst:0,
      openingPrice, openingLine, priorPrice, priorLine, currentPrice, currentLine,
      label,
      reason,
      settings
    };
  }
  function applySteamToSkeptic(verdict, flags, steam){
    flags=Array.isArray(flags)?flags.slice():[];
    verdict=verdict||'KEEP';
    if(!steam||!steam.triggered)return {verdict, flags:flags.slice(0,3), steam};
    flags.unshift(steam.reason);
    if(steam.severity==='drop')verdict='DROP';
    else if(verdict==='KEEP')verdict='RECHECK';
    return {verdict, flags:flags.slice(0,4), steam};
  }

  const api={
    LEAK_BUCKET_MIN_N,
    LEAK_ALERT_MIN_GRADED,
    DEFAULT_STEAM,
    americanToProb,
    marketType,
    homeAwayRole,
    favoriteRole,
    edgeBand,
    gradedStraight,
    leakStatus,
    buildLeakFinder,
    snapshotKey,
    upsertSnapshot,
    impliedCents,
    lineMoveAgainst,
    steamSettings,
    evaluateSteamGuard,
    applySteamToSkeptic,
    parseSpreadLine,
    parseTotalLine
  };
  if(typeof module!=='undefined' && module.exports)module.exports=api;
  root.EVAnalytics=api;
})(typeof globalThis!=='undefined'?globalThis:this);
