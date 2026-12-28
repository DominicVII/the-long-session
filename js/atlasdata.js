// The country's geography and character, as the original drew it: the twenty states on a shared-border lattice,
// the six realms around them, and what each state's people keep, eat, say and remember.
export const STATE_DEF = [
  {n:"Nieuw Oranje", cult:"dutch", col:5, row:1, seats:24, lean: 34, ind:96, pop:8.9, creed:"latin", note:"The commercial capital. Banks, docks, and the loudest press in the Republic."},
  {n:"Nieuw Haarlem", cult:"dutch",col:5, row:0, seats:9,  lean: 22, ind:74, pop:3.1, creed:"latin", note:"Mills and market towns upriver of Nieuw Oranje."},
  {n:"Vlissingen", cult:"dutch",   col:5, row:2, seats:7,  lean: 10, ind:68, pop:2.4, creed:"kerk", note:"Shipyards, and a coastline that floods."},
  {n:"Zeeland", cult:"dutch",      col:4, row:2, seats:6,  lean: -8, ind:52, pop:2.0, creed:"kerk", note:"Reclaimed marsh, dairy, and long memories."},
  {n:"Meriden", cult:"yankee",      col:4, row:0, seats:8,  lean: 18, ind:71, pop:2.8, creed:"poll", note:"Insurance and small arms."},
  {n:"Havenport", cult:"yankee",    col:4, row:1, seats:11, lean:  6, ind:80, pop:3.7, creed:"latin", note:"The deepwater port. Everything passes through it."},
  {n:"Marion", cult:"midlands",       col:3, row:1, seats:12, lean: -4, ind:64, pop:4.1, creed:"flame", note:"Steel in the north, tobacco in the south."},
  {n:"Coalport", cult:"midlands",     col:3, row:2, seats:9,  lean:-24, ind:58, pop:3.0, creed:"latin", note:"Seams running out, and nobody will say so."},
  {n:"Grantham", cult:"yankee",     col:3, row:0, seats:7,  lean: 12, ind:60, pop:2.3, creed:"study", note:"University towns and orchards."},
  {n:"Calder", cult:"prairie",       col:2, row:0, seats:8,  lean: -6, ind:49, pop:2.7, creed:"none", note:"Grain, rail junctions, and a persistent grievance."},
  {n:"Fallowfield", cult:"prairie",  col:2, row:1, seats:10, lean:-18, ind:41, pop:3.3, creed:"flame", note:"Corn and hogs as far as the eye goes."},
  {n:"Blackwater", cult:"delta",   col:2, row:2, seats:8,  lean:-30, ind:44, pop:2.6, creed:"latin", note:"Delta country. Floods every spring, funded every fourth."},
  {n:"Ordway", cult:"highplains",       col:1, row:0, seats:6,  lean:  8, ind:38, pop:1.9, creed:"flame", note:"Cattle and a legislature that meets for forty days."},
  {n:"Sandhill", cult:"highplains",     col:1, row:2, seats:5,  lean: 26, ind:35, pop:1.6, creed:"flame", note:"Dry, conservative, and quietly rich in gas."},
  {n:"Tullamore", cult:"midlands",    col:1, row:1, seats:7,  lean:-12, ind:46, pop:2.2, creed:"latin", note:"Union halls and closed foundries."},
  {n:"Kestrel", cult:"mountain",      col:0, row:0, seats:5,  lean: 16, ind:33, pop:1.5, creed:"none", note:"Mountains, silver, and very few people."},
  {n:"Pinevale", cult:"mountain",     col:0, row:1, seats:6,  lean: -2, ind:37, pop:1.8, creed:"green", note:"Timber, and a fight about timber."},
  {n:"Westrun", cult:"pacific",      col:0, row:2, seats:9,  lean: 14, ind:57, pop:3.0, creed:"circle", note:"The coast that thinks it is a country."},
  {n:"Dunmore", cult:"delta",      col:1, row:3, seats:6,  lean:-16, ind:39, pop:1.9, creed:"kerk", note:"Fishing fleets and a shrinking catch."},
  {n:"Riverbend", cult:"prairie",    col:3, row:3, seats:8,  lean:  0, ind:55, pop:2.7, creed:"poll", note:"The swing state everyone flies into and nobody visits."}
];
export const CULT_BANK = {
  dutch:     {custom:["ringing the polder bell at the first thaw","keeping the dike-watch rota by family name","a cold herring on the quay at the first catch"], phrase:["ja, so it goes","the water decides","we build it once and build it right"], food:["herring and onions","pea soup thick enough to stand a spoon in","oliebollen at New Year"], inst:["the water board","the Exchange on the Dam","the dike-reeve's court"], hist:["the flood of the old century","the year the Exchange closed for a week","the charter the Republic never renamed"], sacred:["the dike","an honest scale","the Sunday quiet"], ind:["banking","shipping","milling"]},
  yankee:    {custom:["town meeting in March, every warrant article read aloud","the church supper with beans on Saturday","sugaring off in the late snow"], phrase:["ayuh","wicked plain","we do not waste a thing up here"], food:["baked beans and brown bread","chowder with the clams still arguing","maple on everything"], inst:["the town meeting","the grange hall","the mill trust"], hist:["the mill strike","the winter the harbour froze shut","the first free school"], sacred:["the town meeting","a paid debt","a mended fence"], ind:["textiles","fishing","shipbuilding"]},
  midlands:  {custom:["the county fair judged by the oldest farmer living","the Friday fish fry at the lodge","the Saturday market under the courthouse clock"], phrase:["mind you","fair play","that is the long and short of it"], food:["pork tenderloin the size of a hubcap","sweetcorn on the fourth of the month","pie at the lodge"], inst:["the lodge","the county extension office","the union hall"], hist:["the rail strike","the canal that never paid","the year the bank failed on a Tuesday"], sacred:["the union card","the county fair","a handshake"], ind:["steel","rail","machine tools"]},
  prairie:   {custom:["harvest supper in the church basement","the co-op meeting where nobody hurries","the threshing bee"], phrase:["way I see it","out our way","you do not rush the weather"], food:["hotdish","fried chicken after church","wheat bread from the co-op mill"], inst:["the grain co-op","the farm bureau","the township board"], hist:["the dust years","the grain elevator fire","the year the railroad doubled the freight"], sacred:["the harvest","the co-op","a full granary"], ind:["grain","cattle","farm credit"]},
  delta:     {custom:["the river baptism in June","a fish fry on the levee","the Sunday dinner that runs to supper"], phrase:["I will tell you","Lord knows","down home we say"], food:["catfish and hushpuppies","red beans on Monday","pecan pie"], inst:["the levee board","the cotton exchange","the river parish"], hist:["the great flood","the cotton bust","the bridge that took eleven years"], sacred:["the levee","family land","the river church"], ind:["cotton","river freight","timber"]},
  highplains:{custom:["the rodeo after branding","the stockmen's dinner","the long drive to the county seat"], phrase:["plain speaking","straight up","short version"], food:["beef and beans","green chile stew","fry bread at the fair"], inst:["the stockgrowers' association","the water district","the county sheriff"], hist:["the range wars","the winter that killed the herds","the first irrigation ditch"], sacred:["water rights","the open range","a man's word"], ind:["cattle","oil","water"]},
  mountain:  {custom:["the mine-rescue picnic","the miners' memorial in the snow","the Fourth on the ridge"], phrase:["honest to it","up our way","not fancy, but square"], food:["pasties from the company store","elk stew","trout from the high lakes"], inst:["the miners' union","the company store","the mountain clinic"], hist:["the mine collapse","the strike the militia broke","the year the silver ran out"], sacred:["the mine-rescue whistle","the union","the high country"], ind:["mining","timber","rail"]},
  pacific:   {custom:["the salmon blessing on the dock","the harbour races","the cannery picnic"], phrase:["real talk","bottom line","here is my thing"], food:["salmon on cedar","oysters from the bay","sourdough"], inst:["the port commission","the cannery union","the harbour pilots"], hist:["the waterfront strike","the big fire","the year the run failed"], sacred:["the salmon run","the harbour","the coast"], ind:["fishing","timber","shipping"]}
};
export const ONUM_CONTINENTS = [
  {k:"pale", name:"The Pale", sub:"northern iron plateau", cap:"Winterkirk", capPt:[384,64], label:[418,52],
   poly:[[148,18],[216,12],[292,24],[340,14],[410,12],[486,18],[560,26],[648,22],[714,44],[684,80],[632,74],[594,96],[530,86],[476,102],[416,86],[368,108],[318,90],[262,102],[214,82],[168,94],[136,64],[124,36]]},
  {k:"marches", name:"The Free Marches", sub:"western cantons", cap:"Holt", capPt:[98,322], label:[106,294],
   poly:[[42,146],[96,126],[144,148],[168,196],[154,254],[164,312],[152,374],[174,424],[158,476],[112,492],[66,464],[40,408],[26,342],[34,274],[24,206]]},
  {k:"rift", name:"The Rift", sub:"inland river basin", cap:"Lowbridge", capPt:[208,162], label:[204,142],
   poly:[[152,126],[214,114],[268,128],[284,158],[254,186],[244,226],[208,238],[184,208],[162,174]]},
  {k:"reach", name:"The Reach", sub:"eastern grain plains", cap:"Vara", capPt:[876,274], label:[876,248],
   poly:[[792,134],[858,118],[928,136],[964,184],[972,258],[952,334],[962,394],[928,452],[864,476],[812,448],[792,386],[806,320],[782,254],[796,196]]},
  {k:"horn", name:"The Horn League", sub:"southern strait ports", cap:"Sefet", capPt:[438,576], label:[388,568],
   poly:[[176,544],[264,522],[364,536],[468,524],[566,540],[646,560],[632,598],[554,616],[442,618],[320,614],[214,606],[156,578]]},
  {k:"isles", name:"The Salt Isles", sub:"southern archipelago", cap:"Culm", capPt:[766,546], label:[772,516],
   islands:[
     [[732,534],[766,522],[800,536],[794,564],[756,574],[728,558]],
     [[822,554],[854,544],[874,562],[856,582],[822,576]],
     [[688,566],[714,558],[724,578],[696,588]],
     [[776,586],[808,582],[814,602],[782,606]],
     [[884,530],[908,524],[916,542],[892,548]],
     [[728,596],[752,592],[756,608],[730,610]]
   ]}
];
export const ONUM_NATION_LATTICE = (function(){
  /* Deformed continental vertex grid c=0..6, r=0..4 so the 20 states share exact interlocking borders,
     real peninsulas (Westrun Cape, Dunmore Delta, Vlissingen Spit), and Oranje/Havenport Bays. */
  const base = [
    [[268,176],[344,166],[424,158],[502,162],[578,166],[654,160],[732,166]],
    [[258,242],[338,236],[420,232],[498,236],[576,232],[652,228],[728,238]],
    [[244,312],[332,306],[416,304],[496,308],[574,302],[648,304],[716,310]],
    [[252,384],[334,378],[418,376],[494,380],[572,374],[644,376],[726,386]],
    [[272,446],[344,458],[422,442],[496,456],[576,450],[646,436],[708,430]]
  ];
  /* Local geographical coastal & basin tweaks */
  base[2][0] = [226,314]; /* Westrun western cape */
  base[3][0] = [242,388]; /* Westrun southern bay */
  base[4][1] = [346,466]; /* Dunmore southern delta */
  base[4][2] = [424,440]; /* Blackwater estuary */
  base[4][3] = [498,464]; /* Riverbend delta */
  base[2][6] = [704,310]; /* Oranje Bay indentation */
  base[3][6] = [734,392]; /* Vlissingen shipyard spit */
  base[1][6] = [742,236]; /* Nieuw Haarlem headland */
  return base;
})();
export const REALM_GOV = {
  reach:{form:"Synodal republic", d:"A republic of farm towns. The Synod of Elders sits for life and chooses a Stadtholder for nine years; the assemblies of the towns may refuse money but not war.",
    head:"Stadtholder", seat:"the Synod House at Verhoeven's Ford", style:"Slow, devout and exact. A promise made to the Synod is kept for a generation; one made to an ambassador is a courtesy.",
    powers:[["the grain guilds","price the bread, and can close the ports to export in a week"],["the kerk synod","names the Elders; nothing passes without its blessing"],["the frontier garrison command","answers to the Stadtholder on paper and to the weather in practice"]], lean:"closes to anyone who looks like a rival, opens to anyone who buys grain"},
  horn:{form:"League of port cities", d:"Eleven harbours under a Council of Consuls. Each consul is elected by his own harbour's guilds; the Consul-General speaks for the League but cannot bind a harbour that disagrees.",
    head:"Consul-General", seat:"the Council Hall on the quay", style:"Quick, commercial, personal. A deal is made over a table and unmade over the next one.",
    powers:[["the oil houses","own the strait's wells and pay for half the Council's campaigns"],["the fleet admirals","hold the harbour chains; no ship leaves without them"],["the flame priesthood","bless the oil and name the days no ship sails"]], lean:"buys what it needs and sells what it can; hates being asked to choose a side"},
  pale:{form:"Marshal's directorate", d:"A northern state ruled by a Directorate of marshals and the heads of the iron cartels. A Marshal-Regent chairs it. There is a congress of the provinces; it meets when the Directorate is in a good mood.",
    head:"Marshal-Regent", seat:"the Winter Palace of the Directorate", style:"Cold, formal, long memory. Insults are filed. Favours are filed too.",
    powers:[["the iron cartels","fund the army and the Directorate in the same ledger"],["the army staff","decide what the Regent hears"],["the Latin bishops","give the Directorate its legitimacy, and withdraw it by letter"]], lean:"respects strength, fears famine, will bargain for iron and grain but never be seen to"},
  marches:{form:"Confederation of cantons", d:"A loose union of free cantons. A rotating Landammann presides for a year; every canton keeps its own militia, its own customs and its own opinion.",
    head:"Landammann", seat:"the Diet at the Free Bridge", style:"Cautious, legalistic, allergic to occupation. Everything is referred to the cantons.",
    powers:[["the toll houses","own the roads and charge every army that uses them"],["the canton assemblies","can overrule the Landammann by showing up"],["the mercenary contract houses","sell neutrality at a price"]], lean:"wants to be left alone, and will sign anything that keeps it that way in writing"},
  isles:{form:"Island moot", d:"The Isles are governed by a Moot of clan heads, with a Lord Speaker chosen at midsummer. Law is whatever the Moot remembers and the fleet can enforce.",
    head:"High Commissioner", seat:"the Moot Stone above the harbour", style:"Warm, proud and stubborn. They will drink with you and still refuse you.",
    powers:[["the fishing clans","hold the grounds and the votes at the Moot"],["the shipping insurers","decide which hulls are worth sailing"],["the chapel circle","settle disputes the Moot cannot"]], lean:"wants recognition more than money, and will trade money for it"},
  rift:{form:"River commune", d:"A string of river towns under a Council of Reeves. Whoever keeps the river keeps the vote: the ferry-wardens and the dam-keepers decide most things before the Council meets.",
    head:"Chargé d'affaires", seat:"the Reeves' table at the weir", style:"Plain, suspicious, practical. They believe in what they can see from the bank.",
    powers:[["the ferry-wardens","control every crossing and every rumour"],["the dam-keepers","can drown a harvest or save one"],["the self-reliant congregations","trust no creed they did not write"]], lean:"tests every offer for the catch in it; respects those who say what they want plainly"}
};
