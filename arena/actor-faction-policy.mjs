import {enemyTeamAllows} from './team-policy.mjs?v=0.4.89';
// Actor identity is independent of movement/combat behavior.
export const CHARACTER_ACTOR_TYPES=['npc','enemy','ally'];
export function actorRole(raw,type){return CHARACTER_ACTOR_TYPES.includes(type)?type:CHARACTER_ACTOR_TYPES.includes(raw?.role)?raw.role:'enemy'}
export function defaultBehavior(role){return role==='ally'?'companion':role==='npc'?'roam':'combat'}
// v0.4.87 stored companions as a behavior on NPC/Enemy. Preserve existing authored allies.
export function migrateActorFaction(raw){if(!raw||typeof raw!=='object'||!raw.ai)return raw;const a=raw.ai,legacy=a.behavior==='ally';if(!legacy)return raw;if(raw.type==='npc'||raw.type==='enemy'||raw.type==='ally')return {...raw,type:'ally',ai:{...a,role:'ally',behavior:'companion'}};if(raw.type==='ai_spawner')return {...raw,ai:{...a,role:'ally',behavior:'companion'}};return raw}
export function humanPlayer(p){return !!p&&!p.aiSource&&!CHARACTER_ACTOR_TYPES.includes(p.actorType)}
export function enemyOpponent(p,attacker=null,rules=null,teams=null){return !!p&&(humanPlayer(p)||p.actorType==='ally'||p.actorType==='enemy'&&!!attacker?.teamId&&!!p.teamId)&&(!attacker||enemyTeamAllows(attacker,p,rules,attacker.teamAttackRules)&&(!teams||!attacker.teamId||attacker.teamId!==p.teamId||teams[attacker.teamId]?.friendlyFire===true))}
export function enemyCombatTarget(players,id,p,c,range,canTarget,rules=null,teams=null){let best=null,bestPriority=Infinity,bestD=Infinity;for(const [key,q] of Object.entries(players||{})){if(key===id||!enemyOpponent(q,p,rules,teams)||!canTarget(q)||Math.abs((p.y||0)-(q.y||0))>=(c.playerHeight||1.65)*.75)continue;const d=Math.hypot(q.x-p.x,q.z-p.z),priority=humanPlayer(q)?0:1;if(d>range)continue;if(priority<bestPriority||priority===bestPriority&&(d<bestD||d===bestD&&key<best?.[0])){best=[key,q];bestPriority=priority;bestD=d}}return best}
