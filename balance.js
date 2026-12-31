// All game numbers live here
const BAL = {
  up: {
    atk:  { base: 12, grow: 1.155, val: l => 10 * Math.pow(1.10, l) },
    hp:   { base: 12, grow: 1.155, val: l => 110 * Math.pow(1.10, l) },
    crit: { base: 40, grow: 1.13, max: 70, val: l => 0.05 + l * 0.01 },
    cdmg: { base: 40, grow: 1.15, val: l => 1.5 + l * 0.1 },
    spd:  { base: 50, grow: 1.19, max: 50, val: l => 1.2 + l * 0.08 },
  },
  cost: (k, l) => Math.floor(BAL.up[k].base * Math.pow(BAL.up[k].grow, l)),
  isBoss: s => s % 10 === 0,
  count: s => BAL.isBoss(s) ? 1 : Math.min(3 + Math.floor(s / 15), 6),
  mobHp: s => 26 * Math.pow(1.165, s - 1) * Math.pow(1.014, Math.max(0, s - 20)) * (BAL.isBoss(s) ? 6 : 1),
  mobAtk: s => 7 * Math.pow(1.145, s - 1) * Math.pow(1.012, Math.max(0, s - 20)) * (BAL.isBoss(s) ? 1.5 : 1),
  mobGold: s => Math.ceil(9 * Math.pow(1.165, s - 1) * (BAL.isBoss(s) ? 6 : 1)),
  mobEvery: s => Math.max(1.5, 3.0 - s * 0.015),
  gems: s => 10 + (s / 10 - 1) * 5,
  loseShare: 0.4, // share of the bounty kept, scaled by damage dealt, when you fall
  // equipment: chance that a monster drops a piece (bosses always do)
  drop: 0.06,
  rarity: s => { const r = Math.random(), b = BAL.isBoss(s) ? 1.6 : 1, k = Math.min(1, s / 100) * b; return r < .02 * k ? 3 : r < .14 * k ? 2 : r < .15 + .35 * k ? 1 : 0; },
  duelHp: 6, // health multiplier in duels so they last
};
const SKINS = {
  normal:  { n: 'ชุดชายหาด', cost: 0, atk: 0, crit: 0, a: '#49d6ff', b: '#1668ff', core: '#ffffff', say: 'รับไปซะ!' },
  ink:     { n: 'มังงะหมึกดำ', cost: 25, atk: 0, crit: .08, a: '#ffffff', b: '#8d8d99', core: '#0a0a0e', ink: true, say: "Nah I'd Weeb" },
  marshal: { n: 'จอมพลทองคำ', cost: 60, atk: .35, crit: 0, a: '#ffd04a', b: '#e8341c', core: '#fffbe0', say: 'ทั้งกองทัพ ยิง!' },
  neon:    { n: 'ดีเจนีออน', cost: 110, atk: .25, crit: .15, a: '#ff5cc8', b: '#7a2bff', core: '#d8fbff', say: 'ดรอปเบส!' },
};
const RARE = [['ธรรมดา', '#c3ced9'], ['หายาก', '#3fa9ff'], ['มหากาพย์', '#b566ff'], ['ตำนาน', '#ffb521'], ['เทพสมุทร', '#ff4a78']];
const GEAR = {
  glove: { n: 'ปลอกแขน', what: 'พลังโจมตี', v: [.08, .16, .28, .45, .70] },
  neck:  { n: 'สร้อย', what: 'คริ', v: [.02, .04, .07, .11, .16] },
  cape:  { n: 'ผ้าคลุม', what: 'พลังชีวิต', v: [.10, .20, .35, .55, .85] },
  boots: { n: 'กำไลเท้า', what: 'ความเร็วตี', v: [.04, .08, .13, .20, .30] },
};
