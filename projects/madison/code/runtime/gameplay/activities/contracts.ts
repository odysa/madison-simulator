export interface SessionContext {
  game: object
  audio: object
  mute(): void
  leave(): void
  reduce(): boolean
}

export interface Activity {
  venue?: string
  load(): Promise<new (context: SessionContext) => {
    open(): void
    close(resume: boolean): void
  }>
}
