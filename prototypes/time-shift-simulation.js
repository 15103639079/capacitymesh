#!/usr/bin/env node
// PROTOTYPE — 不接真实账号或第三方套餐。
// 要回答的问题：在“低频用户闲置、高频用户消耗”的假设下，时区错峰能否让共享池稳定兑付？

const readline = require('readline');

const scenario = {
  members: 1000,
  monthlyUnitsPerMember: 100,
  lowFrequencyShare: 0.72,
  lowFrequencyUse: 18,
  highFrequencyUse: 148,
  reserveCoverage: 0.20,
  peakOverlap: 0.34,
};

function simulate(input) {
  const low = Math.round(input.members * input.lowFrequencyShare);
  const high = input.members - low;
  const issued = input.members * input.monthlyUnitsPerMember;
  const lowUse = low * input.lowFrequencyUse;
  const highUse = high * input.highFrequencyUse;
  const reusable = Math.max(0, low * (input.monthlyUnitsPerMember - input.lowFrequencyUse));
  const highShortfall = Math.max(0, highUse - high * input.monthlyUnitsPerMember);
  const timeShiftAvailable = Math.round(reusable * (1 - input.peakOverlap));
  const reserve = Math.round(issued * input.reserveCoverage);
  const served = Math.min(highShortfall, timeShiftAvailable + reserve);
  const queued = Math.max(0, highShortfall - served);
  const coverage = highShortfall ? ((timeShiftAvailable + reserve) / highShortfall) * 100 : 100;
  return { low, high, issued, lowUse, highUse, reusable, highShortfall, timeShiftAvailable, reserve, served, queued, coverage };
}

function print() {
  const r = simulate(scenario);
  console.clear();
  console.log('CapacityMesh 时间差共享实验（模拟，不连接真实套餐）\n');
  console.log(`成员: ${scenario.members}｜低频: ${(scenario.lowFrequencyShare * 100).toFixed(0)}%｜高频: ${(100 - scenario.lowFrequencyShare * 100).toFixed(0)}%`);
  console.log(`每人月度模拟额度: ${scenario.monthlyUnitsPerMember} 单位｜峰时重叠: ${(scenario.peakOverlap * 100).toFixed(0)}%｜储备: ${(scenario.reserveCoverage * 100).toFixed(0)}%\n`);
  console.log(`低频用户闲置量:       ${r.reusable.toLocaleString()} 单位`);
  console.log(`可由时区错峰承接:     ${r.timeShiftAvailable.toLocaleString()} 单位`);
  console.log(`高频用户额外需求:     ${r.highShortfall.toLocaleString()} 单位`);
  console.log(`平台储备补位:         ${r.reserve.toLocaleString()} 单位`);
  console.log(`可服务额外需求:       ${r.served.toLocaleString()} 单位`);
  console.log(`需要排队 / 无法兑付:  ${r.queued.toLocaleString()} 单位`);
  console.log(`覆盖率:               ${r.coverage.toFixed(1)}%\n`);
  console.log('结论: ' + (r.queued === 0 ? '在当前假设下，错峰容量 + 储备足以覆盖高频需求。' : '当前假设下仍有缺口，不能承诺“永久可用”。'));
  console.log('\n命令: [m]成员数  [l]低频占比  [o]峰时重叠  [r]储备比例  [q]退出');
}

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
function ask(prompt, key, transform) {
  rl.question(prompt, (value) => { const next = transform(value); if (Number.isFinite(next)) scenario[key] = next; print(); loop(); });
}
function loop() {
  rl.question('> ', (command) => {
    if (command === 'q') return rl.close();
    if (command === 'm') return ask('成员数: ', 'members', Number);
    if (command === 'l') return ask('低频占比（0–1）: ', 'lowFrequencyShare', Number);
    if (command === 'o') return ask('峰时重叠（0–1）: ', 'peakOverlap', Number);
    if (command === 'r') return ask('储备比例（0–1）: ', 'reserveCoverage', Number);
    print(); loop();
  });
}

print();
loop();
