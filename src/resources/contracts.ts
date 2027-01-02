export interface Resource<T, Args extends unknown[] = []> {
  readonly path: string
  load(...args: Args): Promise<T>
}

export interface TextureLoader<T> {
  loadAsync(url: string): Promise<T>
}

export interface SceneOptions {
  scene: object
  renderer: object
  light: object
  world: object
  compact: boolean
  afternoon: boolean
  still(): boolean
}

export interface SessionContext {
  game: object
  audio: object
  mute(): void
  leave(): void
  reduce(): boolean
}

export type SceneBuilder = (options: SceneOptions) => Promise<{dispose(): void}>

export interface Activity {
  venue?: string
  load(): Promise<new (context: SessionContext) => {
    open(): void
    close(resume: boolean): void
  }>
}
