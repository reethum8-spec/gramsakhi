export default [
    {
      id: "7202935873", osmType: "node", name: "Sadahalli PHC", type: "Healthcare", className: "facility",
      mappedAs: "Primary Health Centre · healthcare=centre", lat: 13.206189, lon: 77.6458547, color: "#0f9b78", sign: "+",
      positionNote: "Coordinates of the mapped OSM node", language: "Kannada tag: ಪ್ರಾಥಮಿಕ ಆರೋಗ್ಯ ಕೇಂದ್ರ",
      provenance: "OSM tag source=OpenGovernmentData; OSM contributors",
      known: ["Named Sadahalli PHC in OSM", "Primary Health Centre description, postcode 562110 and Devanahalli subdistrict tags", "Kannada description is available", "Mapped point falls inside the published Survey of India village polygon"],
      missing: ["Current operation, staffing and condition", "Ownership and responsible maintenance authority", "On-site location and service verification"]
    },
    {
      id: "1279687976", osmType: "way", name: "Unnamed school footprint", type: "Education", className: "facility",
      mappedAs: "School polygon · amenity=school", lat: 13.1987323, lon: 77.6379193, color: "#3c77c5", sign: "S",
      footprint: [[13.1989802, 77.6377343], [13.1988688, 77.6382011], [13.1984844, 77.6381043], [13.1985958, 77.6376375]],
      positionNote: "Approximate centre calculated from OSM polygon bounds; not a school gate", language: "No Kannada name tag",
      provenance: "OSM way geometry and amenity=school tag; OSM contributors",
      known: ["A school-shaped polygon is mapped as OSM way 1279687976", "Geometry returned by the focused facility query within 1.5 km of PHC", "The complete footprint lies outside the published Survey of India village polygon"],
      missing: ["Official school name, type and administration", "Independent location and identification of GHPS Sadahalli (UDISE 29210312001)", "Entrance, current use, condition and on-site verification"]
    },
    {
      id: "2470878246", osmType: "node", name: "Sadahalli bus stop", type: "Transport", className: "transport",
      mappedAs: "Bus stop · highway=bus_stop", lat: 13.2104032, lon: 77.6465455, color: "#dc9f39", sign: "●",
      positionNote: "Coordinates of the mapped OSM node", language: "Kannada name: ಸದಾಹಳ್ಳಿ",
      provenance: "OSM highway, public_transport, name and name:kn tags; OSM contributors",
      known: ["Named Sadahalli and tagged as a bus stop", "Kannada name and public transport platform tags are available"],
      missing: ["Current route operation and service frequency", "Shelter condition, accessibility and public ownership"]
    },
    {
      id: "2470898534", osmType: "node", name: "Jade Garden bus stop", type: "Transport", className: "transport",
      mappedAs: "Bus stop · highway=bus_stop", lat: 13.2042628, lon: 77.6458748, color: "#dc9f39", sign: "●",
      positionNote: "Coordinates of the mapped OSM node", language: "No Kannada name tag",
      provenance: "OSM highway, public_transport, name and loc_name tags; OSM contributors",
      known: ["Named Jade Garden; local-name tag references Sadahalli", "Mapped as a bus stop and transport platform"],
      missing: ["Current route operation and service frequency", "Shelter condition, accessibility and public ownership"]
    }
  ];
