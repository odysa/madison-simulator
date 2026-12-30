// Node checks import renderer modules directly without a Vite environment.
export const profiling=!!import.meta.env&&(import.meta.env.DEV||import.meta.env.MODE==='perf');
