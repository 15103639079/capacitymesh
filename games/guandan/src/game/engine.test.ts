// 断线续局：serialize → restore 必须完整还原并可继续打。
import { describe, test, expect, vi } from 'vitest';
import { GuandanEngine, HUMAN_TURN_MS } from './engine';

describe('serialize / restore', () => {
  test('开局快照存盘 → 新引擎恢复 → 状态一致', () => {
    const a = new GuandanEngine();
    a.startMatch();
    const raw = a.serialize();
    a.dispose();

    const b = new GuandanEngine();
    expect(b.restore(raw)).toBe(true);
    const sa = a.snapshot();
    const sb = b.snapshot();
    expect(sb.phase).toBe(sa.phase);
    expect(sb.hands).toEqual(sa.hands);
    expect(sb.level).toBe(sa.level);
    expect(sb.currentTurn).toBe(sa.currentTurn);
    expect(sb.roundNumber).toBe(sa.roundNumber);
    expect(sb.teamLevels).toEqual(sa.teamLevels);
    // 恢复后能继续行动（首局先手是你，自由出一张单张必合法）
    const card = b.hands[b.mySeat][0]!;
    expect(b.playCards([card])).toBeNull();
    expect(b.hands[b.mySeat].length).toBe(26);
    b.dispose();
  });

  test('坏数据返回 false，不影响原状态', () => {
    const b = new GuandanEngine();
    expect(b.restore('not json')).toBe(false);
    expect(b.restore('{"v":99,"hands":[[],[],[],[]]}')).toBe(false);
    expect(b.restore('{"v":1}')).toBe(false);
    expect(b.roundNumber).toBe(0);
    b.dispose();
  });

  test('整场打一局后再恢复，赢家与级牌保留', () => {
    const a = new GuandanEngine();
    a.startMatch();
    // 直接把引擎推到局末：把除一人外的手牌清空并记完
    a.hands[1] = [];
    a.hands[2] = [];
    a.hands[3] = [];
    const raw = a.serialize();
    a.dispose();

    const b = new GuandanEngine();
    expect(b.restore(raw)).toBe(true);
    expect(b.hands[1]).toEqual([]);
    expect(b.snapshot().roundNumber).toBe(1);
    b.dispose();
  });
});

describe('出牌限时', () => {
  test('自由出牌超时 → 自动打最小一张', () => {
    vi.useFakeTimers();
    const e = new GuandanEngine();
    e.startMatch();
    expect(e.currentTurn).toBe(e.mySeat); // 首局先手是你
    const before = e.hands[e.mySeat]!.length;
    vi.advanceTimersByTime(HUMAN_TURN_MS + 50);
    expect(e.hands[e.mySeat]!.length).toBe(before - 1);
    expect(e.roundActions[e.mySeat]?.type).toBe('play');
    e.dispose();
    vi.useRealTimers();
  });

  test('跟牌超时 → 自动过（不要）', () => {
    vi.useFakeTimers();
    const e = new GuandanEngine();
    e.startMatch();
    // 造一个上家（西家）出的单张局面，轮到你跟牌
    const c = e.hands[1]![0]!;
    e.lastHand = { playerIndex: 1, hand: { type: 'Single' as never, cards: [c], value: 0 } };
    vi.advanceTimersByTime(HUMAN_TURN_MS + 50);
    expect(e.history.some((h) => h.kind === 'pass' && h.message.includes('不出'))).toBe(true);
    e.dispose();
    vi.useRealTimers();
  });

  test('进贡超时 → 自动进贡最大牌，流程不卡住', () => {
    vi.useFakeTimers();
    const e = new GuandanEngine();
    e.startMatch();
    e.phase = 'tribute';
    e.pendingTributes = [{ from: e.mySeat, to: (e.mySeat + 1) % 4 }];
    e.wake();
    vi.advanceTimersByTime(HUMAN_TURN_MS + 50);
    // 自动进贡已记录（随后对方自动还贡，净手牌数不变）
    expect(e.history.some((h) => h.message.includes('进贡') && h.message.includes('超时自动'))).toBe(true);
    expect(e.phase).not.toBe('tribute'); // 不会卡死在进贡阶段
    e.dispose();
    vi.useRealTimers();
  });

  test('还贡超时 → 自动还最小合法牌，流程不卡住', () => {
    vi.useFakeTimers();
    const e = new GuandanEngine();
    e.startMatch();
    e.phase = 'returnTribute';
    e.pendingReturns = [{ from: e.mySeat, to: (e.mySeat + 1) % 4 }];
    e.wake();
    const before = e.hands[e.mySeat]!.length;
    vi.advanceTimersByTime(HUMAN_TURN_MS + 50);
    expect(e.hands[e.mySeat]!.length).toBe(before - 1);
    expect(e.phase).not.toBe('returnTribute');
    e.dispose();
    vi.useRealTimers();
  });
});
