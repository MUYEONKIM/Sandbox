import { CatmullRomCurve3, Vector3 as V } from 'three';
import { FAIR_LOTS } from '../../game/fairLots';

/** 공원을 한 바퀴 도는 꼬마기차의 선로(기차역 자리에서 잰 점). 둘레의 나무도 이 길을 비켜 선다(scenery.ts). */
export const route=new CatmullRomCurve3([[35,96],[12,96],[4,92],[3,80],[3,18],[4,8],[12,3],[86,3],[95,7],[96,17],[96,83],[94,93],[85,96]].map(([x,z])=>new V(x-35,0,z-93)),true,'catmullrom',.15);
const spots=route.getSpacedPoints(260).map(p=>[p.x+FAIR_LOTS.train.x,p.z+FAIR_LOTS.train.z] as const);
/** 선로까지의 거리(칸) */
export const railGap=(x:number,z:number)=>Math.min(...spots.map(([u,v])=>Math.hypot(u-x,v-z)));
