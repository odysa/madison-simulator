// Type-only integration checks. Infer the real lazy imports without running
// session constructors, creating a renderer or adding code to the entry.
import {activities} from '../src/activity-registry.js'
import {scenes} from '../src/scene-registry.js'
import {art, getImage} from '../src/resources/art.js'
import {sounds} from '../src/resources/sounds.js'
import {college} from '../src/resources/interiors.js'
import {INDOORS} from '../src/indoor-sites.js'
import {activities as cards} from '../src/activities.js'
import type {Resource, Activity, SceneBuilder, TextureLoader} from '../src/resources/contracts'

type Card = typeof cards[number][1][number]
type GameId = Extract<Card, {game: string}>['game'] | Extract<Card, {pool: true}>['id']
type Site = typeof INDOORS[number]['slug']
activities satisfies Record<GameId, Activity>
scenes satisfies Record<Site, SceneBuilder>
art().images satisfies Record<string, Resource<HTMLImageElement>>
art(true).sheets satisfies Resource<Blob>[]
sounds satisfies Record<string, Resource<ArrayBuffer>>
college satisfies Record<string, Resource<number, [TextureLoader<number>]>>
college.light.load({loadAsync: async () => 1}) satisfies Promise<number>

// @ts-expect-error Invalid image IDs must fail even before an asset request.
getImage('woodlands')
// @ts-expect-error Image data cannot be passed to the audio decoder.
const audio: Resource<ArrayBuffer> = art().images.woods
