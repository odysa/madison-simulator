import assert from 'node:assert/strict';
import {filmLevel,filmModels} from '../src/film-models.js';
import {heroKeyForCharacter,selectHeroAsset,warmFilmAvatars} from '../src/hero-avatars.js';
import {blockRanges} from '../src/arrival-blocks.js';
import {CHARACTERS} from '../src/characters.js';

for(const [kind,normal] of Object.entries({b:blockRanges,t:[44,126],g:[72,238,505],street:[18,76]})){
  const ranges=filmModels[kind];
  assert.equal(ranges.length,normal.length);
  for(const [i,d] of ranges.entries()){
    assert(d>normal[i]);
    assert.equal(filmLevel(kind,d-.1),i);
    assert.equal(filmLevel(kind,d),i+1);
    assert.equal(filmLevel(kind,d+12,null,i),i,'retain fine model on reversal');
    assert.equal(filmLevel(kind,d+16,null,i),i+1);
    assert.equal(filmLevel(kind,d+5,null,i+1),i+1);
    assert.equal(filmLevel(kind,d+5,ranges.map(x=>x+12)),i,'respect longer lens reach')
  }
}

const heroes=new Map();
heroes.request=async key=>{await Promise.resolve();heroes.set(key,{key})};
assert.equal(await warmFilmAvatars(heroes),heroes);
assert.deepEqual(new Set(heroes.keys()),new Set(CHARACTERS.map(c=>heroKeyForCharacter(c.id)).filter(Boolean)));
assert.equal(await warmFilmAvatars(null),null);
// High and Film share the numeric quality level but have distinct ranges.
const light={film:true,heroVisitors:heroes};
assert.equal(selectHeroAsset(light,'m16',29).key,'hero-m');
light.film=false;
assert.equal(selectHeroAsset(light,'m16',29),null);
assert.equal(selectHeroAsset(light,'m16',12).key,'hero-m');
assert.equal(selectHeroAsset(light,'missing',1),null);
console.log('Film detail rings, reversals, zoom, released models and normal LOD fallback passed');
