
const fs=require('fs'),path=require('path');
const srcRoot=process.argv[2],outDir=process.argv[3],tsPath=process.argv[4];
const ts=require(tsPath);
const FILES=['core/pipeline.ts','core/main.ts','core/emotion10.ts','core/segments/steps.ts',
 'core/numeric/affection-impact.ts','core/numeric/emotion-dynamics.ts','core/numeric/inertia-layer.ts',
 'core/expression-derivation.ts','core/snapshot.ts','core/memory/belief.ts',
 'core/memory/expectation-chain.ts','core/memory/forget-stages.ts','core/charter/memory-tidy.ts',
 'core/charter/memory-write.ts','adapters/ui-api.ts'];
const program=ts.createProgram(FILES.map(f=>path.join(srcRoot,f)),{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext,skipLibCheck:true});
const nodes=[],raw=[],sources={},byFile={};
FILES.forEach(function(relp){
  const sf=program.getSourceFile(path.join(srcRoot,relp));if(!sf)return;
  sources[relp]=sf.getText().split(/\r?\n/);
  const defs=[];byFile[relp]={};
  function lineOf(n){return sf.getLineAndCharacterOfPosition(n.getStart(sf)).line+1;}
  function record(name,node,kind,cls){
    if(!name)return null;
    const id=relp+':'+name+':'+lineOf(node);
    nodes.push({id:id,name:name,cls:cls||'',file:relp,line:lineOf(node),end:sf.getLineAndCharacterOfPosition(node.getEnd()).line+1,kind:kind,
      exported:(ts.getCombinedModifierFlags(node)&ts.ModifierFlags.Export)!==0});
    defs.push({name:name,id:id});
    return id;
  }
  function calls(node,owner){
    function v(n){
      if(ts.isCallExpression(n)){
        let nm=null;
        if(ts.isIdentifier(n.expression))nm=n.expression.text;
        else if(ts.isPropertyAccessExpression(n.expression))nm=n.expression.name.text;
        if(nm)raw.push({from:owner,name:nm,file:relp,line:lineOf(n)});
      }
      ts.forEachChild(n,v);
    }v(node);
  }
  function visit(n,cls){
    if(ts.isClassDeclaration(n)&&n.name){ts.forEachChild(n,function(c){visit(c,n.name.text);});return;}
    if(ts.isFunctionDeclaration(n)){const id=record(n.name&&n.name.text,n,'function',cls);if(id)calls(n,id);}
    else if(ts.isMethodDeclaration(n)&&n.name){const id=record(n.name.getText(sf),n,'method',cls);if(id)calls(n,id);}
    else if(ts.isVariableDeclaration(n)&&n.name&&ts.isIdentifier(n.name)&&n.initializer&&(ts.isArrowFunction(n.initializer)||ts.isFunctionExpression(n.initializer))){
      const id=record(n.name.text,n,'function',cls);if(id)calls(n.initializer,id);}
    ts.forEachChild(n,function(c){if(!ts.isClassDeclaration(c))visit(c,cls);});
  }
  visit(sf,null);
  defs.forEach(function(d){(byFile[relp][d.name]=byFile[relp][d.name]||[]).push(d.id);});
});
const global={};nodes.forEach(function(n){(global[n.name]=global[n.name]||[]).push(n.id);});
const seen={},edges=[];
raw.forEach(function(e){
  let to=null;
  const local=byFile[e.file]&&byFile[e.file][e.name];
  if(local&&local.length)to=local[0];
  else{const g=global[e.name];if(g&&g.length)to=g[0];}
  if(!to)return;
  const key=e.from+'>'+to;
  if(seen[key]){return;}
  seen[key]=1;edges.push({from:e.from,to:to,name:e.name,line:e.line});
});
fs.writeFileSync(path.join(outDir,'callgraph.json'),JSON.stringify({files:FILES,nodes:nodes,edges:edges},null,1));
fs.writeFileSync(path.join(outDir,'callgraph-data.js'),'window.CG='+JSON.stringify({files:FILES,nodes:nodes,edges:edges,sources:sources})+';');
console.log(JSON.stringify({nodes:nodes.length,edges:edges.length,calls:raw.length,files:FILES.length}));