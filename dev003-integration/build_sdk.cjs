const esbuild=require('esbuild'),fs=require('fs'),path=require('path');
const d=__dirname,entry=path.join(d,'sdk-entry');fs.mkdirSync(entry,{recursive:true});
for(const mod of ['app','auth','database'])fs.writeFileSync(path.join(entry,'firebase-'+mod+'.js'),`export * from 'firebase/${mod}';\n`);
esbuild.buildSync({entryPoints:['app','auth','database'].map(x=>path.join(entry,'firebase-'+x+'.js')),outdir:path.join(d,'dist','sdk'),bundle:true,format:'esm',splitting:true,platform:'browser',target:'es2022',minify:true,logLevel:'info'});
