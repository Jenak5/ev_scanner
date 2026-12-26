/* +EV Scanner v5 — unified Scout → Analyst → Skeptic → Slip Builder → Grader
   Static GitHub Pages app. No backend. API key stays in localStorage only. */

// ═══════════════════════════════════════════════════════════════
// QUANT ENGINE
// ═══════════════════════════════════════════════════════════════
function normalCdf(z){const t=1/(1+.2316419*Math.abs(z)),d=.3989422804*Math.exp(-z*z/2);const p=d*t*(.3193815+t*(-.3565638+t*(1.781478+t*(-1.821256+t*1.330274))));return z>=0?1-p:p}
function calcEv(tp,mp){return(tp-mp)*(1/mp)}
function kellyF(tp,mp,fr){const o=1/mp-1;if(o<=0)return 0;return Math.max(0,((tp*o-(1-tp))/o)*fr)}
function americanToProb(odds){return odds>0?100/(odds+100):Math.abs(odds)/(Math.abs(odds)+100)}
function americanToDecimal(odds){return odds>0?1+odds/100:1+100/Math.abs(odds)}
function probToAmerican(p){if(p<=0||p>=1)return 0;return p>=.5?Math.round(-100*p/(1-p)):Math.round(100*(1-p)/p)}
function fmtOdds(n){if(n==null||n==='')return '—';return (n>0?'+':'')+n}
function getGrade(ev){return EVAnalytics.getGrade(ev)}
function displayGrade(edge){return EVAnalytics.displayGrade(edge&&edge.ev, edge&&edge.verdict)}
const GR=EVAnalytics.GRADE_RANK;
function median(arr){
  const a=arr.filter(n=>n!=null&&!isNaN(n)).slice().sort((x,y)=>x-y);
  if(!a.length)return null;
  const m=Math.floor(a.length/2);
  return a.length%2?a[m]:(a[m-1]+a[m])/2;
}
function esc(s){
  return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function normName(s){return String(s||'').toLowerCase().replace(/[^a-z0-9 ]/g,'').replace(/\s+/g,' ').trim()}
function lastToken(s){const p=normName(s).split(' ');return p[p.length-1]||''}
function namesMatch(a,b){
  const na=normName(a),nb=normName(b);
  if(!na||!nb)return false;
  if(na===nb||na.includes(nb)||nb.includes(na))return true;
  const la=lastToken(a),lb=lastToken(b);
  return la.length>3&&lb.length>3&&(la===lb||na.includes(lb)||nb.includes(la));
}
function fmtTime(iso){
  if(!iso)return '';
  const d=new Date(iso);
  if(isNaN(d.getTime()))return String(iso);
  return d.toLocaleString();
}
function nowIso(){return new Date().toISOString()}

// ═══════════════════════════════════════════════════════════════
// SPORTS + ESPN MAP
// ═══════════════════════════════════════════════════════════════
const CORE_SPORTS=['americanfootball_nfl','americanfootball_ncaaf','basketball_nba','basketball_ncaab','icehockey_nhl','baseball_mlb'];
const ESPN_MAP={
  americanfootball_nfl:{sport:'football',league:'nfl'},
  americanfootball_ncaaf:{sport:'football',league:'college-football'},
  basketball_nba:{sport:'basketball',league:'nba'},
  basketball_ncaab:{sport:'basketball',league:'mens-college-basketball'},
  icehockey_nhl:{sport:'hockey',league:'nhl'},
  baseball_mlb:{sport:'baseball',league:'mlb'}
};
const MODEL_CONFIG={
  basketball_nba:{scale:11,hca:3.0,spreadStd:12,totalStd:12},
  basketball_ncaab:{scale:11,hca:2.5,spreadStd:11,totalStd:11},
  icehockey_nhl:{scale:0.8,hca:0.15,spreadStd:1.5,totalStd:1.2},
  baseball_mlb:{scale:0.5,hca:0.3,spreadStd:3.5,totalStd:2.5},
  americanfootball_nfl:{scale:8,hca:1.8,spreadStd:13.5,totalStd:10},
  americanfootball_ncaaf:{scale:10,hca:2.5,spreadStd:16,totalStd:14}
};
const SHARP_BOOKS=['pinnacle','circa','circasports','bookmaker','betcris','lowvig'];
const TARGET_BOOKS=['betonlineag','betonline','kalshi'];
const SPORTS_MAP={
  basketball_nba:{name:'NBA',e:'🏀',c:'#ff6b35',props:['player_points','player_rebounds','player_assists','player_threes','player_blocks','player_steals','player_turnovers','player_points_rebounds_assists'],gameMarkets:['h2h','spreads','totals']},
  basketball_ncaab:{name:'NCAAB',e:'🏀',c:'#ff9e44',props:['player_points','player_rebounds','player_assists','player_threes'],gameMarkets:['h2h','spreads','totals']},
  basketball_wnba:{name:'WNBA',e:'🏀',c:'#e040fb',props:['player_points','player_rebounds','player_assists'],gameMarkets:['h2h','spreads','totals']},
  americanfootball_nfl:{name:'NFL',e:'🏈',c:'#4ecdc4',props:['player_pass_yds','player_rush_yds','player_reception_yds','player_pass_tds','player_receptions','player_anytime_td'],gameMarkets:['h2h','spreads','totals']},
  americanfootball_ncaaf:{name:'NCAAF',e:'🏈',c:'#66bb6a',props:['player_pass_yds','player_rush_yds','player_reception_yds','player_anytime_td'],gameMarkets:['h2h','spreads','totals']},
  baseball_mlb:{name:'MLB',e:'⚾',c:'#e63946',props:['batter_hits','batter_total_bases','batter_home_runs','pitcher_strikeouts'],gameMarkets:['h2h','spreads','totals']},
  icehockey_nhl:{name:'NHL',e:'🏒',c:'#457b9d',props:['player_points','player_goals','player_assists','player_shots_on_goal'],gameMarkets:['h2h','spreads','totals']},
  soccer_epl:{name:'EPL',e:'⚽',c:'#6a0572',props:['player_goal_scorer_anytime'],gameMarkets:['h2h','spreads','totals']},
  soccer_usa_mls:{name:'MLS',e:'⚽',c:'#1a237e',props:[],gameMarkets:['h2h','spreads','totals']},
  soccer_spain_la_liga:{name:'LA LIGA',e:'⚽',c:'#f57f17',props:[],gameMarkets:['h2h','spreads','totals']},
  soccer_germany_bundesliga:{name:'BUNDES',e:'⚽',c:'#c62828',props:[],gameMarkets:['h2h','spreads','totals']},
  soccer_italy_serie_a:{name:'SERIE A',e:'⚽',c:'#1565c0',props:[],gameMarkets:['h2h','spreads','totals']},
  soccer_france_ligue_one:{name:'LIGUE 1',e:'⚽',c:'#0277bd',props:[],gameMarkets:['h2h','spreads','totals']},
  soccer_uefa_champs_league:{name:'UCL',e:'⚽',c:'#1a237e',props:[],gameMarkets:['h2h','spreads','totals']}
};
const MKT_NAMES={
  player_points:'Points',player_rebounds:'Rebounds',player_assists:'Assists',player_threes:'3PM',player_blocks:'Blocks',player_steals:'Steals',player_turnovers:'Turnovers',player_points_rebounds_assists:'PRA',
  player_pass_yds:'Pass Yds',player_rush_yds:'Rush Yds',player_reception_yds:'Rec Yds',player_pass_tds:'Pass TDs',player_receptions:'Receptions',player_anytime_td:'Anytime TD',
  batter_hits:'Hits',batter_total_bases:'Total Bases',batter_home_runs:'HRs',pitcher_strikeouts:'Strikeouts',
  player_goals:'Goals',player_shots_on_goal:'SOG',player_goal_scorer_anytime:'Anytime Goal',
  h2h:'Moneyline',spreads:'Spread',totals:'Total'
};
function formatMarket(m){return MKT_NAMES[m]||String(m||'').replace(/^(player_|batter_|pitcher_)/,'').replace(/_/g,' ')}
function sportByName(name){return Object.values(SPORTS_MAP).find(v=>v.name===name)}
function sportKeyByName(name){return Object.keys(SPORTS_MAP).find(k=>SPORTS_MAP[k].name===name)}

// ═══════════════════════════════════════════════════════════════
// STATE
// ═══════════════════════════════════════════════════════════════
let TEAM_RATINGS={};
let LIVE_RATINGS={};
let INJURY_DB={};
let NEWS_DB={};
let SCOREBOARD={};
let S={
  tab:'scan',apiKey:'',sharpKey:'',oddsProvider:'espn',bankroll:100,kellyMult:.25,scanning:false,scanProgress:0,scanStatus:'',
  edges:[],results:[],slips:[{name:'Slip 1',legs:[]}],activeSlip:0,filterSport:'ALL',sortBy:'ev',
  expandedIdx:null,minGrade:'B+',filterSource:'ALL',filterVerdict:'KEEP',filterTarget:'ALL',
  selectedSports:CORE_SPORTS.slice(),includeOtherSports:false,scanMode:'quick',
  autoRefresh:false,autoMins:30,creditsRemaining:null,creditsUsed:null,
  pricedAt:null,pricingNote:'',snapshotMeta:null,sampleMode:false,
  matchups:[],pipeline:'idle',resolvingParlay:null,editingSlipLeg:null,
  blendModel:true,manualNotes:{},injuryStatus:'',newsStatus:'',standingsStatus:'',
  steamEnabled:true,steamCents:5,steamPoints:2,
  kalshiMarkets:[],kalshiStatus:'',kalshiSource:'',kalshiLoading:false,kalshiError:'',
  pick6Edges:[],pick6Status:'',
  calc:{
    book:'BetOnline', oddsA:'-145', oddsB:'+115', side:'A',
    kalshiCents:'52', feeMode:'taker',
    pick6Legs:3, pick6Mult:6,
    sleeperMult:'1.81'
  }
};
let autoTimer=null;
let OPEN_SNAPSHOTS={};

function save(){
  try{
    localStorage.setItem('evpro5',JSON.stringify({
      apiKey:S.apiKey,sharpKey:S.sharpKey,oddsProvider:S.oddsProvider,bankroll:S.bankroll,kellyMult:S.kellyMult,results:S.results,edges:S.edges,
      slips:S.slips,activeSlip:S.activeSlip,minGrade:S.minGrade,selectedSports:S.selectedSports,
      includeOtherSports:S.includeOtherSports,scanMode:S.scanMode,autoRefresh:S.autoRefresh,
      autoMins:S.autoMins,blendModel:S.blendModel,manualNotes:S.manualNotes,matchups:S.matchups,
      pricedAt:S.pricedAt,pricingNote:S.pricingNote,creditsRemaining:S.creditsRemaining,
      snapshotMeta:S.snapshotMeta,sampleMode:S.sampleMode,
      steamEnabled:S.steamEnabled,steamCents:S.steamCents,steamPoints:S.steamPoints,
      creditsUsed:S.creditsUsed,calc:S.calc
    }));
    localStorage.setItem('evpro5_opens',JSON.stringify(OPEN_SNAPSHOTS||{}));
  }catch(e){}
}
function load(){
  try{
    let d=JSON.parse(localStorage.getItem('evpro5'));
    if(!d){
      const old=JSON.parse(localStorage.getItem('evpro4'));
      if(old)d={apiKey:old.apiKey,bankroll:old.bankroll,kellyMult:old.kellyMult,results:old.results,edges:old.edges,slips:old.slips,activeSlip:old.activeSlip};
    }
    if(d){
    S.apiKey=d.apiKey||'';S.sharpKey=d.sharpKey||'';S.oddsProvider=d.oddsProvider||'espn';S.bankroll=d.bankroll||100;S.kellyMult=d.kellyMult||.25;
    S.results=d.results||[];S.edges=d.edges||[];S.slips=d.slips||[{name:'Slip 1',legs:[]}];
    S.activeSlip=d.activeSlip||0;if(!S.slips.length)S.slips=[{name:'Slip 1',legs:[]}];
    if(S.activeSlip>=S.slips.length)S.activeSlip=0;
    if(d.minGrade)S.minGrade=d.minGrade;
    if(d.selectedSports&&d.selectedSports.length)S.selectedSports=d.selectedSports;
    S.includeOtherSports=!!d.includeOtherSports;S.scanMode=d.scanMode||'quick';
    S.autoRefresh=!!d.autoRefresh;S.autoMins=d.autoMins||30;S.blendModel=d.blendModel!==false;
    S.manualNotes=d.manualNotes||{};S.matchups=d.matchups||[];S.pricedAt=d.pricedAt||null;
    S.pricingNote=d.pricingNote||'';S.creditsRemaining=d.creditsRemaining??null;
    S.snapshotMeta=d.snapshotMeta||null;S.sampleMode=!!d.sampleMode;
    S.steamEnabled=d.steamEnabled!==false;
    S.steamCents=d.steamCents!=null?Number(d.steamCents):5;
    S.steamPoints=d.steamPoints!=null?Number(d.steamPoints):2;
    if(d.creditsUsed!=null)S.creditsUsed=d.creditsUsed;
    if(d.calc&&typeof d.calc==='object')S.calc=Object.assign({},S.calc,d.calc);
    }
  }catch(e){}
  try{OPEN_SNAPSHOTS=JSON.parse(localStorage.getItem('evpro5_opens')||'{}')||{}}catch(e){OPEN_SNAPSHOTS={}}
}
function steamCfg(){
  return EVAnalytics.steamSettings({enabled:S.steamEnabled,cents:S.steamCents,points:S.steamPoints});
}
function loadCustomRatings(){
  try{
    const cr=JSON.parse(localStorage.getItem('evpro4_ratings')||localStorage.getItem('evpro5_ratings'));
    if(cr)TEAM_RATINGS=cr;
  }catch(e){}
}
function saveCustomRatings(){try{localStorage.setItem('evpro5_ratings',JSON.stringify(TEAM_RATINGS))}catch(e){}}

// ═══════════════════════════════════════════════════════════════
// BOOK / FAIR ODDS ENGINE
// ═══════════════════════════════════════════════════════════════
function bookKey(name){
  let n=String(name||'').toLowerCase().replace(/\s+/g,'').replace(/\.(ag|com|net|io)$/,'');
  if(n.includes('bovada'))return 'bovada';
  if(n.includes('betonline'))return 'betonlineag';
  if(n.includes('betrivers'))return 'betrivers';
  if(n.includes('fanduel'))return 'fanduel';
  if(n.includes('draftkings'))return 'draftkings';
  if(n.includes('pinnacle'))return 'pinnacle';
  if(n.includes('williamhill')||n.includes('caesars'))return 'williamhill_us';
  return n;
}
function isSharpBook(name){return SHARP_BOOKS.includes(bookKey(name))}
function isTargetBook(name){return TARGET_BOOKS.includes(bookKey(name))}
function isBetOnline(name){const k=bookKey(name);return k==='betonlineag'||k==='betonline'}
function isKalshiBook(name){return bookKey(name)==='kalshi'}
function dedupBookmakers(bookmakers){
  const seen={};
  return (bookmakers||[]).filter(bk=>{
    const k=bookKey(bk.title||bk.key||'');
    if(!k||seen[k])return false;
    seen[k]=true;return true;
  });
}
function dedupBooks(books){
  const best={};
  (books||[]).forEach(b=>{
    const key=bookKey(b.name);
    if(!best[key]||americanToProb(b.price)<americanToProb(best[key].price))best[key]=b;
  });
  return Object.values(best);
}
function deVig(impliedMap){
  const keys=Object.keys(impliedMap);
  const total=keys.reduce((s,k)=>s+(impliedMap[k]||0),0);
  const out={};
  if(total<=0)return out;
  keys.forEach(k=>{out[k]=impliedMap[k]/total});
  return out;
}
function fairFromSharpOrMedian(outcomeBooks){
  // outcomeBooks: { outcomeKey: [{book, price}] }
  const keys=Object.keys(outcomeBooks);
  if(keys.length<2)return null;
  const sharpImplied={};
  let sharpOk=true,sharpName='';
  keys.forEach(k=>{
    const books=outcomeBooks[k]||[];
    const sharp=EVAnalytics.pickFairBook(books) || books.find(b=>isSharpBook(b.book||b.name));
    if(!sharp||sharp.price==null)sharpOk=false;
    else{sharpImplied[k]=americanToProb(sharp.price);sharpName=sharp.book||sharp.name}
  });
  if(sharpOk){
    const pin=/pinnacle/i.test(sharpName);
    return{fair:deVig(sharpImplied),source:'sharp',sourceLabel:(pin?'Pinnacle':(sharpName||'Sharp'))+' no-vig',bookCount:Math.max(...keys.map(k=>outcomeBooks[k].length))};
  }
  const medianImplied={};
  keys.forEach(k=>{
    const probs=(outcomeBooks[k]||[]).map(b=>americanToProb(b.price)).filter(p=>p>0);
    medianImplied[k]=median(probs);
  });
  if(keys.some(k=>medianImplied[k]==null))return null;
  const bookCount=Math.max(...keys.map(k=>(outcomeBooks[k]||[]).length));
  return{fair:deVig(medianImplied),source:'consensus',sourceLabel:'De-vigged multi-book median',bookCount};
}

// ═══════════════════════════════════════════════════════════════
// LIVE RATINGS / MODEL
// ═══════════════════════════════════════════════════════════════
function findRating(teamName,sportKey){
  const live=LIVE_RATINGS[sportKey]||{};
  for(const [k,v] of Object.entries(live)){if(namesMatch(k,teamName))return v}
  const custom=TEAM_RATINGS[sportKey]||{};
  for(const [k,v] of Object.entries(custom)){
    if(namesMatch(k,teamName)){
      if(typeof v==='number')return{off:0,def:0,net:v,gp:0,source:'custom'};
      return Object.assign({source:'custom'},v);
    }
  }
  return null;
}
function modelWinProb(r1,r2,scale){return 1/(1+Math.pow(10,-(r1-r2)/scale))}
function computeModelEdge(homeTeam,awayTeam,sportKey){
  const cfg=MODEL_CONFIG[sportKey];
  if(!cfg)return null;
  const homeR=findRating(homeTeam,sportKey),awayR=findRating(awayTeam,sportKey);
  if(!homeR||!awayR)return null;
  const emDiff=(homeR.net||0)-(awayR.net||0);
  const hca=cfg.hca||0;
  const homeProb=modelWinProb((homeR.net||0)+hca,awayR.net||0,cfg.scale);
  let predictedTotal=null;
  if(homeR.off&&awayR.off&&homeR.def&&awayR.def)predictedTotal=((homeR.off+awayR.def)/2)+((awayR.off+homeR.def)/2);
  return{
    homeProb,awayProb:1-homeProb,homeRating:homeR.net,awayRating:awayR.net,emDiff,
    predictedMargin:emDiff+hca,predictedTotal,spreadStd:cfg.spreadStd,totalStd:cfg.totalStd,
    ratingSource:homeR.source||'espn-standings'
  };
}
function blendFair(marketFair,modelProb){
  if(!S.blendModel||modelProb==null||marketFair==null)return{fair:marketFair,blended:false};
  const fair=0.8*marketFair+0.2*modelProb;
  return{fair:Math.min(.98,Math.max(.02,fair)),blended:true};
}

// ═══════════════════════════════════════════════════════════════
// ESPN SCOUT
// ═══════════════════════════════════════════════════════════════
const ESPN_HOSTS=['https://site.web.api.espn.com','https://site.api.espn.com'];
async function espnGet(path){
  let lastErr=null;
  for(const host of ESPN_HOSTS){
    try{
      const res=await fetch(host+path);
      if(!res.ok)throw new Error('ESPN '+res.status);
      return await res.json();
    }catch(e){lastErr=e}
  }
  throw lastErr||new Error('ESPN unavailable');
}
function yyyymmdd(d){
  const x=d||new Date();
  return x.getFullYear()+String(x.getMonth()+1).padStart(2,'0')+String(x.getDate()).padStart(2,'0');
}
async function fetchScoreboard(sportKey){
  const m=ESPN_MAP[sportKey];if(!m)return[];
  const urls=[`/apis/site/v2/sports/${m.sport}/${m.league}/scoreboard`];
  if(sportKey==='americanfootball_ncaaf'){
    const today=new Date();
    for(let i=0;i<8;i++){
      const d=new Date(today.getTime()+i*86400000);
      urls.push(`/apis/site/v2/sports/football/college-football/scoreboard?groups=80&dates=${yyyymmdd(d)}`);
    }
  }
  const games=[];const seen={};
  for(const url of urls){
    try{
      const data=await espnGet(url);
      (data.events||[]).forEach(ev=>{
        if(seen[ev.id])return;seen[ev.id]=true;
        const comp=(ev.competitions||[])[0]||{};
        let home='',away='';
        (comp.competitors||[]).forEach(t=>{
          const name=(t.team||{}).displayName||'';
          if(t.homeAway==='home')home=name;else away=name;
        });
        const notes=(comp.notes||[]).map(n=>n.headline).filter(Boolean);
        games.push({
          id:ev.id,competitionId:comp.id||ev.id,sportKey,home,away,name:ev.name,date:ev.date,
          status:((comp.status||{}).type||{}).description||'',
          notes,neutral:!!comp.neutralSite,odds:(comp.odds||[])[0]||null
        });
      });
    }catch(e){}
  }
  return games;
}
async function fetchInjuries(sportKey){
  const m=ESPN_MAP[sportKey];if(!m)return[];
  try{
    const data=await espnGet(`/apis/site/v2/sports/${m.sport}/${m.league}/injuries`);
    const rows=[];
    (data.injuries||[]).forEach(team=>{
      (team.injuries||[]).forEach(inj=>{
        const status=inj.status||'';
        if(/active/i.test(status) && !/out|doubt|question|day|ir|injured|suspend/i.test(status))return;
        rows.push({
          team:team.displayName,player:(inj.athlete||{}).displayName||'',
          status,comment:inj.shortComment||inj.longComment||'',date:inj.date||data.timestamp||''
        });
      });
    });
    return rows;
  }catch(e){return[]}
}
async function fetchNews(sportKey){
  const m=ESPN_MAP[sportKey];if(!m)return[];
  try{
    const data=await espnGet(`/apis/site/v2/sports/${m.sport}/${m.league}/news`);
    return (data.articles||[]).slice(0,8).map(a=>({headline:a.headline,description:a.description||'',published:a.published||a.lastModified||''}));
  }catch(e){return[]}
}
function statVal(stats,names){
  for(const s of stats||[]){
    if(names.includes(s.name) && s.value!=null && !isNaN(s.value))return Number(s.value);
    if(names.includes(s.name) && s.displayValue && !isNaN(parseFloat(s.displayValue)))return parseFloat(s.displayValue);
  }
  return null;
}
async function fetchStandingsRatings(sportKey){
  const m=ESPN_MAP[sportKey];if(!m)return{};
  try{
    const data=await espnGet(`/apis/v2/sports/${m.sport}/${m.league}/standings`);
    const ratings={};
    const walk=(node)=>{
      const entries=((node.standings||{}).entries)||[];
      entries.forEach(e=>{
        const name=(e.team||{}).displayName;if(!name)return;
        const stats=e.stats||[];
        const wins=statVal(stats,['wins'])||0,losses=statVal(stats,['losses'])||0,ties=statVal(stats,['ties'])||0;
        const gp=statVal(stats,['gamesPlayed'])|| (wins+losses+ties) || 0;
        let net=statVal(stats,['differential']);
        const pf=statVal(stats,['avgPointsFor','pointsFor']);
        const pa=statVal(stats,['avgPointsAgainst','pointsAgainst']);
        const pd=statVal(stats,['pointDifferential']);
        if(net==null && pd!=null && gp)net=pd/gp;
        if(net==null && pf!=null && pa!=null){
          net = (pf>20||pa>20) ? ((gp? (statVal(stats,['pointsFor'])||0)-(statVal(stats,['pointsAgainst'])||0) : 0)/Math.max(gp,1)) : (pf-pa);
        }
        if(net==null)return;
        const off=statVal(stats,['avgPointsFor']) || (gp? (statVal(stats,['pointsFor'])||0)/gp : 0);
        const def=statVal(stats,['avgPointsAgainst']) || (gp? (statVal(stats,['pointsAgainst'])||0)/gp : 0);
        ratings[name]={off,def,net,gp,source:'espn-standings'};
      });
      (node.children||[]).forEach(walk);
    };
    walk(data);
    return ratings;
  }catch(e){return{}}
}
function injuriesForMatchup(home,away,sportKey){
  const rows=INJURY_DB[sportKey]||[];
  return rows.filter(r=>namesMatch(r.team,home)||namesMatch(r.team,away));
}
function relevantInjuries(edge){
  const live=injuriesForMatchup(edge.homeTeam||'',edge.awayTeam||'',edge.sportKey);
  const list=live.length?live:(edge.injuries||[]);
  const serious=list.filter(r=>/out|doubtful|injured reserve|\bir\b|suspension/i.test(r.status));
  const playerHit=list.filter(r=>edge.player && namesMatch(r.player,edge.player));
  return{all:list,serious,playerHit};
}
function newsForMatchup(home,away,sportKey){
  const arts=NEWS_DB[sportKey]||[];
  const keys=[lastToken(home),lastToken(away),normName(home),normName(away)].filter(k=>k&&k.length>3);
  return arts.filter(a=>{
    const t=normName((a.headline||'')+' '+(a.description||''));
    return keys.some(k=>t.includes(k));
  }).slice(0,3);
}
async function scoutPublicData(sportKeys){
  S.injuryStatus='Checking ESPN injuries, news, and standings...';
  const previousMatchups=(S.matchups||[]).slice();
  const matchups=[];
  for(const sportKey of sportKeys){
    if(!ESPN_MAP[sportKey])continue;
    const [games,inj,news,ratings]=await Promise.all([
      fetchScoreboard(sportKey),fetchInjuries(sportKey),fetchNews(sportKey),fetchStandingsRatings(sportKey)
    ]);
    SCOREBOARD[sportKey]=games;
    INJURY_DB[sportKey]=inj;
    NEWS_DB[sportKey]=news;
    LIVE_RATINGS[sportKey]=ratings;
    games.filter(g=>g.status!=='Final').forEach(g=>{
      matchups.push({
        ...g,
        sport:SPORTS_MAP[sportKey].name,
        sportEmoji:SPORTS_MAP[sportKey].e,
        injuries:injuriesForMatchup(g.home,g.away,sportKey).slice(0,8),
        news:newsForMatchup(g.home,g.away,sportKey),
        note:S.manualNotes[g.sportKey+'|'+g.home+'|'+g.away]||''
      });
    });
  }
  S.matchups=matchups.length?matchups:previousMatchups;
  const injCount=Object.values(INJURY_DB).reduce((s,a)=>s+a.length,0);
  const ratingCount=Object.values(LIVE_RATINGS).reduce((s,o)=>s+Object.keys(o).length,0);
  S.injuryStatus=injCount?('ESPN injuries loaded: '+injCount+' reports'):'ESPN injury feed unavailable — add a manual note on any matchup';
  S.standingsStatus=ratingCount?('Live standings ratings: '+ratingCount+' teams'):'Live standings unavailable — market consensus still prices every pick';
  S.newsStatus=Object.values(NEWS_DB).reduce((s,a)=>s+a.length,0)+' news headlines cached';
}

// ═══════════════════════════════════════════════════════════════
// SKEPTIC PASS
// ═══════════════════════════════════════════════════════════════
function skepticPass(edge){
  const flags=[];
  let verdict='KEEP';
  const books=edge.allBooks||[];
  const bookCount=edge.bookCount||books.length;
  const sharpBooks=books.filter(b=>isSharpBook(b.name));
  const bestIsLoneOutlier=bookCount>=3 && books.length && books.filter(b=>Math.abs(americanToProb(b.price)-edge.bookProb)<0.005).length===1;
  const inj=relevantInjuries(edge);
  const modelGap=(edge.modelProb!=null)?Math.abs(edge.modelProb-edge.marketFair):0;

  if(edge.ev>=EVAnalytics.SKEPTIC_DROP_EV){flags.push('Suspiciously large edge — possible stale or mismatched feed');verdict='DROP'}
  if(inj.playerHit.some(r=>/out|injured reserve|ir|suspension/i.test(r.status))){
    flags.push('Active injury alert: '+inj.playerHit[0].player+' is '+inj.playerHit[0].status);
    verdict='DROP';
  }
  if(edge.pricingSource==='espn-free'||edge.singleBook){
    flags.push('Single-book DraftKings-only line — no sharp multi-book confirmation');
    if(verdict==='KEEP' && edge.ev>=0.08)verdict='RECHECK';
  }else if(bookCount<3){flags.push('Thin book count ('+bookCount+') — not a sharp multi-book consensus');if(verdict==='KEEP')verdict='RECHECK'}
  if(bestIsLoneOutlier && !sharpBooks.length && edge.pricingSource!=='sharp'){
    flags.push('Single-book outlier with no sharp confirmation');
    if(verdict==='KEEP')verdict='RECHECK';
    if(edge.ev>=0.12)verdict='DROP';
  }
  if(edge.fairProb<0.28 && Math.abs(edge.bestPrice)>=150){
    flags.push('Heavy vig / longshot variance');
    if(verdict==='KEEP')verdict='RECHECK';
  }
  if(modelGap>=0.08){
    flags.push('Model vs market disagreement ('+(modelGap*100).toFixed(1)+' pts)');
    if(verdict==='KEEP')verdict='RECHECK';
  }
  if(inj.serious.length && verdict!=='DROP'){
    const top=inj.serious[0];
    flags.push('Active injury alert on '+top.team+': '+top.player+' ('+top.status+')');
    verdict='RECHECK';
  }else if(inj.playerHit.length && verdict==='KEEP'){
    flags.push('Lineup note: '+inj.playerHit[0].player+' is '+inj.playerHit[0].status);
    verdict='RECHECK';
  }
  if(edge.sampleMode && flags.length<3)flags.push('Sample slate — confirm live prices before acting');
  return{verdict,flags:flags.slice(0,3)};
}
function edgeSnapshot(edge){
  const key=EVAnalytics.snapshotKey(edge);
  if(OPEN_SNAPSHOTS[key])return OPEN_SNAPSHOTS[key];
  if(edge.openingPrice!=null||edge.openingLine!=null||edge.priorPrice!=null||edge.priorLine!=null){
    return{
      openingPrice:edge.openingPrice,openingLine:edge.openingLine,
      priorPrice:edge.priorPrice,priorLine:edge.priorLine,
      currentPrice:edge.bestPrice,currentLine:edge.marketKey==='spreads'?EVAnalytics.parseSpreadLine(edge):edge.line
    };
  }
  return null;
}
function attachSteam(edge){
  const steam=EVAnalytics.evaluateSteamGuard(edge, edgeSnapshot(edge), steamCfg());
  return Object.assign({},edge,{
    steam,
    moveLabel:steam.label||'',
    openingPrice:steam.openingPrice,openingLine:steam.openingLine,
    priorPrice:steam.priorPrice,priorLine:steam.priorLine
  });
}
function recordSideSnapshot(eventId,marketKey,side,price,line,openPrice,openLine,source){
  if(!eventId||price==null)return;
  EVAnalytics.upsertSnapshot(OPEN_SNAPSHOTS, EVAnalytics.snapshotKey({eventId,marketKey,outcomeName:side}), {
    price, line:line!=null&&line!==''?Number(line):null,
    openPrice:openPrice!=null?openPrice:null,
    openLine:openLine!=null&&openLine!==''?Number(openLine):null,
    source:source||'scan', at:S.pricedAt||nowIso()
  });
}
function applySkeptic(edges){
  return (edges||[]).map(e=>{
    const steamed=attachSteam(e);
    const s=skepticPass(steamed);
    const merged=EVAnalytics.applySteamToSkeptic(s.verdict,s.flags,steamed.steam);
    return Object.assign({},steamed,{verdict:merged.verdict,skepticFlags:merged.flags,grade:getGrade(e.ev||0)});
  });
}

// ═══════════════════════════════════════════════════════════════
// ODDS API HELPERS
// ═══════════════════════════════════════════════════════════════
function captureCredits(res){
  const quota=EVAnalytics.oddsApiQuotaFromHeaders(res.headers);
  if(quota.remaining!=null && !isNaN(quota.remaining))S.creditsRemaining=quota.remaining;
  if(quota.used!=null && !isNaN(quota.used))S.creditsUsed=quota.used;
}
function oddsApiQuotaLabel(){
  if(S.creditsRemaining==null && S.creditsUsed==null)return '';
  const left=S.creditsRemaining!=null?S.creditsRemaining+' left':'— left';
  const used=S.creditsUsed!=null?S.creditsUsed+' used':'';
  return 'Odds API credits: '+left+(used?' · '+used:'');
}
function oddsApiUrl(path, params){
  const q=Object.assign({apiKey:S.apiKey}, params||{});
  const qs=Object.keys(q).filter(k=>q[k]!=null&&q[k]!=='').map(k=>encodeURIComponent(k)+'='+encodeURIComponent(q[k])).join('&');
  return 'https://api.the-odds-api.com/v4'+path+'?'+qs;
}
async function oddsGet(url){
  const res=await fetch(url);
  captureCredits(res);
  if(!res.ok)return null;
  return res.json();
}
function scanSportKeys(){
  const keys=S.selectedSports.filter(k=>SPORTS_MAP[k]);
  if(S.includeOtherSports){
    Object.keys(SPORTS_MAP).forEach(k=>{if(!keys.includes(k))keys.push(k)});
  }
  return keys.length?keys:CORE_SPORTS.slice();
}
function estimateScanCredits(){
  const n=scanSportKeys().length;
  const game=n*6; // 3 markets × 2 regions
  if(S.scanMode!=='deep')return game;
  return game + n*8; // rough props budget
}

// ═══════════════════════════════════════════════════════════════
// ANALYST — BUILD EDGES FROM A GAME
// ═══════════════════════════════════════════════════════════════
function outcomeKey(o){return o.point!=null?o.name+'_'+o.point:o.name}
function buildGameEdges(game,sportKey,modelResult){
  const sport=SPORTS_MAP[sportKey];
  const bookmakers=dedupBookmakers(game.bookmakers||[]);
  const markets={};
  bookmakers.forEach(bk=>{
    (bk.markets||[]).forEach(mkt=>{
      if(!markets[mkt.key])markets[mkt.key]={};
      (mkt.outcomes||[]).forEach(o=>{
        const k=outcomeKey(o);
        if(!markets[mkt.key][k])markets[mkt.key][k]={name:o.name,point:o.point,books:[]};
        markets[mkt.key][k].books.push({book:bk.title||bk.key,price:o.price});
      });
    });
  });
  const edges=[];
  Object.keys(markets).forEach(mktKey=>{
    const outcomes=markets[mktKey];
    // Group complementary sides. For spreads, pair home/away on mirrored points.
    const groups=[];
    if(mktKey==='spreads'){
      const seen={};
      Object.keys(outcomes).forEach(k=>{
        const oc=outcomes[k];
        const pairPoint=oc.point!=null?-oc.point:null;
        const pairName=oc.name===game.home_team?game.away_team:game.home_team;
        const pairKey=pairName+'_'+pairPoint;
        const id=[k,pairKey].sort().join('|');
        if(seen[id]||!outcomes[pairKey])return;
        seen[id]=true;
        groups.push({[k]:outcomes[k],[pairKey]:outcomes[pairKey]});
      });
    }else{
      groups.push(outcomes);
    }
    groups.forEach(group=>{
      const oKeys=Object.keys(group);
      if(oKeys.length<2)return;
      const priced=fairFromSharpOrMedian(Object.fromEntries(oKeys.map(k=>[k,group[k].books])));
      if(!priced)return;
      oKeys.forEach(ok=>{
        const oc=group[ok];
        const books=dedupBooks(oc.books.map(b=>({name:b.book,price:b.price})));
        if(!books.length)return;
        const best=books.reduce((a,b)=>americanToProb(b.price)<americanToProb(a.price)?b:a,books[0]);
        const betonline=books.find(b=>isBetOnline(b.name));
        const kalshi=books.find(b=>isKalshiBook(b.name));
        recordSideSnapshot(game.id,mktKey,oc.name,best.price,oc.point,null,null,'odds-scan');
        const bestProb=americanToProb(best.price);
        let marketFair=priced.fair[ok];
        if(marketFair==null)return;
        let modelProb=null;
        if(modelResult){
          if(mktKey==='h2h'){
            if(oc.name===game.home_team)modelProb=modelResult.homeProb;
            if(oc.name===game.away_team)modelProb=modelResult.awayProb;
          }else if(mktKey==='spreads'&&oc.point!=null){
            let teamMargin=null;
            if(oc.name===game.home_team)teamMargin=modelResult.predictedMargin;
            else if(oc.name===game.away_team)teamMargin=-modelResult.predictedMargin;
            if(teamMargin!=null)modelProb=normalCdf((teamMargin+oc.point)/modelResult.spreadStd);
          }
        }
        const blended=blendFair(marketFair,modelProb);
        const fair=blended.fair;
        const ev=calcEv(fair,bestProb);
        if(ev<.015||fair<.05)return;
        const k=kellyF(fair,bestProb,S.kellyMult);
        let direction=oc.name,line=oc.point!=null?oc.point:'',displayName=(game.home_team||'TBD')+' vs '+(game.away_team||'TBD');
        if(oc.name==='Over'||oc.name==='Under')direction=oc.name.toUpperCase();
        if(oc.name===game.home_team||oc.name===game.away_team){
          displayName=oc.name;
          if(oc.point!=null){direction=oc.point>0?'+'+oc.point:String(oc.point);line=''}
          else direction='ML';
        }
        const source=blended.blended?(priced.source==='sharp'?'both':'model'):(priced.source==='sharp'?'sharp':'cross-book');
        const edge={
          player:displayName,sport:sport.name,sportEmoji:sport.e,sportColor:sport.c,sportKey,
          stat:formatMarket(mktKey),marketKey:mktKey,outcomeName:oc.name,line,direction,
          fairProb:fair,marketFair,modelProb,bookProb:bestProb,bestBook:best.name,bestPrice:best.price,
          ev,grade:getGrade(ev),kelly:k*100,wager:Math.round(S.bankroll*k*100)/100,
          allBooks:books,bookCount:books.length,event:(game.home_team||'TBD')+' vs '+(game.away_team||'TBD'),
          homeTeam:game.home_team,awayTeam:game.away_team,eventId:game.id,commenceTime:game.commence_time,
          time:fmtTime(game.commence_time),source,pricingSource:priced.source,pricingLabel:priced.sourceLabel,
          pricedAt:S.pricedAt,sharpConfirmed:priced.source==='sharp',
          betonlinePrice:betonline?betonline.price:null,
          betonlineEv:betonline?calcEv(fair,americanToProb(betonline.price)):null,
          kalshiPrice:kalshi?kalshi.price:null,
          kalshiCents:kalshi?Math.round(americanToProb(kalshi.price)*1000)/10:null,
          kalshiEv:kalshi?calcEv(fair,americanToProb(kalshi.price)):null
        };
        if(modelResult){
          edge.homeRating=modelResult.homeRating;edge.awayRating=modelResult.awayRating;
          edge.predictedMargin=modelResult.predictedMargin;edge.ratingSource=modelResult.ratingSource;
        }
        const inj=relevantInjuries(edge);
        edge.injuries=inj.all.slice(0,6);
        edges.push(edge);
      });
    });
  });
  return edges;
}

function buildPropEdges(propsData,event,sportKey){
  const sport=SPORTS_MAP[sportKey];
  const bookmakers=dedupBookmakers(propsData.bookmakers||[]);
  const playerLines={};
  bookmakers.forEach(bk=>{
    (bk.markets||[]).forEach(mkt=>{
      const byPlayer={};
      (mkt.outcomes||[]).forEach(o=>{
        const ptKey=o.point!=null?'_@'+o.point:'';
        const key=(o.description||'Unknown')+'_'+mkt.key+ptKey;
        if(!byPlayer[key])byPlayer[key]={player:o.description||'Unknown',market:mkt.key,point:o.point,overs:[],unders:[]};
        if(o.name==='Over'||o.name==='Yes')byPlayer[key].overs.push({book:bk.title,price:o.price,point:o.point});
        if(o.name==='Under'||o.name==='No')byPlayer[key].unders.push({book:bk.title,price:o.price,point:o.point});
      });
      Object.values(byPlayer).forEach(pl=>{
        const ptSuffix=pl.point!=null?'_@'+pl.point:'';
        const key=pl.player+'_'+pl.market+ptSuffix;
        if(!playerLines[key])playerLines[key]={player:pl.player,market:pl.market,books:[],event};
        pl.overs.forEach((ov,i)=>{
          if(!playerLines[key].books.find(b=>b.book===ov.book)){
            playerLines[key].books.push({book:ov.book,overPrice:ov.price,underPrice:pl.unders[i]?pl.unders[i].price:null,point:ov.point});
          }
        });
      });
    });
  });
  const edges=[];
  Object.values(playerLines).forEach(pl=>{
    if(pl.books.length<3)return;
    const overBooks=pl.books.filter(b=>b.overPrice!=null).map(b=>({book:b.book,price:b.overPrice}));
    const underBooks=pl.books.filter(b=>b.underPrice!=null).map(b=>({book:b.book,price:b.underPrice}));
    if(!overBooks.length)return;
    const priced=fairFromSharpOrMedian({over:overBooks,under:underBooks.length?underBooks:overBooks.map(b=>({book:b.book,price:b.price>0?-b.price:Math.round(10000/Math.abs(b.price))}))});
    // If unders missing, fall back to average de-vig of available two-ways
    let fairOver,fairUnder,pricingLabel,pricingSource;
    if(underBooks.length){
      const p=fairFromSharpOrMedian({over:overBooks,under:underBooks});
      if(!p)return;
      fairOver=p.fair.over;fairUnder=p.fair.under;pricingLabel=p.sourceLabel;pricingSource=p.source;
    }else{
      const avgOver=overBooks.map(b=>americanToProb(b.price)).reduce((a,b)=>a+b,0)/overBooks.length;
      fairOver=avgOver;fairUnder=1-avgOver;pricingLabel='One-way market average';pricingSource='consensus';
    }
    const consensusPoint=pl.books.map(b=>b.point).find(p=>p!=null)||'Yes';
    const pushSide=(dir,fair,books,priceField)=>{
      if(!books.length||fair==null)return;
      const best=books.reduce((a,b)=>americanToProb(b.price)<americanToProb(a.price)?b:a,books[0]);
      recordSideSnapshot(pl.event.id,pl.market,pl.player+'|'+dir,best.price,consensusPoint,null,null,'odds-scan');
      const bestProb=americanToProb(best.price);
      const ev=calcEv(fair,bestProb);
      if(ev<.02||fair<.05)return;
      const k=kellyF(fair,bestProb,S.kellyMult);
      const edge={
        player:pl.player,sport:sport.name,sportEmoji:sport.e,sportColor:sport.c,sportKey,
        stat:formatMarket(pl.market),marketKey:pl.market,outcomeName:dir,line:consensusPoint,direction:dir,
        fairProb:fair,marketFair:fair,bookProb:bestProb,bestBook:best.book,bestPrice:best.price,
        ev,grade:getGrade(ev),kelly:k*100,wager:Math.round(S.bankroll*k*100)/100,
        allBooks:dedupBooks(books.map(b=>({name:b.book,price:b.price}))),bookCount:books.length,
        event:pl.event.home_team+' vs '+pl.event.away_team,homeTeam:pl.event.home_team,awayTeam:pl.event.away_team,
        eventId:pl.event.id,commenceTime:pl.event.commence_time,time:fmtTime(pl.event.commence_time),
        source:pricingSource==='sharp'?'sharp':'cross-book',pricingSource,pricingLabel,pricedAt:S.pricedAt,
        sharpConfirmed:pricingSource==='sharp'
      };
      edge.injuries=relevantInjuries(edge).all.slice(0,6);
      edges.push(edge);
    };
    pushSide('OVER',fairOver,overBooks);
    if(underBooks.length)pushSide('UNDER',fairUnder,underBooks);
  });
  return edges;
}

// ═══════════════════════════════════════════════════════════════
// FREE ESPN LIVE MODE + SHARPAPI
// ═══════════════════════════════════════════════════════════════
const SHARP_LEAGUE={
  americanfootball_nfl:'nfl',americanfootball_ncaaf:'ncaaf',basketball_nba:'nba',
  basketball_ncaab:'ncaab',icehockey_nhl:'nhl',baseball_mlb:'mlb',
  basketball_wnba:'wnba',soccer_epl:'england_-_premier_league'
};
function parseAmerican(v){
  if(v==null||v==='')return null;
  const n=parseInt(String(v).replace('+','').replace('−','-'),10);
  return isNaN(n)||n===0?null:n;
}
function espnCloseOdds(side){return parseAmerican((((side||{}).close)||{}).odds)}
function espnOpenOdds(side){return parseAmerican((((side||{}).open)||{}).odds)}
function espnCloseLine(side){
  const line=(((side||{}).close)||{}).line;
  if(line==null||line==='')return null;
  const n=parseFloat(String(line).replace(/[ou]/ig,''));
  return isNaN(n)?null:n;
}
function espnOpenLine(side){
  const line=(((side||{}).open)||{}).line;
  if(line==null||line==='')return null;
  const n=parseFloat(String(line).replace(/[ou]/ig,''));
  return isNaN(n)?null:n;
}
function extractEspnDkOdds(odds){
  if(!odds)return null;
  const ml=odds.moneyline||{},sp=odds.pointSpread||{},tot=odds.total||{};
  const homeML=espnCloseOdds(ml.home)??parseAmerican((odds.homeTeamOdds||{}).moneyLine);
  const awayML=espnCloseOdds(ml.away)??parseAmerican((odds.awayTeamOdds||{}).moneyLine);
  const spread=odds.spread!=null?Number(odds.spread):espnCloseLine(sp.home);
  const homeSpreadOdds=espnCloseOdds(sp.home)??parseAmerican((odds.homeTeamOdds||{}).spreadOdds);
  const awaySpreadOdds=espnCloseOdds(sp.away)??parseAmerican((odds.awayTeamOdds||{}).spreadOdds);
  const total=odds.overUnder!=null?Number(odds.overUnder):espnCloseLine(tot.over);
  const overOdds=espnCloseOdds(tot.over)??parseAmerican(odds.overOdds);
  const underOdds=espnCloseOdds(tot.under)??parseAmerican(odds.underOdds);
  if(homeML==null&&awayML==null&&homeSpreadOdds==null&&overOdds==null)return null;
  return{provider:(odds.provider||{}).displayName||(odds.provider||{}).name||'DraftKings',homeML,awayML,spread,homeSpreadOdds,awaySpreadOdds,total,overOdds,underOdds};
}
function extractEspnOpenOdds(odds){
  if(!odds)return null;
  const ml=odds.moneyline||{},sp=odds.pointSpread||{},tot=odds.total||{};
  return{
    homeML:espnOpenOdds(ml.home),awayML:espnOpenOdds(ml.away),
    spread:espnOpenLine(sp.home),
    homeSpreadOdds:espnOpenOdds(sp.home),awaySpreadOdds:espnOpenOdds(sp.away),
    total:espnOpenLine(tot.over)??espnOpenLine(tot.under),
    overOdds:espnOpenOdds(tot.over),underOdds:espnOpenOdds(tot.under)
  };
}
function recordEspnGameSnapshots(game,odds,opens){
  if(!game||!odds)return;
  opens=opens||{};
  const src='espn-open';
  if(odds.homeML!=null)recordSideSnapshot(game.id,'h2h',game.home,odds.homeML,null,opens.homeML,null,src);
  if(odds.awayML!=null)recordSideSnapshot(game.id,'h2h',game.away,odds.awayML,null,opens.awayML,null,src);
  if(odds.spread!=null&&odds.homeSpreadOdds!=null)recordSideSnapshot(game.id,'spreads',game.home,odds.homeSpreadOdds,odds.spread,opens.homeSpreadOdds,opens.spread,src);
  if(odds.spread!=null&&odds.awaySpreadOdds!=null)recordSideSnapshot(game.id,'spreads',game.away,odds.awaySpreadOdds,-odds.spread,opens.awaySpreadOdds,opens.spread!=null?-opens.spread:null,src);
  if(odds.total!=null&&odds.overOdds!=null)recordSideSnapshot(game.id,'totals','Over',odds.overOdds,odds.total,opens.overOdds,opens.total,src);
  if(odds.total!=null&&odds.underOdds!=null)recordSideSnapshot(game.id,'totals','Under',odds.underOdds,odds.total,opens.underOdds,opens.total,src);
}
async function fetchEspnSummary(sportKey,eventId){
  const m=ESPN_MAP[sportKey];if(!m)return null;
  try{return await espnGet('/apis/site/v2/sports/'+m.sport+'/'+m.league+'/summary?event='+eventId)}
  catch(e){return null}
}
function predictorFromSummary(data){
  const p=(data&&data.predictor)||{};
  const home=Number((p.homeTeam||{}).gameProjection),away=Number((p.awayTeam||{}).gameProjection);
  if(!isNaN(home)&&!isNaN(away)&&(home+away)>0)return{homeProb:home/100,awayProb:away/100,source:'espn-predictor'};
  return null;
}
function deVigTwoWay(a,b){
  if(a==null||b==null)return null;
  const pa=americanToProb(a),pb=americanToProb(b),t=pa+pb;
  if(t<=0)return null;
  return{a:pa/t,b:pb/t};
}
function pushEspnEdge(edges,base){
  const fair=base.fairProb,bestProb=americanToProb(base.bestPrice);
  if(fair==null||bestProb==null)return;
  const ev=calcEv(fair,bestProb);
  if(ev<.015||fair<.05)return;
  const k=kellyF(fair,bestProb,S.kellyMult);
  const edge=Object.assign({
    bookProb:bestProb,ev,grade:getGrade(ev),kelly:k*100,wager:Math.round(S.bankroll*k*100)/100,
    allBooks:[{name:base.bestBook,price:base.bestPrice}],bookCount:1,singleBook:true,
    source:'espn-free',pricingSource:'espn-free',pricingLabel:'ESPN Free · DraftKings vs Model',
    pricedAt:S.pricedAt,sharpConfirmed:false
  },base);
  edge.injuries=relevantInjuries(edge).all.slice(0,6);
  edges.push(edge);
}
async function buildEspnEdgesForGame(game,sportKey){
  const sport=SPORTS_MAP[sportKey];
  let oddsBlob=game.odds;
  let odds=extractEspnDkOdds(game.odds);
  let pred=null;
  if(!odds || odds.homeML==null || odds.homeSpreadOdds==null){
    const summary=await fetchEspnSummary(sportKey,game.id);
    if(summary){
      const pc=(summary.pickcenter||[])[0];
      if(!odds){odds=extractEspnDkOdds(pc);oddsBlob=pc||oddsBlob}
      else if(pc && (!oddsBlob || extractEspnOpenOdds(oddsBlob)==null || extractEspnOpenOdds(oddsBlob).homeML==null))oddsBlob=pc;
      pred=predictorFromSummary(summary);
    }
  }else{
    const summary=await fetchEspnSummary(sportKey,game.id);
    pred=predictorFromSummary(summary);
  }
  if(!odds)return[];
  recordEspnGameSnapshots(game,odds,extractEspnOpenOdds(oddsBlob)||extractEspnOpenOdds(game.odds));
  const model=computeModelEdge(game.home,game.away,sportKey);
  const edges=[];
  const event=game.away+' vs '+game.home;
  const common={sport:sport.name,sportEmoji:sport.e,sportColor:sport.c,sportKey,event,homeTeam:game.home,awayTeam:game.away,eventId:game.id,commenceTime:game.date,time:fmtTime(game.date),bestBook:odds.provider||'DraftKings'};
  const mlFair=deVigTwoWay(odds.homeML,odds.awayML);
  if(odds.homeML!=null){
    const modelProb=pred?pred.homeProb:(model?model.homeProb:null);
    if(modelProb!=null)pushEspnEdge(edges,Object.assign({},common,{player:game.home,stat:'Moneyline',marketKey:'h2h',outcomeName:game.home,line:'',direction:'ML',fairProb:modelProb,marketFair:mlFair?mlFair.a:null,modelProb,bestPrice:odds.homeML,homeRating:model&&model.homeRating,awayRating:model&&model.awayRating,ratingSource:pred?pred.source:(model&&model.ratingSource)}));
  }
  if(odds.awayML!=null){
    const modelProb=pred?pred.awayProb:(model?model.awayProb:null);
    if(modelProb!=null)pushEspnEdge(edges,Object.assign({},common,{player:game.away,stat:'Moneyline',marketKey:'h2h',outcomeName:game.away,line:'',direction:'ML',fairProb:modelProb,marketFair:mlFair?mlFair.b:null,modelProb,bestPrice:odds.awayML,homeRating:model&&model.homeRating,awayRating:model&&model.awayRating,ratingSource:pred?pred.source:(model&&model.ratingSource)}));
  }
  if(model&&odds.spread!=null&&odds.homeSpreadOdds!=null&&odds.awaySpreadOdds!=null){
    const homeCover=normalCdf((model.predictedMargin+odds.spread)/model.spreadStd);
    const spFair=deVigTwoWay(odds.homeSpreadOdds,odds.awaySpreadOdds);
    const homeLine=odds.spread, awayLine=-odds.spread;
    pushEspnEdge(edges,Object.assign({},common,{player:game.home,stat:'Spread',marketKey:'spreads',outcomeName:game.home,line:'',direction:homeLine>0?'+'+homeLine:String(homeLine),fairProb:homeCover,marketFair:spFair?spFair.a:null,modelProb:homeCover,bestPrice:odds.homeSpreadOdds,predictedMargin:model.predictedMargin,homeRating:model.homeRating,awayRating:model.awayRating,ratingSource:model.ratingSource}));
    pushEspnEdge(edges,Object.assign({},common,{player:game.away,stat:'Spread',marketKey:'spreads',outcomeName:game.away,line:'',direction:awayLine>0?'+'+awayLine:String(awayLine),fairProb:1-homeCover,marketFair:spFair?spFair.b:null,modelProb:1-homeCover,bestPrice:odds.awaySpreadOdds,predictedMargin:model.predictedMargin,homeRating:model.homeRating,awayRating:model.awayRating,ratingSource:model.ratingSource}));
  }
  if(model&&model.predictedTotal!=null&&odds.total!=null&&odds.overOdds!=null&&odds.underOdds!=null){
    const overProb=normalCdf((model.predictedTotal-odds.total)/model.totalStd);
    const tFair=deVigTwoWay(odds.overOdds,odds.underOdds);
    pushEspnEdge(edges,Object.assign({},common,{player:event,stat:'Total',marketKey:'totals',outcomeName:'Over',line:odds.total,direction:'OVER',fairProb:overProb,marketFair:tFair?tFair.a:null,modelProb:overProb,bestPrice:odds.overOdds,predictedTotal:model.predictedTotal}));
    pushEspnEdge(edges,Object.assign({},common,{player:event,stat:'Total',marketKey:'totals',outcomeName:'Under',line:odds.total,direction:'UNDER',fairProb:1-overProb,marketFair:tFair?tFair.b:null,modelProb:1-overProb,bestPrice:odds.underOdds,predictedTotal:model.predictedTotal}));
  }
  return edges;
}
async function runEspnLiveScan(sportKeys){
  let allEdges=[],gamesSeen=0,gamesWithOdds=0;
  const keys=sportKeys.filter(k=>ESPN_MAP[k]);
  for(let si=0;si<keys.length;si++){
    const sportKey=keys[si],sport=SPORTS_MAP[sportKey];
    const games=(SCOREBOARD[sportKey]||[]).filter(g=>g.status!=='Final');
    for(let gi=0;gi<games.length;gi++){
      const game=games[gi];
      gamesSeen++;
      S.scanStatus='ESPN Free: '+sport.name+' '+game.away+' @ '+game.home;
      S.scanProgress=((si+gi/Math.max(games.length,1))/Math.max(keys.length,1))*100;render();
      try{
        const edges=await buildEspnEdgesForGame(game,sportKey);
        if(edges.length||game.odds)gamesWithOdds++;
        allEdges=allEdges.concat(edges);
      }catch(e){}
      await new Promise(r=>setTimeout(r,40));
    }
  }
  return{allEdges,gamesSeen,gamesWithOdds};
}
async function sharpGet(path){
  const res=await fetch('https://api.sharpapi.io/api/v1'+path,{headers:{'X-API-Key':S.sharpKey}});
  const rem=res.headers.get('X-RateLimit-Remaining');
  if(rem!=null)S.creditsRemaining=Number(rem);
  let body=null;
  try{body=await res.json()}catch(e){}
  if(!res.ok){
    const msg=(body&&body.error&&(body.error.message||body.error.code))||('HTTP '+res.status);
    const err=new Error(msg);err.status=res.status;err.body=body;throw err;
  }
  return body;
}
function sharpMarketKey(type){
  const t=String(type||'');
  if(t==='moneyline'||t==='h2h')return 'h2h';
  if(/spread|handicap|run_line|puck_line/.test(t))return 'spreads';
  if(/total/.test(t) && !/team_total/.test(t))return 'totals';
  return null;
}
function sharpRowsToGames(rows){
  const games={};
  (rows||[]).forEach(row=>{
    if(row.is_active===false)return;
    const mkt=sharpMarketKey(row.market_type);if(!mkt)return;
    const id=row.event_id||((row.away_team||'')+'@'+(row.home_team||''));
    if(!games[id])games[id]={id,home_team:row.home_team,away_team:row.away_team,commence_time:row.start_time||row.event_start_time,bookmakers:{}};
    const book=row.sportsbook||'unknown';
    if(!games[id].bookmakers[book])games[id].bookmakers[book]={title:book,markets:{}};
    if(!games[id].bookmakers[book].markets[mkt])games[id].bookmakers[book].markets[mkt]={key:mkt,outcomes:[]};
    const price=row.odds_american;
    if(price==null)return;
    games[id].bookmakers[book].markets[mkt].outcomes.push({name:row.selection,price,point:row.line!=null?Number(row.line):undefined});
  });
  return Object.values(games).map(g=>({
    id:g.id,home_team:g.home_team,away_team:g.away_team,commence_time:g.commence_time,
    bookmakers:Object.values(g.bookmakers).map(b=>({title:b.title,markets:Object.values(b.markets)}))
  }));
}
async function runSharpApiScan(sportKeys){
  let allEdges=[];
  for(let si=0;si<sportKeys.length;si++){
    const sportKey=sportKeys[si],league=SHARP_LEAGUE[sportKey];
    if(!league||!SPORTS_MAP[sportKey])continue;
    S.scanStatus='SharpAPI: pricing '+SPORTS_MAP[sportKey].name+'...';
    S.scanProgress=(si/sportKeys.length)*100;render();
    let cursor=null,pages=0,rows=[];
    do{
      const qs='?league='+encodeURIComponent(league)+'&market=main&period=full_game&limit=200'+(cursor?'&cursor='+encodeURIComponent(cursor):'');
      const data=await sharpGet('/odds'+qs);
      rows=rows.concat(data.data||[]);
      cursor=(data.pagination||{}).next_cursor||null;
      pages++;
      await new Promise(r=>setTimeout(r,5200)); // free tier is 12 req/min
    }while(cursor && pages<1);
    const games=sharpRowsToGames(rows);
    games.forEach(game=>{
      if(game.commence_time && new Date(game.commence_time).getTime()<Date.now()-3*3600000)return;
      const model=computeModelEdge(game.home_team,game.away_team,sportKey);
      const built=buildGameEdges(game,sportKey,model).map(e=>Object.assign(e,{pricingLabel:e.pricingLabel||'SharpAPI multi-book'}));
      allEdges=allEdges.concat(built);
    });
  }
  return allEdges;
}

// ═══════════════════════════════════════════════════════════════
// SCAN
// ═══════════════════════════════════════════════════════════════
async function runFullScan(opts){
  opts=opts||{};
  const provider=activeProvider();
  if(S.oddsProvider==='sharpapi' && !S.sharpKey && !opts.silent){
    alert('SharpAPI needs a free key from sharpapi.io. Scanning Free ESPN Live Mode instead.');
  }
  if(S.oddsProvider==='oddsapi' && !S.apiKey && !opts.silent){
    alert('The Odds API needs a key. Scanning Free ESPN Live Mode instead.');
  }
  if(provider==='oddsapi' && S.autoRefresh && S.creditsRemaining!=null && S.creditsRemaining<40 && opts.auto){
    S.scanStatus='Auto-refresh paused: only '+S.creditsRemaining+' Odds API credits remaining.';
    render();return;
  }
  if(provider==='sharpapi' && S.autoRefresh && S.creditsRemaining!=null && S.creditsRemaining<2 && opts.auto){
    S.scanStatus='Auto-refresh paused: SharpAPI rate limit is nearly exhausted.';
    render();return;
  }
  S.scanning=true;S.edges=[];S.scanProgress=0;S.scanStatus='Scout: starting '+providerLabel(provider)+'...';S.pipeline='scout';S.sampleMode=false;render();
  const sportKeys=scanSportKeys();
  S.pricedAt=nowIso();
  try{await scoutPublicData(sportKeys.filter(k=>ESPN_MAP[k]));}catch(e){S.injuryStatus='Public ESPN lookup failed — scan continues on odds only'}
  S.pipeline='analyst';
  let allEdges=[];
  let espnMeta=null;
  try{
    if(provider==='espn'){
      espnMeta=await runEspnLiveScan(sportKeys);
      allEdges=espnMeta.allEdges;
    }else if(provider==='sharpapi'){
      allEdges=await runSharpApiScan(sportKeys);
    }else{
      for(let si=0;si<sportKeys.length;si++){
        const sportKey=sportKeys[si],sport=SPORTS_MAP[sportKey];
        S.scanStatus='Analyst: pricing '+sport.name+' game markets...';
        S.scanProgress=(si/sportKeys.length)*100;render();
        try{
          const oddsUrl=oddsApiUrl('/sports/'+sportKey+'/odds',{
            bookmakers:EVAnalytics.ODDS_API_GAME_BOOKS.join(','),
            markets:'h2h,spreads,totals',
            oddsFormat:'american'
          });
          const games=await oddsGet(oddsUrl);
          if(Array.isArray(games)){
            games.forEach(game=>{
              if(new Date(game.commence_time).getTime()<Date.now()-3*3600000)return;
              const model=computeModelEdge(game.home_team,game.away_team,sportKey);
              allEdges=allEdges.concat(buildGameEdges(game,sportKey,model));
            });
          }
          if(S.scanMode==='deep' && sport.props && sport.props.length){
            const eventsUrl=oddsApiUrl('/sports/'+sportKey+'/events');
            const events=await oddsGet(eventsUrl);
            const upcoming=(events||[]).filter(e=>new Date(e.commence_time).getTime()>Date.now()).slice(0,6);
            for(let ei=0;ei<upcoming.length;ei++){
              const event=upcoming[ei];
              S.scanStatus='Deep scan props: '+sport.name+' '+event.away_team+' @ '+event.home_team;
              render();
              const propsUrl=oddsApiUrl('/sports/'+sportKey+'/events/'+event.id+'/odds',{
                bookmakers:'pinnacle,betonlineag,draftkings,fanduel',
                markets:sport.props.join(','),
                oddsFormat:'american'
              });
              const propsData=await oddsGet(propsUrl);
              if(propsData)allEdges=allEdges.concat(buildPropEdges(propsData,event,sportKey));
              await new Promise(r=>setTimeout(r,250));
            }
          }
        }catch(e){S.scanStatus='Odds API sport pull failed for '+sport.name+'. Continuing…';}
      }
    }
  }catch(e){
    S.scanning=false;
    const cors=/Failed to fetch|NetworkError|CORS/i.test(String(e&&e.message||e));
    S.scanStatus=(provider==='sharpapi'?'SharpAPI scan failed: ':'Scan failed: ')+(e.message||e)+(cors?' — browser CORS or network blocked the request. Free ESPN Live Mode still works without a key.':'');
    if(provider!=='espn'){
      try{
        S.scanning=true;S.scanStatus+=' Falling back to Free ESPN Live Mode...';render();
        espnMeta=await runEspnLiveScan(sportKeys.filter(k=>ESPN_MAP[k]));
        allEdges=espnMeta.allEdges;
      }catch(e2){}
    }
  }
  S.pipeline='skeptic';
  S.scanStatus='Skeptic: arguing against every flagged edge...';render();
  allEdges=applySkeptic(allEdges);
  allEdges.sort((a,b)=>b.ev-a.ev);
  S.edges=allEdges;S.scanning=false;S.scanProgress=100;S.pipeline='ready';
  const keep=allEdges.filter(e=>e.verdict==='KEEP').length;
  if(provider==='espn' || (espnMeta && allEdges.some(e=>e.pricingSource==='espn-free'))){
    S.pricingNote='ESPN Free · DraftKings vs Model'+(espnMeta?' · '+espnMeta.gamesSeen+' live/upcoming games':'');
  }else if(provider==='sharpapi'){
    S.pricingNote='SharpAPI multi-book consensus (free tier is DraftKings + FanDuel, ~60s delay)';
  }else{
    S.pricingNote=allEdges.some(e=>e.pricingSource==='sharp')?'Pinnacle no-vig when present, otherwise de-vigged multi-book median. Target books: BetOnline and Kalshi.':'De-vigged multi-book median (no Pinnacle in this pull)';
  }
  S.scanStatus='Found '+allEdges.length+' edges · '+keep+' KEEP after Skeptic Pass · '+providerLabel(provider)+(provider==='oddsapi' && oddsApiQuotaLabel()?' · '+oddsApiQuotaLabel():(S.creditsRemaining!=null && provider!=='espn'?' · '+S.creditsRemaining+' remaining':''));
  S.snapshotMeta={generatedAt:S.pricedAt,source:provider==='espn'?'espn-free-scan':'live-scan'};
  if(S.kalshiMarkets.length)S.kalshiMarkets=S.kalshiMarkets.map(enrichKalshiMarket);
  save();render();
}

async function loadSnapshot(silent){
  try{
    const res=await fetch('data/latest_scan.json',{cache:'no-store'});
    if(!res.ok)return false;
    const data=await res.json();
    applyImportedData(data,true);
    if(!silent){S.scanStatus='Loaded data/latest_scan.json snapshot';}
    return true;
  }catch(e){return false}
}
function applyImportedData(data,fromSnapshot){
  if(!data)return;
  if(Array.isArray(data))data={edges:data};
  if(data.openingSnapshots && typeof data.openingSnapshots==='object'){
    Object.keys(data.openingSnapshots).forEach(k=>{OPEN_SNAPSHOTS[k]=data.openingSnapshots[k]});
  }
  if(data.edges){
    data.edges.forEach(e=>{
      if(e.bestPrice==null)return;
      const line=e.marketKey==='spreads'?EVAnalytics.parseSpreadLine(e):(e.line!==''&&e.line!=null?e.line:null);
      EVAnalytics.upsertSnapshot(OPEN_SNAPSHOTS, EVAnalytics.snapshotKey(e), {
        price:e.bestPrice, line,
        openPrice:e.openingPrice!=null?e.openingPrice:null,
        openLine:e.openingLine!=null?e.openingLine:null,
        source:e.openingPrice!=null||e.openingLine!=null?'snapshot-open':'snapshot',
        at:S.pricedAt||nowIso()
      });
    });
    S.edges=applySkeptic(data.edges.map(e=>Object.assign({grade:getGrade(e.ev||0)},e)));
    S.sampleMode=data.source==='sample'||!!data.sampleMode;
  }
  if(data.matchups)S.matchups=data.matchups;
  if(data.results&&Array.isArray(data.results)&&data.mergeResults){
    // optional merge of graded bets from a scheduled routine
    data.results.forEach(r=>{if(!S.results.find(x=>x.id===r.id))S.results.push(r)});
  }
  if(data.closingLines)applyClosingMap(data.closingLines);
  S.pricedAt=data.generatedAt||data.pricedAt||nowIso();
  S.pricingNote=data.pricingNote||data.pricingSource||'Imported snapshot';
  S.snapshotMeta={generatedAt:S.pricedAt,source:data.source|| (fromSnapshot?'latest_scan.json':'import')};
  S.scanProgress=100;
  save();render();
}
function applyClosingMap(map){
  S.results.forEach(r=>{
    const key=r.id;
    const alt=[r.event,r.player,r.stat,r.dir,r.line].join('|');
    const close=map[key]||map[alt];
    if(close==null)return;
    const price=typeof close==='object'?close.price:close;
    if(price!=null)setClosingOdds(r.id,price,true);
  });
}
function exportJson(kind){
  const payload=kind==='grader'
    ?{version:5,exportedAt:nowIso(),results:S.results}
    :{version:5,generatedAt:S.pricedAt||nowIso(),source:S.sampleMode?'sample':'export',pricingNote:S.pricingNote,edges:S.edges,matchups:S.matchups,results:S.results};
  const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'});
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob);
  a.download=kind==='grader'?'ev-grader-export.json':'ev-scan-export.json';
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),500);
}
function importJsonFile(file){
  const reader=new FileReader();
  reader.onload=()=>{
    try{applyImportedData(JSON.parse(reader.result),false);S.scanStatus='Imported JSON snapshot';render()}
    catch(e){alert('Invalid JSON: '+e.message)}
  };
  reader.readAsText(file);
}

async function refreshPublicScout(){
  S.scanStatus='Refreshing ESPN injuries, news, and standings...';render();
  try{
    await scoutPublicData(CORE_SPORTS);
    S.edges=applySkeptic(S.edges);
    S.scanStatus=S.injuryStatus;
  }catch(e){
    S.scanStatus='Public injury lookup failed. Manual notes still work.';
  }
  save();render();
}
function scheduleAutoRefresh(){
  if(autoTimer){clearInterval(autoTimer);autoTimer=null}
  if(!S.autoRefresh)return;
  const ms=Math.max(10,S.autoMins||30)*60*1000;
  autoTimer=setInterval(()=>{
    if(S.scanning)return;
    if(S.creditsRemaining!=null && S.creditsRemaining<40){
      S.scanStatus='Auto-refresh paused to protect remaining Odds API credits.';
      render();return;
    }
    runFullScan({auto:true,silent:true});
  },ms);
}

// ═══════════════════════════════════════════════════════════════
// SLIPS
// ═══════════════════════════════════════════════════════════════
function curSlip(){return S.slips[S.activeSlip]||S.slips[0]}
function curLegs(){return curSlip().legs}
function edgeId(e){return e.player+'_'+e.stat+'_'+e.direction+'_'+e.line+'_'+e.bestBook}
function isOnSlip(edge){return curLegs().some(s=>s.id===edgeId(edge))}
function getFilteredSorted(){
  let filtered=S.filterSport==='ALL'?S.edges:S.edges.filter(e=>e.sport===S.filterSport);
  if(S.filterSource!=='ALL')filtered=filtered.filter(e=>e.source===S.filterSource||e.pricingSource===S.filterSource);
  if(S.filterVerdict!=='ALL')filtered=filtered.filter(e=>e.verdict===S.filterVerdict);
  if(S.filterTarget==='BETONLINE')filtered=filtered.filter(e=>e.betonlinePrice!=null || isBetOnline(e.bestBook));
  if(S.filterTarget==='KALSHI')filtered=filtered.filter(e=>e.kalshiPrice!=null || isKalshiBook(e.bestBook));
  return [...filtered].sort((a,b)=>S.sortBy==='ev'?b.ev-a.ev:S.sortBy==='kelly'?b.kelly-a.kelly:b.fairProb-a.fairProb);
}
function toggleSlip(idx){
  const edge=getFilteredSorted()[idx];if(!edge)return;
  const id=edgeId(edge),legs=curLegs();
  if(legs.some(s=>s.id===id))curSlip().legs=legs.filter(s=>s.id!==id);
  else{
    if(legs.length>=10){alert('Max 10 legs per slip');return}
    legs.push({id,player:edge.player,sport:edge.sport,sportEmoji:edge.sportEmoji,stat:edge.stat,line:edge.line,direction:edge.direction,fairProb:edge.fairProb,bookProb:edge.bookProb,bestBook:edge.bestBook,bestPrice:edge.bestPrice,ev:edge.ev,grade:edge.grade,kelly:edge.kelly,wager:edge.wager,event:edge.event,verdict:edge.verdict,sportKey:edge.sportKey,homeTeam:edge.homeTeam,awayTeam:edge.awayTeam,commenceTime:edge.commenceTime,marketKey:edge.marketKey,outcomeName:edge.outcomeName,eventId:edge.eventId});
  }
  save();render();
}
function removeSlipByIndex(idx){curSlip().legs.splice(idx,1);save();render()}
function saveSlipEdit(idx){
  const s=curLegs()[idx];if(!s)return;
  const lineInput=document.getElementById('editLine'+idx),oddsInput=document.getElementById('editOdds'+idx);
  if(lineInput)s.line=lineInput.value.trim();
  if(oddsInput){const newOdds=parseInt(oddsInput.value.replace('+',''),10);if(!isNaN(newOdds)){s.bestPrice=newOdds;s.bookProb=americanToProb(newOdds);s.ev=calcEv(s.fairProb,s.bookProb);s.grade=getGrade(s.ev);s.kelly=kellyF(s.fairProb,s.bookProb,S.kellyMult)*100;s.wager=Math.round(S.bankroll*(s.kelly/100)*100)/100}}
  S.editingSlipLeg=null;save();render();
}
function clearSlip(){curSlip().legs=[];save();render()}
function addNewSlip(){S.slips.push({name:'Slip '+(S.slips.length+1),legs:[]});S.activeSlip=S.slips.length-1;S.editingSlipLeg=null;save();render()}
function switchSlip(idx){S.activeSlip=idx;S.editingSlipLeg=null;render()}
function deleteSlip(idx){if(S.slips.length<=1){alert('Need at least one slip');return}S.slips.splice(idx,1);if(S.activeSlip>=S.slips.length)S.activeSlip=S.slips.length-1;save();render()}
function renameSlip(idx){const name=prompt('Slip name:',S.slips[idx].name);if(name&&name.trim()){S.slips[idx].name=name.trim();save();render()}}
function getSlipStats(){
  const legs=curLegs();if(!legs.length)return{parlayProb:0,totalEv:0,kellyWager:0,parlayOdds:0,payout:0,parlayBookProb:0};
  const parlayProb=legs.reduce((p,s)=>p*s.fairProb,1),parlayBookProb=legs.reduce((p,s)=>p*s.bookProb,1);
  const totalEv=calcEv(parlayProb,parlayBookProb),kellyPct=kellyF(parlayProb,parlayBookProb,S.kellyMult);
  const kellyWager=Math.round(S.bankroll*kellyPct*100)/100,parlayOdds=probToAmerican(parlayBookProb),payout=Math.round(kellyWager*(1/parlayBookProb)*100)/100;
  return{parlayProb,parlayBookProb,totalEv,kellyWager,parlayOdds,payout};
}

// ═══════════════════════════════════════════════════════════════
// GRADER + CLV
// ═══════════════════════════════════════════════════════════════
function clvMetrics(taken,closing){
  if(taken==null||closing==null)return null;
  const takenImp=americanToProb(taken),closeImp=americanToProb(closing);
  const clvCents=(closeImp-takenImp)*100;
  const clvPct=(americanToDecimal(taken)/americanToDecimal(closing)-1)*100;
  return{clvCents,clvPct,takenImp,closeImp,beat:clvCents>0};
}
function logPlay(idx){
  const edge=getFilteredSorted()[idx];if(!edge)return;
  S.results.push({
    id:'p_'+Date.now(),type:'straight',player:edge.player,dir:edge.direction,line:edge.line,stat:edge.stat,
    book:edge.bestBook,price:edge.bestPrice,takenOdds:edge.bestPrice,fairProb:edge.fairProb,bookProb:edge.bookProb,
    wager:edge.wager,ev:edge.ev,grade:edge.grade.l,sport:edge.sport,sportEmoji:edge.sportEmoji,event:edge.event,
    date:new Date().toLocaleDateString(),status:'pending',hit:null,payout:0,source:edge.source||'cross-book',
    verdict:edge.verdict,sportKey:edge.sportKey,homeTeam:edge.homeTeam,awayTeam:edge.awayTeam,
    commenceTime:edge.commenceTime,marketKey:edge.marketKey,outcomeName:edge.outcomeName,eventId:edge.eventId,
    pricingSource:edge.pricingSource,closingOdds:null,clvCents:null,clvPct:null
  });
  save();S.tab='track';render();
}
function logParlay(){
  const cl=curLegs();if(!cl.length)return;const ss=getSlipStats();
  const legs=cl.map(s=>({player:s.player,dir:s.direction,line:s.line,stat:s.stat,book:s.bestBook,sport:s.sport,sportEmoji:s.sportEmoji,grade:s.grade.l,hit:null,price:s.bestPrice,fairProb:s.fairProb}));
  S.results.push({id:'par_'+Date.now(),type:'parlay',player:curSlip().name+' ('+legs.length+'-Leg)',legs,dir:legs.map(l=>l.player.split(' ')[0]).join(' / '),line:'',stat:'',book:'Multi',price:ss.parlayOdds,takenOdds:ss.parlayOdds,fairProb:ss.parlayProb,wager:ss.kellyWager,ev:ss.totalEv,grade:getGrade(ss.totalEv).l,sport:'MIX',sportEmoji:'🎫',event:legs.length+' legs',date:new Date().toLocaleDateString(),status:'pending',hit:null,payout:0,closingOdds:null,clvCents:null,clvPct:null});
  save();S.tab='track';render();
}
function resolvePlay(id,hit){
  const r=S.results.find(r=>r.id===id);if(!r)return;
  if(r.type==='parlay'&&r.legs){S.resolvingParlay=id;save();render();return}
  if(hit){r.status='won';r.hit=true;const pay=prompt('Payout amount:','0');r.payout=parseFloat(pay)||0}
  else{r.status='lost';r.hit=false;r.payout=0}
  save();render();
}
function resolveLeg(playId,legIdx,hit){const r=S.results.find(r=>r.id===playId);if(!r||!r.legs||!r.legs[legIdx])return;r.legs[legIdx].hit=hit;save();render()}
function submitParlay(id){
  const r=S.results.find(r=>r.id===id);if(!r||!r.legs)return;
  if(r.legs.filter(l=>l.hit===null).length){alert('Mark all legs first');return}
  if(r.legs.every(l=>l.hit)){r.status='won';r.hit=true;const pay=prompt('All legs hit! Payout:','0');r.payout=parseFloat(pay)||0}
  else{r.status='lost';r.hit=false;r.payout=0}
  S.resolvingParlay=null;save();render();
}
function cancelResolve(){S.resolvingParlay=null;render()}
function quickLossParlay(id){const r=S.results.find(r=>r.id===id);if(!r)return;r.status='lost';r.hit=false;r.payout=0;if(r.legs)r.legs.forEach(l=>{if(l.hit===null)l.hit=false});save();render()}
function unresolvePlay(id){const r=S.results.find(r=>r.id===id);if(!r)return;r.status='pending';r.hit=null;r.payout=0;if(r.legs)r.legs.forEach(l=>{l.hit=null});save();render()}
function deletePlay(id){S.results=S.results.filter(r=>r.id!==id);if(S.resolvingParlay===id)S.resolvingParlay=null;save();render()}
function setClosingOdds(id,price,silent){
  const r=S.results.find(x=>x.id===id);if(!r)return;
  const n=parseInt(String(price).replace('+',''),10);
  if(isNaN(n)||n===0){if(!silent)alert('Enter American odds, e.g. -115 or +120');return}
  r.closingOdds=n;
  const m=clvMetrics(r.takenOdds||r.price,n);
  if(m){r.clvCents=m.clvCents;r.clvPct=m.clvPct;r.clvBeat=m.beat}
  if(!silent){save();render()}
}
function promptClosing(id){
  const r=S.results.find(x=>x.id===id);if(!r)return;
  const v=prompt('Closing American odds for this bet:', r.closingOdds!=null?fmtOdds(r.closingOdds):'');
  if(v==null||v==='')return;
  setClosingOdds(id,v);
}
function findClosingPrice(game,bet){
  const books=dedupBookmakers(game.bookmakers||[]);
  const wantedMarket=bet.marketKey|| (bet.stat==='Moneyline'?'h2h':bet.stat==='Spread'?'spreads':bet.stat==='Total'?'totals':null);
  let sameBook=null,sharp=null,all=[];
  books.forEach(bk=>{
    (bk.markets||[]).forEach(mkt=>{
      if(wantedMarket && mkt.key!==wantedMarket)return;
      (mkt.outcomes||[]).forEach(o=>{
        const nameOk = bet.outcomeName? o.name===bet.outcomeName : (namesMatch(o.name,bet.player) || o.name===bet.dir || (bet.dir==='ML'&&namesMatch(o.name,bet.player)) || (bet.dir==='OVER'&&o.name==='Over') || (bet.dir==='UNDER'&&o.name==='Under'));
        if(!nameOk)return;
        if(bet.line!=='' && bet.line!=null && o.point!=null && Number(bet.line)!==Number(o.point) && bet.marketKey!=='h2h' && bet.dir!=='ML')return;
        all.push(o.price);
        if(bookKey(bk.title||bk.key)===bookKey(bet.book))sameBook=o.price;
        if(isSharpBook(bk.title||bk.key))sharp=o.price;
      });
    });
  });
  if(sameBook!=null)return sameBook;
  if(sharp!=null)return sharp;
  if(!all.length)return null;
  // median American is messy; use median implied then convert
  const p=median(all.map(americanToProb));
  return p!=null?probToAmerican(p):null;
}
function espnClosingPrice(game,bet){
  const odds=extractEspnDkOdds(game.odds);
  if(!odds)return null;
  if(bet.marketKey==='h2h'||bet.dir==='ML'||bet.stat==='Moneyline'){
    if(namesMatch(bet.player,game.home)||namesMatch(bet.outcomeName,game.home))return odds.homeML;
    if(namesMatch(bet.player,game.away)||namesMatch(bet.outcomeName,game.away))return odds.awayML;
  }
  if(bet.marketKey==='spreads'||bet.stat==='Spread'){
    if(namesMatch(bet.player,game.home)||namesMatch(bet.outcomeName,game.home))return odds.homeSpreadOdds;
    if(namesMatch(bet.player,game.away)||namesMatch(bet.outcomeName,game.away))return odds.awaySpreadOdds;
  }
  if(bet.marketKey==='totals'||bet.stat==='Total'){
    if(bet.dir==='OVER'||bet.outcomeName==='Over')return odds.overOdds;
    if(bet.dir==='UNDER'||bet.outcomeName==='Under')return odds.underOdds;
  }
  return null;
}
async function captureClosingLines(){
  const pending=S.results.filter(r=>r.type!=='parlay');
  if(!pending.length){alert('No logged bets to update');return}
  const provider=activeProvider();
  S.scanStatus='Capturing closing lines via '+providerLabel(provider)+'...';render();
  let updated=0;
  if(provider==='espn' || pending.some(r=>r.source==='espn-free'||r.pricingSource==='espn-free')){
    const sports=[...new Set(pending.map(r=>r.sportKey).filter(k=>ESPN_MAP[k]))];
    const boards={};
    for(const sportKey of sports)boards[sportKey]=await fetchScoreboard(sportKey);
    pending.forEach(r=>{
      const games=boards[r.sportKey]||[];
      const game=games.find(g=>(r.eventId&&String(g.id)===String(r.eventId))||(namesMatch(g.home,r.homeTeam)&&namesMatch(g.away,r.awayTeam)));
      if(!game)return;
      const price=espnClosingPrice(game,r);
      if(price!=null){setClosingOdds(r.id,price,true);updated++}
    });
  }else if(provider==='oddsapi' && S.apiKey){
    const sports=[...new Set(pending.map(r=>r.sportKey).filter(Boolean))];
    const cache={};
    for(const sportKey of sports){
      const url=oddsApiUrl('/sports/'+sportKey+'/odds',{
        bookmakers:EVAnalytics.ODDS_API_GAME_BOOKS.join(','),
        markets:'h2h,spreads,totals',
        oddsFormat:'american'
      });
      cache[sportKey]=await oddsGet(url)||[];
    }
    pending.forEach(r=>{
      const games=cache[r.sportKey]||[];
      const game=games.find(g=> (r.eventId && g.id===r.eventId) || (namesMatch(g.home_team,r.homeTeam)&&namesMatch(g.away_team,r.awayTeam)) || (r.event && namesMatch(g.home_team+' '+g.away_team, r.event.replace(' vs ',' '))));
      if(!game)return;
      const price=findClosingPrice(game,r);
      if(price!=null){setClosingOdds(r.id,price,true);updated++}
    });
  }else if(provider==='sharpapi' && S.sharpKey){
    try{
      const sports=[...new Set(pending.map(r=>r.sportKey).filter(k=>SHARP_LEAGUE[k]))];
      const cache={};
      for(const sportKey of sports){
        const data=await sharpGet('/odds?league='+encodeURIComponent(SHARP_LEAGUE[sportKey])+'&market=main&period=full_game&limit=200');
        cache[sportKey]=sharpRowsToGames(data.data||[]);
        await new Promise(r=>setTimeout(r,5200));
      }
      pending.forEach(r=>{
        const games=cache[r.sportKey]||[];
        const game=games.find(g=> (r.eventId && g.id===r.eventId) || (namesMatch(g.home_team,r.homeTeam)&&namesMatch(g.away_team,r.awayTeam)));
        if(!game)return;
        const price=findClosingPrice(game,r);
        if(price!=null){setClosingOdds(r.id,price,true);updated++}
      });
    }catch(e){
      alert('SharpAPI closing-line capture failed: '+(e.message||e)+'. You can still enter a close manually.');
    }
  }else{
    pending.forEach(r=>{
      if(r.sampleClosing!=null){setClosingOdds(r.id,r.sampleClosing,true);updated++}
    });
  }
  save();
  S.scanStatus='Captured closing lines for '+updated+' bets';
  render();
}
function leakTagClass(status){
  return status==='Actionable Leak'?'tag-leak':status==='Working'?'tag-work':'tag-watch';
}
function renderLeakFinder(){
  const lf=EVAnalytics.buildLeakFinder(S.results);
  let h='<div class="leak"><div class="leak-t">LEAK-FINDER</div>';
  h+='<div class="note">'+esc(lf.note)+'</div>';
  if(S.results.some(r=>String(r.id||'').indexOf('sample_clv_')===0)){
    h+='<div class="banner sample" style="margin-top:10px">Sample graded bets are loaded. Treat these buckets as a demo, not live process leaks.</div>';
  }
  if(lf.empty){
    h+='<div class="empty" style="margin:12px 0 6px;padding:22px 12px">No graded picks yet. Leak alerts activate after '+lf.minGraded+' graded straight bets. Load sample CLV bets to preview the buckets, or log plays and grade W/L.</div></div>';
    return h;
  }
  h+='<div class="row r3" style="margin-top:10px">';
  [{l:'GRADED',v:lf.gradedN,c:'#fff'},{l:'ALERT AT',v:lf.minGraded,c:'var(--cyan)'},{l:'BUCKET MIN N',v:lf.bucketMinN,c:'var(--gold)'}].forEach(s=>{
    h+='<div class="box"><div class="vl">'+s.l+'</div><div class="val" style="color:'+s.c+';font-size:16px">'+s.v+'</div></div>';
  });
  h+='</div>';
  if(lf.biggestLeak){
    const b=lf.biggestLeak;
    h+='<div class="banner warn">Biggest leak to fix first: '+esc(b.group)+' · '+esc(b.label)+' · N='+b.n+' · '+esc(b.record)+' · ROI '+(b.roi>=0?'+':'')+b.roi.toFixed(1)+'%'+(b.avgClv!=null?' · avg CLV '+(b.avgClv>=0?'+':'')+b.avgClv.toFixed(1)+'%':'')+'</div>';
  }else if(lf.starter){
    h+='<div class="banner info">Starter mode: '+lf.gradedN+' / '+lf.minGraded+' graded picks. Buckets below are Watch-only until the sample is large enough.</div>';
  }
  lf.groups.forEach(g=>{
    h+='<div class="leak-g">'+esc(g.name.toUpperCase())+'</div>';
    g.buckets.forEach(b=>{
      h+='<div class="leak-item"><div class="leak-item-top"><div class="leak-name">'+esc(b.label)+'</div><span class="tag '+leakTagClass(b.status)+'">'+esc(b.status)+'</span></div>';
      h+='<div class="leak-stats"><span>N '+b.n+'</span><span>'+esc(b.record)+'</span><span style="color:'+(b.roi>=0?'var(--g)':'var(--r)')+'">ROI '+(b.roi>=0?'+':'')+b.roi.toFixed(1)+'%</span><span>CLV '+(b.avgClv==null?'—':((b.avgClv>=0?'+':'')+b.avgClv.toFixed(1)+'%'))+'</span></div>';
      h+='<div class="leak-meta">edge '+(b.avgEdge==null?'—':((b.avgEdge>=0?'+':'')+(b.avgEdge*100).toFixed(1)+'%'))+' · '+(b.units>=0?'+':'')+b.units.toFixed(2)+'u · '+(b.profit>=0?'+$':'−$')+Math.abs(b.profit).toFixed(2)+'</div></div>';
    });
  });
  h+='</div>';
  return h;
}
function graderStats(){
  const resolved=S.results.filter(r=>r.status!=='pending');
  const wins=resolved.filter(r=>r.hit);
  const totalWagered=resolved.reduce((s,r)=>s+r.wager,0);
  const totalPayout=resolved.reduce((s,r)=>s+r.payout,0);
  const roi=totalWagered?((totalPayout-totalWagered)/totalWagered*100):0;
  const withClv=S.results.filter(r=>r.clvPct!=null);
  const beat=withClv.filter(r=>r.clvBeat).length;
  const avgClv=withClv.length?withClv.reduce((s,r)=>s+r.clvPct,0)/withClv.length:null;
  const avgCents=withClv.length?withClv.reduce((s,r)=>s+r.clvCents,0)/withClv.length:null;
  return{resolved,wins,totalWagered,totalPayout,roi,withClv,beat,avgClv,avgCents,pending:S.results.filter(r=>r.status==='pending')};
}
function loadSampleGrader(){
  const samples=[
    {id:'sample_clv_1',type:'straight',player:'Los Angeles Rams',dir:'ML',line:'',stat:'Moneyline',book:'DraftKings',price:120,takenOdds:120,fairProb:.47,wager:12,ev:.034,grade:'C',sport:'NFL',sportEmoji:'🏈',event:'Los Angeles Rams vs Seattle Seahawks',date:new Date().toLocaleDateString(),status:'pending',hit:null,payout:0,sportKey:'americanfootball_nfl',homeTeam:'Seattle Seahawks',awayTeam:'Los Angeles Rams',marketKey:'h2h',outcomeName:'Los Angeles Rams',sampleClosing:105,closingOdds:null,verdict:'RECHECK'},
    {id:'sample_clv_2',type:'straight',player:'Philadelphia 76ers',dir:'+4.5',line:'',stat:'Spread',book:'FanDuel',price:-105,takenOdds:-105,fairProb:.52,wager:10,ev:.041,grade:'C',sport:'NBA',sportEmoji:'🏀',event:'Philadelphia 76ers vs Los Angeles Lakers',date:new Date().toLocaleDateString(),status:'won',hit:true,payout:19.52,sportKey:'basketball_nba',homeTeam:'Los Angeles Lakers',awayTeam:'Philadelphia 76ers',marketKey:'spreads',outcomeName:'Philadelphia 76ers',sampleClosing:-115,closingOdds:-115,verdict:'KEEP'},
    {id:'sample_clv_3',type:'straight',player:'Tampa Bay Lightning',dir:'OVER',line:6.5,stat:'Total',book:'BetMGM',price:-102,takenOdds:-102,fairProb:.51,wager:8,ev:.028,grade:'C',sport:'NHL',sportEmoji:'🏒',event:'Tampa Bay Lightning vs Florida Panthers',date:new Date().toLocaleDateString(),status:'lost',hit:false,payout:0,sportKey:'icehockey_nhl',homeTeam:'Florida Panthers',awayTeam:'Tampa Bay Lightning',marketKey:'totals',outcomeName:'Over',sampleClosing:-110,closingOdds:-110,verdict:'RECHECK'},
    {id:'sample_clv_4',type:'straight',player:'Chicago Bears',dir:'+3.5',line:'',stat:'Spread',book:'DraftKings',price:-110,takenOdds:-110,fairProb:.53,wager:10,ev:.036,grade:'C',sport:'NFL',sportEmoji:'🏈',event:'Green Bay Packers vs Chicago Bears',date:new Date().toLocaleDateString(),status:'lost',hit:false,payout:0,homeTeam:'Chicago Bears',awayTeam:'Green Bay Packers',marketKey:'spreads',outcomeName:'Chicago Bears',closingOdds:-118,verdict:'RECHECK'},
    {id:'sample_clv_5',type:'straight',player:'Buffalo Bills',dir:'-2.5',line:'',stat:'Spread',book:'DraftKings',price:-108,takenOdds:-108,fairProb:.54,wager:10,ev:.033,grade:'C',sport:'NFL',sportEmoji:'🏈',event:'Buffalo Bills vs Denver Broncos',date:new Date().toLocaleDateString(),status:'lost',hit:false,payout:0,homeTeam:'Denver Broncos',awayTeam:'Buffalo Bills',marketKey:'spreads',outcomeName:'Buffalo Bills',closingOdds:-120,verdict:'RECHECK'},
    {id:'sample_clv_6',type:'straight',player:'Dallas Cowboys',dir:'ML',line:'',stat:'Moneyline',book:'FanDuel',price:135,takenOdds:135,fairProb:.46,wager:10,ev:.041,grade:'C',sport:'NFL',sportEmoji:'🏈',event:'Dallas Cowboys vs New York Giants',date:new Date().toLocaleDateString(),status:'lost',hit:false,payout:0,homeTeam:'New York Giants',awayTeam:'Dallas Cowboys',marketKey:'h2h',outcomeName:'Dallas Cowboys',closingOdds:118,verdict:'KEEP'},
    {id:'sample_clv_7',type:'straight',player:'Miami Dolphins',dir:'+6.5',line:'',stat:'Spread',book:'DraftKings',price:-105,takenOdds:-105,fairProb:.52,wager:10,ev:.029,grade:'C',sport:'NFL',sportEmoji:'🏈',event:'Miami Dolphins vs New England Patriots',date:new Date().toLocaleDateString(),status:'lost',hit:false,payout:0,homeTeam:'New England Patriots',awayTeam:'Miami Dolphins',marketKey:'spreads',outcomeName:'Miami Dolphins',closingOdds:-115,verdict:'RECHECK'},
    {id:'sample_clv_8',type:'straight',player:'Las Vegas Raiders',dir:'ML',line:'',stat:'Moneyline',book:'BetMGM',price:145,takenOdds:145,fairProb:.44,wager:10,ev:.038,grade:'C',sport:'NFL',sportEmoji:'🏈',event:'Las Vegas Raiders vs Kansas City Chiefs',date:new Date().toLocaleDateString(),status:'lost',hit:false,payout:0,homeTeam:'Kansas City Chiefs',awayTeam:'Las Vegas Raiders',marketKey:'h2h',outcomeName:'Las Vegas Raiders',closingOdds:125,verdict:'RECHECK'},
    {id:'sample_clv_9',type:'straight',player:'New York Jets',dir:'+7',line:'',stat:'Spread',book:'FanDuel',price:-110,takenOdds:-110,fairProb:.51,wager:10,ev:.027,grade:'C',sport:'NFL',sportEmoji:'🏈',event:'New York Jets vs Baltimore Ravens',date:new Date().toLocaleDateString(),status:'won',hit:true,payout:19.09,homeTeam:'Baltimore Ravens',awayTeam:'New York Jets',marketKey:'spreads',outcomeName:'New York Jets',closingOdds:-112,verdict:'KEEP'},
    {id:'sample_clv_10',type:'straight',player:'Cleveland Browns',dir:'+4',line:'',stat:'Spread',book:'DraftKings',price:-108,takenOdds:-108,fairProb:.52,wager:10,ev:.031,grade:'C',sport:'NFL',sportEmoji:'🏈',event:'Cleveland Browns vs Cincinnati Bengals',date:new Date().toLocaleDateString(),status:'lost',hit:false,payout:0,homeTeam:'Cincinnati Bengals',awayTeam:'Cleveland Browns',marketKey:'spreads',outcomeName:'Cleveland Browns',closingOdds:-118,verdict:'RECHECK'},
    {id:'sample_clv_11',type:'straight',player:'Boston Celtics',dir:'-5.5',line:'',stat:'Spread',book:'DraftKings',price:-110,takenOdds:-110,fairProb:.56,wager:10,ev:.048,grade:'B',sport:'NBA',sportEmoji:'🏀',event:'Boston Celtics vs Brooklyn Nets',date:new Date().toLocaleDateString(),status:'won',hit:true,payout:19.09,homeTeam:'Brooklyn Nets',awayTeam:'Boston Celtics',marketKey:'spreads',outcomeName:'Boston Celtics',closingOdds:-125,verdict:'KEEP'},
    {id:'sample_clv_12',type:'straight',player:'Denver Nuggets',dir:'ML',line:'',stat:'Moneyline',book:'FanDuel',price:-140,takenOdds:-140,fairProb:.61,wager:10,ev:.044,grade:'C',sport:'NBA',sportEmoji:'🏀',event:'Denver Nuggets vs Utah Jazz',date:new Date().toLocaleDateString(),status:'won',hit:true,payout:17.14,homeTeam:'Utah Jazz',awayTeam:'Denver Nuggets',marketKey:'h2h',outcomeName:'Denver Nuggets',closingOdds:-155,verdict:'KEEP'},
    {id:'sample_clv_13',type:'straight',player:'OVER',dir:'OVER',line:224.5,stat:'Total',book:'DraftKings',price:-108,takenOdds:-108,fairProb:.54,wager:10,ev:.039,grade:'C',sport:'NBA',sportEmoji:'🏀',event:'Milwaukee Bucks vs Indiana Pacers',date:new Date().toLocaleDateString(),status:'won',hit:true,payout:19.26,homeTeam:'Indiana Pacers',awayTeam:'Milwaukee Bucks',marketKey:'totals',outcomeName:'Over',closingOdds:-118,verdict:'KEEP'},
    {id:'sample_clv_14',type:'straight',player:'New York Rangers',dir:'ML',line:'',stat:'Moneyline',book:'BetMGM',price:115,takenOdds:115,fairProb:.51,wager:10,ev:.042,grade:'C',sport:'NHL',sportEmoji:'🏒',event:'New York Rangers vs New Jersey Devils',date:new Date().toLocaleDateString(),status:'won',hit:true,payout:21.5,homeTeam:'New Jersey Devils',awayTeam:'New York Rangers',marketKey:'h2h',outcomeName:'New York Rangers',closingOdds:105,verdict:'KEEP'},
    {id:'sample_clv_15',type:'straight',player:'UNDER',dir:'UNDER',line:6,stat:'Total',book:'DraftKings',price:-105,takenOdds:-105,fairProb:.53,wager:10,ev:.035,grade:'C',sport:'NHL',sportEmoji:'🏒',event:'Toronto Maple Leafs vs Montreal Canadiens',date:new Date().toLocaleDateString(),status:'lost',hit:false,payout:0,homeTeam:'Montreal Canadiens',awayTeam:'Toronto Maple Leafs',marketKey:'totals',outcomeName:'Under',closingOdds:-102,verdict:'RECHECK'},
    {id:'sample_clv_16',type:'straight',player:'Atlanta Braves',dir:'ML',line:'',stat:'Moneyline',book:'FanDuel',price:-125,takenOdds:-125,fairProb:.58,wager:10,ev:.037,grade:'C',sport:'MLB',sportEmoji:'⚾',event:'Atlanta Braves vs Miami Marlins',date:new Date().toLocaleDateString(),status:'won',hit:true,payout:18,homeTeam:'Miami Marlins',awayTeam:'Atlanta Braves',marketKey:'h2h',outcomeName:'Atlanta Braves',closingOdds:-135,verdict:'KEEP'},
    {id:'sample_clv_17',type:'straight',player:'Duke Blue Devils',dir:'-3.5',line:'',stat:'Spread',book:'Caesars',price:-110,takenOdds:-110,fairProb:.55,wager:10,ev:.04,grade:'C',sport:'NCAAB',sportEmoji:'🏀',event:'Duke Blue Devils vs Wake Forest Demon Deacons',date:new Date().toLocaleDateString(),status:'won',hit:true,payout:19.09,homeTeam:'Wake Forest Demon Deacons',awayTeam:'Duke Blue Devils',marketKey:'spreads',outcomeName:'Duke Blue Devils',closingOdds:-120,verdict:'KEEP'},
    {id:'sample_clv_18',type:'straight',player:'Tennessee Titans',dir:'+5.5',line:'',stat:'Spread',book:'DraftKings',price:-110,takenOdds:-110,fairProb:.52,wager:10,ev:.03,grade:'C',sport:'NFL',sportEmoji:'🏈',event:'Tennessee Titans vs Houston Texans',date:new Date().toLocaleDateString(),status:'lost',hit:false,payout:0,homeTeam:'Houston Texans',awayTeam:'Tennessee Titans',marketKey:'spreads',outcomeName:'Tennessee Titans',closingOdds:-120,verdict:'RECHECK'}
  ];
  samples.forEach(s=>{
    if(s.closingOdds!=null){const m=clvMetrics(s.takenOdds,s.closingOdds);s.clvCents=m.clvCents;s.clvPct=m.clvPct;s.clvBeat=m.beat}
    if(!S.results.find(r=>r.id===s.id))S.results.push(s);
  });
  save();S.tab='track';render();
}

function kalshiFairPool(){
  return (S.edges||[]).filter(e=>e && e.fairProb!=null);
}
function enrichKalshiMarket(market){
  const fairRow=EVAnalytics.matchKalshiToFair(market, kalshiFairPool());
  const fairProb=fairRow?fairRow.fairProb:null;
  const yesEv=fairProb!=null && market.yesAsk!=null?EVAnalytics.kalshiNetEv(fairProb, market.yesAsk, 'taker'):null;
  const noFair=fairProb!=null?1-fairProb:null;
  const noEv=noFair!=null && market.noAsk!=null?EVAnalytics.kalshiNetEv(noFair, market.noAsk, 'taker'):null;
  return Object.assign({}, market, {
    fairProb, fairLabel:fairRow?(fairRow.pricingLabel||fairRow.bestBook||'Scan fair'):'',
    matchedName:fairRow?(fairRow.player||fairRow.outcomeName):'',
    yesEv, noEv
  });
}
async function fetchKalshiJson(url){
  const res=await fetch(url,{cache:'no-store'});
  if(!res.ok){
    const err=new Error('HTTP '+res.status);
    err.status=res.status;
    throw err;
  }
  return res.json();
}
async function loadKalshiSnapshot(){
  const snap=await fetchKalshiJson('data/kalshi_sports.json');
  const parsed=EVAnalytics.parseKalshiMarkets(snap).map(enrichKalshiMarket);
  S.kalshiMarkets=parsed;
  S.kalshiSource='snapshot';
  S.kalshiError='Kalshi public API blocks browser CORS from this static page (verified on external-api-read, api.elections, and external-api hosts).';
  S.kalshiStatus='Showing a same-origin Kalshi sports snapshot so this tab stays usable. Calculator still works. '+
    (S.apiKey?'Odds API Kalshi prices can also be matched after a scan.':'Add an Odds API key in SET to price Kalshi against Pinnacle after SCAN NOW.')+
    (snap.generatedAt?' Snapshot '+fmtTime(snap.generatedAt)+'.':'');
}
async function tryLiveKalshiFetch(){
  const hosts=EVAnalytics.KALSHI_HOSTS;
  let live=null, lastErr='';
  for(let h=0;h<hosts.length && !live;h++){
    const host=hosts[h];
    try{
      const spec=EVAnalytics.KALSHI_SPORT_SERIES[0];
      const url=host+'/markets?series_ticker='+encodeURIComponent(spec.series)+'&status=open&limit=1&mve_filter=exclude';
      const probe=await fetchKalshiJson(url);
      if(!probe)continue;
      const collected=[];
      for(let i=0;i<EVAnalytics.KALSHI_SPORT_SERIES.length;i++){
        const row=EVAnalytics.KALSHI_SPORT_SERIES[i];
        const data=await fetchKalshiJson(host+'/markets?series_ticker='+encodeURIComponent(row.series)+'&status=open&limit=20&mve_filter=exclude');
        collected.push.apply(collected, EVAnalytics.parseKalshiMarkets(data, row));
      }
      live=collected;
      S.kalshiSource='live:'+host;
    }catch(e){
      lastErr=(e && e.message)||'Failed to fetch';
    }
  }
  if(live && live.length){
    S.kalshiMarkets=live.map(enrichKalshiMarket);
    S.kalshiStatus='Live Kalshi sports markets: '+S.kalshiMarkets.length+' contracts from the public read API.';
    S.kalshiError='';
    return true;
  }
  S.kalshiError='Live Kalshi fetch failed ('+(lastErr||'CORS / Failed to fetch')+'). Snapshot and calculator stay available.';
  return false;
}
async function loadKalshiSports(force, tryLive){
  if(S.kalshiLoading)return;
  if(!force && S.kalshiMarkets.length)return;
  S.kalshiLoading=true;S.kalshiError='';S.kalshiStatus='Loading Kalshi sports markets…';render();
  try{
    if(tryLive){
      const liveOk=await tryLiveKalshiFetch();
      if(!liveOk)await loadKalshiSnapshot();
    }else{
      await loadKalshiSnapshot();
    }
  }catch(e){
    S.kalshiMarkets=[];
    S.kalshiSource='none';
    S.kalshiError='Kalshi snapshot could not be loaded.';
    S.kalshiStatus='Use CALC to price a contract by hand.';
  }
  S.kalshiMarkets=(S.kalshiMarkets||[]).map(enrichKalshiMarket);
  S.kalshiLoading=false;
  render();
}
function priceKalshiInCalculator(idx, side){
  const m=(S.kalshiMarkets||[])[idx];
  if(!m)return;
  const cents=side==='NO'?m.noAsk:m.yesAsk;
  S.calc.kalshiCents=cents!=null?String(cents):S.calc.kalshiCents;
  if(m.fairProb!=null){
    const p=side==='NO'?1-m.fairProb:m.fairProb;
    const american=probToAmerican(p);
    S.calc.oddsA=String(american);
    S.calc.oddsB=String(probToAmerican(1-p));
    S.calc.side='A';
    S.calc.book='Pinnacle / scan fair';
  }
  S.tab='calc';
  save();render();
}
function parseOddsInput(v){
  const n=parseInt(String(v||'').replace('+','').replace('−','-'),10);
  return isNaN(n)||n===0?null:n;
}
function calcFairPair(){
  const a=parseOddsInput(S.calc.oddsA), b=parseOddsInput(S.calc.oddsB);
  if(a==null||b==null)return null;
  const multi=EVAnalytics.multiplicativeDevig(a,b);
  const power=EVAnalytics.powerDevig(a,b);
  if(!multi||!power)return null;
  const side=S.calc.side==='B'?'b':'a';
  return {aOdds:a,bOdds:b,multi,power,side,fairMulti:multi[side],fairPower:power[side]};
}
function setCalcField(key, value){
  S.calc[key]=value;
  if(key==='pick6Legs'){
    const preset=EVAnalytics.PICK6_PRESETS[Number(value)];
    if(preset)S.calc.pick6Mult=preset.multiplier;
  }
  save();render();
}
function buildPick6PropEdges(propsData, event, sportKey){
  const sport=SPORTS_MAP[sportKey];
  const books=dedupBookmakers(propsData.bookmakers||[]);
  const pick6=books.find(b=>bookKey(b.key||b.title)==='pick6' || /pick6/i.test(b.title||b.key||''));
  const sharp=books.find(b=>/pinnacle/i.test(b.key||b.title||'')) || books.find(b=>isSharpBook(b.key||b.title));
  if(!pick6)return[];
  const edges=[];
  (pick6.markets||[]).forEach(mkt=>{
    (mkt.outcomes||[]).forEach(o=>{
      if(o.name!=='Over' && o.name!=='Under')return;
      const player=o.description||'Unknown';
      let fair=null, pricingLabel='Pick6 implied';
      if(sharp){
        const sm=(sharp.markets||[]).find(m=>m.key===mkt.key);
        const same=(sm&&sm.outcomes||[]).filter(x=>x.description===player && (o.point==null||x.point===o.point));
        const over=same.find(x=>x.name==='Over'), under=same.find(x=>x.name==='Under');
        if(over&&under){
          const dv=EVAnalytics.multiplicativeDevig(over.price, under.price);
          if(dv){fair=o.name==='Over'?dv.a:dv.b; pricingLabel='Pinnacle no-vig vs Pick6'}
        }
      }
      if(fair==null)return;
      const price=o.price!=null?o.price:-110;
      const bookProb=americanToProb(price);
      const ev=calcEv(fair, bookProb);
      if(ev<0.015)return;
      const k=kellyF(fair, bookProb, S.kellyMult);
      edges.push({
        player, sport:sport.name, sportEmoji:sport.e, sportColor:sport.c, sportKey,
        stat:formatMarket(mkt.key), marketKey:mkt.key, outcomeName:o.name, line:o.point!=null?o.point:'',
        direction:o.name.toUpperCase(), fairProb:fair, marketFair:fair, bookProb, bestBook:'DraftKings Pick6',
        bestPrice:price, ev, grade:getGrade(ev), kelly:k*100, wager:Math.round(S.bankroll*k*100)/100,
        allBooks:[{name:'DraftKings Pick6', price}], bookCount:1, event:event.away_team+' vs '+event.home_team,
        homeTeam:event.home_team, awayTeam:event.away_team, eventId:event.id, commenceTime:event.commence_time,
        time:fmtTime(event.commence_time), source:'pick6', pricingSource:sharp?'sharp':'consensus',
        pricingLabel, pricedAt:S.pricedAt, sharpConfirmed:!!sharp
      });
    });
  });
  return edges;
}
async function runPick6PropsScan(){
  if(!S.apiKey){
    S.pick6Status='Save an Odds API key in SET before the on-demand Pick6 props scan.';
    render();return;
  }
  S.pick6Status='Scanning DraftKings Pick6 props (us_dfs, on demand)…';
  S.pick6Edges=[];render();
  const sportKeys=scanSportKeys();
  const edges=[];
  try{
    for(let si=0;si<sportKeys.length;si++){
      const sportKey=sportKeys[si], sport=SPORTS_MAP[sportKey];
      if(!sport||!sport.props||!sport.props.length)continue;
      S.pick6Status='Pick6 props: '+sport.name+'…';render();
      const events=await oddsGet(oddsApiUrl('/sports/'+sportKey+'/events'))||[];
      const upcoming=events.filter(e=>new Date(e.commence_time).getTime()>Date.now()).slice(0,4);
      for(let ei=0;ei<upcoming.length;ei++){
        const event=upcoming[ei];
        const propsUrl=oddsApiUrl('/sports/'+sportKey+'/events/'+event.id+'/odds',{
          bookmakers:'pick6,pinnacle',
          markets:sport.props.join(','),
          oddsFormat:'american'
        });
        const propsData=await oddsGet(propsUrl);
        if(!propsData)continue;
        buildPick6PropEdges(propsData, event, sportKey).forEach(e=>edges.push(e));
        await new Promise(r=>setTimeout(r,200));
      }
    }
    S.pick6Edges=applySkeptic(edges);
    const keepIds={};
    S.edges.forEach(e=>{keepIds[edgeId(e)]=true});
    S.pick6Edges.forEach(e=>{if(!keepIds[edgeId(e)])S.edges.push(e)});
    S.edges.sort((a,b)=>b.ev-a.ev);
    S.pick6Status='Pick6 on-demand scan found '+S.pick6Edges.length+' props. '+oddsApiQuotaLabel();
  }catch(e){
    S.pick6Status='Pick6 scan failed: '+((e&&e.message)||e)+'. Game-market scan and calculator still work.';
  }
  save();render();
}
function renderQuotaChip(){
  if(activeProvider()!=='oddsapi' && S.creditsRemaining==null)return '';
  if(S.creditsRemaining==null && S.creditsUsed==null)return '<div class="quota-chip">Odds API quota appears after the first keyed request.</div>';
  return '<div class="quota-chip">'+esc(oddsApiQuotaLabel()||('Odds API credits: '+(S.creditsRemaining!=null?S.creditsRemaining+' remaining':'—')))+'</div>';
}

function saveManualNote(key,val){S.manualNotes[key]=val;save()}
function toggleSport(key){
  if(S.selectedSports.includes(key))S.selectedSports=S.selectedSports.filter(k=>k!==key);
  else S.selectedSports.push(key);
  if(!S.selectedSports.length)S.selectedSports=CORE_SPORTS.slice();
  save();render();
}

// ═══════════════════════════════════════════════════════════════
// RENDER
// ═══════════════════════════════════════════════════════════════
function verdictClass(v){return v==='DROP'?'v-drop':v==='RECHECK'?'v-recheck':'v-keep'}
function sourceClass(edge){
  if(edge.pricingSource==='espn-free'||edge.source==='espn-free')return 'src-model';
  if(edge.pricingSource==='sharp'||edge.source==='sharp')return 'src-sharp';
  if(edge.source==='both')return 'src-both';
  if(edge.source==='model')return 'src-model';
  return 'src-cross';
}
function activeProvider(){
  if(S.oddsProvider==='sharpapi' && S.sharpKey)return 'sharpapi';
  if(S.oddsProvider==='oddsapi' && S.apiKey)return 'oddsapi';
  return 'espn';
}
function providerLabel(p){
  p=p||activeProvider();
  if(p==='sharpapi')return 'SharpAPI multi-book';
  if(p==='oddsapi')return 'The Odds API';
  return 'Free ESPN Live';
}
function sourceLabel(edge){
  if(edge.pricingLabel)return edge.pricingLabel;
  if(edge.source==='both')return 'Market + model blend';
  if(edge.source==='model')return 'Model';
  return 'Cross-book';
}

function render(){
  const app=document.getElementById('app');
  const rec=S.edges.filter(e=>GR[(e.grade&&e.grade.l)||'F']<=GR[S.minGrade] && e.verdict!=='DROP');
  const recW=rec.reduce((s,e)=>s+e.wager,0);
  const sorted=getFilteredSorted();
  const keepN=S.edges.filter(e=>e.verdict==='KEEP').length;
  const reN=S.edges.filter(e=>e.verdict==='RECHECK').length;
  const dropN=S.edges.filter(e=>e.verdict==='DROP').length;
  let h='';

  h+='<div class="hdr"><div><div class="logo-sub">SCOUT · KALSHI · CALC · SLIP · GRADE</div><div class="logo"><span class="logo-ev">+EV Scanner</span> <span style="color:var(--muted);font-size:14px;font-weight:500">v5</span></div></div>';
  h+='<div class="tabs">';
  [['scan','SCOUT'],['kalshi','KALSHI'],['calc','CALC'],['slip','SLIP'],['track','GRADE'],['set','SET']].forEach(([k,l])=>{
    const badge=k==='slip'&&curLegs().length?' ('+curLegs().length+')':'';
    h+='<button class="tab'+(S.tab===k?' on':'')+'" onclick="S.tab=\''+k+'\';'+(k==='kalshi'?'loadKalshiSports(false,false);':'')+'render()">'+l+badge+'</button>';
  });
  h+='</div></div>';

  h+='<div class="pipeline">';
  [['scout','1 Scout'],['analyst','2 Analyst'],['skeptic','3 Skeptic'],['slip','4 Slip'],['grade','5 Grade']].forEach(([k,l])=>{
    const on=(S.pipeline===k)||(k==='scout'&&S.tab==='scan')||(k==='slip'&&S.tab==='slip')||(k==='grade'&&S.tab==='track')||(S.pipeline==='ready'&&(k==='skeptic'||k==='analyst'));
    h+='<div class="pipe'+(on?' on':'')+'"><div class="pipe-k">'+l+'</div><div class="pipe-v">'+(k==='skeptic'?keepN+' KEEP':k==='slip'?curLegs().length+' legs':k==='grade'?S.results.length+' logged':'Research only')+'</div></div>';
  });
  h+='</div>';

  if(S.tab==='scan'){
    h+='<div class="banner info">Research, filtering, slip building, and grading only. This app never places bets.</div>';
    if(S.sampleMode)h+='<div class="banner sample">Showing sample / snapshot data. Tap Scan Now for a live Free ESPN pull — no API key required.</div>';
    h+='<div class="banner info">Free ESPN Live Mode is active out of the box. SCAN NOW pulls live DraftKings lines and ESPN model prices with no API key. Optional SharpAPI or Odds API multi-book upgrades are in SET.</div>';
    if(S.oddsProvider!=='espn' && activeProvider()==='espn'){
      h+='<div class="banner warn">'+esc(providerLabel(S.oddsProvider))+' is selected, but no key is saved. SCAN NOW will use Free ESPN Live Mode until a key is added in SET.</div>';
    }
    h+='<div class="row r2"><div class="box"><label class="lbl">BANKROLL</label><div style="display:flex;align-items:baseline;gap:3px"><span style="color:var(--g);font-size:12px;font-weight:700">$</span><input id="bankrollInput" type="number" style="background:none;border:none;color:#fff;font-size:20px;font-weight:800;font-family:var(--mono);width:100%" value="'+S.bankroll+'" onblur="S.bankroll=+this.value;save()"></div></div>';
    h+='<div class="box"><label class="lbl">KELLY FRACTION</label><div style="display:flex;align-items:center;gap:6px"><input type="range" min="0.1" max="0.5" step="0.05" value="'+S.kellyMult+'" onchange="S.kellyMult=+this.value;save();render()" style="flex:1;accent-color:var(--g)"><span style="color:var(--gold);font-weight:800;font-size:15px;font-family:var(--mono)">'+Math.round(S.kellyMult*100)+'%</span></div></div></div>';

    h+='<div class="sport-picks">';
    CORE_SPORTS.forEach(k=>{
      const sp=SPORTS_MAP[k];
      h+='<button class="chip'+(S.selectedSports.includes(k)?' on':'')+'" onclick="toggleSport(\''+k+'\')">'+sp.e+' '+sp.name+'</button>';
    });
    h+='</div>';

    h+='<button class="btn-scan" onclick="runFullScan()" '+(S.scanning?'disabled':'')+'>';
    if(S.scanning)h+='<div class="pulse"></div>';
    h+=(S.scanning?'RUNNING SCOUT → ANALYST → SKEPTIC...':'SCAN NOW')+'</button>';
    h+='<div class="btn-row"><button class="sm-btn" onclick="loadSnapshot()">LOAD LATEST SNAPSHOT</button><button class="sm-btn" onclick="S.scanMode=S.scanMode===\'deep\'?\'quick\':\'deep\';save();render()">'+(S.scanMode==='deep'?'DEEP SCAN: ON':'DEEP SCAN: OFF')+'</button></div>';
    h+='<button class="sm-btn" style="width:100%;margin-top:8px" onclick="refreshPublicScout()">REFRESH INJURY / NEWS CHECKS</button>';
    if(activeProvider()==='oddsapi'){
      h+=renderQuotaChip();
      h+='<button class="sm-btn" style="width:100%;margin-top:8px" onclick="runPick6PropsScan()">SCAN PICK6 PROPS (ON DEMAND)</button>';
      if(S.pick6Status)h+='<div class="note" style="margin-top:6px">'+esc(S.pick6Status)+'</div>';
    }

    h+='<div class="toggle"><div><div class="lbl" style="margin:0">AUTO-REFRESH</div><div class="note">'+(activeProvider()==='espn'?'Free ESPN Live Mode uses no paid credits.':activeProvider()==='sharpapi'?'SharpAPI free tier allows 12 requests/min.':'Uses Odds API credits. Pauses if fewer than 40 remain. Est. '+estimateScanCredits()+' credits / scan.')+'</div></div>';
    h+='<div class="switch'+(S.autoRefresh?' on':'')+'" onclick="S.autoRefresh=!S.autoRefresh;save();scheduleAutoRefresh();render()"><i></i></div></div>';
    if(S.autoRefresh){
      h+='<div style="display:flex;gap:4px;margin-bottom:10px">';
      [15,30,60].forEach(m=>{h+='<button class="chip'+(S.autoMins===m?' on':'')+'" onclick="S.autoMins='+m+';save();scheduleAutoRefresh();render()">'+m+' MIN</button>'});
      h+='</div>';
    }

    if(S.scanning||S.scanProgress>0||S.scanStatus){
      h+='<div style="margin-top:12px"><div class="prog"><div class="prog-bar" style="width:'+S.scanProgress+'%"></div></div>';
      h+='<div style="font-size:12px;color:var(--muted);text-align:center;font-family:var(--mono)">'+esc(S.scanStatus)+'</div></div>';
    }
    h+='<div class="meta-line">Pricing: '+esc(S.pricingNote||'Waiting for a scan or snapshot')+(S.pricedAt?' · Freshness '+esc(fmtTime(S.pricedAt)):'')+(S.creditsRemaining!=null?' · Credits left '+S.creditsRemaining:'')+'<br>'+esc(S.injuryStatus||'')+(S.standingsStatus?' · '+esc(S.standingsStatus):'')+'</div>';

    if(S.matchups.length){
      h+='<div class="lbl">MATCHUP INJURY / NEWS CHECK</div>';
      S.matchups.slice(0,8).forEach(m=>{
        const key=m.sportKey+'|'+m.home+'|'+m.away;
        h+='<div class="match-card"><div class="match-t">'+esc(m.sportEmoji||'')+' '+esc(m.away)+' @ '+esc(m.home)+'</div>';
        h+='<div class="match-m">'+esc(m.sport)+' · '+esc(m.status||'')+(m.notes&&m.notes[0]?' · '+esc(m.notes[0]):'')+' · '+esc(fmtTime(m.date))+'</div>';
        if(m.injuries&&m.injuries.length){
          h+='<div class="injury"><strong>Injury alerts:</strong> '+m.injuries.slice(0,4).map(i=>esc(i.player)+' ('+esc(i.status)+')').join(' · ')+'</div>';
        }else h+='<div class="note">No ESPN injury alerts loaded for this matchup.</div>';
        if(m.news&&m.news.length)h+='<div class="note">News: '+esc(m.news[0].headline)+'</div>';
        h+='<input class="inp" style="margin-top:6px" placeholder="Manual injury / lineup note" value="'+esc(S.manualNotes[key]||m.note||'')+'" onblur="saveManualNote(\''+esc(key)+'\',this.value)">';
        h+='</div>';
      });
    }

    if(S.edges.length){
      h+='<div class="row r4" style="margin-top:14px">';
      [{l:'EDGES',v:S.edges.length,c:'#fff'},{l:'KEEP',v:keepN,c:'var(--g)'},{l:'RECHECK',v:reN,c:'var(--gold)'},{l:'DROP',v:dropN,c:'var(--r)'}].forEach(s=>{
        h+='<div class="box"><div class="vl">'+s.l+'</div><div class="val" style="color:'+s.c+'">'+s.v+'</div></div>';
      });
      h+='</div>';

      h+='<div style="display:flex;gap:4px;margin:10px 0;flex-wrap:wrap">';
      [['KEEP','KEEP','keep'],['RECHECK','RECHECK','recheck'],['DROP','DROP','drop'],['ALL','ALL','']].forEach(([k,l,cls])=>{
        const cnt=k==='ALL'?S.edges.length:S.edges.filter(e=>e.verdict===k).length;
        h+='<button class="chip '+cls+(S.filterVerdict===k?' on':'')+'" onclick="S.filterVerdict=\''+k+'\';render()">'+l+' ('+cnt+')</button>';
      });
      h+='</div>';
      h+='<div style="display:flex;gap:4px;margin:0 0 10px;flex-wrap:wrap">';
      [['ALL','All books'],['BETONLINE','BetOnline'],['KALSHI','Kalshi']].forEach(([k,l])=>{
        h+='<button class="chip'+(S.filterTarget===k?' on':'')+'" onclick="S.filterTarget=\''+k+'\';render()">'+l+'</button>';
      });
      h+='</div>';
      h+='<div style="display:flex;gap:4px;margin:0 0 10px;flex-wrap:wrap">';
      [['ALL','All sources'],['espn-free','ESPN Free'],['sharp','Sharp'],['cross-book','Cross-book'],['both','Market + model'],['model','Model']].forEach(([k,l])=>{
        const cnt=k==='ALL'?S.edges.length:S.edges.filter(e=>e.source===k||e.pricingSource===k).length;
        if(cnt||k==='ALL')h+='<button class="chip'+(S.filterSource===k?' on':'')+'" onclick="S.filterSource=\''+k+'\';render()">'+l+' ('+cnt+')</button>';
      });
      h+='</div>';

      h+='<div style="display:flex;gap:4px;margin:4px 0 10px;flex-wrap:wrap">';
      h+='<button class="chip'+(S.filterSport==='ALL'?' on':'')+'" onclick="S.filterSport=\'ALL\';render()">ALL</button>';
      [...new Set(S.edges.map(e=>e.sport))].forEach(sn=>{
        const cfg=sportByName(sn);
        if(cfg)h+='<button class="chip'+(S.filterSport===sn?' on':'')+'" onclick="S.filterSport=\''+sn+'\';render()" style="'+(S.filterSport===sn?'background:'+cfg.c+'12;border-color:'+cfg.c+'25;color:'+cfg.c:'')+'">'+cfg.e+' '+sn+' ('+S.edges.filter(e=>e.sport===sn).length+')</button>';
      });
      h+='</div>';

      h+='<div style="display:flex;gap:4px;margin-bottom:10px;align-items:center"><span style="font-size:10px;color:var(--muted);letter-spacing:2px;font-family:var(--mono);font-weight:600">SORT</span>';
      [['ev','EV'],['fairProb','PROB'],['kelly','KELLY']].forEach(([k,l])=>{h+='<button class="chip'+(S.sortBy===k?' on':'')+'" style="font-size:9px;padding:3px 10px" onclick="S.sortBy=\''+k+'\';render()">'+l+'</button>'});
      h+='</div>';

      if(!sorted.length){
        h+='<div class="empty"><div style="font-size:22px;opacity:.35">KEEP</div><div style="margin-top:8px">No '+esc(S.filterVerdict)+' picks on this slate. Tap RECHECK or ALL to inspect flagged plays, or open KALSHI / CALC.</div>';
        h+='<div class="btn-row" style="margin-top:12px"><button class="sm-btn" onclick="S.filterVerdict=\'RECHECK\';render()">SHOW RECHECK</button><button class="sm-btn" onclick="S.filterVerdict=\'ALL\';render()">SHOW ALL</button></div>';
        h+='<div class="btn-row"><button class="sm-btn" onclick="S.tab=\'kalshi\';loadKalshiSports();render()">KALSHI VIEW</button><button class="sm-btn" onclick="S.tab=\'calc\';render()">CALCULATOR</button></div></div>';
      }
      sorted.slice(0,60).forEach((edge,i)=>{
        const evStr=(edge.ev>=0?'+':'')+Number(edge.ev).toFixed(3);
        const pc=edge.fairProb>.6?'var(--g)':edge.fairProb>.55?'#eab308':'var(--text)';
        const onSlip=isOnSlip(edge);
        const grade=displayGrade(edge);
        h+='<div class="edge-card'+(edge.verdict==='DROP'?' dropped':'')+'" style="background:rgba('+grade.bg+',.03);border:1px solid rgba('+grade.bg+',.1)" onclick="S.expandedIdx=S.expandedIdx==='+i+'?null:'+i+';render()">';
        h+='<div class="add-btn'+(onSlip?' added':'')+'" onclick="event.stopPropagation();toggleSlip('+i+')" title="'+(onSlip?'Remove from slip':'Add to slip')+'">'+(onSlip?'✓':'+')+'</div>';
        h+='<div class="grade'+(grade.muted?' muted':'')+'" style="background:rgba('+grade.bg+',.06);border:2px solid rgba('+grade.bg+',.2);color:'+grade.c+'">'+grade.l+'</div>';
        h+='<div class="edge-badges">';
        h+='<span style="font-size:10px;color:'+grade.c+';font-weight:700;font-family:var(--mono)">#'+(i+1)+'</span>';
        h+='<span style="font-size:10px;padding:2px 6px;border-radius:3px;background:'+edge.sportColor+'10;color:'+edge.sportColor+';border:1px solid '+edge.sportColor+'20;font-family:var(--mono);font-weight:600">'+esc(edge.sportEmoji)+' '+esc(edge.sport)+'</span>';
        h+='<span class="edge-source '+sourceClass(edge)+'">'+esc(sourceLabel(edge))+'</span>';
        h+='<span class="verdict '+verdictClass(edge.verdict)+'">'+esc(edge.verdict||'KEEP')+'</span>';
        if(edge.betonlinePrice!=null)h+='<span class="edge-source src-sharp">BetOnline '+fmtOdds(edge.betonlinePrice)+(edge.betonlineEv!=null?' · EV '+(edge.betonlineEv>=0?'+':'')+Number(edge.betonlineEv).toFixed(3):'')+'</span>';
        if(edge.kalshiCents!=null)h+='<span class="edge-source src-both">Kalshi '+edge.kalshiCents+'¢</span>';
        if(edge.steam&&edge.steam.triggered)h+='<span class="verdict v-unless">UNLESS</span>';
        h+='</div>';
        h+='<div style="font-size:16px;font-weight:700;color:#fff;padding-right:85px;line-height:1.3">'+esc(edge.player)+'</div>';
        h+='<div style="font-size:12px;color:var(--muted);margin-bottom:2px">'+esc(edge.event)+'</div>';
        h+='<div style="font-size:13px;color:var(--text);margin-bottom:8px">'+esc(edge.direction)+' '+esc(edge.line)+' '+esc(edge.stat)+' @ <span style="color:var(--g);font-weight:600">'+esc(edge.bestBook)+'</span> <span style="font-family:var(--mono);color:var(--muted)">('+fmtOdds(edge.bestPrice)+')</span></div>';
        if(edge.moveLabel)h+='<div class="steam-move'+(edge.steam&&edge.steam.triggered?' hot':'')+'">Move: '+esc(edge.moveLabel)+'</div>';
        if(edge.injuries&&edge.injuries.length){
          h+='<div class="injury">'+edge.injuries.slice(0,2).map(x=>esc(x.player)+' · '+esc(x.status)).join(' · ')+'</div>';
        }
        h+='<div class="mets">';
        [{l:'FAIR',v:(edge.fairProb*100).toFixed(1)+'%',c:pc},{l:'BOOK',v:(edge.bookProb*100).toFixed(1)+'%',c:'var(--muted)'},{l:'EV',v:evStr,c:grade.c},{l:'KELLY',v:Number(edge.kelly).toFixed(1)+'%',c:'var(--gold)'},{l:'WAGER',v:'$'+Number(edge.wager).toFixed(0),c:'var(--gold)'}].forEach(m=>{
          h+='<div class="met"><div class="met-l">'+m.l+'</div><div class="met-v" style="color:'+m.c+'">'+m.v+'</div></div>';
        });
        h+='</div>';
        if(edge.skepticFlags&&edge.skepticFlags.length){
          h+='<div class="flags">'+edge.skepticFlags.map(f=>'<div class="flag">Skeptic: '+esc(f)+'</div>').join('')+'</div>';
        }
        if(S.expandedIdx===i){
          h+='<div style="padding-top:8px;border-top:1px solid var(--border)" onclick="event.stopPropagation()">';
          h+='<div class="note">Fair source: '+esc(edge.pricingLabel||sourceLabel(edge))+(edge.pricedAt?' · '+esc(fmtTime(edge.pricedAt)):'')+'</div>';
          if(edge.marketFair!=null)h+='<div class="note">Market fair '+(edge.marketFair*100).toFixed(1)+'%'+(edge.modelProb!=null?' · model '+(edge.modelProb*100).toFixed(1)+'%':'')+(edge.homeRating!=null?' · ratings '+Number(edge.homeRating).toFixed(1)+' / '+Number(edge.awayRating).toFixed(1):'')+'</div>';
          if(edge.moveLabel)h+='<div class="note">Steam Guard: '+esc(edge.moveLabel)+(edge.steam&&edge.steam.triggered?' · Unless check fired':' · within threshold')+'</div>';
          if(edge.injuries&&edge.injuries.length){
            h+='<div class="injury"><strong>Injury / lineup</strong><br>'+edge.injuries.map(x=>esc(x.team)+': '+esc(x.player)+' ('+esc(x.status)+') — '+esc(x.comment||'')).join('<br>')+'</div>';
          }
          h+='<div style="font-size:11px;color:var(--muted);letter-spacing:1px;margin:8px 0 4px;font-family:var(--mono);font-weight:600">ODDS BY BOOK</div><div class="books">';
          (edge.allBooks||[]).forEach(b=>{h+='<span class="book'+(b.name===edge.bestBook?' best':'')+(isSharpBook(b.name)?' sharp':'')+'">'+esc(b.name)+': '+fmtOdds(b.price)+'</span>'});
          h+='</div>';
          h+='<div style="font-size:11px;color:var(--dim);margin-top:8px;line-height:1.5;font-family:var(--mono)">Edge: '+(edge.fairProb*100).toFixed(1)+'% fair vs '+(edge.bookProb*100).toFixed(1)+'% book = '+((edge.fairProb-edge.bookProb)*100).toFixed(1)+'% mispricing</div>';
          h+='<div style="font-size:12px;color:var(--muted);margin-top:4px">'+esc(edge.time)+'</div>';
          h+='<button class="sm-btn" style="width:100%;margin-top:10px;color:var(--g);border-color:rgba(0,255,170,.15)" onclick="event.stopPropagation();logPlay('+i+')">LOG THIS PLAY</button>';
          h+='</div>';
        }
        h+='</div>';
      });

      if(rec.length){
        h+='<div class="slip"><div class="slip-t">SLIP BUILDER SHORTLIST ('+rec.length+' non-DROP, '+S.minGrade+'+)</div>';
        rec.slice(0,8).forEach(e=>{
          h+='<div class="slip-r"><span style="color:var(--text);font-size:13px">'+esc(e.player)+' <span style="color:var(--dim)">'+esc(e.direction)+' '+esc(e.line)+' '+esc(e.stat)+'</span></span><span style="font-weight:700;color:'+((e.grade&&e.grade.c)||'#fff')+';font-family:var(--mono);font-size:12px">'+esc(e.verdict)+' '+((e.grade&&e.grade.l)||'')+'</span></div>';
        });
        h+='<div style="display:flex;justify-content:space-between;margin-top:8px;padding-top:6px;border-top:1px solid rgba(0,255,170,.06)"><span style="font-size:12px;color:var(--muted)">Suggested Kelly total</span><span style="font-size:16px;font-weight:800;color:var(--gold);font-family:var(--mono)">$'+recW.toFixed(2)+'</span></div></div>';
      }
    }else if(!S.scanning&&S.scanProgress===0){
      h+='<div class="empty"><div style="font-size:28px;opacity:.3">⌕</div><div style="margin-top:8px">Scan live odds, or load the sample snapshot to review the full pipeline.</div></div>';
    }
  }

  if(S.tab==='kalshi'){
    h+='<div class="banner info">Kalshi sports contracts, taker fee <code>0.07 × p × (1 − p)</code> (max 1.75¢ at 50¢). Research only — this app never places orders.</div>';
    h+='<button class="btn-scan" onclick="loadKalshiSports(true,false)" '+(S.kalshiLoading?'disabled':'')+'>'+(S.kalshiLoading?'LOADING KALSHI…':'REFRESH KALSHI SNAPSHOT')+'</button>';
    h+='<button class="sm-btn" style="width:100%;margin:8px 0 12px" onclick="loadKalshiSports(true,true)" '+(S.kalshiLoading?'disabled':'')+'>TRY LIVE KALSHI FETCH</button>';
    if(S.kalshiError)h+='<div class="banner warn">'+esc(S.kalshiError)+'</div>';
    if(S.kalshiStatus)h+='<div class="meta-line">'+esc(S.kalshiStatus)+'</div>';
    if(S.apiKey)h+='<div class="banner info">Odds API key is saved. After SCAN NOW, matched contracts use Pinnacle no-vig (or multi-book median) as fair value.</div>';
    else h+='<div class="banner info">No Odds API key yet. Fair-value edge appears after a scan or snapshot with matching teams. CALC can still de-vig a sharp two-way by hand.</div>';
    if(!S.kalshiMarkets.length && !S.kalshiLoading){
      h+='<div class="empty">No Kalshi contracts loaded. Tap Refresh, or open CALC to price a contract manually.</div>';
    }
    (S.kalshiMarkets||[]).slice(0,40).forEach((m,i)=>{
      const yesFee=m.yesAsk!=null?EVAnalytics.kalshiTakerFeeCents(m.yesAsk):null;
      h+='<div class="kalshi-card">';
      h+='<div class="kalshi-top"><span class="chip on" style="cursor:default">'+esc(m.sport)+'</span><span class="note">'+esc(m.category||'Sports')+'</span></div>';
      h+='<div class="kalshi-title">'+esc(m.title)+'</div>';
      h+='<div class="note">'+esc(m.yesLabel)+' / '+esc(m.ticker)+'</div>';
      h+='<div class="mets">';
      [{l:'YES BID',v:m.yesBid!=null?m.yesBid+'¢':'—'},{l:'YES ASK',v:m.yesAsk!=null?m.yesAsk+'¢':'—'},{l:'NO BID',v:m.noBid!=null?m.noBid+'¢':'—'},{l:'NO ASK',v:m.noAsk!=null?m.noAsk+'¢':'—'},{l:'TAKER FEE',v:yesFee!=null?yesFee.toFixed(2)+'¢':'—'}].forEach(x=>{
        h+='<div class="met"><div class="met-l">'+x.l+'</div><div class="met-v">'+x.v+'</div></div>';
      });
      h+='</div>';
      if(m.fairProb!=null){
        h+='<div class="note">Fair '+(m.fairProb*100).toFixed(1)+'% vs '+esc(m.matchedName||'matched side')+(m.fairLabel?' · '+esc(m.fairLabel):'')+'</div>';
        if(m.yesEv)h+='<div class="note" style="color:'+(m.yesEv.plusEv?'var(--g)':'var(--muted)')+'">YES net '+(m.yesEv.edgeCents>=0?'+':'')+m.yesEv.edgeCents.toFixed(2)+'¢ · ROI '+(m.yesEv.roiPct>=0?'+':'')+m.yesEv.roiPct.toFixed(1)+'%</div>';
        if(m.noEv)h+='<div class="note" style="color:'+(m.noEv.plusEv?'var(--g)':'var(--muted)')+'">NO net '+(m.noEv.edgeCents>=0?'+':'')+m.noEv.edgeCents.toFixed(2)+'¢ · ROI '+(m.noEv.roiPct>=0?'+':'')+m.noEv.roiPct.toFixed(1)+'%</div>';
      }else{
        h+='<div class="note">No matching scan fair yet. Price this contract in CALC with a sharp two-way.</div>';
      }
      h+='<div class="btn-row"><button class="sm-btn" onclick="priceKalshiInCalculator('+i+',\'YES\')">PRICE YES IN CALCULATOR</button><button class="sm-btn" onclick="priceKalshiInCalculator('+i+',\'NO\')">PRICE NO IN CALCULATOR</button></div>';
      h+='</div>';
    });
  }

  if(S.tab==='calc'){
    const fair=calcFairPair();
    const fairProb=fair?fair.fairMulti:null;
    const kalshiCents=Number(S.calc.kalshiCents);
    const kEv=fairProb!=null && isFinite(kalshiCents)?EVAnalytics.kalshiNetEv(fairProb, kalshiCents, S.calc.feeMode):null;
    const maxBuy=fairProb!=null?EVAnalytics.kalshiMaxBuyCents(fairProb, S.calc.feeMode):null;
    const qk=fairProb!=null && isFinite(kalshiCents)?EVAnalytics.kalshiQuarterKelly(fairProb, kalshiCents, S.calc.feeMode, 0.25):0;
    const p6=fairProb!=null?EVAnalytics.pick6Ev(fairProb, S.calc.pick6Legs, S.calc.pick6Mult):null;
    const sl=fairProb!=null?EVAnalytics.sleeperEv(fairProb, S.calc.sleeperMult):null;
    h+='<div class="banner info">Sharp-vs-soft calculator for Kalshi, DraftKings Pick6, Sleeper, and BetOnline. Enter Pinnacle, Circa, or BetOnline American odds. Research only.</div>';
    h+='<div class="setup"><div class="setup-t">Sharp two-way</div>';
    h+='<div class="note" style="margin-bottom:8px">Reference books: Pinnacle / Circa. Soft / user books: BetOnline, Kalshi, Pick6, Sleeper.</div>';
    h+='<div style="display:flex;gap:4px;flex-wrap:wrap;margin-bottom:8px">';
    ['Pinnacle','Circa','BetOnline'].forEach(b=>{h+='<button class="chip'+(S.calc.book===b?' on':'')+'" onclick="setCalcField(\'book\',\''+b+'\')">'+b+'</button>'});
    h+='</div>';
    h+='<div class="row r2"><div><label class="lbl">SIDE A ODDS</label><input class="inp" value="'+esc(S.calc.oddsA)+'" onblur="setCalcField(\'oddsA\',this.value)"></div>';
    h+='<div><label class="lbl">SIDE B ODDS</label><input class="inp" value="'+esc(S.calc.oddsB)+'" onblur="setCalcField(\'oddsB\',this.value)"></div></div>';
    h+='<div style="display:flex;gap:4px;margin-bottom:8px"><button class="chip'+(S.calc.side!=='B'?' on':'')+'" onclick="setCalcField(\'side\',\'A\')">PRICE SIDE A</button><button class="chip'+(S.calc.side==='B'?' on':'')+'" onclick="setCalcField(\'side\',\'B\')">PRICE SIDE B</button></div>';
    if(fair){
      h+='<div class="row r2"><div class="box"><div class="vl">MULTIPLICATIVE FAIR</div><div class="val" style="color:var(--g)">'+(fair.fairMulti*100).toFixed(2)+'%</div><div class="note" style="text-align:center">'+EVAnalytics.fairCents(fair.fairMulti).toFixed(1)+'¢</div></div>';
      h+='<div class="box"><div class="vl">POWER FAIR</div><div class="val" style="color:var(--cyan)">'+(fair.fairPower*100).toFixed(2)+'%</div><div class="note" style="text-align:center">'+EVAnalytics.fairCents(fair.fairPower).toFixed(1)+'¢ · k='+fair.power.exponent.toFixed(3)+'</div></div></div>';
    }else h+='<div class="banner warn">Enter two valid American odds, e.g. -145 and +115.</div>';
    h+='</div>';

    h+='<div class="setup"><div class="setup-t">Kalshi contract</div>';
    h+='<div class="row r2"><div><label class="lbl">CONTRACT PRICE (¢)</label><input class="inp" type="number" min="1" max="99" value="'+esc(S.calc.kalshiCents)+'" onblur="setCalcField(\'kalshiCents\',this.value)"></div>';
    h+='<div><label class="lbl">FEE MODE</label><div style="display:flex;gap:4px;margin-top:4px"><button class="chip'+(S.calc.feeMode!=='maker'?' on':'')+'" onclick="setCalcField(\'feeMode\',\'taker\')">TAKER</button><button class="chip'+(S.calc.feeMode==='maker'?' on':'')+'" onclick="setCalcField(\'feeMode\',\'maker\')">MAKER 0¢</button></div></div></div>';
    if(kEv){
      h+='<div class="mets">';
      [{l:'FEE',v:kEv.feeCents.toFixed(2)+'¢'},{l:'NET EDGE',v:(kEv.edgeCents>=0?'+':'')+kEv.edgeCents.toFixed(2)+'¢',c:kEv.plusEv?'var(--g)':'var(--r)'},{l:'ROI',v:(kEv.roiPct>=0?'+':'')+kEv.roiPct.toFixed(1)+'%'},{l:'MAX BUY',v:maxBuy!=null?maxBuy.toFixed(1)+'¢':'—'},{l:'¼ KELLY',v:'$'+(S.bankroll*qk).toFixed(2)}].forEach(x=>{
        h+='<div class="met"><div class="met-l">'+x.l+'</div><div class="met-v"'+(x.c?' style="color:'+x.c+'"':'')+'>'+x.v+'</div></div>';
      });
      h+='</div>';
    }
    h+='</div>';

    h+='<div class="setup"><div class="setup-t">DraftKings Pick6</div>';
    h+='<div class="note" style="margin-bottom:8px">Presets are editable floors. Confirm the multiplier on the Pick6 entry screen.</div>';
    h+='<div style="display:flex;gap:4px;flex-wrap:wrap;margin-bottom:8px">';
    [2,3,4,5,6].forEach(n=>{h+='<button class="chip'+(Number(S.calc.pick6Legs)===n?' on':'')+'" onclick="setCalcField(\'pick6Legs\','+n+')">'+n+' LEG</button>'});
    h+='</div>';
    h+='<label class="lbl">SLIP MULTIPLIER</label><input class="inp" type="number" step="0.1" min="1.1" value="'+esc(S.calc.pick6Mult)+'" onblur="setCalcField(\'pick6Mult\',this.value)">';
    if(p6){
      h+='<div class="mets" style="margin-top:8px">';
      [{l:'PER-LEG BE',v:(p6.perLegBreakEven*100).toFixed(2)+'%'},{l:'PER-LEG EDGE',v:((p6.perLegEdge)*100>=0?'+':'')+(p6.perLegEdge*100).toFixed(2)+' pts',c:p6.plusEv?'var(--g)':'var(--r)'},{l:'SLIP EV',v:(p6.slipEv>=0?'+':'')+(p6.slipEv*100).toFixed(1)+'%'}].forEach(x=>{
        h+='<div class="met"><div class="met-l">'+x.l+'</div><div class="met-v"'+(x.c?' style="color:'+x.c+'"':'')+'>'+x.v+'</div></div>';
      });
      h+='</div>';
    }
    h+='</div>';

    h+='<div class="setup"><div class="setup-t">Sleeper Picks</div>';
    h+='<label class="lbl">PER-PICK MULTIPLIER</label><input class="inp" type="number" step="0.01" min="1.01" value="'+esc(S.calc.sleeperMult)+'" onblur="setCalcField(\'sleeperMult\',this.value)">';
    if(sl){
      h+='<div class="mets" style="margin-top:8px">';
      [{l:'BREAK-EVEN',v:(sl.breakEven*100).toFixed(2)+'%'},{l:'EDGE',v:((sl.edge)*100>=0?'+':'')+(sl.edge*100).toFixed(2)+' pts',c:sl.plusEv?'var(--g)':'var(--r)'},{l:'NET EV',v:(sl.ev>=0?'+':'')+(sl.ev*100).toFixed(1)+'%'}].forEach(x=>{
        h+='<div class="met"><div class="met-l">'+x.l+'</div><div class="met-v"'+(x.c?' style="color:'+x.c+'"':'')+'>'+x.v+'</div></div>';
      });
      h+='</div>';
    }
    h+='</div>';
  }

  if(S.tab==='slip'){
    const cl=curLegs(),ss=getSlipStats();
    h+='<div class="banner info">Slip Builder organizes research. It does not send bets to a sportsbook.</div>';
    h+='<div style="display:flex;gap:4px;margin-bottom:12px;flex-wrap:wrap;align-items:center">';
    S.slips.forEach((sl,si)=>{
      const isA=si===S.activeSlip,cnt=sl.legs.length;
      h+='<button style="padding:7px 12px;border-radius:6px;font-size:11px;font-weight:700;cursor:pointer;letter-spacing:.5px;font-family:var(--mono);border:1px solid '+(isA?'rgba(251,146,60,.2)':'var(--border)')+';background:'+(isA?'rgba(251,146,60,.06)':'transparent')+';color:'+(isA?'var(--slip)':'var(--muted)')+'" onclick="switchSlip('+si+')">'+esc(sl.name)+(cnt?' ('+cnt+')':'')+'</button>';
    });
    h+='<button style="padding:7px 10px;border-radius:6px;font-size:14px;font-weight:700;cursor:pointer;border:1px dashed var(--border);background:transparent;color:var(--dim);line-height:1" onclick="addNewSlip()">+</button></div>';
    h+='<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">';
    h+='<div style="font-size:18px;font-weight:700;color:var(--slip);font-family:var(--mono);cursor:pointer" onclick="renameSlip('+S.activeSlip+')">'+esc(curSlip().name)+'</div>';
    if(S.slips.length>1)h+='<button class="sm-btn" style="color:var(--r);border-color:rgba(244,63,94,.1);font-size:10px" onclick="if(confirm(\'Delete?\'))deleteSlip('+S.activeSlip+')">DELETE</button>';
    h+='</div>';
    if(!cl.length){
      h+='<div class="empty"><div style="margin-top:8px">Tap + on edges in SCOUT to build a slip</div></div>';
    }else{
      h+='<div class="cslip"><div class="cslip-t">'+esc(curSlip().name.toUpperCase())+' — '+cl.length+'/10 LEGS</div>';
      cl.forEach((s,i)=>{
        const isE=S.editingSlipLeg===i;
        const grade=s.grade&&s.grade.l?s.grade:getGrade(s.ev||0);
        h+='<div class="cslip-r" style="flex-wrap:wrap"><div style="flex:1"><div style="font-size:13px;font-weight:700;color:#fff">'+esc(s.sportEmoji)+' '+esc(s.player)+'</div>';
        if(isE){
          h+='<div style="display:flex;gap:5px;margin-top:5px;align-items:center;flex-wrap:wrap">';
          h+='<span style="font-size:10px;color:var(--muted)">'+esc(s.direction)+'</span>';
          h+='<input id="editLine'+i+'" type="text" value="'+esc(s.line)+'" style="width:55px;background:rgba(255,255,255,.05);border:1px solid rgba(251,146,60,.15);border-radius:4px;padding:3px 5px;color:#fff;font-size:12px;font-family:var(--mono);text-align:center">';
          h+='<span style="font-size:10px;color:var(--muted)">'+esc(s.stat)+' @</span>';
          h+='<input id="editOdds'+i+'" type="text" value="'+fmtOdds(s.bestPrice)+'" style="width:60px;background:rgba(255,255,255,.05);border:1px solid rgba(251,146,60,.15);border-radius:4px;padding:3px 5px;color:#fff;font-size:12px;font-family:var(--mono);text-align:center">';
          h+='<button class="sm-btn" style="padding:3px 8px;color:var(--g)" onclick="saveSlipEdit('+i+')">✓</button>';
          h+='<button class="sm-btn" style="padding:3px 6px;color:var(--dim)" onclick="S.editingSlipLeg=null;render()">✕</button></div>';
        }else{
          h+='<div style="font-size:11px;color:var(--muted)">'+esc(s.direction)+' '+esc(s.line)+' '+esc(s.stat)+' @ '+esc(s.bestBook)+' ('+fmtOdds(s.bestPrice)+')'+(s.verdict?' · '+esc(s.verdict):'')+'</div>';
        }
        h+='</div><div style="display:flex;align-items:center;gap:5px">';
        h+='<span style="font-weight:700;color:'+grade.c+';font-family:var(--mono);font-size:11px">'+grade.l+'</span>';
        if(!isE)h+='<span style="font-size:10px;padding:2px 5px;border-radius:3px;cursor:pointer;border:1px solid rgba(251,146,60,.1);color:var(--slip);background:rgba(251,146,60,.03)" onclick="S.editingSlipLeg='+i+';render()">EDIT</span>';
        h+='<span class="cslip-rm" onclick="removeSlipByIndex('+i+')">✕</span></div></div>';
      });
      const pg=getGrade(ss.totalEv);
      h+='<div class="cslip-stats">';
      [{l:'PARLAY PROB',v:(ss.parlayProb*100).toFixed(2)+'%',c:ss.parlayProb>.1?'var(--g)':ss.parlayProb>.03?'var(--gold)':'var(--r)'},{l:'TOTAL EV',v:(ss.totalEv>=0?'+':'')+ss.totalEv.toFixed(3),c:pg.c},{l:'ODDS',v:fmtOdds(ss.parlayOdds),c:'var(--cyan)'},{l:'KELLY',v:'$'+ss.kellyWager.toFixed(2),c:'var(--gold)'}].forEach(m=>{
        h+='<div class="cslip-stat"><div class="cslip-stat-l">'+m.l+'</div><div class="cslip-stat-v" style="color:'+m.c+'">'+m.v+'</div></div>';
      });
      h+='</div>';
      h+='<div style="display:flex;justify-content:space-between;margin-top:10px;padding-top:8px;border-top:1px solid rgba(251,146,60,.06)"><span style="font-size:13px;color:var(--muted)">Illustrative payout</span><span style="font-size:20px;font-weight:800;color:var(--g);font-family:var(--mono)">$'+ss.payout.toFixed(2)+'</span></div></div>';
      h+='<button class="sm-btn" style="width:100%;padding:12px;color:var(--g);border-color:rgba(0,255,170,.12);margin-bottom:8px;font-size:12px" onclick="logParlay()">LOG PARLAY</button>';
      h+='<button class="sm-btn" style="width:100%;padding:10px;color:var(--r);border-color:rgba(244,63,94,.08);font-size:10px" onclick="if(confirm(\'Clear legs?\'))clearSlip()">CLEAR LEGS</button>';
    }
  }

  if(S.tab==='track'){
    const g=graderStats();
    h+='<div style="font-size:18px;font-weight:700;margin-bottom:8px;font-family:var(--mono)">Grader + CLV</div>';
    h+='<div class="banner info">Log the taken price, capture the close, then grade W/L. CLV is research feedback, not a sportsbook ticket.</div>';
    h+='<div class="btn-row" style="margin-bottom:12px"><button class="sm-btn" onclick="captureClosingLines()">CAPTURE CLOSING LINES</button><button class="sm-btn" onclick="loadSampleGrader()">LOAD SAMPLE CLV BETS</button></div>';
    if(S.results.length){
      h+='<div class="row r4">';
      [{l:'RECORD',v:g.wins.length+'-'+(g.resolved.length-g.wins.length),c:'#fff'},{l:'ROI',v:(g.roi>=0?'+':'')+g.roi.toFixed(1)+'%',c:g.roi>=0?'var(--g)':'var(--r)'},{l:'CLV BEAT',v:g.withClv.length?(g.beat+'/'+g.withClv.length):'—',c:'var(--cyan)'},{l:'AVG CLV',v:g.avgClv==null?'—':((g.avgClv>=0?'+':'')+g.avgClv.toFixed(1)+'%'),c:g.avgClv>=0?'var(--g)':'var(--r)'}].forEach(s=>{
        h+='<div class="box"><div class="vl">'+s.l+'</div><div class="val" style="color:'+s.c+';font-size:16px">'+s.v+'</div></div>';
      });
      h+='</div>';
      if(g.avgCents!=null)h+='<div class="meta-line">Average CLV '+g.avgCents.toFixed(2)+' implied-probability cents · Net P/L '+(g.totalPayout-g.totalWagered>=0?'+$':'−$')+Math.abs(g.totalPayout-g.totalWagered).toFixed(2)+'</div>';
    }
    h+=renderLeakFinder();
    if(S.resolvingParlay){
      const r=S.results.find(r=>r.id===S.resolvingParlay);
      if(r&&r.legs){
        h+='<div class="cslip"><div class="cslip-t">RESOLVE: '+esc(r.player)+'</div>';
        r.legs.forEach((l,li)=>{
          const status=l.hit===true?'HIT':l.hit===false?'MISS':'OPEN';
          h+='<div class="cslip-r"><span>'+status+' '+esc(l.sportEmoji)+' '+esc(l.player)+' '+esc(l.dir)+' '+esc(l.line)+' '+esc(l.stat)+'</span>';
          if(l.hit===null)h+='<span><button class="sm-btn" style="padding:3px 8px;color:var(--g);font-size:10px;margin-right:4px" onclick="resolveLeg(\''+r.id+'\','+li+',true)">HIT</button><button class="sm-btn" style="padding:3px 8px;color:var(--r);font-size:10px" onclick="resolveLeg(\''+r.id+'\','+li+',false)">MISS</button></span>';
          h+='</div>';
        });
        h+='<div style="display:flex;gap:6px;margin-top:10px;flex-wrap:wrap">';
        h+='<button class="sm-btn" style="flex:1;padding:10px;color:var(--g)" onclick="submitParlay(\''+r.id+'\')">SUBMIT</button>';
        h+='<button class="sm-btn" style="padding:10px;color:var(--r)" onclick="quickLossParlay(\''+r.id+'\')">ALL LOST</button>';
        h+='<button class="sm-btn" style="padding:10px;color:var(--dim)" onclick="cancelResolve()">CANCEL</button>';
        h+='</div></div>';
      }
    }
    if(g.pending.length){
      h+='<div style="font-size:12px;letter-spacing:2px;color:var(--gold);margin-bottom:8px;font-family:var(--mono);font-weight:700">PENDING ('+g.pending.length+')</div>';
      g.pending.forEach(r=>{
        h+='<div class="box" style="margin-bottom:8px"><div style="display:flex;justify-content:space-between;align-items:start;gap:8px"><div><div style="font-size:14px;font-weight:700">'+esc(r.sportEmoji)+' '+esc(r.player)+'</div><div style="font-size:11px;color:var(--muted)">'+esc(r.dir)+' '+esc(r.line)+' '+esc(r.stat)+' @ '+esc(r.book)+' • taken '+fmtOdds(r.takenOdds||r.price)+' • $'+Number(r.wager).toFixed(2)+'</div>';
        h+='<div class="note">Fair '+(r.fairProb!=null?(r.fairProb*100).toFixed(1)+'%':'—')+(r.closingOdds!=null?' · close '+fmtOdds(r.closingOdds)+' · CLV '+(r.clvPct>=0?'+':'')+Number(r.clvPct).toFixed(1)+'% / '+(r.clvCents>=0?'+':'')+Number(r.clvCents).toFixed(1)+'¢':' · close not captured')+'</div>';
        h+='</div><div style="text-align:right"><div style="font-size:11px;color:var(--muted)">'+esc(r.date)+'</div>';
        h+='<div style="display:flex;gap:4px;margin-top:6px;flex-wrap:wrap;justify-content:flex-end"><button class="sm-btn" style="padding:4px 10px;font-size:10px" onclick="promptClosing(\''+r.id+'\')">CLOSE</button><button class="sm-btn" style="padding:4px 10px;color:var(--g);font-size:10px" onclick="resolvePlay(\''+r.id+'\',true)">WON</button><button class="sm-btn" style="padding:4px 10px;color:var(--r);font-size:10px" onclick="resolvePlay(\''+r.id+'\',false)">LOST</button></div>';
        h+='</div></div></div>';
      });
    }
    if(g.resolved.length){
      h+='<div style="font-size:12px;letter-spacing:2px;color:var(--muted);margin:12px 0 8px;font-family:var(--mono);font-weight:700">RESOLVED ('+g.resolved.length+')</div>';
      g.resolved.slice(0,30).forEach(r=>{
        h+='<div class="box" style="margin-bottom:6px;opacity:.9"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><div><span style="margin-right:6px">'+(r.hit?'W':'L')+'</span><span style="font-size:13px;font-weight:600">'+esc(r.player)+'</span> <span style="font-size:11px;color:var(--dim)">'+esc(r.dir)+' '+esc(r.line)+'</span>';
        if(r.clvPct!=null)h+='<div class="note">CLV '+(r.clvPct>=0?'+':'')+Number(r.clvPct).toFixed(1)+'% · '+(r.clvCents>=0?'+':'')+Number(r.clvCents).toFixed(1)+'¢ · taken '+fmtOdds(r.takenOdds||r.price)+' / close '+fmtOdds(r.closingOdds)+'</div>';
        h+='</div><div style="display:flex;align-items:center;gap:8px"><span style="font-size:12px;font-family:var(--mono);color:'+(r.hit?'var(--g)':'var(--r)')+'">'+(r.hit?'+$'+Number(r.payout).toFixed(2):'-$'+Number(r.wager).toFixed(2))+'</span>';
        h+='<span style="font-size:10px;color:var(--dim);cursor:pointer" onclick="promptClosing(\''+r.id+'\')">CLV</span>';
        h+='<span style="font-size:10px;color:var(--dim);cursor:pointer" onclick="unresolvePlay(\''+r.id+'\')">UNDO</span>';
        h+='<span style="font-size:10px;color:var(--dim);cursor:pointer" onclick="if(confirm(\'Delete?\'))deletePlay(\''+r.id+'\')">DEL</span>';
        h+='</div></div></div>';
      });
    }
    if(!S.results.length)h+='<div class="empty"><div style="margin-top:8px">No plays logged yet. Expand an edge and tap Log This Play, or load sample CLV bets. Leak-Finder activates after 12 graded straight bets.</div></div>';
  }

  if(S.tab==='set'){
    h+='<div style="font-size:18px;font-weight:700;margin-bottom:14px;font-family:var(--mono)">Settings</div>';
    h+='<div class="setup"><div class="setup-t">Odds Provider</div>';
    h+='<p class="note" style="margin-bottom:8px">Free ESPN Live Mode needs no key. SharpAPI and The Odds API keys stay in this browser only.</p>';
    h+='<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px">';
    [['espn','Free ESPN Live (No Key)'],['sharpapi','SharpAPI (Free Multi-Book)'],['oddsapi','The Odds API']].forEach(([k,l])=>{
      h+='<button class="chip'+(S.oddsProvider===k?' on':'')+'" onclick="S.oddsProvider=\''+k+'\';save();render()">'+l+'</button>';
    });
    h+='</div>';
    h+='<div class="note">Active scan path: <strong style="color:var(--g)">'+esc(providerLabel())+'</strong></div></div>';

    h+='<div class="setup"><div class="setup-t">SharpAPI Key (optional)</div>';
    h+='<p class="note" style="margin-bottom:8px">Free key from <a href="https://sharpapi.io/sign-up" target="_blank" rel="noopener">sharpapi.io</a>. Uses <code>X-API-Key</code> against <code>https://api.sharpapi.io/api/v1/odds</code>. Free tier: DraftKings + FanDuel, 12 req/min, ~60s delay.</p>';
    h+='<input class="inp" type="password" id="sharpKeyInput" placeholder="sk_live_..." value="'+esc(S.sharpKey)+'">';
    h+='<button class="sm-btn" style="width:100%;margin-top:8px;color:var(--g);border-color:rgba(0,255,170,.12)" onclick="S.sharpKey=document.getElementById(\'sharpKeyInput\').value.trim();if(S.sharpKey)S.oddsProvider=\'sharpapi\';save();render()">SAVE SHARPAPI KEY</button></div>';

    h+='<div class="setup"><div class="setup-t">The Odds API Key (optional)</div>';
    h+='<p class="note" style="margin-bottom:8px">First-class sharp-vs-soft path. Game scans request Pinnacle, Circa, BetOnline, DraftKings, FanDuel, and Kalshi. Fair value is de-vigged Pinnacle, falling back to the multi-book median. Pick6 <code>us_dfs</code> props stay on-demand so a page load never burns that quota. The key stays in this browser only.</p>';
    h+='<input class="inp" type="password" id="apiKeyInput" placeholder="Paste your Odds API key here" value="'+esc(S.apiKey)+'" autocomplete="off">';
    h+='<button class="sm-btn" style="width:100%;margin-top:8px;color:var(--g);border-color:rgba(0,255,170,.12)" onclick="S.apiKey=document.getElementById(\'apiKeyInput\').value.trim();if(S.apiKey)S.oddsProvider=\'oddsapi\';save();render()">SAVE ODDS API KEY</button>';
    h+=renderQuotaChip();
    h+='<div class="note">Quota headers <code>x-requests-remaining</code> / <code>x-requests-used</code> update after SCAN NOW or closing-line capture. Free ESPN Live Mode stays the default when no key is saved.</div></div>';

    h+='<div class="setup"><div class="setup-t">Scanner Config</div>';
    h+='<div class="row r2"><div><label class="lbl">BANKROLL ($)</label><input class="inp" type="number" value="'+S.bankroll+'" onblur="S.bankroll=+this.value;save()"></div>';
    h+='<div><label class="lbl">KELLY FRACTION</label><input class="inp" type="number" step="0.05" min="0.05" max="0.5" value="'+S.kellyMult+'" onblur="S.kellyMult=+this.value;save()"></div></div>';
    h+='<div><label class="lbl">MINIMUM GRADE</label><div style="display:flex;gap:4px;margin-top:4px;flex-wrap:wrap">';
    ['A+','A','B+','B','C'].forEach(g=>{h+='<button class="chip'+(S.minGrade===g?' on':'')+'" onclick="S.minGrade=\''+g+'\';save();render()">'+g+'</button>'});
    h+='</div></div>';
    h+='<div class="toggle"><div><div class="lbl" style="margin:0">BLEND LIVE STANDINGS MODEL</div><div class="note">80% market fair / 20% ESPN point-differential model when ratings load.</div></div><div class="switch'+(S.blendModel?' on':'')+'" onclick="S.blendModel=!S.blendModel;save();render()"><i></i></div></div>';
    h+='<div class="toggle"><div><div class="lbl" style="margin:0">INCLUDE OTHER MAPPED SPORTS</div><div class="note">WNBA and soccer stay available. Default scan is NFL, NCAAF, NBA, NCAAB, NHL, MLB.</div></div><div class="switch'+(S.includeOtherSports?' on':'')+'" onclick="S.includeOtherSports=!S.includeOtherSports;save();render()"><i></i></div></div>';
    h+='</div>';

    h+='<div class="setup"><div class="setup-t">Steam Guard ("Unless" check)</div>';
    h+='<p class="note" style="margin-bottom:8px">Flags a Skeptic Unless when the line has already moved against you by the thresholds below, or through fair value. First-seen prices with no opening history never auto-drop.</p>';
    h+='<div class="toggle"><div><div class="lbl" style="margin:0">ENABLE STEAM GUARD</div><div class="note">Default on. Uses ESPN open/close when present, otherwise earliest-seen local snapshots.</div></div><div class="switch'+(S.steamEnabled?' on':'')+'" onclick="S.steamEnabled=!S.steamEnabled;save();S.edges=applySkeptic(S.edges);render()"><i></i></div></div>';
    h+='<div class="row r2"><div><label class="lbl">IMPLIED MOVE (¢)</label><input class="inp" type="number" step="0.5" min="1" max="20" value="'+S.steamCents+'" onblur="S.steamCents=Math.max(1,+this.value||5);save();S.edges=applySkeptic(S.edges);render()"></div>';
    h+='<div><label class="lbl">SPREAD / TOTAL (PTS)</label><input class="inp" type="number" step="0.5" min="0.5" max="10" value="'+S.steamPoints+'" onblur="S.steamPoints=Math.max(0.5,+this.value||2);save();S.edges=applySkeptic(S.edges);render()"></div></div>';
    h+='<div class="note">Defaults: 5¢ implied probability or 2.0 points against the bettor. A move through fair value, or 2× the threshold, is a DROP; otherwise RECHECK.</div></div>';

    h+='<div class="setup"><div class="setup-t">Optional custom ratings</div>';
    h+='<p class="note">Live ESPN standings are the default model input. Paste JSON only if you want a manual overlay.</p>';
    h+='<textarea id="ratingsInput" class="inp" style="height:80px;font-size:11px;resize:vertical;margin-top:8px" placeholder=\'{"basketball_nba":{"Team Name":{"net":5.5}}}\'></textarea>';
    h+='<button class="sm-btn" style="width:100%;margin-top:6px;color:var(--gold)" onclick="try{const r=JSON.parse(document.getElementById(\'ratingsInput\').value);Object.keys(r).forEach(k=>{if(!TEAM_RATINGS[k])TEAM_RATINGS[k]={};Object.assign(TEAM_RATINGS[k],r[k])});saveCustomRatings();alert(\'Ratings updated!\');render()}catch(e){alert(\'Invalid JSON: \'+e.message)}">UPDATE RATINGS</button></div>';

    h+='<div class="setup"><div class="setup-t">Snapshot import / export</div>';
    h+='<p class="note">A scheduled job can publish <code>data/latest_scan.json</code>. You can also export or import a slate and closing lines here.</p>';
    h+='<div class="btn-row"><button class="sm-btn" onclick="exportJson(\'scan\')">EXPORT SCAN JSON</button><button class="sm-btn" onclick="exportJson(\'grader\')">EXPORT GRADER JSON</button></div>';
    h+='<input class="file-inp" style="margin-top:8px" type="file" accept="application/json" onchange="if(this.files[0])importJsonFile(this.files[0])">';
    h+='<button class="sm-btn" style="width:100%;margin-top:8px" onclick="loadSnapshot()">RELOAD data/latest_scan.json</button></div>';

    h+='<div class="setup"><div class="setup-t">Data</div>';
    h+='<button class="sm-btn" style="width:100%;margin-bottom:6px;color:var(--r)" onclick="if(confirm(\'Clear all scan results?\')){S.edges=[];S.matchups=[];save();render()}">CLEAR SCAN RESULTS</button>';
    h+='<button class="sm-btn" style="width:100%;margin-bottom:6px;color:var(--r)" onclick="if(confirm(\'Clear tracking history?\')){S.results=[];save();render()}">CLEAR TRACKING</button>';
    h+='<button class="sm-btn" style="width:100%;color:var(--r)" onclick="if(confirm(\'Reset everything?\')){localStorage.removeItem(\'evpro5\');localStorage.removeItem(\'evpro4\');localStorage.removeItem(\'evpro4_ratings\');localStorage.removeItem(\'evpro5_ratings\');localStorage.removeItem(\'evpro5_opens\');location.reload()}">FULL RESET</button></div>';
    h+='<div class="footer">+EV Scanner v5 · Research workflow for Jena · Not a sportsbook · <a href="backtest.html">Historical backtest</a></div>';
  }

  app.innerHTML=h;
}

async function boot(){
  load();
  loadCustomRatings();
  render();
  if(!S.edges.length){
    const loaded=await loadSnapshot(true);
    if(loaded){
      try{await scoutPublicData(CORE_SPORTS)}catch(e){}
      S.edges=applySkeptic(S.edges);
      save();render();
    }
  }else{
    try{await scoutPublicData(CORE_SPORTS);S.edges=applySkeptic(S.edges);render()}catch(e){}
  }
  scheduleAutoRefresh();
  if(S.apiKey){
    oddsGet(oddsApiUrl('/sports')).then(()=>{save();render()}).catch(()=>{});
  }
}
boot();
