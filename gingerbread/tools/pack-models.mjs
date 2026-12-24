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
  brass_pan_01: [512, 1600], brass_pot_01: [512, 1600], pot_enamel_01: [512, 2200, undefined, .01], wooden_bowl_01: [512, 1400, undefined, .01], wooden_spoon: [256, 700, undefined, .01], metal_jug: [512, 1600],
  wicker_basket_01: [512, 4500, undefined, .02], food_apple_01: [256, 600, undefined, .02], lemon: [256, 500, undefined, .02], ceramic_vase_01: [512, 1200],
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
