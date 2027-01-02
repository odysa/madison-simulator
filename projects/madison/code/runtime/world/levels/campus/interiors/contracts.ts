export interface SceneOptions {
  scene: object
  renderer: object
  light: object
  world: object
  compact: boolean
  afternoon: boolean
  still(): boolean
}

export type SceneBuilder = (options: SceneOptions) => Promise<{dispose(): void}>
