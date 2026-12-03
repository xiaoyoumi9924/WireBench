#!/usr/bin/env node
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const SRC = path.join(__dirname);
const PACK = path.join(path.dirname(SRC), '考场交付包_TDX-PITE');
const engine = require(path.join(SRC, 'exam-engine.js'));
const asmDecoder = new TextDecoder('gbk', {fatal: true});

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log('  [PASS]', name);
  } catch (err) {
    console.error('  [FAIL]', name, '\n   ', err.message);
    process.exitCode = 1;
  }
}

console.log('=== 1. ES5 语法兼容性检查 ===');
const jsFiles = [
  'exam-engine.js', 'baodi-data.js', 'asm-sources.js', 'asm-encoding.js', 'reference-data.js',
  'diagnostic-data.js', 'practice-data.js', 'preview.js', 'recognition.js',
  'library-content.js', 'library-combination-questions.js', 'library-module-additions.js', 'library-wiring.js', 'support.js', 'practice.js'
];
for (const file of jsFiles) {
  test('Syntax & ES5 purity: ' + file, () => {
    const code = fs.readFileSync(path.join(SRC, file), 'utf8');
    new vm.Script(code, { filename: file });
    if (!/data\.js|sources\.js/.test(file)) {
      assert(!/\b(const|let)\s+[a-zA-Z_$]/.test(code), file + ' contains ES6 const/let');
      assert(!/=>/.test(code), file + ' contains ES6 arrow function');
      assert(!/`/.test(code), file + ' contains ES6 template literal');
    }
  });
}

// 在沙盒中加载全库数据 + 识别引擎
const sandbox = {
  window: {},
  document: {
    getElementById: () => null,
    querySelectorAll: () => []
  }
};
sandbox.window = sandbox;
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(SRC, 'exam-engine.js'), 'utf8'), sandbox);
vm.runInContext(fs.readFileSync(path.join(SRC, 'baodi-data.js'), 'utf8'), sandbox);
vm.runInContext(fs.readFileSync(path.join(SRC, 'asm-sources.js'), 'utf8'), sandbox);
vm.runInContext(fs.readFileSync(path.join(SRC, 'reference-data.js'), 'utf8'), sandbox);
vm.runInContext(fs.readFileSync(path.join(SRC, 'diagnostic-data.js'), 'utf8'), sandbox);
vm.runInContext(fs.readFileSync(path.join(SRC, 'practice-data.js'), 'utf8'), sandbox);
vm.runInContext(fs.readFileSync(path.join(SRC, 'recognition.js'), 'utf8'), sandbox);
for (const file of ['library-content.js', 'library-combination-questions.js', 'library-module-additions.js', 'library-wiring.js']) {
  vm.runInContext(fs.readFileSync(path.join(SRC, file), 'utf8'), sandbox);
}

console.log('\n=== 2. 全库 140 主源码 + 24 保底源码零报错体检 ===');
test('All 140 main ASM sources pass lintAsm with 0 errors & 0 warnings', () => {
  const ids = Object.keys(sandbox.tdxAsmSources);
  assert.strictEqual(ids.length, 140);
  for (const id of ids) {
    const res = engine.lintAsm(sandbox.tdxAsmSources[id]);
    assert.strictEqual(res.ok, true, id + ' lint errors: ' + JSON.stringify(res.errors));
    assert.strictEqual(res.warnings.length, 0, id + ' lint warnings: ' + JSON.stringify(res.warnings));
  }
});

test('All 24 baodi ASM sources pass lintAsm with 0 errors & 0 warnings', () => {
  const items = sandbox.tdxBaodiData.items;
  assert.strictEqual(items.length, 24);
  for (const item of items) {
    const res = engine.lintAsm(item.code);
    assert.strictEqual(res.ok, true, item.id + ' lint errors: ' + JSON.stringify(res.errors));
    assert.strictEqual(res.warnings.length, 0, item.id + ' lint warnings: ' + JSON.stringify(res.warnings));
  }
});

console.log('\n=== 3. ASM 排雷体检器 12 项负向拦截验证 ===');
test('Catches DL label, FFH missing 0, MOV DS @DATA, odd port, slot collision, IR4 mask, missing EOI, RET instead of IRET, missing END', () => {
  const bad = [
    'PORT_B  EQU 0643H',
    'PPI_CTL EQU 0646H',
    'PIT_CH0 EQU 0640H',
    'IRQ7_VECTOR EQU 0FH * 4',
    '.CODE',
    'START:',
    '  MOV DS, @DATA',
    '  MOV AL, FFH',
    '  OUT 21H, AL',
    '  MOV WORD PTR ES:[IRQ7_VECTOR], OFFSET HANDLE_IRQ7',
    'DL: LOOP DL',
    'HANDLE_IRQ7:',
    '  PUSH AX',
    '  RET'
  ].join('\n');
  const res = engine.lintAsm(bad);
  const rules = res.errors.map(e => e.rule);
  assert(rules.includes('E02_REG_LABEL'), 'missing E02_REG_LABEL');
  assert(rules.includes('E03_HEX_PREFIX'), 'missing E03_HEX_PREFIX');
  assert(rules.includes('E04_SEG_IMM'), 'missing E04_SEG_IMM');
  assert(rules.includes('E05_ODD_PORT'), 'missing E05_ODD_PORT');
  assert(rules.includes('E05_SLOT_COLLISION'), 'missing E05_SLOT_COLLISION');
  assert(rules.includes('E06_MASK_IR4'), 'missing E06_MASK_IR4');
  assert(rules.includes('E07_MISSING_EOI'), 'missing E07_MISSING_EOI');
  assert(rules.includes('E08_ISR_NO_IRET'), 'missing E08_ISR_NO_IRET');
  assert(rules.includes('E12_MISSING_END'), 'missing E12_MISSING_END');
});

test('Catches Chinese punctuation in code, PIT overflow, and IOY slot mismatch', () => {
  const bad2 = 'PIT_CH0 EQU 0600H\n.CODE\nSTART:\n  MOV DX, PIT_CH0\n  MOV AX, 70000\n  MOV AL，1\nEND START';
  const res = engine.lintAsm(bad2, { slots: { '8254': 2 } });
  const rules = res.errors.map(e => e.rule);
  assert(rules.includes('E01_NON_ASCII'), 'missing E01_NON_ASCII');
  assert(rules.includes('E10_PIT_OVERFLOW'), 'missing E10_PIT_OVERFLOW');
  assert(rules.includes('E05_SLOT_MISMATCH'), 'missing E05_SLOT_MISMATCH');
});

console.log('\n=== 4. 通用参数重写引擎全品类验证 ===');
test('Rewrite 8254+8255 IOY & 0.5s period on V06LED2S passes linter', () => {
  const rw = engine.rewriteAsm('V06LED2S', sandbox.tdxAsmSources.V06LED2S, {
    slots: { '8254': 2, '8255': 0 }, pitSec: 0.5
  });
  assert.strictEqual(rw.ok, true);
  assert(rw.source.includes('PIT_CH0 EQU 0680H'));
  assert(rw.source.includes('PORT_B  EQU 0602H'));
  assert(rw.source.includes('MOV AX, 9216'));
  assert.strictEqual(engine.lintAsm(rw.source, { slots: rw.slots }).ok, true);
});

test('Rewrite 8251 baud 4800 + 8E1 + IOY swap on E07B2 passes linter', () => {
  const rw = engine.rewriteAsm('E07B2', sandbox.tdxAsmSources.E07B2, {
    slots: { '8251': 2, '8254': 0 }, baud: 4800, frameMode: '8E1'
  });
  assert.strictEqual(rw.ok, true);
  assert(rw.source.includes('USART_DATA EQU 0680H'));
  assert(rw.source.includes('PIT_CH2    EQU 0604H'));
  assert(rw.source.includes('MOV AX, 24'));
  assert(rw.source.includes('MOV AL, 7EH'));
  assert.strictEqual(engine.lintAsm(rw.source, { slots: rw.slots }).ok, true);
});

test('Rewrite alarmVolt 3.5V on C0408ALM & pressCount 8 on E06B1 & softDiv 10 on P06DIV & digits6 on C0208SEG', () => {
  const r1 = engine.rewriteAsm('C0408ALM', sandbox.tdxAsmSources.C0408ALM, { alarmVolt: 3.5 });
  assert(r1.ok && /ALARM_THR\s+EQU\s+0B3H/i.test(r1.source) && engine.lintAsm(r1.source).ok);

  const r2 = engine.rewriteAsm('E06B1', sandbox.tdxAsmSources.E06B1, { pressCount: 8 });
  assert(r2.ok && /PRESS_COUNT\s+EQU\s+8\b/.test(r2.source) && engine.lintAsm(r2.source).ok);

  const r3 = engine.rewriteAsm('P06DIV', sandbox.tdxAsmSources.P06DIV, { softDiv: 10 });
  assert(r3.ok && /TICKS_PER_TOGGLE\s+EQU\s+10\b/.test(r3.source) && engine.lintAsm(r3.source).ok);

  const r4 = engine.rewriteAsm('C0208SEG', sandbox.tdxAsmSources.C0208SEG, { digits6: '240101' });
  assert(r4.ok && /INIT_DIGITS\s+DB\s+2, 4, 0, 1, 0, 1/.test(r4.source) && engine.lintAsm(r4.source).ok);
});

test('Rewriter rejects colliding IOY slots and out-of-range 18.432kHz period', () => {
  const c1 = engine.rewriteAsm('V06LED2S', sandbox.tdxAsmSources.V06LED2S, { slots: { '8254': 1, '8255': 1 } });
  assert.strictEqual(c1.ok, false);
  const c2 = engine.rewriteAsm('V06LED2S', sandbox.tdxAsmSources.V06LED2S, { pitSec: 6 });
  assert.strictEqual(c2.ok, false);
});

console.log('\n=== 5. 硬件资源防冲突求解器验证 ===');
test('Valid multi-module combos allocate conflict-free IOY & MIR & CW', () => {
  const r1 = engine.solveResources(['pit', 'adc', 'seg']);
  assert.strictEqual(r1.ok, true);
  assert.strictEqual(r1.ppiPlan.cw, '80H');
  assert.strictEqual(r1.irqAlloc.maskAnd, '07FH');

  const r2 = engine.solveResources(['key', 'seg', 'uart', 'sram']);
  assert.strictEqual(r2.ok, true);
  assert.strictEqual(r2.ppiPlan.cw, '81H');
});

test('Fatal hardware conflicts are intercepted cleanly', () => {
  assert.strictEqual(engine.solveResources(['seg', 'led']).ok, false, 'seg+led must conflict');
  assert.strictEqual(engine.solveResources(['adc', 'scope']).ok, false, 'adc+scope must conflict');
  assert.strictEqual(engine.solveResources(['pit', 'kk1', 'kk2']).ok, false, '3 IRQs must conflict');
  assert.strictEqual(engine.solveResources(['pit', 'pit_casc']).ok, false, 'CH0 double use must conflict');
  assert.strictEqual(engine.solveResources(['sw', 'pit', 'uart', 'dac', 'scope']).ok, false, '>3 chips + scope must conflict');
});

console.log('\n=== 6. 全 104 套智能识别 + 自动抠参 + 备选与保底验证 ===');
const promptCases = [
  ['利用 8254 每隔 0.5 秒产生一次定时中断，8255 接 IOY2 控制 LED 从 D0 每次多亮一盏', 'V06LED2S', r => r.source.includes('MOV AX, 9216') && r.source.includes('PORT_B  EQU 0682H')],
  ['用 ADC0809 采集电压，数码管右侧显示 X.XX V，超过 3.5V 显示 HI 报警', 'C0408ALM', r => /ALARM_THR\s+EQU\s+0B3H/i.test(r.source)],
  ['8251 串口回环 10 字节，波特率改为 4800，帧格式 8E1', 'E07B2', r => r.source.includes('MOV AX, 24') && r.source.includes('MOV AL, 7EH')],
  ['十字路口交通灯，东西南北红黄绿循环，按 KK1 紧急全红', 'C0601TRF', () => true],
  ['用矩阵键盘输入 4 位密码，按 A 核验显示 PASS 或 Err', 'C09LOCK', () => true],
  ['ADC0809 连续采样 16 点存入外部 SRAM 8000:0000，求平均值存 VALUE', 'C0204ADC', () => true],
  ['从外部 SRAM 8000:0000 读取 6 个数字实时显示在六位数码管', 'C0208SEG', () => true],
  ['PC4 开关切采样频率，8254 定时采 ADC，数码管显示十六进制和电压', 'C1468SYS', () => true]
];
for (const [q, expectedId, check] of promptCases) {
  test('Recognize "' + q.slice(0, 24) + '…" -> ' + expectedId, () => {
    const res = sandbox.tdxRecognizeAnalyze(q);
    assert(res.recipe, 'No match returned');
    const topIds = res.candidates.map(c => c.recipe[0]);
    assert(res.recipe[0] === expectedId || topIds.includes(expectedId), 'Expected ' + expectedId + ' in ' + JSON.stringify(topIds));
    if (res.recipe[0] === expectedId) assert(check(res), 'Post-check failed for ' + expectedId);
  });
}

test('Unfamiliar monster combo returns baodi rescue suggestions & solver modules', () => {
  const res = sandbox.tdxRecognizeAnalyze('外扩 SRAM 与 8251 与 ADC 与 拨码开关 联合做未知自定义协议');
  assert(res.baodi && res.baodi.length > 0, 'Should suggest baodi micro-programs');
  assert(res.solverModules && res.solverModules.length >= 3, 'Should extract solver modules');
});

test('Identification expands real bus and device wires into individually verifiable pin pairs', () => {
  const timer = sandbox.tdxRecognizeAnalyze('8254 每隔 0.5 秒产生定时中断，8254 用 IOY2，8255 用 IOY3。用 LED 从 D0 开始每次多亮一盏灯。KK1 暂停或继续。');
  assert.strictEqual(timer.recipe[0], 'V06LED2S');
  assert.strictEqual(timer.wires.length, 36);
  assert.strictEqual(new Set(timer.wires.map(w => JSON.stringify(w))).size, 36);
  for (const [chip, slot] of [['8254 定时器', 'IOY2'], ['8255 并行接口', 'IOY3']]) {
    assert(timer.wires.some(w => w[1] === chip && w[2] === slot && w[3] === 'CS'));
    for (let i = 0; i < 8; i += 1) {
      assert(timer.wires.some(w => w[1] === chip && w[2] === 'XD' + i && w[3] === 'D' + i));
    }
  }
  assert(timer.gaps.some(gap => /KK1/.test(gap)));
  assert(!timer.wires.some(w => /KK1|GATE0/.test(w[2] + w[3])));

  const leds = sandbox.tdxRecognizeAnalyze('拨码开关 K0 至 K7 控制 8255 LED，8 盏灯原样输出。');
  assert.strictEqual(leds.recipe[0], 'E01B1');
  assert.strictEqual(leds.wires.length, 29);
  assert(leds.wires.some(w => w[2] === 'K7' && w[3] === 'PA7'));

  const sram = sandbox.tdxRecognizeAnalyze('向外扩 SRAM 的 8000:0000 写入 16 个递增规则字。');
  assert.strictEqual(sram.recipe[0], 'E02B1');
  assert.strictEqual(sram.wires.length, 36);
  assert(sram.wires.some(w => w[2] === 'XA15' && w[3] === 'A14'));

  const cascade = sandbox.tdxRecognizeAnalyze('用 8254 两级级联分频，把 OUT0 接 CLK1 输出 1 秒方波。');
  assert.strictEqual(cascade.recipe[0], 'E06B2');
  assert(cascade.wires.some(w => w[2] === '+5V' && w[3] === 'GATE1'));
  assert(!cascade.wires.some(w => w[3] === 'GATE0'));
});

test('Every named template returns its real source, distinct physical pin pairs and matching IOY selections', () => {
  const chipNames = { 8254: '8254 定时器', 8255: '8255 并行接口', 8251: '8251 串口', ADC0809: 'ADC0809', TLC7528: 'TLC7528' };
  for (const [id, source] of Object.entries(sandbox.tdxAsmSources)) {
    const result = sandbox.tdxRecognizeAnalyze(id + '.ASM');
    assert.strictEqual(result.recipe[0], id);
    assert.strictEqual(result.source, source);
    assert(result.wires.length > 0, id);
    assert.strictEqual(new Set(result.wires.map(row => row[1] + '/' + row[3])).size, result.wires.length, id);
    assert(result.wires.every(row => !/[….]{2,}|…/.test(row[2] + row[3])), id);
    for (const chip of result.templateInfo.chips) {
      assert(result.wires.some(row => row[1] === chipNames[chip.key] && row[2] === 'IOY' + chip.slot && row[3] === 'CS'), id + ': ' + chip.key);
    }
  }
});

test('All 110 practice questions resolve to their own answer by number, title, full prompt and first paragraph', () => {
  for (const question of sandbox.tdxPracticeQuestions) {
    const result = sandbox.tdxRecognizeAnalyze(question.prompt.join('\n'));
    assert.strictEqual(result.recipe[0], question.code, question.id);
    assert.strictEqual(result.bankMatch.record.id, question.id);
    assert(result.bankMatch.exact && result.bankMatch.record.practice);
    assert(engine.lintAsm(result.source, result.activeSlots ? {slots: result.activeSlots} : null).ok, question.id);
    for (const input of [question.id.toLowerCase(), question.title, question.prompt[0]]) {
      assert.strictEqual(sandbox.tdxRecognizeAnalyze(input).bankMatch.record.id, question.id, input);
    }
  }
  const blended = sandbox.tdxRecognizeAnalyze(sandbox.tdxPracticeQuestions.find(question => question.id === 'Q04').prompt.join('\n'));
  assert(blended.gaps.some(gap => gap.includes('写入 SRAM')));
  assert.strictEqual(sandbox.tdxRecognizeAnalyze('Ｑ４').bankMatch.record.id, 'Q04');
});

test('All 111 combinations, variants and edge cases resolve from library titles, prompts, first paragraphs and ASM names', () => {
  const run = sandbox.tdxRecognizeAnalyze;
  for (const [id, [requirements, shortTitle]] of Object.entries(sandbox.tdxLibraryCombinationQuestions)) {
    const title = shortTitle || sandbox.tdxLibraryModulePaths[id]?.[0] || sandbox.tdxReferenceFiles.sourceNotes[id];
    const formatted = '## ' + id + ' ' + title + '\n题目要求\n' +
      requirements.map((line, index) => (index + 1) + '、' + line).join('\n');
    for (const input of [title, requirements.join('\n'), requirements[0], id + '.ASM', formatted]) {
      const result = run(input);
      assert.strictEqual(result.recipe?.[0], id, input);
      assert.strictEqual(result.bankMatch?.record.id, id, input);
      assert.strictEqual(result.bankMatch.record.practice, false);
      if (result.bankMatch.exact) assert.strictEqual(result.source, sandbox.tdxAsmSources[id], id);
    }
  }
  for (const [pair, id] of sandbox.tdxReferenceFiles.comboPairs) {
    assert.strictEqual(run(pair).bankMatch.record.id, id, pair);
  }
  assert.strictEqual(run('实验 2＋实验 1').bankMatch.record.id, 'C0102SW');
  assert.strictEqual(run('Ｃ０１０２ＳＷ．ＡＳＭ').bankMatch.record.id, 'C0102SW');
});

test('Reworded combinations choose the specific program, while changed parameters and unrelated input stay distinct', () => {
  const run = sandbox.tdxRecognizeAnalyze;
  const cases = [
    ['ADC0809 连续取16次ADJ电压，放进外部SRAM 8000:0000～000F，把采样均值存到VALUE和8000:0010', 'C0204ADC'],
    ['用电脑键盘输1到4，经8251串口回环指挥TLC7528切换锯齿、方波、三角、正弦', 'C0507CMD'],
    ['倒计时继续运行，PC4等于1时禁止矩阵键盘并在最右边显示L，PC4恢复为0恢复键盘', 'C0110LCK'],
    ['把倒计时启动、暂停、继续、取消、归零的状态通过8251回环打印到主机屏幕', 'C0710RPT'],
    ['把ADC0809采样值交给8251回环，屏幕把收到的数据以两位十六进制打出来', 'C0407SER'],
    ['用键盘输入报警电压，实时采样，超限时数码管显示H，右侧显示电压', 'C0409THR'],
    ['八位开关每次有变化就写一个字节到外部SRAM，记录16次后退出，LED实时显示', 'C0102SW'],
    ['倒计时可以通过KK1+（MIR6）暂停和继续，数码管显示剩余时间', 'C0310EXT'],
    ['把256个三角波采样点存在SRAM中，再循环送给TLC7528输出', 'C0205DAC'],
    ['矩阵键盘键值左移显示，用KK1+接MIR7实现中断清屏', 'C0309CLR'],
    ['三个数字一直靠在一起向右移，越过右端后整组回到最左边', 'V08GROUP'],
    ['用8254产生1秒中断，软件累计满7次把D0灯翻转一下', 'P06DIV'],
    ['PC4的开关决定键盘的输入是保留左移历史还是只在最右位显示最后一次按键', 'C0109MOD'],
    ['用8254把倒计时调成两倍速，每过半秒就减1，归零还闪3次', 'C0610REV'],
    ['采样电压并用数码管显示，超过3.5 V时显示HI', 'C0408ALM'],
    ['每隔0.5秒用8254定时中断，从D0开始逐步累加点亮LED。KK1暂停继续。', 'V06LED2S'],
    ['将ADJ电压采样值用数码管显示，同时通过8251在控制台打印原始十六进制码', 'C478MON'],
    ['按下的矩阵键盘数字存到外扩SRAM，数码管左移显示，F键结束', 'C0209KEY'],
    ['8255读K1和K0，两个开关选择TLC7528的四种波形', 'C0105DAC'],
    ['我想要个能显示百分秒的电子秒表，每隔10ms增加一下，数码管显示', 'C0609MS'],
    ['在数码管上显示123，一组数字左右反复跑，到边上就掉头', 'C0808BND'],
    ['用K0控制ADC0809是否继续采样，K1控制灯码取反，输出到8255接的LED', 'C0104SW'],
    ['把外扩SRAM里的一段内容通过8251回环发送到同一块RAM的另一区', 'C0207RAM'],
    ['用KK1触发一次ADC0809采集电压并把结果锁存到LED上', 'C0304TRG'],
    ['用键盘控制秒表，B键按下把当前用时记录到SRAM，按D暂停', 'C0210LOG'],
    ['让8254以512Hz触发中断给DAC送样点，输出2Hz锯齿波', 'C0506PIT'],
    ['倒计时到零后让数模转换器发出锯齿波警报', 'C0510BP'],
    ['拨码开关状态改变后由8251回环发送，再把接到的字节送给八个LED显示', 'C0107SW']
  ];
  for (const [input, expected] of cases) {
    const result = run(input);
    assert.strictEqual(result.recipe?.[0], expected, input);
    assert(!result.bankMatch?.exact, input);
  }
  assert.strictEqual(run(cases[0][0]).bankMatch.record.id, 'C0204ADC');
  assert.strictEqual(run(cases[11][0]).activeOverrides.softDiv, 7);
  assert.strictEqual(run(cases[14][0]).activeOverrides.alarmVolt, 3.5);
  const edited = sandbox.tdxLibraryCombinationQuestions.V06LED2S[0].join('\n').replace(/两秒/g, '1.25 秒').replace('16 秒', '10 秒');
  assert.strictEqual(run(edited).activeOverrides.pitSec, 1.25);
  assert(!run(edited).bankMatch?.exact);
  for (const input of ['11', 'Q999', '先买菜然后取快递', '用8255接步进电机正反转控制']) {
    assert.strictEqual(run(input).recipe, null, input);
  }
});

test('All 26 single-template lecture questions and the three-method ADC question resolve from the handout', () => {
  const run = sandbox.tdxRecognizeAnalyze;
  let single = 0;
  let multiple = 0;
  for (const [chapter, groups] of Object.entries(sandbox.tdxLectureQuestionGroups)) {
    for (const [section, entries] of Object.entries(groups)) {
      for (const [codes, start, end] of entries) {
        const prompt = sandbox.tdxLibraryQuestions[chapter][section].slice(start, end).join('\n');
        const expected = codes.split('/');
        for (const input of [prompt, '请根据下面的实验要求编写完整汇编程序：\n' + prompt]) {
          const result = run(input);
          assert(result.bankMatch?.exact && result.bankMatch.record.lecture, input);
          assert.strictEqual(result.bankMatch.record.id, chapter, input);
          assert.deepStrictEqual(Array.from(result.candidates, candidate => candidate.recipe[0]), expected);
          assert.strictEqual(result.source, sandbox.tdxAsmSources[expected[0]]);
        }
        if (expected.length === 1) single += 1;
        else multiple += 1;
      }
    }
  }
  assert.strictEqual(single, 26);
  assert.strictEqual(multiple, 1);
  const display = run(sandbox.tdxLibraryQuestions['08'].base.join('\n'));
  assert.deepStrictEqual(Array.from(display.candidates, candidate => candidate.recipe[0]), ['E08B1', 'E08B2']);
  assert.strictEqual(run('讲义实验02选做1').recipe[0], 'E02O1');
});

test('Switch negation preserves original bits and rejects contradictory inversion instructions or examples', () => {
  const run = sandbox.tdxRecognizeAnalyze;
  const input = '用 8255 读拨码开关，保持位序，不能把开关状态取反，原样送 PB 口数据灯。';
  const original = run(input);
  assert.strictEqual(original.recipe[0], 'E01B1');
  assert.doesNotMatch(original.source, /\bNOT AL\b|\bXOR AL,\s*0FFH\b/i);
  assert.match(run(input.replace('不能把开关状态取反，原样送', '将开关状态取反后送')).source, /\bNOT AL\b/i);
  const conflict = run(input + '同时将开关数据按位取反。');
  assert(!conflict.recipe && /同时要求和禁止/.test(conflict.blockedReason));
  const example = run(input + '\n验收：输入→输出：00H→FFH，53H→ACH');
  assert(!example.recipe && /样例冲突|样例要求取反/.test(example.blockedReason));
});

test('Explicit non-aligned SRAM writes preserve offset, width, values and length', () => {
  const run = sandbox.tdxRecognizeAnalyze;
  const words = run('从 8000:0011H 开始写入连续 4 个非规则字，数据为 A501H、A50FH、A503H、A504H，写完停止。');
  assert.strictEqual(words.recipe[0], 'E02O1');
  assert.match(words.source, /MOV SI, 0011H/);
  assert.match(words.source, /MOV CX, 4\b/);
  assert.match(words.source, /MOV \[SI\], AX\s+ADD SI, 2/);
  assert.match(words.source, /WRITE_VALUES DW 0A501H, 0A50FH, 0A503H, 0A504H/);
  assert(engine.lintAsm(words.source).ok);
  assert.match(words.check, /0018/);
  const bytes = run('向 SRAM 8000:0000 起逐字节写入 16 个字节，数据是 00H 到 0FH。说明与写 16 位规则字的区别。');
  assert.strictEqual(bytes.recipe[0], 'E02O2');
  for (const [input, message] of [
    ['从 8000:0010H 开始写入连续 4 个非规则字。', /奇偶性/],
    ['从 8000:FFFFH 开始写入连续 1 个非规则字。', /超出段内/],
    ['从 8000:0011H 开始写入连续 4 个非规则字，数据为 A501H、A50FH。', /字数与数据表/]
  ]) {
    const result = run(input);
    assert(!result.recipe && message.test(result.blockedReason), input);
  }
});

test('Unseen timer and ADC wording preserves initial light masks, periods, and alarm direction', () => {
  const run = sandbox.tdxRecognizeAnalyze;
  const alternating = '八位二极管初始时0、2、4、6亮，8254计时2s变为剩下的亮，如此循环。';
  const even = run(alternating);
  assert.strictEqual(even.recipe[0], 'V06LED2S');
  assert.match(even.source, /MOV AL, 55H\s+MOV CS:LED_STATE, AL/);
  assert.match(even.source, /XOR AL, 0FFH/);
  assert.match(even.source, /MOV AX, 36864\b/);
  assert(engine.lintAsm(even.source).ok);
  const odd = run(alternating.replace('0、2、4、6', '1、3、5、7').replace('2s', '1s'));
  assert.match(odd.source, /MOV AL, 0AAH\s+MOV CS:LED_STATE, AL/);
  assert.match(odd.source, /MOV AX, (?:18432|4800H)\b/);
  const adcPrompt = 'ADC0809 的 IN2 连续采样，低于 2.4 伏才报警，达到或超过 2.4 伏就解除报警，信号灯接 8255 的 PB0。';
  const adc = run(adcPrompt);
  assert.match(adc.source, /CMP AL, 7AH\s+JAE ALARM_OFF\s+MOV AL, 01H/);
  assert(adc.wires.some(row => row.indexOf('IN2') >= 0));
  assert.doesNotMatch(run(adcPrompt.replace('才报警', '不报警').replace('就解除报警', '就报警')).source, /JAE ALARM_OFF/);
  const counter = run('用 8254 和单脉冲做计数，按 KK1 6 次才触发计数中断，在屏幕上显示一个字符“M”。');
  assert.strictEqual(counter.recipe[0], 'E06B1');
  assert.match(counter.source, /^PRESS_COUNT\s+EQU\s+6\b/m);
});

test('Waveform hold gaps and multi-question paste are visible in the existing result states', () => {
  const run = sandbox.tdxRecognizeAnalyze;
  const wave = run('循环输出方波、三角波、锯齿波，任意拨动开关则只循环当前波。');
  assert(wave.recipe && wave.gaps.some(gap => /波形锁定状态/.test(gap)));
  const mixed = run('第 1 题：8255 的 A 口读开关，B 口输出给 LED。\n第 2 题：用 8251 发 55H。');
  assert(!mixed.recipe && /一次粘贴一道/.test(mixed.blockedReason));
});

test('Unsupported or misleading prompt parameters never silently rewrite a different value', () => {
  const run = sandbox.tdxRecognizeAnalyze;
  const unsupported = run('8251 串口回环 10 字节，波特率改为 48000 bps，采用 7E1。');
  assert(unsupported.gaps.some(gap => gap.includes('48000 bps')));
  assert(unsupported.gaps.some(gap => gap.includes('7E1')));
  assert.strictEqual(unsupported.source, sandbox.tdxAsmSources.E07B2);
  const supported = run('8251 串口回环，在 9600 字节中查找，波特率 4800 bps，采用 8E1。');
  assert(supported.source.includes('MOV AX, 24'));
  assert(supported.source.includes('MOV AL, 7EH'));
  const negative = run('用 ADC0809 采集电压，数码管显示 X.XX V，超过 -2.5 V 进行报警。');
  assert.strictEqual(negative.source, sandbox.tdxAsmSources.C0408ALM);
  assert(negative.gaps.some(gap => gap.includes('0.10 V')));
  const base = '利用 8254 每隔 500 ms 定时中断，用 8255 控制 LED，从 D0 开始每次多亮一盏。';
  const outOfRange = run(base + ' 8254 接 IOY4。');
  assert(outOfRange.gaps.some(gap => gap.includes('IOY4')));
  assert(outOfRange.source.includes('MOV AX, 9216'));
  const differentClock = run(base + ' CLK0 接 1MHz。');
  assert(differentClock.gaps.some(gap => gap.includes('18.432 kHz')));
  assert.strictEqual(differentClock.source, sandbox.tdxAsmSources.V06LED2S);
  assert(!differentClock.solverModules.includes('kk1'));
  const kk2 = run('每隔 0.25 秒由 8254 定时中断，让 8255 控制灯组逐步点亮；过后按 KK2 暂停再按继续。');
  assert.strictEqual(kk2.recipe[0], 'V06LED2S');
  assert(kk2.solverModules.includes('kk2') && !kk2.solverModules.includes('kk1'));
  assert.strictEqual(run('Read about the bad weather.').recipe, null);
});

test('Upgraded recognition handles colloquial timing, Chinese serial parity, buzzer audio, nibble-swap gaps and non-TDX peripherals', () => {
  const run = sandbox.tdxRecognizeAnalyze;
  const r1 = run('利用8254定时器和8259中断控制器，每隔1.5秒从D0开始多点亮一盏LED，8254接IOY2，8255接IOY3');
  assert.strictEqual(r1.recipe[0], 'V06LED2S');
  assert(r1.source.includes('MOV AX, 27648') && r1.source.includes('0680H') && r1.source.includes('06C2H'));

  const r2 = run('8251串口自发自收，波特率9600，8位数据位偶校验1位停止位');
  assert.strictEqual(r2.recipe[0], 'E07B2');
  assert(r2.source.includes('MOV AL, 7EH'));

  const r3 = run('用8254产生1kHz方波驱动蜂鸣器，按矩阵键盘1-7发do re mi fa sol la si');
  assert.strictEqual(r3.recipe[0], 'C0609MUS');
  assert(!r3.gaps.some(g => g.includes('18.432 kHz')));

  const r4 = run('用8255读取拨码开关K0-K7，高四位和低四位交换后输出到LED灯D0-D7');
  assert.strictEqual(r4.recipe[0], 'E01B1');
  assert.strictEqual(r4.mutated, true);
  assert(r4.source.includes('MOV CL, 4') && r4.source.includes('ROL AL, CL'));
  assert.strictEqual(engine.lintAsm(r4.source).ok, true);

  const r5 = run('用8255接步进电机正反转控制');
  assert.strictEqual(r5.recipe, null);
  assert.strictEqual(r5.outsidePeripheral, '步进电机');
});

test('Structured practice prompts auto-mutate ASM code, synthesize conflict-free wiring and pass lintAsm', () => {
  const run = sandbox.tdxRecognizeAnalyze;
  const q1 = run('## 第 1 题 拨动开关，点亮对应的 LED\n基础题 · 建议 15 分钟\n用 8255 读取 K7～K0，把读到的 8 位数据原样送到 D7～D0。拨动任意开关后，相应 LED 随即更新。\n- 验收：只打开 K0，只有 D0 亮。全部关闭时，全灭。\n- 汇编起步：先找出哪条 IN 把开关值读进 AL。');
  assert.strictEqual(q1.recipe[0], 'E01B1');
  assert.strictEqual(q1.gaps.length, 0);
  assert(q1.acceptance.length >= 2);

  const q2 = run('第 2 题 8 个拨码开关转两位十六进制\n用 8255 读取 K7～K0，把这 8 位看作一个无符号数。在六位数码管的最左两位显示相应的十六进制数，其余四位熄灭。开关状态改变后，显示随之更新。\n0000 1111 0F\n1010 0101 A5\n第二遍加一条变形要求：把显示移到最右两位，自己找出要改的是哪一段。');
  assert.strictEqual(q2.recipe[0], 'C0108HEX');
  assert.strictEqual(q2.mutated, true);
  assert(q2.source.includes('MOV DISPLAY_BUF[0], AL') && q2.source.includes('MOV DISPLAY_BUF[1], AL'));
  assert(!q2.source.includes('MOV CL, 100'));
  assert(q2.gaps.some(g => g.includes('DISPLAY_BUF[4]')));
  assert.strictEqual(engine.lintAsm(q2.source).ok, true);

  const q3 = run('第 3 题 让 1234 在六位数码管上来回移动\n上电先在最左四位显示 1234，每隔约 0.5 秒整体移动一格。到最右端后向左移动，到最左端后再向右。\n1234·· → ·1234· → ··1234 → ·1234·\n先用软件延时做一版。进阶要求是改用 8254 提供移动节拍。');
  assert.strictEqual(q3.recipe[0], 'C0808BND');
  assert.strictEqual(q3.mutated, true);
  assert(q3.source.includes('MOV AX, 9216'));
  assert(q3.source.includes('MOV BYTE PTR DISPLAY_BUF[BX+3], 66H'));
  assert(q3.source.includes('CMP AL, 2'));
  assert.strictEqual(engine.lintAsm(q3.source).ok, true);

  const q4 = run('第 4 题 数码管和 LED 同步计数\n上电时计数为 00H。用 8254 产生周期节拍，经 8259 触发中断，每秒计数加一。数码管显示两位十六进制，8 个 LED 同时显示同一个数的二进制位。计数到 FFH 后，下一拍回到 00H。\n- 先做：让每次中断只翻转 D0，确认定时和中断链路工作。');
  assert.strictEqual(q4.synthesized, true);
  assert.strictEqual(q4.recipe[0], 'SYN_SEGLED');
  assert(q4.source.includes('MOV AL, 80H') && q4.source.includes('MOV DX, PORT_C') && q4.source.includes('INC BYTE PTR CS:COUNT_VAL'));
  assert(q4.wires.some(w => w[1] === 'LED 灯组' && w[2] === 'PC0' && w[3] === 'D0'));
  assert(q4.wires.some(w => w[1] === 'LED 灯组' && w[2] === 'PC7' && w[3] === 'D7'));
  assert(!q4.wires.some(w => w[1] === 'ADC0809'));
  assert.strictEqual(engine.lintAsm(q4.source).ok, true);

  const q5 = run('第 5 题 四种波形改成三种\n给你一份能通过按键循环切换锯齿波、方波、三角波、阶梯波的汇编程序。删去方波，上电仍从锯齿波开始，每次按一下按键切换一次。\n验收顺序：锯齿波 → 三角波 → 阶梯波 → 锯齿波。');
  assert.strictEqual(q5.recipe[0], 'E05O1');
  assert.strictEqual(q5.mutated, true);
  assert(q5.source.includes('CMP AL, 3') && !q5.source.includes('SQUARE_WAVE'));
  assert(q5.source.includes('WAVE_ROUTINES DW OFFSET SAWTOOTH, OFFSET TRIANGLE_WAVE, OFFSET STAIRCASE'));
  assert.strictEqual(engine.lintAsm(q5.source).ok, true);
});

test('Synthesized counter respects decimal bounds, pause wiring and representable divider width', () => {
  const run = sandbox.tdxRecognizeAnalyze;
  const normal = run('用 8254 每隔 640 毫秒驱动数码管和 LED 同步计数，以十进制从 22 开始递增，模数为 46，居中两位显示。按 KK2 暂停，再按恢复。');
  assert(normal.synthesized && normal.gaps.length === 0);
  assert(normal.source.includes('COUNT_VAL DB 16H') && normal.source.includes('CMP AL, 46'));
  assert(normal.source.includes('MOV DISPLAY_BUF[2], AL') && normal.source.includes('MOV DISPLAY_BUF[3], AL'));
  assert(normal.source.includes('XOR BYTE PTR CS:PAUSED, 1'));
  assert(normal.source.includes('MOV ES:[IRQ6_VECTOR], AX') && normal.wires.some(w => w[2] === 'KK2+' && w[3] === 'MIR6'));
  assert(normal.check.includes('初始显示 22') && normal.check.includes('00 到 45'));
  assert(engine.lintAsm(normal.source).ok);

  const long = run('用 8254 每隔 1919 秒推动数码管递增计数，范围 00 到 42，初值为 19。');
  assert(long.source.includes('CMP WORD PTR CS:DIV_TICK,') && /DIV_TICK\s+DW\b/.test(long.source));
  assert(engine.lintAsm(long.source).ok);
  assert(!engine.lintAsm(long.source.replace('CMP WORD PTR CS:DIV_TICK', 'CMP BYTE PTR CS:DIV_TICK')).ok);
  const invalid = run('用 8254 每隔 1.7 秒推动数码管递增计数，范围 00 到 27，初值为 39。');
  assert(!invalid.recipe && /初值/.test(invalid.blockedReason));
});

test('ADC synthesis respects explicit slots, channel wording and unresolved conversion constraints', () => {
  const run = sandbox.tdxRecognizeAnalyze;
  const question = '用 ADC0809 的第 5 路采样，数码管中间两位显示原始十六进制，LED 同步显示二进制。8255 接 IOY0。ADC0809 接 IOY1。';
  const result = run(question + '收到 EOC 后才允许读数，并对 11 次采样求平均。');
  assert.strictEqual(result.recipe[0], 'SYN_ADCLED');
  assert(result.source.includes('ADC_PORT   EQU 0640H'));
  assert(result.source.includes('DISPLAY_BUF[2]') && result.source.includes('DISPLAY_BUF[3]'));
  assert(result.wires.some(w => w[2] === 'ADJ' && w[3] === 'IN5'));
  assert(result.wires.some(w => w[1] === 'ADC0809' && w[2] === 'IOY1' && w[3] === 'CS'));
  assert(result.gaps.some(gap => /EOC/.test(gap)) && result.gaps.some(gap => /平均/.test(gap)));
  const collision = run(question.replace('ADC0809 接 IOY1', 'ADC0809 接 IOY0'));
  assert(!collision.recipe && /不同片选/.test(collision.blockedReason));
  const channel = run(question.replace('第 5 路', 'IN-2'));
  assert(!channel.recipe && /IN0–IN7/.test(channel.blockedReason));
});

test('Unrelated notes cannot supply hardware and explicit serial loopback generates a receiver', () => {
  const run = sandbox.tdxRecognizeAnalyze;
  assert(!run('要求：核算仓库账单。\n## 供参考\nADC0809 读取模拟量并输出 LED。').recipe);
  assert(!run('按年月归档平面地图，另记项目资金回环和电压复核。').recipe);
  const loop = run('8251 串口回环，波特率 4800，8O1，循环发送 6BH。');
  assert.strictEqual(loop.recipe[0], 'E07B2');
  assert(loop.wires.some(w => w[2] === 'TXD' && w[3] === 'RXD'));
  assert(loop.source.includes('WAIT_RX:') && loop.source.includes('CMP AL, 6BH') && loop.source.includes('JNE TRANSFER_BYTE'));
  assert(loop.source.includes('MOV AX, 24') && loop.source.includes('MOV AL, 5EH'));
  assert(loop.check.includes('6BH') && !loop.check.includes('55H'));
  assert(engine.lintAsm(loop.source).ok);
});

test('New SRAM, single-digit display and fullwidth character inputs reach the generated program', () => {
  const run = sandbox.tdxRecognizeAnalyze;
  const high = run('使用外扩 SRAM，从 8000:FFE8 起写入 17 个字节，固定字节为 7DH。');
  assert(high.source.includes('MOV SI, 0FFE8H') && high.source.includes('MOV CX, 17') && high.source.includes('MOV AL, 7DH'));
  assert(engine.lintAsm(high.source).ok);
  assert(!run('使用外扩 SRAM，从 8000:FFE8 起写入 31 个字节，固定字节为 7DH。').recipe);
  const fixed = run('用六位数码管固定显示字符「3」，靠右显示，其余位置熄灭。');
  assert(fixed.source.includes('DISPLAY_BUF DB 00H, 00H, 00H, 00H, 00H, 4FH'));
  const pulse = run('８２５４ 单脉冲 ＫＫ１＋ 接 ＣＬＫ０，按下 １３ 次触发中断，打印字符「Ｙ」。');
  assert(pulse.source.includes("MOV AL, 'Y'"));
});

test('Deep structural ASM mutators & compositional wiring synthesizer pass lintAsm and GBK encoding', () => {
  const run = sandbox.tdxRecognizeAnalyze;
  const gbk = JSON.parse(fs.readFileSync(path.join(SRC, 'asm-encoding.js'), 'utf8').replace(/^[\s\S]*?var\s+tdxAsmGbk\s*=\s*/, '').replace(/;\s*$/, ''));
  const matrix = [
    ['读取8位拨码开关状态，按位取反后送给8盏LED（开关拨上灭、拨下亮）', r => r.mutated && r.source.includes('NOT AL')],
    ['用8255读开关K0..K7，把高低位顺序颠倒（K0对应D7，K7对应D0）输出到LED', r => r.mutated && r.source.includes('RCL AH, 1')],
    ['读取拨码开关K0-K7，只保留低四位输出到LED，高四位常灭，当开关全部关闭（全0）时退出返回DOS', r => r.mutated && r.source.includes('AND AL, 0FH') && r.source.includes('4C00H')],
    ['用8255读取8位开关，在数码管最右两位显示对应的两位十六进制数，其余四位熄灭，不显示前导0', r => r.mutated && r.source.includes('DISPLAY_BUF[4]') && r.source.includes('SKIP_HIGH_DIGIT')],
    ['读取8位拨码开关无符号数，只在六位数码管最右三位显示三位十进制000~255，左侧三位熄灭', r => r.mutated && r.source.includes('MOV CL, 100') && r.source.includes('DISPLAY_BUF[3]') && !r.source.includes('SHR AL, 1')],
    ['让 1234 在六位数码管上来回折返移动，每隔0.5秒移动一格，不用8254，采用软件延时实现', r => r.mutated && r.source.includes('FRAME_CNT') && !r.wires.some(w => w[1] === '8254 定时器')],
    ['数码管上显示 2026 四个数字，用8254每秒整组循环右移一格，到最右端后整组回到最左', r => r.mutated && r.source.includes('CMP BYTE PTR CS:GROUP_POSITION, 3')],
    ['在六位数码管最右侧稳定固定显示 2026，左边两位熄灭', r => r.mutated && r.source.includes('DISPLAY_BUF DB 00H, 00H, 5BH, 3FH, 5BH, 7DH')],
    ['每按一次单脉冲KK1触发中断计数加1，数码管最右两位显示十进制00~59，同时8位LED显示二进制，8255接IOY2', r => r.synthesized && r.source.includes('0680H') && r.source.includes('CMP AL, 60') && r.source.includes('DISPLAY_BUF[4]')],
    ['用8254产生0.5秒周期中断，数码管自动从00到99十进制循环加一计数显示', r => r.synthesized && r.source.includes('MOV AX, 9216') && r.source.includes('CMP AL, 100') && !r.wires.some(w => w[1] === 'ADC0809')],
    ['用ADC0809从IN2通道采集电压，同时在数码管显示两位十六进制采样值并用8个LED显示二进制位', r => r.synthesized && r.wires.some(w => w[3] === 'IN2') && r.wires.some(w => w[2] === '+5V' && w[3] === 'B') && r.wires.some(w => w[2] === 'PC0' && w[3] === 'D0')],
    ['用单脉冲KK1循环切换正弦波、三角波、锯齿波三种波形，上电从三角波开始输出', r => r.mutated && r.source.includes('SINE_TAB') && r.source.includes('SELECTED_WAVE, 1') && r.source.includes('CMP AL, 3')],
    ['用KK1和KK2两个单脉冲双向切换锯齿波、三角波、正弦波三种DAC波形', r => r.mutated && r.source.includes('SINE_TAB') && r.source.includes('CMP AL, 3')],
    ['用8254每隔0.25秒触发中断，让8个LED实现单灯循环左移流水灯（每次只亮一盏）', r => r.mutated && r.source.includes('ROL AL, 1') && r.source.includes('MOV AX, 4608')],
    ['利用8254产生1秒定时中断，让8盏LED奇偶位交替闪烁（55H与AAH交替）', r => r.mutated && r.source.includes('55H') && r.source.includes('XOR AL, 0FFH')],
    ['ADC0809从IN5通道采样，PC0查询EOC，采样值大于A0H全亮LED，否则全灭', r => r.mutated && r.source.includes('CMP AL, 0A0H') && r.wires.some(w => w[3] === 'IN5')],
    ['设计矩阵键盘四位密码锁，预设密码改为 1357，按A验证显示PASS或Err', r => r.mutated && r.source.includes('SECRET_PWD    DB 1, 3, 5, 7')],
    ['用8251串口按2400波特率、8N1不断循环发送 AAH，用示波器观察TXD波形', r => r.mutated && r.source.includes('MOV AL, 0AAH') && r.source.includes('MOV AX, 48')],
    ['向外扩SRAM 8000:0100H 开始连续写入 32 个递增字节', r => r.mutated && r.source.includes('MOV SI, 0100H') && r.source.includes('MOV CX, 32')],
    ['向外扩SRAM 8000:0050H 起连续填充 64 个固定字节 AAH', r => r.recipe[0] === 'E02O2' && r.mutated && r.source.includes('MOV CX, 64') && r.source.includes('MOV AL, 0AAH') && !r.source.includes('INC AL')],
    ['从外扩SRAM 8000:0000 读取 6 个数字显示在六位数码管上，启动预填学号 250318', r => r.recipe[0] === 'C0208SEG' && r.source.includes('2, 5, 0, 3, 1, 8')],
    ['单脉冲KK1接MIR7，每按一次中断就在屏幕上打印大写字母 A', r => r.recipe[0] === 'E03B1' && r.mutated && r.source.includes("'A'")],
    ['单脉冲KK1接MIR7，每按一次在屏幕上打印星号 *', r => r.recipe[0] === 'E03B1' && r.mutated && r.source.includes("'*'")],
    ['用ADC0809采集ADJ电压，只在六位数码管最右两位显示两位十六进制采样码，其余四位熄灭', r => r.recipe[0] === 'C0408ADC' && r.mutated && r.source.includes('MOV DISPLAY_BUF[4], AL') && !r.source.includes('500')],
    ['用矩阵键盘键1至3分别选择锯齿波、三角波、正弦波，并在数码管显示波形编号1-3', r => r.recipe[0] === 'C0509WAV' && r.mutated && r.source.includes('CMP AL, 3')],
    ['TLC7528连续自动轮流输出锯齿波、三角波和正弦波三种波形（不用按键切换）', r => r.recipe[0] === 'E05B1' && r.mutated && r.source.includes('SINE_TAB') && !r.source.includes('SQUARE_WAVE')],
    ['用8254以4Hz频率触发定时中断，让8个LED实现单灯循环右移流水灯（从D7向D0移动）', r => r.recipe[0] === 'V06LED2S' && r.mutated && r.source.includes('MOV AX, 4608') && r.source.includes('ROR AL, 1')],
    ['8254每秒循环右移数码管上的 1234，按单脉冲KK1（MIR6）实时反转移动方向', r => r.recipe[0] === 'C368MOV' && r.mutated && r.source.includes('66H')],
    ['用8254产生5秒超长周期节拍（自动软件分频），数码管显示两位十进制 00~59 自动加一计数，8位LED同步输出', r => r.synthesized && r.source.includes('DIV_TICK') && r.source.includes('CMP AL, 60')],
    ['用8254定时1秒自动从00H到FFH循环加一计数并在数码管最右两位显示十六进制（无键盘无ADC无LED）', r => r.synthesized && r.recipe[0] === 'SYN_SECNT' && r.source.includes('DISPLAY_BUF[4]') && !r.wires.some(w => w[1] === 'ADC0809' || w[1] === 'LED 灯组')],
    ['8255 开关反相控灯', r => r.recipe[0] === 'E01B1' && r.mutated && r.source.includes('NOT AL')],
    ['数码管 1234 来回跑 0.5s 8254', r => r.recipe[0] === 'C0808BND' && r.mutated && r.source.includes('MOV AX, 9216') && r.source.includes('CMP AL, 2')],
    ['按键切波形 不要方波 剩3种 DAC', r => r.recipe[0] === 'E05O1' && r.mutated && r.source.includes('CMP AL, 3') && !r.source.includes('SQUARE_WAVE')],
    ['8251接IOY2，8254接IOY0，波特率4800，偶校验8E1，循环发送0F0H并在示波器看TXD波形', r => r.recipe[0] === 'E07B1' && r.mutated && r.source.includes('0680H') && r.source.includes('MOV AL, 0F0H')]
  ];
  for (const [prompt, check] of matrix) {
    const res = run(prompt);
    assert(res && res.recipe && check(res), 'Failed matrix check: ' + prompt);
    const l1 = engine.lintAsm(res.source);
    assert(l1.ok && l1.warnings.length === 0, 'Lint failed on ' + prompt + ': ' + JSON.stringify(l1));
    const study = engine.formatStudyAsm(res.source);
    const l2 = engine.lintAsm(study.source, { portNames: study.portNames });
    assert(l2.ok && l2.warnings.length === 0, 'Study lint failed on ' + prompt + ': ' + JSON.stringify(l2));
    for (const ch of study.source) {
      if (ch.charCodeAt(0) > 127) assert(gbk[ch], 'Missing GBK char ' + ch + ' in ' + prompt);
    }
  }
});

test('Negated hardware, serial TXD waveforms, and 40-case colloquial exam prompts route cleanly', () => {
  const run = sandbox.tdxRecognizeAnalyze;
  const cases = [
    ['用8255读取8个开关状态并实时点亮8个LED灯，当所有开关都拨到1（全亮）时程序自动退出返回DOS。', 'E01O1'],
    ['只看K1和K0两个开关的4种组合，查表分别点亮不同的LED花样。', 'E01O3'],
    ['往外扩SRAM的8000:0000开始连续写入16个字节，内容依次是00H到0FH。', 'E02O2'],
    ['向外部SRAM的奇地址8000:0001开始连续写入16位字数据。', 'E02O1'],
    ['8个LED持续循环移位流水灯，按KK1改为左移，按KK2改为右移（不需要8254，用软件延时）。', 'E03O1'],
    ['开关直接控制8盏LED灯，但按下KK1单脉冲后锁住当前灯态不再随开关变化，再按一次恢复跟随。', 'C0103FRZ'],
    ['用TLC7528查表输出一个光滑的正弦波，在示波器上观察波形。', 'V05SIN'],
    ['用两个单脉冲按键控制DAC波形：按KK1切下一个波形，按KK2切上一个波形。', 'C0305BI'],
    ['用8254产生1秒中断，软件计数满5秒翻转一次D0灯的状态。', 'P06DIV'],
    ['用8251串口按1200波特率、8N1格式不断循环发送55H，在示波器上看TXD波形。', 'E07B1'],
    ['在PC控制台打字，经8251串口TXD短接RXD自收自发，并把收到的字符实时回显打印在屏幕上。', 'C0710PRN'],
    ['让数字0到9在六位数码管上从右往左依次滚动移动显示。', 'E08B1'],
    ['数码管上显示123，不用定时器，按一次KK1右移一格，按一次KK2左移一格。', 'C0308MOV'],
    ['把矩阵键盘按下的键值实时左移显示在数码管上，同时顺序记录存入外扩SRAM。', 'C0209KEY']
  ];
  for (const [prompt, expected] of cases) {
    assert.strictEqual(run(prompt).recipe[0], expected, prompt);
  }
});

test('Flash count changes the phase counter, integer-only fields and hardware limits reject invalid values', () => {
  for (const [id, original, counter] of [['E10B1', 3, 'FLASH_PHASES'], ['V10FLASH', 5, 'FLASH_PHASES'], ['C0610REV', 3, 'F_PH']]) {
    const src = sandbox.tdxAsmSources[id];
    assert.strictEqual(engine.inspectTemplate(id, src).params.flashCount, original);
    const result = engine.rewriteAsm(id, src, {flashCount: 7});
    assert(result.ok && result.source.includes(counter + ', 14') && /FLASHING\s+EQU\s+3/.test(result.source));
    assert(result.focusLine.includes(counter));
    assert(engine.lintAsm(result.source).ok, id);
    assert(!engine.rewriteAsm(id, src, {flashCount: 2.5}).ok);
  }
  assert(!engine.rewriteAsm('E06B1', sandbox.tdxAsmSources.E06B1, {pressCount: 4.5}).ok);
  assert(!engine.rewriteAsm('P06DIV', sandbox.tdxAsmSources.P06DIV, {softDiv: 4.5}).ok);
  assert.strictEqual(engine.inspectTemplate('P06DIV', sandbox.tdxAsmSources.P06DIV).params.pitSec, null);
  const bound = engine.rewriteAsm('V06LED2S', sandbox.tdxAsmSources.V06LED2S, {pitSec: 3.55556});
  assert(bound.ok && /PIT_CH0\s*\n\s*MOV AX, 0\b/.test(bound.source));
});

test('The serial transmitter goes to the scope, the loopback to RXD, and the SRAM verifier uses MY0', () => {
  const read = id => sandbox.tdxRecognizeAnalyze(id).wires;
  const send = read('E07B1');
  assert(send.some(row => row[1] === '辅助 ADC' && row[2] === 'TXD' && row[3] === 'IN0'));
  assert(!send.some(row => row[2] === 'TXD' && row[3] === 'RXD'));
  assert(read('E07B2').some(row => row[2] === 'TXD' && row[3] === 'RXD'));
  assert.strictEqual(read('P02CHK').length, 36);
  assert(read('P02CHK').some(row => row[2] === 'MY0' && row[3] === 'CS'));
});

test('All 45 experiment pairs link to complete combination wiring sheets in the app and the text guide', () => {
  const guide = fs.readFileSync(path.join(PACK, 'assets/guides/04_组合题全表.txt'), 'utf8');
  const comboIds = Object.keys(sandbox.tdxAsmSources).filter(id => /^C/.test(id));
  const pairs = sandbox.tdxReferenceFiles.comboPairs;
  const expectedPairs = [];
  for (let a = 1; a <= 10; a++) {
    for (let b = a + 1; b <= 10; b++) expectedPairs.push(String(a).padStart(2, '0') + '+' + String(b).padStart(2, '0'));
  }
  assert.deepStrictEqual(Array.from(pairs, pair => pair[0]), expectedPairs);
  for (const [pair, id] of pairs) {
    assert(comboIds.includes(id), pair);
    assert(guide.includes(pair + '  ' + id + '.ASM  '), pair);
  }
  const sections = guide.replace(/\r/g, '').split(/^\[(?=C[A-Z0-9]+\.ASM\])/m);
  for (const id of comboIds) {
    const wiring = sandbox.tdxTemplateWiring(id);
    const section = sections.find(block => block.startsWith(id + '.ASM]'));
    assert(section, id);
    const exported = Array.from(section.matchAll(/^    \d+\. (.+)$/gm), match => match[1]);
    const wireLabels = Array.from(wiring.wires, row => sandbox.tdxLibraryWiring.describe(row, '  →  '));
    assert.deepStrictEqual(exported, wireLabels, id + ' offline guide wiring');
    assert(wiring.figures.length && wiring.figures.every(page => fs.existsSync(path.join(PACK, 'assets/FIG/P' + page + '.png'))), id);
    assert(wiring.wires.length > 0, id);
    if (wiring.chips.some(chip => chip.key === '8255')) assert(/^(81|89|90)H$/.test(wiring.controlWord), id);
    assert.deepStrictEqual(wiring.wires, sandbox.tdxRecognizeAnalyze(id).wires);
  }
});

test('Combination wiring preserves ADC and PIT clocks, SRAM, keypad rows, serial clock and SPK assignments', () => {
  const read = sandbox.tdxTemplateWiring;
  const has = (wiring, fromPin, target, toPin) => wiring.wires.some(row => row[2] === fromPin && row[1] === target && row[3] === toPin);
  for (const id of ['C0406SEG', 'C0410ALM', 'C246LOG']) {
    const wiring = read(id);
    assert(has(wiring, '18.432 kHz', '8254 定时器', 'CLK0'), id);
    assert(has(wiring, '1 MHz', 'ADC0809', 'CLK'), id);
    assert(wiring.notes.some(note => note.includes('GATE0')), id);
    assert(wiring.figures.includes(60) && wiring.figures.includes(66), id);
  }
  for (const id of ['C0210LOG', 'C246LOG', 'C279LOG']) {
    const wiring = read(id);
    assert.equal(wiring.wires.filter(row => row[1] === '外扩 SRAM').length, 36, id);
    assert(has(wiring, 'XA15', '外扩 SRAM', 'A14') && has(wiring, 'MY0', '外扩 SRAM', 'CS'), id);
    assert(wiring.figures.includes(50), id);
  }
  for (const id of ['C0109MOD', 'C0110LCK']) {
    const wiring = read(id);
    assert.equal(wiring.controlWord, '89H', id);
    assert(has(wiring, 'Y4', '8255 并行接口', 'PC3') && has(wiring, 'K0', '8255 并行接口', 'PC4'), id);
  }
  const serial = read('C478MON');
  assert(has(serial, 'IOY3', 'ADC0809', 'CS'));
  assert(!serial.wires.some(row => row[1] === '辅助 ADC'));
  assert(serial.notes.some(note => note.includes('CLK2') && note.includes('RxCLK 和 TxCLK')));
  assert(has(read('C0609MUS'), 'OUT0', '电子发声单元', 'SPK'));
  assert(read('C0609MUS').figures.includes(14));
});

console.log('\n=== 7. U 盘考场交付包与根目录主入口完整性验证 ===');
test('Root launcher & Exam pack artifacts exist, HTA has BOM & zero unresolved CSS vars, 140 ASM + 24 BAODI exported', () => {
  const rootEntryPath = path.join(path.dirname(SRC), '00_【双击打开】微机接口考场助手.html');
  const htmlPath = path.join(PACK, '01_【双击打开】考场助手.html');
  const htaPath = path.join(PACK, '02_【Win7机房专用】考场助手.hta');
  assert(fs.existsSync(rootEntryPath), 'Missing root 00_【双击打开】微机接口考场助手.html');
  assert(fs.existsSync(htmlPath), 'Missing 01_【双击打开】考场助手.html');
  assert(fs.existsSync(htaPath), 'Missing 02_【Win7机房专用】考场助手.hta');
  const htaBuf = fs.readFileSync(htaPath);
  assert(htaBuf[0] === 0xEF && htaBuf[1] === 0xBB && htaBuf[2] === 0xBF, 'HTA must start with UTF-8 BOM');
  const htaText = htaBuf.toString('utf8');
  assert(htaText.includes('<HTA:APPLICATION'), 'HTA missing HTA:APPLICATION tag');
  for (const [label, filePath] of [['root HTML', rootEntryPath], ['pack HTML', htmlPath], ['pack HTA', htaPath]]) {
    const content = fs.readFileSync(filePath, 'utf8');
    const stylePart = content.match(/<style>([\s\S]*?)<\/style>/)[1];
    assert(!/var\(--/.test(stylePart), label + ' style still contains unresolved CSS var(--)');
    assert(!/padding-inline\s*:/.test(stylePart), label + ' style still contains IE11-incompatible padding-inline');
    assert(content.includes('X-UA-Compatible'), label + ' missing X-UA-Compatible meta tag');
  }
  const guidesDir = path.join(PACK, 'assets/guides');
  for (const guideFile of fs.readdirSync(guidesDir).filter(f => f.endsWith('.txt'))) {
    const gBuf = fs.readFileSync(path.join(guidesDir, guideFile));
    assert(gBuf[0] === 0xEF && gBuf[1] === 0xBB && gBuf[2] === 0xBF, 'Guide must have UTF-8 BOM for Win7 Notepad: ' + guideFile);
    const lfOnly = gBuf.toString('latin1').replace(/\r\n/g, '').split('\n').length - 1;
    assert.strictEqual(lfOnly, 0, 'Guide must use CRLF for Win7 Notepad: ' + guideFile);
  }
  const asmFiles = fs.readdirSync(path.join(PACK, 'ASM')).filter(f => f.endsWith('.ASM'));
  const baodiFiles = fs.readdirSync(path.join(PACK, 'BAODI')).filter(f => f.endsWith('.ASM'));
  assert.strictEqual(asmFiles.length, 140, 'Expected 140 exported ASM files');
  assert.strictEqual(baodiFiles.length, 24, 'Expected 24 exported BAODI ASM files');
  for (const [dirName, list] of [['ASM', asmFiles], ['BAODI', baodiFiles]]) {
    for (const f of list) {
      const buf = fs.readFileSync(path.join(PACK, dirName, f));
      assert(!(buf[0] === 0xEF && buf[1] === 0xBB && buf[2] === 0xBF), dirName + '/' + f + ' must not have UTF-8 BOM');
      asmDecoder.decode(buf);
      assert.strictEqual(buf.toString('latin1').replace(/\r\n/g, '').split('\n').length - 1, 0, dirName + '/' + f + ' must use CRLF');
    }
  }
  assert(fs.existsSync(path.join(PACK, 'assets/FIG/P48.png')), 'Missing FIG assets');
  assert(fs.existsSync(path.join(PACK, 'assets/guides/01_先看这里.txt')), 'Missing guide assets');
});

console.log('\n=== 8. 四页前端视觉统一规范与无分卷无倒计时演练库验证 ===');
test('Sidebar 4 primary routes, offline purity, 12000-char limit, pin-diagram sync, no timer/papers & >=40 practice questions', () => {
  const indexHtml = fs.readFileSync(path.join(SRC, 'index.html'), 'utf8');
  assert(!/<(?:link|script|img|iframe)\b[^>]*\b(?:href|src)=["']https?:\/\//i.test(indexHtml), 'index.html must not depend on external HTTP/CDN resources');
  ['#recognize', '#library', '#troubleshoot', '#practice'].forEach(route => {
    assert(indexHtml.includes('href="' + route + '"'), 'Missing primary nav route ' + route);
  });
  assert(indexHtml.includes('id="pin-diagram"'), 'Missing interactive pin-diagram container');
  assert(indexHtml.includes('maxlength="12000"'), 'Practice draft must keep maxlength="12000"');
  assert(indexHtml.includes('0 / 12000'), 'Practice counter must display 12000 limit');
  assert(indexHtml.includes('id="practice-progress-list"'), 'Missing practice directory list');
  assert(!indexHtml.includes('id="practice-clock"'), 'Practice countdown timer must be removed');
  assert(!indexHtml.includes('id="practice-papers"'), 'Practice A-E paper switcher must be removed');

  const questions = sandbox.tdxPracticeQuestions;
  const cats = sandbox.tdxPracticeCategories;
  assert(Array.isArray(questions) && questions.length >= 40, 'Expected at least 40 standalone practice questions');
  assert(Array.isArray(cats) && cats.length >= 6, 'Expected topic categories');
  const catIds = new Set(cats.map(c => c.id));
  const seenIds = new Set();
  const expIds = new Set(sandbox.tdxExperiments.map(x => x[0]));
  const comboIds = new Set(Object.keys(sandbox.tdxAsmSources).filter(k => /^[CVP]/.test(k)));
  const diagIds = new Set(sandbox.tdxDiagnostics.cases.map(x => x.id));
  for (const q of questions) {
    assert(q.id && !seenIds.has(q.id), 'Duplicate or missing question id: ' + q.id);
    seenIds.add(q.id);
    assert(catIds.has(q.cat), 'Unknown category ' + q.cat + ' on ' + q.id);
    assert(sandbox.tdxAsmSources[q.code], 'Unknown ASM code ' + q.code + ' on ' + q.id);
    assert(Array.isArray(q.prompt) && q.prompt.length >= 2, 'Prompt too short on ' + q.id);
    assert(Array.isArray(q.answer) && q.answer.length >= 2, 'Answer too short on ' + q.id);
    assert(Array.isArray(q.checkpoints) && q.checkpoints.length >= 3, 'Checkpoints missing on ' + q.id);
    assert(Array.isArray(q.links) && q.links.length >= 2, 'Resource links missing on ' + q.id);
    for (const [, href] of q.links) {
      const parts = href.slice(1).split('/');
      if (parts[0] === 'library') {
        assert(expIds.has(parts[1]) || comboIds.has(parts[1]), 'Invalid library id on ' + q.id + ': ' + href);
        if (parts[2] === 'source') assert(sandbox.tdxAsmSources[parts[3]], 'Invalid ASM source link on ' + q.id + ': ' + href);
      } else if (parts[0] === 'troubleshoot') {
        assert(diagIds.has(parts[1]), 'Invalid diagnostic link on ' + q.id + ': ' + href);
      } else {
        assert(parts[0] === 'tools', 'Unknown route on ' + q.id + ': ' + href);
      }
    }
  }
});

test('Repair catalog has two actionable observations per case and uses valid local resources', () => {
  const {groups, cases} = sandbox.tdxDiagnostics;
  assert.strictEqual(groups.length, 13);
  assert.strictEqual(cases.length, 72);
  const groupIds = new Set(groups.map(group => group.id));
  const caseIds = new Set(cases.map(item => item.id));
  assert.strictEqual(caseIds.size, cases.length);
  const experiments = new Map(sandbox.tdxExperiments.map(row => [row[0], {sources: row[8], figures: row[7]}]));
  for (const item of cases) {
    assert(groupIds.has(item.group), 'Unknown group for ' + item.id);
    assert.strictEqual(item.outcomes.length, 2, item.id);
    for (const step of [item.first, ...item.outcomes]) {
      assert(step && step.length === 4 && step.slice(0, 3).every(text => typeof text === 'string' && text.trim()), item.id);
      for (const [,href] of step[3]) {
        const [page, study, view, source, figure] = href.split('/');
        if (page === 'troubleshoot') assert(caseIds.has(study), href);
        else if (page === 'supplement') assert(sandbox.tdxAsmSources[study], href);
        else if (page === 'tools') assert(['pit-calc', 'ports', 'ppi-calc', 'segment-calc', 'asm-lint'].includes(study), href);
        else {
          assert.strictEqual(page, 'library', href);
          if (study.charAt(0) === 'g') assert(sandbox.tdxReferenceFiles.guides[study.slice(1)], href);
          else if (source) {
            assert(sandbox.tdxAsmSources[source], href);
            assert(experiments.has(study) ? experiments.get(study).sources.includes(source) : study === source, href);
            if (figure) assert(experiments.get(study).figures.includes(Number(figure.slice(1))), href);
          } else assert(experiments.has(study), href);
        }
      }
    }
  }
  const pit = cases.find(item => item.id === 'pit-one');
  assert(pit.first[0].includes('第二个同向边沿'));
  assert(pit.outcomes[0][1].includes('8259') && pit.outcomes[1][1].includes('8254'));
  assert(pit.detail.related.every(id => id !== pit.id && caseIds.has(id)));
  assert(pit.detail.checklists[0].some(action => action.includes('EOI')));
  assert(pit.detail.checklists[1].some(action => action.includes('GATE0')));
});

console.log('\n=== 9. 资料查阅原题、离线文件与逐根接线 ===');
test('Each experiment has original requirements and the library retains all offline references', () => {
  assert.strictEqual(Object.keys(sandbox.tdxLibraryQuestions).length, 10);
  for (const [id] of sandbox.tdxExperiments) assert(sandbox.tdxLibraryQuestions[id].base.length);
  assert(sandbox.tdxLibraryQuestions['06'].base[0].includes('KK1＋'));
  assert.strictEqual(sandbox.tdxLibraryQuestions['10'].optional.length, 0);
  for (const [page] of Object.entries(sandbox.tdxLibraryFigureIndex)) {
    assert(fs.existsSync(path.join(PACK, 'assets/FIG/P' + page + '.png')), 'Missing PDF figure ' + page);
  }
  for (const guide of Object.values(sandbox.tdxLibraryExtraGuides)) {
    const original = fs.readFileSync(path.join(PACK, 'assets/guides', guide.file), 'utf8')
      .replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
    assert.strictEqual(guide.body, original, guide.file);
  }
  assert(fs.existsSync(path.join(PACK, 'assets/library-chip-8255.png')));
});

test('Every combination, variant and edge-case source has its own requirements', () => {
  const questions = sandbox.tdxLibraryCombinationQuestions;
  const ids = Object.keys(sandbox.tdxAsmSources).filter(id => /^[CVP]/.test(id));
  assert.deepStrictEqual(Object.keys(questions).sort(), ids.sort());
  for (const [id, [requirements, title]] of Object.entries(questions)) {
    assert(requirements.length >= 2 && requirements.every(text => typeof text === 'string' && text.trim()), id);
    assert(title || sandbox.tdxLibraryModulePaths[id], id + ' is missing a short title');
  }
});

test('Every foundation module has a functional category, demo and integration note, with valid combination paths', () => {
  const modules = sandbox.tdxLibraryModules;
  const categories = sandbox.tdxLibraryModuleGroups;
  const items = sandbox.tdxBaodiData.items;
  assert.strictEqual(Object.keys(modules).length, items.length);
  for (const item of items) {
    const lesson = modules[item.shortId];
    assert(lesson && categories[lesson[0]], item.id + ' is missing a category');
    assert(lesson.length === 5 && lesson.every(Boolean), item.id + ' is missing instructions');
    assert(item.shortId === 'B23' || sandbox.tdxLibraryBaodiWiring[item.shortId], item.id + ' is missing wiring');
  }
  const covered = new Set(['B15', 'B24']);
  const combinations = Object.keys(sandbox.tdxAsmSources).filter(id => id.startsWith('C'));
  assert.deepStrictEqual(Object.keys(sandbox.tdxLibraryModulePaths).sort(), combinations.sort());
  for (const [id, [title, steps]] of Object.entries(sandbox.tdxLibraryModulePaths)) {
    assert(id.startsWith('C') && sandbox.tdxAsmSources[id], id + ' is missing its full program');
    assert(title && steps.length >= 2 && steps.length === new Set(steps).size, id + ' has invalid steps');
    for (const module of steps) {
      assert(modules[module], id + ' references a missing module ' + module);
      covered.add(module);
    }
  }
  assert.strictEqual(covered.size, items.length);
});

test('Expanded modules use existing exact ASM wiring or verified wiring references, and export each standalone ASM', () => {
  const additions = sandbox.tdxLibraryModuleAdditions;
  const sources = sandbox.tdxLibraryModuleAsm;
  assert.strictEqual(Object.keys(additions).length, 81);
  assert.strictEqual(Object.keys(sources).length, 16);
  for (const [id, [source, group, title, task, demo, lesson, combos, wiring]] of Object.entries(additions)) {
    assert([title, task, demo, lesson].every(Boolean) && sandbox.tdxLibraryModuleGroups[group], id);
    assert(combos.every(combo => sandbox.tdxLibraryModulePaths[combo] && combo !== source), id + ' related combinations');
    if (sources[source]) {
      assert.strictEqual(source, id);
      assert(wiring && (sandbox.tdxLibraryBaodiWiring[wiring] || sandbox.tdxAsmSources[wiring]), id + ' missing wiring mapping');
      const lint = engine.lintAsm(sources[id]);
      assert(lint.ok && !lint.warnings.length, id + ' assembly hygiene');
      assert.strictEqual(asmDecoder.decode(fs.readFileSync(path.join(PACK, 'MODULES', id + '.ASM'))).replace(/\r\n/g, '\n'), engine.formatStudyAsm(sources[id]).source);
    } else {
      assert(sandbox.tdxAsmSources[source] && !wiring, id + ' missing original source');
      assert(sandbox.tdxTemplateWiring(source).wires.length, id + ' missing original wiring');
    }
  }
});

test('Wiring diagrams and checklist labels follow the handout and retain every template connection', () => {
  for (const id of Object.keys(sandbox.tdxAsmSources)) {
    const { wires } = sandbox.tdxTemplateWiring(id);
    const timerLed = id === 'E06O1' || id === 'V06LED2S';
    const groups = sandbox.tdxLibraryWiring.groups(wires, timerLed);
    const indexes = groups.flatMap(group => Array.from(group.wires, wire => wire.index));
    assert.deepStrictEqual(Array.from(indexes).sort((a, b) => a - b), Array.from(wires, (_, i) => i), id);
    const html = sandbox.tdxLibraryWiring.diagram(wires, groups, timerLed);
    const rendered = Array.from(html.matchAll(/data-wire="([0-9]+)"/g), match => Number(match[1]));
    const expected = groups.filter(group => !group.unresolved).flatMap(group => Array.from(group.wires, wire => wire.index));
    assert.deepStrictEqual(rendered.sort((a, b) => a - b), Array.from(expected).sort((a, b) => a - b), id);
    assert(!/辅助 ADC|LED 灯组|数码管位选|数码管段线|系统主 8259|板载时钟|单脉冲按键/.test(html), id);
    if (timerLed) {
      assert.strictEqual(rendered.length, 36, id);
      assert.strictEqual(groups.length, 15, id);
      assert(html.includes('系统总线 IOR# ↔ 8254单元 RD'), id);
    }
  }
  const samples = {
    E01B1: ['开关及LED显示单元 K0 ↔ 8255单元 PA0'],
    E02B1: ['系统总线 MY0 ↔ SRAM单元 CS'],
    E03B1: ['单次脉冲单元 KK1+ ↔ 系统总线 MIR7'],
    E04B1: ['系统总线 CLK ↔ A/D转换单元 CLK', 'ADJ ↔ A/D转换单元 IN0'],
    E05B1: ['D/A转换单元 OUT ↔ A/D转换单元 IN0', '系统总线 IOY3 ↔ A/D转换单元 CS', '示波器辅助电路'],
    E06O1: ['系统总线 18.432KHz ↔ 8254单元 CLK0', '8254单元 OUT0 ↔ 系统总线 MIR7'],
    E07B1: ['系统总线 1.8432M ↔ 8251单元 CLK', '8251单元 TXD ↔ A/D转换单元 IN0'],
    E09B1: ['键盘及数码管显示单元 Y1 ↔ 8255单元 PC0', '8255单元 PB7 ↔ 键盘及数码管显示单元 Dp'],
    C0609MUS: ['8254单元 OUT0 ↔ 电子发声单元 SPK']
  };
  for (const [id, labels] of Object.entries(samples)) {
    const { wires } = sandbox.tdxTemplateWiring(id);
    const timerLed = id === 'E06O1';
    const wiring = sandbox.tdxLibraryWiring;
    const html = wiring.diagram(wires, wiring.groups(wires, timerLed), timerLed);
    for (const label of labels) assert(html.includes(label), id + ' ' + label);
  }
});

test('Each wire plan uses its own ASM chip selects and interrupt lines', () => {
  const names = { '8254': '8254 定时器', '8255': '8255 并行接口', '8251': '8251 串口',
    ADC0809: 'ADC0809', TLC7528: 'TLC7528' };
  const getWires = sandbox.tdxTemplateWiring;
  for (const [id, source] of Object.entries(sandbox.tdxAsmSources)) {
    const info = engine.inspectTemplate(id, source);
    const { wires } = getWires(id);
    const selects = wires.filter(row => row[3] === 'CS');
    assert.strictEqual(selects.length, new Set(selects.map(row => row[2])).size, id + ' shared chip select');
    info.chips.forEach(chip => {
      const row = selects.find(wire => wire[1] === names[chip.key]);
      assert(row, id + ' missing chip select for ' + chip.key);
      const slot = Number(row[2].slice(3));
      const base = 0x0600 + slot * 0x40;
      assert(chip.equs.every(equ => equ.addr >= base && equ.addr < base + 0x40), id + ' ASM port differs from wiring');
    });
    for (const irq of [6, 7]) {
      assert.strictEqual(wires.filter(row => row[1] === '系统主 8259' && row[3] === 'MIR' + irq).length,
        Number(info['usesIrq' + irq]), id + ' IRQ' + irq);
    }
    assert.strictEqual(wires.some(row => row[1] === '辅助 ADC' && row[3] === 'CS'), info.usesScope, id + ' scope wiring');
    assert.strictEqual(wires.some(row => row[1] === '外扩 SRAM' && row[2] === 'MY0'), info.usesSram, id + ' SRAM wiring');
  }

  const expects = (id, expected, excluded) => {
    const wires = getWires(id).wires;
    const has = ([from, to]) => wires.some(row => row[2] === from && row[3] === to);
    assert(expected.every(has), id + ' missing template-specific jumper');
    assert(excluded.every(pair => !has(pair)), id + ' unexpected jumper from a different template');
  };
  expects('E04B1', [['ADJ', 'IN0']], [['EOC', 'PC0'], ['EOC', 'MIR7']]);
  expects('E04O2', [['EOC', 'PC0']], [['EOC', 'MIR7']]);
  expects('E04O3', [['EOC', 'MIR7']], [['EOC', 'PC0']]);
  expects('E06B1', [['KK1+', 'CLK0'], ['OUT0', 'MIR7']], [['18.432 kHz', 'CLK0']]);
  expects('E06B2', [['OUT0', 'CLK1'], ['+5V', 'GATE1'], ['OUT1', 'IN0']], [['OUT0', 'MIR7']]);
  expects('E06O1', [['18.432 kHz', 'CLK0'], ['PB7', 'D7']], [['KK1+', 'CLK0'], ['OUT0', 'CLK1']]);
  expects('E07B1', [['TXD', 'IN0']], [['TXD', 'RXD']]);
  expects('E07B2', [['TXD', 'RXD']], [['TXD', 'IN0']]);
  expects('E08O1', [['K5', 'PC5']], [['Y1', 'PC0']]);
  expects('E09B1', [['Y1', 'PC0']], [['K0', 'PC0']]);
  expects('V05WAVE', [['OUT', 'IN0'], ['1 MHz', 'CLK']], []);
  expects('C0310EXT', [['KK1+', 'MIR6'], ['OUT0', 'MIR7']], [['KK1+', 'MIR7']]);
  expects('C0710RPT', [['TXD', 'RXD'], ['OUT0', 'MIR7'], ['Y1', 'PC0']], [['TXD', 'IN0']]);
});

test('All offline ASM files match the source copies shown in the library', () => {
  function equalSource(folder, id, template) {
    const {source, portNames} = engine.formatStudyAsm(template);
    const exported = asmDecoder.decode(fs.readFileSync(path.join(PACK, folder, id + '.ASM')));
    assert.strictEqual(exported, source.replace(/\r?\n/g, '\r\n'), id);
    assert(/^CODE SEGMENT\nASSUME CS:CODE\b/m.test(source) && /^CODE ENDS$/m.test(source), id);
    assert(!/^\s*\w+\s+EQU\b/mi.test(source), id);
    assert.strictEqual(engine.formatStudyAsm(source).source, source, id);
    assert(engine.lintAsm(source, {portNames}).ok, id + ' linter on literal source');
    assert(/^\s*;[^\r\n]*[\u4e00-\u9fff]/m.test(source), id);
  }
  for (const [id, source] of Object.entries(sandbox.tdxAsmSources)) equalSource('ASM', id, source);
  for (const item of sandbox.tdxBaodiData.items) equalSource('BAODI', item.id, item.code);
  for (const [id, source] of Object.entries(sandbox.tdxLibraryModuleAsm)) equalSource('MODULES', id, source);
  for (const name of fs.readdirSync(path.join(PACK, 'assets', '补充练习ASM')).filter(name => name.endsWith('.ASM'))) {
    equalSource(path.join('assets', '补充练习ASM'), name.slice(0, -4), sandbox.tdxAsmSources[name.slice(0, -4)]);
  }
});

test('E06B1 direct ASM reflects updated slot and press count', () => {
  const template = sandbox.tdxAsmSources.E06B1;
  const changed = engine.rewriteAsm('E06B1', template, {slots: {'8254': 2}, pressCount: 8});
  assert(changed.ok);
  const view = engine.formatStudyAsm(changed.source, changed.focusLine);
  assert(view.source.includes('KK1 按 8 次打印 M'));
  assert(view.source.includes('MOV DX, 0686H'));
  assert(view.source.includes('MOV DX, 0680H'));
  assert(view.source.includes('ES:[3CH]'));
  assert.strictEqual(view.focusLine, 'MOV AL, 7');
  const changedOutsideSlot = view.source.replace('MOV DX, 0686H', 'MOV DX, 0646H');
  assert(engine.lintAsm(changedOutsideSlot, {slots: changed.slots, portNames: view.portNames}).errors
    .some(error => error.rule === 'E05_SLOT_MISMATCH'));
});

// 同一功能交叉替换题面用语和参数；验收以源码、引脚或明确缺口为准。
const adaptationCases = [];
function adaptation(prompt, predicate) { adaptationCases.push([prompt, predicate]); }
for (const [phrase, ticks] of [
  ['每隔四分之一秒', 4608], ['每隔二百五十毫秒', 4608], ['每隔一秒半', 27648],
  ['以四赫兹频率触发', 4608], ['每秒四次', 4608], ['每隔十二点五毫秒', 230]
]) {
  for (const device of ['LED', '发光二极管']) {
    adaptation('8254' + phrase + '让' + device + '从D0开始每次多亮一盏。',
      r => r.recipe?.[0] === 'V06LED2S' && r.source.includes('MOV AX, ' + ticks + '\n'));
  }
}
for (const channel of [0, 2, 5, 7]) {
  for (const term of ['ADC0809', '模数转换器']) {
    const number = '零一二三四五六七'[channel];
    adaptation(term + '选第' + number + '路采样，七段显示器显示两位十六进制，八只发光二极管同步显示原码。',
      r => r.recipe?.[0] === 'SYN_ADCLED' && r.wires.some(w => w[2] === 'ADJ' && w[3] === 'IN' + channel));
  }
}
for (const [speed, divisor] of [['四千八百', 24], ['二千四百', 48], ['一千二百', 96]]) {
  for (const [parity, word] of [['偶', '7EH'], ['奇', '5EH']]) {
    adaptation('串行通信自发自收，波特率由九千六百改为' + speed + '，八位数据、' + parity + '校验、一位停止。',
      r => r.recipe?.[0] === 'E07B2' && r.source.includes('MOV AX, ' + divisor + '\n') && r.source.includes('MOV AL, ' + word + '\n'));
  }
}
for (const [family, modify, needle] of [
  ['E01B1', '先按位或20H，再异或0F0H', 'OR AL, 20H\n    XOR AL, 0F0H'],
  ['E02O2', '从8000:0100H连续写入三十二个递增字节', 'MOV CX, 32'],
  ['E03B1', '把打印字符改为 z', "MOV AL, 'z'"],
  ['V04LEVEL', '采样通道从IN3改为IN6', null],
  ['E05O1', '删去方波', 'DW OFFSET SAWTOOTH, OFFSET TRIANGLE_WAVE, OFFSET STAIRCASE'],
  ['V06LED2S', '把周期从两秒缩短到二百五十毫秒', 'MOV AX, 4608'],
  ['E07B2', '波特率改为4800，帧格式由8N1改为8E1', 'MOV AL, 7EH'],
  ['E08B2', '把显示内容改为2026', '5BH, 3FH, 5BH, 7DH'],
  ['C09LOCK', '把密码改成零一二三', 'DB 0, 1, 2, 3'],
  ['E10B1', '归零后闪烁十二次', 'FLASH_PHASES, 24']
]) {
  for (const prefix of ['基于' + family + '，', '在 ' + family + '.ASM 的基础上，']) {
    adaptation(prefix + modify, r => r.recipe?.[0] === family && (needle ? r.source.includes(needle) :
      r.wires.some(w => w[2] === 'ADJ' && w[3] === 'IN6')));
  }
}
for (const [bounds, low, high] of [['二十至三十九', 20, 39], ['5到14', 5, 14], ['0F0H至0FFH', 240, 255]]) {
  for (const [operation, down] of [['每次加三', false], ['每次减三', true]]) {
    for (const trigger of ['用8254每隔半秒', '按KK2单脉冲键']) {
      adaptation(trigger + '让数码管循环计数，范围' + bounds + '，' + operation + '。',
        r => r.synthesized && r.source.includes((down ? 'SUB' : 'ADD') + ' AX, 3') &&
          r.source.includes('CMP AX, ' + (down ? low : high + 1)) &&
          (trigger.includes('8254') ? r.source.includes('MOV AX, 9216') : r.wires.some(w => w[2] === 'KK2+' && w[3] === 'MIR7')));
    }
  }
}
adaptation('用琴键开关控制发光二极管，先与0FH做按位与，再按位异或A5H。', r =>
  r.source?.includes('AND AL, 0FH\n    XOR AL, 0A5H') && r.check.includes('01H → 0A4H'));
adaptation('在E01B1的基础上，先只保留低四位，再按位取反。', r =>
  r.source?.includes('AND AL, 0FH\n    NOT AL') && r.check.includes('01H → 0FEH'));
adaptation('用8254每隔1秒推动数码管计数，现把周期改为二百五十毫秒。', r =>
  r.synthesized && r.source.includes('MOV AX, 4608'));
adaptation('用8254定时让数码管计数，IOY2分配给8255，IOY3接8254。', r =>
  r.wires?.some(w => w[1] === '8255 并行接口' && w[2] === 'IOY2') && r.wires.some(w => w[1] === '8254 定时器' && w[2] === 'IOY3'));
adaptation('基于C0408ALM，将阈值由三伏改为两千五百毫伏。', r => r.activeOverrides?.alarmVolt === 2.5);
adaptation('基于E06B1，按满十二次后打印字符 M。', r => r.activeOverrides?.pressCount === 12);
adaptation('在E01B1的基础上，若K0=1就按位异或A5H，否则原样输出。', r =>
  r.source === sandbox.tdxAsmSources.E01B1 && r.gaps.some(x => x.includes('分支')));
adaptation('在 E01B1 的基础上，按位与100H后输出。', r => !r.recipe && /00H–FFH/.test(r.blockedReason));
adaptation('用8254每秒让数码管计数，范围20到39，初值为12。', r => !r.recipe && /初值/.test(r.blockedReason));
adaptation('用8254每隔半秒让数码管计数，步长为0。', r => !r.recipe && /步长/.test(r.blockedReason));
adaptation('用8254驱动数码管计数，第一阶段每隔半秒，第二阶段每隔两秒。', r => !r.recipe && /多个计数周期/.test(r.blockedReason));
adaptation('用USART自发自收，速率4.8kbps，七个数据位、两个停止位、奇校验。', r =>
  r.activeOverrides?.baud === 4800 && r.gaps.some(x => x.includes('7O2')));
adaptation('用8254使数码管和LED每秒同步计数，禁止使用矩阵键盘、串口和ADC。', r =>
  r.synthesized && !r.modules.some(m => [4, 7, 9].includes(m)) && !r.gaps.length);
adaptation('在V06LED2S的基础上，禁用8254定时器。', r => r.gaps?.some(x => /仍使用.*8254/.test(x)));
adaptation('8254每隔200毫秒推动数码管计数，范围5到14，初值为13，每次加三，越界后回到下限。', r =>
  r.synthesized && r.source.includes('MOV AX, 5\nCNT_WRAP_OK:'));
adaptation('用8255读取拨码开关，不要按位取反，原样送LED。', r =>
  r.recipe?.[0] === 'E01B1' && !r.source.includes('NOT AL'));

test('Adaptations across all ten chapters (' + adaptationCases.length + ' prompts with code, wiring or gap assertions)', () => {
  const failures = [];
  for (const [prompt, check] of adaptationCases) {
    const result = sandbox.tdxRecognizeAnalyze(prompt);
    if (!check(result) || (result.source && !engine.lintAsm(result.source).ok)) failures.push(prompt);
  }
  assert.deepStrictEqual(failures, []);
});

test('Switch examples distinguish supported rules, enforce stated operations and ask for discriminating evidence', () => {
  const run = tail => sandbox.tdxRecognizeAnalyze('用8255读拨码开关并驱动LED。' + tail);
  const reverse = run('输入→输出：01H→80H，12H→48H，A0H→05H。');
  assert(reverse.source.includes('RCL AH, 1') && reverse.sampleNote && reverse.gaps.includes(reverse.sampleNote));
  const swap = run('验收：输入01H 输出10H；输入12H 输出21H；输入0A0H 输出0AH。');
  assert(swap.source.includes('ROL AL, CL') && swap.sampleNote);
  const exclusive = run('输入00H，输出A5H；输入FFH，输出5AH。');
  assert(exclusive.source.includes('XOR AL, 0A5H') && exclusive.sampleNote);
  for (const input of [0, 0x81]) {
    const sample = engine.formatAsmHex(input, 2);
    const ambiguous = run('输入' + sample + '，输出' + sample + '。');
    const suggestion = /再给出输入 ([0-9A-F]+)H/.exec(ambiguous.blockedReason);
    assert(!ambiguous.recipe && suggestion);
    const proposed = parseInt(suggestion[1], 16);
    assert.notStrictEqual(proposed, input);
    assert.notStrictEqual(engine.switchOutput(proposed, [{kind: 'reverse'}]), proposed);
  }
  const contradictory = run('输入01H，输出23H；输入01H，输出45H。');
  assert(!contradictory.recipe && /同一开关输入/.test(contradictory.blockedReason));
  const outside = run('输入00H，输出100H。');
  assert(!outside.recipe && /八位/.test(outside.blockedReason));
  const conflict = run('要求按位取反。输入01H，输出01H。');
  assert(!conflict.recipe && /变换与输入输出样例冲突/.test(conflict.blockedReason));
  const consistent = run('要求按位取反。输入01H，输出0FEH。');
  assert(consistent.source.includes('NOT AL') && !consistent.sampleNote);
});

test('Fixed display treats a quoted chip number as text and handles Esc only when requested', () => {
  const fixed = sandbox.tdxRecognizeAnalyze('用六位数码管固定显示字符 “８２５４”，居中，其余位置熄灭，按 Esc 退出。');
  assert.strictEqual(fixed.recipe[0], 'E08B2');
  assert(fixed.source.includes('DISPLAY_BUF DB 00H, 7FH, 5BH, 6DH, 66H, 00H'));
  assert(/CMP AL, 1BH\s+JNE MAIN_LOOP\s+CALL BLANK_DISPLAY\s+MOV AX, 4C00H/.test(fixed.source));
  assert(!fixed.wires.some(wire => /8254|8259/.test(wire[0] + wire[1])));
  assert(!fixed.gaps.some(gap => /esc/i.test(gap)));
  const continuous = sandbox.tdxRecognizeAnalyze('用数码管固定显示 “8245”，靠左。');
  assert(!/INT 16H/.test(continuous.source));
});

test('Timed right chase starts at D7 and uses timer-only input', () => {
  const result = sandbox.tdxRecognizeAnalyze('用 8254 定时，每隔 375 毫秒由 OUT0 接 MIR7 触发中断驱动 LED 灯组。每次只亮一盏，从 D7 向 D0 右移。');
  assert.strictEqual(result.recipe[0], 'V06LED2S');
  assert(/MOV AL, 80H\s+MOV CS:LED_STATE, AL/.test(result.source));
  assert(/ROR AL, 1/.test(result.source));
  assert(!result.wires.some(wire => /^K[0-7]$/.test(wire[2])));
  const controlled = sandbox.tdxRecognizeAnalyze('定时控制 LED 跑马灯，拨码 K0 控制启停、K1 切换左移或右移。');
  assert.notStrictEqual(controlled.recipe?.[0], 'V06LED2S');
});

test('Serial gaps clear confirmed baud and frame while keeping unsupported or extra requirements', () => {
  const result = sandbox.tdxRecognizeAnalyze('使用 8251 串口回环，循环发送 42H，波特率 4800，8O1。还要统计超时次数。');
  assert(!result.gaps.some(gap => /波特率 4800|8O1/i.test(gap)));
  assert(result.gaps.some(gap => /统计超时次数/.test(gap)));
  const params = engine.inspectTemplate(result.recipe[0], result.source).params;
  assert.strictEqual(params.baud, 4800);
  assert.strictEqual(params.frameMode, '8O1');
  const invalid = sandbox.tdxRecognizeAnalyze('8251 发送 35H，波特率 38400，8N3。');
  assert(!invalid.recipe || invalid.gaps.some(gap => /不支持|沿用模板/.test(gap)));
});

test('ADC IN7 and SRAM writes above the first 16 KiB show board notes on both result views', () => {
  const run = prompt => sandbox.tdxRecognizeAnalyze(prompt);
  for (const prompt of [
    'ADC0809 采样 IN7，六位数码管仅在中间两位显示十六进制，旋钮作模拟输入。',
    'ADC0809 采样 IN7，数码管显示两位十六进制，8 个 LED 同步显示。'
  ]) {
    const adc = run(prompt);
    assert(adc.gaps.some(gap => /IN7.*温度/.test(gap)));
    assert(adc.wiringNotes.some(note => /IN7.*跳帽/.test(note)));
  }
  const inRange = run('使用外扩 SRAM，从 8000:3FFD 起连续写入 3 个字节，固定字节为42H。');
  assert(!inRange.gaps.some(gap => /16 KiB/.test(gap)));
  const crosses = run('使用外扩 SRAM，从 8000:3FFD 起连续写入 4 个字节，固定字节为42H。');
  assert(crosses.gaps.some(gap => /16 KiB.*MY0/.test(gap)));
  assert(crosses.wiringNotes.some(note => /地址镜像/.test(note)));
});

test('Exam-day hardening: scene locks, L0-L7 silkscreen, KK1 pause chase, serial string TX, and fallback guard', () => {
  const run = prompt => sandbox.tdxRecognizeAnalyze(prompt);
  // 1. 8254 定时流水灯 + 单脉冲 KK1 暂停/继续（不再误判为交通灯 C0601TRF）
  const pauseLeft = run('8254每隔1秒让8位LED循环左移，按单脉冲KK1暂停，再按KK1继续');
  assert.strictEqual(pauseLeft.recipe[0], 'C0306RUN');
  assert.strictEqual(pauseLeft.mutated, true);
  assert(pauseLeft.source.includes('PAUSE_FLAG') && pauseLeft.source.includes('ROL AL, 1'));
  assert.strictEqual(engine.lintAsm(pauseLeft.source).ok, true);

  const pauseRight = run('8254每隔0.5秒让L7到L0循环右移，按KK1暂停，再按继续');
  assert.strictEqual(pauseRight.recipe[0], 'C0306RUN');
  assert(pauseRight.source.includes('PAUSE_FLAG') && pauseRight.source.includes('ROR AL, 1') && pauseRight.source.includes('MOV AX, 9216'));
  assert.strictEqual(engine.lintAsm(pauseRight.source).ok, true);

  // 2. 8251 串口循环发送自定义字符串（不再误判为带 8254 CH0 中断的 C0607SER）
  const serHello = run('用8251串口以9600波特率8N1向上位机连续发送字符串HELLO');
  assert.strictEqual(serHello.recipe[0], 'E07B1');
  assert.strictEqual(serHello.mutated, true);
  assert(serHello.source.includes("TX_STR DB 'HELLO'") && serHello.source.includes('MOV AX, 12'));
  assert.strictEqual(engine.lintAsm(serHello.source).ok, true);

  // 3. 专职配方不再被通用基础配方反杀，新老密码锁不互抢
  const piano = run('电子琴（矩阵键盘 1..7 中音、8..E 高音、0 静音、F 退出，数码管显示音符）');
  assert.strictEqual(piano.recipe[0], 'C0609MUS');
  const lockBase = run('4 位密码锁（预设密码 2427，输入显示 ----，A 验证显示 PASS/Err，F 清除，C 退出）');
  assert.strictEqual(lockBase.recipe[0], 'C09LOCK');
  const lockAdv = run('矩阵键盘和数码管实现增强型4位密码锁，支持改密与连错3次锁定');
  assert.strictEqual(lockAdv.recipe[0], 'C09PWD2');

  // 4. 实物板丝印 L0-L7、OCR噪声+依次左移、无字面数码管的数字电压表、PC键盘ESC退出
  const silkSw = run('用8255控制L0-L7显示开关K0-K7状态');
  assert.strictEqual(silkSw.recipe[0], 'E01B1');
  const silkChase = run('用8254定时1秒，8255的B口控制L0到L7依次循环左移点亮');
  assert.strictEqual(silkChase.recipe[0], 'V06LED2S');
  assert(silkChase.mutated && silkChase.source.includes('ROL AL, 1'));
  const ocrChase = run('8255接I0Y1，82S4接I0Y0，OUT0接M1R7，每秒让P80-P87上的LED依次左移');
  assert.strictEqual(ocrChase.recipe[0], 'V06LED2S');
  assert(ocrChase.mutated && ocrChase.source.includes('ROL AL, 1'));
  const dvm = run('数字电压表 + 超限报警（右侧显示 X.XX V，超过 3.00V 时左侧显示 HI）');
  assert.strictEqual(dvm.recipe[0], 'C0408ALM');
  const escFixed = run('六位数码管静态显示学号240819，按PC键盘ESC退出');
  assert.strictEqual(escFixed.recipe[0], 'E08B2');
  assert(escFixed.mutated && escFixed.source.includes('INT 16H') && escFixed.gaps.length === 0);
});

test('Phenomenon-driven mutators, super synthesizers (ADC volt+bar, Keypad->LED), and partial-rescue fallback', () => {
  const run = prompt => sandbox.tdxRecognizeAnalyze(prompt);
  // 1. 7 种魔改 LED 定时现象全部 0 报错可编译
  const ledCases = [
    ['用8254每隔0.5秒驱动8位LED做单灯左右乒乓往返流水灯', 'PING_DIR'],
    ['8254每隔1秒让LED双灯从两边向中间汇聚显示', '81H, 42H, 24H, 18H'],
    ['8254定时0.5秒控制L0-L7从中间向两边扩散点亮', '18H, 24H, 42H, 81H'],
    ['8254每隔1秒让高四位与低四位LED交替闪烁', '0FH'],
    ['8254每秒驱动8位LED进行二进制递增计数（00H到FFH）', 'INC AL'],
    ['8254每隔1秒让8盏LED从全亮逐盏熄灭，灭完后重新全亮', 'DRAIN_NEXT']
  ];
  for (const [q, marker] of ledCases) {
    const r = run(q);
    assert.strictEqual(r.recipe[0], 'V06LED2S');
    assert(r.mutated && r.source.includes(marker));
    const l = engine.lintAsm(r.source);
    assert(l.ok && l.warnings.length === 0, q);
  }
  // 2. 8254 单脉冲计数联动 LED / 单级 1MHz 方波 / ADC 16 次均值滤波
  const cntLed = run('KK1接8254的CLK0，每按5次KK1产生中断，翻转D0灯的亮灭状态');
  assert.strictEqual(cntLed.recipe[0], 'E06B1');
  assert(cntLed.mutated && cntLed.source.includes('XOR AL, 01H') && cntLed.wires.some(w => w[1] === 'LED 灯组'));
  assert(engine.lintAsm(cntLed.source).ok);

  const sq1k = run('8254的CLK0接1MHz时钟，通道0方式3输出1kHz方波');
  assert.strictEqual(sq1k.recipe[0], 'E06B2');
  assert(sq1k.mutated && sq1k.source.includes('DIVISOR EQU 1000') && !sq1k.wires.some(w => w[3] === 'GATE1'));
  assert(engine.lintAsm(sq1k.source).ok);

  const avgAdc = run('用ADC0809连续采样16次求平均值，在数码管上显示平均电压');
  assert.strictEqual(avgAdc.recipe[0], 'C0408ADC');
  assert(avgAdc.mutated && avgAdc.source.includes('MOV SI, 16') && avgAdc.source.includes('DIV CL'));
  assert(engine.lintAsm(avgAdc.source).ok);

  // 3. 超级合成器：ADC 电压+LED 光柱 & 矩阵键盘->LED（二进制 / 单灯）
  const adcBar = run('ADC0809采集ADJ电压，数码管显示电压值，同时8位LED做光柱显示');
  assert.strictEqual(adcBar.recipe[0], 'SYN_ADCLED');
  assert(adcBar.synthesized && adcBar.source.includes('BAR_TABLE') && adcBar.source.includes('OR  AL, 80H'));
  assert(engine.lintAsm(adcBar.source).ok);

  const keyBin = run('按4x4矩阵键盘0-F键，将键值对应的二进制直接送到8个LED灯显示');
  assert.strictEqual(keyBin.recipe[0], 'SYN_KEYLED');
  assert(keyBin.synthesized && keyBin.source.includes('MOV LED_VAL, AL') && engine.lintAsm(keyBin.source).ok);

  const keyOne = run('用4x4矩阵键盘0-7键翻转对应单盏LED灯D0-D7亮灭');
  assert.strictEqual(keyOne.recipe[0], 'SYN_KEYLED');
  assert(keyOne.synthesized && keyOne.source.includes('XOR BYTE PTR LED_VAL, AL') && engine.lintAsm(keyOne.source).ok);

  // 4. 超大怪题触发分步保底拿分策略（自动输出已覆盖核心部分与空闲片选）
  const monster = run('用ADC0809采集电压，8254每秒采样一次存入SRAM，同时经8251串口发给电脑，并用矩阵键盘设定报警阈值点亮LED光柱');
  assert(monster.recipe && monster.gaps.some(g => g.includes('考场分步保底策略')));
  assert(engine.lintAsm(monster.source).ok);
});

test('Timed student ID display uses full eight-digit windows, separates paging and hold, and blocks unsupported controls', () => {
  const run = sandbox.tdxRecognizeAnalyze;
  const cases = [
    ['六位数码管上电后最右四位显示学号末四位 5678，左两位熄灭。8254 每秒中断一次，显示 3 秒后整屏熄灭并保持，按电脑 Esc 退出。',
      ['--5678', '------'], 18432, false],
    ['用 8254 定时中断控制六位数码管分页显示八位学号 12345678。开机左四位显示 1234、其余位熄灭；每 1 秒换页，两页交替。第二页在最右四位显示 5678、左两位熄灭。',
      ['1234--', '--5678'], 18432, true],
    ['用 8254 每隔 0.5 秒中断，在六位数码管从八位学号 12345678 取连续六位显示。开机取第 1～6 位 123456，每次把窗口向右推进一位，到学号末尾显示 345678 后保持，不再移动。',
      ['123456', '234567', '345678'], 9216, false],
    ['用 8254 每隔 0.5 秒中断。六位数码管以六位窗口沿完整八位学号 03175296 每拍向右推进一位，到学号末尾从开头补位，循环滚动。8254 接 IOY0，8255 接 IOY2。',
      ['031752', '317529', '175296', '752960', '529603', '296031', '960317', '603175'], 9216, true],
  ];
  const digits = [0x3F, 0x06, 0x5B, 0x4F, 0x66, 0x6D, 0x7D, 0x07, 0x7F, 0x6F];
  for (const [question, frames, divisor, loop] of cases) {
    const result = run(question);
    assert.strictEqual(result.recipe[0], 'SYN_IDTIMED');
    assert(result.synthesized && !result.approximate && !result.gaps.length);
    const table = Array.from(result.source.matchAll(/^(?:ID_FRAMES |\s+)DB ([0-9A-FH, ]+) ; ([0-9-]{6})$/gm));
    assert.deepStrictEqual(table.map(row => row[2]), frames);
    assert.deepStrictEqual(table.map(row => row[1].split(',').map(token => parseInt(token.trim(), 16))),
      frames.map(frame => frame.split('').map(char => char === '-' ? 0 : digits[Number(char)])));
    assert(result.source.includes('MOV AX, ' + divisor + '\n'));
    assert.strictEqual(/JB  NEXT_FRAME\n    MOV BYTE PTR CS:FRAME_INDEX, 0/.test(result.source), loop);
    assert(result.wires.some(row => row[2] === 'OUT0' && row[3] === 'MIR7'));
    assert(engine.lintAsm(result.source).ok);
  }
  assert(run(cases[0][0]).source.includes('CMP WORD PTR CS:FRAME_TICK, 3'));
  const ports = run(cases[3][0]);
  assert(/DIGIT_PORT\s+EQU 0680H/.test(ports.source) && /PIT_CH0\s+EQU 0600H/.test(ports.source));
  assert(ports.wires.some(row => row[1] === '8255 并行接口' && row[2] === 'IOY2' && row[3] === 'CS'));
  const controlled = run(cases[2][0] + '按矩阵键 A 暂停和继续。');
  assert(!controlled.source && /额外状态控制/.test(controlled.blockedReason));
  const inconsistent = run(cases[3][0] + '第四屏显示 123456。');
  assert(!inconsistent.source && /样例/.test(inconsistent.blockedReason));
  assert.strictEqual(run('C0608ID').recipe[0], 'C0608ID');
});

test('SRAM byte writes honor fixed values, explicit data, length and protected offsets', () => {
  const run = sandbox.tdxRecognizeAnalyze;
  const fixed = run('向外部 SRAM 的 8000:0170H 连续写入九个相同的字节 6DH；0179H 及后续地址保持原内容。');
  assert(fixed.source.includes('MOV SI, 0170H') && fixed.source.includes('MOV CX, 9'));
  assert(fixed.source.includes('MOV AL, 6DH') && !fixed.source.includes('INC AL'));
  const list = run('在外扩 SRAM 从 8000:0926H 起写入 3 个字节：0D3H、04H、7BH。');
  assert(list.source.includes('MOV CX, 3') && list.source.includes('DB 0D3H, 04H, 7BH'));
  assert(!run('在外扩 SRAM 从 8000:0926H 起写入 4 个字节：0D3H、04H、7BH。').source);
  const clipped = run('在外扩 SRAM 从 8000:0170H 起写 9 个固定字节 6DH；0178H 及后续地址保持原内容。');
  assert(!clipped.source && /0178H/.test(clipped.blockedReason));
});

test('Switch expressions distinguish logical shifts and reject contradictory compact examples', () => {
  const run = sandbox.tdxRecognizeAnalyze;
  const base = '8255 读八位拨码开关，PB 口送 8 位 LED。';
  const flips = run(base + '只翻转第 2 位和第 5 位：00H→24H，FFH→DBH，01H→25H。');
  assert(flips.source.includes('XOR AL, 24H'));
  const conflict = run(base + '只翻转第 2 位和第 5 位：00H→00H，FFH→DBH。');
  assert(!conflict.source && /样例冲突/.test(conflict.blockedReason));
  const exit = run(base + '开关值原样输出，只有同时满足 K6=1 且 K2=0 时退出，其他位不影响。');
  assert(exit.source.includes('AND AH, 44H') && exit.source.includes('CMP AH, 40H'));
  assert(!run(base + '只有 K2=1 且 K2=0 时退出。').source);
  const logical = run(base + '逻辑右移一位：01H→00H，02H→01H。');
  assert(logical.source.includes('SHR AL, 1') && !logical.source.includes('ROR AL, 1'));
});

test('Matrix key actions implement increment, decrement and clear with release debounce', () => {
  const run = sandbox.tdxRecognizeAnalyze;
  const base = '使用矩阵键盘和 8 个 LED 显示计数，初始值为 03H。';
  const counter = run(base + '按 A 加 2，B 减一，F 清零，长按两秒也只能加一次。');
  assert.strictEqual(counter.recipe[0], 'SYN_KEYLED');
  assert.deepStrictEqual(Array.from(counter.gaps), []);
  assert(/CMP AL, 0AH[\s\S]*?ADD BYTE PTR LED_VAL, 02H/.test(counter.source));
  assert(/CMP AL, 0BH[\s\S]*?SUB BYTE PTR LED_VAL, 01H/.test(counter.source));
  assert(/CMP AL, 0FH[\s\S]*?MOV BYTE PTR LED_VAL, 00H/.test(counter.source));
  assert(/LED_VAL\s+DB 03H/.test(counter.source) && /JNE KL_WAIT_REL/.test(counter.source));
  const unsupported = run(base + '按 A 加一，F 清零。长按 A 自动重复加一。');
  assert(unsupported.gaps.some(gap => /长按 A 自动重复/.test(gap)));
  const conflict = run(base + '按 A 加一，A 清零。');
  assert(!conflict.source && /键位分工/.test(conflict.blockedReason));
});

test('Explicit IOY and MIR requests reconcile with code and mark missing or incompatible wiring', () => {
  const run = sandbox.tdxRecognizeAnalyze;
  const prompt = '资源固定：8255 IOY0（键盘+数码管），8254 IOY1、ADC0809 IOY2、8251 IOY3，SRAM 8000:02F0H 起，OUT0→MIR7，KK1+→MIR6。A 启动 8 次半秒采样、D 取消；采样码逐点写 SRAM 并显示，KK1 把当次已完成样点的异或校验经 8251 发出。';
  const report = run(prompt);
  const info = engine.inspectTemplate(report.recipe[0], report.source);
  assert.equal(info.chipMap['8255'].slot, 0);
  assert.equal(info.chipMap['8251'].slot, 3);
  assert(report.wires.some(row => row[1].includes('8251') && row[2] === 'IOY3'));
  for (const pattern of [/ADC0809.*IOY2.*缺少/, /OUT0 → MIR7.*缺少/, /KK1\+ → MIR6.*缺少/]) {
    assert(report.wiringConflicts.some(note => pattern.test(note)));
    assert(report.wiringNotes.some(note => pattern.test(note)));
  }
  assert(!report.gaps.some(note => /(?:空闲片选|尚未被题面指定).*IOY[0-3]/.test(note)));
  const correct = run('8254 定时，每隔 375 毫秒由 OUT0 接 MIR7 触发中断驱动 LED 灯组。每次只亮一盏，从 D7 向 D0 右移。8254 固定为 IOY2。');
  assert(correct.wires.some(row => row[2] === 'OUT0' && row[3] === 'MIR7'));
  assert(!correct.wiringConflicts);
});

test('Fixed length 8251 loopback reads back final addresses, length and outcome handling', () => {
  const run = sandbox.tdxRecognizeAnalyze;
  const result = run('128 字节由 8251 回环，4800/8N1 从 0000:3220H 到 0000:42E0H。逐字符判断数据是否一致，结束在屏幕打印 OK 或 ER。');
  const params = engine.inspectTemplate(result.recipe[0], result.source).params;
  assert.deepStrictEqual([params.baud, params.frameMode, params.serialSrcOff, params.serialDstOff, params.serialCount],
    [4800, '8N1', 0x3220, 0x42e0, 128]);
  assert(params.serialCompare && params.serialPrintOutcome);
  assert.equal(result.serialComparison.length, 7);
  assert(result.serialComparison.every(row => row.matches));
  const chinese = run('8251 用于自发自收，8E1，2400 波特。回环长度为十六字节，源区为 0000:3500H，接收区为 0000:4600H。8251 IOY2，8254 IOY3。');
  assert(chinese.source.includes('MOV CX, 16') && chinese.serialComparison.every(row => row.matches));
  const overlap = run('用 8251 回环 16 字节，从 0000:3000H 到 0000:3008H。');
  assert(overlap.gaps.some(note => /重叠.*覆盖/.test(note)));
  assert(overlap.serialComparison.some(row => row.label === '目的地址' && !row.matches));
  const terminator = run('串口异步回环 8N1，用 8251 等到 CR(0DH) 就结束，CR 不计入长度；此前最多接收 11 个字符，存到 0000:4140H。保留接收计数。');
  assert(terminator.gaps.some(note => /固定收发 10 字节.*CR 停止/.test(note)));
  const retry = run('8251 回环 10 字节，超时后重发两次，失败则停止。');
  assert(retry.gaps.some(note => /未实现.*超时重发/.test(note)));
});

test('Generalization across paraphrased prompts, keypad data completeness, UART mode bytes, and IRQ latch atomicity', () => {
  const run = sandbox.tdxRecognizeAnalyze;
  const checks = [
    ['8255 读八位开关控八位 LED：K5 作为使能门，K5=0 全灭，K5=1 时低四位取反输出到 D0~D3 其余灭。', [/TEST \w+,\s*20H/, /XOR AL,\s*0?0FH/]],
    ['拨码开关经 8255 控 LED，只有连续采样 4 次读到相同新值才刷新 LED，否则保持原灯态。', [/CMP \w+,\s*4\b/, /STABLE/]],
    ['KK1 中断使 LED 二进制计数加 1，KK2 中断减 1，范围 0～15 到端点不回绕，上电初始显示 8。', [/CMP AL,\s*15\b/, /LED_CNT DB 8\b/]],
    ['TLC7528 输出单轮三角波：从 20H 升至 E0H 再回到 20H，步进 20H，最高点不重复，结束后保持 20H。', [/ADD AL,\s*20H/, /SUB AL,\s*20H/]],
    ['8254 输入 1 MHz，通道 0 与通道 1 采用两级方式 3 级联，分频系数分别为 500×1000，OUT0 接 CLK1。', [/MOV AX,\s*500\b/, /MOV AX,\s*1000\b/, /MOV AL,\s*76H/]],
    ['用矩阵键盘录入数字，数码管最多保留最近 3 个有效数字键，左侧三位常灭，F 用来清空。', [/HIST_LEN\s+EQU\s+3/, /CMP AL,\s*0?FH/]],
    ['8254 倒计时仅允许输入 5～45 分钟，超范围按 A 拒绝启动，到零常亮保持不闪烁。', [/MIN_MINUTES\s+EQU\s+5/, /MAX_MINUTES\s+EQU\s+45/]],
    ['8254 每 0.5 秒定时刷新 LED 二进制计数，步长由 K1 控制：低电平为 +3，高电平为 +7，自由回绕。', [/9216/, /ADD AL,\s*3\b/, /ADD AL,\s*7\b/]],
    ['K0~K3 拼成十六进制数只在六位数码管 X5 显示，K6=0 灭屏，K6=1 正常显示。', [/TEST AL,\s*40H/, /X5_MASK\s+EQU\s+0?EFH/]],
    ['ADC0809 采 IN5，8251 以 9600/8N1 收到字母 S 才触发一次采样并回发两位大写十六进制 ASCII，不做自发自收。', [/CMP AL,\s*'S'/, /MOV AX,\s*12\b/]],
    ['8254 每 0.5 秒拍让 LED 二进制递增，仅当 K3=1 时才把当前灯码写进 SRAM 8000:0190H 起 10 字节，K3=0 计数不停写指针不进。', [/0190H/, /TEST AL,\s*0?08H/, /CMP AX,\s*10\b/]],
    ['8254 每 0.25 秒触发 ADC0809 采样，仅当连续两次样点绝对差达到 18H 才刷新 TLC7528，首次样点不刷新。', [/4608/, /CMP AL,\s*18H/, /PREV_SAMPLE/]]
  ];
  for (const [prompt, pats] of checks) {
    const res = run(prompt);
    assert(res.source, prompt);
    const lint = engine.lintAsm(res.source);
    assert(lint.ok && lint.warnings.length === 0, prompt);
    for (const pat of pats) assert(pat.test(res.source), prompt + ' missing ' + pat);
  }
  // 锁存双中断 CLI/STI 原子区防竞态
  const latch = run('8255 拨码默认实时控 LED。KK2 接 MIR6 触发锁存并把当时拨码异或 5AH 保存在灯上，KK1 接 MIR7 恢复实时。');
  assert(/MAIN_LOOP:\s*\n\s*CLI\s*\n\s*CMP BYTE PTR CS:FROZEN_FLAG, 0[\s\S]*?STI/.test(latch.source));
  // 8251 8E1 方式字应为 7EH
  const uart8e1 = run('8254 CH0 半秒中断，CH2 供 8251 波特率 2400/8E1。8255 读八位开关，仅当 K0=1 时把 K7..K1 右移到低七位经串口发送，K0=0 静默。');
  assert(uart8e1.source.includes('MOV AL, 7EH'));
  // 键盘合成器必备符号完整且无 SCAN_KEYS 标号重定义
  const keyBlank = run('倒计时配合 8255 PC5 上的 K5 做黑屏门控，K5=0 时整屏黑屏但倒计时照走，K5=1 恢复显示。');
  for (const sym of ['KEY_CAND', 'KEY_STREAK', 'COL_MASKS', 'ROW_BASE', 'BLANK_DISPLAY']) {
    assert(keyBlank.source.includes(sym), 'missing keypad symbol ' + sym);
  }
  assert(!/\nSCAN_KEYS:\s*\n/.test(keyBlank.source));
});

test('ADC0809 IRQ (MIR6/MIR7) + 8255 K1K0 LED control & IR4 serial note isolation', () => {
  const run = sandbox.tdxRecognizeAnalyze;
  // 综合模拟题 01：完整带背景/IR4串口声明/试卷陷阱块
  const mock01 = `综合模拟题 01
一、题目背景
某微机接口实验系统使用ADC0809进行模拟电压采集，使用8259管理中断，使用8255控制开关和LED灯。
二、硬件连接
ADC0809 IOY0，0600H
8255 PA口 0640H，连接K7～K0
8255 PB口 0642H，连接D7～D0
8255控制口 0646H
ADC0809 IN0 0～5V电压输入
ADC0809 EOC 主片8259 IR6
系统已经完成8259初始化，IR4供串口使用，不需要重新初始化8259。
三、具体实验要求
要求1：启动ADC0809进行一次转换，EOC通过IR6产生中断，中断服务程序读取转换结果保存到VALUE，置DONE=1，发送中断结束命令并用IRET返回。
要求2：根据K1K0状态控制8位LED：00所有LED熄灭00H，01显示ADC结果低4位VALUE AND 0FH，10显示ADC结果高4位VALUE AND F0H（不移位），11显示完整ADC结果VALUE。
四、需要你完成的题目
1第一问：8255初始化
五、额外的考试陷阱
假如VALUE=ABH，ABH AND F0H=A0H。`;
  const r1 = run(mock01);
  assert.strictEqual(r1.recipe[0], 'SYN_ADCIRQSWLED');
  assert.strictEqual(r1.gaps.length, 0);
  assert(!r1.detectedModules.includes(9), 'IR4 serial note must not trigger 8251 module');
  assert(!r1.detectedModules.includes(0), 'IR4 serial note must not trigger 8254 module');
  assert(r1.source.includes('IRQ6_VECTOR EQU 0EH * 4'));
  assert(r1.source.includes('AND AL, 0BFH'));
  assert(r1.source.includes('AND AL, 03H'));
  assert(r1.source.includes('AND AL, 0FH'));
  assert(r1.source.includes('AND AL, 0F0H'));
  assert(r1.source.includes('MOV VALUE, AL') && r1.source.includes('MOV DONE, 1'));
  const lint1 = engine.lintAsm(r1.source);
  assert(lint1.ok && lint1.warnings.length === 0);

  // 泛化变形：IR7 + IOY2 + IN3 + K7K6 + 重排四态动作（含按位取反）
  const variant = '使用ADC0809(IOY2)采样IN3电压，EOC接主片8259的IR7（保留系统串口IR4不屏蔽），中断里保存VALUE并置DONE=1；8255接IOY1，PA接K7~K0，PB接D7~D0，根据K7K6控制LED：00显示完整8位，01显示高4位并保留原位，10按位取反，11所有LED全灭。';
  const r2 = run(variant);
  assert.strictEqual(r2.recipe[0], 'SYN_ADCIRQSWLED');
  assert.strictEqual(r2.gaps.length, 0);
  assert(r2.source.includes('ADC_PORT    EQU 0680H'));
  assert(r2.source.includes('IRQ7_VECTOR EQU 0FH * 4'));
  assert(r2.source.includes('AND AL, 07FH'));
  assert(r2.source.includes('MOV CL, 6') && r2.source.includes('SHR AL, CL'));
  assert(r2.source.includes('NOT AL'));
  const lint2 = engine.lintAsm(r2.source);
  assert(lint2.ok && lint2.warnings.length === 0);
});

test('Universal 4-stage pipeline assembler & zero-hallucination multi-chip smart scaffold', () => {
  const run = sandbox.tdxRecognizeAnalyze;
  // 1. 全新未写过专属 mode 的任意组合 -> SYN_UNIVPIPE 完整拼装
  const cases = [
    ['每次按下单脉冲按键KK1+(接主片8259 MIR6，保留系统串口IR4)，启动ADC0809(IOY0)采集IN1电压，并将原始采样结果同时送到TLC7528 DAC(IOY2)和8255(IOY1) PB口LED显示。',
      [/IRQ6_VECTOR EQU 0EH \* 4/, /AND AL, 0BFH/, /DAC_PORT/, /PORT_B/]],
    ['8254 CH0每0.25秒经MIR7中断读取8255 PA口8位拨码开关，按位取反后经8251串口以4800波特率、8E1格式发送原始字节。',
      [/MOV AX, 24\b/, /MOV AL, 7EH/, /NOT AL/, /IRQ7_VECTOR/]],
    ['通过8255 PC0查询ADC0809的EOC标志采集IN0电压，将采样结果高低半字节交换后，同时送到8255 PB口LED显示并连续写入外扩SRAM 8000:0200H起的16个字节。',
      [/MOV AL, 99H/, /ROR AL, CL/, /SRAM_BASE\s+EQU 0200H/]],
    ['8251串口按9600波特率、8N1接收上位机发来的字节，将收到的字节异或55H后，同时输出到TLC7528 DAC和8255 PB口8位LED灯。',
      [/TEST AL, 02H/, /XOR AL, 55H/, /DAC_PORT/, /PORT_B/]],
    ['使用8254每1秒产生MIR7中断，从外扩SRAM 8000:0100H依次读取10个字节，经8251串口(9600/8N1)转成两位大写十六进制ASCII加回车CR发送给上位机。',
      [/SRAM_BASE\s+EQU 0100H/, /NIB_TO_HEX/, /MOV AL, 0DH/]]
  ];
  for (const [q, pats] of cases) {
    const r = run(q);
    assert.strictEqual(r.recipe[0], 'SYN_UNIVPIPE', q);
    assert.strictEqual(r.gaps.length, 0, q);
    const lint = engine.lintAsm(r.source);
    assert(lint.ok && lint.warnings.length === 0, q);
    for (const p of pats) assert(p.test(r.source), q + ' missing ' + p);
  }
  // 2. 复杂多算法怪题 -> 诚实触发无幻觉多芯片可编译骨架 SYN_SCAFFOLD（全芯片无遗漏、0 语法错误、保留分步保底提示）
  const complex = run('8254每0.5秒经MIR6触发中断，连续采集5次ADC0809(IOY0) IN2数据做冒泡排序后取中值滤波，把滤波结果存入外扩SRAM 8000:0400H，同时若连续3次递增则在8255(IOY1) PB口点亮LED。');
  assert.strictEqual(complex.recipe[0], 'SYN_SCAFFOLD');
  assert(complex.approximate === true);
  assert(complex.gaps.some(g => g.includes('考场分步保底策略')));
  assert(complex.source.includes('ADC_PORT    EQU 0600H') && complex.source.includes('PORT_A      EQU 0640H') && complex.source.includes('SRAM_BASE   EQU 0400H'));
  const lintC = engine.lintAsm(complex.source);
  assert(lintC.ok && lintC.warnings.length === 0);
});

test('Ordered byte operations and independent DAC and LED values', () => {
  const prefix = '8251串口按9600波特率、8N1接收上位机发来的字节，';
  const suffix = '，同时输出到TLC7528 DAC和8255 PB口8位LED灯。';
  // 只解释串口读入与回到主循环之间的指令。未识别的指令必须使测试失败。
  function outputFor(source, input) {
    const body = source.split('MOV VALUE, AL')[1].split('JMP MAIN_LOOP')[0];
    const lines = body.split('\n').map(line => line.split(';')[0].trim()).filter(Boolean);
    const values = { VALUE: input };
    const ports = {};
    let al = input, cl, dx, comparison;
    function operand(arg) {
      if (Object.prototype.hasOwnProperty.call(values, arg)) return values[arg];
      assert(/^(?:[0-9A-F]+H|\d+)$/.test(arg), arg);
      return /H$/.test(arg) ? parseInt(arg, 16) : Number(arg);
    }
    for (let pc = 0; pc < lines.length; pc++) {
      const [op, dest, arg] = lines[pc].split(/[ ,]+/);
      if (op.endsWith(':')) continue;
      if (op === 'MOV' && dest === 'DX') dx = arg;
      else if (op === 'MOV' && dest === 'AL') al = operand(arg);
      else if (op === 'MOV' && dest === 'CL') cl = operand(arg);
      else if (op === 'MOV' && arg === 'AL') values[dest] = al;
      else if (op === 'OUT') ports[dx] = al;
      else if (op === 'NOT') al ^= 255;
      else if (op === 'AND') al &= operand(arg);
      else if (op === 'OR') al |= operand(arg);
      else if (op === 'XOR') al ^= operand(arg);
      else if (op === 'ADD') al = (al + operand(arg)) & 255;
      else if (op === 'SUB') al = (al - operand(arg)) & 255;
      else if (op === 'SHR') al >>= cl;
      else if (op === 'CMP') comparison = al - operand(arg);
      else if (op === 'JBE' || op === 'JAE') {
        const target = lines.indexOf(dest + ':');
        assert(target > pc);
        if (op === 'JBE' ? comparison <= 0 : comparison >= 0) pc = target;
      } else assert.fail(lines[pc]);
    }
    return [ports.PORT_B, ports.DAC_PORT];
  }
  const shared = [
    ['异或55H', x => x ^ 85],
    ['先异或55H再按位与0FH', x => (x ^ 85) & 15],
    ['先按位与0FH再异或55H', x => (x & 15) ^ 85],
    ['先按位或0x21，然后逻辑右移2位，再减去3', x => (((x | 33) >> 2) - 3) & 255],
    ['先加上7，再按位与213，再异或0x31', x => ((x + 7) & 213) ^ 49],
    ['先按位与0xA7，再保留最低三位', x => x & 167 & 7],
    ['先将低四位清零，然后异或0xB1', x => (x & 240) ^ 177],
    ['先取反，结果上限为123', x => Math.min(255 - x, 123)]
  ];
  const cases = shared.map(([phrase, fn]) => [phrase + suffix, fn, fn]);
  cases.push(['把原始字节送到TLC7528 DAC，并把按位取反后的字节送到8255 PB口8位LED灯', x => 255 - x, x => x]);
  cases.push(['把原始字节送到8255 PB口8位LED灯，并把按位取反后的字节送到TLC7528 DAC', x => x, x => 255 - x]);
  for (const [question, led, dac] of cases) {
    const result = sandbox.tdxRecognizeAnalyze(prefix + question);
    assert.strictEqual(result.gaps.length, 0, question);
    for (let x = 0; x < 256; x++) {
      assert.deepStrictEqual(outputFor(result.source, x), [led(x), dac(x)], question + ' input=' + x);
    }
  }
  const partial = sandbox.tdxRecognizeAnalyze(prefix + '仅在与上一次不同才输出' + suffix);
  assert(partial.approximate && partial.gaps.some(gap => gap.includes('上一次')));
});

test('Universal pipeline v2: volt/hex-volt seg, 4x4 keypad input, ROL/ROR/SWAP/NEG/bitops, dual-IRQ scaffold & honest safety net', () => {
  const run = sandbox.tdxRecognizeAnalyze;
  // 1. 数码管 X.XX V 与 HEX+X.XX V 跨模块联动
  const rVolt = run('ADC0809(IOY0)采样IN2电压，EOC接主片8259 IR6（系统已完成8259初始化，IR4供串口使用）。8255(IOY1)驱动六位数码管显示X.XX V电压值，同时将采样结果写入外扩SRAM 8000:0220H起的12个字节。');
  assert.strictEqual(rVolt.recipe[0], 'SYN_UNIVPIPE');
  assert.strictEqual(rVolt.gaps.length, 0);
  assert(/IRQ6_VECTOR/.test(rVolt.source) && /OR  AL, 80H/.test(rVolt.source) && /SRAM_BASE\s+EQU 0220H/.test(rVolt.source));

  // 2. 4x4 矩阵键盘作为通用输入源（驱动 DAC / 串口 / SRAM）
  const rKeyDac = run('通过8255连接4x4矩阵键盘，把按下的键值先逻辑左移4位再按位或0FH后送到TLC7528 DAC输出16档阶梯电压。');
  assert.strictEqual(rKeyDac.recipe[0], 'SYN_UNIVPIPE');
  assert.strictEqual(rKeyDac.gaps.length, 0);
  assert(/GET_KEY_EVENT/.test(rKeyDac.source) && /SHL AL, CL/.test(rKeyDac.source) && /OR AL, 0FH/.test(rKeyDac.source));

  const rKeyUart = run('读取4x4矩阵键盘键值，经8251串口按4800波特率、8E1格式转成两位大写十六进制ASCII加回车CR发送给上位机。');
  assert.strictEqual(rKeyUart.recipe[0], 'SYN_UNIVPIPE');
  assert.strictEqual(rKeyUart.gaps.length, 0);
  assert(/GET_KEY_EVENT/.test(rKeyUart.source) && /MOV AX, 24\b/.test(rKeyUart.source) && /MOV AL, 7EH/.test(rKeyUart.source) && /NIB_TO_HEX/.test(rKeyUart.source));

  // 3. 数据位 D3 清零不误检为 LED，且 ROL/ROR/NEG/置位清零/低电压阈值完整合成
  const rBit = run('通过8255 PC0查询ADC0809(IOY0)的EOC标志读取IN3，先循环右移3位，再将D3清零，再异或5AH后送到TLC7528 DAC(IOY2)。');
  assert.strictEqual(rBit.recipe[0], 'SYN_UNIVPIPE');
  assert.strictEqual(rBit.gaps.length, 0);
  assert(!rBit.modules.includes(3), 'D3 bit-clear must not trigger LED module');
  assert(/ROR AL, CL/.test(rBit.source) && /AND AL, 0F7H/.test(rBit.source) && /XOR AL, 5AH/.test(rBit.source));

  const rLowV = run('用8255 PC0查询ADC0809(IOY0)的EOC标志采样IN0，当电压低于1.5V时8255 PB口点亮D5报警灯，否则LED全灭。');
  assert.strictEqual(rLowV.recipe[0], 'SYN_UNIVPIPE');
  assert.strictEqual(rLowV.gaps.length, 0);
  assert(/JBE THR_HIT/.test(rLowV.source) && /MOV AL, 20H/.test(rLowV.source));

  // 4. 双中断无幻觉骨架 & 诚实安全网（绝不静默吞乘法要求）
  const rDual = run('8254每0.5秒经OUT0接MIR7触发ADC0809(IOY0)采样IN0并做5点滑动平均存入SRAM 8000:0300H，同时按KK1+接MIR6中断将SRAM中最大值输出到8255(IOY1) PB口LED。');
  assert.strictEqual(rDual.recipe[0], 'SYN_SCAFFOLD');
  assert(rDual.approximate === true && /IRQ6_VECTOR/.test(rDual.source) && /IRQ7_VECTOR/.test(rDual.source) && /AND AL, 03FH/.test(rDual.source));
  assert(engine.lintAsm(rDual.source).ok);

  const rMul = run('ADC0809经EOC接MIR7采样IN0，只把采样值乘以3后输出到8255 PB口LED。');
  assert(rMul.approximate === true && rMul.gaps.some(g => g.includes('乘法')));
});

test('ADC byte comparisons select the correct lamp for each possible sample', () => {
  const flags = {
    JA: (x, t) => x > t, JAE: (x, t) => x >= t, JB: (x, t) => x < t,
    JBE: (x, t) => x <= t, JE: (x, t) => x === t, JNE: (x, t) => x !== t
  };
  const cases = [
    ['大于', '73H', 115, 'JA'], ['不低于', '73H', 115, 'JAE'],
    ['小于', '73H', 115, 'JB'], ['至多', '0xAB', 171, 'JBE'],
    ['等于', '19', 19, 'JE'], ['!=', '0', 0, 'JNE'], ['至少', '255', 255, 'JAE']
  ];
  for (const [word, literal, threshold, expected] of cases) {
    const q = '用8255 PC0查询ADC0809(IOY0)的EOC采样IN2，采样码' + word + literal +
      '时点亮D7，其余情况点亮D2，通过8255 PB口LED显示。';
    const r = sandbox.tdxRecognizeAnalyze(q);
    const branch = /CMP AL, ([0-9A-F]+)H\s+(J[A-Z]+) THR_HIT\s+MOV AL, ([0-9A-F]+)H\s+JMP AFTER_TRANSFORM\s+THR_HIT:\s+MOV AL, ([0-9A-F]+)H/.exec(r.source);
    assert(branch && !r.gaps.length, q);
    for (let x = 0; x < 256; x++) {
      const hit = flags[branch[2]](x, parseInt(branch[1], 16));
      assert.strictEqual(parseInt(hit ? branch[4] : branch[3], 16), flags[expected](x, threshold) ? 128 : 4, q);
    }
  }
});

test('Partial demonstrations and independent cascade divisors', () => {
  for (const [clock, mid, end] of [[240000, 4000, 200], [480000, 6000, 125]]) {
    const q = '8254 方式3，OUT0接CLK1。OUT1输出' + end + ' Hz，CLK0输入' + clock + ' Hz，OUT0输出' + mid + ' Hz。';
    const r = sandbox.tdxRecognizeAnalyze(q);
    assert(r.source.includes('DIV_CH0 EQU ' + clock / mid) && r.source.includes('DIV_CH1 EQU ' + mid / end));
    assert(r.wires.some(w => w[2] === clock + ' Hz' && w[3] === 'CLK0'));
  }
  const r = sandbox.tdxRecognizeAnalyze('ADC0809 按 IN2 到 IN5 的顺序采样，在 SRAM 依次保存各通道读数和最小值。');
  assert(r.approximate && r.gaps.some(g => g.includes('固定 ADC 通道')));
  const demo = sandbox.tdxRecognizeAnalyze('ADC0809 八通道最大值定位。按 IN0 到 IN7 的顺序各转换一次，每次转换完成后读取结果。在 SRAM 依次保存 8 个原始转换码、最大码所在通道号和最大码。若多个通道并列，记录编号最小的通道。');
  assert(demo.partialDemo && demo.gaps.some(g => g.includes('极值')));
});

test('SRAM conditional writes respect range, bit polarity and separate count location', () => {
  for (const [bit, match, n] of [[0, 0, 1], [3, 1, 19], [7, 0, 255]]) {
    const q = '从 SRAM 8000:0120H 开始，遍历 ' + n + ' 个字节，将第' + bit +
      '位为' + match + '的字节改为A5H，把命中数存入第' + (n + 3) + '个字节。';
    const r = sandbox.tdxRecognizeAnalyze(q);
    assert.strictEqual(r.recipe[0], 'SYN_SRAMFILTER');
    assert(r.source.includes('MOV CX, ' + n) && r.source.includes('MOV SI, 0120H'));
    assert(r.source.includes('TEST BYTE PTR [SI], ' + engine.formatAsmHex(1 << bit, 2)));
    assert(r.source.includes((match ? 'JZ' : 'JNZ') + ' NEXT_BYTE'));
    assert(r.source.includes('MOV DI, ' + engine.formatAsmHex(0x120 + n + 2, 4)));
    assert(r.wires.length >= 35 && !r.gaps.length);
    for (const extra of ['另将原值倒序保存。', '只修改第一次命中。']) {
      const partial = sandbox.tdxRecognizeAnalyze(q + extra);
      assert.notStrictEqual(partial.recipe[0], 'SYN_SRAMFILTER');
      assert(partial.approximate || partial.gaps.length);
    }
  }
});

test('Stateful 8255 edge counters generalize across pins, edge directions, BCD/binary and triggers', () => {
  const rRise = sandbox.tdxRecognizeAnalyze('8255 PA 接 8 位开关，PB 接 8 位 LED。每收到一次采样命令，读取一次 PA，只累计 PA0 从 0 变为 1 的次数，并以二进制显示在 PB。首次采样只记录初始状态。');
  assert.strictEqual(rRise.recipe[0], 'SYN_EDGECOUNT');
  assert.strictEqual(rRise.gaps.length, 0);
  assert(rRise.source.includes('BIT_MASK EQU 01H') && rRise.source.includes('CMP INITED, 0'));
  assert(engine.lintAsm(rRise.source).ok);

  const rFallBcd = sandbox.tdxRecognizeAnalyze('8255 PC 接开关，PB 接 LED，每按一次 KK2+ 经 MIR6 触发采样，只累计 PC5 下降沿次数，以 BCD 码显示在 PB。');
  assert.strictEqual(rFallBcd.recipe[0], 'SYN_EDGECOUNT');
  assert.strictEqual(rFallBcd.gaps.length, 0);
  assert(rFallBcd.source.includes('BIT_MASK EQU 20H') && rFallBcd.source.includes('DAA') && rFallBcd.source.includes('AND AL, 0BFH'));
  assert(engine.lintAsm(rFallBcd.source).ok);

  const rBoth = sandbox.tdxRecognizeAnalyze('8255 PA 接开关，PB 接 LED。每收到一次采样命令读取 PA，累计 PA3 双边沿跳变次数并以二进制输出到 PB。');
  assert.strictEqual(rBoth.recipe[0], 'SYN_EDGECOUNT');
  assert(rBoth.source.includes('BIT_MASK EQU 08H') && rBoth.source.includes('XOR BL, AL'));

  const rReject = sandbox.tdxRecognizeAnalyze('8255 PA 接开关，PB 接 LED。读取 PA 同时累计 PA0 和 PA1 上升沿次数并显示在 PB。');
  assert.notStrictEqual(rReject.recipe[0], 'SYN_EDGECOUNT');
  assert(rReject.approximate || rReject.gaps.length > 0);
});

test('SRAM block operations (compare-replace, min/max tie-breaking, checksum, copy/reverse) and residual guard', () => {
  const rCmp = sandbox.tdxRecognizeAnalyze('从 SRAM 8000:0240H 开始，检查连续 8 个字节，将大于 80H 的字节替换为 55H，把替换次数写入 8000:0250H。');
  assert.strictEqual(rCmp.recipe[0], 'SYN_SRAMCMP');
  assert.strictEqual(rCmp.gaps.length, 0);
  assert(rCmp.source.includes('CMP AL, 80H') && rCmp.source.includes('JBE NEXT_BYTE') && rCmp.source.includes('MOV DI, 0250H'));

  const rMax = sandbox.tdxRecognizeAnalyze('从 SRAM 8000:0300H 扫描连续 6 个字节，找出最大值，把最大值写入第 7 个字节，所在索引写入第 8 个字节，并列时取编号最小。');
  assert.strictEqual(rMax.recipe[0], 'SYN_SRAMEXT');
  assert(rMax.source.includes('JBE NEXT_MM') && rMax.source.includes('MOV DI, 0306H') && rMax.source.includes('MOV DI, 0307H'));

  const rMinLast = sandbox.tdxRecognizeAnalyze('从 SRAM 8000:0300H 扫描连续 6 个字节，找出最小值，把最小值写入 8000:0310H，所在索引写入 8000:0311H，并列时取最后出现。');
  assert.strictEqual(rMinLast.recipe[0], 'SYN_SRAMEXT');
  assert(rMinLast.source.includes('JA NEXT_MM'));

  const rXor = sandbox.tdxRecognizeAnalyze('计算 SRAM 8000:0120H 起连续 4 个字节的异或校验和，写入第 5 个字节。');
  assert.strictEqual(rXor.recipe[0], 'SYN_SRAMCHK');
  assert(rXor.source.includes('XOR AL, [SI]') && rXor.source.includes('MOV DI, 0124H'));

  const rSum16 = sandbox.tdxRecognizeAnalyze('计算 SRAM 8000:0140H 起连续 3 个字节的 16 位累加和，存入 8000:0150H。');
  assert.strictEqual(rSum16.recipe[0], 'SYN_SRAMCHK');
  assert(rSum16.source.includes('ADD BX, AX') && rSum16.source.includes('MOV [DI], BX'));

  const rRev = sandbox.tdxRecognizeAnalyze('将 SRAM 8000:0100H 起连续 4 个字节倒序按位取反复制到 8000:0200H。');
  assert.strictEqual(rRev.recipe[0], 'SYN_SRAMCPY');
  assert(rRev.source.includes('NOT AL') && rRev.source.includes('DEC SI'));

  const rExtra = sandbox.tdxRecognizeAnalyze('从 SRAM 8000:0240H 开始，检查连续 8 个字节，将大于 80H 的字节替换为 55H，把替换次数写入 8000:0250H，另将原值倒序保存。');
  assert.notStrictEqual(rExtra.recipe[0], 'SYN_SRAMCMP');
  assert(rExtra.approximate || rExtra.gaps.length > 0);
});

test('Hardware boundary honesty (unexposed master IRs, single-OUTA TLC7528), dual-IRQ SRAM log, UART 2-byte frames & PIT auto-factoring', () => {
  const rLog67 = sandbox.tdxRecognizeAnalyze('8259A 双中断日志记录。开放 MIR6 和 MIR7，各中断服务程序在 SRAM 8000:0400H 日志末尾追加自己的 IR 编号，并在返回前发送普通 EOI。');
  assert.strictEqual(rLog67.recipe[0], 'SYN_IRQLOG');
  assert.strictEqual(rLog67.approximate, false);
  assert.strictEqual(rLog67.gaps.length, 0);
  assert(rLog67.source.includes('AND AL, 3FH') && rLog67.source.includes('MOV AL, 20H'));

  const rLog13 = sandbox.tdxRecognizeAnalyze('8259A 双中断优先级记录。设置边沿触发、固定优先级，IR0 最高，只开放 IR1 和 IR3。各中断服务程序在 SRAM 日志末尾追加自己的 IR 编号，并在返回前发送普通 EOI。');
  assert.strictEqual(rLog13.recipe[0], 'SYN_IRQLOG');
  assert.strictEqual(rLog13.approximate, true);
  assert(rLog13.gaps.some(g => g.includes('未引出主片 IR1、IR3')));
  assert(rLog13.partialDemo);

  const rFrameOk = sandbox.tdxRecognizeAnalyze('8251 串口采用 9600 波特率、8N1 接收双字节命令。首字节 41H 输出到 8255 PB 口 LED，42H 输出到 TLC7528 DAC，第二字节为输出码。成功后回传 06H，其他首字节也消耗一整个双字节命令并回传 15H，保持原输出。初始码均为 00H。');
  assert.strictEqual(rFrameOk.recipe[0], 'SYN_UARTFRAME');
  assert.strictEqual(rFrameOk.approximate, false);
  assert.strictEqual(rFrameOk.gaps.length, 0);
  assert(rFrameOk.source.includes('CMP AL, 41H') && rFrameOk.source.includes('CMP AL, 42H') && rFrameOk.source.includes('MOV AL, 06H') && rFrameOk.source.includes('MOV AL, 15H'));

  const rFrameDualDac = sandbox.tdxRecognizeAnalyze('8251 串口控制 TLC7528 双通道输出。串口使用 8 位数据、无校验、1 位停止位，与终端使用相同波特率。每条命令为两个原始字节。首字节 41H 选择 DAC A，42H 选择 DAC B，第二字节为输出码。成功后回传 06H。其他首字节也消耗一整个双字节命令，回传 15H，保持两路输出。两路初始码均为 00H。');
  assert.strictEqual(rFrameDualDac.recipe[0], 'SYN_UARTFRAME');
  assert.strictEqual(rFrameDualDac.approximate, true);
  assert(rFrameDualDac.gaps.some(g => g.includes('OUTA')));
  assert(rFrameDualDac.source.includes('MOV AL, 15H') && rFrameDualDac.partialDemo);

  const rPitAuto = sandbox.tdxRecognizeAnalyze('8254 双通道级联分频。CLK0 输入 100 kHz，OUT0 接 CLK1，通道 0 使用方式 2，通道 1 使用方式 3，使 OUT1 输出 10 Hz 方波。');
  assert.strictEqual(rPitAuto.recipe[0], 'SYN_PITCASCADE');
  assert.strictEqual(rPitAuto.gaps.length, 0);
  assert(rPitAuto.source.includes('MOV AL, 34H') && rPitAuto.source.includes('MOV AL, 76H'));
  const d0 = Number(/DIV_CH0 EQU (\d+)/.exec(rPitAuto.source)[1]);
  const d1 = Number(/DIV_CH1 EQU (\d+)/.exec(rPitAuto.source)[1]);
  assert.strictEqual(d0 * d1, 10000);

  const rSwHex = sandbox.tdxRecognizeAnalyze('8255 PA 接 8 位拨码开关，PB 接 8 位 LED。当开关值不低于 0A0H 时输出 0F0H，否则输出 0FH。');
  assert.strictEqual(rSwHex.recipe[0], 'SYN_UNIVPIPE');
  assert.strictEqual(rSwHex.gaps.length, 0);
  assert(rSwHex.source.includes('CMP AL, 0A0H') && rSwHex.source.includes('JAE THR_HIT'));
});

test('Canonical domain normalization and reverse code-vs-prompt semantic audit prevent silent errors', () => {
  const b1 = sandbox.tdxRecognizeAnalyze('用8255把K2开关接在PA2上，LED接PB，每当开关从低电平拨到高电平时计数加1并亮在灯上，刚开机那次不算。');
  assert.strictEqual(b1.recipe[0], 'SYN_EDGECOUNT');
  assert.strictEqual(b1.gaps.length, 0);
  assert(b1.source.includes('BIT_MASK EQU 04H'));

  const b2 = sandbox.tdxRecognizeAnalyze('外扩内存8000:0500H后面放着12个无符号数，把所有等于0的单元改成0FFH，统计改了多少个放进8000:0510H。');
  assert.strictEqual(b2.recipe[0], 'SYN_SRAMCMP');
  assert.strictEqual(b2.gaps.length, 0);
  assert(b2.source.includes('MOV SI, 0500H') && b2.source.includes('MOV DI, 0510H'));

  const b3 = sandbox.tdxRecognizeAnalyze('上位机用19200波特率8E1给8251发数据，先取低四位再循环左移4位，送到8255的PB口点亮LED。');
  assert.strictEqual(b3.recipe[0], 'SYN_UNIVPIPE');
  assert.strictEqual(b3.gaps.length, 0);
  assert(b3.source.includes('MOV AL, 7EH') && b3.source.includes('AND AL, 0FH') && b3.source.includes('ROL AL, CL'));

  const b8 = sandbox.tdxRecognizeAnalyze('8251串口9600 8N1收两字节指令：第一个字节是01H就把第二个字节送LED，第一个字节是02H就送DAC，合法回复55H，不认识的指令也要把第二字节读掉并回复0AAH。');
  assert.strictEqual(b8.recipe[0], 'SYN_UARTFRAME');
  assert.strictEqual(b8.gaps.length, 0);
  assert(b8.source.includes('MOV AL, 55H') && b8.source.includes('MOV AL, 0AAH'));

  const c7 = sandbox.tdxRecognizeAnalyze('8251串口9600 8N1收两字节命令：第1字节为31H时把第2字节写入SRAM 8000:0300H，第1字节为32H时把第2字节输出到LED，有效回复06H，未知指令也读完两字节回复15H。');
  assert.strictEqual(c7.recipe[0], 'SYN_UARTFRAME');
  assert(c7.source.includes('MOV AL, 06H') && c7.source.includes('MOV AL, 15H'));

  // 反向代码语义审计：真正未实现的排序/未知复杂算法绝不允许 approx=false 且 gaps=[]
  const rSort = sandbox.tdxRecognizeAnalyze('对外部SRAM 8000:0100H开始的10个无符号字节按从小到大冒泡排序。');
  assert.strictEqual(rSort.approximate, true);
  assert(rSort.gaps.some(g => g.includes('直接覆盖 SRAM')) && rSort.gaps.some(g => g.includes('排序')));

  const rMedian = sandbox.tdxRecognizeAnalyze('ADC0809采集IN4，对最近5次读数做中值滤波后输出到TLC7528。');
  assert.strictEqual(rMedian.approximate, true);
  assert(rMedian.gaps.length > 0);
});

test('Live-phenomenon exam scoring: live scaffold (Seg/LED/Screen/UART) + hysteresis, scaled alarm, mode toggle, UART step & key-pair byte', () => {
  const rScaled = sandbox.tdxRecognizeAnalyze('ADC0809采样IN0的0~5V电压对应0~100摄氏度，当温度高于60度时点亮D7报警，否则熄灭。');
  assert.strictEqual(rScaled.recipe[0], 'SYN_UNIVPIPE');
  assert.strictEqual(rScaled.gaps.length, 0);
  assert(rScaled.source.includes('CMP AL, 99H') && rScaled.source.includes('JA THR_HIT'));

  const rHyst = sandbox.tdxRecognizeAnalyze('ADC0809采集IN0，当采样值大于0C0H时点亮D7，只有降到040H以下时才熄灭D7，其余区间保持原状。');
  assert.strictEqual(rHyst.recipe[0], 'SYN_HYSTERESIS');
  assert.strictEqual(rHyst.gaps.length, 0);
  assert(rHyst.source.includes('HI_THR   EQU 0C0H') && rHyst.source.includes('LO_THR   EQU 40H') && rHyst.source.includes('ALARM_STATE'));

  const rTog = sandbox.tdxRecognizeAnalyze('8255 PA接拨码开关，PB接LED，按一下KK1(MIR7)在原码显示和取反显示两种模式之间来回切换。');
  assert.strictEqual(rTog.recipe[0], 'SYN_MODETOGGLE');
  assert.strictEqual(rTog.gaps.length, 0);
  assert(rTog.source.includes('XOR MODE_FLAG, 1'));

  const rStep = sandbox.tdxRecognizeAnalyze('8251串口9600 8N1接收PC发来的ASCII字符，收到U时TLC7528输出加10H，收到D时减10H，初始为80H。');
  assert.strictEqual(rStep.recipe[0], 'SYN_UARTSTEP');
  assert.strictEqual(rStep.gaps.length, 0);
  assert(rStep.source.includes('CUR_OUT DB 80H') && rStep.source.includes('ADD AL, 10H') && rStep.source.includes('SUB AL, 10H'));

  const rKeyB = sandbox.tdxRecognizeAnalyze('4x4矩阵键盘连续输入两位十六进制数(先高4位后低4位)，拼成一个字节后输出到8255 PB口LED。');
  assert.strictEqual(rKeyB.recipe[0], 'SYN_KEYBYTE');
  assert.strictEqual(rKeyB.gaps.length, 0);
  assert(rKeyB.source.includes('SHL AL, CL') && rKeyB.source.includes('OR  AL, HIGH_NIB'));

  const rPitAllOn = sandbox.tdxRecognizeAnalyze('用8254通道0工作在方式0计数外部单脉冲KK1的输入个数，计满10次通过OUT0接MIR7中断在LED上全亮。');
  assert.strictEqual(rPitAllOn.recipe[0], 'E06B1');
  assert.strictEqual(rPitAllOn.gaps.length, 0);
  assert(rPitAllOn.source.includes('MOV AL, 0FFH'));

  // 活现象保底骨架：多芯片复杂未知算法必须点亮数码管/LED、输出屏幕字与可读串口 HEX 并带 partialDemo
  const rLiveSeg = sandbox.tdxRecognizeAnalyze('8254每0.5秒中断采样ADC0809 IN0做5点滑动平均后在六位数码管显示电压，同时在PC屏幕打印并存入SRAM 8000:0200H。');
  assert.strictEqual(rLiveSeg.recipe[0], 'SYN_SCAFFOLD');
  assert.strictEqual(rLiveSeg.approximate, true);
  assert(rLiveSeg.source.includes('CALL REFRESH_SEG') && rLiveSeg.source.includes('CALL PRINT_HEX'));
  assert(rLiveSeg.partialDemo && rLiveSeg.partialDemo.includes('6 位数码管') && rLiveSeg.partialDemo.includes('屏幕'));

  const rLiveLed = sandbox.tdxRecognizeAnalyze('8254每0.5秒产生MIR7中断驱动ADC0809做中值滤波后更新8255 PB口LED，并把排序后的结果经8251串口发给PC。');
  assert.strictEqual(rLiveLed.recipe[0], 'SYN_SCAFFOLD');
  assert.strictEqual(rLiveLed.approximate, true);
  assert(rLiveLed.source.includes('MOV AL, 01H') && rLiveLed.source.includes('CALL UART_TX_HEX'));
  assert(rLiveLed.partialDemo && rLiveLed.partialDemo.includes('LED') && rLiveLed.partialDemo.includes('串口'));
});

test('LED & display closing pack: seg+LED PC coexistence, PC keyboard input, seg countdown timer, speed flow, key+screen & auditor', () => {
  // 1. 串口接收 -> 数码管 + LED(PC0..PC7) 共存无冲突
  const rUartSegLed = sandbox.tdxRecognizeAnalyze('PC通过8251串口发送一个字节数据，单片机收到后在6位数码管上显示该数据的两位十六进制数，并点亮对应LED。');
  assert.strictEqual(rUartSegLed.recipe[0], 'SYN_UNIVPIPE');
  assert.strictEqual(rUartSegLed.gaps.length, 0);
  assert(rUartSegLed.source.includes('MOV DX, PORT_C') && rUartSegLed.source.includes('CALL REFRESH_SEG') && rUartSegLed.source.includes('TEST AL, 02H'));

  // 2. PC 键盘输入 -> LED（支持自定义退出键 Q）
  const rPcKey = sandbox.tdxRecognizeAnalyze('从PC键盘输入0~9数字，在8255的LED上显示对应二进制，按Q退出。');
  assert.strictEqual(rPcKey.recipe[0], 'SYN_UNIVPIPE');
  assert.strictEqual(rPcKey.gaps.length, 0);
  assert(rPcKey.source.includes("CMP AL, 'Q'") && rPcKey.source.includes('SUB AL, 30H'));

  // 3. 通用 6 位数码管定时倒计时 + 到零 LED 报警 + 正计时 KK1 清零
  const rDown = sandbox.tdxRecognizeAnalyze('在6位数码管上实现一个60秒倒计时器，每隔1秒减1，减到00时LED全亮报警。');
  assert.strictEqual(rDown.recipe[0], 'SYN_SEGTIMER');
  assert.strictEqual(rDown.gaps.length, 0);
  assert(rDown.source.includes('START_VAL   EQU 60') && rDown.source.includes('ALARM_MASK  EQU 0FFH') && rDown.source.includes('MOV DX, PORT_C'));

  const rUp = sandbox.tdxRecognizeAnalyze('用6位数码管做一个00~99的秒表计数器，每秒自动加1，按KK1清零。');
  assert.strictEqual(rUp.recipe[0], 'SYN_SEGTIMER');
  assert.strictEqual(rUp.gaps.length, 0);
  assert(rUp.source.includes('END_VAL     EQU 99') && rUp.source.includes('ISR_RST:'));

  // 4. 开关控速流水灯 / 矩阵键盘同步打印屏幕 / 学号后6位静态定制 / 定时整体翻转闪烁
  const rSpd = sandbox.tdxRecognizeAnalyze('8255 PB接8个LED做跑马灯，用K0控制速度，K0=0慢速闪烁，K0=1快速闪烁。');
  assert.strictEqual(rSpd.recipe[0], 'SYN_SWFLOW');
  assert.strictEqual(rSpd.gaps.length, 0);
  assert(rSpd.source.includes('FAST_TICKS') && rSpd.source.includes('SLOW_TICKS'));

  const rKeyScr = sandbox.tdxRecognizeAnalyze('扫描4x4小键盘，按0~F键时用8255的8个LED显示按键值对应的二进制，同时在屏幕上显示键值。');
  assert.strictEqual(rKeyScr.recipe[0], 'SYN_KEYLED');
  assert.strictEqual(rKeyScr.gaps.length, 0);
  assert(rKeyScr.source.includes('CALL PRINT_KEY_HEX'));

  const rStuId = sandbox.tdxRecognizeAnalyze('在6位数码管上稳定显示学号后6位230418。');
  assert.strictEqual(rStuId.recipe[0], 'E08B2');
  assert.strictEqual(rStuId.gaps.length, 0);
  assert(rStuId.source.includes('230418'));

  const rBlink = sandbox.tdxRecognizeAnalyze('用8254定时产生1Hz方波信号驱动8259中断，每次中断让8255 PB口8个LED交替翻转闪烁。');
  assert.strictEqual(rBlink.recipe[0], 'V06LED2S');
  assert.strictEqual(rBlink.gaps.length, 0);
  assert(rBlink.title.includes('整体闪烁'));

  // 5. 反审拦截数码管双模式切换静音误判 & 骨架双输出共存
  const rModeAudit = sandbox.tdxRecognizeAnalyze('ADC0809采集电压并在6位数码管显示，按KK1切换显示模式：模式0显示十六进制原值，模式1显示0.00~5.00V电压。');
  assert.strictEqual(rModeAudit.approximate, true);
  assert(rModeAudit.gaps.some(g => g.includes('模式状态翻转')));
});

console.log('\n-----------------------------------------');
console.log('Tests passed:', passed, '| Exit code:', process.exitCode || 0);
