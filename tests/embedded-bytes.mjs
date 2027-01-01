import assert from 'node:assert/strict';
import {embeddedBytes} from '../src/embedded-bytes.js';
import binary from '../src/walk-binary.js';

const original=Object.getOwnPropertyDescriptor(Uint8Array,'fromBase64');
function test(){
  for(const source of ['', 'AA==', 'AAE=', '/v//',binary]){
    const expected=Buffer.from(source,'base64'),bytes=embeddedBytes(source);
    assert.equal(bytes.constructor,Uint8Array);
    assert.equal(bytes.buffer.byteLength,expected.length);
    assert(Buffer.from(bytes).equals(expected))
  }
}
try{
  test();
  Object.defineProperty(Uint8Array,'fromBase64',{value:undefined,configurable:true});
  test()
}finally{
  if(original)Object.defineProperty(Uint8Array,'fromBase64',original);
  else delete Uint8Array.fromBase64
}
console.log('Embedded module and fallback decode match');
