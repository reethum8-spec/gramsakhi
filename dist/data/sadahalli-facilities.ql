/* GramSakhi Sadahalli pilot · reproducible OSM facility query
   Study area: 1.5 km around mapped Sadahalli PHC
   Latitude 13.20619, longitude 77.64585
   This radius is NOT an official Sadahalli village boundary.
   Retrieved 2026-11-26 21:39 UTC. © OpenStreetMap contributors, ODbL. */
[out:json][timeout:90];
(
  nwr(around:1500,13.20619,77.64585)[amenity~"^(school|college|kindergarten|hospital|clinic|doctors|drinking_water)$"];
  nwr(around:1500,13.20619,77.64585)[healthcare];
  nwr(around:1500,13.20619,77.64585)[man_made~"^(water_tower|water_well|water_tap|reservoir_covered)$"];
);
out geom;
