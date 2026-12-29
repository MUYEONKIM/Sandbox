import { TRIP_ART as Art } from './art';

/** 장비 그림 묶음(gear-32.png, gear-96.png)의 칸. 악세서리는 묶음에 없어 -1 */
export const gearFrame = (id: string) => {
  const m = /^([a-z]+)_(weapon|coat)([12])$/.exec(id);
  const land = m ? Art.gear.indexOf(m[1]) : -1;
  return land < 0 ? -1 : land * 4 + (m![2] === 'coat' ? 2 : 0) + +m![3] - 1;
};
