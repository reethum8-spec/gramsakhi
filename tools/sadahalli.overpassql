/* GramSakhi candidate extraction, NOT a village-boundary inventory.
   A 1.5 km radius around the mapped Sadahalli PHC can include other villages.
   Verify membership and coordinates before publishing any feature as Sadahalli. */
[out:json][timeout:90];
(
  nwr(around:1500,13.20619,77.64585)[highway];
  nwr(around:1500,13.20619,77.64585)[amenity~"^(school|college|kindergarten|hospital|clinic|doctors|drinking_water)$"];
  nwr(around:1500,13.20619,77.64585)[healthcare];
  nwr(around:1500,13.20619,77.64585)[man_made~"^(water_tower|water_well|water_tap|reservoir_covered)$"];
  nwr(around:1500,13.20619,77.64585)[waterway];
);
out geom;
