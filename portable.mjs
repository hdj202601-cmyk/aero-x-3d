import {readFileSync as read,writeFileSync as write} from 'node:fs';
import {build} from 'vite';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
await build();
let page=read('dist/index.html','utf8');
const script=page.match(/<script type="module" crossorigin src="\.\/([^"]+)"><\/script>/);
const css=page.match(/<link rel="stylesheet" crossorigin href="\.\/([^"]+)">/);
if(!script||!css)throw new Error('Unexpected build format');
const code=read('dist/'+script[1],'utf8').replaceAll('</script','<\\/script');
const style=read('dist/'+css[1],'utf8');
const legal=read('node_modules/three/LICENSE','utf8');
page=page.replace(css[0],()=>'<style>'+style+'</style>').replace(script[0],()=>'<!-- '+legal+' -->\n<script type="module">'+code+'</script>');
write('AERO-X 3.1.html',page);

