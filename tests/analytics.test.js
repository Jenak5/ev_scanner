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

describe('Recalibrated letter grades and DROP badge suppression', ()=>{
  it('maps sharp-edge ranges onto the new letter grades', ()=>{
    assert.equal(A.getGrade(0.08).l, 'A+');
    assert.equal(A.getGrade(0.079).l, 'A');
    assert.equal(A.getGrade(0.06).l, 'A');
    assert.equal(A.getGrade(0.045).l, 'B+');
    assert.equal(A.getGrade(0.03).l, 'B');
    assert.equal(A.getGrade(0.015).l, 'C');
    assert.equal(A.getGrade(0).l, 'D');
    assert.equal(A.getGrade(-0.01).l, 'F');
  });

  it('never shows an A+ or green letter grade on a DROP verdict', ()=>{
    const dropped=A.displayGrade(0.274, 'DROP');
    assert.equal(dropped.l, 'DROP');
    assert.equal(dropped.muted, true);
    assert.notEqual(dropped.c, '#00ffaa');
    const kept=A.displayGrade(0.274, 'KEEP');
    assert.equal(kept.l, 'A+');
  });

  it('keeps the Skeptic 20% EV DROP safeguard even after grade recalibration', ()=>{
    assert.equal(A.SKEPTIC_DROP_EV, 0.20);
    assert.equal(A.getGrade(0.20).l, 'A+');
    assert.equal(A.displayGrade(0.20, 'DROP').l, 'DROP');
  });
});

describe('Kalshi fee math and market parser', ()=>{
  it('charges 1.75 cents taker fee at a 50 cent contract', ()=>{
    assert.equal(Number(A.kalshiTakerFeeCents(50).toFixed(2)), 1.75);
    assert.equal(Number(A.kalshiTakerFeeDollars(0.5).toFixed(4)), 0.0175);
    assert.equal(A.kalshiTakerFeeCents(0), 0);
  });

  it('computes net edge, ROI, max buy, and quarter-Kelly after the taker fee', ()=>{
    const ev=A.kalshiNetEv(0.55, 50, 'taker');
    assert.ok(ev.feeCents > 1.7 && ev.feeCents < 1.8);
    assert.equal(Number(ev.costCents.toFixed(2)), 51.75);
    assert.equal(Number(ev.edgeCents.toFixed(2)), 3.25);
    assert.ok(ev.roiPct > 0);
    const maker=A.kalshiNetEv(0.55, 50, 'maker');
    assert.equal(maker.feeCents, 0);
    assert.equal(Number(maker.edgeCents.toFixed(2)), 5);
    const maxBuy=A.kalshiMaxBuyCents(0.55, 'taker');
    assert.ok(maxBuy < 55);
    const qk=A.kalshiQuarterKelly(0.55, 50, 'taker', 0.25);
    assert.ok(qk > 0 && qk < 0.25);
  });

  it('parses Kalshi dollar quotes into cents and sport labels', ()=>{
    const parsed=A.parseKalshiMarket({
      ticker:'KXNFLGAME-27JAN03DENNE-NE',
      event_ticker:'KXNFLGAME-27JAN03DENNE',
      title:'New England wins',
      yes_sub_title:'New England',
      no_sub_title:'New England',
      yes_bid_dollars:'0.3800',
      yes_ask_dollars:'0.4000',
      no_bid_dollars:'0.6000',
      no_ask_dollars:'0.6200',
      last_price_dollars:'0.4000',
      status:'active'
    });
    assert.equal(parsed.sport, 'NFL');
    assert.equal(parsed.yesBid, 38);
    assert.equal(parsed.yesAsk, 40);
    assert.equal(parsed.noBid, 60);
    assert.equal(parsed.noAsk, 62);
    assert.equal(A.parseKalshiMarkets({markets:[{ticker:'KXNBAGAME-1', title:'NOP wins', yes_ask_dollars:'0.33'}]}).length, 1);
    assert.equal(A.sportFromKalshiTicker('KXNHLGAME-27JAN01MINPIT-PIT'), 'NHL');
  });

  it('matches a Kalshi YES side to a scan fair probability by team name', ()=>{
    const market=A.parseKalshiMarket({
      ticker:'KXNFLGAME-1-NE', series_ticker:'KXNFLGAME', title:'New England wins',
      yes_sub_title:'New England', yes_ask_dollars:'0.40'
    });
    const fair=A.matchKalshiToFair(market, [
      {player:'Buffalo Bills', outcomeName:'Buffalo Bills', sport:'NFL', fairProb:0.44},
      {player:'New England Patriots', outcomeName:'New England Patriots', sport:'NFL', fairProb:0.47, sharpConfirmed:true}
    ]);
    assert.ok(fair);
    assert.equal(fair.fairProb, 0.47);
    const chargers=A.matchKalshiToFair(A.parseKalshiMarket({
      ticker:'KXNFLGAME-1-LAR', series_ticker:'KXNFLGAME', title:'Los Angeles R wins',
      yes_sub_title:'Los Angeles R', yes_ask_dollars:'0.63'
    }), [
      {player:'Los Angeles Rams', outcomeName:'Los Angeles Rams', sport:'NFL', fairProb:0.47, event:'Los Angeles Rams vs Seattle Seahawks'}
    ]);
    assert.equal(chargers, null);
  });
});

describe('Devig, Pick6, and Sleeper EV math', ()=>{
  it('de-vigs a -145 / +115 two-way with multiplicative and power methods', ()=>{
    const multi=A.multiplicativeDevig(-145, 115);
    const power=A.powerDevig(-145, 115);
    assert.ok(multi.a > 0.55 && multi.a < 0.62);
    assert.ok(Math.abs(multi.a + multi.b - 1) < 1e-9);
    assert.ok(power.a > 0.55 && power.a < 0.62);
    assert.ok(Math.abs(power.a + power.b - 1) < 1e-9);
    assert.ok(Math.abs(multi.a - power.a) < 0.02);
    assert.equal(Number(A.fairCents(multi.a).toFixed(1)), Number((multi.a*100).toFixed(1)));
  });

  it('computes Pick6 per-leg break-even and slip EV from editable multipliers', ()=>{
    const be=A.pick6PerLegBreakEven(2, 3);
    assert.equal(Number(be.toFixed(4)), 0.5774);
    const miss=A.pick6Ev(0.55, 2, 3);
    const hit=A.pick6Ev(0.60, 2, 3);
    assert.equal(miss.plusEv, false);
    assert.equal(hit.plusEv, true);
    assert.ok(hit.slipEv > 0);
    assert.equal(A.PICK6_PRESETS[3].multiplier, 6);
  });

  it('computes Sleeper break-even from a 1.81x per-pick multiplier', ()=>{
    const be=A.sleeperBreakEven(1.81);
    assert.equal(Number(be.toFixed(4)), Number((1/1.81).toFixed(4)));
    const ev=A.sleeperEv(0.58, 1.81);
    assert.ok(ev.ev > 0);
    assert.equal(ev.plusEv, true);
    assert.equal(A.sleeperEv(0.50, 1.81).plusEv, false);
  });
});

describe('Odds API sharp-book helpers', ()=>{
  it('prefers Pinnacle over BetOnline when choosing the fair benchmark book', ()=>{
    const book=A.pickFairBook([
      {name:'BetOnline.ag', price:-145},
      {name:'DraftKings', price:-140},
      {name:'Pinnacle', price:-138}
    ]);
    assert.equal(book.name, 'Pinnacle');
  });

  it('reads Odds API quota headers without requiring a key', ()=>{
    const quota=A.oddsApiQuotaFromHeaders({
      get:(k)=>k==='x-requests-remaining'?'412':k==='x-requests-used'?'88':null
    });
    assert.equal(quota.remaining, 412);
    assert.equal(quota.used, 88);
    assert.deepEqual(A.ODDS_API_GAME_BOOKS, ['pinnacle','circasports','betonlineag','draftkings','fanduel','kalshi']);
  });
});
