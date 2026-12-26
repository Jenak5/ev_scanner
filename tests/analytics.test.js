const {describe, it} = require('node:test');
const assert = require('node:assert/strict');
const A = require('../analytics.js');

function graded(partial){
  return Object.assign({
    type:'straight', status:'lost', hit:false, wager:10, payout:0,
    ev:0.04, sport:'NFL', marketKey:'spreads', stat:'Spread',
    dir:'+3.5', direction:'+3.5', player:'Away Team', outcomeName:'Away Team',
    homeTeam:'Home Team', awayTeam:'Away Team', takenOdds:-110, verdict:'RECHECK'
  }, partial);
}

describe('Leak-Finder buckets and sample-size discipline', ()=>{
  it('returns a starter state when nothing is graded', ()=>{
    const lf=A.buildLeakFinder([]);
    assert.equal(lf.empty, true);
    assert.equal(lf.starter, true);
    assert.equal(lf.biggestLeak, null);
    assert.match(lf.note, /12 graded/);
  });

  it('keeps tiny samples in Watch and does not name a biggest leak', ()=>{
    const rows=[
      graded({id:'1', status:'lost', hit:false}),
      graded({id:'2', status:'lost', hit:false}),
      graded({id:'3', status:'won', hit:true, payout:19})
    ];
    const lf=A.buildLeakFinder(rows);
    assert.equal(lf.gradedN, 3);
    assert.equal(lf.starter, true);
    assert.equal(lf.biggestLeak, null);
    assert.ok(lf.buckets.every(b=>b.status==='Watch'));
    assert.match(lf.note, /Watch/);
  });

  it('groups by league, side/role, market, skeptic verdict, and edge band', ()=>{
    const rows=[
      graded({id:'a', sport:'NFL', marketKey:'h2h', stat:'Moneyline', dir:'ML', takenOdds:140, player:'Away Team', outcomeName:'Away Team'}),
      graded({id:'b', sport:'NBA', marketKey:'spreads', stat:'Spread', dir:'-4.5', direction:'-4.5', player:'Home Team', outcomeName:'Home Team', homeTeam:'Home Team', awayTeam:'Away Team', verdict:'KEEP', ev:0.09, status:'won', hit:true, payout:19}),
      graded({id:'c', sport:'NHL', marketKey:'totals', stat:'Total', dir:'OVER', outcomeName:'Over', player:'OVER', line:6.5})
    ];
    const lf=A.buildLeakFinder(rows);
    const labels=lf.buckets.map(b=>b.group+':'+b.label);
    assert.ok(labels.includes('League / Sport:NFL'));
    assert.ok(labels.includes('League / Sport:NBA'));
    assert.ok(labels.includes('Side / Role:Away'));
    assert.ok(labels.includes('Side / Role:Home'));
    assert.ok(labels.includes('Side / Role:Underdog'));
    assert.ok(labels.includes('Side / Role:Favorite'));
    assert.ok(labels.includes('Side / Role:Over'));
    assert.ok(labels.includes('Market type:Moneyline'));
    assert.ok(labels.includes('Market type:Spread'));
    assert.ok(labels.includes('Market type:Total'));
    assert.ok(labels.includes('Edge tier / Skeptic:KEEP'));
    assert.ok(labels.includes('Edge tier / Skeptic:RECHECK'));
    assert.ok(labels.includes('Edge tier / Skeptic:Edge 3–5%'));
    assert.ok(labels.includes('Edge tier / Skeptic:Edge 8%+'));
  });

  it('marks a large negative bucket as an Actionable Leak and highlights the biggest one', ()=>{
    const rows=[];
    for(let i=0;i<12;i++){
      rows.push(graded({
        id:'nfl'+i, sport:'NFL', status:'lost', hit:false, wager:10,
        clvPct:-2.4, clvCents:-1.8, verdict:'RECHECK'
      }));
    }
    for(let i=0;i<8;i++){
      rows.push(graded({
        id:'nba'+i, sport:'NBA', status:'won', hit:true, payout:19.1, wager:10,
        clvPct:1.6, clvCents:1.1, verdict:'KEEP', marketKey:'h2h', stat:'Moneyline', dir:'ML', takenOdds:-130
      }));
    }
    const lf=A.buildLeakFinder(rows);
    assert.equal(lf.ready, true);
    const nfl=lf.buckets.find(b=>b.group==='League / Sport' && b.label==='NFL');
    const nba=lf.buckets.find(b=>b.group==='League / Sport' && b.label==='NBA');
    assert.equal(nfl.n, 12);
    assert.equal(nfl.record, '0-12');
    assert.ok(nfl.roi < 0);
    assert.equal(nfl.status, 'Actionable Leak');
    assert.equal(nba.status, 'Working');
    assert.ok(lf.biggestLeak);
    assert.equal(lf.biggestLeak.label, 'NFL');
    assert.match(lf.note, /biggest leak/i);
  });

  it('computes ROI, units, and average CLV for a bucket', ()=>{
    const rows=[
      graded({id:'1', status:'won', hit:true, wager:10, payout:20, clvPct:2, ev:0.04}),
      graded({id:'2', status:'lost', hit:false, wager:10, payout:0, clvPct:-1, ev:0.06})
    ];
    const lf=A.buildLeakFinder(rows);
    const nfl=lf.buckets.find(b=>b.label==='NFL');
    assert.equal(nfl.n, 2);
    assert.equal(nfl.record, '1-1');
    assert.equal(Number(nfl.roi.toFixed(1)), 0);
    assert.equal(Number(nfl.units.toFixed(2)), 0);
    assert.equal(Number(nfl.avgClv.toFixed(1)), 0.5);
    assert.equal(Number((nfl.avgEdge*100).toFixed(1)), 5);
  });
});

describe('Steam Guard price movement and Skeptic Unless', ()=>{
  const basePick={
    marketKey:'h2h', stat:'Moneyline', direction:'ML', outcomeName:'Seattle Seahawks',
    bestPrice:-205, fairProb:0.62, bookProb:A.americanToProb(-205)
  };

  it('does not flag or drop a play with no prior movement history', ()=>{
    const steam=A.evaluateSteamGuard(basePick, {
      openingPrice:-205, openingLine:null, priorPrice:null, currentPrice:-205
    });
    assert.equal(steam.hasHistory, false);
    assert.equal(steam.triggered, false);
    const merged=A.applySteamToSkeptic('KEEP', ['Single-book DraftKings-only line'], steam);
    assert.equal(merged.verdict, 'KEEP');
    assert.equal(merged.flags.length, 1);
  });

  it('first-seen snapshot equals current and is not treated as steam', ()=>{
    const store={};
    A.upsertSnapshot(store, 'g1|h2h|Rams', {price:120, at:'t1'});
    const snap=store['g1|h2h|Rams'];
    assert.equal(snap.openingPrice, 120);
    assert.equal(snap.openingSource, 'first-seen');
    const steam=A.evaluateSteamGuard({marketKey:'h2h', bestPrice:120, fairProb:.48, bookProb:A.americanToProb(120)}, snap);
    assert.equal(steam.triggered, false);
  });

  it('uses ESPN-style opening odds on the first scan and flags a 5¢+ Unless move', ()=>{
    const store={};
    A.upsertSnapshot(store, '401|h2h|Seattle Seahawks', {price:-205, openPrice:-120, source:'espn-open'});
    const steam=A.evaluateSteamGuard(basePick, store['401|h2h|Seattle Seahawks']);
    assert.equal(steam.hasHistory, true);
    assert.ok(steam.centsAgainst >= 5);
    assert.equal(steam.triggered, true);
    assert.match(steam.label, /-120 → -205/);
    assert.match(steam.reason, /^Unless:/);
    const merged=A.applySteamToSkeptic('KEEP', [], steam);
    assert.ok(merged.verdict==='RECHECK' || merged.verdict==='DROP');
    assert.match(merged.flags[0], /Unless:/);
  });

  it('DROPs when the steamed price is already through fair value', ()=>{
    const steam=A.evaluateSteamGuard({
      marketKey:'h2h', bestPrice:-150, fairProb:0.55, bookProb:A.americanToProb(-150)
    }, {openingPrice:-110, currentPrice:-150});
    assert.equal(steam.pastFair, true);
    assert.equal(steam.triggered, true);
    assert.equal(steam.severity, 'drop');
    const merged=A.applySteamToSkeptic('KEEP', ['Thin book count'], steam);
    assert.equal(merged.verdict, 'DROP');
  });

  it('does not flag steam that moved in the bettor\'s favor', ()=>{
    const steam=A.evaluateSteamGuard({
      marketKey:'h2h', bestPrice:150, fairProb:0.46, bookProb:A.americanToProb(150)
    }, {openingPrice:120, currentPrice:150});
    assert.ok(steam.centsAgainst < 0);
    assert.equal(steam.triggered, false);
  });

  it('flags a 2.0 point spread move against the bettor', ()=>{
    const steam=A.evaluateSteamGuard({
      marketKey:'spreads', stat:'Spread', direction:'-3.5', line:'',
      bestPrice:-110, fairProb:0.54, bookProb:A.americanToProb(-110)
    }, {openingPrice:-110, openingLine:-1.5, currentPrice:-110, currentLine:-3.5});
    assert.ok(steam.pointsAgainst >= 2);
    assert.equal(steam.triggered, true);
    assert.match(steam.label, /-1.5 → -3.5/);
  });

  it('flags a total that moved 2+ points against an Over', ()=>{
    const steam=A.evaluateSteamGuard({
      marketKey:'totals', stat:'Total', direction:'OVER', outcomeName:'Over', line:47.5,
      bestPrice:-110, fairProb:0.53, bookProb:A.americanToProb(-110)
    }, {openingPrice:-110, openingLine:44.5, currentPrice:-110, currentLine:47.5});
    assert.equal(steam.pointsAgainst, 3);
    assert.equal(steam.triggered, true);
    assert.match(steam.label, /pts against/);
  });

  it('does not flag an Under when the total moved up', ()=>{
    const steam=A.evaluateSteamGuard({
      marketKey:'totals', stat:'Total', direction:'UNDER', outcomeName:'Under', line:47.5,
      bestPrice:-110, fairProb:0.53, bookProb:A.americanToProb(-110)
    }, {openingPrice:-110, openingLine:44.5, currentPrice:-110, currentLine:47.5});
    assert.ok(steam.pointsAgainst < 0);
    assert.equal(steam.triggered, false);
    assert.match(steam.label, /pts with you/);
    assert.doesNotMatch(steam.label, /pts against/);
  });

  it('honors a disabled Steam Guard setting', ()=>{
    const steam=A.evaluateSteamGuard(basePick, {openingPrice:-120, currentPrice:-205}, {enabled:false, cents:5, points:2});
    assert.equal(steam.triggered, false);
  });

  it('records prior price when a later scan updates the snapshot', ()=>{
    const store={};
    A.upsertSnapshot(store, 'g|spreads|Home', {price:-110, line:-1.5, openPrice:-105, openLine:-1.5});
    A.upsertSnapshot(store, 'g|spreads|Home', {price:-118, line:-3.5});
    const snap=store['g|spreads|Home'];
    assert.equal(snap.openingPrice, -105);
    assert.equal(snap.priorPrice, -110);
    assert.equal(snap.currentPrice, -118);
    assert.equal(snap.currentLine, -3.5);
  });
});
