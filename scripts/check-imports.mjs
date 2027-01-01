import {globSync,readFileSync} from 'node:fs';
import {posix,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import ts from 'typescript';

export function dependencies(file,source){
  const edges=[];
  function visit(node){
    const dynamic=ts.isCallExpression(node)&&node.expression.kind===ts.SyntaxKind.ImportKeyword;
    const spec=dynamic?node.arguments[0]:
      ts.isImportDeclaration(node)||ts.isExportDeclaration(node)?node.moduleSpecifier:null;
    if(spec&&ts.isStringLiteralLike(spec)&&spec.text.startsWith('.')){
      const path=posix.join(posix.dirname(file),spec.text.split(/[?#]/)[0]);
      edges.push({path:posix.extname(path)?path:path+'.js',dynamic});
    }
    ts.forEachChild(node,visit)
  }
  visit(ts.createSourceFile(file,source,ts.ScriptTarget.Latest));
  return edges
}

export function violations(graph){
  const errors=[];
  for(const [file,edges] of graph){
    for(const {path} of edges){
      if(path==='main.js'||(path==='runtime.js'&&file!=='main.js'))
        errors.push(`${file} → ${path} imports the application entry layer`);
      if(/-(sim|kernel)\.js$/.test(file)&&/^(indoors|atlas|player|world|native-renderer)\.js$/.test(path))
        errors.push(`${file} → ${path} couples computation to the game`);
    }
  }
  // Follow re-exports and shared helpers too. A static path defeats import().
  const seen=new Set();
  function walk(file,chain){
    if(seen.has(file))return;
    seen.add(file);
    const next=[...chain,file];
    if(/^(pool|bags-session|bowling-session|badminton-session|field-goal-session|native-renderer|college-visit|redgym|rathskeller|fugu|bookstore|snack|motorcycle-[\w-]+-model)\.js$/.test(file))
      errors.push(next.join(' → ')+' bypasses lazy loading');
    for(const edge of graph.get(file)||[])if(!edge.dynamic)walk(edge.path,next)
  }
  walk('main.js',[]);
  return errors
}

if(resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const graph=new Map();
  for(const name of globSync('**/*.js',{cwd:'src'})){
    const file=name.replaceAll('\\','/');
    graph.set(file,dependencies(file,readFileSync('src/'+file,'utf8')))
  }
  const errors=violations(graph);
  if(errors.length)throw Error(errors.join('\n'));
  console.log('Checked import boundaries in '+graph.size+' source modules.')
}
