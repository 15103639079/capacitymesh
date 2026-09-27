// 简易 AI — 向听贪心：胡必抢，杠必开，吃/碰看进张，打牌打向听最优。
// 包牌报牌视为自动接受（桌上规则"必须报"）。

import { Kind, suitOf, VoidSuit } from "../domain/tiles";
import { shantenOf } from "../domain/shanten";
import { Bot, BotView } from "./gamestate";
import { Action, Prompt } from "./hand";

function rulesOf(view: BotView) {
  const r = view.rules;
  return { sevenPairs: r.sevenPairs, thirteenOrphans: r.thirteenOrphans, quadAsTwoPairs: r.quadAsTwoPairs };
}

function bestDiscard(hand: Kind[], view: BotView, open: number): { tile: Kind; shanten: number } {
  let bestTile = hand[0]!;
  let bestSh = Infinity;
  for (let i = 0; i < hand.length; i++) {
    const rest = hand.filter((_, j) => j !== i);
    const sh = shantenOf(rest, view.wildKind, rulesOf(view), open);
    if (sh < bestSh) {
      bestSh = sh;
      bestTile = hand[i]!;
    }
  }
  return { tile: bestTile, shanten: bestSh };
}

export function makeBot(): Bot {
  return (view: BotView): Action => {
    const prompt = view.prompt;

    if (prompt.kind === "dingque") {
      // 定缺：挑最少的那门
      const counts: Record<string, number> = { pin: 0, man: 0, sou: 0 };
      for (const t of prompt.hand) {
        const s = suitOf(t);
        if (s !== "honor") counts[s]!++;
      }
      const suit = (Object.keys(counts) as VoidSuit[]).sort((a, b) => counts[a]! - counts[b]!)[0]!;
      return { type: "dingque", suit };
    }

    if (prompt.kind === "baoDeclare") {
      // 报牌：接受包牌（同源三副露达成时的桌上声明）
      return { type: "bao-declare", accept: true };
    }

    if (prompt.kind === "claim") {
      if (prompt.hu) return { type: "hu" };
      if (prompt.gang) return { type: "gang" };
      // 碰/吃：看打一张之后的向听是否变好
      const open = view.openSets;
      const now = shantenOf(view.hand, view.wildKind, rulesOf(view), open);
      // 鸣牌后还要打一张 — 比较最优打牌后的 13 当量向听
      const afterClaim = (remove: Kind[]) => {
        let after = view.hand.slice();
        for (const t of remove) after.splice(after.indexOf(t), 1);
        return bestDiscard(after, view, open + 1).shanten;
      };
      if (prompt.peng && afterClaim([prompt.tile]) <= now) return { type: "peng" };
      for (const pair of prompt.chi) {
        if (afterClaim(pair) <= now) return { type: "chi", pair };
      }
      return { type: "pass" };
    }

    // turn
    if (prompt.canWin) return { type: "zimo" };
    if (prompt.anGang.length > 0) return { type: "angang", tile: prompt.anGang[0]! };
    if (prompt.buGang.length > 0) return { type: "bugang", tile: prompt.buGang[0]! };

    // 缺门优先打
    const voidTiles = prompt.hand.filter((t) => prompt.hand.length && isVoid(view, t));
    if (voidTiles.length > 0) return { type: "discard", tile: voidTiles[0]! };

    const open = view.openSets;
    if (prompt.canRiichi) {
      // 找一张打出后听牌的牌
      for (let i = 0; i < prompt.hand.length; i++) {
        const rest = prompt.hand.filter((_, j) => j !== i);
        if (shantenOf(rest, view.wildKind, rulesOf(view), open) <= 0) {
          return { type: "discard", tile: prompt.hand[i]!, riichi: true };
        }
      }
    }
    return { type: "discard", tile: bestDiscard(prompt.hand, view, open).tile };
  };
}

function isVoid(view: BotView, t: Kind): boolean {
  return view.dingque != null && suitOf(t) === view.dingque;
}

export const bots = { makeBot };
