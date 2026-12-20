import {
  ARENA_MARGIN_BOTTOM,
  ARENA_MARGIN_TOP,
  ARENA_MARGIN_X,
  BulletElement,
  GAME_HEIGHT,
  GAME_WIDTH,
} from './types';
import {
  drawDitheredCircle,
  drawPixelCircle,
  drawPixelLine,
  drawPixelPolygon,
} from './pixelDraw';

export type Palette = Record<string, string>;

function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function bakeMatrix(rows: string[], palette: Palette, whiteFlash = false): HTMLCanvasElement {
  const h = rows.length;
  const w = rows[0]?.length ?? 1;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d')!;
  for (let y = 0; y < h; y++) {
    const row = rows[y];
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch === '.' || ch === ' ') continue;
      const color = palette[ch];
      if (!color) continue;
      ctx.fillStyle = whiteFlash ? '#f8fafc' : color;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  return c;
}

// ============================================================
// PLAYER SPRITES (16x16)
// ============================================================
const PLAYER_PALETTE: Palette = {
  O: '#070b14', // dark outline
  C: '#0891b2', // deep cyan cloak
  c: '#22d3ee', // bright cyan highlight
  s: '#0e7490', // cloak shadow
  W: '#e0f2fe', // silver trim / visor
  H: '#164e63', // hood shadow
  B: '#334155', // boots/belt
  G: '#67e8f9', // arcane core
};

const PLAYER_FRAME_0 = [
  '.....OOOOOO.....',
  '....OHCCCCCO....',
  '...OHCCccCCCO...',
  '...OHCWWWWCHO...',
  '...OHCOGGOCBO...',
  '....OCCCCCCCO...',
  '...OCCCCCCCCcO..',
  '..OsCCCCCCCCcO..',
  '..OsCBBBBBBCcO..',
  '..OsCCCCCCCCcO..',
  '...OsCCCCCCsO...',
  '...OsCCssCCsO...',
  '....OBB..BBO....',
  '....OBO..OBO....',
  '....OOO..OOO....',
  '................',
];

const PLAYER_FRAME_1 = [
  '.....OOOOOO.....',
  '....OHCCCCCO....',
  '...OHCCccCCCO...',
  '...OHCWWWWCHO...',
  '...OHCOWGOCBO...',
  '....OCCCCCCCO...',
  '...OCCCCCCCCcO..',
  '..OsCCCCCCCCcO..',
  '..OsCBBBBBBCcO..',
  '..OsCCCCCCCCcO..',
  '..OOsCCCCCCsO...',
  '..OsCCCssCCsO...',
  '....OBB..BBO....',
  '....OBO..OBO....',
  '....OOO..OOO....',
  '................',
];

const PLAYER_FRAME_2 = [
  '................',
  '.....OOOOOO.....',
  '....OHCCCCCO....',
  '...OHCCccCCCO...',
  '...OHCWWWWCHO...',
  '...OHCOWWOCBO...',
  '....OCCCCCCCO...',
  '..OOCCCCCCCCcO..',
  '..OsCCCCCCCCcO..',
  '..OsCBBBBBBCcO..',
  '..OsCCCCCCCCcO..',
  '..OsCCCssCCCsO..',
  '...OBBO..OBBO...',
  '....OBO..OBO....',
  '....OOO..OOO....',
  '................',
];

const PLAYER_FRAME_3 = [
  '.....OOOOOO.....',
  '....OHCCCCCO....',
  '...OHCCccCCCO...',
  '...OHCWWWWCHO...',
  '...OHCOGWOCBO...',
  '....OCCCCCCCO...',
  '...OCCCCCCCCcO..',
  '..OsCCCCCCCCcO..',
  '..OsCBBBBBBCcO..',
  '..OsCCCCCCCCcO..',
  '...OsCCCCCCsOO..',
  '...OsCCssCCCsO..',
  '....OBB..BBO....',
  '....OBO..OBO....',
  '....OOO..OOO....',
  '................',
];

const PLAYER_WALK_0 = [
  '.....OOOOOO.....',
  '....OHCCCCCO....',
  '...OHCCccCCCO...',
  '...OHCWWWWCHO...',
  '...OHCOGGOCBO...',
  '....OCCCCCCCO...',
  '...OCCCCCCCCcO..',
  '..OsCCCCCCCCcO..',
  '..OsCBBBBBBCcO..',
  '..OsCCCCCCCCcO..',
  '...OsCCCCCCsO...',
  '...OsCCssCCsO...',
  '....OBB..BBO....',
  '....OOO..OBO....',
  '.........OOO....',
  '................',
];

const PLAYER_WALK_1 = [
  '................',
  '.....OOOOOO.....',
  '....OHCCCCCO....',
  '...OHCCccCCCO...',
  '...OHCWWWWCHO...',
  '...OHCOGGOCBO...',
  '....OCCCCCCCO...',
  '...OCCCCCCCCcO..',
  '..OsCCCCCCCCcO..',
  '..OsCBBBBBBCcO..',
  '..OsCCCCCCCCcO..',
  '...OsCCCCCCsO...',
  '...OsCCssCCsO...',
  '....OBB..BBO....',
  '....OBO..OOO....',
  '....OOO.........',
];

const PLAYER_CAST_0 = [
  '.....OOOOOO.....',
  '....OHCCCCCO....',
  '...OHCCccCCCO...',
  '...OHCWWWWCHO...',
  '...OHCOWWOCBO...',
  '....OCCCCCCCO...',
  '...OCCCCCCCCcOO.',
  '..OsCCCCCCCCcGWO',
  '..OsCBBBBBBCcOO.',
  '..OsCCCCCCCCcO..',
  '...OsCCCCCCsO...',
  '...OsCCssCCsO...',
  '....OBB..BBO....',
  '....OBO..OBO....',
  '....OOO..OOO....',
  '................',
];

const PLAYER_CAST_1 = [
  '.....OOOOOO.....',
  '....OHCCCCCO....',
  '...OHCCccCCCO...',
  '...OHCWWWWCHO...',
  '...OHCOGGOCBO...',
  '....OCCCCCCCO...',
  '...OCCCCCCCCcO..',
  '..OsCCCCCCCCcGO.',
  '..OsCBBBBBBCcO..',
  '..OsCCCCCCCCcO..',
  '...OsCCCCCCsO...',
  '...OsCCssCCsO...',
  '....OBB..BBO....',
  '....OBO..OBO....',
  '....OOO..OOO....',
  '................',
];

const PLAYER_REFLECT_0 = [
  '.....OOOOOO.....',
  '....OccWWccO....',
  '...OcCCCCCCcO...',
  '...OcCWWWWCcO...',
  '...OcCOWWOCcO...',
  '..OOccccccccOO..',
  '.OWcCCCCCCCCcWO.',
  'OWcCCCCCCCCCCcWO',
  '.OWcCBBBBBBcCWO.',
  '..OOsCCCCCCsOO..',
  '...OOsCCCCsOO...',
  '....OsCssCsO....',
  '....OBB..BBO....',
  '....OBO..OBO....',
  '....OOO..OOO....',
  '................',
];

const PLAYER_REFLECT_1 = [
  '.....OOOOOO.....',
  '....OCCCCCCCO...',
  '...OcCWccWCcO...',
  '...OcCCCCCCcO...',
  '...OcCOGGOCcO...',
  '..OOcCCCCCCcOO..',
  '.OcWCCCCCCCCWcO.',
  'OcWCCWWWWWWCCWcO',
  '.OcWCBBBBBBcWcO.',
  '..OOsCCCCCCsOO..',
  '...OOsCCCCsOO...',
  '....OsCssCsO....',
  '....OBB..BBO....',
  '....OBO..OBO....',
  '....OOO..OOO....',
  '................',
];

const PLAYER_DASH_0 = [
  '................',
  '......OOOOOO....',
  '.....OcccccCO...',
  '....OcWWWWccCO..',
  '....OcOGGOccCO..',
  '...OccccccccCO..',
  '..OccCCBBBBCCO..',
  '.OcccCCCCCCsO...',
  '..OsssCCCCsO....',
  '...OssssssO.....',
  '....OOOOOO......',
  '................',
  '................',
  '................',
  '................',
  '................',
];

const PLAYER_DASH_1 = [
  '................',
  '................',
  '......OOOOOO....',
  '.....OcccccCO...',
  '....OcWWWWccCO..',
  '...OccOWWOccCO..',
  '..OccCCBBBBCCO..',
  'OOcccCCCCCCsO...',
  '.OOsssCCCCsO....',
  '...OssssssO.....',
  '....OOOOOO......',
  '................',
  '................',
  '................',
  '................',
  '................',
];

// ============================================================
// BOSS 1: ASHEN WARDEN (28x28)
// ============================================================
const WARDEN_PALETTE: Palette = {
  O: '#09070a', // outline
  A: '#3f3f46', // dark steel armor
  a: '#71717a', // armor highlight
  d: '#27272a', // armor shadow
  B: '#52525b', // belt trim
  R: '#dc2626', // crimson cape / fire core
  r: '#7f1d1d', // dark crimson
  F: '#f97316', // flame orange
  Y: '#fde047', // bright ember yellow
  W: '#fef08a', // white-hot sword core
};

const WARDEN_ROWS = [
  '........OO........OO........',
  '.......OaaO......OaaO.......',
  '......OaAAO.OOOO.OAAaO......',
  '......OAAAOaAAAAaOAAAO......',
  '.......OAAOAAAAAAOAAO.......',
  '.......OAAdOOOOOOdAAO.......',
  '.......OAdOFYYYYFOdAO.......',
  '........OAdOOOOOOdAO........',
  '.....OOOOOAAAAAAAAOOOOO.....',
  '....OaAAAaAAAAAAAAaAAAaO....',
  '...OAAdAAdAAARRRAAdAAdAAO...',
  '..OrAAOAAdAAFRRFAAdAAOAAaO..',
  '..OrrO.OAdAAFRRFAAdAO.OaaO..',
  '.OrrO..OAAdAARRAAdAAO..OAO..',
  '.OrO...OAAdAAAAAAdAAO..OFO..',
  'OrO....OAdABBBBBBdAdO..OFYO.',
  'OO....OrrAAdAAAAdAArrO.OFWO.',
  '......OrrOAAdAAdAAOrrO.OFYO.',
  '.....OrrO.OAAddAAO.OrrOOFYO.',
  '.....OrO..OAdOOdAO..OrOOFRO.',
  '.....OO...OAdOOdAO...OOOFRO.',
  '..........OAdOOdAO.....OFRO.',
  '..........OAAOOAAO.....OFO..',
  '..........OaaOOaaO.....OFO..',
  '..........OAAOOAAO.....ORO..',
  '..........OOO..OOO......OO..',
  '............................',
  '............................',
];

const WARDEN_IDLE_1 = [
  '........OO........OO........',
  '.......OaaO......OaaO.......',
  '......OaAAO.OOOO.OAAaO......',
  '......OAAAOaAAAAaOAAAO......',
  '.......OAAOAAAAAAOAAO.......',
  '.......OAAdOOOOOOdAAO.......',
  '.......OAdORWYYWROdAO.......',
  '........OAdOOOOOOdAO........',
  '.....OOOOOAAAAAAAAOOOOO.....',
  '....OaAAAaAAAAAAAAaAAAaO....',
  '...OAAdAAdAAARRRAAdAAdAAO...',
  '..OrAAOAAdAAFRRFAAdAAOAAaO..',
  '.OrrO..OAdAAFRRFAAdAO..OaaO.',
  'OrrO...OAAdAARRAAdAAO..OFO..',
  'OrO....OAAdAAAAAAdAAO..OFYO.',
  'OO.....OAdABBBBBBdAdO..OFWO.',
  '......OrrAAdAAAAdAArrO.OFWO.',
  '.....OrrO.AAdAAdAA.OrrOOFYO.',
  '....OrrO..OAAddAAO..OrOOFRO.',
  '....OrO...OAdOOdAO...OOOFRO.',
  '....OO....OAdOOdAO.....OFRO.',
  '..........OAdOOdAO.....OFRO.',
  '..........OAAOOAAO.....OFO..',
  '..........OaaOOaaO.....ORO..',
  '..........OAAOOAAO......OO..',
  '..........OOO..OOO..........',
  '............................',
  '............................',
];

const WARDEN_IDLE_2 = [
  '............................',
  '........OO........OO........',
  '.......OaaO......OaaO.......',
  '......OaAAO.OOOO.OAAaO......',
  '......OAAAOaAAAAaOAAAO......',
  '.......OAAOAAAAAAOAAO.......',
  '.......OAAdOOOOOOdAAO.......',
  '.......OAdOWWWWWWOdAO.......',
  '........OAdOOOOOOdAO........',
  '.....OOOOOAAAAAAAAOOOOO.....',
  '....OaAAAaAAAAAAAAaAAAaO....',
  '...OAAdAAdAAFRRFAAdAAdAAO...',
  '..OrAAOAAdAAFRRFAAdAAOAAaO..',
  '..OrrO.OAdAARRAAdAAO..OaaO..',
  '..OrO..OAAdAAAAAAdAAO..OFO..',
  '..OO...OAdABBBBBBdAdO..OFWO.',
  '......OrrAAdAAAAdAArrO.OFYO.',
  '......OrrOAAdAAdAAOrrO.OFYO.',
  '.....OrrO.OAAddAAO.OrrOOFRO.',
  '.....OrO..OAdOOdAO..OrOOFRO.',
  '.....OO...OAdOOdAO...OOOFRO.',
  '..........OAdOOdAO.....OFO..',
  '..........OAAOOAAO.....OFO..',
  '..........OaaOOaaO.....ORO..',
  '..........OAAOOAAO......OO..',
  '..........OOO..OOO..........',
  '............................',
  '............................',
];

const WARDEN_IDLE_3 = [
  '........OO........OO........',
  '.......OaaO......OaaO.......',
  '......OaAAO.OOOO.OAAaO......',
  '......OAAAOaAAAAaOAAAO......',
  '.......OAAOAAAAAAOAAO.......',
  '.......OAAdOOOOOOdAAO.......',
  '.......OAdORWYYWROdAO.......',
  '........OAdOOOOOOdAO........',
  '.....OOOOOAAAAAAAAOOOOO.....',
  '....OaAAAaAAAAAAAAaAAAaO....',
  '...OAAdAAdAAARRRAAdAAdAAO...',
  '..OrAAOAAdAAFRRFAAdAAOAAaO..',
  '..OrrO.OAdAAFRRFAAdAO.OaaO..',
  '..OrrO.OAAdAARRAAdAAO..OAO..',
  '...OrO.OAAdAAAAAAdAAO..OFO..',
  '...OO..OAdABBBBBBdAdO..OFYO.',
  '......OrrAAdAAAAdAArrO.OFYO.',
  '.....OrrO.OAdAAdAO.OrrOOFWO.',
  '.....OrO..OAAddAAO..OrOOFYO.',
  '.....OO...OAdOOdAO...OOOFRO.',
  '..........OAdOOdAO.....OFRO.',
  '..........OAdOOdAO.....OFO..',
  '..........OAAOOAAO.....OFO..',
  '..........OaaOOaaO.....ORO..',
  '..........OAAOOAAO......OO..',
  '..........OOO..OOO..........',
  '............................',
  '............................',
];

const WARDEN_WINDUP_0 = [
  '.....................OO.....',
  '........OO........OOOFWO....',
  '.......OaaO......OaaOFYO....',
  '......OaAAO.OOOO.OAAOFRO....',
  '......OAAAOaAAAAaOAAOFRO....',
  '.......OAAOAAAAAAOAAOFO.....',
  '.......OAAdOOOOOOdAAOO......',
  '.......OAdOWWWWWWOdAO.......',
  '........OAdOOOOOOdAO........',
  '.....OOOOOAAAAAAAAOOOO......',
  '....OaAAAaAAAAAAAAaAAaO.....',
  '...OAAdAAdAAFRRFAAdAAO......',
  '..OrAAOAAdAAFRRFAAdAO.......',
  '.OrrO..OAdAARRAAdAAO........',
  'OrrO...OAAdAAAAAAdAAO.......',
  'OrO....OAdABBBBBBdAdO.......',
  'OO....OrrAAdAAAAdAArrO......',
  '......OrrOAAdAAdAAOrrO......',
  '.....OrrO.OAAddAAO.OrrO.....',
  '.....OrO..OAdOOdAO..OrO.....',
  '.....OO...OAdOOdAO...OO.....',
  '..........OAdOOdAO..........',
  '..........OAAOOAAO..........',
  '..........OaaOOaaO..........',
  '..........OAAOOAAO..........',
  '..........OOO..OOO..........',
  '............................',
  '............................',
];

const WARDEN_WINDUP_1 = [
  '...................OOO......',
  '........OO........OWYYO.....',
  '.......OaaO......OaaWYO.....',
  '......OaAAO.OOOO.OAAFYO.....',
  '......OAAAOaAAAAaOAAFRO.....',
  '.......OAAOAAAAAAOAAFRO.....',
  '.......OAAdOOOOOOdAAOFO.....',
  '.......OAdOWYYYYWOdAO.......',
  '........OAdOOOOOOdAO........',
  '.....OOOOOAAAAAAAAOOOO......',
  '....OaAAAaAAAAAAAAaAAaO.....',
  '...OAAdAAdAAYWWYAAdAAO......',
  '..OrAAOAAdAAFRRFAAdAO.......',
  '.OrrO..OAdAARRAAdAAO........',
  'OrrO...OAAdAAAAAAdAAO.......',
  'OrO....OAdABBBBBBdAdO.......',
  'OO....OrrAAdAAAAdAArrO......',
  '......OrrOAAdAAdAAOrrO......',
  '.....OrrO.OAAddAAO.OrrO.....',
  '.....OrO..OAdOOdAO..OrO.....',
  '.....OO...OAdOOdAO...OO.....',
  '..........OAdOOdAO..........',
  '..........OAAOOAAO..........',
  '..........OaaOOaaO..........',
  '..........OAAOOAAO..........',
  '..........OOO..OOO..........',
  '............................',
  '............................',
];

const WARDEN_ATTACK_0 = [
  '......................OO....',
  '........OO........OO.OFWO...',
  '.......OaaO......OaaOOFYO...',
  '......OaAAO.OOOO.OAAaOFRO...',
  '......OAAAOaAAAAaOAAAOFRO...',
  '.......OAAOAAAAAAOAAOOFRO...',
  '.......OAAdOOOOOOdAAO.OFO...',
  '.......OAdOWYYYYWOdAO.OFO...',
  '........OAdOOOOOOdAO.OaaO...',
  '.....OOOOOAAAAAAAAOOOOaO....',
  '....OaAAAaAAAAAAAAaAAaO.....',
  '...OAAdAAdAAFRRFAAdAAO......',
  '..OrAAOAAdAAFRRFAAdAO.......',
  '.OrrO..OAdAAFRRFAAdAO.......',
  'OrrO...OAAdAARRAAdAAO.......',
  'OrO....OAdABBBBBBdAdO.......',
  'OO....OrrAAdAAAAdAArrO......',
  '......OrrOAAdAAdAAOrrO......',
  '.....OrrO.OAAddAAO.OrrO.....',
  '.....OrO..OAdOOdAO..OrO.....',
  '.....OO...OAdOOdAO...OO.....',
  '..........OAdOOdAO..........',
  '..........OAAOOAAO..........',
  '..........OaaOOaaO..........',
  '..........OAAOOAAO..........',
  '..........OOO..OOO..........',
  '............................',
  '............................',
];

const WARDEN_ATTACK_1 = [
  '............................',
  '........OO........OO........',
  '.......OaaO......OaaO.......',
  '......OaAAO.OOOO.OAAaO......',
  '......OAAAOaAAAAaOAAAO......',
  '.......OAAOAAAAAAOAAO.......',
  '.......OAAdOOOOOOdAAO.......',
  '.......OAdOFYYYYFOdAO.......',
  '........OAdOOOOOOdAO........',
  '.....OOOOOAAAAAAAAOOOOO.....',
  '....OaAAAaAAAAAAAAaAAAaO....',
  '...OAAdAAdAAFRRFAAdAAdAAO...',
  '..OrAAOAAdAAFRRFAAdAAOaaO...',
  '.OrrO..OAdAARRAAdAAO..OFO...',
  'OrrO...OAAdAAAAAAdAAO.OFYO..',
  'OrO....OAdABBBBBBdAdO.OFWYO.',
  'OO....OrrAAdAAAAdAArrOOFWYO.',
  '......OrrOAAdAAdAAOrrO.OFRO.',
  '.....OrrO.OAAddAAO.OrrO.ORO.',
  '.....OrO..OAdOOdAO..OrO..OO.',
  '.....OO...OAdOOdAO...OO.....',
  '..........OAdOOdAO..........',
  '..........OAAOOAAO..........',
  '..........OaaOOaaO..........',
  '..........OAAOOAAO..........',
  '..........OOO..OOO..........',
  '............................',
  '............................',
];

const WARDEN_GROGGY_0 = [
  '............................',
  '............................',
  '............................',
  '........OO........OO........',
  '.......OaaO......OaaO.......',
  '......OaAAO.OOOO.OAAaO......',
  '......OAAAOaAAAAaOAAAO......',
  '.......OAAdOOOOOOdAAO.......',
  '.......OAdOrrrrrrOdAO.......',
  '.....OOOOOAAAAAAAAOOOOO.....',
  '....OaAAAaAAAAAAAAaAAAaO....',
  '...OAAdAAdAAARRRAAdAAdAAO...',
  '..OrAAOAAdAAdRRdAAdAAOAAaO..',
  '.OrrO..OAdAAdAAdAAdAO..OaaO.',
  '.OrO...OAAdAAAAAAdAAO..OAO..',
  '.OO....OAdABBBBBBdAdO..OrO..',
  '......OrrAAdAAAAdAArrO..OO..',
  '.....OrrO.AAdAAdAA.OrrO.....',
  '.....OrO..OAAddAAO..OrO.....',
  '.....OO...OAdOOdAO...OO.....',
  '.........OOAAOOAAOO.........',
  '........OaaAAOOAAaaO........',
  '........OOOOO..OOOOO........',
  '............................',
  '............................',
  '............................',
  '............................',
  '............................',
];

const WARDEN_GROGGY_1 = [
  '............................',
  '............................',
  '............................',
  '............................',
  '........OO........OO........',
  '.......OaaO......OaaO.......',
  '......OaAAO.OOOO.OAAaO......',
  '......OAAAOaAAAAaOAAAO......',
  '.......OAAdOOOOOOdAAO.......',
  '.......OAdOrRRRrrOdAO.......',
  '.....OOOOOAAAAAAAAOOOOO.....',
  '....OaAAAaAAAAAAAAaAAAaO....',
  '...OAAdAAdAAARRRAAdAAdAAO...',
  '..OrAAOAAdAAdRRdAAdAAOAAaO..',
  '.OrrO..OAdAAdAAdAAdAO..OaaO.',
  '.OrO...OAAdAAAAAAdAAO..OAO..',
  '.OO....OAdABBBBBBdAdO..OrO..',
  '......OrrAAdAAAAdAArrO..OO..',
  '.....OrrO.AAdAAdAA.OrrO.....',
  '.....OrO..OAAddAAO..OrO.....',
  '.........OOAAOOAAOO.........',
  '........OaaAAOOAAaaO........',
  '........OOOOO..OOOOO........',
  '............................',
  '............................',
  '............................',
  '............................',
  '............................',
];

// ============================================================
// BOSS 2: FROST WITCH (28x28)
// ============================================================
const WITCH_PALETTE: Palette = {
  O: '#070b18', // outline
  C: '#bae6fd', // ice crown / crystal
  c: '#38bdf8', // bright frost cyan
  B: '#1d4ed8', // deep cobalt robe
  b: '#1e3a8a', // shadow robe
  A: '#0284c7', // staff shaft collar
  S: '#e0f2fe', // pale skin / glow
  E: '#67e8f9', // frost eyes
  T: '#7dd3fc', // staff crystal
  t: '#38bdf8', // staff crystal shadow
  W: '#ffffff', // white sparkle
};

const WITCH_ROWS = [
  '............OOOO............',
  '...........OCWWCO...........',
  '..........OCcCCcCO..........',
  '.........OCbBBBBbCO.........',
  '........OBBBBBBBBBBO........',
  '........OBbOOOOOObBO........',
  '.......OBbOSSSSSSObbO.......',
  '.......OBbOSEOOESObbO.......',
  '........ObOSSSSSSObO........',
  '.......ObbOOOOOOOObbO.......',
  '......OBBcCCCCCCCCcBBO......',
  '.....OBBBcCCWWWWCCcBBBO.....',
  '....OBbBBBcCCCCCCcBBBbBO....',
  '...OBbOOBBBBBBBBBBBBOObBO...',
  '..OTWO..OBbBBBBBBBbBO.OBbO..',
  '..OtcO..OBbBBcCBBBbBO..ObbO.',
  '..OTcO..OBbBBcCBBBbBO...OO..',
  '...OAO..OBBBBBBBBBbbO.......',
  '...OBO..OBbBBBBBBbbBO.......',
  '...OBO.OBbBBBBBBBBbbBO......',
  '...OBO.OBbBbBBBBbBbbBO......',
  '...OBOOBbBbBBBBBBbBbbBO.....',
  '...OBOOBbBbBccccBbBbbBO.....',
  '...OBOObBBbBccccBbBBbBO.....',
  '...OOO.OBbbBBBBBBbbBO.......',
  '.......OOOOO....OOOOO.......',
  '............................',
  '............................',
];

const WITCH_IDLE_1 = [
  '............OOOO............',
  '...........OCcWcCO..........',
  '..........OCCWWCCO..........',
  '.........OCbBBBBbCO.........',
  '........OBBBBBBBBBBO........',
  '........OBbOOOOOObBO........',
  '.......OBbOSSSSSSObbO.......',
  '.......OBbOSWOOESObbO.......',
  '........ObOSSSSSSObO........',
  '.......ObbOOOOOOOObbO.......',
  '......OBBcCCCCCCCCcBBO......',
  '.....OBBBcCCWWWWCCcBBBO.....',
  '....OBbBBBcCCCCCCcBBBbBO....',
  '..OTWO.OBBBBBBBBBBBBOObBO...',
  '..OWcO..OBbBBBBBBBbBO.OBbO..',
  '..OTcO..OBbBBcCBBBbBO..ObbO.',
  '...OAO..OBbBBcCBBBbBO...OO..',
  '...OBO..OBBBBBBBBBbbO.......',
  '...OBO..OBbBBBBBBbbBO.......',
  '...OBO.OBbBBBBBBBBbbBO......',
  '...OBO.OBbBbBBBBbBbbBO......',
  '...OBOOBbBbBBBBBBbBbbBO.....',
  '...OBOOBbBbBccccBbBbbBO.....',
  '...OBOObBBbBccccBbBBbBO.....',
  '...OOO.OBbbBBBBBBbbBO.......',
  '.......OOOOO....OOOOO.......',
  '............................',
  '............................',
];

const WITCH_IDLE_2 = [
  '............................',
  '............OOOO............',
  '...........OWCCWO...........',
  '..........OCcWWcCO..........',
  '.........OCbBBBBbCO.........',
  '........OBBBBBBBBBBO........',
  '........OBbOOOOOObBO........',
  '.......OBbOSSSSSSObbO.......',
  '.......OBbOSEOOWSObbO.......',
  '........ObOSSSSSSObO........',
  '.......ObbOOOOOOOObbO.......',
  '......OBBcCCCCCCCCcBBO......',
  '.....OBBBcCCWWWWCCcBBBO.....',
  '....OBbBBBcCCCCCCcBBBbBO....',
  '..OWTO.OBBBBBBBBBBBBOObBO...',
  '..OtcO..OBbBBBBBBBbBO.OBbO..',
  '..OTWO..OBbBBcCBBBbBO..ObbO.',
  '...OAO..OBbBBcCBBBbBO...OO..',
  '...OBO..OBBBBBBBBBbbO.......',
  '...OBO.OBbBBBBBBBBbbBO......',
  '...OBO.OBbBbBBBBbBbbBO......',
  '...OBOOBbBbBBBBBBbBbbBO.....',
  '...OBOOBbBbBccccBbBbbBO.....',
  '...OBOObBBbBccccBbBBbBO.....',
  '...OOO.OBbbBBBBBBbbBO.......',
  '.......OOOOO....OOOOO.......',
  '............................',
  '............................',
];

const WITCH_IDLE_3 = [
  '............OOOO............',
  '...........OCWWCO...........',
  '..........OCcCCcCO..........',
  '.........OCbBBBBbCO.........',
  '........OBBBBBBBBBBO........',
  '........OBbOOOOOObBO........',
  '.......OBbOSSSSSSObbO.......',
  '.......OBbOSEOOESObbO.......',
  '........ObOSSSSSSObO........',
  '.......ObbOOOOOOOObbO.......',
  '......OBBcCCCCCCCCcBBO......',
  '.....OBBBcCCWWWWCCcBBBO.....',
  '....OBbBBBcCCCCCCcBBBbBO....',
  '...OBbOOBBBBBBBBBBBBOObBO...',
  '..OTcO..OBbBBBBBBBbBO.OBbO..',
  '..OWWO..OBbBBcCBBBbBO..ObbO.',
  '..OTcO..OBbBBcCBBBbBO...OO..',
  '...OAO..OBBBBBBBBBbbO.......',
  '...OBO..OBbBBBBBBbbBO.......',
  '...OBO.OBbBBBBBBBBbbBO......',
  '...OBO.OBbBbBBBBbBbbBO......',
  '...OBOOBbBbBBBBBBbBbbBO.....',
  '...OBOOBbBbBccccBbBbbBO.....',
  '...OBOObBBbBccccBbBBbBO.....',
  '...OOO.OBbbBBBBBBbbBO.......',
  '.......OOOOO....OOOOO.......',
  '............................',
  '............................',
];

const WITCH_WINDUP_0 = [
  '...OO.......OOOO.......OO...',
  '..OTWO.....OCWWCO.....OWTO..',
  '..OtcO....OCcCCcCO....OctO..',
  '...OO....OCbBBBBbCO....OO...',
  '........OBBBBBBBBBBO........',
  '........OBbOOOOOObBO........',
  '.......OBbOSSSSSSObbO.......',
  '.......OBbOWEOOEWObbO.......',
  '........ObOSSSSSSObO........',
  '.......ObbOOOOOOOObbO.......',
  '.....OOBBcCCCCCCCCcBBOO.....',
  '....OBBBBcCCWWWWCCcBBBBO....',
  '....OBbBBBcCCCCCCcBBBbBO....',
  '....OBbOOBBBBBBBBBBOObBO....',
  '....OOO.OBbBBBBBBBbBO.OOO...',
  '........OBbBBcCBBBbBO.......',
  '........OBbBBcCBBBbBO.......',
  '........OBBBBBBBBBbbO.......',
  '.......OBbBBBBBBBBbbBO......',
  '.......OBbBbBBBBbBbbBO......',
  '......OBbBbBBBBBBbBbbBO.....',
  '......OBbBbBccccBbBbbBO.....',
  '......ObBBbBccccBbBBbBO.....',
  '.......OBbbBBBBBBbbBO.......',
  '.......OOOOO....OOOOO.......',
  '............................',
  '............................',
  '............................',
];

const WITCH_WINDUP_1 = [
  '..OWWO......OOOO......OWWO..',
  '..OWWO.....OWCCWO.....OWWO..',
  '...OO.....OCcWWcCO.....OO...',
  '.........OCbBBBBbCO.........',
  '........OBBBBBBBBBBO........',
  '........OBbOOOOOObBO........',
  '.......OBbOSSSSSSObbO.......',
  '.......OBbOWWOOEWObbO.......',
  '........ObOSSSSSSObO........',
  '.......ObbOOOOOOOObbO.......',
  '....OOBBBcCCCCCCCCcBBBOO....',
  '....OBBBBcCCWWWWCCcBBBBO....',
  '....OBbBBBcCCCCCCcBBBbBO....',
  '....OBbOOBBBBBBBBBBOObBO....',
  '....OOO.OBbBBBBBBBbBO.OOO...',
  '........OBbBBcCBBBbBO.......',
  '........OBbBBcCBBBbBO.......',
  '........OBBBBBBBBBbbO.......',
  '.......OBbBBBBBBBBbbBO......',
  '.......OBbBbBBBBbBbbBO......',
  '......OBbBbBBBBBBbBbbBO.....',
  '......OBbBbBccccBbBbbBO.....',
  '......ObBBbBccccBbBBbBO.....',
  '.......OBbbBBBBBBbbBO.......',
  '.......OOOOO....OOOOO.......',
  '............................',
  '............................',
  '............................',
];

const WITCH_ATTACK_0 = [
  '.OWWO.......OOOO.......OWWO.',
  '.OTcO......OCWWCO......OcTO.',
  '..OOO.....OCcCCcCO.....OOO..',
  '.........OCbBBBBbCO.........',
  '........OBBBBBBBBBBO........',
  '........OBbOOOOOObBO........',
  '.......OBbOSSSSSSObbO.......',
  '.......OBbOWEOOEWObbO.......',
  '........ObOSSSSSSObO........',
  '.......ObbOOOOOOOObbO.......',
  '..OTWOOBBcCCCCCCCCcBBOOWTO..',
  '..OcWOBBBcCCWWWWCCcBBBOWcO..',
  '...OOOBbBBBcCCCCCCcBBBbBOO..',
  '....OBbOOBBBBBBBBBBBBOObBO..',
  '....OOO.OBbBBBBBBBbBO.OOO...',
  '........OBbBBcCBBBbBO.......',
  '........OBbBBcCBBBbBO.......',
  '........OBBBBBBBBBbbO.......',
  '........OBbBBBBBBbbBO.......',
  '.......OBbBBBBBBBBbbBO......',
  '.......OBbBbBBBBbBbbBO......',
  '......OBbBbBBBBBBbBbbBO.....',
  '......OBbBbBccccBbBbbBO.....',
  '......ObBBbBccccBbBBbBO.....',
  '.......OBbbBBBBBBbbBO.......',
  '.......OOOOO....OOOOO.......',
  '............................',
  '............................',
];

const WITCH_ATTACK_1 = [
  '............OOOO............',
  '...........OCcWcCO..........',
  '..........OCCWWCCO..........',
  '.........OCbBBBBbCO.........',
  '........OBBBBBBBBBBO........',
  '........OBbOOOOOObBO........',
  '.......OBbOSSSSSSObbO.......',
  '.......OBbOSEOOWSObbO.......',
  '........ObOSSSSSSObO........',
  '.OWWO..ObbOOOOOOOObbO..OWWO.',
  '.OcTOOBBBcCCCCCCCCcBBBOOTcO.',
  '..OOOBBBBcCCWWWWCCcBBBBOOO..',
  '....OBbBBBcCCCCCCcBBBbBO....',
  '...OBbOOBBBBBBBBBBBBOObBO...',
  '...OOO..OBbBBBBBBBbBO.OOO...',
  '........OBbBBcCBBBbBO.......',
  '........OBbBBcCBBBbBO.......',
  '........OBBBBBBBBBbbO.......',
  '.......OBbBBBBBBBBbbBO......',
  '.......OBbBbBBBBbBbbBO......',
  '......OBbBbBBBBBBbBbbBO.....',
  '......OBbBbBccccBbBbbBO.....',
  '......ObBBbBccccBbBBbBO.....',
  '.......OBbbBBBBBBbbBO.......',
  '.......OOOOO....OOOOO.......',
  '............................',
  '............................',
  '............................',
];

const WITCH_GROGGY_0 = [
  '............................',
  '............................',
  '............................',
  '............OOOO............',
  '...........OCcCcCO..........',
  '..........OCbBBBBbCO........',
  '.........OBBBBBBBBBBO.......',
  '........OBbOOOOOObBO........',
  '.......OBbOSSSSSSObbO.......',
  '.......OBbOSbOObSObbO.......',
  '........ObOSSSSSSObO........',
  '......OBBcCCCCCCCCcBBO......',
  '.....OBBBcCCcCCcCCcBBBO.....',
  '....OBbBBBcCCCCCCcBBBbBO....',
  '...OBbOOBBBBBBBBBBBBOObBO...',
  '..OBbO..OBbBBBBBBBbBO..OBbO.',
  '..OOO...OBbBBcCBBBbBO...OOO.',
  '........OBBBBBBBBBbbO.......',
  '.......OBbBBBBBBBBbbBO......',
  '......OBbBbBBBBBBbBbbBO.....',
  '......OBbBbBccccBbBbbBO.....',
  '......ObBBbBccccBbBBbBO.....',
  '.......OBbbBBBBBBbbBO.......',
  '.......OOOOOOOOOOOOOO.......',
  '............................',
  '............................',
  '............................',
  '............................',
];

const WITCH_GROGGY_1 = [
  '............................',
  '............................',
  '............................',
  '............................',
  '............OOOO............',
  '...........OCcCcCO..........',
  '..........OCbBBBBbCO........',
  '.........OBBBBBBBBBBO.......',
  '........OBbOOOOOObBO........',
  '.......OBbOSSSSSSObbO.......',
  '.......OBbOSbOObSObbO.......',
  '........ObOSSSSSSObO........',
  '......OBBcCCCCCCCCcBBO......',
  '.....OBBBcCCcCCcCCcBBBO.....',
  '....OBbBBBcCCCCCCcBBBbBO....',
  '...OBbOOBBBBBBBBBBBBOObBO...',
  '..OBbO..OBbBBBBBBBbBO..OBbO.',
  '..OOO...OBbBBbBBBBbBO...OOO.',
  '........OBBBBBBBBBbbO.......',
  '.......OBbBBBBBBBBbbBO......',
  '......OBbBbBBBBBBbBbbBO.....',
  '......OBbBbBccccBbBbbBO.....',
  '.......OBbbBBBBBBbbBO.......',
  '.......OOOOOOOOOOOOOO.......',
  '............................',
  '............................',
  '............................',
  '............................',
];

// ============================================================
// BOSS 3: ABYSSAL WATCHER (30x30)
// ============================================================
const WATCHER_PALETTE: Palette = {
  O: '#05030a', // void black outline
  V: '#1e1035', // deep void body
  v: '#3b0764', // void highlight
  M: '#a855f7', // purple magic
  m: '#e879f9', // bright magenta
  W: '#fdf4ff', // pure white pupil shine
  D: '#09040f', // abyssal slit
  R: '#f43f5e', // crimson eye rim
};

const WATCHER_ROWS = [
  '.............OOOO.............',
  '...........OOVvvVOO...........',
  '.........OOVvvMMvvVOO.........',
  '........OVvvMMMMMMvvVO........',
  '.......OVvMMmWWWWmMMvVO.......',
  '......OVvMmWWDDDDWWmMvVO......',
  '.....OVvMmWDDRRRRDDDWMvVO.....',
  '.....OVvMmWDRmWWmRDWMmvVO.....',
  '....OVvvMmWDRWWWWDRWMmvvVO....',
  '....OVvvMmWDDRRRRDDWMmvvVO....',
  '....OVvvMmWWDDDDDDWWmmvvVO....',
  '...OOVvvMMmmWWWWWWmmMMvvVOO...',
  '..OVVOvVvMMMMMMMMMMMMvVvOVVO..',
  '..OmMOOVvvMMvvMMvvMMvvVOOMmO..',
  '..OmmO.OVvvvMMMMMMvvvVO.OmmO..',
  '...OO..OVvVVvvvvvvVVvVO..OO...',
  '......OVvV.OVvvvvVO.VvVO......',
  '.....OVvVO.OVvMMvVO.OVvVO.....',
  '....OVvvO..OVvMMvVO..OvvVO....',
  '....OVvO...OVvmMvVO...OvVO....',
  '...OVvO....OVvMMvVO....OvVO...',
  '...OVO....OVvV..VvVO....OVO...',
  '...OO.....OVvO..OvVO.....OO...',
  '.........OVvO....OvVO.........',
  '.........OVO......OVO.........',
  '........OVO........OVO........',
  '........OO..........OO........',
  '..............................',
  '..............................',
  '..............................',
];

const WATCHER_IDLE_1 = [
  '.............OOOO.............',
  '...........OOVvvVOO...........',
  '.........OOVvvMMvvVOO.........',
  '........OVvvMMMMMMvvVO........',
  '.......OVvMMmWWWWmMMvVO.......',
  '......OVvMmWWDDDDWWmMvVO......',
  '.....OVvMmWDDRRRRDDDWMvVO.....',
  '.....OVvMmWDRmWWmRDWMmvVO.....',
  '....OVvvMmWDRWWWWDRWMmvvVO....',
  '....OVvvMmWDDRRRRDDWMmvvVO....',
  '....OVvvMmWWDDDDDDWWmmvvVO....',
  '...OOVvvMMmmWWWWWWmmMMvvVOO...',
  '..OVVOvVvMMMMMMMMMMMMvVvOVVO..',
  '..OWmOOVvvMMvvMMvvMMvvVOOmWO..',
  '..OmMO.OVvvvMMMMMMvvvVO.OMmO..',
  '...OO..OVvVVvvvvvvVVvVO..OO...',
  '.....OVvVO.OVvvvvVO.OVvVO.....',
  '....OVvvO..OVvMMvVO..OvvVO....',
  '...OVvvO...OVvmMvVO...OvvVO...',
  '...OVvO....OVvMMvVO....OvVO...',
  '..OVvO.....OVvMMvVO.....OvVO..',
  '..OVO.....OVvV..VvVO.....OVO..',
  '..OO......OVvO..OvVO......OO..',
  '.........OVvO....OvVO.........',
  '.........OVO......OVO.........',
  '........OVO........OVO........',
  '........OO..........OO........',
  '..............................',
  '..............................',
  '..............................',
];

const WATCHER_IDLE_2 = [
  '.............OOOO.............',
  '...........OOVvvVOO...........',
  '.........OOVvvMMvvVOO.........',
  '........OVvvMMMMMMvvVO........',
  '.......OVvMMmWWWWmMMvVO.......',
  '......OVvMmWWDDDDWWmMvVO......',
  '.....OVvMmWDDDRRRRDDWMvVO.....',
  '.....OVvMmWDRmWWmRDWMmvVO.....',
  '....OVvvMmWDRWWWWDRWMmvvVO....',
  '....OVvvMmWDDRRRRDDWMmvvVO....',
  '....OVvvMmWWDDDDDDWWmmvvVO....',
  '...OOVvvMMmmWWWWWWmmMMvvVOO...',
  '..OVVOvVvMMMMMMMMMMMMvVvOVVO..',
  '..OMWOOVvvMMvvMMvvMMvvVOOWMO..',
  '..OmMO.OVvvvMMMMMMvvvVO.OmMO..',
  '...OO..OVvVVvvvvvvVVvVO..OO...',
  '....OVvVO..OVvvvvVO..OVvVO....',
  '...OVvvO...OVvMMvVO...OvvVO...',
  '..OVvVO....OVvMMvVO....OVvVO..',
  '..OVvO.....OVvmMvVO.....OvVO..',
  '.OVvO.....OVvV..VvVO.....OvVO.',
  '.OVO......OVvO..OvVO......OVO.',
  '.OO......OVvO....OvVO......OO.',
  '.........OVO......OVO.........',
  '........OVO........OVO........',
  '........OO..........OO........',
  '..............................',
  '..............................',
  '..............................',
  '..............................',
];

const WATCHER_IDLE_3 = [
  '.............OOOO.............',
  '...........OOVvvVOO...........',
  '.........OOVvvMMvvVOO.........',
  '........OVvvMMMMMMvvVO........',
  '.......OVvMMmWWWWmMMvVO.......',
  '......OVvMmWWDDDDWWmMvVO......',
  '.....OVvMmWDDRRRRDDDWMvVO.....',
  '.....OVvMmWDRmWWmRDWMmvVO.....',
  '....OVvvMmWDRWWWWDRWMmvvVO....',
  '....OVvvMmWDDRRRRDDWMmvvVO....',
  '....OVvvMmWWDDDDDDWWmmvvVO....',
  '...OOVvvMMmmWWWWWWmmMMvvVOO...',
  '..OVVOvVvMMMMMMMMMMMMvVvOVVO..',
  '..OmMOOVvvMMvvMMvvMMvvVOOMmO..',
  '..OWmO.OVvvvMMMMMMvvvVO.OmWO..',
  '...OO..OVvVVvvvvvvVVvVO..OO...',
  '......OVvV.OVvvvvVO.VvVO......',
  '.....OVvVO.OVvMMvVO.OVvVO.....',
  '....OVvvO..OVvmMvVO..OvvVO....',
  '...OVvvO...OVvMMvVO...OvvVO...',
  '..OVvVO....OVvMMvVO....OVvVO..',
  '..OVO.....OVvV..VvVO.....OVO..',
  '..OO.....OVvO....OvVO.....OO..',
  '.........OVvO....OvVO.........',
  '.........OVO......OVO.........',
  '........OVO........OVO........',
  '........OO..........OO........',
  '..............................',
  '..............................',
  '..............................',
];

const WATCHER_WINDUP_0 = [
  '.............OOOO.............',
  '...........OOVmmVOO...........',
  '.........OOVmmMMmmVOO.........',
  '........OVmmMMMMMMmmVO........',
  '.......OVmMMmWWWWmMMmVO.......',
  '......OVmMmWWDDDDWWmMmVO......',
  '.....OVmMmWDDRRRRDDDWMmVO.....',
  '.....OVmMmWDRWWWWWRDWMmVO.....',
  '....OVmmMmWDRRWWWRRWMmmVO.....',
  '....OVmmMmWDDRRRRDDWMmmVO.....',
  '....OVmmMmWWDDDDDDWWmmmVO.....',
  '...OOVmmMMmmWWWWWWmmMMmmVOO...',
  '..OmMOvVvMMMMMMMMMMMMvVvOMmO..',
  '..OmWOOVvvMMvvMMvvMMvvVOOWmO..',
  '..OmMO.OVvvvMMMMMMvvvVO.OMmO..',
  '...OO..OVvVVvvvvvvVVvVO..OO...',
  '.....OVvVO.OVvvvvVO.OVvVO.....',
  '.....OVvO..OVvmMvVO..OvVO.....',
  '....OVvO...OVvMMvVO...OvVO....',
  '....OVO....OVvmMvVO....OVO....',
  '....OO....OVvV..VvVO....OO....',
  '..........OVvO..OvVO..........',
  '.........OVvO....OvVO.........',
  '.........OVO......OVO.........',
  '.........OO........OO.........',
  '..............................',
  '..............................',
  '..............................',
  '..............................',
  '..............................',
];

const WATCHER_WINDUP_1 = [
  '.............OOOO.............',
  '...........OOVmmVOO...........',
  '.........OOVmmWWmmVOO.........',
  '........OVmmMWWWWMmmVO........',
  '.......OVmMWWDDDDWWmMVO.......',
  '......OVmMWRRRRRRRRWMmVO......',
  '.....OVmMWDRWWWWWWDRWMmVO.....',
  '.....OVmMWDRWWmmWWDRWMmVO.....',
  '....OVmmMWDRWWWWWWDRWMmmVO....',
  '....OVmmMWRRRRRRRRRRWMmmVO....',
  '....OVmmMWWDDDDDDDDWWmmmVO....',
  '...OOVmmMMWWWRRRRWWWMMmmVOO...',
  '..OWmOvVvMMMMMMMMMMMMvVvOmWO..',
  '.OmWMOOVvvMMvvMMvvMMvvVOOMWmO.',
  '..OmMO.OVvvvMMMMMMvvvVO.OMmO..',
  '...OO..OVvVVvvvvvvVVvVO..OO...',
  '....OVvV...OVvvvvVO...VvVO....',
  '....OVvO...OVvmMvVO...OvVO....',
  '...OVvO....OVvMMvVO....OvVO...',
  '...OVO.....OVvmMvVO.....OVO...',
  '...OO.....OVvV..VvVO.....OO...',
  '..........OVvO..OvVO..........',
  '.........OVO......OVO.........',
  '.........OO........OO.........',
  '..............................',
  '..............................',
  '..............................',
  '..............................',
  '..............................',
  '..............................',
];

const WATCHER_ATTACK_0 = [
  '.............OOOO.............',
  '...........OOVmmVOO...........',
  '.........OOVmmWWmmVOO.........',
  '........OVmmMWWWWMmmVO........',
  '.......OVmMWWRRRRWWmMVO.......',
  '......OVmMWRRDDDDWRRmMVO......',
  '.....OVmMWDRRWWWWDRRWMmVO.....',
  '.....OVmMWDRWWWWWWDRWMmVO.....',
  '....OVmmMWDRWWmmWWDRWMmmVO....',
  '....OVmmMWDRWWWWWWDRWMmmVO....',
  '....OVmmMWWRRDDDDWRRWMmmVO....',
  '...OOVmmMMWWWRRRRWWWMMmmVOO...',
  '..OmMOvVvMMMMMMMMMMMMvVvOMmO..',
  '.OmWMOOVvvMMvvMMvvMMvvVOOMWmO.',
  '..OmMO.OVvvvMMMMMMvvvVO.OMmO..',
  '...OO.OVvVVvvvvvvVVvVO...OO...',
  '....OVvV...OVvvvvVO...VvVO....',
  '...OVvVO...OVvMMvVO...OVvVO...',
  '..OVvvO....OVvmMvVO....OvvVO..',
  '..OVvO.....OVvMMvVO.....OvVO..',
  '.OVvO......OVvMMvVO......OvVO.',
  '.OVO......OVvV..VvVO......OVO.',
  '.OO.......OVvO..OvVO.......OO.',
  '.........OVvO....OvVO.........',
  '.........OVO......OVO.........',
  '........OVO........OVO........',
  '........OO..........OO........',
  '..............................',
  '..............................',
  '..............................',
];

const WATCHER_ATTACK_1 = [
  '.............OOOO.............',
  '...........OOVmmVOO...........',
  '.........OOVmmWWmmVOO.........',
  '........OVmmMMMMMMmmVO........',
  '.......OVmMMmWWWWmMMmVO.......',
  '......OVmMmWWDDDDWWmMmVO......',
  '.....OVmMmWDDRRRRDDDWMmVO.....',
  '.....OVmMmWDRWWWWWRDWMmVO.....',
  '....OVmmMmWDRWWWWWWDRWMmmVO...',
  '....OVmmMmWDDRRRRRDDWMmmVO....',
  '....OVmmMmWWDDDDDDWWmmmVO.....',
  '...OOVmmMMmmWWWWWWmmMMmmVOO...',
  '..OWmOvVvMMMMMMMMMMMMvVvOmWO..',
  '..OmMOOVvvMMvvMMvvMMvvVOOMmO..',
  '..OmMO.OVvvvMMMMMMvvvVO.OMmO..',
  '...OO..OVvVVvvvvvvVVvVO..OO...',
  '.....OVvV..OVvvvvVO..VvVO.....',
  '....OVvVO..OVvmMvVO..OVvVO....',
  '...OVvvO...OVvMMvVO...OvvVO...',
  '..OVvVO....OVvMMvVO....OVvVO..',
  '..OVO.....OVvV..VvVO.....OVO..',
  '..OO......OVvO..OvVO......OO..',
  '.........OVvO....OvVO.........',
  '.........OVO......OVO.........',
  '........OVO........OVO........',
  '........OO..........OO........',
  '..............................',
  '..............................',
  '..............................',
  '..............................',
];

const WATCHER_GROGGY_0 = [
  '..............................',
  '..............................',
  '.............OOOO.............',
  '...........OOVvvVOO...........',
  '.........OOVvvMMvvVOO.........',
  '........OVvvMMMMMMvvVO........',
  '.......OVvMMvvvvvvMMvVO.......',
  '......OVvMvvvvDDDDvvvmVO......',
  '.....OVvMvDDDDDDDDDDvvMVO.....',
  '.....OVvMvDDDDRRRRDDDvvVO.....',
  '....OVvvMvDDDDDDDDDDvvvvVO....',
  '....OVvvMMvvvvvvvvvvMMvvVO....',
  '...OOVvvMMMMMMMMMMMMMMvvVOO...',
  '..OVVOvVvMMvvMMvvMMvvvVvOVVO..',
  '..OvVO.OVvvvMMMMMMvvvVO.OVvO..',
  '...OO..OVvVVvvvvvvVVvVO..OO...',
  '......OVvV.OVvvvvVO.VvVO......',
  '.....OVvVO.OVvMMvVO.OVvVO.....',
  '.....OVvO..OVvMMvVO..OvVO.....',
  '.....OVO...OVvvVvVO...OVO.....',
  '.....OO....OVv..vVO....OO.....',
  '...........OVO..OVO...........',
  '...........OO....OO...........',
  '..............................',
  '..............................',
  '..............................',
  '..............................',
  '..............................',
  '..............................',
  '..............................',
];

const WATCHER_GROGGY_1 = [
  '..............................',
  '..............................',
  '..............................',
  '.............OOOO.............',
  '...........OOVvvVOO...........',
  '.........OOVvvMMvvVOO.........',
  '........OVvvMMMMMMvvVO........',
  '.......OVvMMvvvvvvMMvVO.......',
  '......OVvMvvvvDDDDvvvmVO......',
  '.....OVvMvDDDDDDDDDDvvMVO.....',
  '.....OVvMvDDDDrRRrDDDvvVO.....',
  '....OVvvMvDDDDDDDDDDvvvvVO....',
  '....OVvvMMvvvvvvvvvvMMvvVO....',
  '...OOVvvMMMMMMMMMMMMMMvvVOO...',
  '..OVVOvVvMMvvMMvvMMvvvVvOVVO..',
  '..OvVO.OVvvvMMMMMMvvvVO.OVvO..',
  '...OO..OVvVVvvvvvvVVvVO..OO...',
  '.....OVvVO.OVvvvvVO.OVvVO.....',
  '....OVvVO..OVvMMvVO..OVvVO....',
  '....OVvO...OVvvVvVO...OvVO....',
  '....OVO....OVv..vVO....OVO....',
  '...........OVO..OVO...........',
  '...........OO....OO...........',
  '..............................',
  '..............................',
  '..............................',
  '..............................',
  '..............................',
  '..............................',
  '..............................',
];

// ============================================================
// BOSS 4: THE MIRROR KING (32x32)
// ============================================================
const KING_PALETTE: Palette = {
  O: '#060814', // deep outline
  K: '#1e293b', // dark royal plate
  S: '#94a3b8', // silver mirror plate
  s: '#cbd5e1', // bright silver
  W: '#f8fafc', // pure mirror white
  C: '#06b6d4', // cyan core
  c: '#67e8f9', // luminous mirror cyan
  B: '#1d4ed8', // royal cobalt mantle
  b: '#172554', // deep mantle shadow
  G: '#fbbf24', // crown gold accent
};

const KING_ROWS = [
  '.....OO........OO........OO.....',
  '....OcWO......OGWO......OWcO....',
  '....OccO.....OGssGO.....OccO....',
  '.....OO......OGccGO......OO.....',
  '...........OOSssssSOO...........',
  '..........OSWSSSSSSWSO..........',
  '..........OSKOOOOOOKSO..........',
  '.........OSKOccccccOKSO.........',
  '.........OSKOCWWWWCOKSO.........',
  '..........OKOOOOOOOOOK..........',
  '......OOOOOSSSSSSSSSSOOOOO......',
  '.....OsWWsSSSKKKKKKSSSsWWsO.....',
  '....OssssSSKKccccccKKSSssssO....',
  '...OsssOKSSKCWWWWWWCKSSKOsssO...',
  '..OcsO.OKSSKKccccccKKSSKO.OscO..',
  '..OcO..OKBBSSSSSSSSSSBBKO..OcO..',
  '..OO...OKBBSSKKKKKKSSBBKO...OO..',
  '......OOKBBSSKccccKSSBBKOO......',
  '.....OWcOKBSSKccccKSSBKOWcO.....',
  '.....OccOKBBSSKKKKSSBBKOccO.....',
  '.....OsOOKBBSSSSSSSSBBKOOsO.....',
  '.....OO.OKBBBBBBBBBBBBKO.OO.....',
  '........OKBBBbBBBBbBBBKO........',
  '.......OKBBBBbBBBBbBBBBKO.......',
  '.......OKBBKOBBBBBOKBBKKO.......',
  '.......OKKKO.OBBBBO.OKKKO.......',
  '........OOO..OKKKKO..OOO........',
  '.............OSssSO.............',
  '.............OKKKKO.............',
  '.............OO..OO.............',
  '................................',
  '................................',
];

const KING_IDLE_1 = [
  '....OO.........OO.........OO....',
  '...OWcO.......OGWO.......OcWO...',
  '...OccO......OGssGO......OccO...',
  '....OO.......OGccGO.......OO....',
  '...........OOSssssSOO...........',
  '..........OSWSSSSSSWSO..........',
  '..........OSKOOOOOOKSO..........',
  '.........OSKOccccccOKSO.........',
  '.........OSKOCWWWWCOKSO.........',
  '..........OKOOOOOOOOOK..........',
  '......OOOOOSSSSSSSSSSOOOOO......',
  '.....OsWWsSSSKKKKKKSSSsWWsO.....',
  '....OssssSSKKccccccKKSSssssO....',
  '...OsssOKSSKCWWWWWWCKSSKOsssO...',
  '..OcsO.OKSSKKccccccKKSSKO.OscO..',
  '..OcO..OKBBSSSSSSSSSSBBKO..OcO..',
  '..OO...OKBBSSKKKKKKSSBBKO...OO..',
  '.....OO.OKBSSKccccKSSBKOO.OO....',
  '....OWcOOKBSSKccccKSSBKOOcWO....',
  '....OccOOKBBSSKKKKSSBBKOOccO....',
  '....OsO.OKBBSSSSSSSSBBKO.OsO....',
  '.....OO.OKBBBBBBBBBBBBKO.OO.....',
  '........OKBBBbBBBBbBBBKO........',
  '.......OKBBBBbBBBBbBBBBKO.......',
  '.......OKBBKOBBBBBOKBBKKO.......',
  '.......OKKKO.OBBBBO.OKKKO.......',
  '........OOO..OKKKKO..OOO........',
  '.............OSssSO.............',
  '.............OKKKKO.............',
  '.............OO..OO.............',
  '................................',
  '................................',
];

const KING_IDLE_2 = [
  '...............OO...............',
  '....OO........OGWO........OO....',
  '...OWcO......OGssGO......OcWO...',
  '...OccO......OGccGO......OccO...',
  '....OO.....OOSssssSOO.....OO....',
  '..........OSWSSSSSSWSO..........',
  '..........OSKOOOOOOKSO..........',
  '.........OSKOWccccWOKSO.........',
  '.........OSKOCWWWWCOKSO.........',
  '..........OKOOOOOOOOOK..........',
  '......OOOOOSSSSSSSSSSOOOOO......',
  '.....OsWWsSSSKKKKKKSSSsWWsO.....',
  '....OssssSSKKcWWWWcKKSSssssO....',
  '...OsssOKSSKCWWWWWWCKSSKOsssO...',
  '..OcsO.OKSSKKccccccKKSSKO.OscO..',
  '..OcO..OKBBSSSSSSSSSSBBKO..OcO..',
  '..OO...OKBBSSKKKKKKSSBBKO...OO..',
  '......OOKBBSSKccccKSSBBKOO......',
  '......OWcKBSSKccccKSSBKcWO......',
  '......OccKBBSSKKKKSSBBKccO......',
  '......OsOKBBSSSSSSSSBBKOsO......',
  '.......OOKBBBBBBBBBBBBKOO.......',
  '........OKBBBbBBBBbBBBKO........',
  '.......OKBBBBbBBBBbBBBBKO.......',
  '.......OKBBKOBBBBBOKBBKKO.......',
  '.......OKKKO.OBBBBO.OKKKO.......',
  '........OOO..OKKKKO..OOO........',
  '.............OSssSO.............',
  '.............OKKKKO.............',
  '.............OO..OO.............',
  '................................',
  '................................',
];

const KING_IDLE_3 = [
  '...............OO...............',
  '.....OO.......OGWO.......OO.....',
  '....OcWO.....OGssGO.....OWcO....',
  '....OccO.....OGccGO.....OccO....',
  '.....OO....OOSssssSOO....OO.....',
  '..........OSWSSSSSSWSO..........',
  '..........OSKOOOOOOKSO..........',
  '.........OSKOccccccOKSO.........',
  '.........OSKOCWWWWCOKSO.........',
  '..........OKOOOOOOOOOK..........',
  '......OOOOOSSSSSSSSSSOOOOO......',
  '.....OsWWsSSSKKKKKKSSSsWWsO.....',
  '....OssssSSKKccccccKKSSssssO....',
  '...OsssOKSSKCWWWWWWCKSSKOsssO...',
  '..OcsO.OKSSKKccccccKKSSKO.OscO..',
  '..OcO..OKBBSSSSSSSSSSBBKO..OcO..',
  '..OO...OKBBSSKKKKKKSSBBKO...OO..',
  '......OOKBBSSKccccKSSBBKOO......',
  '.....OWcOKBSSKccccKSSBKOWcO.....',
  '.....OccOKBBSSKKKKSSBBKOccO.....',
  '.....OsOOKBBSSSSSSSSBBKOOsO.....',
  '.....OO.OKBBBBBBBBBBBBKO.OO.....',
  '........OKBBBbBBBBbBBBKO........',
  '.......OKBBBBbBBBBbBBBBKO.......',
  '.......OKBBKOBBBBBOKBBKKO.......',
  '.......OKKKO.OBBBBO.OKKKO.......',
  '........OOO..OKKKKO..OOO........',
  '.............OSssSO.............',
  '.............OKKKKO.............',
  '.............OO..OO.............',
  '................................',
  '................................',
];

const KING_WINDUP_0 = [
  '...OO..........OO..........OO...',
  '..OWcO........OGWO........OcWO..',
  '..OccO.......OGssGO.......OccO..',
  '...OO........OGccGO........OO...',
  '...........OOSssssSOO...........',
  '..........OSWSSSSSSWSO..........',
  '..........OSKOOOOOOKSO..........',
  '.........OSKOcWWWWcOKSO.........',
  '.........OSKOWWWWWWWKSO.........',
  '..........OKOOOOOOOOOK..........',
  '.....OOOOOOSSSSSSSSSSOOOOOO.....',
  '....OWccWSSSSKKKKKKSSSSWccWO....',
  '....OssssSSKKcWWWWcKKSSssssO....',
  '....OsssOKSSKCWWWWCKSSKOsssO....',
  '.....OcsOKSSKKccccKKSSKOscO.....',
  '......OOOKBBSSSSSSSSBBKOOO......',
  '.......OKBBSSKKKKKKSSBBKO.......',
  '......OOKBBSSKccccKSSBBKOO......',
  '.....OWcOKBSSKccccKSSBKOWcO.....',
  '.....OccOKBBSSKKKKSSBBKOccO.....',
  '......OsOKBBSSSSSSSSBBKOsO......',
  '.......OOKBBBBBBBBBBBBKOO.......',
  '........OKBBBbBBBBbBBBKO........',
  '.......OKBBBBbBBBBbBBBBKO.......',
  '.......OKBBKOBBBBBOKBBKKO.......',
  '.......OKKKO.OBBBBO.OKKKO.......',
  '........OOO..OKKKKO..OOO........',
  '.............OSssSO.............',
  '.............OKKKKO.............',
  '.............OO..OO.............',
  '................................',
  '................................',
];

const KING_WINDUP_1 = [
  '..OO...........OO...........OO..',
  '.OWWO.........OGWO.........OWWO.',
  '.OWcO........OGWWGO........OcWO.',
  '..OO.........OGccGO.........OO..',
  '...........OOSWWWWWSOO..........',
  '..........OSWSSSSSSWSO..........',
  '..........OSKOOOOOOKSO..........',
  '.........OSKOWWWWWWWKSO.........',
  '.........OSKOWWWWWWWKSO.........',
  '..........OKOOOOOOOOOK..........',
  '....OOOOOOOSSSSSSSSSSOOOOOOO....',
  '...OWccWSSSSSKKKKKKSSSSSWccWO...',
  '...OccsSSSKKKWWWWWWKKKSSSsccO...',
  '....OsssOKSSKCWWWWCKSSKOsssO....',
  '.....OcsOKSSKKWWWWKKSSKOscO.....',
  '......OOOKBBSSSSSSSSBBKOOO......',
  '.......OKBBSSKKKKKKSSBBKO.......',
  '......OOKBBSSKWWWWKSSBBKOO......',
  '.....OWcOKBSSKccccKSSBKOWcO.....',
  '.....OccOKBBSSKKKKSSBBKOccO.....',
  '......OsOKBBSSSSSSSSBBKOsO......',
  '.......OOKBBBBBBBBBBBBKOO.......',
  '........OKBBBbBBBBbBBBKO........',
  '.......OKBBBBbBBBBbBBBBKO.......',
  '.......OKBBKOBBBBBOKBBKKO.......',
  '.......OKKKO.OBBBBO.OKKKO.......',
  '........OOO..OKKKKO..OOO........',
  '.............OSssSO.............',
  '.............OKKKKO.............',
  '.............OO..OO.............',
  '................................',
  '................................',
];

const KING_ATTACK_0 = [
  '..OO...........OO...........OO..',
  '.OWcO.........OGWO.........OcWO.',
  '.OccO........OGssGO........OccO.',
  '.OccO........OGccGO........OccO.',
  '..OO.......OOSssssSOO.......OO..',
  '..........OSWSSSSSSWSO..........',
  '..........OSKOOOOOOKSO..........',
  '.........OSKOcWWWWcOKSO.........',
  '.........OSKOWWWWWWWKSO.........',
  '..........OKOOOOOOOOOK..........',
  '...OOOOOOOSSSSSSSSSSSSOOOOOOO...',
  '..OWccWSSSSSSKKKKKKSSSSSSWccWO..',
  '..OccsSSSKKKKccccccKKKKSSSsccO..',
  '...OsssOKSSKCWWWWWWCKSSKOsssO...',
  '....OcsOKSSKKccccccKKSSKOscO....',
  '.....OOOKBBSSSSSSSSSSBBKOOO.....',
  '.......OKBBSSKKKKKKSSBBKO.......',
  '......OOKBBSSKccccKSSBBKOO......',
  '......OWcKBSSKccccKSSBKcWO......',
  '......OccKBBSSKKKKSSBBKccO......',
  '.......OsKBBSSSSSSSSBBKsO.......',
  '........OKBBBBBBBBBBBBKO........',
  '........OKBBBbBBBBbBBBKO........',
  '.......OKBBBBbBBBBbBBBBKO.......',
  '.......OKBBKOBBBBBOKBBKKO.......',
  '.......OKKKO.OBBBBO.OKKKO.......',
  '........OOO..OKKKKO..OOO........',
  '.............OSssSO.............',
  '.............OKKKKO.............',
  '.............OO..OO.............',
  '................................',
  '................................',
];

const KING_ATTACK_1 = [
  '.OO............OO............OO.',
  'OWcO..........OGWO..........OcWO',
  'OccO.........OGssGO.........OccO',
  '.OO..........OGccGO..........OO.',
  '...........OOSssssSOO...........',
  '..........OSWSSSSSSWSO..........',
  '..........OSKOOOOOOKSO..........',
  '.........OSKOccWWWWcOKSO........'.slice(0, 32),
  '.........OSKOCWWWWCOKSO.........',
  '..........OKOOOOOOOOOK..........',
  '....OOOOOOSSSSSSSSSSSSOOOOOO....',
  '...OsWWsSSSSSKKKKKKSSSSSsWWsO...',
  '...OssssSSKKKccccccKKKSSssssO...',
  '....OsssOKSSKCWWWWCKSSKOsssO....',
  '.....OcsOKSSKKccccKKSSKOscO.....',
  '......OOOKBBSSSSSSSSBBKOOO......',
  '.......OKBBSSKKKKKKSSBBKO.......',
  '.....OO.OKBSSKccccKSSBKOO.OO....',
  '....OWcOOKBSSKccccKSSBKOOcWO....',
  '....OccOOKBBSSKKKKSSBBKOOccO....',
  '.....OsOOKBBSSSSSSSSBBKOOsO.....',
  '......OOOKBBBBBBBBBBBBKOOO......',
  '........OKBBBbBBBBbBBBKO........',
  '.......OKBBBBbBBBBbBBBBKO.......',
  '.......OKBBKOBBBBBOKBBKKO.......',
  '.......OKKKO.OBBBBO.OKKKO.......',
  '........OOO..OKKKKO..OOO........',
  '.............OSssSO.............',
  '.............OKKKKO.............',
  '.............OO..OO.............',
  '................................',
  '................................',
];

const KING_GROGGY_0 = [
  '................................',
  '................................',
  '................................',
  '...............OO...............',
  '..............OGsO..............',
  '...........OOSssssSOO...........',
  '..........OSWSSSSSSWSO..........',
  '..........OSKOOOOOOKSO..........',
  '.........OSKOKCCCCKOKSO.........',
  '.........OSKOCccccCOKSO.........',
  '..........OKOOOOOOOOOK..........',
  '......OOOOOSSSSSSSSSSOOOOO......',
  '.....OsWWsSSSKKKKKKSSSsWWsO.....',
  '....OssssSSKKKCCCCKKKSSssssO....',
  '...OsssOKSSKKCCCCCCKKSSKOsssO...',
  '..OcsO.OKSSKKKKKKKKKKSSKO.OscO..',
  '..OO...OKBBSSSSSSSSSSBBKO..OO...',
  '.......OKBBSSKKKKKKSSBBKO.......',
  '.......OKBBSSKCCCCKSSBBKO.......',
  '.......OKBBBBBBBBBBBBBBKO.......',
  '.......OKBBBbBBBBBBbBBBKO.......',
  '.......OKBBKOBBBBBOKBBKKO.......',
  '.......OKKKO.OKKKKO.OKKKO.......',
  '........OOO..OSssSO..OOO........',
  '.............OKKKKO.............',
  '.............OO..OO.............',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
];

const KING_GROGGY_1 = [
  '................................',
  '................................',
  '................................',
  '................................',
  '...............OO...............',
  '..............OGsO..............',
  '...........OOSssssSOO...........',
  '..........OSWSSSSSSWSO..........',
  '..........OSKOOOOOOKSO..........',
  '.........OSKOKCCCCKOKSO.........',
  '.........OSKOCccccCOKSO.........',
  '..........OKOOOOOOOOOK..........',
  '......OOOOOSSSSSSSSSSOOOOO......',
  '.....OsWWsSSSKKKKKKSSSsWWsO.....',
  '....OssssSSKKKCCCCKKKSSssssO....',
  '...OsssOKSSKKKKKKKKKKSSKOsssO...',
  '..OcsO.OKSSKKKKKKKKKKSSKO.OscO..',
  '..OO...OKBBSSSSSSSSSSBBKO..OO...',
  '.......OKBBSSKKKKKKSSBBKO.......',
  '.......OKBBSSKKKKKKSSBBKO.......',
  '.......OKBBBBBBBBBBBBBBKO.......',
  '.......OKBBBbBBBBBBbBBBKO.......',
  '.......OKBBKOBBBBBOKBBKKO.......',
  '.......OKKKO.OKKKKO.OKKKO.......',
  '........OOO..OSssSO..OOO........',
  '.............OKKKKO.............',
  '.............OO..OO.............',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
];

// ============================================================
// PROJECTILE SPRITES
// ============================================================
const BULLET_MATRICES: Record<string, { rows: string[]; palette: Palette }> = {
  player: {
    palette: { O: '#083344', c: '#22d3ee', W: '#ecfeff' },
    rows: [
      '..OO..',
      '.OccO.',
      'OcWWcO',
      'OcWWcO',
      '.OccO.',
      '..OO..',
    ],
  },
  enemy_none: {
    palette: { O: '#2d060b', R: '#ef4444', o: '#fb923c', W: '#fef2f2' },
    rows: [
      '..OOO..',
      '.ORRRO.',
      'ORoWoRO',
      'ORWWWR0'.replace('0', 'O'),
      'ORoWoRO',
      '.ORRRO.',
      '..OOO..',
    ],
  },
  fire: {
    palette: { O: '#3b0704', R: '#dc2626', F: '#f97316', Y: '#fde047', W: '#fffbeb' },
    rows: [
      '...OOO...',
      '..ORFRO..',
      '.ORFYFRO.',
      'ORFYWYFRO',
      'ORFWYWFRO',
      'ORFYWYFRO',
      '.ORFYFRO.',
      '..ORFRO..',
      '...OOO...',
    ],
  },
  ice: {
    palette: { O: '#082f49', B: '#0284c7', C: '#38bdf8', W: '#f0f9ff' },
    rows: [
      '....O....',
      '...OBO...',
      '..OBCBO..',
      '.OBCWCBO.',
      'OBCWVWCBO'.replace('V', 'W'),
      '.OBCWCBO.',
      '..OBCBO..',
      '...OBO...',
      '....O....',
    ],
  },
  lightning: {
    palette: { O: '#1e0936', P: '#9333ea', Y: '#facc15', W: '#fefce8' },
    rows: [
      '....OO...',
      '...OYYO..',
      '..OYYPO..',
      '.OPYWYYO.',
      'OPYWWWYPO',
      '.OYYWYPO.',
      '..OPYYO..',
      '..OYYO...',
      '...OO....',
    ],
  },
  void: {
    palette: { O: '#05020a', P: '#7e22ce', M: '#e879f9', D: '#090314' },
    rows: [
      '...OOOO...',
      '..OPMMPO..',
      '.OPDDDDPO.',
      'OPMDDDDMPO',
      'OMDDDDDDMO',
      'OMDDDDDDMO',
      'OPMDDDDMPO',
      '.OPDDDDPO.',
      '..OPMMPO..',
      '...OOOO...',
    ],
  },
  reflected: {
    palette: { O: '#082f49', C: '#0ea5e9', c: '#7dd3fc', W: '#ffffff' },
    rows: [
      '....O....',
      '...OcO...',
      '.OOCWCOO.',
      '.OCcWcCO.',
      'OcWWWWWC0'.replace('0', 'O'),
      '.OCcWcCO.',
      '.OOCWCOO.',
      '...OcO...',
      '....O....',
    ],
  },
  just_reflected: {
    palette: { O: '#1e1b4b', G: '#facc15', c: '#67e8f9', W: '#ffffff' },
    rows: [
      '....O....',
      '...OGO...',
      '.OOGWGOO.',
      '.OGcWcGO.',
      'OGWWWWWG0'.replace('0', 'O'),
      '.OGcWcGO.',
      '.OOGWGOO.',
      '...OGO...',
      '....O....',
    ],
  },
  unreflectable: {
    palette: { O: '#090205', K: '#4c0519', R: '#be123c', X: '#1c050d', M: '#fb7185' },
    rows: [
      'O...OO...O',
      '.O.ORKO.O.',
      '..ORXXRO..',
      '.ORXMMXRO.',
      'ORXMMMMXRO',
      'ORXMMMMXRO',
      '.ORXMMXRO.',
      '..ORXXRO..',
      '.O.OKRO.O.',
      'O...OO...O',
    ],
  },
};

// ============================================================
// TUTORIAL MIRROR TURRET (24x24)
// ============================================================
const TURRET_PALETTE: Palette = {
  O: '#05070e', // outline
  S: '#334155', // stone body
  s: '#1e293b', // stone shadow
  h: '#64748b', // stone highlight
  C: '#0891b2', // mirror crystal
  c: '#67e8f9', // bright crystal
  W: '#f0fdfa', // core glint
  G: '#c8a66a', // brass trim
  R: '#fb7185', // charge crimson
};

const TURRET_IDLE_0 = [
  '..........OOOO..........',
  '.........OcWWcO.........',
  '........OcCCCCcO........',
  '........OCcWWcCO........',
  '.........OCccCO.........',
  '......OOOOOGGOOOOO......',
  '.....OhSSSSSSSSSShO.....',
  '....OhSShGGGGGGhSShO....',
  '....OShGOOOOOOOOGhSO....',
  '....OShGOCCCCCCOGhSO....',
  '....OShGOCcWWcCOGhSO....',
  '....OShGOCcWWcCOGhSO....',
  '....OShGOCCCCCCOGhSO....',
  '....OShGOOOOOOOOGhSO....',
  '....OhSSGGGGGGGGSShO....',
  '.....OhSSssssssSShO.....',
  '......OOSssssssSOO......',
  '.....OhSSsGGGGsSShO.....',
  '....OhSSSssssssSSShO....',
  '....OSSSSssssssSSSSO....',
  '...OsssssOOOOOOsssssO...',
  '...OOOOOOOOOOOOOOOOOO...',
  '........................',
  '........................',
];

const TURRET_IDLE_1 = [
  '........................',
  '..........OOOO..........',
  '.........OWccWO.........',
  '........OCCWWCCO........',
  '........OCcWWcCO........',
  '......OOOOOGGOOOOO......',
  '.....OhSSSSSSSSSShO.....',
  '....OhSShGGGGGGhSShO....',
  '....OShGOOOOOOOOGhSO....',
  '....OShGOCcCCcCOGhSO....',
  '....OShGOCWWWWCOGhSO....',
  '....OShGOCWWWWCOGhSO....',
  '....OShGOCcCCcCOGhSO....',
  '....OShGOOOOOOOOGhSO....',
  '....OhSSGGGGGGGGSShO....',
  '.....OhSSssssssSShO.....',
  '......OOSssssssSOO......',
  '.....OhSSsGGGGsSShO.....',
  '....OhSSSssssssSSShO....',
  '....OSSSSssssssSSSSO....',
  '...OsssssOOOOOOsssssO...',
  '...OOOOOOOOOOOOOOOOOO...',
  '........................',
  '........................',
];

const TURRET_CHARGE = [
  '..........OOOO..........',
  '.........OWWWWc.........',
  '........OWRRRRWO........',
  '........OCWWWWCO........',
  '.........OCccCO.........',
  '......OOOOOGGOOOOO......',
  '.....OhSSSSSSSSSShO.....',
  '....OhSShGGGGGGhSShO....',
  '....OShGOOOOOOOOGhSO....',
  '....OShGORWWWWROGhSO....',
  '....OShGORWWWWROGhSO....',
  '....OShGORWWWWROGhSO....',
  '....OShGORWWWWROGhSO....',
  '....OShGOOOOOOOOGhSO....',
  '....OhSSGGGGGGGGSShO....',
  '.....OhSSssssssSShO.....',
  '......OOSssssssSOO......',
  '.....OhSSsGGGGsSShO.....',
  '....OhSSSssssssSSShO....',
  '....OSSSSssssssSSSSO....',
  '...OsssssOOOOOOsssssO...',
  '...OOOOOOOOOOOOOOOOOO...',
  '........................',
  '........................',
];

export interface BossSpriteSet {
  idle: HTMLCanvasElement[];
  windup: HTMLCanvasElement[];
  attack: HTMLCanvasElement[];
  groggy: HTMLCanvasElement[];
  flash: HTMLCanvasElement;
}

export interface TurretSpriteSet {
  idle: HTMLCanvasElement[];
  charge: HTMLCanvasElement;
  flash: HTMLCanvasElement;
}

export interface SpriteBank {
  player: HTMLCanvasElement[];
  playerWalk: HTMLCanvasElement[];
  playerCast: HTMLCanvasElement[];
  playerReflect: HTMLCanvasElement[];
  playerDash: HTMLCanvasElement[];
  playerFlash: HTMLCanvasElement;
  tutorialTurret: TurretSpriteSet;
  bosses: Record<number, BossSpriteSet>;
  bullets: Record<string, HTMLCanvasElement>;
  arenas: Record<number, HTMLCanvasElement>;
}

interface ArenaTheme {
  bg: string;
  tileA: string;
  tileB: string;
  tileAlt: string;
  grout: string;
  wallBase: string;
  wallBrickA: string;
  wallBrickB: string;
  wallHighlight: string;
  wallShadow: string;
  mortar: string;
  pillarBase: string;
  pillarHighlight: string;
  pillarShadow: string;
  rune: string;
  torch: string;
  torchGlow: string;
}

function drawBrickBlock(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  highlight: string,
  shadow: string,
  mortar: string
): void {
  ctx.fillStyle = mortar;
  ctx.fillRect(x, y, w, h);
  if (w <= 2 || h <= 2) return;
  ctx.fillStyle = fill;
  ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
  ctx.fillStyle = highlight;
  ctx.fillRect(x + 1, y + 1, w - 2, 1);
  ctx.fillRect(x + 1, y + 1, 1, h - 2);
  ctx.fillStyle = shadow;
  ctx.fillRect(x + 1, y + h - 2, w - 2, 1);
  ctx.fillRect(x + w - 2, y + 1, 1, h - 2);
}

function drawStonePillar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  t: ArenaTheme,
  castFloorShadow = true
): void {
  // Capital
  ctx.fillStyle = t.mortar;
  ctx.fillRect(x - 1, y, w + 2, 4);
  ctx.fillStyle = t.pillarHighlight;
  ctx.fillRect(x, y + 1, w, 1);
  ctx.fillStyle = t.pillarBase;
  ctx.fillRect(x, y + 2, w, 1);

  // Fluted vertical shaft
  ctx.fillStyle = t.mortar;
  ctx.fillRect(x, y + 4, w, Math.max(2, h - 8));
  ctx.fillStyle = t.pillarBase;
  ctx.fillRect(x + 1, y + 4, w - 2, Math.max(2, h - 8));
  ctx.fillStyle = t.pillarHighlight;
  ctx.fillRect(x + 1, y + 4, 2, Math.max(2, h - 8));
  ctx.fillStyle = t.pillarShadow;
  ctx.fillRect(x + w - 3, y + 4, 2, Math.max(2, h - 8));
  // Fluted groove down the middle
  ctx.fillStyle = t.mortar;
  ctx.fillRect(x + Math.floor(w / 2), y + 5, 1, Math.max(1, h - 10));

  // Base plinth
  const by = y + h - 4;
  ctx.fillStyle = t.mortar;
  ctx.fillRect(x - 1, by, w + 2, 4);
  ctx.fillStyle = t.pillarHighlight;
  ctx.fillRect(x, by + 1, w, 1);
  ctx.fillStyle = t.pillarShadow;
  ctx.fillRect(x, by + 2, w, 1);

  // Cast shadow onto arena floor below
  if (castFloorShadow) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
    ctx.fillRect(x - 1, by + 4, w + 2, 3);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
    ctx.fillRect(x, by + 7, w, 2);
  }
}

function drawLavaFissure(
  ctx: CanvasRenderingContext2D,
  points: Array<[number, number]>
): void {
  // Subtle dithered magma heat along crack joints
  ctx.save();
  ctx.fillStyle = '#f97316';
  ctx.globalAlpha = 0.14;
  for (let i = 0; i < points.length; i++) {
    drawDitheredCircle(ctx, points[i][0], points[i][1], 14, 0.85);
  }
  ctx.restore();

  // Charred obsidian rim
  ctx.fillStyle = '#070408';
  for (let i = 0; i < points.length - 1; i++) {
    drawPixelLine(ctx, points[i][0], points[i][1], points[i + 1][0], points[i + 1][1], 3);
  }
  // Deep glowing lava core
  ctx.fillStyle = '#c2410c';
  for (let i = 0; i < points.length - 1; i++) {
    drawPixelLine(ctx, points[i][0], points[i][1], points[i + 1][0], points[i + 1][1], 1);
  }
  // Hot ember pockets along fissure
  for (let i = 0; i < points.length - 1; i++) {
    const [x0, y0] = points[i];
    const [x1, y1] = points[i + 1];
    const mx = Math.round((x0 + x1) * 0.5);
    const my = Math.round((y0 + y1) * 0.5);
    ctx.fillStyle = '#fb923c';
    ctx.fillRect(mx - 1, my, 3, 1);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(mx, my, 1, 1);
    ctx.fillStyle = '#fb923c';
    ctx.fillRect(x0, y0, 2, 1);
  }
}

function drawIcePatchAndCracks(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number
): void {
  ctx.save();
  ctx.fillStyle = '#38bdf8';
  ctx.globalAlpha = 0.14;
  drawDitheredCircle(ctx, cx, cy, Math.max(rx, ry), 0.9);
  ctx.restore();

  // Frosted stone glaze
  ctx.fillStyle = 'rgba(125, 211, 252, 0.15)';
  for (let dy = -ry; dy <= ry; dy++) {
    const w = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry))));
    if (w > 1) ctx.fillRect(cx - w, cy + dy, w * 2, 1);
  }

  // Crystalline frost fracture lines
  ctx.fillStyle = 'rgba(186, 230, 253, 0.42)';
  drawPixelLine(ctx, cx - rx + 3, cy - 2, cx + rx - 4, cy + 3, 1);
  drawPixelLine(ctx, cx - 2, cy - ry + 3, cx + 4, cy + ry - 3, 1);
  ctx.fillStyle = '#e0f2fe';
  ctx.fillRect(cx - 1, cy - 1, 2, 2);
  ctx.fillRect(cx + Math.round(rx * 0.45), cy - 3, 2, 1);
  ctx.fillRect(cx - Math.round(rx * 0.4), cy + 4, 1, 2);
}

function drawWallCrystalCluster(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  dirY: 1 | -1,
  scale = 1
): void {
  const s = scale;
  const spikes = [
    { ox: -4 * s, h: 7 * s, w: 3 },
    { ox: 0, h: 11 * s, w: 4 },
    { ox: 4 * s, h: 6 * s, w: 3 },
  ];
  for (const sp of spikes) {
    const tipY = y + dirY * sp.h;
    const baseL = Math.round(x + sp.ox - sp.w);
    const baseR = Math.round(x + sp.ox + sp.w);
    const tipX = Math.round(x + sp.ox);
    ctx.fillStyle = '#082f49';
    drawPixelPolygon(
      ctx,
      [
        [baseL, y],
        [tipX, tipY],
        [baseR, y],
      ],
      true,
      1
    );
    // Fill crystal interior
    const steps = Math.max(2, Math.abs(tipY - y));
    for (let i = 0; i < steps; i++) {
      const t = i / steps;
      const py = Math.round(y + dirY * i);
      const lx = Math.round(baseL + (tipX - baseL) * t);
      const rx = Math.round(baseR + (tipX - baseR) * t);
      const span = Math.max(1, rx - lx);
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(lx, py, span, 1);
      ctx.fillStyle = '#7dd3fc';
      ctx.fillRect(lx, py, Math.max(1, Math.floor(span * 0.45)), 1);
    }
    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(tipX, tipY, 1, 1);
  }
}

function drawSideWallCrystalCluster(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  dirX: 1 | -1,
  scale = 1
): void {
  const s = scale;
  const spikes = [
    { oy: -4 * s, len: 7 * s, w: 3 },
    { oy: 0, len: 11 * s, w: 4 },
    { oy: 4 * s, len: 6 * s, w: 3 },
  ];
  for (const sp of spikes) {
    const tipX = Math.round(x + dirX * sp.len);
    const baseT = Math.round(y + sp.oy - sp.w);
    const baseB = Math.round(y + sp.oy + sp.w);
    const tipY = Math.round(y + sp.oy);
    ctx.fillStyle = '#082f49';
    drawPixelPolygon(
      ctx,
      [
        [x, baseT],
        [tipX, tipY],
        [x, baseB],
      ],
      true,
      1
    );
    // Fill crystal interior extending perpendicular from the vertical wall
    const steps = Math.max(2, Math.abs(tipX - x));
    for (let i = 0; i < steps; i++) {
      const t = i / steps;
      const px = Math.round(x + dirX * i);
      const ty = Math.round(baseT + (tipY - baseT) * t);
      const by = Math.round(baseB + (tipY - baseB) * t);
      const span = Math.max(1, by - ty);
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(px, ty, 1, span);
      ctx.fillStyle = '#7dd3fc';
      ctx.fillRect(px, ty, 1, Math.max(1, Math.floor(span * 0.45)));
    }
    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(tipX, tipY, 1, 1);
  }
}

function drawVoidRift(
  ctx: CanvasRenderingContext2D,
  points: Array<[number, number]>
): void {
  ctx.save();
  ctx.fillStyle = '#a855f7';
  ctx.globalAlpha = 0.14;
  for (const [px, py] of points) {
    drawDitheredCircle(ctx, px, py, 16, 0.85);
  }
  ctx.restore();

  // Outer eldritch magenta rim
  ctx.fillStyle = '#6b21a8';
  for (let i = 0; i < points.length - 1; i++) {
    drawPixelLine(ctx, points[i][0], points[i][1], points[i + 1][0], points[i + 1][1], 4);
  }
  // Pitch-black abyssal core
  ctx.fillStyle = '#030108';
  for (let i = 0; i < points.length - 1; i++) {
    drawPixelLine(ctx, points[i][0], points[i][1], points[i + 1][0], points[i + 1][1], 2);
  }
  // Violet energy sparks along tear edges
  for (let i = 0; i < points.length; i++) {
    const [px, py] = points[i];
    ctx.fillStyle = '#e879f9';
    ctx.fillRect(px - 2, py - 2, 1, 1);
    ctx.fillRect(px + 2, py + 1, 1, 1);
    ctx.fillStyle = '#c084fc';
    ctx.fillRect(px, py, 1, 1);
  }
}

function drawMirrorShardFloor(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  tilt = 1
): void {
  ctx.save();
  ctx.fillStyle = '#38bdf8';
  ctx.globalAlpha = 0.11;
  drawDitheredCircle(ctx, cx, cy, Math.max(rx, ry) + 6, 0.85);
  ctx.restore();

  const verts: Array<[number, number]> = [
    [cx - rx, cy + 2 * tilt],
    [cx - 2, cy - ry],
    [cx + rx, cy - 3 * tilt],
    [cx + 3, cy + ry],
  ];

  // Fill dark mirror glass body
  const minY = cy - ry;
  const maxY = cy + ry;
  for (let y = minY; y <= maxY; y++) {
    const t = Math.abs(y - cy) / Math.max(1, ry);
    const halfW = Math.max(1, Math.round(rx * (1 - t * 0.72)));
    ctx.fillStyle = (y - minY) < ry ? '#172554' : '#0f172a';
    ctx.fillRect(cx - halfW, y, halfW * 2, 1);
  }

  // Cracked silver bevel outline
  ctx.fillStyle = '#64748b';
  drawPixelPolygon(ctx, verts, true, 1);

  // Specular cyan mirror glint + spiderweb fracture
  ctx.fillStyle = 'rgba(103, 232, 249, 0.45)';
  drawPixelLine(ctx, cx - rx + 3, cy + 1, cx + 2, cy - ry + 2, 1);
  ctx.fillStyle = '#e0f2fe';
  ctx.fillRect(cx - 2, cy - 2, 2, 1);
  ctx.fillStyle = '#070b14';
  drawPixelLine(ctx, cx, cy, cx + rx - 2, cy + 2, 1);
  drawPixelLine(ctx, cx, cy, cx - 3, cy + ry - 1, 1);
  // Outer stone hairline cracks
  ctx.fillStyle = 'rgba(148, 163, 184, 0.25)';
  drawPixelLine(ctx, verts[0][0], verts[0][1], verts[0][0] - 6, verts[0][1] + 4, 1);
  drawPixelLine(ctx, verts[2][0], verts[2][1], verts[2][0] + 7, verts[2][1] - 3, 1);
}

function buildArenaBackground(stageId: number): HTMLCanvasElement {
  const c = makeCanvas(GAME_WIDTH, GAME_HEIGHT);
  const ctx = c.getContext('2d')!;

  const themes: Record<number, ArenaTheme> = {
    0: {
      bg: '#0b0a10',
      tileA: '#13111c',
      tileB: '#161320',
      tileAlt: '#1a1523',
      grout: '#09080d',
      wallBase: '#1b151e',
      wallBrickA: '#29202b',
      wallBrickB: '#221a24',
      wallHighlight: '#473645',
      wallShadow: '#120d14',
      mortar: '#09070c',
      pillarBase: '#302531',
      pillarHighlight: '#543f4f',
      pillarShadow: '#18121b',
      rune: 'rgba(249, 115, 22, 0.16)',
      torch: '#f97316',
      torchGlow: '#fb923c',
    },
    1: {
      bg: '#070c17',
      tileA: '#0e1729',
      tileB: '#101b30',
      tileAlt: '#14223b',
      grout: '#060a14',
      wallBase: '#0f172a',
      wallBrickA: '#1c2b45',
      wallBrickB: '#162238',
      wallHighlight: '#38527a',
      wallShadow: '#0a1120',
      mortar: '#050914',
      pillarBase: '#223452',
      pillarHighlight: '#4b6c99',
      pillarShadow: '#0d1628',
      rune: 'rgba(56, 189, 248, 0.16)',
      torch: '#38bdf8',
      torchGlow: '#7dd3fc',
    },
    2: {
      bg: '#080612',
      tileA: '#120d24',
      tileB: '#150f2b',
      tileAlt: '#1a1235',
      grout: '#07040e',
      wallBase: '#150a2e',
      wallBrickA: '#26144a',
      wallBrickB: '#1e103b',
      wallHighlight: '#4c2882',
      wallShadow: '#0d061f',
      mortar: '#06030d',
      pillarBase: '#2d1857',
      pillarHighlight: '#6b3fa8',
      pillarShadow: '#110726',
      rune: 'rgba(192, 132, 252, 0.17)',
      torch: '#c084fc',
      torchGlow: '#e879f9',
    },
    3: {
      bg: '#060813',
      tileA: '#0d1326',
      tileB: '#111931',
      tileAlt: '#162140',
      grout: '#050710',
      wallBase: '#131b30',
      wallBrickA: '#222f4f',
      wallBrickB: '#1b2540',
      wallHighlight: '#465c8a',
      wallShadow: '#0c1221',
      mortar: '#050812',
      pillarBase: '#28385c',
      pillarHighlight: '#647da8',
      pillarShadow: '#0f1729',
      rune: 'rgba(103, 232, 249, 0.18)',
      torch: '#67e8f9',
      torchGlow: '#a5f3fc',
    },
  };

  const t = themes[stageId] ?? themes[0];
  ctx.fillStyle = t.bg;
  ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

  // 1. Tiled stone floor (16x16 pixel slabs with weathered stone variation)
  const tileSize = 16;
  for (let y = ARENA_MARGIN_TOP; y < GAME_HEIGHT - ARENA_MARGIN_BOTTOM; y += tileSize) {
    for (let x = ARENA_MARGIN_X; x < GAME_WIDTH - ARENA_MARGIN_X; x += tileSize) {
      const idx = ((x / tileSize) | 0) + ((y / tileSize) | 0);
      const hash = ((x * 73 + y * 139) % 17);
      ctx.fillStyle = hash === 5 ? t.tileAlt : idx % 2 === 0 ? t.tileA : t.tileB;
      ctx.fillRect(x, y, tileSize, tileSize);

      // Grout lines
      ctx.fillStyle = t.grout;
      ctx.fillRect(x, y, tileSize, 1);
      ctx.fillRect(x, y, 1, tileSize);

      // Subtle bevel edge on weathered slabs
      if (hash % 4 === 0) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
        ctx.fillRect(x + 1, y + 1, tileSize - 2, 1);
      }

      // Pixel stone crack / pebble details
      if (hash < 3) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
        ctx.fillRect(x + 3 + hash, y + 5, 3, 1);
      } else if (hash === 7) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
        ctx.fillRect(x + 8, y + 10, 4, 1);
        ctx.fillRect(x + 11, y + 11, 2, 1);
      } else if (hash === 13) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
        ctx.fillRect(x + 4, y + 4, 2, 2);
      }
    }
  }

  // 2. Boss-Specific Floor Details (clipped strictly inside playable arena floor)
  ctx.save();
  ctx.beginPath();
  ctx.rect(
    ARENA_MARGIN_X,
    ARENA_MARGIN_TOP,
    GAME_WIDTH - ARENA_MARGIN_X * 2,
    GAME_HEIGHT - ARENA_MARGIN_TOP - ARENA_MARGIN_BOTTOM
  );
  ctx.clip();

  if (stageId === 0) {
    // Ashen Warden: Cracked lava fissures
    drawLavaFissure(ctx, [
      [40, 48],
      [76, 66],
      [110, 92],
    ]);
    drawLavaFissure(ctx, [
      [76, 66],
      [66, 98],
    ]);
    drawLavaFissure(ctx, [
      [438, 52],
      [398, 70],
      [366, 94],
    ]);
    drawLavaFissure(ctx, [
      [398, 70],
      [414, 100],
    ]);
    drawLavaFissure(ctx, [
      [46, 228],
      [88, 206],
      [126, 186],
    ]);
    drawLavaFissure(ctx, [
      [432, 224],
      [388, 204],
      [352, 182],
    ]);
    drawLavaFissure(ctx, [
      [28, 138],
      [54, 144],
      [74, 136],
    ]);
    drawLavaFissure(ctx, [
      [452, 142],
      [424, 132],
      [402, 144],
    ]);
  } else if (stageId === 1) {
    // Frost Witch: Frozen glacial floor patches
    drawIcePatchAndCracks(ctx, 74, 70, 26, 18);
    drawIcePatchAndCracks(ctx, 404, 72, 24, 16);
    drawIcePatchAndCracks(ctx, 82, 206, 28, 18);
    drawIcePatchAndCracks(ctx, 398, 204, 25, 17);
    drawIcePatchAndCracks(ctx, 240, 56, 22, 12);
  } else if (stageId === 2) {
    // Abyssal Watcher: Jagged void rifts
    drawVoidRift(ctx, [
      [54, 62],
      [86, 78],
      [108, 68],
      [128, 86],
    ]);
    drawVoidRift(ctx, [
      [422, 66],
      [392, 82],
      [366, 74],
    ]);
    drawVoidRift(ctx, [
      [60, 214],
      [96, 198],
      [124, 210],
    ]);
    drawVoidRift(ctx, [
      [416, 212],
      [382, 196],
      [354, 206],
    ]);
    drawVoidRift(ctx, [
      [40, 142],
      [64, 134],
      [82, 148],
    ]);
    drawVoidRift(ctx, [
      [440, 138],
      [416, 146],
      [398, 132],
    ]);
  } else {
    // Mirror King: Shattered reflective mirror shards embedded in floor
    drawMirrorShardFloor(ctx, 76, 70, 14, 10, 1);
    drawMirrorShardFloor(ctx, 404, 72, 13, 9, -1);
    drawMirrorShardFloor(ctx, 82, 208, 15, 10, -1);
    drawMirrorShardFloor(ctx, 398, 206, 14, 9, 1);
    drawMirrorShardFloor(ctx, 52, 140, 10, 13, 1);
    drawMirrorShardFloor(ctx, 428, 140, 10, 13, -1);
  }

  // 3. Central arcane magic circle (crisp pixel raster geometry)
  const cx = GAME_WIDTH / 2;
  const cy = (ARENA_MARGIN_TOP + (GAME_HEIGHT - ARENA_MARGIN_BOTTOM)) / 2;
  ctx.fillStyle = t.rune;
  for (const r of [34, 58, 86]) {
    drawPixelCircle(ctx, cx, cy, r, 1);
  }
  for (let i = 0; i < 8; i++) {
    const rad = (i * Math.PI) / 4;
    const x1 = Math.round(cx + Math.cos(rad) * 34);
    const y1 = Math.round(cy + Math.sin(rad) * 34);
    const x2 = Math.round(cx + Math.cos(rad) * 86);
    const y2 = Math.round(cy + Math.sin(rad) * 86);
    drawPixelLine(ctx, x1, y1, x2, y2, 1);
    ctx.fillRect(Math.round(cx + Math.cos(rad) * 58) - 1, Math.round(cy + Math.sin(rad) * 58) - 1, 3, 3);
  }

  // 4. Perimeter floor ambient occlusion (stepped + dithered wall drop-shadow)
  ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
  ctx.fillRect(ARENA_MARGIN_X, ARENA_MARGIN_TOP, GAME_WIDTH - ARENA_MARGIN_X * 2, 2);
  ctx.fillRect(ARENA_MARGIN_X, ARENA_MARGIN_TOP, 2, GAME_HEIGHT - ARENA_MARGIN_TOP - ARENA_MARGIN_BOTTOM);
  ctx.fillRect(GAME_WIDTH - ARENA_MARGIN_X - 2, ARENA_MARGIN_TOP, 2, GAME_HEIGHT - ARENA_MARGIN_TOP - ARENA_MARGIN_BOTTOM);

  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  for (let x = ARENA_MARGIN_X; x < GAME_WIDTH - ARENA_MARGIN_X; x++) {
    if ((x & 1) === 0) ctx.fillRect(x, ARENA_MARGIN_TOP + 2, 1, 1);
    if ((x & 3) === 0) ctx.fillRect(x, ARENA_MARGIN_TOP + 3, 1, 1);
  }
  for (let y = ARENA_MARGIN_TOP; y < GAME_HEIGHT - ARENA_MARGIN_BOTTOM; y++) {
    if ((y & 1) === 0) {
      ctx.fillRect(ARENA_MARGIN_X + 2, y, 1, 1);
      ctx.fillRect(GAME_WIDTH - ARENA_MARGIN_X - 3, y, 1, 1);
    }
  }
  ctx.restore();

  // 5. Stone Brick Masonry Walls
  // Top Wall (3 staggered brick courses + cornice ledge)
  ctx.fillStyle = t.wallBase;
  ctx.fillRect(0, 0, GAME_WIDTH, ARENA_MARGIN_TOP);
  const topCourses = [
    { y: 0, h: 9, w: 24, offset: 0 },
    { y: 8, h: 10, w: 24, offset: 12 },
    { y: 17, h: 10, w: 24, offset: 4 },
  ];
  for (const row of topCourses) {
    let idx = 0;
    for (let x = -row.offset; x < GAME_WIDTH; x += row.w) {
      const brickFill = (idx + row.y) % 2 === 0 ? t.wallBrickA : t.wallBrickB;
      drawBrickBlock(ctx, x, row.y, row.w, row.h, brickFill, t.wallHighlight, t.wallShadow, t.mortar);
      idx++;
    }
  }
  // Top wall bottom cornice trim
  ctx.fillStyle = t.wallHighlight;
  ctx.fillRect(0, ARENA_MARGIN_TOP - 4, GAME_WIDTH, 1);
  ctx.fillStyle = t.wallBrickA;
  ctx.fillRect(0, ARENA_MARGIN_TOP - 3, GAME_WIDTH, 2);
  ctx.fillStyle = '#04050a';
  ctx.fillRect(0, ARENA_MARGIN_TOP - 1, GAME_WIDTH, 1);

  // Bottom Wall (beveled parapet + brick courses)
  const botY = GAME_HEIGHT - ARENA_MARGIN_BOTTOM;
  ctx.fillStyle = t.wallBase;
  ctx.fillRect(0, botY, GAME_WIDTH, ARENA_MARGIN_BOTTOM);
  ctx.fillStyle = t.wallHighlight;
  ctx.fillRect(0, botY, GAME_WIDTH, 1);
  ctx.fillStyle = t.wallBrickA;
  ctx.fillRect(0, botY + 1, GAME_WIDTH, 2);
  ctx.fillStyle = t.mortar;
  ctx.fillRect(0, botY + 3, GAME_WIDTH, 1);
  for (let rowIdx = 0; rowIdx < 2; rowIdx++) {
    const y = botY + 3 + rowIdx * 8;
    const off = rowIdx * 12;
    let bi = 0;
    for (let x = -off; x < GAME_WIDTH; x += 24) {
      drawBrickBlock(
        ctx,
        x,
        y,
        24,
        9,
        (bi + rowIdx) % 2 === 0 ? t.wallBrickA : t.wallBrickB,
        t.wallHighlight,
        t.wallShadow,
        t.mortar
      );
      bi++;
    }
  }

  // Side Walls (stacked stone blocks + inner stone rim)
  ctx.fillStyle = t.wallBase;
  ctx.fillRect(0, ARENA_MARGIN_TOP, ARENA_MARGIN_X, GAME_HEIGHT - ARENA_MARGIN_TOP - ARENA_MARGIN_BOTTOM);
  ctx.fillRect(
    GAME_WIDTH - ARENA_MARGIN_X,
    ARENA_MARGIN_TOP,
    ARENA_MARGIN_X,
    GAME_HEIGHT - ARENA_MARGIN_TOP - ARENA_MARGIN_BOTTOM
  );
  for (let y = ARENA_MARGIN_TOP; y < botY; y += 12) {
    const even = ((y / 12) | 0) % 2 === 0;
    const fill = even ? t.wallBrickA : t.wallBrickB;
    drawBrickBlock(ctx, 0, y, ARENA_MARGIN_X - 2, 12, fill, t.wallHighlight, t.wallShadow, t.mortar);
    drawBrickBlock(
      ctx,
      GAME_WIDTH - ARENA_MARGIN_X + 2,
      y,
      ARENA_MARGIN_X - 2,
      12,
      fill,
      t.wallHighlight,
      t.wallShadow,
      t.mortar
    );
  }
  // Inner side wall rims
  ctx.fillStyle = t.wallHighlight;
  ctx.fillRect(ARENA_MARGIN_X - 2, ARENA_MARGIN_TOP - 3, 2, botY - ARENA_MARGIN_TOP + 4);
  ctx.fillRect(GAME_WIDTH - ARENA_MARGIN_X, ARENA_MARGIN_TOP - 3, 2, botY - ARENA_MARGIN_TOP + 4);
  ctx.fillStyle = '#04050a';
  ctx.fillRect(ARENA_MARGIN_X, ARENA_MARGIN_TOP, 1, botY - ARENA_MARGIN_TOP);
  ctx.fillRect(GAME_WIDTH - ARENA_MARGIN_X - 1, ARENA_MARGIN_TOP, 1, botY - ARENA_MARGIN_TOP);

  // 6. Carved Stone Pillars (top colonnade + side pilasters)
  const topPillars = [12, 86, 146, 235, 324, 384, 458];
  for (const px of topPillars) {
    drawStonePillar(ctx, px, 2, 10, 27, t, true);
  }
  for (const py of [82, 134, 186]) {
    drawStonePillar(ctx, 4, py, 10, 14, t, false);
    drawStonePillar(ctx, GAME_WIDTH - 14, py, 10, 14, t, false);
  }

  // 7. Boss-Specific Wall Props
  if (stageId === 0) {
    // Scorched cracks on stone walls
    ctx.fillStyle = '#070408';
    drawPixelLine(ctx, 52, 4, 60, 16, 1);
    drawPixelLine(ctx, 418, 6, 410, 22, 1);
    ctx.fillStyle = '#ea580c';
    ctx.fillRect(55, 10, 1, 2);
    ctx.fillRect(414, 14, 1, 2);
  } else if (stageId === 1) {
    // Crystalline ice shards protruding perpendicular from top & side walls
    drawWallCrystalCluster(ctx, 36, 28, 1, 1);
    drawWallCrystalCluster(ctx, 118, 28, 1, 1);
    drawWallCrystalCluster(ctx, 360, 28, 1, 1);
    drawWallCrystalCluster(ctx, 444, 28, 1, 1);
    drawSideWallCrystalCluster(ctx, 22, 112, 1, 1);
    drawSideWallCrystalCluster(ctx, 458, 168, -1, 1);
  } else if (stageId === 2) {
    // Eldritch void eye runes etched onto pillars
    for (const px of [91, 240, 389]) {
      ctx.fillStyle = '#05020a';
      ctx.fillRect(px - 2, 11, 5, 5);
      ctx.fillStyle = '#c084fc';
      ctx.fillRect(px - 1, 12, 3, 3);
      ctx.fillStyle = '#f5d0fe';
      ctx.fillRect(px, 13, 1, 1);
    }
  } else {
    // Cracked silver-framed wall mirror alcoves between pillars
    for (const mx of [44, 192, 266, 412]) {
      ctx.fillStyle = '#070b14';
      ctx.fillRect(mx, 5, 22, 20);
      ctx.fillStyle = '#64748b';
      ctx.fillRect(mx + 1, 6, 20, 18);
      ctx.fillStyle = '#13233f';
      ctx.fillRect(mx + 2, 7, 18, 16);
      // Mirror reflection gleam + crack
      ctx.fillStyle = 'rgba(103, 232, 249, 0.45)';
      drawPixelLine(ctx, mx + 4, 19, mx + 14, 9, 1);
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(mx + 13, 9, 2, 2);
      ctx.fillStyle = '#050812';
      drawPixelLine(ctx, mx + 10, 7, mx + 16, 17, 1);
      drawPixelLine(ctx, mx + 14, 14, mx + 5, 21, 1);
    }
  }

  // 8. Corner & Wall Braziers + Baked 4x4 Bayer Pixel-Dithered Lighting
  const braziers: Array<[number, number]> = [
    [ARENA_MARGIN_X - 12, ARENA_MARGIN_TOP + 6],
    [GAME_WIDTH - ARENA_MARGIN_X + 4, ARENA_MARGIN_TOP + 6],
    [ARENA_MARGIN_X - 12, GAME_HEIGHT - ARENA_MARGIN_BOTTOM - 14],
    [GAME_WIDTH - ARENA_MARGIN_X + 4, GAME_HEIGHT - ARENA_MARGIN_BOTTOM - 14],
    [GAME_WIDTH / 2 - 80, ARENA_MARGIN_TOP - 12],
    [GAME_WIDTH / 2 + 72, ARENA_MARGIN_TOP - 12],
  ];

  // Cast Bayer-dithered light halo onto walls and adjacent stone floor
  for (const [bx, by] of braziers) {
    const lx = bx + 4;
    const ly = by + 2;
    ctx.save();
    ctx.fillStyle = t.torch;
    ctx.globalAlpha = 0.14;
    drawDitheredCircle(ctx, lx, ly, 46, 0.95);
    ctx.fillStyle = t.torchGlow;
    ctx.globalAlpha = 0.18;
    drawDitheredCircle(ctx, lx, ly, 24, 1);
    ctx.restore();
  }

  // Draw crisp pixel iron braziers on top of light pools
  for (const [bx, by] of braziers) {
    ctx.fillStyle = '#090a10';
    ctx.fillRect(bx, by, 8, 8);
    ctx.fillStyle = '#334155';
    ctx.fillRect(bx + 1, by + 3, 6, 4);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(bx + 1, by + 3, 6, 1);
    ctx.fillStyle = t.torch;
    ctx.fillRect(bx + 2, by + 1, 4, 3);
    ctx.fillStyle = '#fef9c3';
    ctx.fillRect(bx + 3, by + 2, 2, 1);
  }

  return c;
}

let cachedBank: SpriteBank | null = null;

export function getSpriteBank(): SpriteBank {
  if (cachedBank) return cachedBank;

  const bullets: Record<string, HTMLCanvasElement> = {};
  for (const [key, def] of Object.entries(BULLET_MATRICES)) {
    bullets[key] = bakeMatrix(def.rows, def.palette);
  }

  cachedBank = {
    player: [
      bakeMatrix(PLAYER_FRAME_0, PLAYER_PALETTE),
      bakeMatrix(PLAYER_FRAME_1, PLAYER_PALETTE),
      bakeMatrix(PLAYER_FRAME_2, PLAYER_PALETTE),
      bakeMatrix(PLAYER_FRAME_3, PLAYER_PALETTE),
    ],
    playerWalk: [
      bakeMatrix(PLAYER_WALK_0, PLAYER_PALETTE),
      bakeMatrix(PLAYER_WALK_1, PLAYER_PALETTE),
    ],
    playerCast: [
      bakeMatrix(PLAYER_CAST_0, PLAYER_PALETTE),
      bakeMatrix(PLAYER_CAST_1, PLAYER_PALETTE),
    ],
    playerReflect: [
      bakeMatrix(PLAYER_REFLECT_0, PLAYER_PALETTE),
      bakeMatrix(PLAYER_REFLECT_1, PLAYER_PALETTE),
    ],
    playerDash: [
      bakeMatrix(PLAYER_DASH_0, PLAYER_PALETTE),
      bakeMatrix(PLAYER_DASH_1, PLAYER_PALETTE),
    ],
    playerFlash: bakeMatrix(PLAYER_FRAME_0, PLAYER_PALETTE, true),
    tutorialTurret: {
      idle: [
        bakeMatrix(TURRET_IDLE_0, TURRET_PALETTE),
        bakeMatrix(TURRET_IDLE_1, TURRET_PALETTE),
      ],
      charge: bakeMatrix(TURRET_CHARGE, TURRET_PALETTE),
      flash: bakeMatrix(TURRET_IDLE_0, TURRET_PALETTE, true),
    },
    bosses: {
      0: {
        idle: [
          bakeMatrix(WARDEN_ROWS, WARDEN_PALETTE),
          bakeMatrix(WARDEN_IDLE_1, WARDEN_PALETTE),
          bakeMatrix(WARDEN_IDLE_2, WARDEN_PALETTE),
          bakeMatrix(WARDEN_IDLE_3, WARDEN_PALETTE),
        ],
        windup: [
          bakeMatrix(WARDEN_WINDUP_0, WARDEN_PALETTE),
          bakeMatrix(WARDEN_WINDUP_1, WARDEN_PALETTE),
        ],
        attack: [
          bakeMatrix(WARDEN_ATTACK_0, WARDEN_PALETTE),
          bakeMatrix(WARDEN_ATTACK_1, WARDEN_PALETTE),
        ],
        groggy: [
          bakeMatrix(WARDEN_GROGGY_0, WARDEN_PALETTE),
          bakeMatrix(WARDEN_GROGGY_1, WARDEN_PALETTE),
        ],
        flash: bakeMatrix(WARDEN_ROWS, WARDEN_PALETTE, true),
      },
      1: {
        idle: [
          bakeMatrix(WITCH_ROWS, WITCH_PALETTE),
          bakeMatrix(WITCH_IDLE_1, WITCH_PALETTE),
          bakeMatrix(WITCH_IDLE_2, WITCH_PALETTE),
          bakeMatrix(WITCH_IDLE_3, WITCH_PALETTE),
        ],
        windup: [
          bakeMatrix(WITCH_WINDUP_0, WITCH_PALETTE),
          bakeMatrix(WITCH_WINDUP_1, WITCH_PALETTE),
        ],
        attack: [
          bakeMatrix(WITCH_ATTACK_0, WITCH_PALETTE),
          bakeMatrix(WITCH_ATTACK_1, WITCH_PALETTE),
        ],
        groggy: [
          bakeMatrix(WITCH_GROGGY_0, WITCH_PALETTE),
          bakeMatrix(WITCH_GROGGY_1, WITCH_PALETTE),
        ],
        flash: bakeMatrix(WITCH_ROWS, WITCH_PALETTE, true),
      },
      2: {
        idle: [
          bakeMatrix(WATCHER_ROWS, WATCHER_PALETTE),
          bakeMatrix(WATCHER_IDLE_1, WATCHER_PALETTE),
          bakeMatrix(WATCHER_IDLE_2, WATCHER_PALETTE),
          bakeMatrix(WATCHER_IDLE_3, WATCHER_PALETTE),
        ],
        windup: [
          bakeMatrix(WATCHER_WINDUP_0, WATCHER_PALETTE),
          bakeMatrix(WATCHER_WINDUP_1, WATCHER_PALETTE),
        ],
        attack: [
          bakeMatrix(WATCHER_ATTACK_0, WATCHER_PALETTE),
          bakeMatrix(WATCHER_ATTACK_1, WATCHER_PALETTE),
        ],
        groggy: [
          bakeMatrix(WATCHER_GROGGY_0, WATCHER_PALETTE),
          bakeMatrix(WATCHER_GROGGY_1, WATCHER_PALETTE),
        ],
        flash: bakeMatrix(WATCHER_ROWS, WATCHER_PALETTE, true),
      },
      3: {
        idle: [
          bakeMatrix(KING_ROWS, KING_PALETTE),
          bakeMatrix(KING_IDLE_1, KING_PALETTE),
          bakeMatrix(KING_IDLE_2, KING_PALETTE),
          bakeMatrix(KING_IDLE_3, KING_PALETTE),
        ],
        windup: [
          bakeMatrix(KING_WINDUP_0, KING_PALETTE),
          bakeMatrix(KING_WINDUP_1, KING_PALETTE),
        ],
        attack: [
          bakeMatrix(KING_ATTACK_0, KING_PALETTE),
          bakeMatrix(KING_ATTACK_1, KING_PALETTE),
        ],
        groggy: [
          bakeMatrix(KING_GROGGY_0, KING_PALETTE),
          bakeMatrix(KING_GROGGY_1, KING_PALETTE),
        ],
        flash: bakeMatrix(KING_ROWS, KING_PALETTE, true),
      },
    },
    bullets,
    arenas: {
      0: buildArenaBackground(0),
      1: buildArenaBackground(1),
      2: buildArenaBackground(2),
      3: buildArenaBackground(3),
    },
  };

  return cachedBank;
}

export function getBulletSpriteKey(
  owner: 'enemy' | 'player' | 'reflected',
  element: BulletElement,
  reflectable: boolean,
  isJustReflected = false
): string {
  if (owner === 'player') return 'player';
  if (owner === 'reflected') return isJustReflected ? 'just_reflected' : 'reflected';
  if (!reflectable) return 'unreflectable';
  if (element === 'fire') return 'fire';
  if (element === 'ice') return 'ice';
  if (element === 'lightning') return 'lightning';
  if (element === 'void') return 'void';
  return 'enemy_none';
}
