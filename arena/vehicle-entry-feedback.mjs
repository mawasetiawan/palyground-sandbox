// Shared host-authoritative contextual bubble channel for players and AI.
export const EVENT_BUBBLE_GROUPS={
  "Entry & seats": {
    "full": [
      "Waah udah penuh ya",
      "Yah, semua kursinya sudah terisi.",
      "Nggak ada kursi kosong lagi.",
      "Mobilnya sudah penuh nih."
    ],
    "passenger": [
      "Boleh numpang?",
      "Aku ikut ya?",
      "Masih ada tempat buat aku?",
      "Boleh nebeng sebentar?"
    ],
    "driver": [
      "Permisi ya",
      "Aku yang nyetir ya.",
      "Aku masuk dulu.",
      "Bentar, aku mau naik."
    ],
    "enter": [
      "Permisi ya",
      "Aku naik dulu ya.",
      "Sebentar, lagi masuk.",
      "Hati-hati pintunya."
    ],
    "success": [
      "Udah masuk!",
      "Oke, sudah duduk.",
      "Sip, aku siap."
    ],
    "moving": [
      "Tunggu mobilnya berhenti dulu",
      "Mobilnya masih jalan nih.",
      "Berhenti dulu ya."
    ],
    "disabled": [
      "Pintunya belum aktif",
      "Nggak ada pintu yang bisa dipakai.",
      "Pintu masuknya belum tersedia."
    ],
    "overlap": [
      "Posisi kursinya masih bertumpuk",
      "Tempat duduknya terlalu berdekatan.",
      "Kursi ini belum aman dipakai."
    ],
    "blocked": [
      "Aku nggak bisa lewat pintu ini",
      "Jalannya ke pintu terhalang.",
      "Aku nggak menemukan jalan masuk."
    ],
    "alternateDoor": [
      "Coba pintu sebelah ah.",
      "Lewat pintu lain aja.",
      "Aku cari pintu yang bisa dilewati."
    ],
    "reserved": [
      "Kursinya sudah dipesan",
      "Ada yang lagi menuju kursi ini.",
      "Tempat duduknya sedang direservasi."
    ],
    "unavailable": [
      "Belum bisa masuk mobil ini",
      "Mobil ini belum siap dinaiki.",
      "Aku belum bisa naik sekarang."
    ],
    "far": [
      "Aku harus lebih dekat ke mobil",
      "Aku masih terlalu jauh.",
      "Dekat sedikit lagi ah."
    ],
    "missing": [
      "Nggak ada mobil di dekat sini",
      "Mobilnya mana ya?",
      "Belum ada kendaraan yang bisa dinaiki."
    ],
    "busy": [
      "Aku belum bisa masuk sekarang",
      "Sebentar, belum bisa naik.",
      "Nanti aku coba lagi."
    ],
    "cancelEntry": [
      "Batal naik dulu deh.",
      "Aku nggak jadi masuk.",
      "Lain kali aja."
    ],
    "exitBlocked": [
      "Permisi, pintunya terhalang",
      "Aku belum bisa turun, jalannya tertutup.",
      "Minggir sedikit, aku mau turun."
    ],
    "exitMoving": [
      "Berhenti dulu, aku mau turun.",
      "Tunggu mobil berhenti baru aku turun.",
      "Mobil masih bergerak, belum aman turun."
    ],
    "exit": [
      "Aku turun dulu ya.",
      "Permisi, mau keluar.",
      "Aku sampai sini aja."
    ],
    "boarded": [
      "Semua siap? Kita jalan.",
      "Oke, penumpangnya sudah siap.",
      "Sip, sekarang bisa jalan."
    ]
  },
  "Horn & invitation": {
    "accept": [
      "Boleh, aku ikut ya!",
      "Asik, aku nebeng!",
      "Oke, tunggu aku.",
      "Makasih, aku naik ya."
    ],
    "decline": [
      "Makasih, aku jalan aja",
      "Nggak dulu, makasih.",
      "Aku lanjut jalan kaki ya.",
      "Lain kali aja."
    ]
  },
  "Driving & obstacles": {
    "waitBoarding": [
      "Bentar, ada yang mau naik.",
      "Tunggu penumpang duduk dulu.",
      "Mobil belum bisa jalan, masih ada kursi yang direservasi.",
      "Aku tunggu mereka masuk dulu."
    ],
    "waitExit": [
      "Tunggu, ada yang mau turun.",
      "Jangan jalan dulu, penumpang lagi keluar.",
      "Sebentar, tunggu pintunya kosong."
    ],
    "impact": [
      "Aduh, mobilnya ketabrak!",
      "Waduh, kena benturan.",
      "Hati-hati, ada tabrakan!"
    ],
    "wall": [
      "Aduh, ada penghalang di depan.",
      "Jalan tertutup, nggak bisa maju.",
      "Mobil mentok nih."
    ],
    "slope": [
      "Tanjakannya menghalangi mobil.",
      "Permukaan miring, susah lewat sini.",
      "Waduh, mobil tertahan di lereng."
    ],
    "actorHit": [
      "Awas, ada orang di jalan!",
      "Aduh, hati-hati orang lewat.",
      "Ada orang di depan mobil!"
    ],
    "vehicleHit": [
      "Waduh, tabrakan sama mobil lain!",
      "Ada kendaraan yang menabrak!",
      "Aduh, kena mobil lain."
    ],
    "objectHit": [
      "Ada benda menghalangi mobil.",
      "Waduh, kena barang di jalan.",
      "Mobil tertahan benda."
    ],
    "yield": [
      "Tunggu, ada orang lewat.",
      "Aku kasih jalan dulu.",
      "Jalannya belum kosong nih."
    ],
    "assistBrake": [
      "Assist lagi ngerem.",
      "Pelan dulu, bantuan berkendara aktif.",
      "Mobil mengurangi kecepatan otomatis."
    ],
    "recoveryWait": [
      "Mobil terguling, lagi cari posisi aman.",
      "Bentar, mobil sedang dipulihkan.",
      "Cari tempat aman buat membalik mobil."
    ],
    "recovered": [
      "Sip, mobil sudah tegak lagi.",
      "Mobil sudah kembali ke posisi aman.",
      "Oke, bisa lanjut lagi."
    ]
  },
  "NPC reactions": {
    "push": [
      "minggir!",
      "Permisi, mau lewat.",
      "Boleh geser sedikit?",
      "Awas, aku mau lewat."
    ],
    "recruit": [
      "Bantu aku!",
      "Tolong bantu sini!",
      "Ayo bantu aku!"
    ],
    "dodge": [
      "Awas mobil!",
      "Waduh, minggir dulu!",
      "Hati-hati kendaraan lewat!"
    ],
    "flee": [
      "Aduh, menjauh dulu ah.",
      "Aku harus lari dari sini.",
      "Bahaya, aku pergi dulu."
    ]
  }
};
export const DEFAULT_EVENT_BUBBLES=Object.freeze(Object.assign({},...Object.values(EVENT_BUBBLE_GROUPS)));
export const VEHICLE_ENTRY_TEXT=Object.fromEntries(Object.entries(DEFAULT_EVENT_BUBBLES).map(([k,v])=>[k,v[0]]));
const configByPawn=new WeakMap(),memory=new WeakMap(),contacts=new WeakMap();
const urgent=new Set(['impact','vehicleHit','actorHit','slope','wall','objectHit','recoveryWait','recovered','blocked','exitBlocked','overlap','full','flee','dodge']);
const sustained=new Set(['waitBoarding','waitExit','exitMoving','yield','assistBrake','recoveryWait','wall','slope','objectHit']);
export function normalizeEventBubbles(raw){const out={};for(const key of Object.keys(DEFAULT_EVENT_BUBBLES)){if(!Array.isArray(raw?.[key]))continue;out[key]=[...new Set(raw[key].filter(v=>typeof v==='string').map(v=>v.trim().slice(0,120)).filter(Boolean))].slice(0,16)}return out}
const emptyConfig={};
export function bindEventBubbleConfig(p,config){if(p)configByPawn.set(p,config||emptyConfig)}
export function vehicleEntryFeedback(p,event,now){if(!p||p.hp<=0||!Number.isFinite(now)||!Object.hasOwn(DEFAULT_EVENT_BUBBLES,event))return false;const cfg=configByPawn.get(p),lines=cfg?.[event]??DEFAULT_EVENT_BUBBLES[event];if(!lines.length)return false;
 let s=memory.get(p);if(!s){s={lastByEvent:new Map(),active:null};memory.set(p,s)}
 const prev=s.lastByEvent.get(event),priority=urgent.has(event)?3:sustained.has(event)?2:1,active=s.active;
 if(prev&&now-prev.at<(sustained.has(event)?6000:3500))return false;
 if(active&&now-active.at<700&&priority<=active.priority&&!['accept','recovered','boarded'].includes(event))return false;
 if(active&&now-active.at<1400&&priority<active.priority&&!['recovered','boarded'].includes(event))return false;
 let i=prev?Math.floor(Math.random()*lines.length):cfg&&lines.length>1?Math.floor(Math.random()*lines.length):0;if(lines.length>1&&lines[i]===prev?.text)i=(i+1)%lines.length;
 const text=lines[i];s.lastByEvent.set(event,{at:now,text});s.active={event,at:now,priority};p.vehicleEntryBubble=[text,now+(sustained.has(event)?3500:3000)];return true
}
export function vehicleEntryBubble(p,now){return p?.hp>0&&p.vehicleEntryBubble?.[1]>now?p.vehicleEntryBubble[0]:''}
export function contactBubbleEvent(e){const kind=String(e?.kind||'').toLowerCase();if(kind.includes('actor'))return 'actorHit';if(kind.includes('vehicle')||kind.includes('chassis'))return 'vehicleHit';if(kind.includes('pickup')||kind.includes('push ')||kind.includes('impact light')||kind.includes('impact heavy'))return 'objectHit';if(kind==='wall'||kind==='blocked'){const y=Math.abs(e.normal?.[1]||0);return y>.2&&y<.98?'slope':'wall'}if(kind==='seat blocked')return 'blocked';return 'impact'}
export function stepVehicleContactBubbles(w,now){for(const [id,p] of Object.entries(w.players||{})){const s=p.possession;if(!s||s.phase!=='active'||p.hp<=0)continue;const o=w.items?.[s.itemId],e=o?.vehicleEvent;if(!o||o.useBy!==id||!e||!Number.isFinite(e.at)||now-e.at>600||e.at>now+100)continue;const old=contacts.get(p);if(old?.item===o&&old.seq===e.seq&&old.at===e.at)continue;contacts.set(p,{item:o,seq:e.seq,at:e.at});if((e.before||0)<.15&&(e.impulse||0)<=0)continue;vehicleEntryFeedback(p,contactBubbleEvent(e),now)}}
