import {globSync,readFileSync} from 'node:fs';
import {posix,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import ts from 'typescript';
import {originalPath} from './layout.mjs';

const {imports}=JSON.parse(readFileSync(new URL('../package.json',import.meta.url),'utf8'));
function resolveLocal(file,spec){
  if(spec.startsWith('.'))return posix.join(posix.dirname(file),spec.split(/[?#]/)[0]);
  for(const [alias,target] of Object.entries(imports)){
    const prefix=alias.slice(0,-1);
    if(spec.startsWith(prefix))return posix.join(target.slice(0,-1),spec.slice(prefix.length).split(/[?#]/)[0])
  }
}

export function dependencies(file,source){
  const edges=[];
  function visit(node){
    const dynamic=ts.isCallExpression(node)&&node.expression.kind===ts.SyntaxKind.ImportKeyword;
    const spec=dynamic?node.arguments[0]:
      ts.isImportDeclaration(node)||ts.isExportDeclaration(node)?node.moduleSpecifier:null;
    const path=spec&&ts.isStringLiteralLike(spec)&&resolveLocal(file,spec.text);
    if(path){
      edges.push({path:posix.extname(path)?path:path+'.js',dynamic});
    }
    ts.forEachChild(node,visit)
  }
  visit(ts.createSourceFile(file,source,ts.ScriptTarget.Latest));
  return edges
}

// Only policy matching uses the leaf name. Traverse actual paths so two
// distinct modules never share a graph node during a partial move.
function runtimeLeaf(file){
  if(file.startsWith('src/')||file.startsWith('engine/code/runtime/')||
    file.startsWith('projects/madison/code/runtime/'))return posix.basename(file);
  return ''
}

export function violations(graph){
  const errors=[];
  for(const [file,edges] of graph){
    for(const {path} of edges){
      if(file.startsWith('engine/')&&!path.startsWith('engine/'))
        errors.push(`${file} → ${path} couples the engine to project code`);
      const target=originalPath(path);
      if(target==='src/main.js'||(target==='src/runtime.js'&&originalPath(file)!=='src/main.js'))
        errors.push(`${file} → ${path} imports the application entry layer`);
      if(/-(sim|kernel)\.js$/.test(file)&&/^(indoors|atlas|player|world|native-renderer)\.js$/.test(runtimeLeaf(path)))
        errors.push(`${file} → ${path} couples computation to the game`);
    }
  }
  // Follow re-exports and shared helpers too. A static path defeats import().
  const seen=new Set();
  function walk(file,chain){
    if(seen.has(file))return;
    seen.add(file);
    const next=[...chain,file];
    if(/^(pool|bags-session|bowling-session|badminton-session|field-goal-session|native-renderer|college-visit|nick-room|bakke-room|neighbor-visit|redgym|rathskeller|fugu|bookstore|snack|motorcycle-[\w-]+-model)\.js$/.test(runtimeLeaf(file)))
      errors.push(next.join(' → ')+' bypasses lazy loading');
    for(const edge of graph.get(file)||[])if(!edge.dynamic)walk(edge.path,next)
  }
  for(const file of graph.keys())if(originalPath(file)==='src/main.js')walk(file,[]);
  return errors
}

if(resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const graph=new Map();
  for(const name of globSync(['src/**/*.{js,ts}','engine/code/**/*.{js,ts}','projects/madison/code/**/*.{js,ts}'])){
    const file=name.replaceAll('\\','/');
    graph.set(file,dependencies(file,readFileSync(file,'utf8')))
  }
  const errors=violations(graph);
  if(errors.length)throw Error(errors.join('\n'));
  console.log('Checked import boundaries in '+graph.size+' source modules.')
}
