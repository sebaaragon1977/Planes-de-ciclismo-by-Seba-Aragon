// Candidate roads only; inspect connectivity and one-way tags before assembling loop.
// Data © OpenStreetMap contributors, ODbL: https://www.openstreetmap.org/copyright
[out:json][timeout:60];
way["highway"]["name"~"^(East Drive|West Drive|Center Drive|Park Drive|East Park Drive|West Park Drive|South Drive|North Drive)$",i](40.764,-73.985,40.801,-73.949);
out body geom;
