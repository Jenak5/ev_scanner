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

  const GRADE_BANDS=[
    {l:'A+', min:0.08, c:'#00ffaa', bg:'18,255,170'},
    {l:'A', min:0.06, c:'#10b981', bg:'16,185,129'},
    {l:'B+', min:0.045, c:'#84cc16', bg:'132,204,22'},
    {l:'B', min:0.03, c:'#eab308', bg:'234,179,8'},
    {l:'C', min:0.015, c:'#f97316', bg:'249,115,22'},
    {l:'D', min:0, c:'#ef4444', bg:'239,68,68'},
    {l:'F', min:-Infinity, c:'#f43f5e', bg:'244,63,94'}
  ];
  const DROP_BADGE={l:'DROP', c:'#94a3b8', bg:'148,163,184', muted:true};
  const GRADE_RANK={'A+':0,A:1,'B+':2,B:3,C:4,D:5,F:6,DROP:7};
  const SKEPTIC_DROP_EV=0.20;
  const PICK6_PRESETS={
    2:{legs:2, multiplier:3, label:'2-pick · 3x'},
    3:{legs:3, multiplier:6, label:'3-pick · 6x'},
    4:{legs:4, multiplier:10, label:'4-pick · 10x'},
    5:{legs:5, multiplier:20, label:'5-pick · 20x'},
    6:{legs:6, multiplier:25, label:'6-pick · 25x'}
  };
  const KALSHI_HOSTS=[
    'https://external-api-read.kalshi.com/trade-api/v2',
    'https://api.elections.kalshi.com/trade-api/v2',
    'https://external-api.kalshi.com/trade-api/v2'
  ];
  const KALSHI_SPORT_SERIES=[
    {series:'KXNFLGAME', sport:'NFL', category:'Football'},
    {series:'KXNBAGAME', sport:'NBA', category:'Basketball'},
    {series:'KXNHLGAME', sport:'NHL', category:'Hockey'},
    {series:'KXNCAAFGAME', sport:'NCAAF', category:'Football'},
    {series:'KXNCAAMBGAME', sport:'NCAAB', category:'Basketball'},
    {series:'KXMLBGAME', sport:'MLB', category:'Baseball'}
  ];
  const ODDS_API_GAME_BOOKS=['pinnacle','circasports','betonlineag','draftkings','fanduel','kalshi'];
  const FAIR_BOOK_PRIORITY=['pinnacle','circasports','circa','bookmaker','betcris','lowvig'];

  function getGrade(ev){
    const n=Number(ev);
    if(!isFinite(n))return GRADE_BANDS[GRADE_BANDS.length-1];
    for(let i=0;i<GRADE_BANDS.length;i++){
      if(n>=GRADE_BANDS[i].min)return {l:GRADE_BANDS[i].l, c:GRADE_BANDS[i].c, bg:GRADE_BANDS[i].bg};
    }
    return GRADE_BANDS[GRADE_BANDS.length-1];
  }
  function displayGrade(ev, verdict){
    if(String(verdict||'').toUpperCase()==='DROP')return Object.assign({}, DROP_BADGE);
    return getGrade(ev);
  }
  function clamp01(p){
    const n=Number(p);
    if(!isFinite(n))return null;
    return Math.min(0.999, Math.max(0.001, n));
  }
  function dollarsToCents(v){
    if(v==null||v==='')return null;
    const n=Number(v);
    if(!isFinite(n))return null;
    if(n>1 && n<=100)return Math.round(n*10)/10;
    return Math.round(n*1000)/10;
  }
  function centsToProb(cents){
    if(cents==null||cents==='')return null;
    const n=Number(cents);
    if(!isFinite(n))return null;
    return n/100;
  }
  function kalshiTakerFeeDollars(priceDollars){
    const p=Number(priceDollars);
    if(!isFinite(p) || p<=0 || p>=1)return 0;
    return 0.07 * p * (1-p);
  }
  function kalshiTakerFeeCents(priceCents){
    const p=centsToProb(priceCents);
    if(p==null)return null;
    return kalshiTakerFeeDollars(p)*100;
  }
  function kalshiAllInCost(priceCents, feeMode){
    const p=centsToProb(priceCents);
    if(p==null)return null;
    const fee=String(feeMode||'taker').toLowerCase()==='maker'?0:kalshiTakerFeeDollars(p);
    return p+fee;
  }
  function kalshiNetEv(fairProb, priceCents, feeMode){
    const fair=Number(fairProb);
    const cost=kalshiAllInCost(priceCents, feeMode);
    if(!isFinite(fair) || cost==null || cost<=0)return null;
    const edge=fair-cost;
    return {
      fairProb:fair,
      priceCents:Number(priceCents),
      feeMode:String(feeMode||'taker').toLowerCase()==='maker'?'maker':'taker',
      feeCents:String(feeMode||'taker').toLowerCase()==='maker'?0:kalshiTakerFeeCents(priceCents),
      costCents:cost*100,
      edgeCents:edge*100,
      roiPct:(edge/cost)*100,
      plusEv:edge>0
    };
  }
  function kalshiMaxBuyCents(fairProb, feeMode){
    const fair=Number(fairProb);
    if(!isFinite(fair) || fair<=0 || fair>=1)return null;
    if(String(feeMode||'taker').toLowerCase()==='maker')return Math.floor(fair*1000)/10;
    let lo=0.01, hi=Math.min(0.99, fair);
    for(let i=0;i<40;i++){
      const mid=(lo+hi)/2;
      const cost=mid+kalshiTakerFeeDollars(mid);
      if(cost<fair)lo=mid; else hi=mid;
    }
    return Math.floor(lo*1000)/10;
  }
  function kalshiQuarterKelly(fairProb, priceCents, feeMode, fraction){
    const ev=kalshiNetEv(fairProb, priceCents, feeMode);
    if(!ev || ev.costCents<=0 || ev.costCents>=100)return 0;
    const cost=ev.costCents/100;
    const full=(fairProb-cost)/(1-cost);
    const frac=fraction==null?0.25:Number(fraction);
    return Math.max(0, full*frac);
  }
  function multiplicativeDevig(oddsA, oddsB){
    const a=americanToProb(oddsA), b=americanToProb(oddsB);
    if(a==null||b==null)return null;
    const t=a+b;
    if(t<=0)return null;
    return {a:a/t, b:b/t, overround:t-1, method:'multiplicative'};
  }
  function powerDevig(oddsA, oddsB){
    const a=americanToProb(oddsA), b=americanToProb(oddsB);
    if(a==null||b==null)return null;
    let lo=0.01, hi=8;
    for(let i=0;i<50;i++){
      const k=(lo+hi)/2;
      const s=Math.pow(a,k)+Math.pow(b,k);
      if(s>1)lo=k; else hi=k;
    }
    const k=(lo+hi)/2;
    const pa=Math.pow(a,k), pb=Math.pow(b,k), t=pa+pb;
    if(t<=0)return null;
    return {a:pa/t, b:pb/t, exponent:k, overround:a+b-1, method:'power'};
  }
  function fairCents(prob){
    const p=Number(prob);
    if(!isFinite(p))return null;
    return p*100;
  }
  function pick6PerLegBreakEven(legs, multiplier){
    const n=Number(legs), m=Number(multiplier);
    if(!isFinite(n)||!isFinite(m)||n<1||m<=1)return null;
    return Math.pow(1/m, 1/n);
  }
  function pick6Ev(fairProb, legs, multiplier){
    const p=Number(fairProb);
    const be=pick6PerLegBreakEven(legs, multiplier);
    if(!isFinite(p)||be==null)return null;
    const slipProb=Math.pow(p, Number(legs));
    const slipEv=slipProb*Number(multiplier)-1;
    return {
      fairProb:p,
      legs:Number(legs),
      multiplier:Number(multiplier),
      perLegBreakEven:be,
      perLegEdge:p-be,
      slipProb,
      slipEv,
      plusEv:p>be
    };
  }
  function sleeperBreakEven(multiplier){
    const m=Number(multiplier);
    if(!isFinite(m)||m<=1)return null;
    return 1/m;
  }
  function sleeperEv(fairProb, multiplier){
    const p=Number(fairProb);
    const be=sleeperBreakEven(multiplier);
    if(!isFinite(p)||be==null)return null;
    const ev=p*Number(multiplier)-1;
    return {fairProb:p, multiplier:Number(multiplier), breakEven:be, edge:p-be, ev, plusEv:p>be};
  }
  function sportFromKalshiTicker(ticker){
    const t=String(ticker||'').toUpperCase();
    const hit=KALSHI_SPORT_SERIES.find(s=>t.indexOf(s.series)===0);
    return hit?hit.sport:null;
  }
  function categoryFromKalshiTicker(ticker){
    const t=String(ticker||'').toUpperCase();
    const hit=KALSHI_SPORT_SERIES.find(s=>t.indexOf(s.series)===0);
    return hit?hit.category:'Sports';
  }
  function parseKalshiMarket(raw, extras){
    extras=extras||{};
    if(!raw||typeof raw!=='object')return null;
    const ticker=raw.ticker||raw.market_ticker||'';
    const series=raw.series_ticker||extras.series||String(ticker).split('-')[0]||'';
    const yesBid=dollarsToCents(raw.yes_bid_dollars!=null?raw.yes_bid_dollars:raw.yes_bid);
    const yesAsk=dollarsToCents(raw.yes_ask_dollars!=null?raw.yes_ask_dollars:raw.yes_ask);
    const noBid=dollarsToCents(raw.no_bid_dollars!=null?raw.no_bid_dollars:raw.no_bid);
    const noAsk=dollarsToCents(raw.no_ask_dollars!=null?raw.no_ask_dollars:raw.no_ask);
    const last=dollarsToCents(raw.last_price_dollars!=null?raw.last_price_dollars:raw.last_price);
    return {
      ticker,
      eventTicker:raw.event_ticker||'',
      seriesTicker:series,
      title:raw.title||raw.yes_sub_title||ticker,
      yesLabel:raw.yes_sub_title||'Yes',
      noLabel:raw.no_sub_title||'No',
      sport:raw.sport||extras.sport||sportFromKalshiTicker(series||ticker)||'Sports',
      category:raw.category||extras.category||categoryFromKalshiTicker(series||ticker),
      yesBid, yesAsk, noBid, noAsk, last,
      status:raw.status||'',
      closeTime:raw.close_time||raw.closeTime||'',
      takerFeeYesCents:yesAsk!=null?kalshiTakerFeeCents(yesAsk):null,
      takerFeeNoCents:noAsk!=null?kalshiTakerFeeCents(noAsk):null
    };
  }
  function parseKalshiMarkets(payload, extras){
    const rows=Array.isArray(payload)?payload:(payload&&payload.markets)||[];
    return rows.map(r=>parseKalshiMarket(r, extras)).filter(Boolean);
  }
  function normLoose(s){
    return String(s||'').toLowerCase().replace(/[^a-z0-9 ]/g,'').replace(/\s+/g,' ').trim();
  }
  function kalshiSideMatchesTeam(side, team){
    const ns=normLoose(side), nt=normLoose(team);
    if(!ns||!nt)return false;
    if(ns===nt)return true;
    if(ns.length>=6 && (nt===ns || nt.indexOf(ns+' ')===0))return true;
    const ls=ns.split(' ').pop(), lt=nt.split(' ').pop();
    return ls.length>3 && lt.length>3 && ls===lt;
  }
  function matchKalshiToFair(market, fairs){
    if(!market)return null;
    let best=null;
    (fairs||[]).forEach(row=>{
      if(!row)return;
      if(row.sport && market.sport && row.sport!==market.sport && row.sport!=='MIX')return;
      const labels=[row.player, row.outcomeName, row.homeTeam, row.awayTeam];
      const hit=labels.some(lbl=>kalshiSideMatchesTeam(market.yesLabel, lbl) || kalshiSideMatchesTeam(market.title, lbl));
      if(!hit)return;
      if(!best || (row.sharpConfirmed && !best.sharpConfirmed) || (row.fairProb!=null && best.fairProb==null))best=row;
    });
    return best;
  }
  function pickFairBook(books){
    const list=books||[];
    for(let i=0;i<FAIR_BOOK_PRIORITY.length;i++){
      const key=FAIR_BOOK_PRIORITY[i];
      const hit=list.find(b=>{
        const n=String(b.book||b.name||b.key||'').toLowerCase().replace(/\s+/g,'');
        return n===key || n.indexOf(key)>=0;
      });
      if(hit)return hit;
    }
    return null;
  }
  function oddsApiGameQuery(apiKey){
    return {
      bookmakers: ODDS_API_GAME_BOOKS.join(','),
      markets: 'h2h,spreads,totals',
      oddsFormat: 'american',
      regionsHint: 'eu+us+us_ex',
      creditCostPerSport: 3
    };
  }
  function oddsApiQuotaFromHeaders(headers){
    if(!headers)return {remaining:null, used:null};
    const get=typeof headers.get==='function'
      ? (k)=>headers.get(k)
      : (k)=>headers[k]||headers[k.toLowerCase()]||null;
    const remaining=get('x-requests-remaining');
    const used=get('x-requests-used');
    return {
      remaining: remaining==null||remaining===''?null:Number(remaining),
      used: used==null||used===''?null:Number(used)
    };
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
    parseTotalLine,
    GRADE_BANDS,
    DROP_BADGE,
    GRADE_RANK,
    SKEPTIC_DROP_EV,
    PICK6_PRESETS,
    KALSHI_HOSTS,
    KALSHI_SPORT_SERIES,
    ODDS_API_GAME_BOOKS,
    FAIR_BOOK_PRIORITY,
    getGrade,
    displayGrade,
    dollarsToCents,
    centsToProb,
    kalshiTakerFeeDollars,
    kalshiTakerFeeCents,
    kalshiAllInCost,
    kalshiNetEv,
    kalshiMaxBuyCents,
    kalshiQuarterKelly,
    multiplicativeDevig,
    powerDevig,
    fairCents,
    pick6PerLegBreakEven,
    pick6Ev,
    sleeperBreakEven,
    sleeperEv,
    sportFromKalshiTicker,
    parseKalshiMarket,
    parseKalshiMarkets,
    matchKalshiToFair,
    pickFairBook,
    oddsApiGameQuery,
    oddsApiQuotaFromHeaders
  };
  if(typeof module!=='undefined' && module.exports)module.exports=api;
  root.EVAnalytics=api;
})(typeof globalThis!=='undefined'?globalThis:this);
