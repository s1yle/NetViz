'use strict';
const fs = require('node:fs'),
  vm = require('node:vm'),
  path = require('node:path');
const root = path.resolve(__dirname, '..');
const context = vm.createContext({});
for (const [, src] of fs.readFileSync(path.join(root, 'index.html'), 'utf8').matchAll(/<script src="([^"]+)"/g)) {
  const code = fs.readFileSync(path.join(root, src), 'utf8');
  const script = new vm.Script(code, { filename: src });
  if (/^js\/(data\/|core\/(base|validate|quiz|practice|cli|store)\.js)/.test(src)) script.runInContext(context);
}
const N = context.NetViz;
let combinations = 0,
  steps = 0,
  questions = 0,
  faults = 0,
  fills = 0;
for (const sc of Object.values(N.scenarios)) {
  try {
    const res = N.validate(sc);
    console.log('✓', sc.meta.title, res);
    combinations += res.combinations;
    steps += res.steps;
    questions += res.questions;
    faults += res.faults;
    fills += res.fills;
  } catch (e) {
    console.error(sc.meta.id, e);
    process.exitCode = 1;
  }
}
console.log(Object.keys(N.scenarios).length, '个场景', combinations, '种配置', steps, '步', questions, '道题');
console.log(faults, '道排错题', fills, '组状态表填空');
module.exports = N;
