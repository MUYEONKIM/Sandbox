import Phaser from 'phaser';

/**
 * 그림 목록을 깊이대로 늘어놓는 지름길(2026-12-30). 걷는 동안에는 내 깊이가 바뀔 때마다 목록 전체를 다시 정렬하는데, 바뀐 것은 몇 장뿐이라
 * 이미 거의 늘어서 있다. Phaser의 합치기 정렬은 그래도 전부를 여러 번 옮겨서(강변 1,400장에 0.4ms), 앞에서부터 제자리에 끼우는 것으로 바꾼다.
 * 깊이가 같은 것의 차례를 지키는 것도 같아 결과가 같다. 많이 흐트러져 있으면(맵에 들어갈 때) 원래 정렬로 넘긴다.
 * Phaser를 올리면 node_modules/phaser/src/gameobjects/DisplayList.js의 depthSort와 다시 견준다.
 */
type Child = { _depth: number };

/** 끼우며 옮긴 수가 limit을 넘으면 그만두고 false를 돌려준다(그때까지 옮긴 것도 같은 깊이의 차례를 지킨다). */
export function settle(list: Child[], limit: number) {
  let last = list.length ? list[0]._depth : 0;
  for (let i = 1; i < list.length; i++) {
    const child = list[i];
    const depth = child._depth;
    if (depth >= last) {
      last = depth;
      continue;
    }
    let j = i;
    while (j > 0 && list[j - 1]._depth > depth) {
      list[j] = list[j - 1];
      j--;
    }
    list[j] = child;
    limit -= i - j;
    if (limit < 0) return false;
  }
  return true;
}

/** 게임을 만들기 전에 한 번 부른다. */
export function installQuickSort() {
  const proto = Phaser.GameObjects.DisplayList.prototype as unknown as { list: Child[]; sortChildrenFlag: boolean; depthSort(): void };
  const slow = proto.depthSort;
  proto.depthSort = function (this: typeof proto) {
    if (!this.sortChildrenFlag) return;
    if (settle(this.list, this.list.length * 4)) this.sortChildrenFlag = false;
    else slow.call(this);
  };
}
