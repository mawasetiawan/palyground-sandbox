// RB1: independent binary groups, no history needed to decode a persisted snapshot.
// Schema order is wire ABI. Append fields only with a new version.
const schema=[
 ['x','y','z','angle','vx','vy','vz','inputX','inputZ','grounded','walking','prone'],
 ['inputSeq','inputAt','conn','pick','hit','throw','jump','dash','jumpSeq','landSeq','landUntil','teleportSeq'],
 ['hp','score','deadUntil','held','action','actionUntil','damageSeq','chargeAt','actionSerial','cooldown','attackRate','reactionRate','state','holder','owner','expires','useUntil','useSeq','useBy'],
 ['name','avatar','actorType','kind','resetX','resetZ','aiSource','aiHome','respawnEnabled']
];
const groups=['m','i','s','p'], known=new Set(schema.flat()), alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const MAX=1048576;
const byteEncoder=typeof TextEncoder==='function'?new TextEncoder():null;
export const payloadBytes=value=>{const s=JSON.stringify(value);return byteEncoder?byteEncoder.encode(s).length:utf8(s).length};
function utf8(s){const a=[];for(const c of s){const n=c.codePointAt(0);if(n<128)a.push(n);else if(n<2048)a.push(192|(n>>6),128|(n&63));else if(n<65536)a.push(224|(n>>12),128|((n>>6)&63),128|(n&63));else a.push(240|(n>>18),128|((n>>12)&63),128|((n>>6)&63),128|(n&63))}return a}
function str(a){let s='';for(let i=0;i<a.length;){const b=a[i++];if(b<128)s+=String.fromCharCode(b);else {const count=b<224?1:b<240?2:3;let n=b&((1<<(6-count))-1);if(i+count>a.length)throw Error('RB1 truncated text');for(let j=0;j<count;j++){const c=a[i++];if((c&192)!==128)throw Error('RB1 bad text');n=n*64+(c&63)}s+=String.fromCodePoint(n)}}return s}
function b64(a){let s='',n=0,k=0;for(const b of a){n=(n<<8)|b;k+=8;while(k>=6){k-=6;s+=alphabet[(n>>k)&63]}}if(k)s+=alphabet[(n<<(6-k))&63];return s}
function un64(s){if(typeof s!=='string'||s.length>MAX*2||s.length%4===1)throw Error('RB1 invalid length');const a=[];let n=0,k=0;for(const c of s){const b=alphabet.indexOf(c);if(b<0)throw Error('RB1 invalid base64');n=(n<<6)|b;k+=6;if(k>=8){k-=8;a.push((n>>k)&255)}}if(k&&(n&((1<<k)-1)))throw Error('RB1 invalid padding');return Uint8Array.from(a)}
class Writer{
 constructor(){this.a=[]}
 u(n){if(!Number.isSafeInteger(n)||n<0)throw Error('RB1 integer');while(n>=128){this.a.push(n%128+128);n=Math.floor(n/128)}this.a.push(n)}
 t(s){const a=utf8(s);this.u(a.length);for(const b of a)this.a.push(b)}
 v(v,d=0){if(d>64)throw Error('RB1 depth');if(v===null)this.a.push(0);else if(v===false)this.a.push(1);else if(v===true)this.a.push(2);else if(typeof v==='number'){if(!Number.isFinite(v))throw Error('RB1 nonfinite');if(Number.isSafeInteger(v)){if(v>=0&&v<32)this.a.push(32+v);else{this.a.push(v>=0?3:4);this.u(Math.abs(v))}}else {const q=Math.round(v*1000);if(Number.isSafeInteger(q)&&Math.abs(q)<=0x3fffffff&&q/1000===v){this.a.push(5);this.u(q<0?-q*2-1:q*2)}else{this.a.push(6);const b=new ArrayBuffer(8);new DataView(b).setFloat64(0,v,true);for(const x of new Uint8Array(b))this.a.push(x)}}}else if(typeof v==='string'){if(!v)this.a.push(10);else{this.a.push(7);this.t(v)}}else if(Array.isArray(v)){this.a.push(8);this.u(v.length);for(const x of v)this.v(x,d+1)}else if(v&&typeof v==='object'){this.a.push(9);const keys=Object.keys(v).sort();this.u(keys.length);for(const k of keys){this.t(k);this.v(v[k],d+1)}}else throw Error('RB1 unsupported value')}
 end(){if(this.a.length>MAX)throw Error('RB1 packet too large');return Uint8Array.from(this.a)}
}
class Reader{
 constructor(a){if(a.length>MAX)throw Error('RB1 packet too large');this.a=a;this.i=0}
 b(){if(this.i>=this.a.length)throw Error('RB1 truncated');return this.a[this.i++]}
 u(){let n=0,m=1;for(let j=0;j<8;j++){const b=this.b();n+=(b&127)*m;if(!Number.isSafeInteger(n))throw Error('RB1 integer overflow');if(b<128)return n;m*=128}throw Error('RB1 bad integer')}
 t(){const n=this.u();if(n>this.a.length-this.i)throw Error('RB1 text length');const out=str(this.a.subarray(this.i,this.i+n));this.i+=n;return out}
 v(d=0){if(d>64)throw Error('RB1 depth');const t=this.b();if(t>=32&&t<64)return t-32;switch(t){case 0:return null;case 1:return false;case 2:return true;case 3:return this.u();case 4:return -this.u();case 5:{const n=this.u();return (n%2?-(n+1)/2:n/2)/1000}case 6:{if(this.i+8>this.a.length)throw Error('RB1 float');const n=new DataView(this.a.buffer,this.a.byteOffset+this.i,8).getFloat64(0,true);this.i+=8;if(!Number.isFinite(n))throw Error('RB1 nonfinite');return n}case 7:return this.t();case 10:return '';case 8:{const n=this.u();if(n>this.a.length-this.i)throw Error('RB1 array length');return Array.from({length:n},()=>this.v(d+1))}case 9:{const n=this.u();if(n>this.a.length-this.i)throw Error('RB1 object length');const pairs=[];for(let i=0;i<n;i++)pairs.push([this.t(),this.v(d+1)]);return Object.fromEntries(pairs)}default:throw Error('RB1 unknown tag')}}
 end(){if(this.i!==this.a.length)throw Error('RB1 trailing data')}
}
export function encodeBinary(value){const w=new Writer();w.v(value);return w.end()}
export function decodeBinary(bytes){const r=new Reader(bytes);const v=r.v();r.end();return v}
function encodeGroup(row,keys){const w=new Writer();let mask=0;for(let i=0;i<keys.length;i++)if(Object.hasOwn(row,keys[i]))mask+=2**i;if(!mask)return null;w.u(mask);for(let i=0;i<keys.length;i++)if(mask&2**i)w.v(row[keys[i]]);return b64(w.end())}
function decodeGroup(s,keys){const r=new Reader(un64(s)),mask=r.u(),pairs=[];if(mask>=2**keys.length)throw Error('RB1 schema mask');for(let i=0;i<keys.length;i++)if(mask&2**i)pairs.push([keys[i],r.v()]);r.end();return pairs}
function encodeRow(row){const out={};for(let i=0;i<schema.length;i++){const s=encodeGroup(row,schema[i]);if(s!==null)out[groups[i]]=s}const extras=Object.fromEntries(Object.entries(row).filter(([k])=>!known.has(k)));if(Object.keys(extras).length)out.e=b64(encodeBinary(extras));if(!Object.keys(out).length)out.e=b64(encodeBinary({}));return out}
function decodeRow(row){const pairs=[];for(const [k,v] of Object.entries(row)){const i=groups.indexOf(k);if(i!==-1)pairs.push(...decodeGroup(v,schema[i]));else if(k==='e'){const extras=decodeBinary(un64(v));if(!extras||typeof extras!=='object'||Array.isArray(extras)||Object.keys(extras).some(x=>known.has(x)))throw Error('RB1 extras');pairs.push(...Object.entries(extras))}else throw Error('RB1 group')}return Object.fromEntries(pairs)}
export function encodeWorld(world){const out={...world,wire:'rb1'};for(const k of ['players','items'])out[k]=Object.fromEntries(Object.entries(world[k]||{}).map(([id,row])=>[id,encodeRow(row)]));return out}
export function decodeWorld(world){if(!world||!world.wire)return world;if(world.wire!=='rb1')throw Error('Unknown world wire version');const out={...world};delete out.wire;for(const k of ['players','items'])out[k]=Object.fromEntries(Object.entries(world[k]||{}).map(([id,row])=>[id,decodeRow(row)]));return out}
