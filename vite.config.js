import {defineConfig} from 'vite'
import {copyFileSync} from 'node:fs'
export default defineConfig({
  base:'./',
  build:{target:['es2021','safari15'],chunkSizeWarningLimit:720},
  plugins:[{name:'pages-fallback',apply:'build',closeBundle(){copyFileSync('dist/index.html','dist/404.html')}}]
})
