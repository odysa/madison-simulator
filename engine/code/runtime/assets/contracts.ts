export interface Resource<T, Args extends unknown[] = []> {
  readonly path: string
  load(...args: Args): Promise<T>
}

export interface TextureLoader<T> {
  loadAsync(url: string): Promise<T>
}
