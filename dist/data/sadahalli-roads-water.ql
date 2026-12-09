[out:json][timeout:30];
(
  way["highway"~"^(primary|secondary|tertiary|unclassified|residential|living_street)$"](13.1992,77.6225,13.2193,77.6577);
  nwr["man_made"~"^(water_tower|water_well|reservoir_covered|water_works)$"](13.1992,77.6225,13.2193,77.6577);
  nwr["amenity"="drinking_water"](13.1992,77.6225,13.2193,77.6577);
  nwr["amenity"="school"](13.1992,77.6225,13.2193,77.6577);
  nwr["amenity"~"^(clinic|doctors|hospital)$"](13.1992,77.6225,13.2193,77.6577);
  nwr["healthcare"](13.1992,77.6225,13.2193,77.6577);
);
out meta geom;
