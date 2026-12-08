/// <reference types="astro/client" />

declare module 'virtual:roadmap' {
  const data: import('./lib/roadmap.ts').Roadmap;
  export default data;
}
