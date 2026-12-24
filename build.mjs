import { build } from 'esbuild'
import { cp } from 'node:fs/promises'
await build({
  entryPoints: {app:'src/main.tsx', guest:'src/Guest.tsx'}, bundle:true, outdir:'web',
  target:'es2022', minify:true, legalComments:'eof'
})
await cp('public','web',{recursive:true})
