// Build the TTS batches (ids in order + text) from the live sign data.
import fs from "node:fs";
import path from "node:path";
const root = process.argv[2];
const out = process.argv[3];
const dir = path.join(root, "content", "signs");
const raws = Object.fromEntries(fs.readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => {
  const r = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
  return [r.id, r];
}));
const CONS = [["ka","க"],["nga","ங"],["cha","ச"],["nya","ஞ"],["tta","ட"],["nna","ண"],["tha","த"],["na","ந"],["pa","ப"],["ma","ம"],["ya","ய"],["ra","ர"],["la","ல"],["va","வ"],["zha","ழ"],["lla","ள"],["rra","ற"],["nna2","ன"]];
const GR = [["ja","ஜ"],["sha","ஷ"],["sa","ஸ"],["ha","ஹ"],["ksha","க்ஷ"]];
const signs = Object.values(raws).filter((r) => !r.letters && !r.generate).sort((a, b) => a.order - b.order);
const items = []; // {id, file, say}
for (const s of signs) for (const [cid, g] of CONS) items.push({ id: `${cid}_${s.id}`, file: s.id, say: g + s.sign });
for (const l of raws.grantha.letters) items.push({ id: `${l.id}_grantha`, file: "grantha", say: l.glyph });
for (const s of signs) for (const [gid, g] of GR) items.push({ id: `${gid}${s.order}_granthasigns`, file: "granthasigns", say: g + s.sign });
const NUMWORD = { n0: "பூஜ்ஜியம்", n1: "ஒன்று", n2: "இரண்டு", n3: "மூன்று", n4: "நான்கு", n5: "ஐந்து", n6: "ஆறு", n7: "ஏழு", n8: "எட்டு", n9: "ஒன்பது", n10: "பத்து", n100: "நூறு", n1000: "ஆயிரம்" };
for (const l of raws.numbers.letters) items.push({ id: `${l.id}_numbers`, file: "numbers", say: NUMWORD[l.id] });
const size = 75;
const batches = [];
for (let i = 0; i < items.length; i += size) {
  const part = items.slice(i, i + size);
  batches.push({ items: part, text: part.map((x) => x.say + ".").join(" ... ") });
}
fs.writeFileSync(out, JSON.stringify(batches, null, 1));
console.log(items.length, "items in", batches.length, "batches");
for (const b of batches) console.log("---\n" + b.text);
