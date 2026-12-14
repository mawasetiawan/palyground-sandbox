// Client-only, action-confirmed tutorial. Never mutates authoritative world/input.
export const TUTORIAL_VERSION=1;
export const LESSONS=[
 {id:'move',title:'Bergerak',text:'Gerakkan karakter sejauh 3 meter.',keys:['keyForward','keyLeft','keyBack','keyRight'],touch:'Joystick kiri',target:'pad',goal:3},
 {id:'camera',title:'Lihat sekitar',text:'Orbit kamera untuk melihat sekeliling karakter.',keys:['keyOrbit'],touch:'Geser area kamera',target:'camera',goal:.6},
 {id:'walk',title:'Jalan dan lari',text:'Ganti mode Walk / Run, lalu bergerak.',keys:['keyWalk'],touch:'Tombol Walk / Run',target:'walk',goal:1},
 {id:'jump',title:'Lompat',text:'Lakukan satu lompatan sampai kaki lepas dari tanah.',keys:['keyJump'],touch:'Tombol Jump',target:'jump',goal:1},
 {id:'enter',title:'Masuk kendaraan',text:'Dekati mobil kosong dan gunakan Enter / Interact. Tunggu karakter masuk ke kursi.',keys:['keyVehicleEnter'],touch:'Tombol Interact',target:'interact',goal:1},
 {id:'drive',title:'Mengemudi',text:'Gerakkan mobil sejauh 5 meter. Belok untuk menghindari obstacle.',keys:['keyVehicleForward','keyVehicleLeft','keyVehicleBack','keyVehicleRight'],touch:'Joystick kiri',target:'pad',goal:5},
 {id:'brake',title:'Berhenti dengan rem',text:'Gerakkan mobil, lalu tahan Brake sampai hampir berhenti.',keys:['keyVehicleBrake'],touch:'Tahan Brake',target:'jump',goal:1},
 {id:'gear',title:'Transmisi',text:'Coba naik / turun gigi atau ganti mode Auto / Manual.',keys:['keyVehicleGearUp','keyVehicleGearDown'],touch:'Gear + / − / Auto',target:'gear',goal:1},
 {id:'assist',title:'Smart Drive Assist',text:'Dekati jalan, tahan Drive Assist sambil bergerak hingga rute terkunci.',keys:['keyVehicleAssist'],touch:'Tahan Assist + joystick',target:'assist',goal:.6},
 {id:'exit',title:'Keluar kendaraan',text:'Gunakan Exit dan tunggu karakter kembali berdiri di luar mobil.',keys:['keyVehicleExit'],touch:'Tombol Exit / Cancel',target:'interact',goal:1}
];
const enterIndex=LESSONS.findIndex(x=>x.id==='enter'),vehicleLessons=new Set(['drive','brake','gear','assist','exit']),clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),angleDiff=(a,b)=>Math.abs(Math.atan2(Math.sin(b-a),Math.cos(b-a)));
export function newTutorial(saved){const completed=Array.isArray(saved?.completed)?saved.completed.filter(id=>LESSONS.some(x=>x.id===id)):[],skipped=Array.isArray(saved?.skipped)?saved.skipped.filter(id=>LESSONS.some(x=>x.id===id)):[];const index=LESSONS.findIndex(x=>!completed.includes(x.id)&&!skipped.includes(x.id));return {index:index<0?LESSONS.length:index,completed,skipped,status:saved?.status==='skipped'?'skipped':index<0?'complete':'active',progress:0,baseline:null,previous:null,lastTick:null,flag:false,armed:false,notice:'',epoch:null}}
export function tutorialRecord(s){return {version:TUTORIAL_VERSION,status:s.status,completed:s.completed.slice(),skipped:s.skipped.slice()}}
export function resetEvidence(s){s.progress=0;s.baseline=null;s.previous=null;s.lastTick=null;s.flag=false;s.armed=false;s.notice='';return s}
function next(s,skip=false){const lesson=LESSONS[s.index];if(!lesson)return s;(skip?s.skipped:s.completed).push(lesson.id);s.index++;while(s.index<LESSONS.length&&(s.completed.includes(LESSONS[s.index].id)||s.skipped.includes(LESSONS[s.index].id)))s.index++;resetEvidence(s);if(s.index===LESSONS.length)s.status='complete';return s}
export function skipLesson(s){return s.status==='active'?next(s,true):s}
export function skipVehicleLessons(s){while(s.status==='active'&&s.index>=enterIndex)next(s,true);return s}
export function skipTutorial(s){s.status='skipped';return resetEvidence(s)}
export function currentLesson(s){return s.status==='active'?LESSONS[s.index]||null:null}
export function tutorialStep(s,f){if(s.status!=='active'||!f.active||!f.p||f.p.hp<=0){resetEvidence(s);return s}
 if(s.epoch!==f.epoch){s.epoch=f.epoch;resetEvidence(s)}
 const p=f.p,o=f.vehicle,driving=!!o&&p.possession?.phase==='active',lesson=currentLesson(s);if(!lesson)return s;
 // If a new arena/death/exit interrupts a vehicle lesson, require re-entry without discarding completed lessons.
 const needsVehicle=vehicleLessons.has(lesson.id)&&!driving,exiting=lesson.id==='exit'&&s.armed;
 if(needsVehicle&&!exiting){s.notice='Masuk kendaraan lagi untuk melanjutkan latihan ini.';resetEvidence(s);s.notice='Masuk kendaraan lagi untuk melanjutkan latihan ini.';return s}
 const snap={x:p.x,z:p.z,y:p.y,teleport:p.teleportSeq||0,grounded:p.grounded,walk:typeof p.walking==='boolean'?p.walking:!!f.input.walk,jump:p.jumpSeq||0,yaw:f.yaw,vehicleId:driving?p.possession.itemId:null,vx:o?.x,vz:o?.z,gear:o?.gear,auto:o?.gearAuto,speed:Math.hypot(o?.vx||0,o?.vz||0),assist:!!o?.assistActive};
 if(driving&&s.baseline?.vehicleId&&s.baseline.vehicleId!==snap.vehicleId)resetEvidence(s);if(!s.baseline){s.baseline=snap;s.previous=snap;s.lastTick=f.tick;if(lesson.id==='exit'&&driving)s.armed=true}
 const prev=s.previous,fresh=f.tick!==s.lastTick,delta=fresh?Math.max(0,Math.min(.25,Number(f.dt)||0)):0,travel=fresh&&snap.teleport===prev.teleport?Math.hypot(snap.x-prev.x,snap.z-prev.z):0,carTravel=fresh&&snap.vehicleId&&snap.vehicleId===prev.vehicleId?Math.hypot(snap.vx-prev.vx,snap.vz-prev.vz):0;
 if(fresh&&snap.teleport!==prev.teleport&&lesson.id!=='exit'){s.baseline=snap;s.progress=0;s.flag=false;s.armed=false}
 s.notice='';
 switch(lesson.id){
 case 'move':if(!p.possession&&travel<2&&Math.hypot(p.motionVX||0,p.motionVZ||0)>.12)s.progress+=travel;break;
 case 'camera':if(Number.isFinite(f.yaw)&&Number.isFinite(prev.yaw))s.progress+=Math.min(.2,angleDiff(prev.yaw,f.yaw));break;
 case 'walk':if(snap.walk!==s.baseline.walk)s.flag=true;if(s.flag&&!p.possession&&travel<2&&Math.hypot(p.motionVX||0,p.motionVZ||0)>.12)s.progress+=travel;break;
 case 'jump':if(!p.possession&&snap.jump!==s.baseline.jump)s.flag=true;if(s.flag)s.progress=1;break;
 case 'enter':if(driving)s.progress=1;else if(p.possession?.phase)s.notice='Sedang mencari jalur / masuk kursi…';else if(f.hasVehicle===false)s.notice='Belum ada mobil kosong di area yang dimuat. Kamu dapat melewati latihan kendaraan.';else if(Number.isFinite(f.vehicleDistance))s.notice='Mobil kosong terdekat: '+Math.round(f.vehicleDistance)+' m.';break;
 case 'drive':if(carTravel<4&&snap.speed>.15)s.progress+=carTravel;break;
 case 'brake':if(snap.speed>.8)s.armed=true;if(s.armed&&(f.input.vehicleBrake||o?.vehicleState==='braking'))s.flag=true;if(s.flag&&snap.speed<.35)s.progress=1;else if(!s.armed)s.notice='Majukan mobil sedikit sebelum mengerem.';break;
 case 'gear':if(snap.gear!==s.baseline.gear||snap.auto!==s.baseline.auto)s.progress=1;break;
 case 'assist':if(f.assistEnabled===false)s.notice='Drive Assist dimatikan pada kendaraan ini. Pilih kendaraan lain atau lewati.';else if((f.input.driveAssist||o?.assistHeld)&&snap.assist&&snap.speed>.15)s.progress+=delta;else if(f.input.driveAssist&&!snap.assist)s.notice='Mencari rute jalan… arahkan mobil lebih dekat ke jalan.';break;
 case 'exit':if(driving)s.armed=true;if(s.armed&&!p.possession&&p.hp>0)s.progress=1;break;
 }
 if(fresh){s.lastTick=f.tick;s.previous=snap}else if(lesson.id==='camera')s.previous={...prev,yaw:snap.yaw};
 if(s.progress>=lesson.goal)next(s);return s
}
