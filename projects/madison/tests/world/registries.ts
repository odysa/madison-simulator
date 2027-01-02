import type {Activity} from '#madison/gameplay/activities/contracts.ts'
import type {SceneBuilder} from '#madison/world/levels/campus/interiors/contracts.ts'
// Type-only integration checks. Infer the real lazy imports without running
// session constructors, creating a renderer or adding code to the entry.
import {activities} from '#madison/gameplay/activities/activity-registry.js'
import {scenes} from '#madison/world/levels/campus/interiors/scene-registry.js'
import {art, getImage} from '#madison/render/materials/art.js'
import {sounds} from '#madison/audio/sounds.js'
import {college} from '#madison/world/levels/campus/interiors/interiors.js'
import {INDOORS} from '#src/indoor-sites.js'
import {activities as cards} from '#src/activities.js'
import type {Resource, TextureLoader} from '#engine/assets/contracts.ts'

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
