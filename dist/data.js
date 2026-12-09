"use strict";

const categories = {
  road: { label: "Roads", singular: "Road", color: "#8a572c", tint: "#f6eee3", icon: "road" },
  water: { label: "Water facilities", singular: "Water facility", color: "#236f9f", tint: "#e6f2fa", icon: "drop" },
  school: { label: "Schools", singular: "School", color: "#6750a0", tint: "#efeafa", icon: "school" },
  health: { label: "Healthcare", singular: "Healthcare facility", color: "#a93f55", tint: "#fae9ee", icon: "health" },
};

const dataset = { name: "GramSakhi sample dataset", version: "1.0" };
const panchayats = [
  { id: "DEMO-GP-01", name: "Honnemara Gram Panchayat", shortName: "Honnemara GP", villages: ["DEMO-V-01", "DEMO-V-02"], map: 0 },
  { id: "DEMO-GP-02", name: "Devavana Gram Panchayat", shortName: "Devavana GP", villages: ["DEMO-V-03", "DEMO-V-04"], map: 1 },
];

const villages = [
  { id: "DEMO-V-01", name: "Honnemara", boundary: [[63,190],[139,100],[307,69],[446,120],[477,228],[442,310],[481,393],[416,480],[269,497],[113,437],[58,334]], label: [258,249], center: [267,282] },
  { id: "DEMO-V-02", name: "Neeragudi", boundary: [[446,120],[591,78],[770,97],[885,176],[914,292],[857,421],[714,491],[538,463],[481,393],[442,310],[477,228]], label: [690,276], center: [684,283] },
  { id: "DEMO-V-03", name: "Devavana", boundary: [[50,177],[179,111],[334,66],[469,110],[492,208],[429,319],[465,422],[372,483],[170,461],[73,390]], label: [276,260], center: [267,279] },
  { id: "DEMO-V-04", name: "Mallithota", boundary: [[469,110],[617,62],[808,103],[906,178],[888,355],[805,464],[660,497],[535,461],[465,422],[429,319],[492,208]], label: [680,301], center: [687,279] },
];

// Each tuple contains the record ID, category, village, name, type, marker position,
// sample condition, sample inspection date, and optional road line.
const records = [
  ["RD-01","road",0,"Honnemara Main Road","Paved road",[215,295],"Serviceable","2025-09-12",[[67,336],[140,325],[215,295],[296,294],[372,309],[450,298]]],
  ["WT-01","water",0,"Central Borewell","Borewell",[158,195],"Serviceable","2025-09-14"],
  ["SC-01","school",0,"Honnemara Primary School","Primary school",[321,195],"Serviceable","2025-09-12"],
  ["HC-01","health",0,"Honnemara Health Sub-centre","Health sub-centre",[354,348],"Needs maintenance","2025-09-13"],
  ["RD-02","road",1,"Neeragudi Tank Road","Gravel road",[670,390],"Needs maintenance",null,[[457,303],[544,343],[606,374],[670,390],[776,420],[843,428]]],
  ["WT-02","water",1,"Neeragudi Village Tank","Village tank",[780,178],"Needs maintenance","2025-09-17"],
  ["SC-02","school",1,"Neeragudi Primary School","Primary school",[635,221],"Serviceable","2025-09-15"],
  ["WT-03","water",0,"South Hand Pump","Hand pump",[244,403],null,null],
  ["RD-03","road",0,"Market Link Road","Paved road",[397,157],"Serviceable","2025-09-13",[[296,294],[330,242],[368,205],[397,157],[433,111]]],
  ["SC-03","school",1,"Neeragudi Learning Centre","Early childhood centre",[787,328],null,"2025-09-16"],
  ["HC-02","health",0,"Weekly Outreach Point","Outreach site",[117,363],"Serviceable",null],
  ["WT-04","water",1,"East Overhead Tank","Overhead tank",[551,310],"Serviceable","2025-09-16"],
  ["RD-04","road",1,"East Farm Access","Earthen road",[817,256],"Needs maintenance","2025-09-18",[[872,134],[841,194],[817,256],[802,291],[780,329],[776,420]]],
  ["RD-05","road",2,"Devavana Approach Road","Paved road",[230,310],"Serviceable","2025-09-17",[[44,363],[138,344],[230,310],[309,300],[372,308],[449,303]]],
  ["WT-05","water",2,"North Community Tap","Public tap",[220,168],null,"2025-09-13"],
  ["SC-04","school",2,"Devavana Higher Primary","Higher primary school",[345,211],"Serviceable","2025-09-14"],
  ["HC-03","health",3,"Mallithota Health Post","Health sub-centre",[615,345],"Needs maintenance",null],
  ["WT-06","water",3,"Mallithota Storage Tank","Overhead tank",[740,218],"Serviceable","2025-09-15"],
  ["RD-06","road",3,"Canal Service Road","Gravel road",[720,401],null,null,[[449,303],[552,326],[614,377],[720,401],[798,413],[874,394]]],
  ["SC-05","school",3,"Mallithota Primary School","Primary school",[578,216],"Serviceable","2025-09-16"],
  ["WT-07","water",2,"Devavana Open Well","Open well",[145,381],"Needs maintenance","2025-09-16"],
  ["RD-07","road",2,"South Orchard Lane","Earthen road",[353,409],"Needs maintenance","2025-09-18",[[309,300],[323,356],[353,409],[393,474]]],
  ["HC-04","health",3,"Mallithota Outreach Point","Outreach site",[803,333],"Serviceable","2025-09-13"],
  ["SC-06","school",2,"Devavana Learning Centre","Early childhood centre",[128,233],"Serviceable","2025-09-18"],
];

const assets = records.map(([recordId, category, villageIndex, name, type, position, condition, inspection, line]) => ({
  id: "DEMO-" + recordId,
  category,
  village: villages[villageIndex].id,
  name,
  type,
  position,
  condition,
  inspection,
  line,
  source: dataset.name,
}));

const mapScenes = [
  {
    water: [[718,85],[777,94],[801,114],[795,136],[815,162],[793,192],[751,187],[726,168],[704,166],[700,140]],
    inlet: [[951,40],[867,69],[816,89],[786,113]],
    stream: [[738,177],[715,211],[695,218],[674,241],[655,254],[617,263],[592,286],[588,319],[556,350],[526,380],[501,430],[462,496],[429,576]],
    waterLabel: [760,134,"Neeragudi Tank"],
    lanes: [
      [[-10,352],[81,332],[162,308],[236,284],[293,287],[374,308],[450,301],[552,333],[619,376],[728,405],[824,426],[972,418]],
      [[202,-10],[184,106],[191,161],[210,208],[207,266],[190,302],[174,392],[147,523],[155,585]],
      [[485,-10],[444,79],[412,135],[366,207],[333,243],[296,292],[322,377],[365,456],[337,578]],
      [[970,126],[893,155],[841,206],[811,268],[778,321],[773,429],[791,577]],
      [[266,499],[278,445],[253,402],[200,378],[153,373],[64,398],[-20,460]],
      [[933,331],[853,318],[777,323],[737,308],[691,293],[630,272],[578,280],[550,334]],
    ],
  },
  {
    water: [[532,133],[553,104],[599,102],[635,120],[642,148],[620,178],[578,183],[551,167]],
    inlet: [[637,-15],[633,44],[594,78],[581,118]],
    stream: [[596,169],[602,224],[629,259],[630,294],[683,338],[692,376],[747,425],[766,482],[793,582]],
    waterLabel: [589,143,"Devavana Reservoir"],
    lanes: [
      [[-20,381],[80,355],[154,339],[229,309],[310,299],[374,307],[449,301],[552,326],[614,377],[720,401],[798,413],[874,393],[998,366]],
      [[153,-20],[154,103],[174,184],[192,238],[201,284],[165,346],[145,384],[116,583]],
      [[437,34],[405,126],[371,173],[291,242],[256,281],[234,308],[285,398],[343,480],[371,568]],
      [[952,71],[859,125],[829,197],[801,243],[793,307],[807,345],[798,413],[850,488],[869,581]],
      [[500,154],[473,220],[389,283],[357,369],[354,413],[389,474],[407,579]],
      [[415,339],[486,383],[556,367],[615,342],[664,310],[715,308],[794,307],[961,305]],
    ],
  },
];
