export const PITCH = Object.freeze({
  width: 1040, height: 540, goal: 144, depth: 32, bar: 44, post: 4,
  boxDepth: 154, boxWidth: 310, spot: 106, circle: 77
});

export const MATCH = Object.freeze({ seconds: 180, half: 90, step: 1 / 120, goalBreak: 2.6, halfBreak: 3.4 });
export const PLAYER = Object.freeze({
  speed: 149, sprint: 227, carry: 0.89, drain: 0.30, refill: 0.20,
  control: 19, tackle: 29, tackleTime: 0.23, tackleCooldown: 0.65
});
export const BALL = Object.freeze({ radius: 5.5, drag: 0.71, gravity: 400, pass: 425, shot: 610 });
export const BRAIN = Object.freeze({ pace: 130, press: 172, scan: 0.16, keeper: 154 });

export const CLUBS = [
  { name: 'Home', nick: 'Sundown FC', shirt: '#ec5446', shade: '#a92d2c', shorts: '#fff2d5', keeper: '#f7b947',
    roster: [[1, 'Vale'], [4, 'Reed'], [6, 'Solis'], [8, 'Marlowe'], [9, 'Vega']] },
  { name: 'Away', nick: 'Blue Coast', shirt: '#5195f7', shade: '#244d9a', shorts: '#172748', keeper: '#52d6c2',
    roster: [[1, 'Costa'], [3, 'Ives'], [5, 'Okoro'], [7, 'Lin'], [10, 'Silva']] }
];
