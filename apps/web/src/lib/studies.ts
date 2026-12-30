/**
 * The package's study drawings with their full records.
 *
 * A study was drawn by an AI and no specialist has reviewed it, so every page
 * that shows one must say so. The records come from the package's
 * `studies.json`; nothing about a study is written here.
 */
import type { Drawing, HorizontalBorderAsset, IconAsset } from "kbach-khmer";
import records from "kbach-khmer/studies.json";
import { algaeBorder } from "kbach-khmer/studies/algae-border";
import { amalaka } from "kbach-khmer/studies/amalaka";
import { angkorWat } from "kbach-khmer/studies/angkor-wat";
import { angkunhFlower } from "kbach-khmer/studies/angkunh-flower";
import { apsaraDancer } from "kbach-khmer/studies/apsara-dancer";
import { arrowheadFlower } from "kbach-khmer/studies/arrowhead-flower";
import { balloonVineFruit } from "kbach-khmer/studies/balloon-vine-fruit";
import { bambooHuskBorder } from "kbach-khmer/studies/bamboo-husk-border";
import { barringtoniaFlower } from "kbach-khmer/studies/barringtonia-flower";
import { baysey } from "kbach-khmer/studies/baysey";
import { bodhiLeaf } from "kbach-khmer/studies/bodhi-leaf";
import { buffaloTeethBorder } from "kbach-khmer/studies/buffalo-teeth-border";
import { candleFlameBorder } from "kbach-khmer/studies/candle-flame-border";
import { caperFlower } from "kbach-khmer/studies/caper-flower";
import { cassiaFlower } from "kbach-khmer/studies/cassia-flower";
import { celestialDancer } from "kbach-khmer/studies/celestial-dancer";
import { chanFlowerBorder } from "kbach-khmer/studies/chan-flower-border";
import { chanLanternBorder } from "kbach-khmer/studies/chan-lantern-border";
import { chapei } from "kbach-khmer/studies/chapei";
import { checkeredBorder } from "kbach-khmer/studies/checkered-border";
import { chickenEggBanana } from "kbach-khmer/studies/chicken-egg-banana";
import { chiliFlower } from "kbach-khmer/studies/chili-flower";
import { cottonFlower } from "kbach-khmer/studies/cotton-flower";
import { crocodileBanner } from "kbach-khmer/studies/crocodile-banner";
import { diamondBorder } from "kbach-khmer/studies/diamond-border";
import { dokChanAngkorBorder } from "kbach-khmer/studies/dok-chan-angkor-border";
import { dotRowBorder } from "kbach-khmer/studies/dot-row-border";
import { elephant } from "kbach-khmer/studies/elephant";
import { elephantTrunkFlower } from "kbach-khmer/studies/elephant-trunk-flower";
import { embroideredScreenBorder } from "kbach-khmer/studies/embroidered-screen-border";
import { entwinedNagaBorder } from "kbach-khmer/studies/entwined-naga-border";
import { fishEggBorder } from "kbach-khmer/studies/fish-egg-border";
import { fishTeethBorder } from "kbach-khmer/studies/fish-teeth-border";
import { fishingBasket } from "kbach-khmer/studies/fishing-basket";
import { fishtailPalm } from "kbach-khmer/studies/fishtail-palm";
import { flowerMound } from "kbach-khmer/studies/flower-mound";
import { gardeniaFlower } from "kbach-khmer/studies/gardenia-flower";
import { garuda } from "kbach-khmer/studies/garuda";
import { giantBarb } from "kbach-khmer/studies/giant-barb";
import { giantIbis } from "kbach-khmer/studies/giant-ibis";
import { gooseTailBorder } from "kbach-khmer/studies/goose-tail-border";
import { guardianLion } from "kbach-khmer/studies/guardian-lion";
import { hangsa } from "kbach-khmer/studies/hangsa";
import { hemBorder } from "kbach-khmer/studies/hem-border";
import { hibiscusFlower } from "kbach-khmer/studies/hibiscus-flower";
import { hollyhockFlower } from "kbach-khmer/studies/hollyhock-flower";
import { jasmineFlower } from "kbach-khmer/studies/jasmine-flower";
import { jasmineNetBorder } from "kbach-khmer/studies/jasmine-net-border";
import { jewelledTiaraBorder } from "kbach-khmer/studies/jewelled-tiara-border";
import { kadambaFlower } from "kbach-khmer/studies/kadamba-flower";
import { kalaFace } from "kbach-khmer/studies/kala-face";
import { kalasa } from "kbach-khmer/studies/kalasa";
import { kapokFlower } from "kbach-khmer/studies/kapok-flower";
import { kbachAngkorBorder } from "kbach-khmer/studies/kbach-angkor-border";
import { knokFlower } from "kbach-khmer/studies/knok-flower";
import { kouprey } from "kbach-khmer/studies/kouprey";
import { krama } from "kbach-khmer/studies/krama";
import { leafCrestedNaga } from "kbach-khmer/studies/leaf-crested-naga";
import { lkhonKholMask } from "kbach-khmer/studies/lkhon-khol-mask";
import { lotusBud } from "kbach-khmer/studies/lotus-bud";
import { lotusPetalBorder } from "kbach-khmer/studies/lotus-petal-border";
import { lotusPetalSide } from "kbach-khmer/studies/lotus-petal-side";
import { luffaFlower } from "kbach-khmer/studies/luffa-flower";
import { makara } from "kbach-khmer/studies/makara";
import { mangosteenFlower } from "kbach-khmer/studies/mangosteen-flower";
import { mirrorFacetBorder } from "kbach-khmer/studies/mirror-facet-border";
import { morningStar } from "kbach-khmer/studies/morning-star";
import { motifStripeBorder } from "kbach-khmer/studies/motif-stripe-border";
import { mulberryFlower } from "kbach-khmer/studies/mulberry-flower";
import { musicalKite } from "kbach-khmer/studies/musical-kite";
import { nagaBackBorder } from "kbach-khmer/studies/naga-back-border";
import { nagaHead } from "kbach-khmer/studies/naga-head";
import { nagaScaleBorder } from "kbach-khmer/studies/naga-scale-border";
import { nilabaddhaMonkey } from "kbach-khmer/studies/nilabaddha-monkey";
import { orangeBlossom } from "kbach-khmer/studies/orange-blossom";
import { oxCart } from "kbach-khmer/studies/ox-cart";
import { passionFlower } from "kbach-khmer/studies/passion-flower";
import { peacockWingBorder } from "kbach-khmer/studies/peacock-wing-border";
import { pepperFlower } from "kbach-khmer/studies/pepper-flower";
import { phniPhleungBorder } from "kbach-khmer/studies/phni-phleung-border";
import { phniStemBorder } from "kbach-khmer/studies/phni-stem-border";
import { phniTesBorder } from "kbach-khmer/studies/phni-tes-border";
import { phniVoaBorder } from "kbach-khmer/studies/phni-voa-border";
import { plainStripeBorder } from "kbach-khmer/studies/plain-stripe-border";
import { pomegranateFlower } from "kbach-khmer/studies/pomegranate-flower";
import { popechChangvaFlower } from "kbach-khmer/studies/popech-changva-flower";
import { popil } from "kbach-khmer/studies/popil";
import { pumpkinFlower } from "kbach-khmer/studies/pumpkin-flower";
import { racingBoat } from "kbach-khmer/studies/racing-boat";
import { rahu } from "kbach-khmer/studies/rahu";
import { romduol } from "kbach-khmer/studies/romduol";
import { romyolFlowerBorder } from "kbach-khmer/studies/romyol-flower-border";
import { roofFinial } from "kbach-khmer/studies/roof-finial";
import { roofSerpentBorder } from "kbach-khmer/studies/roof-serpent-border";
import { roosterEyeBorder } from "kbach-khmer/studies/rooster-eye-border";
import { royalLion } from "kbach-khmer/studies/royal-lion";
import { royalTurtle } from "kbach-khmer/studies/royal-turtle";
import { sacredGoose } from "kbach-khmer/studies/sacred-goose";
import { sarpeusotUmbel } from "kbach-khmer/studies/sarpeusot-umbel";
import { sawTeethBorder } from "kbach-khmer/studies/saw-teeth-border";
import { scatteredMotifBorder } from "kbach-khmer/studies/scattered-motif-border";
import { scatteredStarsBorder } from "kbach-khmer/studies/scattered-stars-border";
import { sedgeBorder } from "kbach-khmer/studies/sedge-border";
import { shoot } from "kbach-khmer/studies/shoot";
import { silkLanternBorder } from "kbach-khmer/studies/silk-lantern-border";
import { snailShellBorder } from "kbach-khmer/studies/snail-shell-border";
import { spider } from "kbach-khmer/studies/spider";
import { stamenBorder } from "kbach-khmer/studies/stamen-border";
import { stupa } from "kbach-khmer/studies/stupa";
import { sugarPalm } from "kbach-khmer/studies/sugar-palm";
import { sugarcaneNodeBorder } from "kbach-khmer/studies/sugarcane-node-border";
import { temple } from "kbach-khmer/studies/temple";
import { thornAppleFlower } from "kbach-khmer/studies/thorn-apple-flower";
import { thornAppleVariant } from "kbach-khmer/studies/thorn-apple-variant";
import { tradingShip } from "kbach-khmer/studies/trading-ship";
import { trident } from "kbach-khmer/studies/trident";
import { triratna } from "kbach-khmer/studies/triratna";
import { tuberoseFlower } from "kbach-khmer/studies/tuberose-flower";
import { turtle } from "kbach-khmer/studies/turtle";
import { umbelliferFlower } from "kbach-khmer/studies/umbellifer-flower";
import { vajra } from "kbach-khmer/studies/vajra";
import { vineFlowerBorder } from "kbach-khmer/studies/vine-flower-border";
import { vineLeafBorder } from "kbach-khmer/studies/vine-leaf-border";
import { voodooLily } from "kbach-khmer/studies/voodoo-lily";
import { waterChestnutFlower } from "kbach-khmer/studies/water-chestnut-flower";
import { waterRippleBorder } from "kbach-khmer/studies/water-ripple-border";
import { wishingTree } from "kbach-khmer/studies/wishing-tree";
import { youngNagaBorder } from "kbach-khmer/studies/young-naga-border";

const DEFINITIONS: readonly (HorizontalBorderAsset | IconAsset)[] = [
  phniTesBorder,
  phniPhleungBorder,
  lotusPetalBorder,
  chanFlowerBorder,
  gooseTailBorder,
  romyolFlowerBorder,
  nagaBackBorder,
  nagaHead,
  garuda,
  bodhiLeaf,
  kbachAngkorBorder,
  phniVoaBorder,
  lotusPetalSide,
  snailShellBorder,
  fishTeethBorder,
  buffaloTeethBorder,
  sawTeethBorder,
  fishEggBorder,
  stamenBorder,
  bambooHuskBorder,
  sugarcaneNodeBorder,
  diamondBorder,
  dokChanAngkorBorder,
  scatteredStarsBorder,
  chanLanternBorder,
  mirrorFacetBorder,
  checkeredBorder,
  jasmineNetBorder,
  waterRippleBorder,
  roosterEyeBorder,
  embroideredScreenBorder,
  jewelledTiaraBorder,
  peacockWingBorder,
  youngNagaBorder,
  sedgeBorder,
  algaeBorder,
  vineFlowerBorder,
  vineLeafBorder,
  phniStemBorder,
  candleFlameBorder,
  silkLanternBorder,
  nagaScaleBorder,
  scatteredMotifBorder,
  hemBorder,
  plainStripeBorder,
  motifStripeBorder,
  dotRowBorder,
  entwinedNagaBorder,
  roofSerpentBorder,
  waterChestnutFlower,
  kapokFlower,
  cassiaFlower,
  barringtoniaFlower,
  pumpkinFlower,
  angkunhFlower,
  fishtailPalm,
  pepperFlower,
  thornAppleFlower,
  thornAppleVariant,
  mulberryFlower,
  kadambaFlower,
  morningStar,
  voodooLily,
  elephantTrunkFlower,
  caperFlower,
  orangeBlossom,
  cottonFlower,
  popechChangvaFlower,
  mangosteenFlower,
  wishingTree,
  passionFlower,
  jasmineFlower,
  hollyhockFlower,
  tuberoseFlower,
  knokFlower,
  sarpeusotUmbel,
  hibiscusFlower,
  arrowheadFlower,
  chiliFlower,
  gardeniaFlower,
  umbelliferFlower,
  luffaFlower,
  balloonVineFruit,
  pomegranateFlower,
  spider,
  turtle,
  elephant,
  hangsa,
  celestialDancer,
  nilabaddhaMonkey,
  royalLion,
  tradingShip,
  stupa,
  flowerMound,
  temple,
  crocodileBanner,
  roofFinial,
  leafCrestedNaga,
  lotusBud,
  shoot,
  amalaka,
  kalasa,
  trident,
  vajra,
  triratna,
  makara,
  kalaFace,
  rahu,
  kouprey,
  giantIbis,
  royalTurtle,
  giantBarb,
  sugarPalm,
  romduol,
  chickenEggBanana,
  angkorWat,
  apsaraDancer,
  chapei,
  lkhonKholMask,
  krama,
  musicalKite,
  racingBoat,
  sacredGoose,
  guardianLion,
  baysey,
  popil,
  oxCart,
  fishingBasket,
];

export type StudyRecord = (typeof records.studies)[number];

export interface Study {
  readonly record: StudyRecord;
  readonly asset: HorizontalBorderAsset | IconAsset;
  readonly drawing: Drawing;
}

export const STUDIES: readonly Study[] = records.studies.map((record) => {
  const asset = DEFINITIONS.find(({ id }) => id === record.id);
  if (!asset) throw new Error(`No study definition for ${record.id}.`);
  return { record, asset, drawing: { ...record.drawing, shapes: asset.shapes } };
});

export interface StudyFamily {
  readonly id: string;
  readonly title: string;
  readonly studies: readonly Study[];
}

/** The studies by family, in the order of the records. */
export const STUDY_FAMILIES: readonly StudyFamily[] = [
  ...new Set(STUDIES.map(({ record }) => record.family)),
].map((title) => ({
  id: title.toLowerCase().replaceAll(" ", "-"),
  title,
  studies: STUDIES.filter(({ record }) => record.family === title),
}));

export function findStudy(id: string): Study | undefined {
  return STUDIES.find(({ record }) => record.id === id);
}

/** How code imports a study from the npm package. */
export type PackageExport = Pick<StudyRecord, "importPath" | "exportName">;

/** The study made from exactly this SVG file, if the package has one. */
export function studyFromSource(sha256: string | undefined): StudyRecord | null {
  return records.studies.find(({ sourceSha256 }) => sourceSha256 === sha256) ?? null;
}

/** The import that draws a piece made from exactly this SVG file, if the package has one. */
export function packageExportFromSource(sha256: string | undefined): PackageExport | null {
  const study = studyFromSource(sha256);
  return study && { importPath: study.importPath, exportName: study.exportName };
}
