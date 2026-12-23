// Packs the Poly Haven models (CC0) into one small file for the headset.
// Usage: node pack-models.mjs <folder with <name>/<name>.gltf> <out.glb>
// Needs: @gltf-transform/core, /functions, /extensions, meshoptimizer, sharp
import { NodeIO, Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { mergeDocuments, unpartition, weld, simplify, prune, dedup, quantize, flatten, join } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
const [, , dir, outFile] = process.argv;
const P = { // name: [texture size, triangles to aim for, nodes to keep, simplify error]
  alarm_clock_01: [512, 6000], book_encyclopedia_set_01: [512, 9000, /book0\d/, .03], carved_wooden_elephant: [1024, 3000], garden_gnome: [1024, 8000], hand_plane_no4: [512, 5000],
  horse_statue_01: [512, 9000], mantel_clock_01: [1024, 9000], rubber_duck_toy: [512, 4300], round_spectacles: [256, 4000], vintage_hand_drill: [512, 5000], vintage_oil_lamp: [1024, 7300],
  wooden_bookshelf_worn: [1024, 5000], wooden_candlestick: [512, 4000], wooden_hammer_01: [512, 3600], flathead_screwdriver: [512, 2300], brass_vase_04: [512, 2700], tea_set_01: [512, 9000, /teapot/],
  chess_set: [1024, 9000, /king_white|knight_white_01|pawn_white_01|rook_white_01|queen_black|knight_black_01/],
};
await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS), out = new Document(); let total = 0;
for (const [name, [size, tris, keep, error = .004]] of Object.entries(P)) {
  const d = await io.read(`${dir}/${name}/${name}.gltf`), root = d.getRoot();
  for (const n of root.listNodes()) if (n.getMesh() && keep && !keep.test(n.getName())) n.dispose();
  for (const m of root.listMeshes()) for (const p of m.listPrimitives()) { const mt = p.getMaterial(); if (mt && (mt.getAlphaMode() === 'BLEND' || mt.getExtension('KHR_materials_transmission') || /glass|lens/i.test(mt.getName()))) { console.log('  drop', name, mt.getName()); p.dispose(); } }
  for (const mt of root.listMaterials()) { // colour with the ambient occlusion baked in; the scene lights are simple
    const t = mt.getBaseColorTexture(), o = mt.getMetallicRoughnessTexture();
    if (t && t.getImage() && !t.getExtras().done) {
      let img = sharp(await sharp(t.getImage()).resize(size, size).removeAlpha().toBuffer());
      if (o) { const ao = await sharp(await sharp(o.getImage()).resize(size, size).removeAlpha().extractChannel(0).toColourspace('b-w').toBuffer()).toColourspace('srgb').png().toBuffer(); img = img.composite([{ input: ao, blend: 'multiply' }]); }
      t.setImage(await img.webp({ quality: 82 }).toBuffer()).setMimeType('image/webp').setExtras({ done: 1 });
    }
    mt.setNormalTexture(null).setOcclusionTexture(null).setMetallicRoughnessTexture(null).setEmissiveTexture(null);
  }
  for (const m of root.listMeshes()) for (const p of m.listPrimitives()) for (const s of p.listSemantics()) if (!/POSITION|NORMAL|TEXCOORD_0/.test(s)) p.setAttribute(s, null);
  const count = () => root.listMeshes().reduce((a, m) => a + m.listPrimitives().reduce((b, p) => b + p.getIndices().getCount() / 3, 0), 0);
  await d.transform(prune(), dedup(), ...(keep ? [] : [flatten(), join({ keepNamed: /clock/.test(name) })]), weld());
  const n = count(); if (n > tris) await d.transform(simplify({ simplifier: MeshoptSimplifier, ratio: tris / n, error }));
  console.log(name, n, '->', count()); total += count();
  const scene = root.listScenes()[0], g = d.createNode(name); for (const c of scene.listChildren()) { scene.removeChild(c); g.addChild(c); } scene.addChild(g);
  mergeDocuments(out, d);
}
const r = out.getRoot(), main = r.listScenes()[0]; for (const s of r.listScenes().slice(1)) { for (const c of s.listChildren()) main.addChild(c); s.dispose(); }
out.createExtension(ALL_EXTENSIONS.find(e => e.EXTENSION_NAME === 'EXT_texture_webp')).setRequired(true);
await out.transform(prune(), dedup(), quantize({ quantizePosition: 14, quantizeTexcoord: 14 }), unpartition());
await io.write(outFile, out); console.log('triangles', total);
