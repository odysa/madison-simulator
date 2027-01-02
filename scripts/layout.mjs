// The planner runs before npm ci. Keep this list explicit so an unrelated
// module with the same basename never inherits a narrower CI selection.
const runtime='projects/madison/code/runtime/';
const moves=new Map([
  ['bootstrap/main.js','main.js'],
  ['bootstrap/runtime.js','runtime.js'],
  ['bootstrap/settings/renderer-option.js','renderer-option.js'],
  ['world/streaming/stream.js','stream.js'],
  ['render/adapters/webgpu/native-renderer.js','native-renderer.js'],
  ['gameplay/activities/pool/pool.js','pool.js'],
  ...['bags','bowling','badminton','field-goal'].map(id=>
    ['gameplay/activities/'+id+'/'+id+'-session.js',id+'-session.js'])
]);

export function originalPath(file){
  const name=file.startsWith(runtime)&&moves.get(file.slice(runtime.length));
  return name?'src/'+name:file
}
