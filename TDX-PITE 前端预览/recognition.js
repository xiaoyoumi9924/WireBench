(function () {
  'use strict';

  var hardware = [
    ['8254 定时器', /8254|定时|计时|秒表|每隔|分频|倒数\s*\d+\s*秒|\b(?:clk[0-2]|out[0-2]|gate[0-2])\b/],
    ['8259 中断', /8259|中断|mir[67]|irq[67]|\bir[67]\b/],
    ['8255 并行接口', /8255|并行口|\bp[abc]\s*[0-7]\b|\bp[abc]\s*口/],
    ['LED 灯组', /led|亮灯|点灯|控灯|灯组|数据灯|指示灯|发光二极管|流水灯|跑马灯|交通灯|信号灯|灯态|灯码|灯亮|灯灭|全亮|全灭|八灯|灯显示|(?:^|[^a-z0-9])[dl][0-7](?![0-9a-fh])|(?:^|[^交通信号红绿])灯(?:从|往|向|逐|依|亮|灭|闪|移)|(?:[一二三四五六七八\d]|这|那|每|下|上)盏灯/],
    ['ADC0809', /adc|模数(?:转换|采样|芯片|接口)|\ba\s*\/?\s*d\b|采样|采集|电压|\b(?:adj|adc)\b|eoc|电位器|模拟输入|模拟量转换|0\s*v?\s*(?:~|～|-|到|至)\s*5\s*v\s*信号源/],
    ['TLC7528', /dac|数模|\bd\s*\/?\s*a\b|tlc7528|波形|正弦|锯齿|方波|矩形波|三角波|阶梯/],
    ['数码管', /数码管|段码|位码|段选|七段|6\s*位显示|六位显示|数字电压表|电压表|\bx\.xx\s*v\b/],
    ['矩阵键盘', /矩阵|键盘|退格|清屏/],
    ['拨码开关', /拨码|拨动开关|开关量|(?:^|[^a-z\d])k[0-7](?!\d)|(?:^|[^电总])开关/],
    ['8251 串口', /8251|串口|串行|波特率|回环/],
    ['SRAM', /sram|内存|外扩存储|8000:|规则字|非规则字/],
    ['单脉冲按键', /单脉冲|kk[12]/]
  ];

  // 将硬件索引映射到资源求解器模块 ID
  var HARDWARE_TO_SOLVER = {
    0: 'pit', 1: null, 2: null, 3: 'led', 4: 'adc', 5: 'dac',
    6: 'seg', 7: 'key', 8: 'sw', 9: 'uart', 10: 'sram', 11: null
  };

  function toggleClass(element, name, active) {
    if (!element) return;
    if (active) element.classList.add(name);
    else element.classList.remove(name);
  }

  function wire(from, target, first, last) {
    return [from, target, first, last];
  }

  function selectChip(slot, name) {
    return wire('系统片选', name, slot, 'CS');
  }

  function periodWires(slot) {
    return [
      wire('板载时钟', '8254 定时器', '18.432 kHz', 'CLK0'),
      wire('8254 定时器', '系统主 8259', 'OUT0', 'MIR7'),
      selectChip(slot, '8254 定时器')
    ];
  }

  function displayWires(slot, withKeys) {
    var rows = [
      selectChip(slot, '8255 并行接口'),
      wire('8255 并行接口', '数码管位选', 'PA0…PA5', 'X1…X6'),
      wire('8255 并行接口', '数码管段线', 'PB0…PB7', 'A…Dp')
    ];
    if (withKeys) rows.push(wire('矩阵键盘', '8255 并行接口', 'Y1…Y4', 'PC0…PC3'));
    return rows;
  }

  function adcWires(slot, channel, address) {
    return [
      selectChip(slot, 'ADC0809'),
      wire('系统时钟', 'ADC0809', '1 MHz', 'CLK'),
      wire('可调电压', 'ADC0809', 'ADJ', channel || 'IN0'),
      wire('通道选择', 'ADC0809', address || 'GND', 'C / B / A')
    ];
  }

  function ledWires(slot, pins, lamps) {
    return [
      selectChip(slot, '8255 并行接口'),
      wire('8255 并行接口', 'LED 灯组', pins || 'PB0…PB7', lamps || 'D0…D7')
    ];
  }

  function keyWire(key, irq) {
    return [wire('单脉冲按键', '系统主 8259', key + '+', irq)];
  }

  function serialWires(extra) {
    return [
      selectChip('IOY0', '8251 串口'),
      selectChip('IOY1', '8254 定时器'),
      wire('8251 串口', '8251 串口', 'TXD', 'RXD'),
      wire('板载时钟', '8251 串口', '1.8432 MHz', 'CLK')
    ].concat(extra || []);
  }

  function dacWires(slot, scope) {
    var rows = [selectChip(slot, 'TLC7528')];
    if (scope) rows = rows.concat([selectChip('IOY3', '辅助 ADC'), wire('TLC7528', '辅助 ADC', 'OUT', 'IN0')]);
    return rows;
  }

  var timed = /8254|定时|周期|每隔|每[零一二两三四五六七八九十\d. ]*秒/;
  var led = /led|点灯|控灯|灯组|数据灯|指示灯|发光二极管|多亮|灯码|灯态|流水灯|跑马灯|亮起|灯泡|亮灯|点亮|增亮|灯亮|灯灭|全亮|全灭|八灯|灯显示|(?:^|[^a-z0-9])[dl][0-7](?![0-9a-fh])|(?:^|[^交通信号红绿])灯(?:从|往|向|逐|依|亮|灭|闪|移)|(?:[一二三四五六七八\d]|这|那|每|下|上)盏灯/;
  var increase = /多点?亮|(?:逐[个盏位一]|逐步|依次|累加).{0,8}(?:亮|灯|led)|每[^，。；]{0,18}(?:增加|多点?亮).{0,8}(?:灯|led)/;
  var adc = /adc0809|adc\b|\ba\s*\/?\s*d\b|采[样集]|电压|模数(?:转换|采样|芯片|接口)|电位器|模拟输入|模拟量转换|0\s*v?\s*(?:~|～|-|到|至)\s*5\s*v\s*信号源/;
  var dac = /tlc7528|dac\b|\bd\s*\/?\s*a\b|数模|波形|锯齿波?|矩形波?|三角波?|阶梯波?|正弦波?/;
  var outsidePeripheralRe = /(步进电机|直流电机|舵机|lcd1602|液晶屏?|oled|点阵屏?|超声波|温度传感器|ds18b20|dht11|蓝牙模块|wifi模块|红外遥控|can\s*总线)/;
  var segments = /数码管|七段|段码|位码|段选|6\s*位显示|六位显示|数字电压表|电压表|\bx\.xx\s*v\b/;
  var keys = /键盘|矩阵键|按键输入/;
  var switches = /拨码|开关|(?:^|[^a-z\d])k[0-7](?!\d)/;
  var serial = /8251|串口|串行|回环/;
  var sram = /sram|内存|外扩存储|外部存储|外扩\s*ram|外部\s*ram|8000:|规则字|非规则字/;
  var timerModules = [0, 1, 2, 3];
  var displayTimerModules = [0, 1, 2, 6, 7];
  var displayKeysModules = [2, 6, 7];
  var displayTimerWires = periodWires('IOY1').concat(displayWires('IOY0', true));

  // 50 条高精手工配方（精准匹配优先）
  var recipes = [
    ['C0601TRF', '交通灯 + 紧急全红', '定时 / 中断 / LED', [/交通灯|红绿灯|信号灯/, /十字|东西|南北|紧急|全红/], timerModules.concat(11), '定时循环切换两方向红黄绿，单脉冲按键切换紧急全红。', periodWires('IOY0').concat(ledWires('IOY1', 'PB0…PB5', 'D0…D5'), keyWire('KK1', 'MIR6')), [66, 48, 58], '先看两方向正常轮换，再按 KK1 检查全红。'],
    ['C0306RUN', '流水灯 + 中断换向', '定时 / 中断 / LED', [timed, /流水灯|跑马灯|(?:循环|依次|逐位|轮流)(?:左移|右移)|移动一格/, /换向|切换(?:移动)?方向|反向|改方向|(?:翻转|反转)(?:后续)?(?:移动)?方向|左移.*右移/], timerModules.concat(11), '每秒移动一位，KK1 切换移动方向。', periodWires('IOY0').concat(ledWires('IOY1'), keyWire('KK1', 'MIR6')), [66, 48, 58], '先确认逐位移动，再验证按 KK1 后反向。'],
    ['C0306RUN', '流水灯 + 单脉冲暂停/继续', '定时 / 中断 / LED', [timed, /流水灯|跑马灯|(?:循环|依次|逐位|轮流)(?:左移|右移)|移动一格/, /kk[12]|单脉冲|mir6/, /暂停|继续|启停|恢复/], timerModules.concat(11), '每秒移动一位，按 KK1 暂停移动，再按 KK1 继续。', periodWires('IOY0').concat(ledWires('IOY1'), keyWire('KK1', 'MIR6')), [66, 48, 58], '先确认定时移位，再按 KK1 检查暂停与恢复。'],
    ['C0106SPD', '开关切换定时流水灯速度', '开关 / 8254 / LED', [switches, timed, /流水灯|速度|快慢|1\s*hz.*4\s*hz/], timerModules.concat(8), '用 K0 动态切换 8254 流水灯速度（1Hz 慢速 / 4Hz 快速）。', periodWires('IOY0').concat(ledWires('IOY1'), [wire('拨码开关', '8255 并行接口', 'K0…K7', 'PA0…PA7')]), [66, 48], '拨动 K0，观察流水灯移动快慢切换。'],
    ['P06DIV', '长周期软件分频翻转 LED', '定时 / 软件累加 / LED', [/(?:每(?:隔|满)?|满|累计|计数满)\s*(?:[四五六七八九十]|[4-9]|\d{2,})\s*秒/, /翻转|取反|亮灭/, led], timerModules, '用 8254 产生 1 秒硬件节拍，ISR 累加满 5 拍翻转一次 D0。', periodWires('IOY0').concat(ledWires('IOY1')), [66, 48], '核对第 0、5、10 秒的灭→亮→灭翻转边界。'],
    ['V06LED2S', '定时累加点灯', '定时 / 中断 / LED', [timed, led, increase], timerModules, '从 D0 开始，每次定时中断多亮一盏。', periodWires('IOY0').concat(ledWires('IOY1')), [66, 48], '上箱检验前 3 次灯码：01H、03H、07H。'],
    ['V06LED2S', '定时流水与闪烁 LED', '定时 / 中断 / LED', [timed, led, /流水灯|跑马灯|(?:循环|依次|逐位|逐盏|轮流)(?:左移|右移)|单灯|乒乓|往返|折返|来回|汇聚|扩散|二进制(?:递增|递减|加|减|计数)|逐盏熄灭|全亮.*熄灭|(?:高[四4]位.*低[四4]位|低[四4]位.*高[四4]位).{0,6}交替|0fh.*f0h|(?:交替|同时|整体)(?:闪烁|亮灭|翻转)|55h.*aah|0?[0-9a-f]{2}h\s*(?:和|与|、)\s*0?[0-9a-f]{2}h.{0,8}交替/, /^(?![\s\S]*(?:数码管|adc|采样|电压|sram|8000:|8251|串口|kk[12]|mir6|拨码|k0))/], timerModules, '8254 周期中断驱动 8 位 LED 按指定花样移位或闪烁。', periodWires('IOY0').concat(ledWires('IOY1')), [66, 48], '上箱核对每个节拍 LED 移位或交替闪烁状态。'],
    ['C0308CNT', '双中断数码管加减计数', '中断 / 数码管', [segments, /双中断|mir6.*mir7|kk1.*kk2/, /加减|加一|加\s*1|减一|减\s*1/], [1, 2, 6, 11], 'KK1 加一，KK2 减一，最右两位在 00 至 99 间回卷。', displayWires('IOY0').concat(keyWire('KK1', 'MIR6'), keyWire('KK2', 'MIR7')), [74, 58], '依次按两键，核对加减和边界回卷。'],
    ['C0409THR', '键盘设阈值 + 电压超限显示', '键盘 / ADC / 数码管', [adc, keys, segments, /阈值|报警|超限/], [2, 4, 6, 7], '键盘设定 1–5V 阈值，左侧显示阈值与超限标志 H，右侧显示实时电压 X.XX V。', adcWires('IOY1').concat(displayWires('IOY0', true)), [60, 74], '切换不同数字键设阈值，旋转 ADJ 检验 H 标志触发点。'],
    ['C0408ALM', '电压显示 + 超限报警', 'ADC / 数码管', [adc, segments, /报警|超限|越限|过压|(?:超过|高于|大于)[^。；;\n]{0,30}\bhi\b/], [2, 4, 6], '右侧显示 X.XX V，超过模板的 3.00 V 阈值时左侧显示 HI。', adcWires('IOY1').concat(displayWires('IOY0')), [60, 74], '慢慢转动 ADJ，核对阈值前后是否显示 HI。'],
    ['C0408ADC', 'ADC 采样与数码管显示', 'ADC / 数码管', [adc, segments], [2, 4, 6], '采集 ADJ，左侧显示两位十六进制采样码，右侧显示 X.XX V。', adcWires('IOY1').concat(displayWires('IOY0')), [60, 74], '调节 ADJ，核对采样码和显示电压同步变化。'],
    ['C0406ADC', '定时采样 + LED', '定时 / ADC / LED', [adc, timed, led], timerModules.concat(4), '每秒启动一次采样，原样将八位采样码写到 LED。', periodWires('IOY2').concat(adcWires('IOY0'), ledWires('IOY1')), [66, 60, 48], '先监视 VALUE，再核对灯组随 ADJ 变化。'],
    ['P04EOC', 'ADC 回差报警 + EOC 超时保护', 'ADC / EOC 查询 / LED', [adc, /回差|双阈值|超时|90h.*70h|70h.*90h/], [2, 3, 4], 'PC0 查询 EOC 并带有界超时（超时亮 D7），≥90H 全亮、≤70H 全灭、中间保持。', adcWires('IOY0').concat(ledWires('IOY1'), [wire('ADC0809', '8255 并行接口', 'EOC', 'PC0')]), [60, 48], '跨 70H/90H 验证回差，并监视 SAMPLE_ERROR。'],
    ['V04LEVEL', 'ADC 阈值判断 + LED', 'ADC / LED', [adc, led, /阈值|超过|大于|高于|低于|小于|报警|越限|三档|分级|算术平均|平均码|均值/, /^(?![\s\S]*(?:8254|定时|sram|8000:|8251|串口|数码管|光柱|电平条|灯条))/], [2, 3, 4], '从 IN3 采样，通过 PC0 查询 EOC，默认以 80H 控制全亮或全灭。', adcWires('IOY0', 'IN3', '0 / 1 / 1').concat(ledWires('IOY1'), [wire('ADC0809', '8255 并行接口', 'EOC', 'PC0')]), [60, 48], '穿过 80H 时核对灯态变化。'],
    ['C0405DAC', 'ADC 采样直通 DAC', 'ADC / DAC', [adc, dac, /采样|采集|随动|跟随/], [4, 5], '采集 ADJ 电压并将原始采样码输出到 DAC。', adcWires('IOY0').concat(dacWires('IOY1')), [60, 63], '用独立测量设备观察 DAC 输出随旋钮变化。'],
    ['C569GEN', '键盘选波形 + 定时中断驱动 DAC', '8254 / 键盘 / DAC / 数码管', [keys, dac, timed], [0, 1, 2, 5, 6, 7], '键 1–4 选波形，8254 256Hz 硬件中断逐点驱动 DAC，数码管显示波形号。', periodWires('IOY1').concat(displayWires('IOY0', true), dacWires('IOY2', true)), [66, 74, 63], '先核对 256Hz 节拍，再按 1–4 验证波形切换与数码管同步。'],
    ['C0509WAV', '键盘选波形 + 数码管显示', '键盘 / 数码管 / DAC', [keys, dac, /选|切换|选择/], [2, 5, 6, 7], '键 1 至 4 切换锯齿、方波、三角和正弦，数码管显示当前编号。', displayWires('IOY0', true).concat(dacWires('IOY1', true)), [74, 63], '先验证波形 1，再核对键值、显示编号和波形同步。'],
    ['C0508DSP', '单脉冲切 DAC 波形 + 数码管显示', '中断 / DAC / 数码管', [/kk1|单脉冲/, dac, segments], [1, 2, 5, 6, 11], '按 KK1 切换四种 DAC 波形，数码管最右位实时显示编号 1–4。', dacWires('IOY0', true).concat(displayWires('IOY1'), keyWire('KK1', 'MIR7')), [63, 74, 57], '每次按 KK1，核对示波器波形与最右位数字同步变化。'],
    ['C0105DAC', '拨码开关切换 DAC 波形', '开关 / 8255 / DAC', [switches, dac, /选|切换|四种|4\s*种/], [2, 5, 8], 'K1、K0 四种组合选择锯齿、方波、三角和阶梯。', dacWires('IOY0', true).concat([selectChip('IOY1', '8255 并行接口'), wire('拨码开关', '8255 并行接口', 'K0…K7', 'PA0…PA7')]), [48, 63], '分别拨到 00、01、10、11 核对波形。'],
    ['C0108HEX', '开关输入 + 数码管进制显示', '开关 / 8255 / 数码管', [switches, segments, /十六进制|16\s*进制|十进制|10\s*进制|hex/], [2, 6, 8], '八位开关值同时以两位十六进制和三位十进制显示。', displayWires('IOY0').concat([wire('拨码开关', '8255 并行接口', 'K0…K7', 'PC0…PC7')]), [48, 74], '用全关、最低位和全开验证 00/000、01/001、FF/255。'],
    ['E08O1', '拨码开关控制数码管显示学号', '开关 / 数码管', [switches, segments, /学号|各位/], [2, 6, 8], '用 PC 口开关控制六位数码管各位亮灭显示学号。', displayWires('IOY0').concat([wire('拨码开关', '8255 并行接口', 'K0…K5', 'PC0…PC5')]), [74, 48], '逐位拨动 K0–K5，确认对应位数字点亮或消隐。'],
    ['C0709SER', '矩阵键盘 + 串口回环 + 数码管', '键盘 / 串口 / 数码管', [keys, serial, /回环|环回|自收自发|自发自收|数码管|左移显示/], [0, 2, 6, 7, 9], '键值经 8251 回环接收后左移显示，模板通信参数是 9600 波特、8N1。', serialWires(displayWires('IOY2', true)), [72, 74], '先闭合 TXD 到 RXD，再逐个按键核对回显。'],
    ['C0207RAM', '外扩 SRAM 串口回环', 'SRAM / 串口', [sram, serial], [0, 9, 10], '使用 SRAM 的两段区域，完成十六字节的串口回环。', serialWires([wire('系统片选', '外扩 SRAM', 'MY0', 'CS')]), [50, 72], '用内存窗口比较发送区和接收区。'],
    ['C0609MUS', '键盘电子琴', '定时器 / 键盘 / 扬声器', [/电子琴|音符|奏乐|扬声器|音阶|简谱|do\s*re|(?:蜂鸣器|发声|\bspk\b).*(?:键盘|音|键)|(?:键盘|按键).*(?:蜂鸣器|发声|\bspk\b)/], [0, 2, 6, 7], '按键控制高低音，0 静音，F 退出并显示音符。', displayWires('IOY0', true).concat([selectChip('IOY1', '8254 定时器'), wire('系统时钟', '8254 定时器', '1 MHz', 'CLK0'), wire('8254 定时器', '电子发声单元', 'OUT0', 'SPK')]), [66, 74, 14], '分别试低音、高音及静音。'],
    ['C10CLK', '24 小时电子钟', '定时 / 键盘 / 数码管', [/电子钟|24\s*小时|调时.*调分/], displayTimerModules, '显示 HH.MM.SS，提供启停、清零、调时和调分。', displayTimerWires, [66, 74, 77], '先跑秒计数，再检查调分和 23:59:59 回卷。'],
    ['C0609MS', '百分秒秒表', '定时 / 键盘 / 数码管', [/秒表|正计时/, /0\.01\s*(?:s\b|秒)|(?:10\s*ms)|百分秒|ss\.cc/], displayTimerModules, '按 0.01 秒节拍正计时，显示 SS.CC。', displayTimerWires, [66, 74, 77], '先观察百分秒和整秒进位，再试暂停。'],
    ['C0609SW', 'MMSS 秒表', '定时 / 键盘 / 数码管', [/秒表|正计时/], displayTimerModules, '显示分秒正计时，模板包含启动、暂停、继续和退出。', displayTimerWires, [66, 74, 77], '核对 0059 到 0100 的进位。'],
    ['C10TIMER', '四位 MMSS 秒级倒计时', '定时 / 键盘 / 数码管', [/倒计时/, /mmss|秒级|四位|4\s*位|0015|0059/], displayTimerModules, '直接输入四位 MMSS（如 0015 表示 15 秒），支持启动、暂停/继续和退出。', displayTimerWires, [66, 74, 77], '测试 0015 启动与跨分钟 0100→0059，核对非法秒十位处理。'],
    ['E10B1', '键盘设定倒计时', '定时 / 键盘 / 数码管', [/倒计时|归零.*闪烁|计时器.{0,20}(?:退出|改键)/], displayTimerModules, '键盘输入 01 至 99 分钟，A 启动或取消，B 暂停或继续，C 退出；归零闪烁 3 次。', displayTimerWires, [66, 74, 77], '输入 01 后启动，观察 0100 到 0059。'],
    ['C09CALC', '两位十进制加减计算器', '矩阵键盘 / 数码管', [/计算器|加减法/], displayKeysModules, '矩阵键盘输入两位数，A 加、B 减、E 等于、F 清零。', displayWires('IOY0', true), [74], '测试一次加法和一次产生负数的减法。'],
    ['C09LOCK', '四位密码锁', '矩阵键盘 / 数码管', [/密码锁|密码验证/], displayKeysModules, '使用固定密码 2427，A 核验、F 清除、C 退出。', displayWires('IOY0', true), [74], '分别验证正确与错误密码。'],
    ['V09EDIT', '矩阵键盘录入与退格清屏', '矩阵键盘 / 数码管', [keys, /退格|删除|清屏|清空|保留最近\s*[1-5]|只保存最近\s*[1-5]/], displayKeysModules, '录入数字并显示，E 键退格删除最新一位，F 键清屏。', displayWires('IOY0', true), [74], '依次输入 1、2、3、E，确认剩靠右 12，再测空屏退格与 F 清屏。'],
    ['E09B1', '矩阵键盘输入与左移显示', '键盘 / 数码管', [keys, segments], displayKeysModules, '识别键值并将历史字符左移。', displayWires('IOY0', true), [74], '依次输入 1、2、3，核对入位和显示方向。'],
    ['C0308MOV', '双脉冲手动移动数码管 123', '双中断 / 数码管', [segments, /kk1.*kk2|mir6.*mir7|双脉冲|双中断/, /右移|左移|移动/], [1, 2, 6, 11], '不用定时器，按 KK1 右移一格，按 KK2 左移一格循环移动 123。', displayWires('IOY0').concat(keyWire('KK1', 'MIR6'), keyWire('KK2', 'MIR7')), [74, 58], '依次单按 KK1 和 KK2，确认每次只移动一格。'],
    ['C368MOV', '数码管移动 + 中断反转方向', '8254 / 8259 / 数码管', [segments, /移动|右移|左移/, /kk1|mir6|反转|反向|换向/], [0, 1, 2, 6, 11], '8254 每秒移动数码管上的 123，按 KK1（MIR6）实时反转移动方向。', periodWires('IOY1').concat(displayWires('IOY0'), keyWire('KK1', 'MIR6')), [74, 66, 58], '先看单向移动，再按 KK1 验证反向。'],
    ['C0808BND', '数码管整组乒乓往返移动', '定时 / 数码管', [segments, /往返|乒乓|折返|来回移动|来回跑|反复跑|到最右[^。；\n]{0,10}向左|到最左[^。；\n]{0,10}向右/], [0, 1, 2, 6], '数码管上的 123 每秒在左右两端之间乒乓往返移动。', periodWires('IOY1').concat(displayWires('IOY0')), [74, 66], '观察到达最右位与最左位后的折返一拍。'],
    ['V08GROUP', '数码管整组循环右移', '定时 / 数码管', [segments, /整组|整体.{0,6}(?:右移|移动)|相邻.*回最左|连续.{0,8}(?:右移|移动)|移到最右.{0,8}回(?:到)?左|234|123.*整组/], [0, 1, 2, 6], '三个数字始终相邻移动，到达最右端后下一拍整组回到最左。', periodWires('IOY1').concat(displayWires('IOY0')), [74, 66], '验证起始位 0→1→2→3→0，中间不拆散。'],
    ['E08O2', '数码管循环右移 123', '定时 / 数码管', [segments, timed, /右移|移动|滚动/], [0, 1, 2, 6], '每秒将 123 向右移动一位，跨过最右端回到最左端。', periodWires('IOY1').concat(displayWires('IOY0')), [74, 66], '观察跨右边界时的回卷顺序。'],
    ['E08B1', '数码管 0–9 滚动移动显示', '数码管基础', [segments, /0\s*(?:到|至|[-–…~])\s*9/, /从右往左|滚动|移动/], [2, 6], '数字 0 到 9 在六位数码管上从右往左依次滚动移动显示。', displayWires('IOY0'), [74], '确认 0 到 9 依次从右端进入并左移。'],
    ['E08B2', '六位数码管固定显示', '数码管基础', [segments, /固定|稳定|静态|123456|654321/], [2, 6], '循环刷新六位，模板显示 123456。', displayWires('IOY0'), [74], '先显示一位，再核对六位排列与方向。'],
    ['C0710PRN', 'PC 控制台串口回环打印', '8251 串口 / 控制台', [serial, /控制台|pc\s*键盘|打字|电脑键盘/, /回显|打印|屏幕/], [0, 9], '在 PC 控制台打字，经 8251（9600/8N1）回环收发并实时回显打印到屏幕。', serialWires(), [72], '先短接 TXD 与 RXD，再在控制台输入字符验证回显。'],
    ['E07B1', '串口循环发送（单向 TXD）', '8251 串口基础', [serial, /55h|循环发送|持续发送|连续发送|txd\s*波形|向上位机.{0,6}发送|发送\s*(?:字符串|文本|消息|字符|字母)|发送[^，,。；;\n]{0,12}(?:原始)?字节/], [0, 9], '按模板 1200 波特、8N1 不断循环发送 55H（可按题面自动改写波特率、帧格式及发送字节/字符串）。', [selectChip('IOY0', '8251 串口'), selectChip('IOY1', '8254 定时器'), selectChip('IOY3', '辅助 ADC'), wire('8251 串口', '辅助 ADC', 'TXD', 'IN0'), wire('板载时钟', '8251 串口', '1.8432 MHz', 'CLK')], [72, 63], '在示波器或串口助手上核对 TXD 输出字节、波形和位宽。'],
    ['P07SAFE', '串口回环有界等待检测', '8251 串口 / 超时保护', [serial, /超时|有界|死等|status/], [0, 9], '9600 波特、8N1 回环 8 字节，收发查询带超时上限并区分 STATUS=0/1/2。', serialWires(), [72], '先闭合回环验 STATUS=0，再断线验证不卡死。'],
    ['E07B2', '串口基础回环', '8251 串口基础', [serial, /回环|环回|自收自发|自发自收|收发|(?:txd.{0,16}rxd|rxd.{0,16}txd).{0,8}短接/], [0, 9], '按 9600 波特、8N1 回环十字节。', serialWires(), [72], '对比模板源区与接收区的内容。'],
    ['E06B2', '8254 分频输出方波', '8254 分频方波', [/8254|分频/, /方波|窄脉冲|方式\s*2|两级|级联|串联|通道\s*0.*通道\s*1|1\s*mhz.*(?:方波|1\s*秒|hz|khz)|18\.432\s*khz.*(?:hz|脉冲)|out0.*clk1|clk1|out1/, /^(?![\s\S]*(?:8259|mir[67]|中断|led|灯|数码管|键盘|adc|dac|串口|sram))/], [0], '1 MHz 接 CLK0（两级方式 3 默认输出 1 秒方波，单级方式 2/3 可按题面自动改写为指定 Hz/kHz 输出）。', [selectChip('IOY0', '8254 定时器'), wire('系统时钟', '8254 定时器', '1 MHz', 'CLK0'), wire('8254 定时器', '8254 定时器', 'OUT0', 'CLK1'), wire('8254 定时器', '辅助 ADC', 'OUT1', 'IN0'), selectChip('IOY3', '辅助 ADC')], [66, 63], '先看 OUT0，再在示波器核对方波周期/频率。'],
    ['E06B1', '8254 单脉冲按键计数中断', '8254 计数 / 8259', [/8254|计数/, /(?:按(?:下|动|满)?\s*(?:kk1\+?|[2-9]|\d{2,}|[二两三四五六七八九十]|n)\s*次|(?:按|计)?满\s*(?:[2-9]|\d{2,}|[二两三四五六七八九十]|n)\s*次|方式\s*0|kk1.{0,12}clk0|打印\s*m)/, /^(?![\s\S]*(?:流水灯|换向|(?:翻转|反转)(?:后续)?(?:移动)?方向))/], [0, 1, 11], 'KK1+ 接 CLK0，按满设定次数后 OUT0 触发 MIR7 打印字符 M。', [selectChip('IOY0', '8254 定时器'), wire('单脉冲按键', '8254 定时器', 'KK1+', 'CLK0'), wire('8254 定时器', '系统主 8259', 'OUT0', 'MIR7')], [66, 57], '连续测试两轮按键计数，核对第一次与第二轮触发次数。'],
    ['C0305BI', '双脉冲双向切换 DAC 波形', '双中断 / DAC', [dac, /kk1.*kk2|mir6.*mir7|双脉冲|两个单脉冲/, /切[换]?|上一|下一|双向/], [1, 5, 11], '按 KK1（MIR6）切下一波形，按 KK2（MIR7）切上一波形。', dacWires('IOY0', true).concat(keyWire('KK1', 'MIR6'), keyWire('KK2', 'MIR7')), [63, 58], '依次按 KK1、KK2，核对正反向切换波形。'],
    ['V05SIN', 'DAC 查表正弦波发生器', 'DAC / 正弦波表', [dac, /正弦波?/, /^(?![\s\S]*(?:锯齿|方波|矩形|三角|阶梯))/], [5], '通过 64 点正弦波表循环驱动 TLC7528 输出光滑正弦波。', dacWires('IOY0', true), [63], '在示波器上确认正弦波周期与平滑度。'],
    ['E05O1', '单脉冲按键切换 DAC 波形', '中断 / DAC', [dac, /kk1|单脉冲|按键/, /切[换]?|循环|选[择]?|波形/], [1, 5, 11], '按 KK1（MIR7）循环切换锯齿波、方波、三角波和阶梯波。', dacWires('IOY0', true).concat(keyWire('KK1', 'MIR7')), [63, 57], '每次按 KK1，核对示波器波形按顺序循环切换。'],
    ['E05B1', 'DAC 基础波形', 'DAC 基础', [dac, /波形|锯齿|方波|矩形|三角|阶梯/], [5], '按模板顺序输出锯齿、方波、三角和阶梯波。', dacWires('IOY0', true), [63], '先在示波器上确认单一波形。'],
    ['E04O3', 'ADC 中断方式采样输出 LED', 'ADC / 8259 中断', [adc, /eoc.*mir7|中断.*采样|转换完成.*中断|转换一完成.*中断/], [1, 2, 3, 4], 'ADC 转换完成信号 EOC 接 MIR7，在中断里读采样值并输出到 LED。', adcWires('IOY0').concat(ledWires('IOY1'), [wire('ADC0809', '系统主 8259', 'EOC', 'MIR7')]), [60, 48, 57], '转动 ADJ，确认连续触发中断并更新 LED。'],
    ['E04O2', 'ADC 查询 EOC 采样输出 LED', 'ADC / PC0 查询', [adc, /查询\s*eoc|pc0.*eoc|eoc.*pc0/], [2, 3, 4], '通过 8255 的 PC0 查询 EOC（先低后高），读取采样值送 B 口 LED。', adcWires('IOY0').concat(ledWires('IOY1'), [wire('ADC0809', '8255 并行接口', 'EOC', 'PC0')]), [60, 48], '核对 99H 控制字，旋动 ADJ 看 LED 跟随变化。'],
    ['E04B1', 'ADC 延时采样', 'ADC 基础', [adc, /采[集样]|读取|转换/], [4], '使用延时等待读取 IN0，并写入 VALUE。', adcWires('IOY0'), [60], '转动 ADJ，观察 VALUE 变化。'],
    ['C0103FRZ', '开关控制 LED + 中断冻结灯态', '8255 / 8259 中断', [switches, led, /冻结|锁存|锁住|锁定|保持.*kk1/], [1, 2, 3, 8, 11], '拨码开关实时控制 LED，按 KK1（MIR7）切换冻结或恢复跟随。', ledWires('IOY1').concat([wire('拨码开关', '8255 并行接口', 'K0…K7', 'PA0…PA7')], keyWire('KK1', 'MIR7')), [48, 57], '按 KK1 后拨动开关确认灯态保持，再按一次恢复跟随。'],
    ['E03O1', '双中断切方向持续流水灯', '8259 双中断 / LED', [/kk1.*kk2|mir6.*mir7|双中断/, led, /持续|流水灯|循环移位/, /左移|右移|方向/], [1, 2, 3, 11], '软件延时驱动持续循环流水灯，KK1（MIR6）切右移，KK2（MIR7）切左移。', ledWires('IOY1').concat(keyWire('KK1', 'MIR6'), keyWire('KK2', 'MIR7')), [58, 48], '先看持续移灯，再分别按 KK1 和 KK2 核对换向。'],
    ['C0301CNT', '双中断 LED 计数与位翻转控制', '8259 双中断 / LED', [/kk1.*kk2|mir6.*mir7|mir7.*mir6|双中断|双脉冲/, led, /计数|二进制|加[1一]|减[1一]|翻转/, /^(?![\s\S]*(?:数码管|8254|定时))/], [1, 2, 3, 11], '双路单脉冲中断直接控制 8 位 LED 计数、指定灯位翻转或熄灭。', ledWires('IOY1').concat(keyWire('KK1', 'MIR6'), keyWire('KK2', 'MIR7')), [58, 48], '分别按 KK1 与 KK2，核对 LED 翻转、熄灭或加减计数。'],
    ['V03SHIFT', '双中断单步左右移灯', '8259 双中断 / LED', [/kk1.*kk2|mir6.*mir7|mir7.*mir6|双中断|双脉冲/, led, /移|走一格|高半组|低半组|高[四4]位|低[四4]位/], [1, 2, 3, 11], '初始点亮 D0，每按一次 KK1 往高位走一格，KK2 往低位走一格。', ledWires('IOY1').concat(keyWire('KK1', 'MIR6'), keyWire('KK2', 'MIR7')), [58, 48], '分别单按 KK1、KK2，核对单步移动和两端边界。'],
    ['E03B2', '双中断优先级抢占实验', '8259 双中断基础', [/双中断|抢占|优先级|打断|irq6.*irq7|mir6.*mir7/], [1, 2, 3, 11], '验证双路外部中断响应，高优先级 IRQ6 可抢占正在执行的 IRQ7。', ledWires('IOY1').concat(keyWire('KK1', 'MIR6'), keyWire('KK2', 'MIR7')), [58, 48], '先单独触发两路，再在 IRQ7 期间按 KK1 验抢占。'],
    ['E03B1', '单脉冲中断打印', '8259 中断基础', [/单脉冲|单中断|kk1|mir7/, /打印|字符|显示.*7/], [1, 11], 'KK1 接 MIR7，每次触发输出字符 7。', keyWire('KK1', 'MIR7'), [57], '按三次 KK1，核对输出三次。'],
    ['E02O1', '外扩 SRAM 奇地址写字', 'SRAM 奇地址访问', [sram, /奇地址|奇偏移|8000:0001/], [10], '从奇偏移 8000:0001 起连续写入 16 位字，验证总线奇地址访问。', [wire('系统片选', '外扩 SRAM', 'MY0', 'CS')], [50], '核对内存窗口中奇偏移单元的低字节与高字节。'],
    ['E02O2', '外扩 SRAM 逐字节写入', 'SRAM 字节写入', [sram, /逐字节|8\s*位\s*字节|字节/, /00h|0fh|连续写|写入|写\s*(?:\d+|[一二两三四五六七八九十])|填充|存入|固定/, /^(?![\s\S]*(?:逆序|倒序|复制|搬运|校验|异或|回读|核对|排序|回环|串口|数码管|adc|采样))/], [10], '从 8000:0000 起逐字节连续写入 00H…0FH。', [wire('系统片选', '外扩 SRAM', 'MY0', 'CS')], [50], '检查内存窗口 8000:0000..000F 是否为 00H..0FH。'],
    ['E02B1', '外扩 SRAM 规则字写入', 'SRAM 基础', [sram, /写入|写数据|规则字|字节|复制|搬运|校验|回读|排序|写\s*(?:\d+|[一二两三四五六七八九十])/], [10], '向 8000:0000 起写入 16 个递增规则字。', [wire('系统片选', '外扩 SRAM', 'MY0', 'CS')], [50], '检查内存窗口中的低字节和高字节顺序。'],
    ['E01O3', 'K1:K0 开关查表点亮 LED 花样', '8255 查表输出', [switches, led, /k1.*k0|两个开关/, /查表|花样|4\s*种组合|四种组合/], [2, 3, 8], '根据 K1、K0 的 4 种组合查表输出对应 LED 灯码花样。', ledWires('IOY1').concat([wire('拨码开关', '8255 并行接口', 'K0…K7', 'PA0…PA7')]), [48], '分别测试 00、01、10、11 四组开关对应的灯态。'],
    ['E01O1', '开关控制 LED（全 1 退出）', '8255 开关退出', [switches, led, /全\s*1|全亮|(?:全|全都|全部|都)\s*(?:拨|打|置)(?:到|为)?\s*1/, /退出|返回\s*dos/], [2, 3, 8], '开关实时控制 LED，全部拨 1（FFH）时自动退出返回 DOS。', ledWires('IOY1').concat([wire('拨码开关', '8255 并行接口', 'K0…K7', 'PA0…PA7')]), [48], '验证开关跟随及全拨 1 后正常退出。'],
    ['E01B1', '开关直接控制 LED', '8255 基础', [/拨码|开关|(?:^|[^a-z\d])k[0-7](?!\d)|8255\s*输入/, led], [2, 3, 8], 'K0 至 K7 分别对应 LED D0 至 D7。', ledWires('IOY1').concat([wire('拨码开关', '8255 并行接口', 'K0…K7', 'PA0…PA7')]), [48], '先检查 K0 与 K7 对应的两端灯。']
  ];

  // 自动将剩余 54 份源码也构建成完整可匹配配方，实现 104 / 104 全覆盖
  var recipeById = Object.create(null);
  recipes.forEach(function (r) { if (!recipeById[r[0]]) recipeById[r[0]] = r; });

  function autoBuildWiresFromSource(id, source, desc) {
    var engine = window.tdxEngine;
    var rows = [];
    if (!engine) return rows;
    var info = engine.inspectTemplate(id, source);
    info.chips.forEach(function (chip) {
      var slot = 'IOY' + chip.slot;
      if (chip.key === '8255') {
        if (/DIGIT_PORT/i.test(source)) {
          rows = rows.concat(displayWires(slot, /KEY_PORT/i.test(source) && /SCAN_KEYS/i.test(source)));
          if (/PC4|SW_PORT/i.test(source)) rows.push(wire('拨码开关', '8255 并行接口', /PC4/i.test(desc) ? 'K0' : 'K0…K7', /PC4/i.test(desc) ? 'PC4' : 'PC0…PC7'));
        } else {
          rows.push(selectChip(slot, '8255 并行接口'));
          if (/PORT_A/i.test(source)) rows.push(wire('拨码开关', '8255 并行接口', 'K0…K7', 'PA0…PA7'));
          if (/PORT_B/i.test(source)) rows.push(wire('8255 并行接口', 'LED 灯组', 'PB0…PB7', 'D0…D7'));
        }
      } else if (chip.key === '8254') {
        rows.push(selectChip(slot, '8254 定时器'));
        if (/PIT_CH0/i.test(source)) {
          rows.push(wire('板载时钟', '8254 定时器', '18.432 kHz', 'CLK0'));
          if (info.usesIrq7) rows.push(wire('8254 定时器', '系统主 8259', 'OUT0', 'MIR7'));
        }
      } else if (chip.key === '8251') {
        rows.push(selectChip(slot, '8251 串口'));
        if (id === 'E07B1') {
          rows.push(selectChip('IOY3', '辅助 ADC'), wire('8251 串口', '辅助 ADC', 'TXD', 'IN0'));
        } else {
          rows.push(wire('8251 串口', '8251 串口', 'TXD', 'RXD'));
        }
        rows.push(wire('板载时钟', '8251 串口', '1.8432 MHz', 'CLK'));
      } else if (chip.key === 'ADC0809') {
        rows = rows.concat(adcWires(slot));
      } else if (chip.key === 'TLC7528') {
        rows = rows.concat(dacWires(slot, info.usesScope));
      }
    });
    if (info.usesSram) rows.push(wire('内存片选', '外扩 SRAM', 'MY0', 'CS'));
    if (info.usesIrq6) rows.push(wire('单脉冲按键', '系统主 8259', 'KK1+', 'MIR6'));
    if (info.usesIrq7 && !/PIT_CH0/i.test(source)) rows.push(wire('单脉冲按键', '系统主 8259', info.usesIrq6 ? 'KK2+' : 'KK1+', 'MIR7'));
    return rows;
  }

  function autoFiguresFromMods(mods) {
    var map = { 0: 66, 1: 58, 2: 48, 3: 48, 4: 60, 5: 63, 6: 74, 7: 74, 8: 48, 9: 72, 10: 50, 11: 57 };
    var pages = [];
    mods.forEach(function (m) {
      if (map[m] && pages.indexOf(map[m]) === -1) pages.push(map[m]);
    });
    return pages.length ? pages.slice(0, 3) : [48];
  }

  function autoModulesFromSource(id, source, normText) {
    var mods = detectedModules(normText);
    var add = function (m) { if (mods.indexOf(m) === -1) mods.push(m); };
    var remove = function (m) { mods = mods.filter(function (x) { return x !== m; }); };
    var engine = window.tdxEngine;
    if (engine && source) {
      var info = engine.inspectTemplate(id, source);
      info.chips.forEach(function (chip) {
        if (chip.key === '8254') add(0);
        else if (chip.key === '8255') add(2);
        else if (chip.key === 'ADC0809') add(4);
        else if (chip.key === 'TLC7528') add(5);
        else if (chip.key === '8251') add(9);
      });
      if (info.usesIrq6 || info.usesIrq7) add(1);
      if (info.usesSram) add(10);
      if (/DIGIT_PORT/i.test(source)) add(6);
      if (/KEY_PORT/i.test(source) && /SCAN_KEYS/i.test(source)) add(7);
      else remove(7);
      if (/SW_PORT/i.test(source)) add(8);
      if (/PORT_B/i.test(source) && !/DIGIT_PORT/i.test(source)) add(3);
      if (!info.chipMap.ADC0809) remove(4);
      if (!info.chipMap.TLC7528) remove(5);
      if (!info.chipMap['8251']) remove(9);
      if (!info.usesSram) remove(10);
    }
    mods.sort(function (a, b) { return a - b; });
    return mods;
  }

  var catalogRecipes = [];
  var catalogDocs = Object.create(null);
  var catalogProfileText = Object.create(null);
  var catalogIdf = Object.create(null);
  var CATALOG_STOP = {
    '使用': 1, '利用': 1, '编写': 1, '程序': 1, '实现': 1, '功能': 1, '要求': 1, '进行': 1,
    '通过': 1, '可以': 1, '一个': 1, '对应': 1, '当前': 1, '开始': 1, '结束': 1, '同时': 1,
    '实时': 1, '显示': 1, '输出': 1, '输入': 1, '数据': 1, '状态': 1, '控制': 1, '系统': 1,
    '实验': 1, '测试': 1, '检验': 1, '核对': 1, '保持': 1, '一次': 1, '每次': 1, '按下': 1
  };

  function docTokens(text) {
    var tokens = Object.create(null);
    var norm = normalized(text || '');
    DOMAIN_TERMS.forEach(function (term) {
      if (norm.indexOf(term) >= 0) tokens[term] = 2;
    });
    var alnum = norm.match(/[a-z0-9]{2,}/g) || [];
    alnum.forEach(function (tok) {
      if (!tokens[tok]) tokens[tok] = 1;
    });
    var zhRuns = norm.match(/[\u4e00-\u9fa5]{2,}/g) || [];
    zhRuns.forEach(function (run) {
      for (var i = 0; i < run.length - 1; i += 1) {
        var bg = run.slice(i, i + 2);
        if (!CATALOG_STOP[bg] && !tokens[bg]) tokens[bg] = 1;
      }
    });
    return tokens;
  }

  function ensureCatalog() {
    if (catalogRecipes.length) return catalogRecipes;
    var references = window.tdxReferenceFiles || {};
    var notes = references.sourceNotes || {};
    var keywords = references.sourceKeywords || {};
    var combos = window.tdxLibraryCombinationQuestions || {};
    var sources = window.tdxAsmSources || {};
    var df = Object.create(null);
    Object.keys(sources).forEach(function (id) {
      var comboEntry = combos[id];
      var comboText = comboEntry ? ((comboEntry[1] || '') + ' ' + (comboEntry[0] || []).join(' ')) : '';
      var desc = notes[id] || id;
      var richText = normalized(id + ' ' + desc + ' ' + (keywords[id] || '') + ' ' + comboText);
      if (recipeById[id]) {
        catalogRecipes.push(recipeById[id]);
      } else {
        var src = sources[id];
        var mods = autoModulesFromSource(id, src, normalized(desc + ' ' + (keywords[id] || '')));
        var prefix = id.charAt(0);
        var kind = prefix === 'E' ? '讲义原题' : prefix === 'V' ? '单实验变形' : prefix === 'P' ? '排错与边界模板' : '跨章组合模板';
        var title = desc.length > 26 ? desc.slice(0, 26) + '…' : desc;
        var wires = autoBuildWiresFromSource(id, src, desc);
        var item = [
          id, title, kind, [], mods, desc, wires, autoFiguresFromMods(mods),
          '对照源码顶部注释与实际接线，先验证核心输入与主输出路径。',
          richText
        ];
        recipeById[id] = item;
        catalogRecipes.push(item);
      }
      var r = recipeById[id];
      var expText = '';
      var expNum = /^E(\d{2})([BO])(\d+)$/.exec(id);
      if (expNum && window.tdxLibraryQuestions && window.tdxLibraryQuestions[expNum[1]]) {
        var expBucket = expNum[2] === 'B' ? window.tdxLibraryQuestions[expNum[1]].base : window.tdxLibraryQuestions[expNum[1]].optional;
        if (expBucket && expBucket[Number(expNum[3]) - 1]) expText = expBucket[Number(expNum[3]) - 1];
      }
      var srcHead = String(sources[id] || '').split('\n').slice(0, 12).filter(function (l) { return /^\s*;/.test(l); }).join(' ');
      var fullProfile = requirementText(r[0] + ' ' + r[1] + ' ' + r[2] + ' ' + r[5] + ' ' + r[8] + ' ' + richText + ' ' + expText + ' ' + srcHead);
      catalogProfileText[id] = fullProfile;
      var toks = docTokens(fullProfile);
      catalogDocs[id] = toks;
      Object.keys(toks).forEach(function (t) { df[t] = (df[t] || 0) + 1; });
    });
    var totalDocs = catalogRecipes.length || 1;
    Object.keys(df).forEach(function (t) {
      catalogIdf[t] = Math.log((totalDocs + 1) / (df[t] + 1)) + 1;
    });
    return catalogRecipes;
  }

  function foldWidth(text) {
    return String(text || '').replace(/[\uff01-\uff5e]/g, function (character) {
      return String.fromCharCode(character.charCodeAt(0) - 0xfee0);
    }).replace(/\u3000/g, ' ');
  }

  function normalized(text) {
    return foldWidth(text).toLowerCase();
  }

  // 原文用于原题查找和界面展示。只有识别工作副本才统一术语、数量和明确的参数替换。
  var chineseDigits = '零一二三四五六七八九';
  var chineseNumber = '[零〇一二两三四五六七八九十百千万]+(?:点[零〇一二三四五六七八九]+)?';
  function numberText(word) {
    var parts = word.replace(/〇/g, '零').replace(/两/g, '二').split('点');
    var whole = parts[0];
    var decimal = parts[1] ? '.' + parts[1].replace(/./g, function (ch) { return chineseDigits.indexOf(ch); }) : '';
    if (!/[十百千万]/.test(whole)) {
      return whole.replace(/./g, function (ch) { return chineseDigits.indexOf(ch); }) + decimal;
    }
    var units = { '十': 10, '百': 100, '千': 1000 };
    var total = 0, group = 0, digit = 0;
    for (var i = 0; i < whole.length; i += 1) {
      var ch = whole.charAt(i);
      if (ch === '万') { total += (group + digit) * 10000; group = 0; digit = 0; }
      else if (units[ch]) { group += (digit || 1) * units[ch]; digit = 0; }
      else digit = chineseDigits.indexOf(ch);
    }
    return String(total + group + digit) + decimal;
  }

  var aliases = [
    [/(?:共[阴阳]极?\s*)?(?:七段|7\s*段)?\s*led\s*(?:七段|7\s*段)?(?:数码管|数码显示器|数码显示管|显示器|显示管)/g, '数码管'],
    [/(?:七段|7\s*段)\s*led(?![\s]*(?:灯|点阵))/g, '数码管'],
    [/数码管\s*led(?![\s]*(?:和|与|及|、|同步|灯))/g, '数码管'],
    [/(?:[八8]\s*(?:位|个|只))\s*二极管|发光二极管|发光管|指示灯组|数据灯组|数据灯|指示灯/g, 'led'],
    [/七段(?:数码)?显示器|七段管|七段显示管|7段显示器|数码显示管|数码馆/g, '数码管'],
    [/琴键开关|拨动式开关|拨动开关|逻辑(?:电平)?开关|电平开关|dip\s*开关|波码开关/g, '拨码开关'],
    [/行列式键盘|行列键盘|矩阵式键盘|4\s*[*×x]\s*4\s*键盘|16\s*键键盘|小键盘|数字键盘|矩正键盘/g, '矩阵键盘'],
    [/单次脉冲|单脉冲开关|脉冲开关|脉冲按钮|脉冲按键|单脉充/g, '单脉冲'],
    [/静态随机(?:存取)?存储器|外部静态存储器|外扩存储器|外扩静态(?:ram|存储器)|静态\s*ram|外扩\s*ram|外部\s*ram/g, 'sram'],
    [/模[\s/-]*数转换器|模拟数字转换器|模拟量转数字量|\bad\s*0809\b/g, 'adc0809'],
    [/数[\s/-]*模转换器|数字模拟转换器|\bda\s*7528\b/g, 'tlc7528'],
    [/串行通信(?:接口)?|异步串行口|\busart\b|\buart\b/g, '串口'],
    [/并行接口芯片|可编程并行接口|\bppi\b/g, '8255'],
    [/可编程定时(?:计数)?器|定时计数器|\bpit\b/g, '8254'],
    [/可编程中断控制器|\bpic\b/g, '8259'],
    [/锯齿博/g, '锯齿波'],
    [/软件延迟|软件延时时间/g, '软件延时'],
    [/([^循]|^)环回/g, '$1回环'], [/轮询/g, '查询'],
    [/逐位求反|逐位取反/g, '按位取反'],
    [/上下半字节|上下两个半字节/g, '高低四位'],
    [/对换/g, '交换'], [/门限/g, '阈值'],
    [/千赫兹?/g, 'khz'], [/兆赫兹?/g, 'mhz'], [/赫兹/g, 'hz'],
    [/波特每秒/g, 'bps'], [/比特每秒/g, 'bps']
  ];
  var unitNumber = new RegExp('(' + chineseNumber + ')(?=\\s*(?:毫秒|微秒|秒钟?|分钟|伏|毫伏|khz|mhz|hz|bps|波特|(?:个)?(?:递增|连续|固定)?字节|次|拍|位(?:数据|停止)|个(?:数据位|停止位)|路|号通道|(?:个)?节拍|(?:至|到)\\s*[零一二两三四五六七八九十百千\\d]))', 'g');
  var namedNumber = new RegExp('((?:波特率|数据位|停止位|通道|初值|模数|步长|范围|每次[加减]|递[增减]|密码|口令)\\s*(?:为|是|设为|从|由|=|:)?\\s*)(' + chineseNumber + ')', 'g');
  var editNumber = new RegExp('((?:改为|改成|改到|调为|调到|缩短到|延长到|降低到|提高到)\\s*)(' + chineseNumber + ')', 'g');
  var fraction = new RegExp('(' + chineseNumber + ')分之(' + chineseNumber + ')(?=\\s*(?:秒|毫秒|伏))', 'g');
  var revisionVerb = '(?:改为|改成|改到|改用|调整为|调为|调到|缩短到|缩短为|延长到|延长至|提高到|降低到)';
  var revisedFields = [
    ['周期|间隔|每隔|定时', '[+-]?(?:\\d*\\.)?\\d+\\s*(?:毫秒|微秒|秒钟?|ms|us|s)'],
    ['波特率', '\\d+(?:\\.\\d+)?\\s*(?:bps|波特)?'],
    ['阈值|门限', '[+-]?(?:\\d*\\.)?\\d+\\s*(?:毫伏|伏特?|mv|v)'],
    ['通道', '(?:in\\s*)?\\d+'], ['帧格式', '[5-8][neo][12]'],
    ['片选', 'ioy\\s*\\d+']
  ].map(function (field) {
    return new RegExp('(' + field[0] + ')\\s*(?:原(?:来)?(?:为|是)?|从|由|为)?\\s*' + field[1] +
      '\\s*[,，]?\\s*(?:现(?:在)?|再)?' + revisionVerb + '\\s*(' + field[1] + ')', 'g');
  });

  // 考场拍照 OCR / PDF 复制混淆字符纠错（仅作用于明确硬件与端口上下文，避免误改引号字面量或正文）
  function cleanOcrNoise(text) {
    var placeholders = [];
    var masked = String(text || '').replace(/['"“「][^'"”」\n]{1,12}['"”」]/g, function (m) {
      placeholders.push(m);
      return '__QUOTED_' + (placeholders.length - 1) + '__';
    });
    masked = masked
      .replace(/\b82(?:ss|s5|5s)\b/gi, '8255')
      .replace(/\b82s4\b/gi, '8254')
      .replace(/\b82s9\b/gi, '8259')
      .replace(/\b82s1\b/gi, '8251')
      .replace(/\b[i1l][0o]y\s*([0-3o])\b/gi, function (_, d) { return 'ioy' + (d.toLowerCase() === 'o' ? '0' : d); })
      .replace(/\bm[1il]r\s*([67])\b/gi, 'mir$1')
      .replace(/\bkk[li](\+?)/gi, 'kk1$1')
      .replace(/\b[0o]6([048c])[0o]h\b/gi, '06$10h')
      .replace(/\badc[0o]8[0o]9\b/gi, 'adc0809')
      .replace(/\btlc7s28\b/gi, 'tlc7528')
      .replace(/\be0c\b/gi, 'eoc')
      .replace(/\bc[1il]k([0-2])\b/gi, 'clk$1')
      .replace(/\b0ut([0-2])\b/gi, 'out$1')
      .replace(/\bp8([0-7])\b/gi, 'pb$1');
    return masked.replace(/__QUOTED_(\d+)__/g, function (_, idx) { return placeholders[Number(idx)]; });
  }

  function requirementText(raw) {
    var text = cleanOcrNoise(normalized(raw));
    aliases.forEach(function (pair) { text = text.replace(pair[0], pair[1]); });
    text = text.replace(fraction, function (whole, den, num) {
      var d = Number(numberText(den));
      return d ? String(Number(numberText(num)) / d) : whole;
    }).replace(/(\d+)\s*\/\s*(\d+)(?=\s*(?:秒|毫秒|伏))/g, function (whole, num, den) {
      var d = Number(den);
      return d ? String(Number(num) / d) : whole;
    }).replace(unitNumber, function (_, word) { return numberText(word); })
      .replace(/(范围\s*(?:为|从)?\s*\d+\s*(?:至|到))\s*([零〇一二两三四五六七八九十百千万]+)/g, function (_, prefix, word) { return prefix + numberText(word); })
      .replace(namedNumber, function (_, prefix, word) { return prefix + numberText(word); })
      .replace(editNumber, function (_, prefix, word) { return prefix + numberText(word); })
      .replace(/(\d+)\s*秒(?:钟)?半/g, function (_, n) { return (Number(n) + 0.5) + '秒'; })
      .replace(/半秒(?:钟)?/g, '0.5秒')
      .replace(/每秒(?:钟)?\s*(\d+)\s*次/g, '以$1hz频率触发定时')
      .replace(/(\d+(?:\.\d+)?)\s*k(?:bps|bit\/s|b\/s)\b/g, function (_, n) { return (Number(n) * 1000) + 'bps'; })
      .replace(/(\d+)\s*个\s*(数据位|停止位)/g, '$1位$2')
      .replace(/(?:改为|调整为|改成)\s*每隔?/g, '周期改为');
    revisedFields.forEach(function (re) { text = text.replace(re, '$1改为$2'); });
    return text.replace(/((?:初值|步长|模数)\s*)(?:改为|改成|设为|调整为|调到|为|是|:|=)\s*(?=[+\-\d.])/g, '$1为')
      .replace(/(?:间隔|周期)为/g, '周期为')
      .replace(/(\d+(?:\.\d+)?)\s*(?:毫伏|mv\b)/g, function (_, n) { return (Number(n) / 1000) + '伏'; })
      .replace(/(\d+(?:\.\d+)?)\s*(?:微秒|us\b|μs|µs)/g, function (_, n) { return (Number(n) / 1000) + '毫秒'; });
  }

  // 领域口语同义归一化层：供通用编译器与反向语义审计器共享，消除对书面固定措辞的过拟合
  function canonicalizeDomainText(text) {
    return String(text || '')
      .replace(/外扩内存|外部内存|外扩\s*ram|外部\s*ram|外部存储(?:器|区)/gi, ' sram ')
      .replace(/\bsram(?=\d)/gi, 'sram ')
      .replace(/(?:从|由)\s*低电平\s*(?:拨到|拨至|变(?:为|成|到)?|跳(?:变)?(?:为|成|到)?|升(?:为|成|到)?)\s*高电平|低电平\s*(?:->|→)\s*高电平|低到高(?:跳变|变化)/gi, '从0变为1')
      .replace(/(?:从|由)\s*高电平\s*(?:拨到|拨至|变(?:为|成|到)?|跳(?:变)?(?:为|成|到)?|降(?:为|成|到)?)\s*低电平|高电平\s*(?:->|→)\s*低电平|高到低(?:跳变|变化)/gi, '从1变为0')
      .replace(/刚开机(?:那次|首次)?不算|上电(?:那次|首次)?不算|第一次不算/gi, '首次采样只记录初始状态')
      .replace(/(?:先|只)取\s*(?:最)?([高低])([一二三四五六七八1-8])位/g, '先保留$1$2位')
      .replace(/只要\s*(?:最)?([高低])([一二三四五六七八1-8])位/g, '保留$1$2位')
      .replace(/按位求反|翻转为反码/g, '按位取反')
      .replace(/不认识的?(?:指令|命令)|未知(?:指令|命令)/g, '非法首字节');
  }

  function questionKey(text) {
    return normalized(text).replace(/!=/g, '≠').split(/\r?\n/).map(function (line) {
      return line.replace(/^\s*(?:#+\s*|[-*•]\s+|\d+(?:[、)]|\.\s+)\s*)+/, '')
        .replace(/^\s*(?:题目要求|功能要求|题目|要求)(?:\s*:\s*|\s*$)/, '');
    }).join('\n').replace(/\.(?=\s|$)/g, '').replace(/(?:->|⇒|→)/g, '→')
      .replace(/[‐‑–—−]/g, '-').replace(/[～~…]+/g, '~')
      .replace(/[\s,;!?、。"“”‘’'()\u0060*【】《》]/g, '');
  }

  // 用于近似比较的别名。原题匹配保留数值、运算符和引脚编号。
  function questionTerms(key) {
    var text = key.replace(/外部sram|外扩sram|外部静态存储器|静态ram/g, 'sram')
      .replace(/(?:共[阴阳]极)?(?:七段|7段)?led(?:七段|7段)?(?:数码管|显示器)|七段(?:显示器)?|7段(?:显示器)?/g, '数码管')
      .replace(/模拟数字转换器|模数转换器/g, 'adc0809')
      .replace(/数模转换器/g, 'tlc7528')
      .replace(/自收自发|自发自收|串口环回/g, '串口回环')
      .replace(/发光二极管|led灯组|led灯|八盏灯/g, 'led')
      .replace(/从高到低|倒着/g, '逆序').replace(/取反|反相/g, '反相')
      .replace(/记入|存入|保存到|写到/g, '写入')
      .replace(/平均数|均值/g, '平均值');
    var terms = Object.create(null);
    for (var i = 0; i < text.length - 1; i += 1) {
      terms[text.slice(i, i + 2)] = true;
      if (i + 3 <= text.length) terms[text.slice(i, i + 3)] = true;
    }
    return terms;
  }

  var questionCatalog = null;

  function indexQuestions() {
    if (questionCatalog) return questionCatalog;
    var combinations = window.tdxLibraryCombinationQuestions || {};
    var practice = window.tdxPracticeQuestions || [];
    var lectureGroups = window.tdxLectureQuestionGroups || {};
    var lectureQuestions = window.tdxLibraryQuestions || {};
    if (!Object.keys(combinations).length && !practice.length && !Object.keys(lectureGroups).length) return null;
    var references = window.tdxReferenceFiles || {};
    var notes = references.sourceNotes || {};
    var paths = window.tdxLibraryModulePaths || {};
    var index = { records: [], aliases: Object.create(null), weights: Object.create(null) };
    var counts = Object.create(null);

    function addAlias(key, record) {
      if (!key) return;
      var entries = index.aliases[key] || (index.aliases[key] = []);
      if (entries.indexOf(record) === -1) entries.push(record);
    }

    function addQuestion(id, code, title, requirements, isPractice) {
      if (!recipeById[code]) return;
      var prompt = requirements.join('\n');
      var key = questionKey(title);
      var body = questionKey(prompt);
      var titleTerms = questionTerms(key);
      var bodyTerms = questionTerms(body);
      var record = { id: id, code: code, title: title, prompt: prompt, practice: isPractice,
        titleTerms: titleTerms, titleLength: key.length, bodyTerms: bodyTerms, body: body };
      index.records.push(record);
      addAlias(questionKey(id), record);
      addAlias(key, record);
      addAlias(body, record);
      addAlias(key + body, record);
      addAlias(questionKey(id) + key, record);
      addAlias(questionKey(id) + body, record);
      addAlias(questionKey(id) + key + body, record);
      Object.keys(titleTerms).concat(Object.keys(bodyTerms).filter(function (term) {
        return !titleTerms[term];
      })).forEach(function (term) {
        counts[term] = (counts[term] || 0) + 1;
      });
    }

    Object.keys(combinations).forEach(function (id) {
      var entry = combinations[id];
      var title = entry[1] || (paths[id] || [])[0] || notes[id] || id;
      addQuestion(id, id, title, entry[0], false);
    });
    practice.forEach(function (entry) {
      addQuestion(entry.id, entry.code, entry.title, entry.prompt, true);
    });
    (references.comboPairs || []).forEach(function (pair) {
      var matches = index.aliases[questionKey(pair[1])];
      if (matches && matches.length === 1) addAlias(questionKey(pair[0]), matches[0]);
    });
    var lectureAliases = index.lectureAliases = Object.create(null);
    function addLectureAlias(alias, record) {
      var key = questionKey(alias);
      if (!key) return;
      var known = lectureAliases[key];
      if (known === undefined) lectureAliases[key] = record;
      else if (known !== record) lectureAliases[key] = null;
    }
    function addLectureQuestion(chapter, codes, label, paragraphs, commonIntro) {
      if (!paragraphs.length || !codes.every(function (code) { return recipeById[code]; })) return;
      var prompt = paragraphs.join('\n');
      var record = { id: chapter, code: codes[0], codes: codes, lecture: true, practice: false,
        title: '讲义实验 ' + chapter + label + ' · ' + recipeById[codes[0]][1], prompt: prompt };
      addLectureAlias(prompt, record);
      addLectureAlias('实验' + chapter + label + prompt, record);
      addLectureAlias('讲义实验' + chapter + label, record);
      if (commonIntro) addLectureAlias(commonIntro + '\n' + prompt, record);
    }
    Object.keys(lectureGroups).forEach(function (chapter) {
      var groups = lectureGroups[chapter];
      var question = lectureQuestions[chapter];
      if (!question) return;
      ['base', 'optional'].forEach(function (section) {
        var label = section === 'base' ? '基础' : '选做';
        var commonIntro = chapter === '08' && section === 'base' ? question.base[0] : '';
        groups[section].forEach(function (group, i) {
          var suffix = groups[section].length > 1 ? String(i + 1) : '';
          addLectureQuestion(chapter, group[0].split('/'), label + suffix,
            question[section].slice(group[1], group[2]), commonIntro);
        });
        if (commonIntro) addLectureQuestion(chapter, ['E08B1', 'E08B2'], '基础', question.base);
      });
    });
    Object.keys(counts).forEach(function (term) {
      index.weights[term] = (1 + Math.log((index.records.length + 1) / (counts[term] + 1))) *
        (term.length === 3 ? 1.35 : 1);
    });
    questionCatalog = index;
    return index;
  }

  function matchBankQuestion(raw, text) {
    var index = indexQuestions();
    if (!index) return null;
    var rawKey = questionKey(normalized(raw).replace(/\.asm\s*$/, ''));
    var practiceId = /^q([1-9])$/.exec(rawKey);
    var pair = /^(?:实验)?(0?[1-9]|10)\+(?:实验)?(0?[1-9]|10)$/.exec(rawKey);
    var direct = practiceId ? 'q0' + practiceId[1] : rawKey;
    if (pair) {
      var chapters = [Number(pair[1]), Number(pair[2])].sort(function (a, b) { return a - b; });
      direct = chapters.map(function (chapter) { return (chapter < 10 ? '0' : '') + chapter; }).join('+');
    }
    var exact = index.aliases[direct];
    if (exact && exact.length === 1) return { record: exact[0], exact: true };
    var lecture = index.lectureAliases[direct] ||
      index.lectureAliases[direct.replace(/^请(?:根据|按|按照)下面的?(?:实验|题目|功能)?要求(?:编写(?:完整)?(?:汇编)?程序)?[:：]?/, '')];
    if (lecture) return { record: lecture, exact: true };

    var key = questionKey(text);
    if (key.length < 9) return null;
    var terms = Object.keys(questionTerms(key));
    var weights = index.weights;
    var queryWeight = terms.reduce(function (total, term) { return total + (weights[term] || 4); }, 0);

    function similarity(documentTerms, size) {
      var sharedWeight = 0;
      var distinct = 0;
      terms.forEach(function (term) {
        if (!documentTerms[term]) return;
        sharedWeight += weights[term];
        if (term.length === 3 && weights[term] >= 4.5) distinct += 1;
      });
      // 少量常见芯片名不足以把自定义题归到某道题库题。
      if (distinct < 4) return 0;
      var coverage = sharedWeight / queryWeight;
      if (coverage < 0.36) return 0;
      return coverage * Math.min(1, Math.sqrt(key.length / size) + 0.35);
    }

    var ranked = index.records.map(function (record) {
      if (key.length >= 22 && record.body.indexOf(key) >= 0) return { record: record, score: 1 };
      var title = similarity(record.titleTerms, record.titleLength);
      var body = similarity(record.bodyTerms, record.body.length);
      return { record: record, score: Math.max(title, body) };
    }).sort(function (a, b) { return b.score - a.score; });
    var first = ranked[0];
    var next = null;
    if (first) {
      for (var ri = 1; ri < ranked.length; ri += 1) {
        if (ranked[ri].record.code !== first.record.code) { next = ranked[ri]; break; }
      }
    }
    if (first && first.score >= 0.46 && (!next || first.score - next.score >= 0.07)) {
      return { record: first.record, exact: false, confidence: first.score };
    }
    return null;
  }

  function clauses(text) {
    return text.split(/[\n\r。;；！？]+|[，,](?=\s*(?:另|再|然后|同时|也要|还要|按下?|当|若|如果|超过|大于|高于|低于|达到|归零|最后|并且|并(?:将|把|在|用|使|让)|其中|要求|通过|高四位|低四位|高半字节|低半字节|交换|倒计时|暂停|清屏|波特率|偶校验|奇校验|无校验|8\s*位数据|7\s*位数据|8254\s*接|8255\s*接|8251\s*接))/)
      .map(function (part) { return part.replace(/^\s+|\s+$/g, ''); })
      .filter(Boolean);
  }

  // 把粘贴进来的整段练习题拆成：标题 / 核心要求 / 变形 / 分步 / 验收 / 提示 / 交付说明。
  // 只有核心要求和变形会进入“需要补充”，提示、交付、标题、用时等元信息不再被当成功能差异。
  var LINE_LABELS = [
    [/^(?:要求|题目要求|功能要求|基本要求|任务)$/, 'core'],
    [/^(?:再做|然后|接着)$/, 'core'],
    [/^(?:验收|验收顺序|验收标准|测试|检验|验证)$/, 'acceptance'],
    [/^(?:交付|提交|交付物)$/, 'deliverable'],
    [/^(?:汇编起步|提示|思路|编程思路|供参考|起步|注意|说明|备注|另记)$/, 'hint'],
    [/^(?:先做|第一步|实验步骤|先)$/, 'step'],
    [/^(?:进阶|进阶要求|变形|变形要求|拓展|扩展|选做|附加)$/, 'variant']
  ];

  function lineLabel(line) {
    var m = /^\s*[-*•·]?\s*\**\s*([\u4e00-\u9fa5]{1,6})\s*\**\s*(?:[:：]\s*|$)/.exec(line);
    if (!m) return null;
    for (var i = 0; i < LINE_LABELS.length; i += 1) {
      if (LINE_LABELS[i][0].test(m[1])) return { kind: LINE_LABELS[i][1], rest: line.slice(m[0].length) };
    }
    return null;
  }

  function sentenceKind(sentence, inherited, isStructured) {
    if (inherited !== 'core') return inherited;
    var s = sentence.replace(/^\s+/, '');
    if (/^(?:第二遍|第二版|进阶|变形|拓展|扩展|再加一条|附加要求|选做)/.test(s) || /变形要求|进阶要求/.test(s)) return 'variant';
    if (/^(?:第一遍|可以参考|可参考|参考项目|供参考|备注|另记|此行仅用于标注)/.test(s)) return 'hint';
    if (/^(?:汇编起步|提示|思路|先找出|再看|改之前|动手前|如果卡住|卡住时)/.test(s)) return 'hint';
    if (/^(?:验收|验证|检验|测试时|有示波器|用示波器)/.test(s)) return 'acceptance';
    if (/^(?:先做|第一步)/.test(s)) return 'step';
    if (isStructured && inherited === 'core' && /^(?:画出|写出|给出|交出|提交)/.test(s)) return 'deliverable';
    return inherited || 'core';
  }

  function segmentQuestion(question) {
    var seg = { title: [], core: [], variant: [], step: [], acceptance: [], hint: [], deliverable: [], structured: false };
    var lines = String(question || '').split(/\r?\n/);
    var section = 'core';
    lines.forEach(function (raw) {
      var line = raw.replace(/^\s*#+\s*/, '').replace(/\*\*/g, '').replace(/\u0060/g, '').replace(/^\s+|\s+$/g, '');
      if (!line) return;
      if (/^!?\[[^\]]*\]\(https?:\/\/[^)]+\)$/.test(line) || /^[^\s。；;，,]+\.pdf$/i.test(line)) { seg.structured = true; return; }
      if (/^(?:建议分值|建议用时|难度|中等|简单|困难|答题进度|\d+\/\d+\s*已完成|原创改编题.*|提交答案.*)$/.test(line) || /^\d+\s*分$/.test(line)) { seg.structured = true; return; }
      if (/^[一二三四五六七八九十\d]+[、.．\s]*(?:需要你完成的题目|答题区|作答区|额外的?考试陷阱|考试陷阱|易错点|避坑提示|评分标准)/.test(line)) {
        seg.structured = true;
        section = 'hint';
        return;
      }
      if (/^(?:我的建议|解题建议|作答建议|做题建议)\s*[:：]/.test(line)) {
        seg.structured = true;
        section = 'hint';
        return;
      }
      if (/^\|?\s*:?-{3,}/.test(line)) { seg.structured = true; return; }
      if (/^\|.*\|$/.test(line)) line = line.replace(/^\||\|$/g, '').split('|').map(function (c) { return c.trim(); }).join('  ');
      var title = /^第\s*[一二三四五六七八九十\d]+\s*题[\s　:：.、]*(.*)$/.exec(line);
      if (title) {
        seg.structured = true;
        section = 'core';
        if (title[1]) seg.title.push(title[1]);
        return;
      }
      if (/建议\s*\d+\s*分钟|^(?:基础题|选做题|附加题|必做题)|题意练习|有余力再练/.test(line) && line.length < 40) { seg.structured = true; return; }
      // 输入输出对照表：0000 1111 0F / 1010 0101 → A5
      var vector = /^([01]{4})\s*([01]{4})\s*(?:→|->|:|：)?\s*([0-9a-fA-F]{1,3}H?)$/.exec(line);
      if (vector) { seg.structured = true; seg.acceptance.push(vector[1] + ' ' + vector[2] + ' → ' + vector[3].toUpperCase()); return; }
      if (/^(?:高四位|低四位|输入|输出|显示|现象|开关|结果)(?:\s+(?:高四位|低四位|输入|输出|显示|现象|开关|结果))+$/.test(line)) {
        seg.structured = true; return;
      }
      if (line.length <= 50 && !/[。；;]/.test(line) && (line.match(/→|->/g) || []).length >= 2) { seg.structured = true; seg.acceptance.push('示意：' + line); return; }
      var label = lineLabel(line);
      var inherited = section;
      if (label) {
        seg.structured = true;
        inherited = label.kind;
        section = label.rest ? 'core' : label.kind;
        line = label.rest;
      }
      var sentences = line.split(/[，,](?=\s*(?:另记|备注\s*[:：]|供参考|此行仅用于标注))/)
        .join('。').match(/(?:!=|[^。！？!?；;])+[。！？?；;]?(?:!(?!=))?/g) || [];
      sentences.forEach(function (part) {
        var sentence = part.replace(/^\s+|\s+$/g, '');
        if (!sentence) return;
        var kind = sentenceKind(sentence, inherited, seg.structured);
        if (kind !== 'core') seg.structured = true;
        seg[kind].push(sentence.replace(/^(?:先做|第一步)\s*[:：]\s*/, ''));
      });
    });
    var join = function (list) { return list.join('\n'); };
    seg.coreText = join(seg.core);
    seg.variantText = join(seg.variant);
    // 匹配时去掉提示、交付、用时等元信息；先做的“热身步骤”不参与选模板，避免把“先翻转 D0”当主题。
    seg.matchText = [join(seg.title), seg.coreText, seg.variantText].filter(Boolean).join('\n');
    if (!seg.matchText.trim()) seg.matchText = String(question || '');
    seg.gapText = [seg.coreText].concat(seg.variant.map(function (v) { return '变形要求：' + v.replace(/^(?:第二遍|第二版)?[^：:]{0,12}变形要求\s*[:：]\s*/, ''); })).filter(Boolean).join('\n');
    if (!seg.structured || !seg.gapText.trim()) seg.gapText = String(question || '');
    return seg;
  }

  var negativePrefix = '(?:禁用|禁止(?:使用|接入)?|不得(?:使用|接入)?|不允许(?:使用|接入)?|不要使用|不使用|不接入|不传(?:到|给|入)?|不连(?:到|接)?|不用|不需要|无需|不接|去掉|不要用?|没用|无须|不含|没有|不带|不加|排除|无)\\s*(?:使用|接入|用到|采用|连接|用|接|显示)?\\s*';
  var hardwareName = '(?:8254|8259|8255|8251|adc0809|adc|dac|tlc7528|定时器|计数器|中断控制器|中断|并行接口|串口|数码管|矩阵键盘|键盘|拨码开关|开关|按键|单脉冲|kk[12]|led\\s*灯组|led\\s*灯|led|灯组|数据灯组|数据灯|指示灯|发光二极管|示波器|sram|' + outsidePeripheralRe.source.slice(1, -1) + ')';
  var excludedList = new RegExp(negativePrefix + '(' + hardwareName + '(?:\\s*(?:和|及|与|或|、)?\\s*' + hardwareName + ')*)', 'gi');
  var excludedPostfix = new RegExp('(' + hardwareName + '(?:\\s*(?:和|及|与|或|、)?\\s*' + hardwareName + ')*)\\s*(?:不接(?:入)?|不用|不使用|不需要|无需|不参与|不连(?:接)?|禁用|去掉|排除|免接)', 'gi');

  function stripNegatedHardware(text, excluded) {
    function collect(list) {
      if (!excluded) return;
      (list.match(new RegExp(hardwareName, 'gi')) || []).forEach(function (name) {
        if (excluded.indexOf(name) < 0) excluded.push(name);
      });
    }
    var step1 = String(text || '').replace(excludedList, function (match, list, offset, whole) {
      // “PC4=1 时禁止键盘”与“无开关/没有开关被选中时等待”均是运行时条件状态，绝非排除该硬件。
      // “不需要重新初始化 8259”是保留系统已初始化的 8259，绝非禁用 8259！
      var before = whole.slice(Math.max(0, offset - 28), offset);
      var after = whole.slice(offset + match.length, offset + match.length + 18);
      if (/(?:时|期间|状态下|按下后|按住后)\s*$/.test(before) || /(?:当|若|如果)[^。；;，,\n]*$/.test(before)) return match;
      if (/^(?:无|没有)\s*/.test(match) && /(?:被选中|选中|按下|有效|闭合|接通|同时|或|时|则|就|状态|输入|触发|拨)/.test(after)) return match;
      if (/8259/.test(list) && /(?:重新)?初始化/.test(match + after)) return match;
      collect(list);
      return ' ';
    });
    return step1.replace(excludedPostfix, function (match, list, offset, whole) {
      var before = whole.slice(Math.max(0, offset - 28), offset);
      if (/(?:时|期间|状态下|按下后|按住后)\s*$/.test(before) || /(?:当|若|如果)[^。；;，,\n]*$/.test(before)) return match;
      collect(list);
      return ' ';
    });
  }

  function checkExclusions(result, excluded) {
    if (!result.recipe || !excluded.length) return result;
    var names = [/8254|定时器|计数器/, /8259|中断/, /8255|并行接口/, /led|灯组|指示灯|数据灯|发光二极管/, /adc/, /dac|tlc7528/,
      /数码管/, /键盘/, /开关/, /8251|串口/, /sram/, /单脉冲|^按键$/];
    var conflicts = excluded.filter(function (name) {
      if (name === '示波器') return result.templateInfo && result.templateInfo.usesScope;
      if (/^kk[12]$/.test(name)) return result.wires.some(function (row) { return row[2].toLowerCase() === name + '+'; });
      return result.modules.some(function (m) { return names[m] && names[m].test(name); });
    });
    if (conflicts.length) result.gaps.unshift('当前方案仍使用题目排除的硬件或方式（' + conflicts.join('、') + '），请核对这部分代码与接线。');
    return result;
  }

  function wantsLoopback(text) {
    var cleaned = String(text || '').replace(/(?:不做|不用|不要|不进行|禁止|无|非)\s*(?:串口)?(?:回环|环回|自收自发|自发自收)/g, ' ');
    return /回环|环回|自收自发|自发自收|(?:txd.{0,16}rxd|rxd.{0,16}txd).{0,8}短接/.test(cleaned);
  }

  function hasRecipe(recipe, text) {
    if (recipe[3].length === 0) return false;
    var noDacCue = !/(?:tlc7528|dac\b|\bd\s*\/?\s*a\b|数模|锯齿|正弦|三角|阶梯|矩形)/.test(text);
    if (recipe[4].indexOf(5) >= 0 && /(?:8251|串口|txd)/.test(text) && noDacCue) {
      return false;
    }
    if (recipe[4].indexOf(5) >= 0 && /(?:8254|分频|方式\s*3|out[01])/.test(text) && /方波/.test(text) && noDacCue) {
      return false;
    }
    if (recipe[0] === 'E07B2' && !wantsLoopback(text) && /(?:不做|不用|不要|不进行|禁止|非)\s*(?:串口)?(?:回环|环回|自收自发|自发自收)/.test(text)) {
      return false;
    }
    return recipe[3].every(function (pattern) { return pattern.test(text); });
  }

  function excludedModuleSet(excluded) {
    var set = Object.create(null);
    if (!excluded || !excluded.length) return set;
    var names = [/8254|定时器|计数器/, /8259|中断/, /8255|并行接口/, /led|灯组|指示灯|数据灯|发光二极管/, /adc/, /dac|tlc7528/,
      /数码管/, /键盘/, /开关/, /8251|串口/, /sram/, /单脉冲|^按键$|^kk[12]$/];
    excluded.forEach(function (rawName) {
      var name = String(rawName || '').toLowerCase();
      names.forEach(function (re, idx) {
        if (re.test(name)) set[idx] = true;
      });
    });
    return set;
  }

  function stripNonPeripheralContext(text) {
    return String(text || '')
      .replace(/(?:系统)?(?:ir4|irq4|mir4)[^，,。；;\n]{0,18}(?:供|给|用于|为|被|接)?\s*(?:系统|调试|主机|pc)?\s*串口(?:使用|占用|通信|调试)?/gi, ' ')
      .replace(/(?:保留|维持|保护|不(?:要|得|能|改(?:变)?|破坏)屏蔽|勿屏蔽|保持)[^，,。；;\n]{0,14}(?:系统|调试)?\s*串口[^，,。；;\n]{0,12}(?:ir4|irq4|mir4)?/gi, ' ')
      .replace(/(?:系统|调试|板载)?串口(?:已)?(?:占用|使用|固定使用)\s*(?:ir4|irq4|mir4)/gi, ' ')
      .replace(/(?:按(?:下)?\s*)?(?:pc|电脑|主机)?(?:键盘)?\s*(?:esc|任意键|q键?)\s*(?:键)?\s*(?:退出|结束|返回\s*dos)/gi, ' ')
      .replace(/(?:不需要|无需|不用|不必)\s*(?:重新)?(?:初始化|配置)\s*8259/gi, '系统已初始化8259');
  }

  function stripIr4SerialContext(text) {
    return stripNonPeripheralContext(text);
  }

  function detectedModules(text) {
    var cleanText = stripIr4SerialContext(text)
      .replace(/(?:共[阴阳]极?\s*)?(?:七段|7\s*段)?\s*led\s*(?:七段|7\s*段)?(?:数码管|数码显示器|数码显示管|显示器|显示管)/g, '数码管')
      .replace(/(?:七段|7\s*段)\s*led(?![\s]*(?:灯|点阵))/g, '数码管')
      .replace(/单(?:次)?脉冲开关|脉冲开关/g, '单脉冲');
    // 数据位操作（如“将 D3 清零/置1”）在无 LED 灯语境时指的是字节位，而非 LED 灯组
    if (!/led|亮灯|点灯|控灯|灯组|数据灯|指示灯|发光二极管|流水灯|跑马灯|灯亮|灯灭|全亮|全灭|八灯|灯显示/.test(cleanText)) {
      cleanText = cleanText.replace(/(?:将|把)\s*d([0-7])\s*(清零|置\s*[01]|置高|置低|取反)/gi, '将第$1位$2');
    }
    var noDacCue = !/(?:tlc7528|dac\b|\bd\s*\/?\s*a\b|数模|锯齿|正弦|三角波|阶梯|矩形)/.test(cleanText);
    var audioOnlySquare = /(?:蜂鸣器|扬声器|电子琴|发声|音阶|音符|\bspk\b)/.test(cleanText) && noDacCue && !/示波器/.test(cleanText);
    var pitOnlySquare = /(?:8254|分频|方式\s*3|out[01])/.test(cleanText) && /方波/.test(cleanText) && noDacCue;
    var serialOnlyWave = /(?:8251|串口|txd)/.test(cleanText) && /波形/.test(cleanText) && noDacCue;
    var keyCleaned = cleanText.replace(/(?:\bpc(?!\s*[0-7])|电脑|主机|控制台)[^，,。；;\n]{0,8}键盘/g, '控制台');
    var singleKeyToggle = /(?:单脉冲|kk[12])/.test(cleanText) ||
      (!/矩阵|键盘/.test(keyCleaned) && /(?:通过|每次|每)?按(?:一下|一次)?按键|(?:按键(?:循环)?切[换]?|切换一次)/.test(cleanText));
    var serialOrSwNoAdc = !/adc0809|adc\b|\ba\s*\/?\s*d\b|模数|电压|模拟|\badj\b|\beoc\b|\bin[0-7]\b|电位器|温度/.test(cleanText) &&
      /(?:8251|串口|开关|拨码|按键|键盘|\bk[0-7]\b)/.test(cleanText);
    var dacVoltageOut = /(?:tlc7528|dac\b|\bd\s*\/?\s*a\b|数模)/.test(cleanText) &&
      !/adc0809|adc\b|\ba\s*\/?\s*d\b|模数|采(?:样(?!点)|集)|\badj\b|\beoc\b|\bin[0-7]\b|电位器|模拟输入/.test(cleanText);
    var switchOnlyCapture = serialOrSwNoAdc;
    var segTrafficOnly = /交通灯|交通信号|红绿灯/.test(cleanText) && segments.test(cleanText) && !/\bled\b|灯组|数据灯|指示灯|(?:^|[^a-z0-9])[dl][0-7](?![0-9a-fh])/.test(cleanText);
    var segLightOnly = (segments.test(cleanText) || /六位布局|秒计时器|倒计时|正计时/.test(cleanText)) && !/led|亮灯|点灯|控灯|灯组|数据灯|指示灯|发光二极管|流水灯|跑马灯|灯态|灯码|灯亮|灯灭|八灯|灯显示|(?:^|[^a-z0-9])[dl][0-7](?![0-9a-fh])|(?:^|[^交通信号红绿])灯(?:从|往|向|逐|依|亮|灭|闪|移)|(?:[一二三四五六七八\d]|这|那|每|下|上)盏灯/.test(cleanText);
    var list = hardware.reduce(function (acc, entry, index) {
      if (index === 3 && (segTrafficOnly || segLightOnly)) return acc;
      if (index === 4 && (dacVoltageOut || switchOnlyCapture)) return acc;
      if (index === 5 && (audioOnlySquare || pitOnlySquare || serialOnlyWave)) return acc;
      if (index === 7) {
        if (/矩阵|键盘|退格|按键输入/.test(keyCleaned) || (/清屏/.test(keyCleaned) && !/控制台|串口|8251|空格清屏|kk[12]|单脉冲/.test(keyCleaned))) {
          acc.push(index);
        }
        return acc;
      }
      if (index === 11) {
        if (singleKeyToggle) acc.push(index);
        return acc;
      }
      if (entry[1].test(cleanText)) acc.push(index);
      return acc;
    }, []);
    function pushMod(m) {
      if (list.indexOf(m) === -1) list.push(m);
    }
    var noSegCue = /(?:不用|不需要|无需|不接|无)\s*数码管/.test(cleanText);
    var noPitCue = /(?:不用|不需要|无需|不接|无)\s*8254|软件延时/.test(cleanText);
    var noPicCue = /(?:不用|不需要|无需|不接|不传到|不进)\s*(?:8259|中断)|查询方式/.test(cleanText);
    var isTimerApp = /(?:倒计时|正计时|秒计时器|间歇计时|剩余秒数|剩余时间|屏上只显示整数秒)/.test(cleanText) && list.indexOf(3) === -1;
    // 倒计时/正计时/秒计时器隐含 8254、数码管与矩阵键盘
    if (isTimerApp) {
      if (!noSegCue) pushMod(6);
      if (!noPitCue) pushMod(0);
      if (/(?:分钟|按\s*[a-f]\b|(?:^|[\s，,。；;])[a-f]\s*(?:启动|暂停|取消|退出|确认|增加|恢复)|暂停|启动|输入|纯秒数|倒计时)/.test(cleanText) &&
          !/(?:不用|无)\s*(?:矩阵|键盘)/.test(cleanText)) {
        pushMod(7);
      }
    }
    // 矩阵键盘做显示/历史/密码/编辑/锁定/纯秒数录入时隐含数码管（但若明确输出到 LED 灯组则不强行推断数码管）
    if (list.indexOf(7) >= 0 && list.indexOf(3) === -1 && !noSegCue &&
        /(?:显示|历史|清屏|屏上|密码|录入|编辑|锁定|六位|倒计时|正计时|计时器|纯秒数)/.test(cleanText)) {
      pushMod(6);
    }
    if (list.indexOf(7) >= 0 && /纯秒数/.test(cleanText) && /启动/.test(cleanText) && !noPitCue) {
      pushMod(0);
    }
    // 8251 串口在 TDX-PITE 上使用 8254 CH2 提供波特率时钟（除非明确排除 8254）
    if (list.indexOf(9) >= 0 && !noPitCue && !/(?:5\s*片选|五个片选|五片选|各自独立|各占一个独立片选)/.test(cleanText)) {
      pushMod(0);
    }
    // 明确给出周期采样/周期触发频率（如“每 0.625 秒采一次”）隐含 8254
    if (list.indexOf(0) === -1 && !noPitCue &&
        /(?:每(?:隔)?\s*(?:半|\d+(?:\.\d+)?)\s*(?:毫秒|ms\b|秒|s\b)|以\s*\d+(?:\.\d+)?\s*hz\s*(?:的)?节拍)/.test(cleanText)) {
      pushMod(0);
    }
    // 单脉冲按键（除非明确只接 CLK0 计数且不用中断）与 8254 定时节拍（非纯方波/软件延时）均经主片 8259
    if (list.indexOf(11) >= 0 && !noPicCue) {
      pushMod(1);
    }
    if (list.indexOf(0) >= 0 && !noPicCue &&
        /(?:每(?:隔|个)?\s*(?:半|\d+(?:\.\d+)?)\s*(?:毫秒|ms\b|秒|s\b)|节拍|每拍|倒计时|正计时|间歇计时|定时采|触发一次|以\s*\d+(?:\.\d+)?\s*hz\s*(?:的)?节拍|按定时采|每秒采)/.test(cleanText) &&
        !/(?:仅|只)(?:输出|产生)?[^，,。；;\n]{0,8}方波/.test(cleanText)) {
      pushMod(1);
    }
    // 8255 读取并行输入值并驱动 LED（无其他数字输入外设时）默认输入来自拨码开关
    if (list.indexOf(2) >= 0 && list.indexOf(3) >= 0 && list.indexOf(8) === -1 &&
        /8255\s*输入|读\s*8255|并行口输入/.test(cleanText) &&
        list.indexOf(4) === -1 && list.indexOf(7) === -1 && list.indexOf(9) === -1 && list.indexOf(10) === -1) {
      pushMod(8);
    }
    // 多盏 LED 控制（移位、计数、灯组、D0..D7、八灯等）在 TDX-PITE 上经由 8255(2) 驱动
    if (list.indexOf(3) >= 0 && list.indexOf(2) === -1 &&
        /(?:移位|左移|右移|流水|跑马|八灯|灯组|灯显示|灯码|二进制|计数|高半组|低半组|全灭|全亮|熄灭|翻转|(?:^|[^a-z0-9])[dl][0-7](?![0-9a-fh]))/.test(cleanText) &&
        !/单盏\s*led\s*直连|直接接\s*out[01]/.test(cleanText)) {
      pushMod(2);
    }
    // 数码管(6)、矩阵键盘(7)、拨码开关(8) 在 TDX-PITE 上都经由 8255(2) 接口连接；
    // 单盏 LED 可能直接由 8254 OUT 驱动，不强行推断 8255。
    if (list.indexOf(2) === -1 && (list.indexOf(6) >= 0 || list.indexOf(7) >= 0 || list.indexOf(8) >= 0)) {
      pushMod(2);
    }
    list.sort(function (a, b) { return a - b; });
    return list;
  }

  // 改编题常先抄原参数，再单独写“把周期改为…”。只在同一字段内取明确的新值。
  function editedSetting(text, field, value) {
    var pattern = new RegExp('(?:' + field + ')\\s*' + revisionVerb + '\\s*(' + value + ')', 'g');
    var revised, match;
    while ((match = pattern.exec(text))) revised = match[1];
    return revised;
  }

  function secondsIn(text) {
    var revised = editedSetting(text, '周期|间隔|定时', '[+\\-−]?(?:\\d*\\.)?\\d+\\s*(?:毫秒|ms\\b|秒钟?|s\\b)');
    if (revised) text = '每隔' + revised;
    var ms = /(?:每隔|每|以|按|周期\s*(?:为|设为)?|间隔\s*(?:为|设为)?|产生|定时)\s*(?:大约|大概|约)?\s*([+\-−]?(?:\d+(?:\.\d+)?|\.\d+))\s*(?:毫秒|ms\b)/.exec(text);
    if (!ms) ms = /([+\-−]?(?:\d+(?:\.\d+)?|\.\d+))\s*(?:毫秒|ms\b)\s*[一1]?\s*拍/.exec(text);
    if (ms) return Number(ms[1].replace('−', '-')) / 1000;
    var period = /(?:每隔|每|周期\s*(?:为|设为)?|间隔\s*(?:为|设为)?|定时\s*(?:为|设为)?|计时(?=\s*\d))\s*(?:大约|大概|约)?\s*([+\-−]?(?:\d+(?:\.\d+)?|\.\d+)|半|[零一二两三四五六七八九十])?\s*(?:秒钟?|s\b)/.exec(text);
    if (!period) period = /(?:产生|输出|设置|设为)?\s*(?:一个|大约|大概|约)?\s*([+\-−]?(?:\d+(?:\.\d+)?|\.\d+)|半|[零一二两三四五六七八九十])\s*(?:秒钟?|s\b)\s*(?:的)?\s*(?:[^\d，,。；;\n]{0,4})?(?:周期|定时|中断|节拍|间隔|方波|脉冲)/.exec(text);
    if (period) {
      var numbers = {'零': 0, '一': 1, '二': 2, '两': 2, '三': 3, '四': 4, '五': 5, '六': 6, '七': 7, '八': 8, '九': 9, '十': 10, '半': .5};
      return period[1] ? Object.prototype.hasOwnProperty.call(numbers, period[1]) ? numbers[period[1]] : Number(period[1].replace('−', '-')) : 1;
    }
    var hz = /(?:以|按|频率\s*(?:为|设为)?|产生)\s*(\d+(?:\.\d+)?)\s*hz\b(?=\s*(?:的)?\s*(?:频率|触发|定时|中断|节拍|周期|刷新|计数|更新|闪|移))/.exec(text);
    if (hz) {
      var freq = Number(hz[1]);
      return freq > 0 ? 1 / freq : 0;
    }
    var bareSec = /(?:^|[\s，,])(\d+(?:\.\d+)?|\.\d+)\s*s\b/.exec(text);
    if (bareSec && /8254|定时|中断|来回|移动|闪烁|计数/.test(text) && !/第\s*\d/.test(text)) {
      var bs = Number(bareSec[1]);
      if (bs > 0 && bs <= 60) return bs;
    }
    return null;
  }

  function chipSlot(text, nameRe, fallback) {
    var match = new RegExp('(?:' + nameRe + ')[^,，。；;、\\n]{0,12}?(?:接(?:到)?|用|选|为|=|：|:)\\s*ioy\\s*([+\\-−]?\\d+(?:\\.\\d+)?)\\b(?!\\.[\\d])').exec(text);
    if (!match) match = new RegExp('ioy\\s*([+\\-−]?\\d+(?:\\.\\d+)?)\\s*(?:接(?:到|至)?|分配给|留给|作为|给|→|->)\\s*(?:' + nameRe + ')').exec(text);
    if (match) return Number(match[1].replace('−', '-'));
    var baseMatch = new RegExp('(?:' + nameRe + ')[^,，。；;、\\n]{0,14}?(?:基址|端口(?:基址|地址)?|地址|接(?:到)?|用|设为|改为|为|=|：|:)\\s*0?(6[048c]0)h\\b').exec(text);
    if (baseMatch) {
      var baseMap = { '600': 0, '640': 1, '680': 2, '6c0': 3 };
      var mapped = baseMap[baseMatch[1].toLowerCase()];
      if (mapped !== undefined) return mapped;
    }
    return fallback;
  }

  var wiringChips = {
    '8255': '\\b8255\\b|并行口|并行接口',
    '8254': '\\b8254\\b',
    '8251': '\\b8251\\b|串口',
    'ADC0809': '\\badc(?:0809)?\\b',
    'TLC7528': '\\btlc7528\\b|\\bdac\\b'
  };

  function specifiedSlot(text, names) {
    var device = '(?:' + names + ')';
    var slot = 'ioy\\s*([0-9]+)\\b(?![.0-9])';
    var match = new RegExp(device + '\\s*(?:\\(|(?:的\\s*)?(?:cs|片选)\\s*)?' +
      '(?:固定(?:为|接)?|必须(?:接|用)|使用|接(?:到|至)?|用|分配到|为|=|:|→|->)?\\s*' + slot).exec(text);
    if (!match) {
      match = new RegExp(slot + '\\s*(?:接(?:到|至)?|分配给|留给|给|→|->|=|:)\\s*' + device).exec(text);
    }
    return match ? Number(match[1]) : null;
  }

  function specifiedSlots(text) {
    var slots = {};
    Object.keys(wiringChips).forEach(function (chip) {
      var slot = specifiedSlot(text, wiringChips[chip]);
      if (slot !== null) slots[chip] = slot;
    });
    return slots;
  }

  function specifiedIrqLinks(text) {
    var links = [];
    var signal = '(kk[12]|out[0-2]|eoc)\\b\\+?';
    var mir = '(mir[67]|irq[67]|ir[67])\\b';
    var forward = new RegExp('\\b' + signal + '\\s*(?:接(?:到|至)?|接入|连(?:到|至)?|→|->|\\()\\s*' + mir, 'g');
    var reverse = new RegExp('\\b' + mir + '\\s*(?:接(?:到|至)?|接入|连(?:到|至)?|←|<-|来自)\\s*' + signal, 'g');
    var match;
    function add(from, irq) {
      from = from.toUpperCase().replace(/^(KK[12])\+?$/, '$1+');
      var to = 'MIR' + irq.slice(-1);
      if (!links.some(function (link) { return link[0] === from && link[1] === to; })) links.push([from, to]);
    }
    while ((match = forward.exec(text))) add(match[1], match[2]);
    while ((match = reverse.exec(text))) add(match[2], match[1]);
    return links;
  }

  function verifySpecifiedWiring(result, text) {
    var notes = [];
    var requested = specifiedSlots(text);
    var info = window.tdxEngine.inspectTemplate(result.recipe[0], result.source);
    var selectRows = result.wires.filter(function (row) { return /^IOY[0-3]$/.test(row[2]) && row[3] === 'CS'; });
    Object.keys(requested).forEach(function (chip) {
      var wanted = 'IOY' + requested[chip];
      var label = chip.toLowerCase();
      var row = selectRows.filter(function (wire) { return wire[1].toLowerCase().indexOf(label) >= 0; })[0];
      var assigned = row && row[2];
      var codeChip = info.chipMap[chip];
      var occupant = selectRows.filter(function (wire) { return wire[2] === wanted && wire !== row; })[0];
      if (assigned === wanted && !occupant && (!codeChip || 'IOY' + codeChip.slot === wanted)) return;
      var status = assigned ? '当前接线为 ' + assigned : '当前接线缺少该芯片的片选';
      if (codeChip && 'IOY' + codeChip.slot !== assigned) status += '，ASM 端口对应 IOY' + codeChip.slot;
      if (occupant) status += '，' + wanted + ' 已被 ' + occupant[1] + ' 占用';
      notes.push(chip + ' 题面指定 ' + wanted + '，' + status + '。');
    });
    var irqRows = result.wires.filter(function (row) { return /^MIR[67]$/.test(row[3]); });
    specifiedIrqLinks(text).forEach(function (link) {
      var row = irqRows.filter(function (wire) { return wire[2] === link[0] && wire[3] === link[1]; })[0];
      var occupant = irqRows.filter(function (wire) { return wire[3] === link[1] && wire[2] !== link[0]; })[0];
      if (row && !occupant) return;
      var alternate = irqRows.filter(function (wire) { return wire[2] === link[0]; })[0];
      var status = alternate ? '当前接 ' + alternate[3] : '当前接线缺少该连线';
      if (occupant) status += '，' + link[1] + ' 已接 ' + occupant[2];
      notes.push('题面指定 ' + link[0] + ' → ' + link[1] + '，' + status + '。');
    });
    if (notes.length) {
      result.wiringConflicts = notes;
      var heading = '当前为参考接线，请先核对题面指定的片选和中断线。';
      result.wiringNotes = [heading].concat(notes, result.wiringNotes);
      result.gaps = notes.concat(result.gaps);
    }
  }

  function baudIn(text) {
    var revised = editedSetting(text, '波特率', '[+\\-]?(?:\\d*\\.)?\\d+(?![\\d.neo])');
    if (revised) return Number(revised);
    var m = /(?:^|[^\w.+-])([+-]?\d+(?:\.\d+)?)\s*(?:bps\b|波特率?|b\/s\b)/.exec(text);
    if (!m) m = /(?:波特率|baud\s*rate)\s*(?:改为|设为|调整为|为|=|:)?\s*([+-]?\d+(?:\.\d+)?)(?![\d.neo])/.exec(text);
    if (!m) m = /\b(1200|2400|4800|9600|19200)\s*[、,/，\s]\s*[5-8][neo][12]\b/i.exec(text);
    return m ? Number(m[1]) : null;
  }

  function frameIn(text) {
    var revised = editedSetting(text, '帧格式', '[5-8][neo][12]');
    if (revised) return revised.toUpperCase();
    var m = /\b(\d[neo]\d)\b/i.exec(text);
    if (m) return m[1].toUpperCase();
    var parity = /偶校验/.test(text) ? 'E' : (/奇校验/.test(text) ? 'O' : (/无校验/.test(text) ? 'N' : null));
    if (!parity) return null;
    var dataBits = /([5678])\s*位\s*数据/.exec(text) || /数据位\s*(?:为|=|:)?\s*([5678])/.exec(text);
    var stopBits = /([12])\s*位\s*停止/.exec(text) || /停止位\s*(?:为|=|:)?\s*([12])/.exec(text);
    var d = dataBits ? dataBits[1] : '8';
    var s = stopBits ? stopBits[1] : '1';
    return d + parity + s;
  }

  function serialTransferIn(text) {
    var address = '(0?[0-9a-f]{1,4})h\\b';
    var zeroSegment = '0000h?\\s*:\\s*';
    var pair = new RegExp('(?:从|由|自)\\s*' + zeroSegment + address +
      '[ \\t]*[,，]?[ \\t]*(?:(?:自环)?(?:接收后)?(?:写|存|送|传|回)\\s*)?(?:到|至|入|进|→|->)\\s*(?:' + zeroSegment + ')?' + address).exec(text);
    var source = pair || new RegExp('(?:从|源(?:数据)?(?:地址|区)(?:为|从|起于|:|=)?)\\s*' + zeroSegment + address).exec(text);
    var destination = !pair && new RegExp('(?:存到|存至|存入|写到|写至|写进|写入|(?:目的|接收|目标)(?:地址|区)(?:为|从|起于|:|=)?)\\s*' +
      zeroSegment + address).exec(text);
    var length = /(?:回环|收发|自发自收|自收自发|传输|发送|读取|字节数|长度)\s*(?:为|设为|改为|:|=)?\s*([+\-]?\d+(?:\.\d+)?)\s*(?:个\s*)?字节/.exec(text) ||
      /(?:^|[，,。；;\s:])([+\-]?\d+(?:\.\d+)?)\s*(?:个\s*)?字节\s*(?:由\s*8251\s*(?:来|做)?|通过\s*8251\s*(?:来|做)?|经\s*8251\s*(?:来|做)?)?\s*(?:回环|自收自发|自发自收)/.exec(text);
    var printOutcome = /(?:打印|输出|显示)[^。；;\n]{0,24}\bok\b[^。；;\n]{0,12}\ber\b|\bok\b[^。；;\n]{0,24}\ber\b[^。；;\n]{0,8}(?:打印|显示)/.test(text);
    var compare = printOutcome || /(?:逐字节|逐字符|逐个)[^。；;\n]{0,22}(?:比较|比对|核对|判断.{0,8}一致)|(?:核对|比较|比对)(?:收发|发送与接收)|(?:收发|发送与接收).{0,8}(?:是否)?一致/.test(text);
    return {
      serialSrcOff: source ? parseInt(source[1], 16) : null,
      serialDstOff: pair ? parseInt(pair[2], 16) : destination ? parseInt(destination[1], 16) : null,
      serialCount: length ? Number(length[1]) : null,
      printOutcome: printOutcome,
      compare: compare
    };
  }

  function describeSerialTransfer(result, text, params) {
    var requested = serialTransferIn(text);
    var fields = [
      ['串口波特率', baudIn(text), params.baud, ' bps'],
      ['串口帧格式', frameIn(text), params.frameMode, ''],
      ['源地址', requested.serialSrcOff, params.serialSrcOff, 'offset'],
      ['目的地址', requested.serialDstOff, params.serialDstOff, 'offset'],
      ['回环长度', requested.serialCount, params.serialCount, ' 字节']
    ];
    if (requested.compare) fields.push(['逐字节比较', '逐字节核对', params.serialCompare ? '逐字节核对' : '待实现', '']);
    if (requested.printOutcome) fields.push(['结果显示', 'OK / ER', params.serialPrintOutcome ? 'OK / ER' : '待实现', '']);
    result.serialComparison = fields.filter(function (field) {
      return field[1] !== null;
    }).map(function (field) {
      function formatted(value) {
        if (value === null) return '未确认';
        return field[3] === 'offset' ? '0000:' + window.tdxEngine.formatAsmHex(value, 4).replace(/^0(?=[A-F][0-9A-F]{3}H$)/, '') :
          value + field[3];
      }
      return { label: field[0], requested: formatted(field[1]), actual: formatted(field[2]), matches: field[1] === field[2] };
    });
    return result.serialComparison.filter(function (item) { return !item.matches; }).map(function (item) {
      return item.label + '要求 ' + item.requested + '，当前方案 ' + item.actual + '。';
    });
  }

  function serialModeGaps(result, text, params) {
    var gaps = [];
    var loopWiring = result.wires.some(function (row) { return row[2] === 'TXD' && row[3] === 'RXD'; });
    if (!loopWiring) return gaps;
    if (/(?:等到|遇到|收到|收到.{0,4})\s*(?:cr\b|回车|0?dh\b)|(?:cr\b|回车|0?dh\b).{0,8}不计入/.test(text)) {
      var length = params && params.serialCount;
      gaps.push((length ? '当前回环程序固定收发 ' + length + ' 字节。' : '当前回环程序采用固定流程。') +
        '遇到 CR 停止、排除 CR 和接收计数的逻辑需另写。');
    }
    if (/超时[^。；;\n]{0,30}(?:重发|重试)|(?:重发|重试)[^。；;\n]{0,10}(?:次|失败)/.test(text)) {
      gaps.push('当前回环程序未实现题面指定的超时重发次数与失败处理。');
    }
    if (/(?:只接收[^。；;\n]{0,24}不发送|无需自收自发|禁止自收自发|无请求时不|收到[^。；;\n]{0,18}才(?:采样|发送|回传))/.test(text)) {
      gaps.push('当前接线短接 TXD 与 RXD。题面要求外部接收或命令触发，需调整接线并补充接收处理。');
    }
    if (/反向写|逆序写|倒序写/.test(text)) {
      gaps.push('当前模板不处理题面指定的反向写入，请核对接收缓冲区的起点和写入方向。');
    }
    return gaps;
  }

  function appliedSerialSettings(phrase, params) {
    return phrase.split(/\s*[,，、]\s*/).every(function (setting) {
      if (/^(?:把|将)?\s*(?:波特率|baud\s*rate)\s*(?:改为|设为|调整为|为|=|:)?\s*\d+\s*(?:bps|波特|b\/s)?$/.test(setting)) {
        return baudIn(setting) === params.baud;
      }
      if (/^(?:(?:帧格式)\s*(?:改为|设为|为|=|:)?\s*)?[5-8][neo][12]$/.test(setting)) {
        return frameIn(setting) === params.frameMode;
      }
      return false;
    });
  }

  function voltIn(text) {
    var revised = editedSetting(text, '阈值', '[+\\-−]?(?:\\d*\\.)?\\d+\\s*(?:伏|v\\b)');
    if (revised) text = '阈值' + revised;
    var m = /(?:报警阈值|阈值|超过|大于|高于|低于|小于|不低于|不高于|不超过|报警)[^,，。；;、\d+.−\n-]{0,12}?([+−-]?(?:\d+(?:\.\d+)?|\.\d+))\s*(?:v\b|伏)/.exec(text);
    if (!m) m = /(?:^|[^\d.+−-])([+−-]?(?:\d+(?:\.\d+)?|\.\d+))\s*(?:v\b|伏)\s*(?:阈值|报警|超限)/.exec(text);
    return m ? Number(m[1].replace('−', '-')) : null;
  }

  function pressCountIn(text) {
    var m = /按(?:满|下|动)?\s*(?:['"‘’“”「」]?kk1\s*\+?['"‘’“”「」]?\s*)?([+-]?\d+(?:\.\d+)?)\s*次/.exec(text);
    if (!m) m = /计满\s*([+-]?\d+(?:\.\d+)?)\s*(?:个)?(?:脉冲|次)/.exec(text);
    return m ? Number(m[1]) : null;
  }

  function timerClockMismatch(text) {
    var re = /(?:^|[^\d.])(\d+(?:\.\d+)?)\s*(mhz|khz)\b/g;
    var match;
    while ((match = re.exec(text)) !== null) {
      var khz = Number(match[1]) * (match[2] === 'mhz' ? 1000 : 1);
      if (khz === 18.432) continue;
      var before = text.slice(Math.max(0, match.index - 12), match.index + 1);
      var after = text.slice(match.index + match[0].length, match.index + match[0].length + 12);
      // 忽略“产生 1kHz 方波 / 输出 1kHz 蜂鸣器”等目标输出频率表述
      if (/(?:产生|输出|发出|驱动|合成)\s*$/.test(before) && /^\s*(?:方波|脉冲|信号|音频|蜂鸣|声音|音调|频率)/.test(after)) {
        continue;
      }
      if (/(?:clk\d?|时钟|晶振|基准|板载|输入)\s*(?:接|为|用|=|:)?\s*$/.test(before) ||
          /^\s*(?:时钟|晶振|接\s*clk|输入)/.test(after) ||
          match[2] === 'mhz') {
        return true;
      }
    }
    return false;
  }

  function extractPromptParams(text, templateInfo) {
    var out = { slots: {}, explicitSlots: {}, warnings: [] };
    if (!templateInfo) return out;
    var slotPatterns = {
      '8255': '8255|并行口|数码管',
      '8254': '8254|定时|计数器',
      '8251': '8251|串口',
      'ADC0809': 'adc0809|adc|模数',
      'TLC7528': 'tlc7528|dac|数模'
    };
    templateInfo.chips.forEach(function (chip) {
      var found = specifiedSlot(text, wiringChips[chip.key]);
      if (found === null) found = chipSlot(text, slotPatterns[chip.key], null);
      if (found !== null) {
        if (found >= 0 && found <= 3 && found % 1 === 0) {
          out.explicitSlots[chip.key] = found;
          if (found !== chip.slot) out.slots[chip.key] = found;
        } else {
          out.warnings.push(chip.label + ' 的片选 IOY' + found + ' 超出 IOY0–IOY3，沿用模板片选。');
        }
      }
    });
    // 若题面指定的片选占用了模板内其他未固定芯片的旧片选，自动将其避让到空闲 IOY 槽位
    if (Object.keys(out.slots).length > 0 && templateInfo.chips.length > 1) {
      var usedAfter = {};
      templateInfo.chips.forEach(function (c) {
        if (Object.prototype.hasOwnProperty.call(out.explicitSlots, c.key)) {
          usedAfter[out.explicitSlots[c.key]] = c.key;
        }
      });
      templateInfo.chips.forEach(function (c) {
        if (Object.prototype.hasOwnProperty.call(out.explicitSlots, c.key)) return;
        if (!usedAfter[c.slot]) {
          usedAfter[c.slot] = c.key;
        } else {
          var freeIdx;
          for (freeIdx = 0; freeIdx <= 3; freeIdx += 1) {
            if (!usedAfter[freeIdx]) {
              out.slots[c.key] = freeIdx;
              usedAfter[freeIdx] = c.key;
              break;
            }
          }
        }
      });
    }
    if (templateInfo.params.pitSec !== null) {
      var sec = secondsIn(text);
      if (timerClockMismatch(text)) {
        out.warnings.push('题面时钟与模板 18.432 kHz 不一致，周期保留模板值，请核对接线与初值。');
      } else if (sec !== null) {
        out.pitSec = sec;
      }
    }
    if (templateInfo.params.baud !== null) {
      var b = baudIn(text);
      if (b !== null) {
        if (window.tdxEngine.BAUD_DIVISORS[b]) out.baud = b;
        else out.warnings.push('当前模板不支持自动改写 ' + b + ' bps，沿用模板波特率。');
      }
    }
    if (templateInfo.params.frameMode !== null) {
      var fm = frameIn(text);
      if (fm !== null) {
        if (window.tdxEngine.FRAME_MODES[fm]) out.frameMode = fm;
        else out.warnings.push('当前模板不支持自动改写 ' + fm + '，沿用模板帧格式。');
      }
    }
    if (templateInfo.params.alarmVolt !== null) {
      var v = voltIn(text);
      if (v !== null) out.alarmVolt = v;
    }
    if (templateInfo.params.hiLimit !== null) {
      var hiLimM = /(?:上限|大于(?:或?等于)?|超过|高于|>=|≥)\s*0?([0-9a-f]{2})h\b/i.exec(text);
      if (hiLimM) out.hiLimit = parseInt(hiLimM[1], 16);
    }
    if (templateInfo.params.loLimit !== null) {
      var loLimM = /(?:下限|小于(?:或?等于)?|低于|<=|≤)\s*0?([0-9a-f]{2})h\b/i.exec(text);
      if (loLimM) out.loLimit = parseInt(loLimM[1], 16);
    }
    if (templateInfo.params.alarmLimit !== null) {
      var lim = /(?:满|达到|超过|大于(?:或等于)?|>=|≥|上限(?:为|设为)?)\s*(\d+(?:\.\d+)?)\s*(?:件|个|次)/.exec(text);
      if (lim) out.alarmLimit = Number(lim[1]);
    }
    if (templateInfo.params.highTemp !== null) {
      var hiT = /(?:高于|超过|大于(?:或等于)?|高温(?:阈值)?(?:为|设为)?)\s*(\d+(?:\.\d+)?)\s*(?:度|℃)/.exec(text);
      if (hiT) out.highTemp = Number(hiT[1]);
    }
    if (templateInfo.params.lowTemp !== null) {
      var loT = /(?:低于|小于(?:或等于)?|低温(?:阈值)?(?:为|设为)?)\s*(\d+(?:\.\d+)?)\s*(?:度|℃)/.exec(text);
      if (loT) out.lowTemp = Number(loT[1]);
    }
    if (templateInfo.params.pressCount !== null) {
      var pc = pressCountIn(text);
      if (pc !== null) out.pressCount = pc;
    }
    if (templateInfo.params.softDiv !== null) {
      var ticks = /(?:软件|中断|节拍)[^。；;\n]{0,18}?(?:累[计加]|计数|数到)[满到]?\s*(\d+)\s*(?:拍|次|个节拍)/.exec(text);
      var flipPeriod = /(?:每隔|每满|每|计数满|累计满|累加满)\s*(\d+(?:\.\d+)?|[一二两三四五六七八九十])\s*秒[^，,。；;\n]{0,16}(?:翻转|取反|亮灭)/.exec(text);
      var sd = ticks ? Number(ticks[1]) : flipPeriod ? secondsIn('每' + flipPeriod[1] + '秒') : null;
      if (sd !== null) out.softDiv = sd;
    }
    if (templateInfo.params.flashCount !== null) {
      var flashes = /闪烁\s*(\d+(?:\.\d+)?)\s*次/.exec(text);
      if (flashes) out.flashCount = Number(flashes[1]);
    }
    if (templateInfo.params.digits6 !== null) {
      var d6 = /(?:学号|预填|初始(?:数字|显示)?|显示)[^0-9\n]{0,12}?(\d{6})(?!\d)/.exec(text);
      if (d6) out.digits6 = d6[1];
    }
    return out;
  }

  var variantFeatures = {
    V01K23: [/k3\s*[:：、/和]\s*k2/, /查表|00h.*f0h.*0fh.*ffh/],
    E01O2: [switches, /^(?![\s\S]*(?:数码管|七段|加数|相加|求和|交换|互换))/, /低[四4]位|低半字节/, /高[四4]位|高半字节/, /选[择]?|切换|k0\s*(?:=|为|是|控制|决定|选择|高电平|低电平)|分别显示|还是/],
    P02CHK: [sram, /回读|读回/, /校验|比对|比较/],
    V05WAVE: [dac, /占空比/, /阶梯/, /轮换|紧接着|交替/],
    C569GEN: [timed, dac, /256\s*hz|64\s*点/, /中断|mir7/, /^(?![\s\S]*(?:占空比|pwm|阶梯波?[^，,。；;\n]{0,6}(?:阶数|台阶)|台阶数|阶数|倍频|频率档位|档位))/],
    C0205DAC: [sram, dac, /波表|样点表|采样点|查表/],
    C0110LCK: [/倒计时|剩余时间/, /pc\s*4|拨码/, /锁[住定键]|键盘锁|(?:禁止|禁用|屏蔽|锁住)[^，。；;\n]{0,8}键盘/],
    C0310EXT: [/倒计时|剩余时间/, /kk1|mir6/, /暂停|继续/],
    C0407SER: [adc, serial, /打印|输出区|屏幕|控制台|十六进制|hex/, /^(?![\s\S]*(?:数码管|段码|七段|报警|告警|超限|超过|达到|99h|3(?:\.0+)?\s*(?:v|伏)))/],
    C478MON: [adc, serial, segments, /电压|x\.xx/, /打印|十六进制|hex/],
    C0507CMD: [serial, dac, /指令|命令|选波形|选择|切换|控制|指挥/, /字符|控制台|电脑|pc\b|串口(?:指令|命令)/],
    C0510BP: [/倒计时/, /归零|到零|到\s*0\b|0000/, dac, /报警|警报|锯齿/],
    C0610REV: [/倒计时/, /(?:0\.5|半)\s*秒|2\s*hz|9216|两倍速|双倍速|快进/, /8254|减\s*[1一]|闪烁|归零/],
    C0710RPT: [/倒计时|剩余时间/, serial, /状态|事件|(?:启动|暂停)[\s\S]{0,25}(?:取消|归零)/, /报告|打印|发送|回显|输出/],
    P06DIV: [timed, led, /翻转|取反|亮灭/, /软件(?:分频|累计|累加|计数)|(?:累[计加]|计数)[满到]?\s*\d+\s*(?:拍|次)/],
    V07LOOP: [serial, /自发自收|回环/, /16\s*字节/, /4800\s*(?:波特|bps)/],
    E07O1: [serial, /8e1|偶校验/, /小写字母|a\s*[–…~-]\s*z/],
    E03B1: [/kk1|单脉冲/, /触发|中断/, /灯码/, sram],
    C0708HEX: [serial, segments, /控制台|pc\s*键盘|ascii/, /十六进制|hex/, /^(?![\s\S]*(?:左移|滚动|空格清屏))/],
    C0609MS: [/秒表|计时/, /0\.01\s*(?:s\b|秒)|10\s*ms|百分秒|ss\.cc/, /^(?![\s\S]*(?:单脉冲|kk1|mir6))/],
    C0808BND: [segments, /移动|右移|左移|反复跑|往返|乒乓|折返/, /左右反复|边[缘上].{0,12}(?:掉头|反向|折返)|掉头|往返|乒乓|折返/, /^(?![\s\S]*(?:矩阵|键盘|最近|最新))/],
    V08GROUP: [/数码管|七段|段码|6\s*位显示|六位显示|三个数字|四位数字/, /整组|整体|相邻|靠在一起|连续/, /回到最左|回(?:到)?左端|整组回|循环向右|整体向右/],
    C0208SEG: [sram, segments, /6\s*位|六位|6\s*个字节|学号/, /读取|读出|预填|学号/, /^(?![\s\S]*(?:逆序|倒序|最大值|最小值))/],
    // 补齐全库 61 套组合与变形模板的精准判别特征（消除手工配方偏置）
    C0102SW: [switches, sram, /变化|变动|状态变化|每次变化/, /16\s*次|记录|存入|记入/],
    C0104SW: [switches, adc, led, /k0[^，,。；;\n]{0,14}(?:冻结|暂停|采样|门控)|k1[^，,。；;\n]{0,14}(?:取反|反相)/],
    C0105LVL: [switches, dac, /直流(?:电平|电压)|原样.*(?:dac|tlc7528)|直接送.*(?:dac|tlc7528)|可调直流|同步.*led/],
    C0106DIR: [switches, timed, led, /k0[^，,。；;\n]{0,12}(?:启停|暂停|运行)|启停/, /k1[^，,。；;\n]{0,12}(?:方向|左移|右移|换向)|(?:左移|右移).*方向/],
    C0107SW: [switches, serial, led],
    C0108ADD: [switches, segments, /高[四4]位|高半字节/, /低[四4]位|低半字节/, /加数|相加|求和|加法|十进制和|00.*30/],
    C0108CNT: [switches, segments, /1\s*的个数|高电平[^，,。；;\n]{0,8}个数|统计[^，,。；;\n]{0,10}(?:1|高电平)|奇偶(?:标志|校验|性)/],
    C0108RSH: [/抢答器?|(?:最先拨高|主持人)[\s\S]{0,30}锁存/, /^(?![\s\S]*(?:kk1.*kk2|mir6.*mir7|双人|两路|两个选手))/],
    C0109MOD: [switches, keys, segments, /pc\s*4|模式/, /左移|最新|单键|历史/],
    C0201CHK: [switches, sram, led, /偶[数组]|奇[数组]|奇偶[^，,。；;\n]{0,6}分拣/],
    C0203CNT: [sram, /kk1|单脉冲|mir7/, /序号|01h|16\s*次|每次/],
    C0204ADC: [adc, sram, /平均|均值|16\s*(?:点|次)/, /^(?![\s\S]*(?:最大值|最小值|极值|8254|定时|每隔))/],
    C0204EXT: [adc, sram, /最大值|极值/, /最小值|平均|均值/],
    C0206TIM: [timed, sram, /序号|01h|16\s*(?:秒|次)|每秒/, /^(?![\s\S]*(?:adc|采样|电压))/],
    C0207CHK: [sram, serial, /校验和|累加和|校验单元|核对.*和/],
    C0208MAX: [sram, segments, /最大值/, /最小值/],
    C0208REV: [sram, segments, /逆序|倒序|反转/, /复制|搬移|拷贝|8000:0020/],
    C0209KEY: [keys, segments, sram, /^(?![\s\S]*(?:8251|串口|秒表|倒计时))/],
    C0210LOG: [/秒表|正计时/, sram, /计圈|16\s*位字|按\s*b|保存|记录/, /^(?![\s\S]*(?:kk1|单脉冲|mir6))/],
    C0301CNT: [/kk1.*kk2|mir6.*mir7|mir7.*mir6|双中断|双脉冲/, led, /计数|二进制|加[1一]|减[1一]|翻转/, /^(?![\s\S]*(?:数码管|8254|定时))/],
    C0304TRG: [adc, led, /kk1|单脉冲|mir7/, /触发|启动一次|手动|锁存/],
    C0306TIM: [/秒表|百分秒|ss\.cc|0\.01\s*(?:s\b|秒)|10\s*ms/, /kk1|单脉冲|mir6/, /^(?![\s\S]*矩阵)/],
    C0307TX: [serial, /kk1|单脉冲|mir7/, /0\s*(?:到|至|~|-|…)\s*9|发送|打印/],
    C0308ALM: [segments, /kk1|mir6/, /kk2|mir7/, /计件|清零/, /报警|\bhi\b|满\s*\d+\s*件|达到\s*\d+\s*件/],
    C0308LAP: [/秒表|mmss|正计时/, /kk1|单脉冲|mir6/, sram, /计圈|打点|秒数|记录/],
    C0308QUI: [segments, /kk1.*kk2|mir6.*mir7|双人|两个选手|1\s*号.*2\s*号/, /抢答|胜出|p1|p2/],
    C0309CLR: [keys, segments, /kk1|单脉冲|mir7/, /清屏/],
    C0401BAR: [adc, led, /光柱|电平条|灯条|进度条|连续(?:点)?亮|非二进制|九档|0\s*(?:到|至|~|-)\s*8\s*(?:颗|盏)/],
    C0406AVG: [adc, timed, /平均|均值|滤波|最近\s*4\s*次/, /^(?![\s\S]*(?:sram|8000:|外扩存储|8251|串口))/],
    C0406SEG: [adc, timed, segments, /十六进制|16\s*进制/, /十进制|10\s*进制|000.*255/],
    C0407ALM: [adc, serial, /报警|告警|超限|超过|达到|99h|3(?:\.0+)?\s*(?:v\b|伏)|h\s*告警/],
    C0408PKV: [adc, segments, /峰值|历史最高|最大电压|最高电压/],
    C0408TMP: [adc, /温度|标度变换/, /00\.0|99\.9|\d+(?:\.\d+)?\s*(?:度|℃)|70(?:\.0)?.*20(?:\.0)?|高于[^，,。；;\n]{0,12}低于/],
    C0410ALM: [/倒计时/, adc, segments, /报警|超阈值|80h|第\s*6\s*位/],
    C0506PIT: [timed, dac, /锯齿/, /^(?![\s\S]*(?:键盘|数码管|kk[12]|拨码|档位|频率档|倍频|步长|方波|矩形|三角|正弦|阶梯))/],
    C0506SIN: [timed, dac, /正弦波?/, /^(?![\s\S]*(?:键盘|数码管|锯齿|方波|矩形|三角|阶梯))/],
    C0506TRI: [timed, dac, /三角波?/, /^(?![\s\S]*(?:键盘|数码管|锯齿|方波|矩形|正弦|阶梯))/],
    C0508STP: [keys, dac, /阶梯/, /阶数|台阶数|2\s*(?:到|至|~|-|…)\s*8|可调/],
    C0509DUT: [keys, dac, /占空比|pwm|10%.*90%|百分比/],
    C0509FRQ: [keys, dac, /频率|倍频|步长|8\s*档|档位|1\s*(?:到|至|~|-|…)\s*8/],
    C0601BLN: [switches, timed, led, /k1[^，,。；;\n]{0,8}k0|4\s*种|四种/, /花样|奇偶交替|55h|全亮全灭|闪烁/],
    C0607SER: [timed, serial, /同片|通道\s*0.*通道\s*2|a\s*(?:到|至|~|-|…)\s*z|每秒.*(?:发送|收发|回环)/, /^(?![\s\S]*数码管)/],
    C0608ID: [timed, segments, /学号|345678/, /滚动|移位|循环/, /kk1|mir6|反转|方向|切换/],
    C0608TRF: [/交通灯|交通信号|红绿灯/, segments, /倒计时|剩余秒数|相位|e\s*\/\s*n/],
    C0701CMD: [serial, led, /控制台|电脑|pc\b|输入\s*0.*7|翻转.*led|全亮.*全灭/],
    C0706CMD: [timed, serial, segments, /s\s*\/\s*p\s*\/\s*r|遥控|远程控制|启动.*暂停.*复位|控制台.*(?:计数|启停)/],
    C0708SRL: [serial, segments, /控制台|电脑|pc\b/, /左移|滚动|清屏|0.*9.*a.*f/],
    C09EDIT2: [keys, segments, /镜像|左右翻转|首尾对调|整串翻转|反序显示/],
    C09MULD: [keys, segments, /乘法|乘积|乘数|被乘数|乘号|00.*81/],
    C09PWD2: [/密码锁|密码/, /掩码|遮盖|重设|修改密码|改密|连错\s*3\s*次|锁定/],
    C09SUM: [keys, segments, /累加|求和|总和|0000.*9999/],
    C10MODE: [timed, keys, segments, /双模式|正\s*\/?\s*倒计时|正计时.*倒计时|切换.*模式|u.*d\s*模式/],
    C1468SYS: [switches, timed, adc, segments, /pc\s*4|1\s*hz.*4\s*hz|切换.*采样(?:频率|节拍)/],
    C246LOG: [adc, sram, timed, /^(?![\s\S]*(?:最大值|最小值|极值))/],
    C279LOG: [keys, serial, segments, sram],
    E04O1: [adc, led, /延时|软件延时/, /^(?![\s\S]*(?:eoc|pc0|mir7|8254|定时|阈值|光柱|电平条|灯条|连续(?:点)?亮|拨码|k0|sram|kk1))/],
    E09O1: [keys, segments, /来回移动|往返|左右移动/, /最近[^，,。；;\n]{0,6}键|最新[^，,。；;\n]{0,6}(?:字符|键|按下)|来回移动|往返/],
    V10FLASH: [/倒计时/, /闪烁\s*5\s*次/, /^(?![\s\S]*e10b1)/]
  };

  // 领域核心意图词表：覆盖全 140 套实验与组合核心概念
  var DOMAIN_TERMS = [
    '十六进制', '十进制', '二进制', '数码管', '流水灯', '交通灯', '倒计时', '电子钟', '电子琴',
    '密码锁', '计算器', '拨码开关', '矩阵键盘', '单脉冲', '示波器', '占空比', '波特率',
    '锯齿波', '三角波', '阶梯波', '正弦波', '方波', '波形', '采样', '电压', '阈值', '报警',
    '回环', '串口', '中断', '定时', '计数', '累加', '分频', '翻转', '往返', '乒乓', '折返',
    '右移', '左移', '移动', '循环', '切换', '按键', '学号', '秒表', '退格', '清屏', '冻结',
    '奇偶', '校验', '超时', '回差', '波表', '查表', '级联', '同步', '熄灭', '前导',
    '抢答', '光柱', '电平条', '温度', '标度', '峰值', '平均', '滤波', '计件', '计圈', '打点',
    '乘法', '乘积', '求和', '总和', '掩码', '改密', '双模式', '阶数', '台阶', '倍频', '档位',
    '镜像', '逆序', '倒序', '最大值', '最小值', '校验和', '分拣', '加数', '直流', '遥控', '启停',
    '半字节', '告警', '百分秒', '花样', '锁定', '闪烁', '点亮', '亮灭', '写入', '读取', '高电平', '低电平',
    '矩形波', '电位器', '规则字', '非规则字', '位码', '段选',
    '递增字', '原始字节', '排序', '小端', '回绕', '搬运', '复制', '奇偶检查'
  ];

  function extractSemanticTokens(text) {
    var set = Object.create(null);
    var domain = [];
    var general = [];
    DOMAIN_TERMS.forEach(function (term) {
      if (text.indexOf(term) >= 0 && !set[term]) {
        set[term] = true;
        domain.push(term);
      }
    });
    var alnum = text.match(/[a-z0-9]{2,}/g) || [];
    alnum.forEach(function (tok) {
      if (!set[tok]) { set[tok] = true; general.push(tok); }
    });
    // 对中文连续段提取滑动 2 字词（过滤高频虚词），弥补未收录词组的语义召回
    var zhRuns = text.match(/[\u4e00-\u9fa5]{2,}/g) || [];
    zhRuns.forEach(function (run) {
      for (var i = 0; i < run.length - 1; i += 1) {
        var bg = run.slice(i, i + 2);
        if (!CATALOG_STOP[bg] && !set[bg]) { set[bg] = true; general.push(bg); }
      }
    });
    return { domain: domain, general: general };
  }

  function idfSemanticScore(recipeId, sem) {
    var doc = catalogDocs[recipeId];
    if (!doc) return 0;
    var total = 0;
    sem.domain.forEach(function (term) {
      if (doc[term]) total += (catalogIdf[term] || 2.0) * 10;
    });
    var genSum = 0;
    sem.general.forEach(function (tok) {
      if (doc[tok]) genSum += (catalogIdf[tok] || 1.4) * 3.2;
    });
    return Math.min(total, 115) + Math.min(genSum, 55);
  }

  // 对全部 140 套模板进行综合评分排序（手工规则 + 专职特征 + IDF 概念匹配 + 排除硬件惩罚），返回 Top-3 候选
  function rankCandidates(text, foundMods, excluded) {
    var allItems = ensureCatalog();
    var named = /^\s*([a-z][a-z0-9]+)(?:\.asm)?\s*$/.exec(text);
    if (named && recipeById[named[1].toUpperCase()]) {
      return [{ recipe: recipeById[named[1].toUpperCase()], score: 1200, exact: false }];
    }
    var sem = extractSemanticTokens(text);
    var exSet = excludedModuleSet(excluded);
    var scored = [];

    function exclusionPenalty(mods, recipeId) {
      var hits = 0;
      var canDropPit = (recipeId === 'C0808BND' || recipeId === 'V08GROUP');
      (mods || []).forEach(function (m) {
        if (!exSet[m]) return;
        if (canDropPit && (m === 0 || m === 1)) return;
        hits += 1;
      });
      return hits * 650;
    }

    // 1. 精准手工配方命中（高意图分，同时按缺失模块与排除硬件扣分）
    var matchedRecipeIds = Object.create(null);
    var loopback = wantsLoopback(text);
    var corePeripherals = [4, 5, 6, 7, 9, 10]; // ADC0809 / TLC7528 / 数码管 / 矩阵键盘 / 8251串口 / SRAM
    var genericBaseRecipes = {
      E01B1: 1, E02B1: 1, E04B1: 1, E05B1: 1, E07B2: 1, E08B2: 1, E09B1: 1, C0408ADC: 1
    };
    recipes.forEach(function (entry, idx) {
      if (entry[0] === 'E07B1' && loopback) return;
      if (hasRecipe(entry, text)) {
        if (entry[0] === 'C0709SER' && /(?:pc|电脑|主机|控制台)[^，,。；;\n]{0,8}键盘|控制台/.test(text) && !/矩阵/.test(text)) return;
        if (matchedRecipeIds[entry[0]]) return;
        matchedRecipeIds[entry[0]] = true;
        var canonical = recipeById[entry[0]] || entry;
        var modOverlap = 0;
        var missingCore = 0;
        foundMods.forEach(function (m) {
          if (canonical[4].indexOf(m) >= 0) modOverlap += 1;
          else if (corePeripherals.indexOf(m) >= 0) missingCore += 1;
        });
        var missingMods = Math.max(0, foundMods.length - modOverlap);
        var extraModules = Math.max(0, canonical[4].length - modOverlap);
        var specificityBonus = genericBaseRecipes[canonical[0]] ? 0 : 85;
        var score = 720 + specificityBonus + modOverlap * 90 - missingMods * 115 - missingCore * 260 - extraModules * 10 - exclusionPenalty(canonical[4], canonical[0]) - idx * 0.5;
        scored.push({ recipe: canonical, score: score, exact: missingCore === 0 });
      }
    });

    // 2. 全 140 套专职特征匹配（同时计入硬件重合度、缺核外设惩罚、IDF 概念分与排除硬件惩罚）
    Object.keys(variantFeatures).forEach(function (id) {
      var feature = variantFeatures[id];
      if (!recipeById[id]) return;
      if (!feature.every(function (pattern) { return pattern.test(text); })) return;
      var canonical = recipeById[id];
      var mods = canonical[4] || [];
      var modOverlap = 0;
      var missingCore = 0;
      foundMods.forEach(function (m) {
        if (mods.indexOf(m) >= 0) modOverlap += 1;
        else if (corePeripherals.indexOf(m) >= 0) missingCore += 1;
      });
      var missingMods = Math.max(0, foundMods.length - modOverlap);
      var extraModules = Math.max(0, mods.length - modOverlap);
      var pen = exclusionPenalty(mods, id);
      var duplicate = scored.filter(function (entry) { return entry.recipe[0] === id; })[0];
      if (duplicate) {
        duplicate.score += 480 + feature.length * 15 - missingCore * 220 - pen;
        if (missingCore > 0) duplicate.exact = false;
        duplicate.variantHit = true;
      } else {
        var vfScore = 1120 + feature.length * 28 + modOverlap * 55 - missingMods * 95 - missingCore * 260 - extraModules * 12 +
          Math.round(idfSemanticScore(id, sem) * 0.35) - pen;
        scored.push({ recipe: canonical, score: vfScore, exact: false, variantHit: true });
      }
    });

    // 3. 全 140 套 IDF 语义与硬件重合度兜底评分（补充未命中正则的口语/倒装题干与备选候选）
    var seen = Object.create(null);
    scored.forEach(function (s) { seen[s.recipe[0]] = true; });
    var majorPeripherals = [4, 5, 7, 8, 9, 10, 11]; // ADC / DAC / 矩阵键盘 / 拨码开关 / 串口 / SRAM / 单脉冲按键
    // 强场景专职题兜底隔离锁：题干缺少对应场景关键词时，禁止靠硬件重合度在兜底阶段误抢通用题
    var sceneLocks = {
      C0601TRF: /交通|红绿灯|东西|南北|全红|相位/,
      C0608TRF: /交通|红绿灯|东西|南北|相位/,
      C0609MUS: /电子琴|音符|音阶|扬声器|蜂鸣|发声|\bspk\b/,
      C09LOCK: /密码|口令/,
      C09PWD2: /密码|口令/,
      C0108RSH: /抢答|主持人|选手/,
      C0308QUI: /抢答|选手|胜出|\bp1\b|\bp2\b/,
      C0408TMP: /温度|标度|℃/,
      C09CALC: /计算器|加减/,
      C09MULD: /乘法|乘积|乘数/,
      C10CLK: /电子钟|时钟|24\s*小时|调时/,
      E10B1: /倒计时/,
      C10TIMER: /倒计时/,
      C0609MS: /秒表|百分秒|正计时/,
      C0609SW: /秒表|正计时/,
      C10MODE: /倒计时|秒表|双模式/,
      C0607SER: /8254|定时|每隔|每秒|通道\s*0|a\s*(?:到|至|~|-|…)\s*z/
    };

    allItems.forEach(function (recipe) {
      if (seen[recipe[0]] || (recipe[0] === 'E07B1' && loopback)) return;
      if (recipe[0] === 'C0709SER' && /(?:pc|电脑|主机|控制台)[^，,。；;\n]{0,8}键盘|控制台/.test(text) && !/矩阵/.test(text)) return;
      var mods = recipe[4] || [];
      var overlap = 0;
      var missingCore = 0;
      foundMods.forEach(function (m) {
        if (mods.indexOf(m) >= 0) overlap += 1;
        else if (corePeripherals.indexOf(m) >= 0) missingCore += 1;
      });
      var doc = catalogDocs[recipe[0]] || {};
      var domainHits = 0;
      sem.domain.forEach(function (term) {
        if (doc[term]) domainHits += 1;
      });
      var kwHits = 0;
      sem.general.forEach(function (tok) {
        if (tok.length >= 2 && doc[tok]) kwHits += 1;
      });
      if (overlap === 0 && domainHits < 2 && kwHits < 3) return;
      if (foundMods.length >= 2 && overlap < 2 && domainHits < 2 && kwHits < 4) return;
      var missingMods = Math.max(0, foundMods.length - overlap);
      var extraMajor = 0;
      var extraHeavy = 0;
      mods.forEach(function (m) {
        if (majorPeripherals.indexOf(m) >= 0 && foundMods.indexOf(m) === -1) {
          extraMajor += 1;
          if (m === 4 || m === 5 || m === 9 || m === 10) extraHeavy += 1;
        }
      });
      var precision = mods.length ? (overlap / mods.length) : 0;
      var recall = foundMods.length ? (overlap / foundMods.length) : 0;
      var idfBonus = Math.round(idfSemanticScore(recipe[0], sem));
      var score = 260 + overlap * 95 - missingMods * 85 - missingCore * 140 - extraMajor * 45 - extraHeavy * 220 - exclusionPenalty(mods, recipe[0]) +
        Math.round((precision + recall) * 60) + idfBonus;
      if (sceneLocks[recipe[0]] && !sceneLocks[recipe[0]].test(text)) score -= 420;
      if (missingCore >= 2 && extraHeavy >= 1) score -= 200;
      // 已配置专职特征或手工配方的模板，若未命中自身意图，则在兜底阶段降权，避免反超已命中的精准模板
      if (recipe[0].charAt(0) === 'P' && (recipe[3].length > 0 || variantFeatures[recipe[0]])) score -= 180;
      else if (recipe[3].length > 0 || variantFeatures[recipe[0]]) score -= 140;
      if (recipe[3].length === 0 && !variantFeatures[recipe[0]] && foundMods.length >= 3 && missingMods === 0) score += 160;
      if (recipe[0].charAt(0) === 'C') score += 12;
      if (score >= 300) scored.push({ recipe: recipe, score: score, exact: false });
    });

    scored.sort(function (a, b) { return b.score - a.score; });
    return scored.slice(0, 3);
  }

  function contrastNotes(part, recipeId) {
    var pending = /分别|相反|必须|自定义|任意|任选|不要|不得|禁止|不允许|指定|切换|暂停|继续|复位|清零|退出|闪烁|报警|阈值|波特率|占空比|限位|模式|额外|另要求|另外|增加|新增|并要求|还要|附加|反向|灭灯|全灭|长按|优先|存储|写入|存入|显示|次数|频率|每隔|通道|ioy[0-3]|mir[67]|交换|互换|颠倒|倒序|反序|取反|移位|流水|查表|累加|高四位|低四位|高半字节|低半字节|蜂鸣器|发声|扬声器|删去|删除|移到|变形要求|软件延时|小数|浮点|队列|入队|出队|丢弃|步增|步减|顶点|一轮|周期结束|中间跳变|等到|不计入|最多接收|接收计数|整体左移|回到最右|内移动|最近\s*[1-5]\s*个|最左两位|清屏|收到.{0,8}才|无请求/;
    if (recipeId === 'V06LED2S') {
      return /暂停|继续|kk[12]|按键|冻结|复位|清零|退出|闪烁|反向|换向|移位|倒计时|报警|阈值|全灭|熄灭|灭灯|到第|超过|显示|存储|写入|串口|切换|必须|禁止|不要|不得|长按/.test(part);
    }
    if (recipeId === 'E06B1' && (
      /^(?:并(?:且)?\s*)?(?:在屏幕上)?(?:显示|打印)\s*(?:一个)?(?:字符)?\s*['"‘’“”「」]?m['"‘’“”「」]?$/.test(part) ||
      /^(?:编写程序[，,]\s*)?(?:应用\s*8254\s*的计数功能[，,]\s*)?(?:使用单次脉冲模拟计数[，,]\s*)?(?:使)?(?:每当|每)?按(?:动|下|满)?\s*['"‘’“”「」]?kk1\s*\+?['"‘’“”「」]?\s*\d+\s*次(?:后)?[，,]?\s*产生一次计数中断$/.test(part)
    )) return false;
    var confirmed =
      (recipeId === 'E01B1' && (/原样|相应\s*led|对应.*led|随即更新|实时更新|拨动任意开关/.test(part) && !/高四位|低四位|交换|取反|反相|倒序|查表|退出|冻结/.test(part))) ||
      (recipeId === 'C0108HEX' && (/开关状态改变后.*更新|随即更新|保留前导\s*0/.test(part))) ||
      (recipeId === 'C0808BND' && (/到最右.*向左|到最左.*向右|始终相邻|顺序保持不变|折返|往返/.test(part) && !/1234|四位|4\s*位|软件延时|内移动|第\s*[2-5]/.test(part))) ||
      (recipeId === 'E05O1' && (/通过按键循环切换|每次按一下按键切换一次/.test(part) && !/删去|删除|去掉|三种|3\s*种/.test(part))) ||
      (recipeId === 'E10B1' && /01\s*(?:至|到|[-~])\s*99|a\s*键启动|b\s*键暂停|c\s*键退出|闪烁\s*3\s*次/.test(part)) ||
      (recipeId === 'C0408ADC' && /显示/.test(part) && /十六进制|x\.xx\s*v/.test(part)) ||
      (recipeId === 'C0408ALM' && /3(?:\.0+)?\s*(?:v\b|伏)/.test(part)) ||
      (recipeId === 'C0408ALM' && /显示/.test(part) && /x\.xx/.test(part) && !/闪烁|led|蜂鸣|报警/.test(part)) ||
      (recipeId === 'C0609MUS' && /蜂鸣器|发声|扬声器|音阶|音符/.test(part)) ||
      (recipeId === 'E07B2' && /^\s*波特率\s*(?:为|设为|改为)?\s*9600(?:\s*bps)?\s*$/.test(part));
    if (confirmed && /改成|不得|不要|改为|必须|另|还要|蓝牙|报警.*闪烁|删去|删除|去掉/.test(part)) return true;
    return !confirmed && (pending.test(part) || /\d+(?:\.\d+)?\s*(?:bps\b|波特|伏|v\b|字节|次|毫秒|秒钟?)/.test(part));
  }

  function pinRange(value) {
    if (value === 'A…Dp') return ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'Dp'];
    var range = /^([A-Z]+)(\d+)(?:…|\.\.\.|–|～)([A-Z]+)(\d+)$/.exec(value);
    if (!range || range[1] !== range[3] || Number(range[2]) > Number(range[4])) return [value];
    var pins = [];
    for (var i = Number(range[2]); i <= Number(range[4]); i += 1) pins.push(range[1] + i);
    return pins;
  }

  function splitWire(row) {
    if (row[3] === 'C / B / A') {
      var levels = row[2].split(/\s*\/\s*/);
      if (levels.length === 1 && levels[0] === 'GND') levels = ['0', '0', '0'];
      if (levels.length === 3 && levels.every(function (level) { return /^[01]$/.test(level); })) {
        return ['C', 'B', 'A'].map(function (pin, i) {
          return wire('电平端', row[1], levels[i] === '1' ? '+5V' : 'GND', pin);
        });
      }
    }
    var from = pinRange(row[2]);
    var to = pinRange(row[3]);
    if (from.length !== to.length) return [row];
    return from.map(function (pin, i) { return wire(row[0], row[1], pin, to[i]); });
  }

  // Shared hardware buses use the pin pairs in the 2026 handout, figures 3-1-4 to 3-7-7.
  function busWires(chip, slot) {
    if (/SRAM/.test(chip)) {
      return [
        wire('系统总线', chip, 'XD0…XD15', 'D0…D15'),
        wire('系统总线', chip, 'XA1…XA15', 'A0…A14'),
        wire('系统总线', chip, 'BLE#', 'BLE#'),
        wire('系统总线', chip, 'BHE#', 'BHE#'),
        wire('系统总线', chip, 'MWR#', 'WR'),
        wire('系统总线', chip, 'MRD#', 'RD'),
        wire('系统片选', chip, slot, 'CS')
      ];
    }
    var rows = [wire('系统总线', chip, 'XD0…XD7', 'D0…D7')];
    if (/825[145]/.test(chip)) rows.push(wire('系统总线', chip, 'XA1', 'A0'));
    if (/825[45]/.test(chip)) rows.push(wire('系统总线', chip, 'XA2', 'A1'));
    rows.push(wire('系统总线', chip, 'IOW#', 'WR'));
    if (!/TLC7528/.test(chip)) rows.push(wire('系统总线', chip, 'IOR#', 'RD'));
    rows.push(selectChip(slot, chip));
    return rows;
  }

  function completeTemplateWires(recipe, info, source) {
    var rows = recipe[6].slice();
    var buses = [];
    var functional = [];
    var names = { '8254': '8254 定时器', '8255': '8255 并行接口', '8251': '8251 串口', ADC0809: 'ADC0809', TLC7528: 'TLC7528' };
    var slots = {};
    if (info) info.chips.forEach(function (chip) {
      slots[names[chip.key]] = 'IOY' + chip.slot;
    });
    rows.forEach(function (row) {
      if (row[3] === 'CS' && /^(?:IOY[0-3]|MY0)$/.test(row[2])) {
        slots[row[1]] = slots[row[1]] || row[2];
      } else {
        functional.push(row);
      }
    });
    if (recipe[0] === 'E06B2' && (!source || /PIT_CH1/i.test(source))) functional.push(wire('电平端', '8254 定时器', '+5V', 'GATE1'));
    if (slots['辅助 ADC']) {
      functional.push(wire('系统时钟', '辅助 ADC', '1 MHz', 'CLK'));
      functional.push(wire('通道选择', '辅助 ADC', 'GND', 'C / B / A'));
    }
    var seen = Object.create(null);
    var finished = [];
    var devices = ['8254 定时器', '8255 并行接口', '8251 串口', 'ADC0809', 'TLC7528', '辅助 ADC', '外扩 SRAM'];
    devices.forEach(function (chip) {
      if (!slots[chip]) return;
      buses = buses.concat(busWires(chip, slots[chip]));
    });
    buses.concat(functional).forEach(function (row) {
      splitWire(row).forEach(function (part) {
        var key = JSON.stringify(part);
        if (seen[key]) return;
        seen[key] = true;
        finished.push(part);
      });
    });
    return finished;
  }

  var adcIn7Note = 'IN7 在部分实验箱上连有温度测量支路（见图 3-4-2）。接 ADJ 前先确认本机跳帽和 IN7 的量程，避免温度支路影响采样。';
  var sramHighNote = '板载外扩 SRAM 容量为 16 KiB。8000:4000H 及以上偏移的 MY0 片选和地址镜像需在本机核实，再运行写入程序。';

  function usesAdcIn7(wires) {
    return wires.some(function (row) { return row[1] === 'ADC0809' && row[2] === 'ADJ' && row[3] === 'IN7'; });
  }

  function wiringNotes(wires, info) {
    var notes = [];
    if (wires.some(function (row) { return row[3] === 'CLK0' && row[1] === '8254 定时器'; })) {
      notes.push('8254 GATE0 已通过板内电阻上拉至 +5V，按此表使用时留空。');
    }
    if (info && info.chipMap['8251']) {
      notes.push('图 3-7-7 虚线框为板内连线。1.8432 MHz 已接 8254 CLK2，GATE2 已上拉至 +5V，OUT2 已接 8251 的 RxCLK 和 TxCLK。表中的 1.8432 MHz → 8251 CLK 需另接。');
    }
    if (wires.some(function (row) { return row[1] === '矩阵键盘' || row[0] === '矩阵键盘'; })) {
      notes.push('数码管 X1–X4 同时接入板内键盘列，外接 PA0–PA3 至 X1–X4 后即可扫列。Y1–Y4 由板内电阻上拉，按键行读低有效。');
    }
    if (wires.some(function (row) { return row[1] === '数码管位选'; })) {
      notes.push('X1–X6 对应六位数码管，位选低有效。A–G、Dp 按图 3-8-3 逐根接。');
    }
    if (wires.some(function (row) { return row[1] === 'ADC0809'; })) {
      var eoc = wires.some(function (row) { return row[0] === 'ADC0809' && row[2] === 'EOC'; });
      notes.push('ADC 的板内逻辑使用 CS 与 WR 启动转换，使用 CS 与 RD 读数。' + (eoc ? 'EOC 按表连接。' : '本题采用延时读取，EOC 留空。'));
    }
    if (usesAdcIn7(wires)) notes.push(adcIn7Note);
    if (wires.some(function (row) { return row[1] === '辅助 ADC'; })) {
      notes.push('示波器辅助电路使用 A/D转换单元，CS 接系统总线 IOY3。若使用独立示波器，按仪器要求接测量信号和实验箱 GND。');
    }
    if (info && info.chipMap.ADC0809 && info.chipMap.TLC7528) {
      notes.push('ADC 的 IN0 已接 ADJ。观察 DAC OUT 使用独立仪器。');
    }
    if (wires.some(function (row) { return row[1] === '系统主 8259'; })) {
      notes.push('MIR 接系统总线上的主 8259。MIR6 对应 0EH，MIR7 对应 0FH，每个输入只接一个信号源。');
    }
    return notes;
  }

  function templateWiring(recipe, info, source) {
    var wires = completeTemplateWires(recipe, info, source);
    var context = { recipe: recipe, wires: wires, modules: recipe[4] };
    var figures = [];
    wires.forEach(function (row) {
      var reference = figureForWire(row, context);
      if (reference && figures.indexOf(reference[0]) < 0) figures.push(reference[0]);
    });
    if (recipe[7].indexOf(77) >= 0) figures.push(77);
    var ppi = /MOV\s+DX,\s*(?:PPI_CTL|CONTROL|CTRL_55)\s*(?:;[^\n]*)?\n\s*MOV\s+AL,\s*([0-9A-F]+H)/i.exec(source);
    return {
      wires: wires, figures: figures, notes: wiringNotes(wires, info), check: recipe[8],
      chips: info ? info.chips : [], controlWord: ppi ? ppi[1] : ''
    };
  }

  function isTimerLed(result) {
    return result.recipe[0] === 'V06LED2S';
  }

  function timerSeconds(result) {
    var load = /MOV\s+DX,\s*PIT_CH0\s*\n\s*MOV\s+AX,\s*(\d+)/i.exec(result.source);
    if (!load) return 2;
    var ticks = Number(load[1]) || 65536;
    return Number((ticks / 18432).toFixed(6));
  }

  function timerKeyGap(result) {
    if (!isTimerLed(result)) return null;
    var text = normalized(result.question);
    var key = /\bkk([12])\b/.exec(text);
    if (key && /暂停|继续/.test(text)) return 'KK' + key[1];
    return null;
  }

  function updateWiresForSlots(baseWires, slots) {
    if (!slots) return baseWires;
    var labelToChip = [
      ['8255', /8255/],
      ['8254', /8254/],
      ['8251', /8251/],
      ['ADC0809', /adc0809|^adc$/i],
      ['TLC7528', /tlc7528|dac/i]
    ];
    return baseWires.map(function (row) {
      if (row[0] !== '系统片选' || row[3] !== 'CS') return row.slice();
      var i;
      for (i = 0; i < labelToChip.length; i += 1) {
        if (labelToChip[i][1].test(row[1]) && typeof slots[labelToChip[i][0]] === 'number') {
          return [row[0], row[1], 'IOY' + slots[labelToChip[i][0]], row[3]];
        }
      }
      return row.slice();
    });
  }

  function recommendedBaodi(modules) {
    var bd = window.tdxBaodiData;
    if (!bd || !bd.items || !modules || !modules.length) return [];
    var scored = bd.items.map(function (item) {
      var hits = 0;
      modules.forEach(function (m) {
        if (item.modules && item.modules.indexOf(m) >= 0) hits += 1;
      });
      return { item: item, hits: hits };
    }).filter(function (x) { return x.hits > 0; });
    scored.sort(function (a, b) {
      if (b.hits !== a.hits) return b.hits - a.hits;
      return (a.item.modules ? a.item.modules.length : 9) - (b.item.modules ? b.item.modules.length : 9);
    });
    // 按关键外设优先级轮询抽取，避免多模块组合题中前一个外设占满全部 3 个保底名额
    var priorityOrder = [10, 4, 5, 9, 7, 6, 0, 1, 11, 8, 3, 2];
    var picked = [];
    var pickedIds = Object.create(null);
    var coveredMods = Object.create(null);
    var onlyPpi = modules.length === 1 && modules[0] === 2;
    priorityOrder.forEach(function (m) {
      if (picked.length >= 3) return;
      if (modules.indexOf(m) === -1) return;
      if (m === 2 && !onlyPpi) return;
      if (coveredMods[m]) return;
      var best = null;
      var i;
      for (i = 0; i < scored.length; i += 1) {
        var cand = scored[i];
        if (pickedIds[cand.item.id]) continue;
        if (cand.item.modules && cand.item.modules.indexOf(m) >= 0) {
          best = cand;
          break;
        }
      }
      if (best) {
        picked.push(best.item);
        pickedIds[best.item.id] = true;
        (best.item.modules || []).forEach(function (cm) { coveredMods[cm] = true; });
      }
    });
    scored.forEach(function (x) {
      if (picked.length < 3 && !pickedIds[x.item.id]) {
        picked.push(x.item);
        pickedIds[x.item.id] = true;
      }
    });
    return picked;
  }

  function toSolverModules(modules, text) {
    var ids = [];
    modules.forEach(function (m) {
      var sid = HARDWARE_TO_SOLVER[m];
      if (sid && ids.indexOf(sid) === -1) ids.push(sid);
    });
    var dualPulse = /双路单脉冲|双脉冲/.test(text);
    var secondPulse = /\bkk2\b/.test(text);
    if (dualPulse || /\bkk1\b/.test(text) || (modules.indexOf(11) >= 0 && !secondPulse)) ids.push('kk1');
    if (dualPulse || secondPulse) ids.push('kk2');
    if (/示波器/.test(text || '') && ids.indexOf('scope') === -1) ids.push('scope');
    if (/eoc.*pc0|查询\s*eoc/.test(text || '') && ids.indexOf('adc_eoc') === -1) ids.push('adc_eoc');
    return ids;
  }

  /* -------------------- 智能深层意图解析、模板手术刀与跨模块积木合成 -------------------- */

  var HW_NUM_BLACKLIST = /^(?:8255|8254|8259|8251|0809|7528|8086|8000|18432|36864|9216|4608|9600|4800|2400|1200|19200|4c00|0000|0600|0640|0680|06c0)$/i;
  var quotedDisplayLiteral = /((?:显示|固定|稳定|移动|滚动|让|使|把|将)\s*(?:数字|字符串|字符|内容|学号)?\s*)['"“「]([^'"”」\n]{1,7})['"”」]/;
  var displayEscClause = /^(?:(?:按(?:下)?|用)\s*(?:(?:pc|电脑|主机|控制台)\s*(?:键盘\s*)?)?)?esc\s*(?:键\s*)?(?:后\s*)?(?:即可\s*)?(?:熄屏\s*(?:并|后)\s*)?(?:退出(?:程序)?|返回\s*dos)$/;
  var WAVE_EXTRACT_DEFS = [
    ['saw_down', /(?:下降|递减)锯齿波?/],
    ['saw', /锯齿波?/],
    ['square', /方波|矩形波/],
    ['triangle', /三角波?/],
    ['stair', /阶梯波?/],
    ['sine', /正弦波?/]
  ];

  function extractDisplayLiteral(coreNorm, maxLen) {
    var engine = window.tdxEngine;
    if (!engine || !engine.stringToSegBytes) return null;
    var cap = maxLen || 6;
    function validSeg(s) {
      var bytes = engine.stringToSegBytes(s);
      return bytes && bytes.length >= 1 && bytes.length <= cap;
    }
    var edited = /(?:显示(?:的)?(?:内容|数字|字符(?:串)?)?|学号(?:后\s*[1-6一二三四五六]\s*位)?)\s*(?:改为|改成|换为|换成)\s*['"“「]?([0-9a-fhlpurno.\-]{1,7})(?![0-9a-z])/i.exec(coreNorm);
    if (edited && validSeg(edited[1])) return edited[1].toUpperCase();
    var quoted = quotedDisplayLiteral.exec(coreNorm);
    if (quoted && validSeg(quoted[2])) return quoted[2].toUpperCase();
    var patterns = [
      /(?:显示|让|使|把|将)\s*(?:数字|字符(?:串)?|内容|数值|编码|日期|学号(?:后\s*[1-6一二三四五六]\s*位)?)?\s*[:：]?\s*['"“”「」]?([0-9a-fhlpurno.\-]{2,7})['"“”「」]?\s*(?:在|于|从|固定|稳定|整组|来回|往返|乒乓|折返|循环|右移|左移|移动|滚动|$|[，,。；;\s])/gi,
      /(?:固定|稳定|静态|循环|往返|来回)(?:移动|滚动)?显示\s*(?:数字|字符(?:串)?|内容|数值|编码|日期|学号(?:后\s*[1-6一二三四五六]\s*位)?)?\s*[:：]?\s*['"“”「」]?([0-9a-fhlpurno.\-]{2,7})['"“”「」]?/gi,
      /(?:数码管上的|数码管上|移动|滚动)\s*(?:数字|字符(?:串)?|内容|数值|编码|日期|学号(?:后\s*[1-6一二三四五六]\s*位)?)?\s*[:：]?\s*['"“”「」]?([0-9a-fhlpurno.\-]{2,7})['"“”「」]?(?=$|[\s，,。；;的\(（])/gi,
      /(?:^|[\s，,。；;])['"“”「」]?([0-9a-fhlpurno.\-]{2,7})['"“”「」]?\s*(?:来回跑|来回移|往返|乒乓|折返|循环右移|循环左移)/gi
    ];
    var p, re, m, cand, after;
    for (p = 0; p < patterns.length; p += 1) {
      re = patterns[p];
      while ((m = re.exec(coreNorm)) !== null) {
        cand = m[1].toUpperCase();
        if (HW_NUM_BLACKLIST.test(cand)) continue;
        if (/^[0-9A-F]{2,4}H$/i.test(cand)) continue;
        after = coreNorm.slice(m.index + m[0].length - 1, m.index + m[0].length + 6);
        if (/^\s*(?:秒|毫秒|ms\b|hz\b|khz\b|mhz\b|bps\b|波特|伏|v\b|位|次|字节|个)/.test(after)) continue;
        if (validSeg(cand)) return cand;
      }
    }
    return null;
  }

  function extractWaveSpec(coreNorm, fullNorm, defaultList) {
    var base = defaultList ? defaultList.slice() : ['saw', 'square', 'triangle', 'stair'];
    var delM = /(?:删去|删除|去掉|去除|取消|剔除|不要)\s*([^，,。；;\n]{2,18})/.exec(fullNorm);
    var waveList = null;
    if (delM) {
      var beforeText = fullNorm.slice(0, delM.index);
      var beforeFound = [];
      WAVE_EXTRACT_DEFS.forEach(function (def) {
        var hit = def[1].exec(beforeText);
        if (hit) beforeFound.push({ key: def[0], idx: hit.index });
      });
      beforeFound.sort(function (a, b) { return a.idx - b.idx; });
      var startList = beforeFound.length >= 3 ? beforeFound.map(function (x) { return x.key; }) : base;
      var delClause = delM[1].split(/(?:上电|初始|保留|其余|每次|仍)/)[0];
      waveList = startList.filter(function (k) {
        var def = WAVE_EXTRACT_DEFS.filter(function (d) { return d[0] === k; })[0];
        return !(def && def[1].test(delClause));
      });
    } else {
      var mentioned = [];
      var coveredSawDown = /下降锯齿波?|递减锯齿波?/.exec(coreNorm);
      WAVE_EXTRACT_DEFS.forEach(function (def) {
        if (def[0] === 'saw' && coveredSawDown && !/上升锯齿波?/.test(coreNorm)) {
          var withoutDown = coreNorm.replace(/(?:下降|递减)锯齿波?/g, '____');
          var hitUp = def[1].exec(withoutDown);
          if (hitUp) mentioned.push({ key: def[0], idx: hitUp.index });
          return;
        }
        var hit = def[1].exec(coreNorm);
        if (hit) mentioned.push({ key: def[0], idx: hit.index });
      });
      mentioned.sort(function (a, b) { return a.idx - b.idx; });
      if (mentioned.length >= 2) {
        var keysOnly = mentioned.map(function (x) { return x.key; });
        var sameAsBase = keysOnly.length === base.length && keysOnly.every(function (k, i) { return k === base[i]; });
        if (!sameAsBase) waveList = keysOnly;
      }
    }
    var initIdx = 0;
    var initM = /(?:上电|初始|启动|开机)[^，,。；;\n]{0,8}?(?:从|先输出|输出|为)\s*((?:下降|递减)?锯齿波?|方波|矩形波|三角波?|阶梯波?|正弦波?)/.exec(fullNorm);
    if (initM) {
      var targetList = waveList || base;
      var matchedInit = null;
      WAVE_EXTRACT_DEFS.forEach(function (def) {
        if (!matchedInit && def[1].test(initM[1])) {
          var pos = targetList.indexOf(def[0]);
          if (pos >= 0) matchedInit = { pos: pos };
        }
      });
      if (matchedInit) initIdx = matchedInit.pos;
    }
    if (waveList && initIdx > 0 && /开机先输出|上电先输出|初始(?:输出|为)/.test(fullNorm)) {
      waveList = waveList.slice(initIdx).concat(waveList.slice(0, initIdx));
      initIdx = 0;
    }
    if (!waveList && initIdx === 0) return null;
    return { waveList: waveList || base, initWaveIdx: initIdx };
  }

  function detectSegAlign(coreNorm) {
    var active = String(coreNorm || '').replace(/[^，,。；;\n]{0,8}(?:熄灭|消隐|不亮|留空)/g, ' ');
    if (/最右|右侧|靠右|居右|右对齐|右[二两三四]位|x5.{0,4}x6|x4.{0,4}x6/.test(active)) return 'right';
    if (/中间|居中|x3.{0,4}x4/.test(active)) return 'middle';
    return 'left';
  }

  function adcChannelIn(text) {
    var revised = editedSetting(text, '通道', '(?:in\\s*)?[+\\-−]?\\d+(?:\\.\\d+)?(?![a-z0-9.]|\\s*(?:个|次))');
    if (revised) text = '通道' + revised;
    var numeric = /(?:\bin\s*|(?:采样|输入)?通道\s*(?:为|设为|选|[:=])?\s*)([+\-−]?\d+(?:\.\d+)?)(?![\da-z]|\.\d)/.exec(text);
    if (!numeric) numeric = /第\s*([+\-−]?\d+(?:\.\d+)?)\s*(?:通道|路|号)/.exec(text);
    return numeric ? Number(numeric[1].replace('−', '-')) : null;
  }

  function counterValues(text) {
    var literal = '[+\\-−]?(?:0x[0-9a-f]+|[0-9a-f]+h|\\d+(?:\\.\\d+)?)';
    var range = new RegExp('(?:^|[^a-z0-9.+\\-])(' + literal + ')\\s*(?:→|->|~|–|—|\\.{2,3}|…+|-|到|至)\\s*(' + literal + ')(?![a-z0-9.]|\\s*(?:秒|毫秒|hz))').exec(text);
    function valueOf(token) {
      return /h$/.test(token) ? parseInt(token, 16) : Number(token.replace('−', '-'));
    }
    var rangeHex = range && /0x|h/.test(range[1] + range[2]);
    var modulus = /(?:模数\s*(?:为|设为|=)?|满\s*)\s*(\d+)\b|(\d+)\s*进制/.exec(text);
    var top = /(?:计数\s*)?(?:达到|计到|数到)\s*(\d+)\s*(?:后)?\s*(?:回绕|归零|回到)/.exec(text);
    var isDec = !/十六进制|16\s*进制/.test(text) && !rangeHex &&
      Boolean(/十进制/.test(text) || range || modulus || top);
    var low = range ? valueOf(range[1]) : 0;
    var mod = range ? valueOf(range[2]) + 1 :
      modulus && (modulus[1] || modulus[2] !== '10') ? Number(modulus[1] || modulus[2]) :
      top ? Number(top[1]) + 1 : isDec ? 100 : 256;
    var initial = /(?:上电(?:时)?\s*(?:初值|初始(?:计数|值)?)|初始(?:计数|值)?|初值)\s*(?:计数为|设为|为|=|:)?\s*([+\-−]?(?:0x[\da-f]+|[\da-f]+h|\d+(?:\.\d+)?))(?=\s|[，,。；;、]|$)/.exec(text);
    if (!initial) initial = /(?:上电(?:时)?|初始(?:计数|值)?|初值)[^，,。；;\n]{0,6}?(?:计数为|设为|为|=|:)\s*([+\-−]?(?:0x[\da-f]+|[\da-f]+h|\d+(?:\.\d+)?))(?=\s|[，,。；;、]|$)/.exec(text);
    if (!initial) initial = /从\s*([+\-−]?(?:0x[\da-f]+|[\da-f]+h|\d+(?:\.\d+)?))\s*(?:开始|起步|起|递增|递减|加|减)/.exec(text);
    var step = /(?:步长\s*(?:为|是|=|:)?|每(?:次|拍)\s*(?:递增|递减|加上?|减去?)|(?:递增|递减))\s*([+\-−]?\d+(?:\.\d+)?)/.exec(text);
    var down = /减一|减\s*\d|自减|递减|倒数/.test(text) && !/加一|加\s*\d|递增|加减/.test(text);
    var padW = initial && /^\d{4}$/.test(initial[1]) && /^0/.test(initial[1]) ? 4 : 2;
    return { radix: isDec ? 10 : 16, modVal: mod, low: low, step: step ? valueOf(step[1]) : 1,
      direction: down ? 'down' : 'up',
      padWidth: padW,
      resetOnOverflow: /(?:越界|超过上限|低于下限|超出范围|越过边界)[^,，。;；\n]{0,10}(?:回到|返回|重置|从头)/.test(text),
      initVal: initial ? valueOf(initial[1]) : range && down ? mod - 1 : low };
  }

  function synthesisGaps(spec, coreText) {
    var text = normalized(coreText);
    if (spec.kind === 'sw_sram_mode') {
      var swSramChecks = [
        [/低电平(?:有效|选中|触发|时选择)/, '低电平有效开关判别'],
        [/回读|读回|校验|比对|核对数据/, 'SRAM 回读校验逻辑'],
        [/递减|倒序|反序|逆序/, '递减或倒序写入数据'],
        [/蜂鸣器|发声|扬声器|报警/, '附加声光报警逻辑'],
        [/中断|8254|定时|串口|数码管|矩阵键盘/, '额外外设联动逻辑']
      ];
      var swGaps = [];
      clauses(coreText).forEach(function (part) {
        var normalizedPart = normalized(part);
        swSramChecks.some(function (check) {
          if (!check[0].test(normalizedPart)) return false;
          swGaps.push('待实现' + check[1] + '：' + part);
          return true;
        });
      });
      return swGaps;
    }
    if (spec.kind === 'sw_led_mode') {
      var swLedChecks = [
        [/低电平(?:有效|选中|触发|时选择)/, '低电平有效开关判别'],
        [/闪烁|流水|跑马|移位|延时/, '动态闪烁或移位灯效'],
        [/蜂鸣器|发声|扬声器|报警/, '附加声光报警逻辑']
      ];
      var ledGaps = [];
      clauses(coreText).forEach(function (part) {
        var normalizedPart = normalized(part);
        swLedChecks.some(function (check) {
          if (!check[0].test(normalizedPart)) return false;
          ledGaps.push('待实现' + check[1] + '：' + part);
          return true;
        });
      });
      return ledGaps;
    }
    if (spec.kind === 'sw_pit_freq') {
      var swPitChecks = [
        [/低电平(?:有效|选中|触发|时选择)/, '低电平有效开关判别'],
        [/占空比|pwm|非对称/, '非 50% 占空比方波控制'],
        [/out[12]|\bclk[12]\b|级联|串联/, '非 CH0 单级通道配置']
      ];
      var pitGaps = [];
      clauses(coreText).forEach(function (part) {
        var normalizedPart = normalized(part);
        swPitChecks.some(function (check) {
          if (!check[0].test(normalizedPart)) return false;
          pitGaps.push('待实现' + check[1] + '：' + part);
          return true;
        });
      });
      return pitGaps;
    }
    if (spec.kind === 'sw_irq_sram') {
      var swIrqChecks = [
        [/回读|读回|校验|比对/, 'SRAM 回读校验逻辑'],
        [/双中断|kk1.*kk2|kk2.*kk1/, '双脉冲独立中断逻辑'],
        [/蜂鸣器|发声|扬声器|报警/, '附加声光报警逻辑']
      ];
      var irqGaps = [];
      clauses(coreText).forEach(function (part) {
        var normalizedPart = normalized(part);
        swIrqChecks.some(function (check) {
          if (!check[0].test(normalizedPart)) return false;
          irqGaps.push('待实现' + check[1] + '：' + part);
          return true;
        });
      });
      return irqGaps;
    }
    if (spec.kind === 'sw_dac_level') {
      var swDacChecks = [
        [/低电平(?:有效|选中|触发|时选择)/, '低电平有效开关判别'],
        [/负电压|双极性|-\d/, '负电压或双极性输出'],
        [/蜂鸣器|发声|扬声器|报警/, '附加声光报警逻辑']
      ];
      var dacGaps = [];
      clauses(coreText).forEach(function (part) {
        var normalizedPart = normalized(part);
        swDacChecks.some(function (check) {
          if (!check[0].test(normalizedPart)) return false;
          dacGaps.push('待实现' + check[1] + '：' + part);
          return true;
        });
      });
      return dacGaps;
    }
    if (spec.kind === 'sw_uart_tx') {
      var swUartChecks = [
        [/低电平(?:有效|选中|触发|时选择)/, '低电平有效开关判别'],
        [/回环校验|比对|屏幕打印|回显/, '串口回环接收与屏显逻辑'],
        [/中断|8259/, '串口中断收发逻辑']
      ];
      var uartGaps = [];
      clauses(coreText).forEach(function (part) {
        var normalizedPart = normalized(part);
        swUartChecks.some(function (check) {
          if (!check[0].test(normalizedPart)) return false;
          uartGaps.push('待实现' + check[1] + '：' + part);
          return true;
        });
      });
      return uartGaps;
    }
    if (spec.kind === 'key_led_bridge') {
      var klChecks = [
        [/数码管|七段|段码/, '数码管同步显示（单片 8255 接矩阵键盘与 8 位 LED 时已占满 PA/PB/PC 低四位）'],
        [/8254|定时|中断|8259|串口|8251|sram|adc|dac/, '额外外设联动逻辑'],
        [/长按[^，,。；;\n]{0,10}(?:连发|连加|自动(?:加|重复)|加速)|松手(?:时|才)(?:执行|加|减)|双击/, '额外的按键时序'],
        [/饱和|停止计数|到达.{0,8}(?:上限|下限)|模\s*\d+|十进制/, '指定的计数边界或显示格式'],
        [/(?:不(?:用|许|得|要)|禁止)\s*(?:使用\s*)?esc/, '指定的退出限制']
      ];
      var klGaps = [];
      clauses(coreText).forEach(function (part) {
        var normalizedPart = normalized(part);
        klChecks.some(function (check) {
          if (!check[0].test(normalizedPart)) return false;
          klGaps.push('待实现' + check[1] + '：' + part);
          return true;
        });
      });
      return klGaps;
    }
    if (spec.kind === 'sw_led_flow' || spec.kind === 'irq_led_flow' ||
        spec.kind === 'pit_dac_wave_cycle' || spec.kind === 'irq_pit_period' ||
        spec.kind === 'mock_sim') {
      return [];
    }
    var checks = [
      [/(?:当|若|如果|否则).{0,28}(?:步长|每次加|每次减|加[2-9]|减[2-9])/, '按条件改变步长'],
      [/共阳|低电平(?:有效|点亮)|(?:段码|灯码).{0,6}(?:取反|反相)/, '指定的显示或 LED 极性'],
      [/led.{0,20}(?:只能|只使用|只亮|必须.{0,8}(?:p[abc]|接))|只(?:使用|点亮|保留)\s*d[0-7]/, '指定的 LED 端口或灯位'],
      [/(?:必须|要求).{0,6}(?:保留|使用)|(?:换向|锁定|锁住|长按|报警|取平均|求平均)/, '附加控制逻辑']
    ];
    if (!spec.allSixSync) {
      checks.splice(2, 0, [/(?:数码管|显示).{0,12}(?:三|四|五|六|[3-6])\s*(?:个|位)|(?:三|四|五|六|[3-6])\s*位.{0,5}(?:十进制|十六进制)/, '非两位显示格式']);
    }
    if (spec.kind === 'adc_seg_led') {
      var adcChecks = [
        [/\beoc\b|转换完成(?:信号|后|才)|超时/, 'ADC 转换完成查询或超时处理'],
        [/多次采样|平均|滤波|定时|轮流|交替采样/, '额外的采样流程']
      ];
      if (spec.segMode !== 'volt') {
        adcChecks.push([/电压值|x\.xx|显示.{0,14}(?:电压|伏)|十进制|10\s*进制/, '电压换算或十进制输出']);
      }
      if (spec.ledMode !== 'alarm') {
        adcChecks.push([/阈值|超过|高于|低于|报警/, '阈值报警输出']);
      }
      checks = checks.concat(adcChecks);
      if (spec.ledMode === 'alarm') {
        checks = checks.map(function (c) {
          return String(c[0]).indexOf('报警') >= 0 ? [/(?:必须|要求).{0,6}(?:保留|使用)|(?:换向|锁定|锁住|长按|取平均|求平均)/, '附加控制逻辑'] : c;
        });
      }
    } else {
      checks = checks.concat([
        [spec.pauseKey ? /复位|(?:按键|kk[12]).{0,12}(?:清零|归零)|(?:计数到.{0,12}后停止)/ :
          /暂停|恢复|继续|复位|(?:按键|kk[12]).{0,12}(?:清零|归零)|(?:计数到.{0,12}后停止)/, '暂停、恢复、复位或停止'],
        [/out[12]|\bclk[12]\b|仅.{0,5}轮询|只轮询|(?:禁用|禁止|不用|不允许|无需).{0,8}中断/, '指定的定时通道或中断方式'],
        [spec.trigger === 'kk1_kk2' ? /kk1.{0,12}mir7|kk2.{0,12}mir6/ : (spec.irqLine === 'MIR6' ? /\bmir7\b|\birq7\b/ : /\bmir6\b|\birq6\b/), '指定的中断线路']
      ]);
      if (spec.trigger === 'pit' && timerClockMismatch(text)) {
        checks.push([/\b(?:khz|mhz)\b/, '非 18.432 kHz 的定时输入时钟']);
      }
      if (spec.trigger === 'pit' && /kk[12]|单脉冲/.test(text)) {
        var extraKey = spec.pauseKey === 'KK1' ? /kk2/ : spec.pauseKey === 'KK2' ? /kk1/ : /kk[12]|单脉冲/;
        checks.push([extraKey, '单脉冲按键控制']);
      }
    }
    var gaps = [];
    clauses(coreText).forEach(function (part) {
      var normalizedPart = normalized(part);
      checks.some(function (check) {
        if (!check[0].test(normalizedPart)) return false;
        gaps.push('待实现' + check[1] + '：' + part);
        return true;
      });
    });
    return gaps;
  }

  function parseAsmNumToken(tok) {
    if (!tok) return null;
    var s = String(tok).trim().toLowerCase();
    if (/^0x[0-9a-f]+$/.test(s)) return parseInt(s.slice(2), 16);
    if (/^[0-9a-f]+h$/.test(s)) return parseInt(s.slice(0, -1), 16);
    if (/^\d+$/.test(s)) return parseInt(s, 10);
    return null;
  }

  function extractSwSramModeSpec(seg, text, found) {
    var hasSram = found.indexOf(10) >= 0;
    var hasSw = found.indexOf(8) >= 0;
    var hasLed = found.indexOf(3) >= 0;
    var otherHeavy = [0, 1, 4, 5, 6, 7, 9, 11].some(function (m) { return found.indexOf(m) >= 0; });
    if (!hasSram || !hasSw || otherHeavy) return null;

    var rawText = (seg && seg.coreText) ? seg.coreText : text;
    var normFull = normalized(rawText);
    var segments = String(rawText || '').split(/[\n。；;]+/).map(function (s) { return s.trim(); }).filter(Boolean);
    var subSegments = [];
    segments.forEach(function (line) {
      // 若同一句内用逗号连写多个“当K0...，当K1...，K0、K1分别输出...”，按逗号再细拆并合并回写项
      var parts = line.split(/[，,]+/).map(function (p) { return p.trim(); }).filter(Boolean);
      var buf = '';
      parts.forEach(function (p) {
        var np = normalized(p);
        var startsNewBranch = /^(?:当|若|如果|拨动?)?\s*(?:开关\s*)?k[0-7]\b/.test(np) ||
          /分别.*(?:输出|显示)|多个开关同时|没有开关/.test(np);
        if (buf && startsNewBranch) {
          subSegments.push(buf);
          buf = p;
        } else {
          buf = buf ? (buf + '，' + p) : p;
        }
      });
      if (buf) subSegments.push(buf);
    });

    // 1. 解析平行 LED 输出映射，例如“当K0、K1、K2分别被选中时，8255的B口对应输出01H、02H、04H”
    var ledMap = Object.create(null);
    subSegments.forEach(function (line) {
      var nl = normalized(line);
      if (!/分别|对应/.test(nl) || !/输出|灯|led/.test(nl)) return;
      var kMatches = nl.match(/\bk([0-7])\b/g) || [];
      var hexMatches = nl.match(/(?:0x[0-9a-f]{1,2}|[0-9a-f]{2}h)\b/g) || [];
      if (kMatches.length >= 2 && hexMatches.length >= kMatches.length) {
        var idx;
        for (idx = 0; idx < kMatches.length; idx += 1) {
          var b = Number(kMatches[idx].slice(1));
          var lv = parseAsmNumToken(hexMatches[idx]);
          if (lv !== null && lv >= 0 && lv <= 255) ledMap[b] = lv;
        }
      }
    });

    // 2. 逐条解析各开关绑定的 SRAM 写入模式（规则字 / 非规则字 / 字节）
    var modes = [];
    var usedBits = Object.create(null);
    var parseErr = null;
    subSegments.forEach(function (line) {
      var nl = normalized(line);
      if (/分别|多个开关同时|没有开关/.test(nl)) return;
      var kHits = nl.match(/\bk([0-7])\b/g) || [];
      if (kHits.length !== 1) return;
      var swBit = Number(kHits[0].slice(1));
      var mode = null;
      if (/非规则字|奇地址|奇数地址|奇偏移/.test(nl)) mode = 'odd_word';
      else if (/规则字|偶地址|偶数地址|偶偏移|16\s*位/.test(nl)) mode = 'even_word';
      else if (/字节写入|字节方式|按字节|字节|8\s*位/.test(nl)) mode = 'byte';
      else if (/写字|字写入/.test(nl)) mode = 'even_word';
      if (!mode) return;

      if (usedBits[swBit]) {
        parseErr = '开关 K' + swBit + ' 重复绑定了多种 SRAM 写入模式，请核对开关分配。';
        return;
      }
      usedBits[swBit] = true;

      var offM = /8000\s*:\s*([0-9a-f]{1,4})h?\b/i.exec(nl) ||
        /偏移\s*(?:地址)?\s*(?:为|从|=|:)?\s*([0-9a-f]{1,4})h\b/i.exec(nl);
      var offset = offM ? parseInt(offM[1], 16) : (mode === 'odd_word' ? 1 : 0);
      if (mode === 'even_word' && !/规则字|偶地址|偶数地址/.test(nl) && (offset & 1) === 1) mode = 'odd_word';

      var rangeM = /(?:将|把|写入|数据|从|[（(])\s*(?:为)?\s*([0-9a-f]{1,4}h|0x[0-9a-f]{1,4}|\d+)\s*(?:[~～\-—]|到|至)\s*([0-9a-f]{1,4}h|0x[0-9a-f]{1,4}|\d+)/i.exec(nl);
      var startVal = 0;
      var rangeCount = null;
      if (rangeM) {
        var sVal = parseAsmNumToken(rangeM[1]);
        var eVal = parseAsmNumToken(rangeM[2]);
        if (sVal !== null) startVal = sVal;
        if (sVal !== null && eVal !== null && eVal >= sVal) rangeCount = eVal - sVal + 1;
      }

      var cntM = /共\s*(\d+)\s*个/.exec(nl) || /(\d+)\s*个\s*(?:16\s*位|8\s*位|规则字|非规则字|字|字节|数据)/.exec(nl);
      var count = cntM ? Number(cntM[1]) : (rangeCount !== null ? rangeCount : 16);

      var inlineLedM = /(?:b口|a口|c口|led|输出)\s*(?:对应)?\s*(?:输出|显示)?\s*(0x[0-9a-f]{1,2}|[0-9a-f]{2}h)\b/i.exec(nl);
      var ledVal = inlineLedM ? parseAsmNumToken(inlineLedM[1]) :
        (ledMap[swBit] !== undefined ? ledMap[swBit] : (1 << swBit));

      if (count < 1 || count > 256 || count % 1 !== 0) {
        parseErr = 'K' + swBit + ' 对应的 SRAM 写入个数（' + count + '）超出 1–256 范围，请核对数量。';
        return;
      }
      if (offset < 0 || offset > 0x7FFF) {
        parseErr = 'K' + swBit + ' 对应的 SRAM 起始偏移超出有效范围，请核对地址。';
        return;
      }
      if (mode === 'byte' && (startVal < 0 || startVal > 255)) {
        parseErr = 'K' + swBit + ' 字节写入初值超出 00H–FFH 范围，请核对。';
        return;
      }

      modes.push({
        swBit: swBit,
        mask: 1 << swBit,
        mode: mode,
        offset: offset,
        count: count,
        startVal: startVal,
        ledVal: ledVal
      });
    });

    if (modes.length < 2) return null;

    // 3. 解析 8255 输入/输出口分配（默认 A 口输入接开关、B 口输出接 LED）
    var inM = /(?:([abc])\s*口|p([abc])\s*口?)[^，,。；;\n]{0,14}?(?:输入|读(?:取)?|接(?:入)?|连(?:接)?)\s*(?:方式[，,]?\s*(?:连(?:接)?|接)?)?\s*(?:拨码)?开关|(?:拨码)?开关[^，,。；;\n]{0,10}?(?:接(?:到|入)?|连(?:到)?|经)\s*(?:8255\s*的?\s*)?(?:([abc])\s*口|p([abc])0?)/i.exec(normFull);
    var outM = /(?:([abc])\s*口|p([abc])\s*口?)[^，,。；;\n]{0,14}?(?:输出|驱动|控制|控|接)\s*(?:方式[，,]?\s*(?:连(?:接)?|接)?)?\s*(?:到)?\s*(?:8\s*(?:位|盏|个))?\s*(?:led|灯|数据灯)|(?:led|灯|数据灯)[^，,。；;\n]{0,10}?(?:接(?:到|在)?|连(?:到)?|由)\s*(?:8255\s*的?\s*)?(?:([abc])\s*口|p([abc])0?)/i.exec(normFull);
    var inPort = inM ? (inM[1] || inM[2] || inM[3] || inM[4]).toUpperCase() : 'A';
    var outPort = outM ? (outM[1] || outM[2] || outM[3] || outM[4]).toUpperCase() : 'B';

    var spec = {
      kind: 'sw_sram_mode',
      modes: modes,
      inPort: inPort,
      outPort: outPort,
      withLed: hasLed || Object.keys(ledMap).length > 0,
      exclusive: /只允许一个|单开关|多个开关同时|没有开关被选中|互斥|仅一个/.test(normFull) || true,
      slots: {}
    };
    if (parseErr) spec.error = parseErr;
    if (spec.withLed && inPort === outPort) {
      spec.error = '8255 的开关输入口与 LED 输出口不能同为 ' + inPort + ' 口，请分配不同端口。';
    }
    var ppiSlot = chipSlot(text, '8255|并行口', null);
    if (ppiSlot !== null) {
      if (ppiSlot < 0 || ppiSlot > 3 || ppiSlot % 1 !== 0) {
        if (!spec.error) spec.error = '8255 的片选 IOY' + ppiSlot + ' 无效，请使用 IOY0–IOY3。';
      } else {
        spec.slots['8255'] = ppiSlot;
      }
    }
    spec.gaps = synthesisGaps(spec, seg.coreText || seg.matchText);
    return spec;
  }

  function splitBranchSegments(rawText) {
    var segments = String(rawText || '').split(/[\n。；;]+/).map(function (s) { return s.trim(); }).filter(Boolean);
    var subSegments = [];
    segments.forEach(function (line) {
      var parts = line.split(/[，,]+/).map(function (p) { return p.trim(); }).filter(Boolean);
      var buf = '';
      parts.forEach(function (p) {
        var np = normalized(p);
        var startsNewBranch = /^(?:当|若|如果|拨动?)?\s*(?:开关\s*)?k[0-7]\b/.test(np) ||
          /分别.*(?:输出|显示)|多个开关同时|没有开关/.test(np);
        if (buf && startsNewBranch) {
          subSegments.push(buf);
          buf = p;
        } else {
          buf = buf ? (buf + '，' + p) : p;
        }
      });
      if (buf) subSegments.push(buf);
    });
    return subSegments;
  }

  function parseParallelLedMap(subSegments) {
    var ledMap = Object.create(null);
    subSegments.forEach(function (line) {
      var nl = normalized(line);
      if (!/分别|对应/.test(nl) || !/输出|灯|led/.test(nl)) return;
      var kMatches = nl.match(/\bk([0-7])\b/g) || [];
      var hexMatches = nl.match(/(?:0x[0-9a-f]{1,2}|[0-9a-f]{2}h)\b/g) || [];
      if (kMatches.length >= 2 && hexMatches.length >= kMatches.length) {
        var idx;
        for (idx = 0; idx < kMatches.length; idx += 1) {
          var b = Number(kMatches[idx].slice(1));
          var lv = parseAsmNumToken(hexMatches[idx]);
          if (lv !== null && lv >= 0 && lv <= 255) ledMap[b] = lv;
        }
      }
    });
    return ledMap;
  }

  function parsePpiInOutPorts(normFull) {
    var inM = /(?:([abc])\s*口|p([abc])\s*口?)[^，,。；;\n]{0,14}?(?:输入|读(?:取)?|接(?:入)?|连(?:接)?)\s*(?:方式[，,]?\s*(?:连(?:接)?|接)?)?\s*(?:拨码)?开关|(?:拨码)?开关[^，,。；;\n]{0,10}?(?:接(?:到|入)?|连(?:到)?|经)\s*(?:8255\s*的?\s*)?(?:([abc])\s*口|p([abc])0?)/i.exec(normFull);
    var outM = /(?:([abc])\s*口|p([abc])\s*口?)[^，,。；;\n]{0,14}?(?:输出|驱动|控制|控|接)\s*(?:方式[，,]?\s*(?:连(?:接)?|接)?)?\s*(?:到)?\s*(?:8\s*(?:位|盏|个))?\s*(?:led|灯|数据灯)|(?:led|灯|数据灯)[^，,。；;\n]{0,10}?(?:接(?:到|在)?|连(?:到)?|由)\s*(?:8255\s*的?\s*)?(?:([abc])\s*口|p([abc])0?)/i.exec(normFull);
    return {
      inPort: inM ? (inM[1] || inM[2] || inM[3] || inM[4]).toUpperCase() : 'A',
      outPort: outM ? (outM[1] || outM[2] || outM[3] || outM[4]).toUpperCase() : 'B'
    };
  }

  function extractSwLedModeSpec(seg, text, found) {
    var hasSw = found.indexOf(8) >= 0;
    var hasLed = found.indexOf(3) >= 0;
    var otherHeavy = [0, 1, 4, 5, 6, 7, 9, 10, 11].some(function (m) { return found.indexOf(m) >= 0; });
    if (!hasSw || !hasLed || otherHeavy) return null;

    var rawText = (seg && seg.coreText) ? seg.coreText : text;
    var normFull = normalized(rawText);
    if (/组合|查表|按位取反|高四位.*低四位.*交换|交换.*高四位|倒序|反序/.test(normFull)) return null;
    var subSegments = splitBranchSegments(rawText);
    var modes = [];
    var usedBits = Object.create(null);
    var parseErr = null;

    subSegments.forEach(function (line) {
      var nl = normalized(line);
      if (/分别|多个开关同时|没有开关|组合/.test(nl)) return;
      var kHits = nl.match(/\bk([0-7])\b/g) || [];
      if (kHits.length !== 1) return;
      var swBit = Number(kHits[0].slice(1));
      var hexM = /(?:输出|显示|灯码|送)\s*(?:为|=|:)?\s*(0x[0-9a-f]{1,2}|0?[0-9a-f]{2}h)\b/i.exec(nl) ||
        /[（(]\s*(0x[0-9a-f]{1,2}|0?[0-9a-f]{2}h)\s*[）)]/i.exec(nl);
      var ledVal = hexM ? parseAsmNumToken(hexM[1]) : null;
      if (ledVal === null) {
        if (/全亮/.test(nl)) ledVal = 0xFF;
        else if (/全灭|全熄/.test(nl)) ledVal = 0x00;
        else if (/低[四4]位/.test(nl)) ledVal = 0x0F;
        else if (/高[四4]位/.test(nl)) ledVal = 0xF0;
        else if (/偶数位|交替/.test(nl)) ledVal = 0x55;
        else if (/奇数位/.test(nl)) ledVal = 0xAA;
      }
      if (ledVal === null) return;
      if (usedBits[swBit]) {
        parseErr = '开关 K' + swBit + ' 重复绑定了多种 LED 灯码，请核对开关分配。';
        return;
      }
      if (ledVal < 0 || ledVal > 255) {
        parseErr = '开关 K' + swBit + ' 对应的 LED 灯码超出 00H–FFH 范围。';
        return;
      }
      usedBits[swBit] = true;
      modes.push({ swBit: swBit, mask: 1 << swBit, ledVal: ledVal });
    });

    if (modes.length < 2) return null;
    var ports = parsePpiInOutPorts(normFull);
    var spec = {
      kind: 'sw_led_mode',
      modes: modes,
      inPort: ports.inPort,
      outPort: ports.outPort,
      idleLedVal: 0,
      slots: {}
    };
    if (parseErr) spec.error = parseErr;
    if (ports.inPort === ports.outPort) {
      spec.error = '8255 的开关输入口与 LED 输出口不能同为 ' + ports.inPort + ' 口，请分配不同端口。';
    }
    var ppiSlot = chipSlot(text, '8255|并行口', null);
    if (ppiSlot !== null) {
      if (ppiSlot < 0 || ppiSlot > 3 || ppiSlot % 1 !== 0) {
        if (!spec.error) spec.error = '8255 的片选 IOY' + ppiSlot + ' 无效，请使用 IOY0–IOY3。';
      } else {
        spec.slots['8255'] = ppiSlot;
      }
    }
    spec.gaps = synthesisGaps(spec, seg.coreText || seg.matchText);
    return spec;
  }

  function extractSwPitFreqSpec(seg, text, found) {
    var hasPit = found.indexOf(0) >= 0;
    var hasSw = found.indexOf(8) >= 0;
    var hasLed = found.indexOf(3) >= 0;
    var otherHeavy = [4, 5, 6, 7, 9, 10, 11].some(function (m) { return found.indexOf(m) >= 0; });
    if (!hasPit || !hasSw || otherHeavy) return null;

    var rawText = (seg && seg.coreText) ? seg.coreText : text;
    var normFull = normalized(rawText);
    if (/流水灯|跑马灯|移位|逐个点亮|逐灯/.test(normFull)) return null;
    if (!/方波|频率|hz\b/.test(normFull)) return null;

    var clkHz = /1\s*mhz\b/.test(normFull) ? 1000000 : 18432;
    var subSegments = splitBranchSegments(rawText);
    var ledMap = parseParallelLedMap(subSegments);
    var modes = [];
    var usedBits = Object.create(null);
    var parseErr = null;

    subSegments.forEach(function (line) {
      var nl = normalized(line);
      if (/分别|多个开关同时|没有开关/.test(nl)) return;
      var kHits = nl.match(/\bk([0-7])\b/g) || [];
      if (kHits.length !== 1) return;
      var swBit = Number(kHits[0].slice(1));
      var khzM = /(\d+(?:\.\d+)?)\s*khz\b/i.exec(nl);
      var hzM = /(\d+(?:\.\d+)?)\s*hz\b/i.exec(nl);
      var freqHz = khzM ? (Number(khzM[1]) * 1000) : hzM ? Number(hzM[1]) : null;
      if (freqHz === null) {
        var secVal = secondsIn(nl);
        if (secVal !== null && secVal > 0) freqHz = 1 / secVal;
      }
      if (freqHz === null || !(freqHz > 0)) return;

      if (usedBits[swBit]) {
        parseErr = '开关 K' + swBit + ' 重复绑定了多个输出频率，请核对开关分配。';
        return;
      }
      usedBits[swBit] = true;
      var divisor = Math.round(clkHz / freqHz);
      if (divisor < 2 || divisor > 65536) {
        parseErr = 'K' + swBit + ' 对应的频率 ' + freqHz + ' Hz 在 ' + clkHz + ' Hz 时钟下分频初值（' + divisor + '）超出单级 8254 范围（2–65536）。';
        return;
      }
      var inlineLedM = /(?:b口|a口|c口|led|输出)\s*(?:对应)?\s*(?:输出|显示)?\s*(0x[0-9a-f]{1,2}|0?[0-9a-f]{2}h)\b/i.exec(nl);
      var ledVal = inlineLedM ? parseAsmNumToken(inlineLedM[1]) :
        (ledMap[swBit] !== undefined ? ledMap[swBit] : (1 << swBit));
      modes.push({
        swBit: swBit,
        mask: 1 << swBit,
        freqHz: freqHz,
        divisor: divisor,
        ledVal: ledVal
      });
    });

    if (modes.length < 2) return null;
    var ports = parsePpiInOutPorts(normFull);
    var spec = {
      kind: 'sw_pit_freq',
      clkHz: clkHz,
      modes: modes,
      inPort: ports.inPort,
      outPort: ports.outPort,
      withLed: hasLed || Object.keys(ledMap).length > 0,
      slots: {}
    };
    if (parseErr) spec.error = parseErr;
    if (spec.withLed && ports.inPort === ports.outPort) {
      spec.error = '8255 的开关输入口与 LED 输出口不能同为 ' + ports.inPort + ' 口，请分配不同端口。';
    }
    var pitSlot = chipSlot(text, '8254|定时|计数器', null);
    var ppiSlot = chipSlot(text, '8255|并行口', null);
    if (pitSlot !== null) {
      if (pitSlot < 0 || pitSlot > 3 || pitSlot % 1 !== 0) {
        if (!spec.error) spec.error = '8254 的片选 IOY' + pitSlot + ' 无效，请使用 IOY0–IOY3。';
      } else spec.slots['8254'] = pitSlot;
    }
    if (ppiSlot !== null) {
      if (ppiSlot < 0 || ppiSlot > 3 || ppiSlot % 1 !== 0) {
        if (!spec.error) spec.error = '8255 的片选 IOY' + ppiSlot + ' 无效，请使用 IOY0–IOY3。';
      } else spec.slots['8255'] = ppiSlot;
    }
    if (typeof spec.slots['8254'] === 'number' && spec.slots['8254'] === spec.slots['8255']) {
      if (!spec.error) spec.error = '8254 与 8255 都指定了 IOY' + spec.slots['8254'] + '，请分配不同片选。';
    }
    spec.gaps = synthesisGaps(spec, seg.coreText || seg.matchText);
    return spec;
  }

  function extractSwIrqSramSpec(seg, text, found) {
    var hasSram = found.indexOf(10) >= 0;
    var hasSw = found.indexOf(8) >= 0;
    var hasIrqOrPulse = found.indexOf(1) >= 0 || found.indexOf(11) >= 0;
    var otherHeavy = [0, 4, 5, 6, 7, 9].some(function (m) { return found.indexOf(m) >= 0; });
    if (!hasSram || !hasSw || !hasIrqOrPulse || otherHeavy) return null;

    var rawText = (seg && seg.coreText) ? seg.coreText : text;
    var normFull = normalized(rawText);
    if (!/(?:单脉冲|kk[12]|mir[67]|irq[67]|中断)/.test(normFull) || !/(?:存入|写入|记录|保存)/.test(normFull)) return null;
    if (/序号|01h.*10h|次数存入/.test(normFull) && !/开关值|开关状态|当前开关/.test(normFull)) return null;
    if (/按字|规则字|非规则字|16\s*位|高字节|低字节|奇地址|k3\s*[:：]\s*k2/.test(normFull)) return null;
    if (/(?:k[1-7]\s*k[0-6]|00[^0-9]{0,16}01[^0-9]{0,16}10|低\s*[4四]\s*位|高\s*[4四]\s*位|按位取反|异或|xor)/.test(normFull)) return null;

    var offM = /8000\s*:\s*([0-9a-f]{1,4})h?\b/i.exec(normFull);
    var offset = offM ? parseInt(offM[1], 16) : 0;
    var cntM = /(?:共记录|记录满|写满|共写入|共存入|连续记录|共)\s*(\d+)\s*(?:次|个|字节)/.exec(normFull) ||
      /(\d+)\s*(?:次|个字节)/.exec(normFull);
    var count = cntM ? Number(cntM[1]) : 16;
    var pulseKey = /\bkk2\b/.test(normFull) && !/\bkk1\b/.test(normFull) ? 'KK2' : 'KK1';
    var irqLine = /\b(?:mir6|irq6)\b/.test(normFull) && !/\b(?:mir7|irq7)\b/.test(normFull) ? 'MIR6' : 'MIR7';
    var ports = parsePpiInOutPorts(normFull);

    var spec = {
      kind: 'sw_irq_sram',
      pulseKey: pulseKey,
      irqLine: irqLine,
      offset: offset,
      count: count,
      withLed: found.indexOf(3) >= 0,
      inPort: ports.inPort,
      outPort: ports.outPort,
      slots: {}
    };
    if (count < 1 || count > 256 || count % 1 !== 0) {
      spec.error = 'SRAM 记录次数（' + count + '）超出 1–256 范围，请核对。';
    } else if (offset < 0 || offset > 0x7FFF) {
      spec.error = 'SRAM 起始偏移超出有效范围，请核对。';
    } else if (spec.withLed && ports.inPort === ports.outPort) {
      spec.error = '8255 的开关输入口与 LED 输出口不能同为 ' + ports.inPort + ' 口，请分配不同端口。';
    }
    var ppiSlot = chipSlot(text, '8255|并行口', null);
    if (ppiSlot !== null) {
      if (ppiSlot < 0 || ppiSlot > 3 || ppiSlot % 1 !== 0) {
        if (!spec.error) spec.error = '8255 的片选 IOY' + ppiSlot + ' 无效，请使用 IOY0–IOY3。';
      } else spec.slots['8255'] = ppiSlot;
    }
    spec.gaps = synthesisGaps(spec, seg.coreText || seg.matchText);
    return spec;
  }

  function extractSwDacLevelSpec(seg, text, found) {
    var hasDac = found.indexOf(5) >= 0;
    var hasSw = found.indexOf(8) >= 0;
    var hasLed = found.indexOf(3) >= 0;
    var otherHeavy = [0, 1, 4, 6, 7, 9, 10, 11].some(function (m) { return found.indexOf(m) >= 0; });
    if (!hasDac || !hasSw || otherHeavy) return null;

    var rawText = (seg && seg.coreText) ? seg.coreText : text;
    var normFull = normalized(rawText);
    if (/锯齿波?|三角波?|阶梯波?|正弦波?|方波|组合/.test(normFull)) return null;

    var subSegments = splitBranchSegments(rawText);
    var ledMap = parseParallelLedMap(subSegments);
    var modes = [];
    var usedBits = Object.create(null);
    var parseErr = null;

    subSegments.forEach(function (line) {
      var nl = normalized(line);
      if (/分别|多个开关同时|没有开关/.test(nl)) return;
      var kHits = nl.match(/\bk([0-7])\b/g) || [];
      if (kHits.length !== 1) return;
      var swBit = Number(kHits[0].slice(1));

      var dacHexM = /(?:tlc7528|dac|数模)\s*(?:输出|写入|送出?)\s*(?:为|=|:)?\s*(0x[0-9a-f]{1,2}|0?[0-9a-f]{2}h)\b/i.exec(nl);
      var dacCode = dacHexM ? parseAsmNumToken(dacHexM[1]) : null;
      var voltM = /(\d+(?:\.\d+)?)\s*(?:v\b|伏)/.exec(nl);
      var voltVal = voltM ? Number(voltM[1]) : null;
      if (dacCode === null && voltVal !== null) {
        if (voltVal < 0 || voltVal > 5.05) {
          parseErr = 'K' + swBit + ' 对应的 DAC 输出电压（' + voltVal + 'V）超出 0–5V 范围。';
          return;
        }
        dacCode = Math.max(0, Math.min(255, Math.round((voltVal * 255) / 5)));
      }
      if (dacCode === null) return;
      if (dacCode < 0 || dacCode > 255) {
        parseErr = 'K' + swBit + ' 对应的 DAC 数字量超出 00H–FFH 范围。';
        return;
      }
      if (usedBits[swBit]) {
        parseErr = '开关 K' + swBit + ' 重复绑定了多个 DAC 输出电平，请核对开关分配。';
        return;
      }
      usedBits[swBit] = true;
      var ledM = /(?:[abc]\s*口|led)\s*(?:对应)?\s*(?:输出|显示|点亮)?\s*(0x[0-9a-f]{1,2}|0?[0-9a-f]{2}h)\b/i.exec(nl);
      var ledVal = ledM ? parseAsmNumToken(ledM[1]) :
        (ledMap[swBit] !== undefined ? ledMap[swBit] : (1 << swBit));
      modes.push({
        swBit: swBit,
        mask: 1 << swBit,
        dacCode: dacCode,
        voltText: voltVal !== null ? (voltVal + 'V') : (Math.round(dacCode * 500 / 255) / 100 + 'V'),
        ledVal: ledVal
      });
    });

    if (modes.length < 2) return null;
    var ports = parsePpiInOutPorts(normFull);
    var spec = {
      kind: 'sw_dac_level',
      modes: modes,
      inPort: ports.inPort,
      outPort: ports.outPort,
      withLed: hasLed || Object.keys(ledMap).length > 0,
      idleDacCode: 0,
      slots: {}
    };
    if (parseErr) spec.error = parseErr;
    if (spec.withLed && ports.inPort === ports.outPort) {
      spec.error = '8255 的开关输入口与 LED 输出口不能同为 ' + ports.inPort + ' 口，请分配不同端口。';
    }
    var dacSlot = chipSlot(text, 'tlc7528|dac|数模', null);
    var ppiSlot = chipSlot(text, '8255|并行口', null);
    if (dacSlot !== null) {
      if (dacSlot < 0 || dacSlot > 3 || dacSlot % 1 !== 0) {
        if (!spec.error) spec.error = 'TLC7528 的片选 IOY' + dacSlot + ' 无效，请使用 IOY0–IOY3。';
      } else spec.slots.TLC7528 = dacSlot;
    }
    if (ppiSlot !== null) {
      if (ppiSlot < 0 || ppiSlot > 3 || ppiSlot % 1 !== 0) {
        if (!spec.error) spec.error = '8255 的片选 IOY' + ppiSlot + ' 无效，请使用 IOY0–IOY3。';
      } else spec.slots['8255'] = ppiSlot;
    }
    if (typeof spec.slots.TLC7528 === 'number' && spec.slots.TLC7528 === spec.slots['8255']) {
      if (!spec.error) spec.error = 'TLC7528 与 8255 都指定了 IOY' + spec.slots.TLC7528 + '，请分配不同片选。';
    }
    spec.gaps = synthesisGaps(spec, seg.coreText || seg.matchText);
    return spec;
  }

  function extractSwUartTxSpec(seg, text, found) {
    var hasSerial = found.indexOf(9) >= 0;
    var hasSw = found.indexOf(8) >= 0;
    var hasLed = found.indexOf(3) >= 0;
    var otherHeavy = [4, 5, 6, 7, 10, 11].some(function (m) { return found.indexOf(m) >= 0; });
    if (!hasSerial || !hasSw || otherHeavy) return null;

    var rawText = (seg && seg.coreText) ? seg.coreText : text;
    var normFull = normalized(rawText);
    if (/回环|自发自收|自收自发/.test(normFull) && !/循环发送\s*(?:0?[0-9a-f]{2}h|['"‘’“”][ -~])/.test(normFull)) return null;

    var subSegments = splitBranchSegments(rawText);
    var ledMap = parseParallelLedMap(subSegments);
    var modes = [];
    var usedBits = Object.create(null);
    var parseErr = null;

    subSegments.forEach(function (line) {
      var nl = normalized(line);
      if (/分别|多个开关同时|没有开关/.test(nl)) return;
      var kHits = nl.match(/\bk([0-7])\b/g) || [];
      if (kHits.length !== 1) return;
      var swBit = Number(kHits[0].slice(1));

      var txHexM = /(?:发送|输出|发出)\s*(?:字节|测试码|数据)?\s*(0x[0-9a-f]{1,2}|0?[0-9a-f]{2}h)\b/i.exec(nl);
      var txCharM = /(?:发送|发出)\s*(?:字符|字母)\s*['"“‘「]?([ -~])['"”’」]?/.exec(foldWidth(line));
      var txByte = txHexM ? parseAsmNumToken(txHexM[1]) : txCharM ? txCharM[1].charCodeAt(0) : null;
      if (txByte === null) return;
      if (txByte < 0 || txByte > 255) {
        parseErr = 'K' + swBit + ' 对应的串口发送字节超出 00H–FFH 范围。';
        return;
      }
      if (usedBits[swBit]) {
        parseErr = '开关 K' + swBit + ' 重复绑定了多个串口发送字节，请核对开关分配。';
        return;
      }
      usedBits[swBit] = true;
      var ledM = /(?:[abc]\s*口|led)\s*(?:对应)?\s*(?:输出|显示|点亮)?\s*(0x[0-9a-f]{1,2}|0?[0-9a-f]{2}h)\b/i.exec(nl);
      var ledVal = ledM ? parseAsmNumToken(ledM[1]) :
        (ledMap[swBit] !== undefined ? ledMap[swBit] : (1 << swBit));
      modes.push({ swBit: swBit, mask: 1 << swBit, txByte: txByte, ledVal: ledVal });
    });

    if (modes.length < 2) return null;
    var baud = baudIn(normFull) || 9600;
    var frameMode = frameIn(normFull) || '8N1';
    var ports = parsePpiInOutPorts(normFull);
    var spec = {
      kind: 'sw_uart_tx',
      baud: baud,
      frameMode: frameMode,
      modes: modes,
      inPort: ports.inPort,
      outPort: ports.outPort,
      withLed: hasLed || Object.keys(ledMap).length > 0,
      slots: {}
    };
    if (parseErr) spec.error = parseErr;
    if (window.tdxEngine && !window.tdxEngine.BAUD_DIVISORS[baud]) {
      spec.error = '8251 串口不支持波特率 ' + baud + ' bps，请使用 1200/2400/4800/9600/19200。';
    } else if (window.tdxEngine && !window.tdxEngine.FRAME_MODES[frameMode]) {
      spec.error = '8251 串口不支持帧格式 ' + frameMode + '，请核对数据位/校验位/停止位。';
    } else if (spec.withLed && ports.inPort === ports.outPort) {
      spec.error = '8255 的开关输入口与 LED 输出口不能同为 ' + ports.inPort + ' 口，请分配不同端口。';
    }
    var uartSlots = [['8251', '8251|串口'], ['8254', '8254|定时|计数器'], ['8255', '8255|并行口']];
    var usedUartSlots = Object.create(null);
    uartSlots.forEach(function (entry) {
      var s = chipSlot(text, entry[1], null);
      if (s === null) return;
      if (s < 0 || s > 3 || s % 1 !== 0) {
        if (!spec.error) spec.error = entry[0] + ' 的片选 IOY' + s + ' 无效，请使用 IOY0–IOY3。';
      } else if (usedUartSlots[s]) {
        if (!spec.error) spec.error = usedUartSlots[s] + ' 与 ' + entry[0] + ' 都指定了 IOY' + s + '，请分配不同片选。';
      } else {
        usedUartSlots[s] = entry[0];
        spec.slots[entry[0]] = s;
      }
    });
    spec.gaps = synthesisGaps(spec, seg.coreText || seg.matchText);
    return spec;
  }

  function extractSwLedFlowSpec(seg, text, found) {
    var hasSw = found.indexOf(8) >= 0;
    var hasLed = found.indexOf(3) >= 0;
    var otherHeavy = [0, 1, 4, 5, 6, 7, 9, 10, 11].some(function (m) { return found.indexOf(m) >= 0; });
    if (!hasSw || !hasLed || otherHeavy) return null;
    var coreNorm = requirementText((seg && seg.coreText) ? seg.coreText : text);
    if (!/流水灯|跑马灯|循环移位|循环流水|(?:从左向右|从右向左|向右|向左).{0,6}(?:流水|移位|循环)/.test(coreNorm)) return null;
    var initLed = /最左|d7|80h/.test(coreNorm) && !/初始[^，,。；;\n]{0,10}(?:最右|d0|01h)/.test(coreNorm) ? 0x80 : 0x01;
    var isSpeedCtrl = /速度|快慢|慢速|快速|加速|减速|节奏|频[率度]/.test(coreNorm) &&
      !/(?:方向|左移[^。；;\n]{0,16}右移|右移[^。；;\n]{0,16}左移|从左向右[^。；;\n]{0,16}从右向左|从右向左[^。；;\n]{0,16}从左向右)/.test(coreNorm);
    var singleSw = !/k1\s*k0|k0\s*k1|\bk1\b|01.{0,16}10|10.{0,16}01/.test(coreNorm);
    var rightCode = 0x01;
    var leftCode = 0x02;
    var fastBit = 1;
    var flowDir = /从左向右|左向右|右移|向右/.test(coreNorm) && !/从右向左|右向左|左移|向左/.test(coreNorm) ? 'right' : 'left';
    if (isSpeedCtrl) {
      if (/k0\s*(?:=|为)\s*0[^，,。；;\n]{0,10}快/.test(coreNorm)) fastBit = 0;
    } else if (!singleSw) {
      if (/(?:10|1\s*0)[^，,。；;\n]{0,10}(?:从左向右|左向右|右移|向右)/.test(coreNorm) &&
          /(?:01|0\s*1)[^，,。；;\n]{0,10}(?:从右向左|右向左|左移|向左)/.test(coreNorm)) {
        rightCode = 0x02;
        leftCode = 0x01;
      }
    } else if (/k0\s*(?:=|为)\s*0[^，,。；;\n]{0,10}(?:从左向右|左向右|右移|向右)/.test(coreNorm)) {
      rightCode = 0x00;
      leftCode = 0x01;
    }
    var spec = {
      kind: 'sw_led_flow',
      controlMode: isSpeedCtrl ? 'speed' : 'direction',
      fastBit: fastBit,
      flowDir: flowDir,
      initLed: initLed,
      singleSwitch: singleSw,
      rightCode: rightCode,
      leftCode: leftCode,
      slots: {}
    };
    var ppiSlot = chipSlot(text, '8255|并行口', null);
    if (ppiSlot !== null) {
      if (ppiSlot < 0 || ppiSlot > 3 || ppiSlot % 1 !== 0) spec.error = '8255 的片选 IOY' + ppiSlot + ' 无效，请使用 IOY0–IOY3。';
      else spec.slots['8255'] = ppiSlot;
    }
    spec.gaps = synthesisGaps(spec, seg.coreText || seg.matchText);
    return spec;
  }

  function extractIrqLedFlowSpec(seg, text, found) {
    var coreNorm = requirementText((seg && seg.coreText) ? seg.coreText : text);
    var hasLed = found.indexOf(3) >= 0 || /反向流水|循环流水/.test(coreNorm);
    var hasPulse = found.indexOf(11) >= 0;
    var otherHeavy = [0, 4, 5, 6, 7, 8, 9, 10].some(function (m) { return found.indexOf(m) >= 0; });
    if (!hasLed || !hasPulse || otherHeavy) return null;
    var dual = (/kk1/.test(coreNorm) && /kk2/.test(coreNorm)) || (/mir6/.test(coreNorm) && /mir7/.test(coreNorm)) || /双脉冲|双中断|两个.*脉冲/.test(coreNorm);
    if (dual) return null;
    if (!/流水灯|跑马灯|循环移位|循环流水|(?:向右|向左).{0,6}(?:流水|移位|循环)/.test(coreNorm)) return null;
    var initLed = /初始[^，,。；;\n]{0,12}(?:最右|d0|01h)/.test(coreNorm) ? 0x01 : 0x80;
    var initDir = /初始[^，,。；;\n]{0,16}(?:从右向左|右向左|向左|左移)/.test(coreNorm) ? 'left' : 'right';
    var toggleDir = /每按一次[^，,。；;\n]{0,10}(?:切换|翻转|反转|换向)|反复切换方向/.test(coreNorm);
    var irqLine = /\b(?:mir7|irq7|ir7)\b/.test(coreNorm) && !/\b(?:mir6|irq6|ir6)\b/.test(coreNorm) ? 'MIR7' : 'MIR6';
    var keyName = /\bkk2\b/.test(coreNorm) && !/\bkk1\b/.test(coreNorm) ? 'KK2' : 'KK1';
    var spec = {
      kind: 'irq_led_flow',
      initLed: initLed,
      initDir: initDir,
      toggleDir: toggleDir,
      irqLine: irqLine,
      keyName: keyName,
      slots: {}
    };
    var ppiSlot = chipSlot(text, '8255|并行口', null);
    if (ppiSlot !== null) {
      if (ppiSlot < 0 || ppiSlot > 3 || ppiSlot % 1 !== 0) spec.error = '8255 的片选 IOY' + ppiSlot + ' 无效，请使用 IOY0–IOY3。';
      else spec.slots['8255'] = ppiSlot;
    }
    spec.gaps = synthesisGaps(spec, seg.coreText || seg.matchText);
    return spec;
  }

  function extractPitDacCycleSpec(seg, text, found) {
    var hasPit = found.indexOf(0) >= 0;
    var hasDac = found.indexOf(5) >= 0;
    var otherHeavy = [2, 3, 4, 6, 7, 8, 9, 10, 11].some(function (m) { return found.indexOf(m) >= 0; });
    if (!hasPit || !hasDac || otherHeavy) return null;
    var coreNorm = requirementText((seg && seg.coreText) ? seg.coreText : text);
    if (!/切换|轮播|轮换|自动换/.test(coreNorm)) return null;
    if (!/四种|4\s*种|多种波形|(?:锯齿|矩形|方波|三角|阶梯)[\s\S]{0,20}(?:锯齿|矩形|方波|三角|阶梯)/.test(coreNorm)) return null;
    var wSpec = extractWaveSpec(coreNorm, text, ['saw', 'square', 'triangle', 'stair']);
    var sec = secondsIn(coreNorm);
    var irqLine = /\b(?:mir6|irq6|ir6)\b/.test(coreNorm) && !/\b(?:mir7|irq7|ir7)\b/.test(coreNorm) ? 'MIR6' : 'MIR7';
    var spec = {
      kind: 'pit_dac_wave_cycle',
      periodSec: sec === null ? 1 : sec,
      waveList: (wSpec && wSpec.waveList) ? wSpec.waveList : ['saw', 'square', 'triangle', 'stair'],
      irqLine: irqLine,
      slots: {}
    };
    var dacSlot = chipSlot(text, 'tlc7528|dac|数模', null);
    var pitSlot = chipSlot(text, '8254|定时|计数器', null);
    if (dacSlot !== null) {
      if (dacSlot < 0 || dacSlot > 2 || dacSlot % 1 !== 0) spec.error = 'TLC7528 片选须为 IOY0–IOY2（IOY3 留给示波器辅助电路的 A/D转换单元）。';
      else spec.slots.TLC7528 = dacSlot;
    }
    if (pitSlot !== null) {
      if (pitSlot < 0 || pitSlot > 2 || pitSlot % 1 !== 0) spec.error = '8254 片选须为 IOY0–IOY2（IOY3 留给示波器辅助电路的 A/D转换单元）。';
      else spec.slots['8254'] = pitSlot;
    }
    if (typeof spec.slots.TLC7528 === 'number' && spec.slots.TLC7528 === spec.slots['8254']) {
      spec.error = 'TLC7528 与 8254 不能共用同一片选 IOY' + spec.slots['8254'] + '。';
    }
    spec.gaps = synthesisGaps(spec, seg.coreText || seg.matchText);
    return spec;
  }

  function extractIrqPitPeriodSpec(seg, text, found) {
    var hasPit = found.indexOf(0) >= 0;
    var hasPulse = found.indexOf(11) >= 0;
    var otherHeavy = [2, 3, 4, 5, 6, 7, 8, 9, 10].some(function (m) { return found.indexOf(m) >= 0; });
    if (!hasPit || !hasPulse || otherHeavy) return null;
    var coreNorm = requirementText((seg && seg.coreText) ? seg.coreText : text);
    if (/(?:按|计)满\s*(?:\d+|[二两三四五六七八九十])\s*次|打印\s*m|方式\s*0|kk1.{0,10}clk0/.test(coreNorm)) return null;
    if (!/方波/.test(coreNorm) || !/周期|频率|换档|缩短|加倍|减半|依次变为|切换/.test(coreNorm)) return null;
    var periods = [];
    var m;
    var secGroupRe = /(\d+(?:\.\d+)?(?:\s*(?:、|,|，|和|与|\/|→|->|及)\s*\d+(?:\.\d+)?)*)\s*(ms|毫秒|s\b|秒)/gi;
    while ((m = secGroupRe.exec(coreNorm))) {
      var unitScale = /ms|毫秒/i.test(m[2]) ? 0.001 : 1;
      var numsInGroup = m[1].match(/\d+(?:\.\d+)?/g) || [];
      numsInGroup.forEach(function (n) {
        var val = Number((Number(n) * unitScale).toFixed(6));
        if (val > 0 && periods.indexOf(val) < 0) periods.push(val);
      });
    }
    if (periods.length < 2) {
      var hzGroupRe = /(\d+(?:\.\d+)?(?:\s*(?:、|,|，|和|与|\/|→|->|及)\s*\d+(?:\.\d+)?)*)\s*(khz|hz)\b/gi;
      while ((m = hzGroupRe.exec(coreNorm))) {
        var hzScale = /khz/i.test(m[2]) ? 1000 : 1;
        var hzsInGroup = m[1].match(/\d+(?:\.\d+)?/g) || [];
        hzsInGroup.forEach(function (n) {
          var hz = Number(n) * hzScale;
          if (hz > 0) {
            var p = Number((1 / hz).toFixed(6));
            if (periods.indexOf(p) < 0) periods.push(p);
          }
        });
      }
    }
    if (periods.length < 2) return null;
    var irqLine = /\b(?:mir7|irq7|ir7)\b/.test(coreNorm) && !/\b(?:mir6|irq6|ir6)\b/.test(coreNorm) ? 'MIR7' : 'MIR6';
    var keyName = /\bkk2\b/.test(coreNorm) && !/\bkk1\b/.test(coreNorm) ? 'KK2' : 'KK1';
    var saturate = !/循环|回到|重新开始/.test(coreNorm);
    var spec = {
      kind: 'irq_pit_period',
      periods: periods,
      saturate: saturate,
      irqLine: irqLine,
      keyName: keyName,
      slots: {}
    };
    var pitSlot = chipSlot(text, '8254|定时|计数器', null);
    if (pitSlot !== null) {
      if (pitSlot < 0 || pitSlot > 2 || pitSlot % 1 !== 0) spec.error = '8254 片选须为 IOY0–IOY2（IOY3 留给示波器辅助电路的 A/D转换单元）。';
      else spec.slots['8254'] = pitSlot;
    }
    spec.gaps = synthesisGaps(spec, seg.coreText || seg.matchText);
    return spec;
  }

  function extractMockSimSpec(seg, text, found) {
    var raw = (seg && seg.coreText) ? seg.coreText : text;
    var norm = requirementText(raw);
    var full = normalized(text || '');
    var simId = null;

    // 模拟 20：按键发波，数码管倒数剩余轮次（A 矩形/B 阶梯，1~9 设轮数，X1 模式/X6 余轮，KK1 发波）
    if (/余轮|剩余轮次|发波/.test(full) && /数码管|x1|x6/.test(full) && /波形|矩形|阶梯|dac|tlc7528|示波/.test(full)) {
      simId = 'SIM20';
    }
    // 模拟 19：方波幅度与灯条同步锁定（电位器四档联动 LED 灯条与方波峰码，KK1 锁幅，K0 改周期）
    else if (/锁幅|同步锁定|(?:方波|波峰|峰码)[\s\S]{0,24}(?:灯条|亮灯)|(?:灯条|亮灯)[\s\S]{0,24}(?:方波|波峰|峰码)/.test(full) &&
        /adc|旋钮|电位器/.test(full) && /kk1|锁/.test(full)) {
      simId = 'SIM19';
    }
    // 模拟 18：旋钮调阶梯快慢，拨码改升降（8 级阶梯，ADC 定每级停留，K0 改上升/下降）
    else if (/阶梯/.test(full) && /adc|旋钮|电位器/.test(full) && /升降|上坡|下坡|(?:向上|上升)[\s\S]{0,16}(?:向下|下降)/.test(full)) {
      simId = 'SIM18';
    }
    // 模拟 17：键盘调占空比，开关调周期（K0 选 2s/4s 周期，键盘 1/2/3 选 25%/50%/75% 占空比）
    else if (/占空比/.test(full) && /25%|50%|75%/.test(full) && /k0|开关|拨码/.test(full) && /键盘|矩阵/.test(full)) {
      simId = 'SIM17';
    }
    // 模拟 16：键盘手选波形，一键自动轮播（1~4 手选锯齿/矩形/三角/阶梯，A 自动轮播）
    else if (/自动轮播|轮播/.test(full) && /键盘|矩阵/.test(full) && /波形|锯齿|矩形|三角|阶梯|dac|tlc7528/.test(full)) {
      simId = 'SIM16';
    }
    // 模拟 15：方波四档，按键开关输出（K1K0 选 2/1/0.5/0.25s，PB0 控 GATE1，KK1 开关输出高电平）
    else if (/方波/.test(full) && /pb0|gate1|开关输出|关闭输出|关输出/.test(full) && /k1\s*k0|拨码|开关/.test(full) && /kk1|单脉冲|按键/.test(full)) {
      simId = 'SIM15';
    }
    // 模拟 14：三角波变速，定格当前电平（8 点三角波，KK1 快慢档，KK2 暂停定格）
    else if (/三角波/.test(full) && /快\s*[\/、,，]?\s*慢|慢速|变速/.test(full) && /定格|暂停|保持.{0,8}电平/.test(full) && /kk1/.test(full) && /kk2/.test(full)) {
      simId = 'SIM14';
    }
    // 模拟 13：拨码选波形，单键换幅值（K1K0 选四种波形，KK1 切 FFH/7FH/3FH 幅值档）
    else if (/幅值|幅度|半幅|满幅|7fh|3fh/.test(full) && /k1\s*k0|拨码|开关/.test(full) && /锯齿|矩形|三角|阶梯|波形/.test(full) && /kk1|单脉冲|单键/.test(full)) {
      simId = 'SIM13';
    }
    // 模拟 12：电位器读数拍照，双栏对比（左三位实时 ADC 000~255，KK1 复制到右三位快照，KK2 清右侧）
    else if (/拍照|快照|双栏对比|复制到右/.test(full) && /adc|电位器|旋钮/.test(full) && /数码管|左三位|右三位|左栏|右栏/.test(full)) {
      simId = 'SIM12';
    }
    // 模拟 11：发车倒计时，结束全屏闪两轮（1~9 设秒左三位显示，KK1 发车启动，两轮闪烁后留右三位 000）
    else if (/发车|闪两轮|闪烁两轮|(?:右三位|右侧)\s*000/.test(full) && /倒计时/.test(full) && /kk1|单脉冲/.test(full)) {
      simId = 'SIM11';
    }
    // 模拟 10：键盘存两组，脉冲调出来（A 存第一组/B 存第二组到 SRAM，C 清屏，KK1/KK2 右侧读出）
    else if (/sram|8000\s*:|存两组|两个存档|槽\s*1|第一组[\s\S]{0,16}第二组/.test(full) &&
        /数码管|左侧|右侧|左区|右区/.test(full) && /kk1/.test(full) && /kk2/.test(full) && /键盘|矩阵/.test(full)) {
      simId = 'SIM10';
    }
    // 模拟 09：单个数字在六位间往返（键盘输数字从 X1 随每秒 8254 往返 X6，后续数字换字，A 暂停，C 清屏）
    else if (/往返/.test(full) && /数码管|x1|x6|六位/.test(full) && /键盘|矩阵/.test(full) && /8254|每秒|时钟/.test(full) && /暂停|定格|换字|只换/.test(full)) {
      simId = 'SIM09';
    }
    // 模拟 08：双区三位记分牌（K0 选左右三位、X3/X6 小数点标选区，KK1 当前区加 1，KK2 清当前区）
    else if (/记分牌|双区|选区|(?:左三位|右三位)[\s\S]{0,24}(?:小数点|x3|x6)/.test(full) && /kk1/.test(full) && /kk2/.test(full) && /数码管|000000/.test(full)) {
      simId = 'SIM08';
    }
    // 模拟 07：六位数字逐秒揭开和收起（K1K0=01 揭开、10 收起、00 暂停、11 全亮）
    else if (/揭开|收起|前缀长度/.test(full) && /数码管|六位/.test(full) && /k1\s*k0|拨码|开关/.test(full) && /8254|每秒|定时/.test(full)) {
      simId = 'SIM07';
    }
    // 模拟 06：旋钮灯条，双键定格与恢复（ADC 4 档 1/3/5/8 盏灯，KK1 锁定，KK2 恢复）
    else if (/灯条|光柱|1\s*[、,，]\s*3\s*[、,，]\s*5\s*[、,，]\s*8/.test(full) && /adc|旋钮|电位器/.test(full) && /kk1/.test(full) && /kk2/.test(full) && /锁定|定格/.test(full)) {
      simId = 'SIM06';
    }
    // 模拟 05：跑灯定格，现场判断命中（D0 起每秒跑灯，K2~K0 选目标，KK1 冻结判中全亮/未中两灯同亮）
    else if (/命中|判中|目标灯/.test(full) && /跑灯|led|灯/.test(full) && /kk1|单脉冲/.test(full) && /8254|每秒|定时/.test(full)) {
      simId = 'SIM05';
    }
    // 模拟 04：灯组轮流放行与应急闪灯（K0=0 右两灯 2s/中两灯 1s/左两灯 2s/中两灯 1s，K0=1 应急 D7/D0 闪烁）
    else if (/应急|轮流放行|(?:右两灯|中央两灯|左两灯)/.test(full) && /led|灯/.test(full) && /k0|拨码|开关/.test(full) && /8254|每秒|定时/.test(full)) {
      simId = 'SIM04';
    }
    // 模拟 03：键盘圈出一段灯带（第一个 0~7 亮单灯，第二个亮两端间整段灯带，A 反转补集，B 清灯）
    else if (/灯带|圈出|补集|两端之间|整段/.test(full) && /键盘|矩阵/.test(full) && /led|灯/.test(full)) {
      simId = 'SIM03';
    }
    // 模拟 02：两盏镜像灯合拢与展开（上电 D7/D0 亮，KK1 合拢至 D4/D3，KK2 展开至 D7/D0）
    else if (/镜像灯|合拢|展开|(?:d7.{0,4}d0|81h)[\s\S]{0,24}(?:d4.{0,4}d3|18h)/.test(full) && /kk1/.test(full) && /kk2/.test(full) && /led|灯/.test(full)) {
      simId = 'SIM02';
    }
    // 模拟 01：双灯追逐，可暂停反向（上电 D7/D6 亮，K0=1 每 0.5s 走一步，K0=0 保持，K1 定方向）
    else if (/双灯追逐|(?:双灯|两盏灯|d7.{0,4}d6|c0h)[\s\S]{0,28}(?:k0|暂停|0\.5\s*秒)/.test(full) &&
        /k0/.test(full) && /k1/.test(full) && /8254|0\.5\s*秒|定时|mir6/.test(full) && /led|灯/.test(full)) {
      simId = 'SIM01';
    }

    if (!simId) return null;

    var spec = { kind: 'mock_sim', simId: simId, slots: {} };
    var slotPairs = [
      ['8255', '8255|并行口'],
      ['8254', '8254|定时器|计数器'],
      ['ADC0809', 'adc0809|adc|模数'],
      ['TLC7528', 'tlc7528|dac|数模']
    ];
    slotPairs.forEach(function (pair) {
      var s = chipSlot(text, pair[1], null);
      if (s !== null && s >= 0 && s <= 3 && s % 1 === 0) spec.slots[pair[0]] = s;
    });
    if (simId === 'SIM07') {
      var d6 = /(\d{6})(?!\d)/.exec(norm);
      if (d6) spec.digits6 = d6[1];
    }
    spec.gaps = [];
    return spec;
  }

  function extractTimedIdDisplay(text, found) {
    if (!segments.test(text) || !/学号/.test(text) || !/8254|定时中断/.test(text)) return null;
    var idMatch = /学号\s*(?:为|是|[:=])?\s*["'“「]?\s*(\d{8})(?!\d)/.exec(text);
    var tailMatch = /学号\s*(?:末|后|最后)\s*[四4]\s*位\s*[:=]?\s*(\d{4})(?!\d)/.exec(text);
    var page = /分页|换页|两页/.test(text);
    var windowed = /窗口|连续\s*(?:六|6)\s*位/.test(text);
    var blackout = /(?:熄灭|黑屏|熄屏)(?:并|后)?保持|保持(?:整屏)?熄灭/.test(text);
    var group = /[四4]\s*组|两位一组|每组\s*(?:两|2)\s*位/.test(text);
    if (!(idMatch || tailMatch || /(?:八|8)\s*位学号/.test(text)) && !/学号(?:前|末|后)两位/.test(text)) return null;
    if (!(page || windowed || blackout || group || /滚动|轮换|切换/.test(text))) return null;

    var spec = { kind: 'timed_id_display', frames: [], slots: {}, gaps: [], holdTicks: 1 };
    if (/矩阵|kk[12]|单脉冲|暂停|复位|重(?:启|新开始)|换向|反转|往返/.test(text) ||
        found.some(function (m) { return [0, 1, 2, 6].indexOf(m) === -1; })) {
      spec.error = '已识别为学号定时显示。题面还要求外设联动、按键或额外状态控制，当前生成器需要单独实现这部分逻辑。';
      return spec;
    }
    if (/共阳|低电平(?:有效|点亮)|out[12]|clk[12]|gate[12]|(?:mir|irq|ir)6|方式\s*[013]|(?:禁止|不用|无需).{0,6}(?:中断|esc)/.test(text) ||
        timerClockMismatch(text)) {
      spec.error = '学号显示当前使用 18.432 kHz 接 CLK0、8254 方式 2、OUT0 接 MIR7 和实验箱默认段码极性，请核对题面指定的接线。';
      return spec;
    }
    var id = idMatch ? idMatch[1] : '';
    var periods = [];
    text.split(/[，,。；;\n]/).forEach(function (clause) {
      var period = secondsIn(clause);
      if (period !== null && periods.indexOf(period) === -1) periods.push(period);
    });
    if (periods.length > 1) {
      spec.error = '学号显示题中有多个不同的节拍，请写明 8254 单次中断的周期，以及每帧保持几拍。';
      return spec;
    }
    spec.periodSec = periods[0];
    var ticks = Math.round(18432 * spec.periodSec);
    if (!(ticks >= 2 && ticks <= 65536)) {
      spec.error = '请为学号显示写明 8254 的单次中断周期，且周期须在 18.432 kHz 时钟的单通道分频范围内。';
      return spec;
    }

    if (windowed && id && !page && !group && !blackout &&
        /(?:六|6)\s*位/.test(text) && /窗口[^，,。；;]{0,12}向右|(?:向右|往后)推进|(?:往|向)后移/.test(text)) {
      var holdAtEnd = /(?:末尾|最后|到头)[^，,。；;]{0,15}(?:后保持|不再移动|停止|停住)/.test(text);
      var wrap = /从开头补位|首尾相接|循环滚动|循环显示/.test(text) &&
        !/(?:禁止|不要|不能|不再|不做|不)\s*(?:自动)?(?:循环滚动|循环显示|从开头补位)/.test(text);
      if (holdAtEnd === wrap || /逆序|向左|每(?:拍|次).{0,9}[2-9]\s*位|反向|停在第/.test(text)) {
        spec.error = '请写明六位窗口每拍向后移动一位，到末尾保持或从学号开头补位，两种结尾行为选一种。';
        return spec;
      }
      var digitStream = holdAtEnd ? id : id + id.slice(0, 5);
      for (var i = 0; i <= digitStream.length - 6; i++) spec.frames.push(digitStream.slice(i, i + 6));
      var sample = /第\s*([一二三四五六七八1-8])\s*屏(?:为|显示|[:=])?\s*(\d{6})(?!\d)/g;
      var match;
      while ((match = sample.exec(text))) {
        var number = Number(match[1]) || '一二三四五六七八'.indexOf(match[1]) + 1;
        if (spec.frames[number - 1] !== match[2]) {
          spec.error = '第 ' + number + ' 屏的样例与按学号滑动六位窗口的结果不一致，请核对样例。';
          return spec;
        }
      }
      spec.loop = wrap;
    } else if (page && id && !windowed && !group && !blackout && /两页交替|(?:循环|反复)换页/.test(text)) {
      var left = /左\s*[四4]\s*位\s*显示\s*(\d{4})(?!\d)/.exec(text);
      var right = /右\s*[四4]\s*位\s*显示\s*(\d{4})(?!\d)/.exec(text);
      var first = /(?:开机|上电|初始|第一\s*页)[^，,。；;]{0,14}(左|右)\s*[四4]\s*位/.exec(text);
      if (left && right && left[1] + right[1] === id && first) {
        spec.frames = [left[1] + '  ', '  ' + right[1]];
        if (first[1] === '右') spec.frames.reverse();
        spec.loop = true;
      }
    } else if (tailMatch && blackout && !page && !windowed && !group &&
               /右\s*[四4]\s*位/.test(text)) {
      var duration = /(?:持续|显示)\s*(\d+(?:\.\d+)?)\s*秒(?:钟)?\s*后/.exec(text);
      var elapsed = duration ? Number(duration[1]) / spec.periodSec : 0;
      if (elapsed > 0 && Math.abs(elapsed - Math.round(elapsed)) < 1e-8 && elapsed <= 65535) {
        spec.frames = ['  ' + tailMatch[1], '      '];
        spec.holdTicks = Math.round(elapsed);
        spec.loop = false;
      }
    }
    if (!spec.frames.length) {
      spec.error = '已识别为学号定时显示，但显示位、显示顺序或结束条件尚无法确定。请逐帧给出六位数码管内容、切换周期和结尾行为。';
      return spec;
    }

    spec.slots['8254'] = chipSlot(text, '8254', null);
    spec.slots['8255'] = chipSlot(text, '8255', null);
    if ([spec.slots['8254'], spec.slots['8255']].some(function (slot) { return slot !== null && (slot % 1 || slot < 0 || slot > 3); }) ||
        (spec.slots['8254'] !== null && spec.slots['8254'] === spec.slots['8255'])) {
      spec.error = '8254 和 8255 需要两个不同的片选，请从 IOY0–IOY3 中为两者各选一个。';
    }
    if (spec.slots['8255'] === null && spec.slots['8254'] === 0) spec.slots['8255'] = 1;
    spec.sourceTemplate = (window.tdxAsmSources || {}).E08O2;
    return spec;
  }

  function extractKeyLedCounter(text) {
    var keyPrefix = '(?:^\\s*|(?:按(?:下|动|压)?\\s*(?:矩阵)?(?:键盘?\\s*)?|(?:矩阵)?键盘?\\s*))' +
      '\\b([0-9a-f])\\b\\s*(?:键\\s*)?';
    var keyCount = new RegExp(keyPrefix + '[^，,。；;\\n]{0,22}?' +
      '(?:自(增|减)|(?:递)?(加|减)\\s*(0x[0-9a-f]+|[0-9a-f]+h|\\d+(?:\\.\\d+)?|' + chineseNumber + '))' +
      '(?![a-z0-9.])', 'i');
    var clearKey = new RegExp(keyPrefix + '(?:清零|归零|复位为\\s*(?:00h|0)|置零|清空(?:计数|led)|全灭)', 'i');
    var actions = [], warnings = [], initial = 0;
    var initialMatch = /(?:初始(?:值|计数)?|上电(?:时)?)[^，,。；;\n]{0,10}?(?:为|是|=|:)\s*(0x[0-9a-f]+|[0-9a-f]+h|[+\-]?\d+(?:\.\d+)?)(?![a-z0-9.])/.exec(text);
    if (initialMatch) initial = parseAsmNumToken(initialMatch[1]);
    text.split(/[，,。；;！!？?\n\r]+/).forEach(function (part) {
      var count = keyCount.exec(part);
      var clear = clearKey.exec(part);
      if (count && !/长按|若|如果|溢出|饱和|最多|不满|禁止|不得|不(?:会|要|可|能)?(?:再|自)?[加减]/.test(part)) {
        var step = count[4] ? parseAsmNumToken(count[4]) : 1;
        if (step === null && count[4] && new RegExp('^' + chineseNumber + '$').test(count[4])) {
          step = Number(numberText(count[4]));
        }
        if (step === null || step < 1 || step > 255 || step % 1) {
          warnings.push('按键计数步长须为 1–255 的整数：' + part);
        } else {
          actions.push({ key: parseInt(count[1], 16), step: ((count[2] || count[3]) === '减') ? -step : step });
        }
      } else if (new RegExp(keyPrefix, 'i').test(part) &&
          /加一|减一|计(?:次|数)|自增|自减|清零|归零|暂停|继续/.test(part) && !clear) {
        warnings.push('待实现这项按键动作：' + part);
      }
      if (clear && !/禁止|不(?:能|可|要|需)?清零/.test(part)) {
        if (/若|如果|长按|双击/.test(part)) warnings.push('待实现带条件的清零动作：' + part.trim());
        else actions.push({ key: parseInt(clear[1], 16), step: 0 });
      }
    });
    var hasCounter = actions.some(function (action) { return action.step !== 0; });
    if (!hasCounter) return { warnings: warnings };
    if (actions.some(function (action, index) {
      return actions.slice(0, index).some(function (earlier) { return earlier.key === action.key; });
    })) return { error: '同一个矩阵键被指定了多项计数动作，请核对键位分工。' };
    if (initial === null || initial > 255) return { error: '8 位 LED 计数初值须为 00H–FFH。' };
    return { actions: actions, initial: initial, warnings: warnings };
  }

  function extractDualFamilyABCSpec(seg, text, found) {
    var coreNorm = requirementText(seg.coreText || seg.matchText);
    var rawText = foldWidth(seg.coreText || seg.matchText);
    var slots = specifiedSlots(text);
    var cnNum = { '一': 1, '二': 2, '两': 2, '三': 3, '四': 4, '五': 5, '六': 6, '七': 7, '八': 8, '九': 9, '十': 10 };
    function parseSmallNum(s, def) {
      if (!s) return def;
      if (Object.prototype.hasOwnProperty.call(cnNum, s)) return cnNum[s];
      var n = parseInt(s, 10);
      return isNaN(n) ? def : n;
    }
    var hasSram = found.indexOf(10) >= 0;
    var hasLed = found.indexOf(3) >= 0;
    var hasSw = found.indexOf(8) >= 0;
    var hasAdc = found.indexOf(4) >= 0;
    var hasDac = found.indexOf(5) >= 0;
    var hasPit = found.indexOf(0) >= 0;
    var hasUart = found.indexOf(9) >= 0;
    var hasSeg = found.indexOf(6) >= 0;
    var hasKey = found.indexOf(7) >= 0;
    var hasPulse = found.indexOf(11) >= 0;
    var sramOffM = /8000h?\s*:\s*([0-9a-f]{3,4})h\b/i.exec(coreNorm);
    var sramOff = sramOffM ? parseInt(sramOffM[1], 16) : null;
    var secVal = secondsIn(coreNorm);
    var pitTicks = (secVal !== null && secVal > 0) ? Math.round(secVal * 18432) : null;
    var baudVal = baudIn(coreNorm);
    var frameVal = frameIn(coreNorm);
    var adcCh = adcChannelIn(coreNorm);

    function finish(mode, extra) {
      var spec = { kind: 'dual_family_abc', mode: mode, slots: slots, gaps: [] };
      Object.keys(extra || {}).forEach(function (k) { spec[k] = extra[k]; });
      return spec;
    }

    // 1. 拨码原样送 LED + 指定位上升沿写低位到 SRAM 环形缓冲 (双01)
    if (hasSw && hasLed && hasSram && !hasAdc && !hasDac && !hasPit && !hasUart && !hasSeg && !hasKey && !hasPulse) {
      var edgeM = /k([0-7])\s*(?:从\s*0\s*变为\s*1|上升沿)/.exec(coreNorm);
      if (edgeM && sramOff !== null && /缓冲|覆盖最旧|环形/.test(coreNorm)) {
        var cntM1 = /(\d+|[一二两三四五六七八九十])\s*(?:个)?\s*字节/.exec(coreNorm);
        return finish('sw_edge_sram', {
          edgeBit: Number(edgeM[1]),
          dataMask: /低\s*[七7]\s*位/.test(coreNorm) ? 0x7F : 0xFF,
          sramOff: sramOff,
          count: cntM1 ? parseSmallNum(cntM1[1], 6) : 6
        });
      }
    }

    // 2. SRAM 顺序只读播放到 LED 并保持最后一字节 (双02)
    if (hasSram && hasLed && !hasSw && !hasAdc && !hasDac && !hasPit && !hasUart && !hasSeg && !hasKey && !hasPulse) {
      if (sramOff !== null && /按顺序|依次/.test(coreNorm) && /保持不动|保持/.test(coreNorm)) {
        var cntM2 = /(\d+|[一二两三四五六七八九十])\s*(?:个)?\s*字节/.exec(coreNorm);
        return finish('sram_seq_led', {
          sramOff: sramOff,
          count: cntM2 ? parseSmallNum(cntM2[1], 4) : 4
        });
      }
    }

    // 3. 拨码送 LED + 双中断（KK2 MIR6 锁存异或掩码，KK1 MIR7 恢复实时）(双03)
    if (hasSw && hasLed && hasPulse && !hasSram && !hasAdc && !hasDac && !hasPit && !hasUart && !hasSeg && !hasKey) {
      var xorM3 = /异或\s*0?([0-9a-f]{2})h\b/i.exec(coreNorm);
      if (xorM3 && /kk2/.test(coreNorm) && /kk1/.test(coreNorm) && /锁存/.test(coreNorm) && /恢复实时/.test(coreNorm)) {
        return finish('sw_dual_irq_latch', { xorMask: parseInt(xorM3[1], 16) });
      }
    }

    // 4. 拨码某位切换 ADC 输出形式（原码 XOR 80H / 原码）送 LED (双04)
    if (hasSw && hasLed && hasAdc && !hasSram && !hasDac && !hasPit && !hasUart && !hasSeg && !hasKey && !hasPulse) {
      var swAdcM = /k([0-7])\s*(?:决定|切换|选择)/.exec(coreNorm);
      var xorM4 = /(?:xor|异或)\s*0?([0-9a-f]{2})h\b/i.exec(coreNorm);
      if (swAdcM && xorM4) {
        return finish('sw_adc_mode_led', {
          selBit: Number(swAdcM[1]),
          xorMask: parseInt(xorM4[1], 16),
          adcChannel: adcCh !== null ? adcCh : 0
        });
      }
    }

    // 5. 两位拨码查四态直流表同步输出 TLC7528 与 LED (双05)
    if (hasSw && hasDac && hasLed && !hasSram && !hasAdc && !hasPit && !hasUart && !hasSeg && !hasKey && !hasPulse) {
      var twoBitM = /k([0-7])\s*k([0-7])/.exec(coreNorm);
      var fourHexM = /0?([0-9a-f]{2})h\s*[、,，]\s*0?([0-9a-f]{2})h\s*[、,，]\s*0?([0-9a-f]{2})h\s*[、,，]\s*0?([0-9a-f]{2})h/i.exec(coreNorm);
      if (twoBitM && fourHexM && /直流码|对应/.test(coreNorm)) {
        return finish('sw_dac_led_table', {
          hiBit: Number(twoBitM[1]),
          loBit: Number(twoBitM[2]),
          table: [1, 2, 3, 4].map(function (i) { return parseInt(fourHexM[i], 16); })
        });
      }
    }

    // 6. 8254 定时 LED 计数 + 拨码某位选择双步长 (双06)
    if (hasPit && hasSw && hasLed && !hasSram && !hasAdc && !hasDac && !hasUart && !hasSeg && !hasKey && !hasPulse) {
      var stepBitM = /步长[^k\n]{0,12}k([0-7])\b/.exec(coreNorm);
      var stepPairM = /低(?:电平)?(?:为|时)?\s*\+?\s*(\d+)[^0-9\n]{0,12}高(?:电平)?(?:为|时)?\s*\+?\s*(\d+)/.exec(coreNorm);
      if (stepBitM && stepPairM && pitTicks && pitTicks >= 2 && pitTicks <= 65536) {
        return finish('sw_pit_step_led', {
          pitTicks: pitTicks,
          selBit: Number(stepBitM[1]),
          stepLow: Number(stepPairM[1]),
          stepHigh: Number(stepPairM[2])
        });
      }
    }

    // 7. 8255 读开关变化转两位大写 HEX + CR 经 8251 发送 (双07)
    if (hasSw && hasUart && !hasLed && !hasSram && !hasAdc && !hasDac && !hasSeg && !hasKey && !hasPulse) {
      if (/两位(?:大写)?十六进制\s*ascii/.test(coreNorm) && /cr|0dh/.test(coreNorm) && /稳态不重复|不重复发/.test(coreNorm)) {
        return finish('sw_uart_hex_tx', {
          baud: baudVal || 4800,
          frameMode: frameVal || '8N1'
        });
      }
    }

    // 8. 拨码低四位单数码管显示 + 指定位灭屏门控 (双08)
    if (hasSw && hasSeg && !hasLed && !hasSram && !hasAdc && !hasDac && !hasPit && !hasUart && !hasKey && !hasPulse) {
      var xPosM = /只在[^x\n]{0,10}x([1-6])\b/.exec(coreNorm);
      var gateM = /k([0-7])\s*=\s*0\s*时?\s*灭屏/.exec(coreNorm);
      if (xPosM && gateM && /k0.{0,4}k3/.test(coreNorm)) {
        return finish('sw_seg_gated_nibble', {
          segPos: Number(xPosM[1]),
          gateBit: Number(gateM[1])
        });
      }
    }

    // 9. 单脉冲中断原位异或 SRAM 环形区间 (双10)
    if (hasSram && hasPulse && !hasSw && !hasLed && !hasAdc && !hasDac && !hasPit && !hasUart && !hasSeg && !hasKey) {
      var xorM10 = /(?:xor|异或)\s*0?([0-9a-f]{2})h\b/i.exec(coreNorm);
      if (xorM10 && sramOff !== null && /覆盖原址|返回第一个/.test(coreNorm)) {
        var cntM10 = /([一二两三四五六七八九十]|\d+)\s*个地址/.exec(coreNorm);
        return finish('irq_sram_toggle', {
          sramOff: sramOff,
          count: cntM10 ? parseSmallNum(cntM10[1], 6) : 6,
          xorMask: parseInt(xorM10[1], 16)
        });
      }
    }

    // 10. ADC 采 N 点按高字节 00H 存 16 位字到 SRAM 并求峰值 PEAK (双11)
    if (hasAdc && hasSram && !hasSw && !hasLed && !hasDac && !hasPit && !hasUart && !hasSeg && !hasKey && !hasPulse) {
      var cntM11 = /连续采\s*(\d+|[一二两三四五六七八九十])\s*个样本/.exec(coreNorm);
      if (cntM11 && sramOff !== null && /16\s*位字/.test(coreNorm) && /peak/i.test(rawText)) {
        return finish('adc_sram_word_peak', {
          sramOff: sramOff,
          count: parseSmallNum(cntM11[1], 9),
          adcChannel: adcCh !== null ? adcCh : 0
        });
      }
    }

    // 11. SRAM 只读倒序播放波表到 TLC7528 (双12)
    if (hasDac && hasSram && !hasSw && !hasLed && !hasAdc && !hasPit && !hasUart && !hasSeg && !hasKey && !hasPulse) {
      if (sramOff !== null && /倒着输出|倒序输出|从最后一点/.test(coreNorm)) {
        var cntM12 = /(\d+|[一二两三四五六七八九十])\s*点波?表/.exec(coreNorm);
        return finish('sram_rev_dac', {
          sramOff: sramOff,
          count: cntM12 ? parseSmallNum(cntM12[1], 8) : 8
        });
      }
    }

    // 12. 8254 定时向 SRAM 依次写等差序列后停写 (双13)
    if (hasPit && hasSram && !hasSw && !hasLed && !hasAdc && !hasDac && !hasUart && !hasSeg && !hasKey && !hasPulse) {
      var seqM13 = /序列\s*([0-9a-f]{2})h?\s*[、,，]\s*([0-9a-f]{2})h?/i.exec(coreNorm);
      var cntM13 = /写(?:入)?\s*(\d+|[一二两三四五六七八九十])\s*个?字节/.exec(coreNorm);
      if (seqM13 && sramOff !== null && pitTicks && pitTicks >= 2 && pitTicks <= 65536) {
        var v0 = parseInt(seqM13[1], 16);
        var v1 = parseInt(seqM13[2], 16);
        return finish('pit_sram_seq', {
          pitTicks: pitTicks,
          sramOff: sramOff,
          count: cntM13 ? parseSmallNum(cntM13[1], 6) : 6,
          startVal: v0,
          step: (v1 - v0) & 0xFF
        });
      }
    }

    // 13. 8251 从 SRAM 读 N 字节回环并反向存入目的 SRAM 区间 (双14)
    if (hasUart && hasSram && !hasSw && !hasLed && !hasAdc && !hasDac && !hasSeg && !hasKey && !hasPulse) {
      var offs14 = [];
      var offRe14 = /8000h?\s*:\s*([0-9a-f]{3,4})h\b/gi;
      var om14;
      while ((om14 = offRe14.exec(coreNorm)) !== null) offs14.push(parseInt(om14[1], 16));
      if (offs14.length >= 2 && /回环/.test(coreNorm) && /反向写|逆序写/.test(coreNorm)) {
        var cntM14 = /读\s*(\d+|[一二两三四五六七八九十])\s*字节/.exec(coreNorm);
        return finish('uart_sram_rev_loop', {
          baud: baudVal || 9600,
          frameMode: frameVal || '8N1',
          srcOff: offs14[0],
          dstOff: offs14[1],
          count: cntM14 ? parseSmallNum(cntM14[1], 7) : 7
        });
      }
    }

    // 14. 六位数码管实时读取 SRAM 3 字节展开 6 位 HEX 显示 (双15)
    if (hasSeg && hasSram && !hasSw && !hasLed && !hasAdc && !hasDac && !hasPit && !hasUart && !hasKey && !hasPulse) {
      if (sramOff !== null && /实时读取/.test(coreNorm) && /展开两位十六进制/.test(coreNorm)) {
        var cntM15 = /(\d+|[一二两三四五六七八九十])\s*个\s*(?:8\s*位)?\s*字节/.exec(coreNorm);
        return finish('sram_seg_hex_live', {
          sramOff: sramOff,
          count: cntM15 ? parseSmallNum(cntM15[1], 3) : 3
        });
      }
    }

    // 15. 矩阵键盘每两次数字键拼 BCD 字节存 SRAM + E 取消半字节 (双16)
    if (hasKey && hasSram && !hasSw && !hasLed && !hasAdc && !hasDac && !hasPit && !hasUart && !hasPulse) {
      if (sramOff !== null && /bcd/.test(coreNorm) && /取消只输了一半|取消半字节/.test(coreNorm)) {
        var cntM16 = /连续将\s*(\d+|[一二两三四五六七八九十])\s*组/.exec(coreNorm);
        var canM16 = /按\s*([a-f])\s*要?取消/i.exec(coreNorm);
        return finish('key_bcd_sram', {
          sramOff: sramOff,
          count: cntM16 ? parseSmallNum(cntM16[1], 4) : 4,
          cancelKey: canM16 ? parseInt(canM16[1], 16) : 0x0E
        });
      }
    }

    // 16. KK2(MIR6) 触发 + ADC EOC(MIR7) 完成 + 忙标志防重入 (双17)
    if (hasAdc && hasPulse && !hasSw && !hasLed && !hasSram && !hasDac && !hasPit && !hasUart && !hasSeg && !hasKey) {
      if (/kk2\+?\s*(?:经|接)\s*mir6/.test(coreNorm) && /eoc\s*(?:经|接)\s*mir7/.test(coreNorm) && /转换进行中|忙标志|丢弃/.test(coreNorm)) {
        return finish('irq_adc_eoc_busy', { adcChannel: adcCh !== null ? adcCh : 0 });
      }
    }

    // 17. 双脉冲加减步进饱和调节 TLC7528 直流码 (双18)
    if (hasDac && hasPulse && !hasSw && !hasLed && !hasSram && !hasAdc && !hasPit && !hasUart && !hasSeg && !hasKey) {
      var initM18 = /上电\s*0?([0-9a-f]{2})h\b/i.exec(coreNorm);
      var stepM18 = /步长\s*0?([0-9a-f]{2})h\b/i.exec(coreNorm);
      var maxM18 = /(?:封顶|上限)\s*0?([0-9a-f]{2})h\b/i.exec(coreNorm);
      if (initM18 && stepM18 && /直流码/.test(coreNorm)) {
        var minM18 = /最低\s*0?([0-9a-f]{2})h\b/i.exec(coreNorm);
        return finish('dual_irq_dac_step', {
          initVal: parseInt(initM18[1], 16),
          step: parseInt(stepM18[1], 16),
          maxVal: maxM18 ? parseInt(maxM18[1], 16) : 0xE0,
          minVal: minM18 ? parseInt(minM18[1], 16) : 0x00
        });
      }
    }

    // 18. 8254 定时 LED 移位 + KK2(MIR6) 按下立刻复位到指定灯位 (双19)
    if (hasPit && hasLed && hasPulse && !hasSw && !hasSram && !hasAdc && !hasDac && !hasUart && !hasSeg && !hasKey) {
      var rstBitM19 = /回到\s*d([0-7])\b/.exec(coreNorm);
      if (rstBitM19 && /kk2/.test(coreNorm) && pitTicks && pitTicks >= 2 && pitTicks <= 65536) {
        return finish('pit_led_irq_reset', {
          pitTicks: pitTicks,
          resetBit: Number(rstBitM19[1]),
          shiftDir: /左移/.test(coreNorm) && !/右移/.test(coreNorm) ? 'left' : 'right'
        });
      }
    }

    // 19. 双中断无阻塞 FIFO 队列 + 主循环 8251 发对应字符 (双20)
    if (hasUart && hasPulse && !hasSw && !hasLed && !hasSram && !hasAdc && !hasDac && !hasSeg && !hasKey) {
      var qCh1M = /kk1[^，,。；;\n]{0,36}发\s*['"‘’“”]?([A-Za-z0-9])['"‘’“”]?/i.exec(rawText);
      var qCh2M = /kk2[^，,。；;\n]{0,36}发\s*['"‘’“”]?([A-Za-z0-9])['"‘’“”]?/i.exec(rawText);
      if (qCh1M && qCh2M && /顺序|不等待串口/.test(coreNorm)) {
        return finish('dual_irq_uart_fifo', {
          ch1: qCh1M[1],
          ch2: qCh2M[1],
          baud: baudVal || 9600,
          frameMode: frameVal || '8N1'
        });
      }
    }

    // 20. 双中断步进十进制计数上数码管（自定义初值/步长/上限回卷）(双21)
    if (hasSeg && hasPulse && !hasSw && !hasLed && !hasSram && !hasAdc && !hasDac && !hasPit && !hasUart && !hasKey) {
      var stepM21 = /kk1\+?[^，,。；;\n]{0,16}加\s*(\d+)/.exec(coreNorm);
      var maxM21 = /超过\s*(\d+)\s*回到\s*00/.exec(coreNorm);
      var initM21 = /上电\s*(\d+)/.exec(coreNorm);
      if (stepM21 && maxM21 && /kk2\+?[^，,。；;\n]{0,6}清零/.test(coreNorm)) {
        return finish('dual_irq_seg_step', {
          step: Number(stepM21[1]),
          maxVal: Number(maxM21[1]),
          initVal: initM21 ? Number(initM21[1]) : 0
        });
      }
    }

    // 21. 矩阵键盘历史输入 + KK1(MIR7) 一键逆序六位数码管缓冲 (双22)
    if (hasKey && hasSeg && hasPulse && !hasSw && !hasLed && !hasSram && !hasAdc && !hasDac && !hasPit && !hasUart) {
      if (/既有六位内容逆序|六位(?:内容)?逆序/.test(coreNorm) && /kk1/.test(coreNorm)) {
        return finish('key_hist_irq_rev', {});
      }
    }

    return null;
  }

  function extractDualFamilyDEFSpec(seg, text, found) {
    var coreNorm = requirementText(seg.coreText || seg.matchText);
    var rawText = foldWidth(seg.coreText || seg.matchText);
    var slots = specifiedSlots(text);
    var cnNum = { '一': 1, '二': 2, '两': 2, '三': 3, '四': 4, '五': 5, '六': 6, '七': 7, '八': 8, '九': 9, '十': 10 };
    function parseSmallNum(s, def) {
      if (!s) return def;
      if (Object.prototype.hasOwnProperty.call(cnNum, s)) return cnNum[s];
      var n = parseInt(s, 10);
      return isNaN(n) ? def : n;
    }
    var hasSram = found.indexOf(10) >= 0;
    var hasLed = found.indexOf(3) >= 0;
    var hasSw = found.indexOf(8) >= 0;
    var hasAdc = found.indexOf(4) >= 0;
    var hasDac = found.indexOf(5) >= 0;
    var hasPit = found.indexOf(0) >= 0;
    var hasUart = found.indexOf(9) >= 0;
    var hasSeg = found.indexOf(6) >= 0;
    var hasKey = found.indexOf(7) >= 0;
    var hasPulse = found.indexOf(11) >= 0;
    var sramOffM = /8000h?\s*:\s*([0-9a-f]{3,4})h\b/i.exec(coreNorm);
    var sramOff = sramOffM ? parseInt(sramOffM[1], 16) : null;
    var secVal = secondsIn(coreNorm);
    var pitTicks = (secVal !== null && secVal > 0) ? Math.round(secVal * 18432) : null;
    var baudVal = baudIn(coreNorm);
    var frameVal = frameIn(coreNorm);
    var adcCh = adcChannelIn(coreNorm);

    function finishDE(mode, extra) {
      var spec = { kind: 'dual_family_de', mode: mode, slots: slots, gaps: [] };
      Object.keys(extra || {}).forEach(function (k) { spec[k] = extra[k]; });
      return spec;
    }
    function finishF(mode, extra) {
      var spec = { kind: 'dual_family_f', mode: mode, slots: slots, gaps: [] };
      Object.keys(extra || {}).forEach(function (k) { spec[k] = extra[k]; });
      return spec;
    }

    // D1. ADC 指定通道采样高四位量化输出 DAC (双23)
    if (hasAdc && hasDac && !hasSw && !hasLed && !hasSram && !hasPit && !hasUart && !hasSeg && !hasKey && !hasPulse) {
      if (/保留(?:原码)?高\s*[四4]\s*位/.test(coreNorm) && /低\s*[四4]\s*位[^，,。；;\n]{0,6}0/.test(coreNorm)) {
        return finishDE('adc_quant_dac', {
          adcChannel: adcCh !== null ? adcCh : 0,
          quantMask: 0xF0
        });
      }
    }

    // D2. 8254 定时发起 N 次 ADC 采样求最小值 MIN8 (双24)
    if (hasPit && hasAdc && !hasSw && !hasLed && !hasSram && !hasDac && !hasUart && !hasSeg && !hasKey && !hasPulse) {
      var minVarM = /变量\s*([A-Za-z][A-Za-z0-9_]{1,10})/i.exec(rawText);
      var cntM24 = /连续\s*(\d+|[一二两三四五六七八九十])\s*次/.exec(coreNorm);
      if (minVarM && /最小/.test(coreNorm) && pitTicks && pitTicks >= 2 && pitTicks <= 65536) {
        return finishDE('pit_adc_min', {
          pitTicks: pitTicks,
          count: cntM24 ? parseSmallNum(cntM24[1], 8) : 8,
          adcChannel: adcCh !== null ? adcCh : 0,
          varName: minVarM[1].toUpperCase()
        });
      }
    }

    // D3. 8251 收到命令字符触发 ADC 单次采样回两位 HEX (双25)
    if (hasAdc && hasUart && !hasSw && !hasLed && !hasSram && !hasDac && !hasSeg && !hasKey && !hasPulse) {
      var cmdM25 = /收到[^A-Za-z0-9\n]{0,6}(?:字母|字符|命令)?\s*['"‘’“”]?([A-Za-z])['"‘’“”]?\s*才(?:触发[^，,。；;\n]{0,6})?采样/i.exec(rawText);
      if (cmdM25 && /十六进制/.test(coreNorm)) {
        return finishDE('uart_cmd_adc_hex', {
          baud: baudVal || 2400,
          frameMode: frameVal || '8N1',
          adcChannel: adcCh !== null ? adcCh : 0,
          cmdChar: cmdM25[1]
        });
      }
    }

    // D4. 矩阵键盘 A 标定 ADC 零点、B 归零 + 有符号十进制差值显示 (双27)
    if (hasAdc && hasKey && hasSeg && !hasSw && !hasLed && !hasSram && !hasDac && !hasPit && !hasUart && !hasPulse) {
      if (/作为零点|零点/.test(coreNorm) && /有符号十进制|减零点/.test(coreNorm)) {
        return finishDE('key_adc_tare_seg', { adcChannel: adcCh !== null ? adcCh : 0 });
      }
    }

    // E1. 8254 18.432kHz 定时中断按自定义波表频率推动 TLC7528 (双28)
    if (hasPit && hasDac && !hasSw && !hasLed && !hasSram && !hasAdc && !hasUart && !hasSeg && !hasKey && !hasPulse) {
      var ptCntM28 = /(\d+)\s*点表/.exec(coreNorm);
      var freqM28 = /(?:整(?:个)?波(?:形)?|波形)频率\s*(\d+(?:\.\d+)?)\s*hz\b/i.exec(coreNorm);
      var headHexM28 = /(?:最前两码为|前两码为|首两码为)\s*0?([0-9a-f]{2})h\s*[、,，]\s*0?([0-9a-f]{2})h/i.exec(coreNorm);
      if (ptCntM28 && freqM28 && headHexM28 && /18\.432\s*khz/i.test(coreNorm)) {
        var nPts28 = Number(ptCntM28[1]);
        var wFreq28 = Number(freqM28[1]);
        var div28 = Math.round(18432 / (wFreq28 * nPts28));
        var tbl28 = [parseInt(headHexM28[1], 16), parseInt(headHexM28[2], 16)];
        while (tbl28.length < nPts28) tbl28.push(0);
        if (div28 >= 2 && div28 <= 65536) {
          return finishDE('pit_dac_table_freq', { pitTicks: div28, table: tbl28 });
        }
      }
    }

    // E2. 8251 串口 '+'/'-' 饱和步进调节 DAC 直流码 (双29)
    if (hasDac && hasUart && !hasSw && !hasLed && !hasSram && !hasAdc && !hasSeg && !hasKey && !hasPulse) {
      var stpM29 = /增加\s*0?([0-9a-f]{2})h\b/i.exec(coreNorm);
      var capM29 = /00\s*[~～\-—到至]\s*0?([0-9a-f]{2})h\b/i.exec(coreNorm);
      if (stpM29 && /'\+'/.test(rawText) && /'-'/.test(rawText)) {
        return finishDE('uart_pm_dac_step', {
          baud: baudVal || 4800,
          frameMode: frameVal || '8N1',
          step: parseInt(stpM29[1], 16),
          maxVal: capM29 ? parseInt(capM29[1], 16) : 0xF8
        });
      }
    }

    // E3. 矩阵键 0~9 线性乘法控制 TLC7528 直流输出 + 数码管显示最新键 (双30)
    if (hasDac && hasKey && hasSeg && !hasSw && !hasLed && !hasSram && !hasAdc && !hasPit && !hasUart && !hasPulse) {
      var mulM30 = /键值\s*(?:乘以?|×|\*)\s*(\d+)/.exec(coreNorm);
      if (mulM30 && /0\s*[~～\-—到至]\s*9/.test(coreNorm)) {
        return finishDE('key_mul_dac_seg', { factor: Number(mulM30[1]) });
      }
    }

    // E4. 8254 CH0 定时 + CH2 供 8251 波特率每拍发 前缀+计数+LF (双31)
    if (hasPit && hasUart && !hasSw && !hasLed && !hasSram && !hasAdc && !hasDac && !hasSeg && !hasKey && !hasPulse) {
      var pfxM31 = /发送[^'"\n]{0,12}['"‘’“”]([A-Za-z])['"‘’“”]/i.exec(rawText);
      var rangeM31 = /0\s*[~～\-—到至]\s*(\d+)\s*的\s*ascii\s*计数/i.exec(coreNorm);
      if (pfxM31 && rangeM31 && /ch0/.test(coreNorm) && /ch2/.test(coreNorm) && pitTicks && pitTicks >= 2 && pitTicks <= 65536) {
        return finishDE('pit_ch0_ch2_uart_seq', {
          baud: baudVal || 19200,
          frameMode: frameVal || '8N1',
          pitTicks: pitTicks,
          prefix: pfxM31[1],
          countMod: Number(rangeM31[1]) + 1
        });
      }
    }

    // E5. 矩阵键 1/2 快捷重启两档秒数倒计时 + 0 取消清屏 (双33)
    if (hasPit && hasKey && hasSeg && !hasSw && !hasLed && !hasSram && !hasAdc && !hasDac && !hasUart && !hasPulse) {
      var p1M33 = /按\s*1\s*(?:立即|直接)?倒数\s*(\d+)\s*秒/.exec(coreNorm);
      var p2M33 = /按\s*2\s*(?:立即|直接)?倒数\s*(\d+)\s*秒/.exec(coreNorm);
      if (p1M33 && p2M33 && /按\s*0\s*取消/.test(coreNorm)) {
        return finishDE('key_preset_countdown', {
          sec1: Number(p1M33[1]),
          sec2: Number(p2M33[1])
        });
      }
    }

    // E6. 8251 接收 ASCII HEX（兼容小写）保留最近 N 位右对齐显示 (双34)
    if (hasUart && hasSeg && !hasSw && !hasLed && !hasSram && !hasAdc && !hasDac && !hasKey && !hasPulse) {
      if (/允许小写|小写/.test(coreNorm) && /十六进制字符/.test(coreNorm) && /保留最近/.test(coreNorm)) {
        var hM34 = /保留最近\s*(\d+|[一二两三四五])\s*个/.exec(coreNorm);
        return finishDE('uart_rx_hex3_seg', {
          baud: baudVal || 9600,
          frameMode: frameVal || '8N1',
          histLen: hM34 ? parseSmallNum(hM34[1], 3) : 3
        });
      }
    }

    // E7. 矩阵键 A~D 选择固定发送表项 + F 才经 8251 发送 (双35)
    if (hasUart && hasKey && hasSeg && !hasSw && !hasLed && !hasSram && !hasAdc && !hasDac && !hasPulse) {
      var tblM35 = /0?([0-9a-f]{2})h\s*[、,，]\s*0?([0-9a-f]{2})h\s*[、,，]\s*0?([0-9a-f]{2})h\s*[、,，]\s*0?([0-9a-f]{2})h/i.exec(coreNorm);
      if (tblM35 && /只选择|发送缓冲/.test(coreNorm) && /f\s*才通过\s*8251\s*发送/.test(coreNorm)) {
        return finishDE('key_sel_uart_tx', {
          baud: baudVal || 9600,
          frameMode: frameVal || '8N1',
          table: [1, 2, 3, 4].map(function (i) { return parseInt(tblM35[i], 16); })
        });
      }
    }

    // E8. 矩阵键盘三位十进制录入（上限 999）+ A 乘 2 + E 清零 (双36)
    if (hasKey && hasSeg && !hasSw && !hasLed && !hasSram && !hasAdc && !hasDac && !hasPit && !hasUart && !hasPulse) {
      var maxM36 = /只允许到\s*(\d+)/.exec(coreNorm);
      if (maxM36 && /按\s*a\s*把当前值\s*乘\s*2/.test(coreNorm) && /e\s*清零/.test(coreNorm)) {
        return finishDE('key_dec3_mul2_seg', { maxVal: Number(maxM36[1]) });
      }
    }

    // E9. TLC7528 软件延时循环多档直流输出 + 数码管最左位显示档位持续扫描 (双42)
    if (hasDac && hasSeg && !hasSw && !hasLed && !hasSram && !hasAdc && !hasPit && !hasUart && !hasKey && !hasPulse) {
      var tblM42 = /0?([0-9a-f]{2})h\s*[、,，]\s*0?([0-9a-f]{2})h\s*[、,，]\s*0?([0-9a-f]{2})h/i.exec(coreNorm);
      if (tblM42 && /软件延时/.test(coreNorm) && /每档内持续扫描|当前档位/.test(coreNorm)) {
        return finishDE('dac_steps_seg_scan', {
          table: [1, 2, 3].map(function (i) { return parseInt(tblM42[i], 16); })
        });
      }
    }

    // F1. 倒计时启停与结束写 SRAM 日志 (双37)
    if (hasPit && hasKey && hasSeg && hasSram && !hasSw && !hasLed && !hasAdc && !hasDac && !hasUart && !hasPulse) {
      var doneM37 = /把\s*0?([0-9a-f]{2})h\s*写在下一个地址/i.exec(coreNorm);
      var canM37 = /取消则写\s*0?([0-9a-f]{2})h/i.exec(coreNorm);
      if (sramOff !== null && doneM37 && canM37 && /倒计时/.test(coreNorm)) {
        return finishF('cd_sram_log', {
          sramOff: sramOff,
          doneCode: parseInt(doneM37[1], 16),
          cancelCode: parseInt(canM37[1], 16)
        });
      }
    }

    // F2. 倒计时剩余秒数到达关键节点（30/15/5）单次串口报点 (双38)
    if (hasPit && hasKey && hasSeg && hasUart && !hasSw && !hasLed && !hasSram && !hasAdc && !hasDac && !hasPulse) {
      var ptsM38 = /等于\s*(\d+)\s*[、,，]\s*(\d+)\s*[、,，]\s*(\d+)/.exec(coreNorm);
      var pfxM38 = /ascii\s*['"‘’“”]?([A-Za-z])['"‘’“”]?/i.exec(rawText);
      if (ptsM38 && pfxM38 && /倒计时/.test(coreNorm) && /不重报/.test(coreNorm)) {
        return finishF('cd_uart_milestones', {
          baud: baudVal || 9600,
          frameMode: frameVal || '8N1',
          milestones: [Number(ptsM38[1]), Number(ptsM38[2]), Number(ptsM38[3])],
          prefix: pfxM38[1]
        });
      }
    }

    // F3. 倒计时 + PC5(K5) 黑屏门控，时间照走 (双39)
    if (hasPit && hasKey && hasSeg && hasSw && !hasLed && !hasSram && !hasAdc && !hasDac && !hasUart && !hasPulse) {
      var bitM39 = /pc([4-7])\s*上的\s*k([4-7])/.exec(coreNorm);
      if (bitM39 && /黑屏/.test(coreNorm) && /倒计时/.test(coreNorm)) {
        return finishF('cd_sw_blank_gate', { gateBit: Number(bitM39[1]) });
      }
    }

    // F4. 倒计时 OUT0->MIR7 + KK1+->MIR6 实时记圈 LAST_LAP (双40)
    if (hasPit && hasSeg && hasPulse && !hasSw && !hasLed && !hasSram && !hasAdc && !hasDac && !hasUart) {
      if (/last_lap/i.test(rawText) && /倒计时/.test(coreNorm) && /kk1/.test(coreNorm)) {
        return finishF('cd_irq_lap', {});
      }
    }

    // F5. 按 A 锁存 ADC 原码定倒计时起始秒数（上限 90 秒）(双41)
    if (hasPit && hasKey && hasSeg && hasAdc && !hasSw && !hasLed && !hasSram && !hasDac && !hasUart && !hasPulse) {
      var capM41 = /上限\s*(\d+)\s*秒/.exec(coreNorm);
      if (capM41 && /倒计时/.test(coreNorm) && /锁存当前码|起始秒数/.test(coreNorm)) {
        return finishF('cd_adc_init', {
          adcChannel: adcCh !== null ? adcCh : 0,
          maxSecs: Number(capM41[1])
        });
      }
    }

    // F6. 倒计时末段窗口 DAC 交替告警 (双43)
    if (hasPit && hasKey && hasSeg && hasDac && !hasSw && !hasLed && !hasSram && !hasAdc && !hasUart && !hasPulse) {
      var startM43 = /启动\s*(\d+)\s*秒\s*倒计时/.exec(coreNorm);
      var winM43 = /大于\s*(\d+)\s*时\s*dac/.exec(coreNorm);
      var altM43 = /0?([0-9a-f]{2})h\s*[、,，]\s*0?([0-9a-f]{2})h\s*间\s*交替/i.exec(coreNorm);
      if (startM43 && winM43 && altM43) {
        return finishF('cd_dac_warn', {
          startSecs: Number(startM43[1]),
          warnWindow: Number(winM43[1]),
          valA: parseInt(altM43[1], 16),
          valB: parseInt(altM43[2], 16)
        });
      }
    }

    // F7. 8254 分拍（250ms × 4）倒计时，暂停保留分拍 (双44)
    if (hasPit && hasKey && hasSeg && !hasSw && !hasLed && !hasSram && !hasAdc && !hasDac && !hasUart && !hasPulse) {
      var subM44 = /每\s*(\d+)\s*拍\s*减\s*[一1]\s*秒/.exec(coreNorm);
      if (subM44 && pitTicks && /倒计时/.test(coreNorm) && /已积累的分拍|不累计节拍/.test(coreNorm)) {
        return finishF('cd_subtick_pause', {
          pitTicks: pitTicks,
          subTicks: Number(subM44[1])
        });
      }
    }

    // F8. 自定义六位布局 SS_MM_ 倒计时 (双45)
    if (hasPit && hasKey && hasSeg && !hasSw && !hasLed && !hasSram && !hasAdc && !hasDac && !hasUart && !hasPulse) {
      var mmssM45 = /启动\s*(\d{2})\s*分\s*(\d{2})\s*秒/.exec(coreNorm);
      if (mmssM45 && /ss\s*[、,，]\s*空白\s*[、,，]\s*mm/.test(coreNorm)) {
        return finishF('cd_layout_ss_mm', {
          startSecs: Number(mmssM45[1]) * 60 + Number(mmssM45[2])
        });
      }
    }

    // F9. 矩阵键入三位纯秒数，必须按 D 确认后才可按 A 启动，E 回录入清屏 (双46)
    if (hasPit && hasKey && hasSeg && !hasSw && !hasLed && !hasSram && !hasAdc && !hasDac && !hasUart && !hasPulse) {
      if (/纯秒数/.test(coreNorm) && /按\s*d\s*确认/.test(coreNorm) && /e\s*立即回到录入/.test(coreNorm)) {
        return finishF('cd_confirm_sec3', {});
      }
    }

    return null;
  }

  // 扫描范围、位条件、替换值和计数地址必须分别成立。
  function conditionalSramSpec(text) {
    var length = /(?:检查|扫描|遍历|处理|起|开始|放着|存放着?)\s*(?:连续)?\s*(\d+)\s*(?:个)?(?:无符号)?(?:字节|单元)/.exec(text);
    var bit = /(最高位|最低位|第\s*[0-7]\s*位|bit\s*[0-7])\s*(?:为|等于|=)\s*([01])\s*的字节/.exec(text);
    var action = /(?:替换|改写|修改|改)(?:为|成)\s*(0x[0-9a-f]+|[0-9a-f]+h|\d+)(?![0-9a-z])/i.exec(text);
    var counter = /(?:替换次数|修改次数|命中数|替换个数)\s*(?:写入|存入|保存到)\s*第\s*(\d+)\s*(?:个)?字节/.exec(text);
    if (!length || !bit || !action || !counter) return null;
    var base = /\b8000h?\s*:\s*([0-9a-f]{1,4})h?\b/i.exec(text);
    var offset = base ? parseInt(base[1], 16) : 0;
    var n = Number(length[1]), dest = Number(counter[1]) - 1;
    var replacement = /h$/i.test(action[1]) ? parseInt(action[1], 16) : Number(action[1]);
    if (n < 1 || n > 255 || dest < n || offset + dest >= 0x4000 || replacement > 255) return null;
    var residual = text.replace(length[0], '').replace(bit[0], '').replace(action[0], '').replace(counter[0], '');
    if (base) residual = residual.replace(base[0], '');
    residual = residual.replace(/(?:外扩|指定的?|条件替换|首地址|起始地址|开始|从|起|sram|将|把|的|处)|[\s,，。；;、:：.]/gi, '');
    // 剩余文字可能改变写入语义，此时交给带缺口提示的原路径。
    if (residual) return null;
    var index = bit[1] === '最高位' ? 7 : bit[1] === '最低位' ? 0 : Number(bit[1].match(/\d/)[0]);
    return { kind: 'unit_challenge', mode: 'sram_filter_replace', offset: offset, length: n,
      countOffset: offset + dest, mask: 1 << index, set: bit[2] === '1', replacement: replacement, gaps: [] };
  }

  function parseByteLiteral(raw) {
    if (!raw) return NaN;
    var s = String(raw).replace(/^\s+|\s+$/g, '');
    if (/^0x[0-9a-f]+$/i.test(s)) return parseInt(s.slice(2), 16);
    if (/^[0-9a-f]+h$/i.test(s)) return parseInt(s.slice(0, -1), 16);
    if (/^\d+$/.test(s)) return parseInt(s, 10);
    return NaN;
  }

  // 通用 SRAM 块扫描编译器家族：按值条件替换计数、极值定位、校验和/异或和、块搬移/倒序
  function sramBlockOpSpec(text) {
    if (/排序|冒泡|均值|平均|有符号|带符号|补码|规则字|非规则字|奇地址|16\s*位字|\bword\b|只修改第一次|首次命中/.test(text)) return null;
    var baseM = /\b8000h?\s*:\s*([0-9a-f]{1,4})h?\b/i.exec(text);
    var offset = baseM ? parseInt(baseM[1], 16) : 0;

    // 1. 按数值比较条件替换并计数（>, >=, <, <=, ==, !=）
    var lenM = /(?:检查|扫描|遍历|处理|后面放着?|放着|存放着?|存有|共有)\s*(?:连续)?\s*(\d+)\s*(?:个)?(?:无符号)?(?:字节|单元|数)/.exec(text);
    var cmpOps = {
      '大于': 'JBE', '高于': 'JBE', '超过': 'JBE', '>': 'JBE',
      '不小于': 'JB', '不低于': 'JB', '至少': 'JB', '大于等于': 'JB', '大于或等于': 'JB', '>=': 'JB', '≥': 'JB',
      '小于': 'JAE', '低于': 'JAE', '<': 'JAE',
      '不超过': 'JA', '不高于': 'JA', '至多': 'JA', '小于等于': 'JA', '小于或等于': 'JA', '<=': 'JA', '≤': 'JA',
      '等于': 'JNE', '==': 'JNE', '=': 'JNE',
      '不等于': 'JE', '!=': 'JE', '≠': 'JE'
    };
    var cmpM = /(大于或等于|小于或等于|大于等于|小于等于|不小于|不低于|不超过|不高于|不等于|大于|高于|超过|至少|小于|低于|至多|等于|>=|<=|!=|==|[<>≥≤≠=])\s*(0x[0-9a-f]+|[0-9a-f]+h|\d+)(?![0-9a-z])\s*的(?:字节|单元|数据|数)/i.exec(text);
    var repM = /(?:替换|改写|修改|改)(?:为|成)\s*(0x[0-9a-f]+|[0-9a-f]+h|\d+)(?![0-9a-z])/i.exec(text);
    var cntM = /(?:替换次数|修改次数|命中数|替换个数|符合条件的?(?:字节|单元)?个数|改了多少个|修改了多少个|替换了多少个)\s*(?:写入到?|存入|保存到|放进|放到|放至)\s*(?:第\s*(\d+)\s*(?:个)?(?:字节|单元)|8000h?\s*:\s*([0-9a-f]{1,4})h?)/i.exec(text);
    if (lenM && cmpM && repM && cntM) {
      var n1 = Number(lenM[1]);
      var thr1 = parseByteLiteral(cmpM[2]);
      var val1 = parseByteLiteral(repM[1]);
      var cntOff1 = cntM[1] ? (offset + Number(cntM[1]) - 1) : parseInt(cntM[2], 16);
      if (n1 >= 1 && n1 <= 255 && thr1 >= 0 && thr1 <= 255 && val1 >= 0 && val1 <= 255 &&
          cntOff1 >= 0 && cntOff1 < 0x4000 && (cntOff1 < offset || cntOff1 >= offset + n1)) {
        var res1 = text.replace(lenM[0], '').replace(cmpM[0], '').replace(repM[0], '').replace(cntM[0], '');
        if (baseM) res1 = res1.replace(baseM[0], '');
        res1 = res1.replace(/(?:外扩|外部|指定的?|条件替换|无符号|首地址|起始地址|开始|从|起|后面|统计|sram|将|把|所有|全部|的|处|中|里|并)|[\s,，。；;、:：.]/gi, '');
        if (!res1) {
          return {
            kind: 'unit_challenge', mode: 'sram_cmp_replace',
            offset: offset, length: n1, threshold: thr1, skipJump: cmpOps[cmpM[1]], opLabel: cmpM[1],
            replacement: val1, countOffset: cntOff1, gaps: []
          };
        }
      }
    }

    // 2. 区间无符号极值定位（最大值 / 最小值 + 可选索引）
    var mmLenM = /(?:检查|扫描|遍历|查找|统计|计算|从[^，,。；;\n]{0,14}(?:起|开始))?[^，,。；;\n]{0,8}?(?:连续)?\s*(\d+)\s*(?:个)?字节/.exec(text);
    var wantsMax = /最大(?:值|码|字节|数)/.test(text);
    var wantsMin = /最小(?:值|码|字节|数)/.test(text);
    if (mmLenM && (wantsMax !== wantsMin) && !/替换|改写|累加|异或|校验和|倒序|逆序|复制|搬移/.test(text)) {
      var n2 = Number(mmLenM[1]);
      var valDestM = /(?:最大(?:值|码|字节|数)|最小(?:值|码|字节|数))\s*(?:写入|存入|保存到)\s*(?:第\s*(\d+)\s*(?:个)?字节|8000h?\s*:\s*([0-9a-f]{1,4})h?)/i.exec(text);
      var idxDestM = /(?:(?:所在)?(?:索引|下标|位置|编号|序号))\s*(?:写入|存入|保存到)\s*(?:第\s*(\d+)\s*(?:个)?字节|8000h?\s*:\s*([0-9a-f]{1,4})h?)/i.exec(text);
      var pairDestM = /(?:依次|分别)?(?:写入|存入|保存到)\s*(?:第\s*(\d+)\s*(?:和|与|、)\s*第?\s*(\d+)\s*(?:个)?字节|8000h?\s*:\s*([0-9a-f]{1,4})h?\s*(?:和|与|、)\s*8000h?\s*:\s*([0-9a-f]{1,4})h?)/i.exec(text);
      var valOff2 = null, idxOff2 = null;
      if (valDestM) valOff2 = valDestM[1] ? (offset + Number(valDestM[1]) - 1) : parseInt(valDestM[2], 16);
      if (idxDestM) idxOff2 = idxDestM[1] ? (offset + Number(idxDestM[1]) - 1) : parseInt(idxDestM[2], 16);
      if (valOff2 === null && pairDestM) {
        var pA = pairDestM[1] ? (offset + Number(pairDestM[1]) - 1) : parseInt(pairDestM[3], 16);
        var pB = pairDestM[2] ? (offset + Number(pairDestM[2]) - 1) : parseInt(pairDestM[4], 16);
        var idxFirst = /(?:索引|下标|位置|编号|序号)[^，,。；;\n]{0,8}(?:和|与|、)[^，,。；;\n]{0,8}(?:最大|最小)/.test(text);
        valOff2 = idxFirst ? pB : pA;
        idxOff2 = idxFirst ? pA : pB;
      }
      if (n2 >= 1 && n2 <= 255 && valOff2 !== null && valOff2 >= 0 && valOff2 < 0x4000 &&
          (valOff2 < offset || valOff2 >= offset + n2) &&
          (idxOff2 === null || (idxOff2 >= 0 && idxOff2 < 0x4000 && idxOff2 !== valOff2 && (idxOff2 < offset || idxOff2 >= offset + n2)))) {
        return {
          kind: 'unit_challenge', mode: 'sram_minmax',
          offset: offset, length: n2, isMin: wantsMin,
          preferLast: /编号最大|索引最大|最后(?:一次|出现)/.test(text),
          valOffset: valOff2, idxOffset: idxOff2, gaps: []
        };
      }
    }

    // 3. 区间校验和（8位累加和 / 16位累加和 / 8位异或校验和）
    var csLenM = /(?:连续)?\s*(\d+)\s*(?:个)?字节/.exec(text);
    var csOp = /异或(?:校验)?和|按位异或/.test(text) ? 'xor'
      : (/16\s*位\s*(?:累加和|求和|校验和)|字累加和/.test(text) ? 'sum16'
        : (/(?:8\s*位)?(?:累加和|校验和|求和)/.test(text) ? 'sum8' : null));
    if (csLenM && csOp && !/替换|改写|最大|最小|倒序|逆序|复制|搬移|crc/i.test(text)) {
      var n3 = Number(csLenM[1]);
      var csDestM = /(?:写入|存入|保存到|放到)\s*(?:第\s*(\d+)\s*(?:个)?字节|8000h?\s*:\s*([0-9a-f]{1,4})h?)/i.exec(text);
      var csOff = csDestM ? (csDestM[1] ? (offset + Number(csDestM[1]) - 1) : parseInt(csDestM[2], 16)) : null;
      var csSize = csOp === 'sum16' ? 2 : 1;
      if (n3 >= 1 && n3 <= 255 && csOff !== null && csOff >= 0 && csOff + csSize <= 0x4000 &&
          (csOff + csSize <= offset || csOff >= offset + n3)) {
        return {
          kind: 'unit_challenge', mode: 'sram_checksum',
          offset: offset, length: n3, op: csOp, destOffset: csOff, gaps: []
        };
      }
    }

    // 4. 区间字节块搬移 / 倒序搬移 / 取反搬移
    var addrs = [];
    var addrRe = /\b8000h?\s*:\s*([0-9a-f]{1,4})h?\b/gi;
    var am;
    while ((am = addrRe.exec(text))) addrs.push(parseInt(am[1], 16));
    var cpLenM = /(?:连续)?\s*(\d+)\s*(?:个)?字节/.exec(text);
    if (addrs.length === 2 && cpLenM && /(?:复制|搬移|搬运|拷贝|倒序|逆序)/.test(text) &&
        !/顺序写入|先写入|填充|替换|大于|小于|最大|最小|累加|校验和|比较|核对/.test(text)) {
      var src4 = addrs[0], dst4 = addrs[1], n4 = Number(cpLenM[1]);
      var overlap = !(dst4 + n4 <= src4 || src4 + n4 <= dst4);
      if (n4 >= 1 && n4 <= 255 && !overlap && src4 + n4 <= 0x4000 && dst4 + n4 <= 0x4000) {
        return {
          kind: 'unit_challenge', mode: 'sram_copy_rev',
          srcOffset: src4, dstOffset: dst4, length: n4,
          reverse: /倒序|逆序|反向/.test(text),
          invert: /按位取反|取反/.test(text),
          gaps: []
        };
      }
    }
    return null;
  }

  // 8255 有状态位边沿检测与计数通用解析器（PA0..7 / PC0..7 / K0..7 -> PB LED 二进制或 BCD 计数）
  function ppiEdgeCountSpec(coreNorm, found, slots) {
    if (found.some(function (m) { return [0, 4, 5, 6, 7, 9, 10].indexOf(m) >= 0; })) return null;
    if (!(found.indexOf(3) >= 0 || /\bpb\b|led|灯/.test(coreNorm))) return null;
    if (!(found.indexOf(8) >= 0 || /\bpa[0-7]?\b|开关|8255/.test(coreNorm))) return null;
    if (!/(?:累计|计数|统计|次数)/.test(coreNorm)) return null;
    if (/清零(?:开关|按键|按钮)|复位计数|报警|闪烁|同时统计两路|分别统计|递减|减一|每\s*\d+\s*次/.test(coreNorm)) return null;

    var edge = null;
    if (/上升沿[^，,。；;\n]{0,4}下降沿|下降沿[^，,。；;\n]{0,4}上升沿|双边沿|(?:0\s*变(?:为|成)?\s*1[^，,。；;\n]{0,8}1\s*变(?:为|成)?\s*0)|(?:每次|每当)[^，,。；;\n]{0,6}(?:跳变|状态变化|电平变化)/.test(coreNorm)) {
      edge = 'both';
    } else if (/从\s*0\s*变(?:为|成|到)?\s*1|0\s*(?:->|→)\s*1|由\s*0\s*变(?:为|成|到)?\s*1|上升沿/.test(coreNorm)) {
      edge = 'rising';
    } else if (/从\s*1\s*变(?:为|成|到)?\s*0|1\s*(?:->|→)\s*0|由\s*1\s*变(?:为|成|到)?\s*0|下降沿/.test(coreNorm)) {
      edge = 'falling';
    }
    if (!edge) return null;

    var pinRe = /\b(pa|pc|k)([0-7])\b/gi;
    var pm, pins = [];
    while ((pm = pinRe.exec(coreNorm))) {
      var key = (pm[1].toLowerCase() === 'pc' ? 'PC' : 'PA') + pm[2];
      if (pins.indexOf(key) < 0) pins.push(key);
    }
    if (pins.length !== 1) return null;
    var inPort = pins[0].slice(0, 2);
    var bitIdx = Number(pins[0].slice(2));

    var sampleTrig = 'poll';
    var irqNum = 7;
    var keyName = 'KK1';
    if (found.indexOf(11) >= 0 || found.indexOf(1) >= 0 || /\b(?:kk[12]|mir[67]|ir[67])\b|单脉冲/.test(coreNorm)) {
      sampleTrig = 'irq';
      if (/\b(?:mir6|irq6|ir6)\b/.test(coreNorm) && !/\b(?:mir7|irq7|ir7)\b/.test(coreNorm)) irqNum = 6;
      if (/kk2/.test(coreNorm) && !/kk1/.test(coreNorm)) keyName = 'KK2';
    } else if (/每收到一次(?:采样)?命令|每(?:按|输入)一次(?:键|命令)|手动采样|采样命令/.test(coreNorm)) {
      sampleTrig = 'kbd';
    }

    return {
      kind: 'unit_challenge',
      mode: 'ppi_edge_count',
      slots: slots || {},
      inPort: inPort,
      bitIdx: bitIdx,
      edge: edge,
      sampleTrig: sampleTrig,
      irqNum: irqNum,
      keyName: keyName,
      bcd: /\bbcd\b|十进制\s*bcd/i.test(coreNorm),
      gaps: []
    };
  }

  // 8259 双中断向 SRAM 日志追加中断编号通用解析器
  function irqDualLogSpec(coreNorm, found, slots) {
    if (found.indexOf(1) < 0 || found.indexOf(10) < 0) return null;
    if (found.some(function (m) { return [0, 4, 5, 6, 7, 9].indexOf(m) >= 0; })) return null;
    if (!/(?:sram\s*日志|(?:日志|追加|记录)[^，,。；;\n]{0,16}(?:ir|编号|中断号|顺序))/.test(coreNorm)) return null;

    var irScan = stripIr4SerialContext(coreNorm)
      .replace(/从片[^，,。；;\n]{0,10}\b(?:ir|irq)1\b/gi, '')
      .replace(/\bsir1\b/gi, '')
      .replace(/\bir0\s*(?:优先级)?最高/gi, '')
      .replace(/\bir0\s*(?:到|至|~|-|～)\s*ir7\b/gi, '');
    var irs = [];
    var m, irRe = /\b(?:m?irq?|ir)([0-7])\b/gi;
    while ((m = irRe.exec(irScan))) {
      var n = Number(m[1]);
      if (n !== 4 && irs.indexOf(n) < 0) irs.push(n);
    }
    if (irs.length === 0) irs = [6, 7];
    if (irs.length !== 2) return null;
    irs.sort(function (a, b) { return a - b; });

    var baseM = /\b8000h?\s*:\s*([0-9a-f]{1,4})h?\b/i.exec(coreNorm);
    var logBase = baseM ? parseInt(baseM[1], 16) : 0x0000;
    var maxM = /(?:最多|容量|上限|共)\s*(\d+)\s*(?:个)?(?:字节|条)/.exec(coreNorm);
    var logMax = maxM ? Math.max(1, Math.min(4096, Number(maxM[1]))) : 256;
    if (logBase + logMax > 0x4000) logMax = Math.max(1, 0x4000 - logBase);
    var specialEoi = /特殊\s*eoi/i.test(coreNorm) && !/普通\s*eoi/i.test(coreNorm);
    var onBoardOk = (irs[0] === 6 || irs[0] === 7) && (irs[1] === 6 || irs[1] === 7);
    var gaps = [];
    if (!onBoardOk) {
      gaps.push('硬件边界：TDX-PITE 实验箱主片 8259 仅对外开放 MIR6(0EH) 与 MIR7(0FH)（IR4 供联机串口使用，从片仅开放 SIR1），未引出主片 IR' +
        irs.filter(function (x) { return x !== 6 && x !== 7; }).join('、IR') +
        '；程序按题面生成 IR' + irs[0] + '/IR' + irs[1] + ' 向量与日志逻辑，实箱验证请改接 MIR6/MIR7 且勿覆盖主片 ICW 或屏蔽 IR4。');
    }
    return {
      kind: 'unit_challenge',
      mode: 'irq_dual_log',
      slots: slots || {},
      irA: irs[0],
      irB: irs[1],
      logBase: logBase,
      logMax: logMax,
      specialEoi: specialEoi,
      edgeTrig: !/电平触发/.test(coreNorm),
      onBoardOk: onBoardOk,
      gaps: gaps
    };
  }

  // 8251 串口双字节原始命令帧分发通用解析器（支持 DAC/LED/SRAM 目标、ACK/NAK 应答、非法首字节整帧消耗）
  function uartFrameProtocolSpec(coreNorm, found, slots, baudVal, frameVal) {
    if (found.indexOf(9) < 0) return null;
    if (found.some(function (m) { return [4, 6, 7].indexOf(m) >= 0; })) return null;
    if (!/(?:每条(?:命令|指令)为两|双字节(?:命令|指令|帧)|两字节(?:命令|指令|帧)|两个(?:原始)?字节|2\s*个?(?:原始)?字节[^，,。；;\n]{0,12}(?:命令|指令)|(?:首字节|第[一1]个?字节)[^，,。；;\n]{0,28}(?:第二字节|第[二2]个?字节))/.test(coreNorm)) return null;

    var cmds = [];
    var seenCmd = {};
    var cmdRe = /(?:(?:首字节|第[一1]个?字节|命令(?:字节|码)?)\s*(?:为|是|=)?\s*)?(0x[0-9a-f]+|[0-9a-f]+h)\s*(?:时|则)?(?:就)?(?:把第[二2]个?字节|将第[二2]个?字节|把第二字节|将第二字节)?\s*(?:选择|对应|控制|输出到|输出至|送(?:到|给|入|至|往)?|写入|驱动|为)\s*([^，,。；;\n]+)/gi;
    var cm;
    while ((cm = cmdRe.exec(coreNorm))) {
      var cb = parseByteLiteral(cm[1]);
      if (isNaN(cb) || cb < 0 || cb > 255 || seenCmd[cb]) continue;
      var desc = cm[2];
      var tgt = null;
      if (/dac\s*b|通道\s*b|b\s*通道|outb/i.test(desc)) tgt = 'dac_b';
      else if (/dac\s*a|通道\s*a|a\s*通道|outa|tlc7528|\bdac\b|数模/i.test(desc)) tgt = 'dac_a';
      else if (/led|pb\s*口?|灯组|指示灯|数据灯/i.test(desc)) tgt = 'led';
      else if (/sram/i.test(desc)) tgt = 'sram';
      if (tgt) {
        seenCmd[cb] = true;
        cmds.push({ cmd: cb, target: tgt });
      }
    }
    if (!cmds.length) return null;

    var ackM = /(?:成功|有效|合法)[^。；;\n]{0,20}?(?:回传|返回|回复|应答|发送)\s*(0x[0-9a-f]+|[0-9a-f]+h|\d+)(?![0-9a-z])/i.exec(coreNorm);
    var nakM = /(?:其他|其余|非法|无效|错误)[^。；;\n]{0,36}?(?:回传|返回|回复|应答|发送)\s*(0x[0-9a-f]+|[0-9a-f]+h|\d+)(?![0-9a-z])/i.exec(coreNorm);
    var initM = /初始(?:码|值|输出)?(?:均)?(?:为|设为|=)\s*(0x[0-9a-f]+|[0-9a-f]+h|\d+)(?![0-9a-z])/i.exec(coreNorm);
    var ackByte = ackM ? parseByteLiteral(ackM[1]) : null;
    var nakByte = nakM ? parseByteLiteral(nakM[1]) : null;
    var initVal = initM ? parseByteLiteral(initM[1]) : 0;
    if (ackByte !== null && (isNaN(ackByte) || ackByte > 255)) ackByte = null;
    if (nakByte !== null && (isNaN(nakByte) || nakByte > 255)) nakByte = null;
    if (isNaN(initVal) || initVal < 0 || initVal > 255) initVal = 0;

    var sramOffM = /\b8000h?\s*:\s*([0-9a-f]{1,4})h?\b/i.exec(coreNorm);
    var hasDualDac = cmds.some(function (c) { return c.target === 'dac_b'; });
    var gaps = [];
    if (hasDualDac) {
      gaps.push('硬件边界：TDX-PITE 板载 TLC7528 单元仅引出 OUTA 单路输出，未引出 DACA/DACB 通道选择端与 OUTB；程序按双字节帧协议与扩展双通道地址（DAC_A_PORT / DAC_B_PORT）生成，板载实箱仅能直接测通 DAC A 单路。');
    }
    return {
      kind: 'unit_challenge',
      mode: 'uart_frame_cmd',
      slots: slots || {},
      baud: baudVal || 9600,
      frameMode: frameVal || '8N1',
      cmds: cmds,
      ackByte: ackByte,
      nakByte: nakByte,
      initVal: initVal,
      sramOff: sramOffM ? parseInt(sramOffM[1], 16) : 0x0100,
      hasDualDac: hasDualDac,
      gaps: gaps
    };
  }

  function factorCascadeDivisors(total) {
    if (!isFinite(total) || total < 4 || total !== Math.floor(total) || total > 65535 * 65535) return null;
    var best = null;
    var limit = Math.min(65535, Math.floor(Math.sqrt(total)));
    for (var d = limit; d >= 2; d -= 1) {
      if (total % d === 0) {
        var other = total / d;
        if (other >= 2 && other <= 65535) {
          best = [other, d];
          if (other % 10 === 0 && d % 10 === 0) return best;
          break;
        }
      }
    }
    return best;
  }

  // 双阈值回差报警灯解析器（ADC0809 或 8255 拨码开关 -> 8255 PB LED，中间区间保持原状）
  function hysteresisSpec(coreNorm, found, slots, adcCh) {
    if (found.indexOf(3) < 0) return null;
    if (found.some(function (m) { return [0, 5, 6, 7, 9, 10, 11].indexOf(m) >= 0; })) return null;
    var hasAdc = found.indexOf(4) >= 0;
    var hasSw = found.indexOf(8) >= 0;
    if (!hasAdc && !hasSw) return null;
    if (/eoc|超时|pc0/.test(coreNorm)) return null;
    if (!/(?:回差|滞回|双阈值|(?:降到|低于|小于)[^，,。；;\n]{0,16}才(?:熄灭|灭|关闭)|(?:其余|中间)(?:区间|情况)?保持(?:原状|不变))/.test(coreNorm)) return null;

    var hiM = /(?:大于等于|不低于|高于|大于|超过|>=|≥|>)\s*(0x[0-9a-f]+|[0-9a-f]+h|\d+(?:\.\d+)?)\s*(v|伏)?/i.exec(coreNorm);
    var loM = /(?:降到|低于|小于等于|小于|不超过|<=|≤|<)\s*(0x[0-9a-f]+|[0-9a-f]+h|\d+(?:\.\d+)?)\s*(v|伏)?/i.exec(coreNorm);
    if (!hiM || !loM) return null;
    function toByteThr(raw, unit) {
      if (unit) {
        var vf = Number(raw);
        return (isFinite(vf) && vf >= 0 && vf <= 5) ? Math.max(0, Math.min(255, Math.round(vf * 255 / 5))) : NaN;
      }
      return parseByteLiteral(raw);
    }
    var hiThr = toByteThr(hiM[1], hiM[2]);
    var loThr = toByteThr(loM[1], loM[2]);
    if (isNaN(hiThr) || isNaN(loThr) || hiThr > 255 || loThr < 0 || loThr >= hiThr) return null;

    var lampM = /(?:点亮|亮)\s*d([0-7])\b/i.exec(coreNorm);
    var onMask = /全亮/.test(coreNorm) ? 0xFF : (lampM ? (1 << Number(lampM[1])) : 0xFF);
    return {
      kind: 'unit_challenge',
      mode: 'hysteresis_alarm',
      slots: slots || {},
      input: hasAdc ? 'adc' : 'sw',
      adcChannel: adcCh !== null ? adcCh : 0,
      hiThr: hiThr,
      loThr: loThr,
      onMask: onMask,
      offMask: 0x00,
      gaps: []
    };
  }

  // 按键/单脉冲中断模式来回切换解析器（PA 开关或 ADC0809 -> KK1+/KK2+ 翻转 MODE_FLAG -> PB LED）
  function modeToggleSpec(coreNorm, found, slots, adcCh) {
    if ((found.indexOf(3) < 0 && !/\bpb\b|led|灯/.test(coreNorm)) || (found.indexOf(1) < 0 && found.indexOf(11) < 0)) return null;
    if (found.some(function (m) { return [0, 5, 6, 7, 9, 10].indexOf(m) >= 0; })) return null;
    var hasAdc = found.indexOf(4) >= 0;
    var hasSw = found.indexOf(8) >= 0;
    if (!hasAdc && !hasSw) return null;
    if (!/(?:来回切换|交替切换|两种模式[^，,。；;\n]{0,8}切换|每按一[次下][^，,。；;\n]{0,14}(?:切换|翻转)(?:模式|显示|状态))/.test(coreNorm)) return null;

    var modeA = 'full', modeB = 'inv';
    if (/低\s*[4四]\s*位/.test(coreNorm) && /高\s*[4四]\s*位/.test(coreNorm)) { modeA = 'low4'; modeB = 'high4'; }
    else if (/高低[4四]位(?:互换|交换)|半字节(?:互换|交换)/.test(coreNorm)) { modeA = 'full'; modeB = 'swap'; }
    else if (/(?:熄灭|灭灯|关闭)[^，,。；;\n]{0,8}(?:切换|交替)|(?:显示|点亮)[^，,。；;\n]{0,6}(?:和|与)[^，,。；;\n]{0,6}(?:熄灭|灭灯)/.test(coreNorm)) { modeA = 'full'; modeB = 'off'; }
    else if (!/(?:取反|反码)/.test(coreNorm)) return null;

    var irqNum = (/\b(?:mir6|irq6|ir6)\b/.test(coreNorm) && !/\b(?:mir7|irq7|ir7)\b/.test(coreNorm)) ? 6 : 7;
    var keyName = (/kk2/.test(coreNorm) && !/kk1/.test(coreNorm)) ? 'KK2' : 'KK1';
    return {
      kind: 'unit_challenge',
      mode: 'irq_mode_toggle',
      slots: slots || {},
      input: hasAdc ? 'adc' : 'sw',
      adcChannel: adcCh !== null ? adcCh : 0,
      irqNum: irqNum,
      keyName: keyName,
      modeA: modeA,
      modeB: modeB,
      gaps: []
    };
  }

  // 串口单字符命令步进控制解析器（收到 upChar 加步长，收到 dnChar 减步长，可选 rstChar 复位，输出到 DAC/LED）
  function uartCharStepSpec(coreNorm, found, slots, baudVal, frameVal) {
    if (found.indexOf(9) < 0) return null;
    if (found.some(function (m) { return [4, 6, 7, 10].indexOf(m) >= 0; })) return null;
    var hasDac = found.indexOf(5) >= 0;
    var hasLed = found.indexOf(3) >= 0;
    if (!hasDac && !hasLed) return null;
    var upM = /(?:收到|输入)\s*['"‘“]?([a-z0-9+])['"’”]?\s*时?[^，,。；;\n]{0,18}?(?:加上?|递增|增加|步增)\s*(0x[0-9a-f]+|[0-9a-f]+h|\d+)/i.exec(coreNorm);
    var dnM = /(?:收到|输入)\s*['"‘“]?([a-z0-9\-])['"’”]?\s*时?[^，,。；;\n]{0,18}?(?:减去?|递减|减少|步减)\s*(0x[0-9a-f]+|[0-9a-f]+h|\d+)/i.exec(coreNorm);
    if (!upM || !dnM) return null;
    var upCh = upM[1].toUpperCase().charCodeAt(0);
    var dnCh = dnM[1].toUpperCase().charCodeAt(0);
    if (upCh === dnCh) return null;
    var upStep = parseByteLiteral(upM[2]);
    var dnStep = parseByteLiteral(dnM[2]);
    if (isNaN(upStep) || isNaN(dnStep) || upStep < 1 || upStep > 128 || dnStep < 1 || dnStep > 128) return null;
    var rstM = /(?:收到|输入)\s*['"‘“]?([a-z0-9])['"’”]?\s*时?[^，,。；;\n]{0,12}(?:清零|复位|归零|恢复初值)/i.exec(coreNorm);
    var initM = /初始(?:值|码|输出)?(?:为|设为|=)\s*(0x[0-9a-f]+|[0-9a-f]+h|\d+)/i.exec(coreNorm);
    var initVal = initM ? parseByteLiteral(initM[1]) : 0x80;
    if (isNaN(initVal) || initVal < 0 || initVal > 255) initVal = 0x80;
    return {
      kind: 'unit_challenge',
      mode: 'uart_char_step',
      slots: slots || {},
      baud: baudVal || 9600,
      frameMode: frameVal || '8N1',
      upChar: upCh,
      upStep: upStep,
      dnChar: dnCh,
      dnStep: dnStep,
      rstChar: rstM ? rstM[1].toUpperCase().charCodeAt(0) : null,
      initVal: initVal,
      outDac: hasDac,
      outLed: hasLed,
      gaps: []
    };
  }

  // 4x4 矩阵键盘连按两键拼 1 字节送 8255 PB LED 解析器
  function keyByteSpec(coreNorm, found, slots) {
    if (found.indexOf(7) < 0 || found.indexOf(3) < 0) return null;
    if (found.some(function (m) { return [0, 1, 4, 5, 6, 8, 9, 10, 11].indexOf(m) >= 0; })) return null;
    if (!/(?:连续输入两[位个]|拼成一个字节|先高\s*4\s*位后低\s*4\s*位|两位十六进制数[^，,。；;\n]{0,12}(?:拼|合|送))/.test(coreNorm)) return null;
    return {
      kind: 'unit_challenge',
      mode: 'key_pair_byte_led',
      slots: slots || {},
      gaps: []
    };
  }

  // 6 位数码管定时正/倒计时器（+ 可选到零 LED 报警 + 可选 KK1 清零/重装）解析器
  function segTimerSpec(coreNorm, found, slots) {
    if (found.indexOf(6) < 0) return null;
    if (found.some(function (m) { return [4, 5, 7, 8, 9, 10].indexOf(m) >= 0; })) return null;
    if (/交通灯|红绿灯|百分秒|0\.01\s*s|10\s*ms|时分秒|电子钟|滚动|移动|往返|学号/.test(coreNorm)) return null;
    var isDown = /倒计时|倒数/.test(coreNorm) || (/减\s*1|递减/.test(coreNorm) && /秒|定时|8254/.test(coreNorm));
    var isUpTimer = !isDown && /(?:00|0)\s*(?:~|-|～|到|至)\s*(?:59|60|99)\s*(?:秒|的?秒表|的?计时|的?计数)|秒表计数器/.test(coreNorm) &&
      /每秒|每隔\s*\d|定时|8254/.test(coreNorm);
    if (!isDown && !isUpTimer) return null;
    var startVal = isDown ? 60 : 0;
    var endVal = isDown ? 0 : 99;
    if (isDown) {
      var stM = /(\d{1,3})\s*秒?\s*(?:倒计时|倒数)|从\s*(\d{1,3})\s*(?:秒)?(?:开始|倒)/.exec(coreNorm);
      if (stM) startVal = parseInt(stM[1] || stM[2], 10);
      var enM = /(?:减到|倒数到|到)\s*(\d{1,3})\s*(?:秒|时)/.exec(coreNorm);
      if (enM) endVal = parseInt(enM[1], 10);
      if (isNaN(startVal) || startVal < 1 || startVal > 999) startVal = 60;
      if (isNaN(endVal) || endVal < 0 || endVal >= startVal) endVal = 0;
    } else {
      var rgM = /(\d{1,2})\s*(?:~|-|～|到|至)\s*(\d{2,3})/.exec(coreNorm);
      if (rgM) {
        startVal = parseInt(rgM[1], 10);
        endVal = parseInt(rgM[2], 10);
      }
      if (isNaN(startVal) || startVal < 0) startVal = 0;
      if (isNaN(endVal) || endVal <= startVal || endVal > 999) endVal = 99;
    }
    var stepM = /每(?:隔)?\s*(\d+(?:\.\d+)?)\s*秒/.exec(coreNorm);
    var periodSec = stepM ? parseFloat(stepM[1]) : 1;
    if (isNaN(periodSec) || periodSec <= 0 || periodSec > 10) periodSec = 1;
    var hasLedAlarm = found.indexOf(3) >= 0 || /led|全亮|亮灯|报警/.test(coreNorm);
    var bitAlarmM = /(?:亮|点亮)\s*d([0-7])\b/i.exec(coreNorm);
    var alarmMask = (bitAlarmM && !/全亮/.test(coreNorm)) ? (1 << Number(bitAlarmM[1])) : 0xFF;
    var hasResetKey = found.indexOf(11) >= 0 || /kk1|单脉冲|清零|复位|重[置新]/.test(coreNorm);
    return {
      kind: 'unit_challenge',
      mode: 'seg_timer_countdown',
      slots: slots || {},
      direction: isDown ? 'down' : 'up',
      startVal: startVal,
      endVal: endVal,
      periodSec: periodSec,
      hasLedAlarm: hasLedAlarm,
      alarmMask: alarmMask,
      hasResetKey: hasResetKey,
      gaps: []
    };
  }

  function extractUnitChallengeSpec(seg, text, found) {
    var coreNorm = canonicalizeDomainText(requirementText(seg.coreText || seg.matchText));
    var rawText = foldWidth(seg.coreText || seg.matchText);
    var slots = specifiedSlots(text);
    var cnNum = { '一': 1, '二': 2, '两': 2, '三': 3, '四': 4, '五': 5, '六': 6, '七': 7, '八': 8, '九': 9, '十': 10 };
    function parseSmallNum(s, def) {
      if (!s) return def;
      if (Object.prototype.hasOwnProperty.call(cnNum, s)) return cnNum[s];
      var n = parseInt(s, 10);
      return isNaN(n) ? def : n;
    }
    var hasSram = found.indexOf(10) >= 0;
    var hasLed = found.indexOf(3) >= 0;
    var hasSw = found.indexOf(8) >= 0;
    var hasAdc = found.indexOf(4) >= 0;
    var hasDac = found.indexOf(5) >= 0;
    var hasPit = found.indexOf(0) >= 0;
    var hasUart = found.indexOf(9) >= 0;
    var hasSeg = found.indexOf(6) >= 0;
    var hasKey = found.indexOf(7) >= 0;
    var hasPulse = found.indexOf(11) >= 0;
    var secVal = secondsIn(coreNorm);
    var pitTicks = (secVal !== null && secVal > 0) ? Math.round(secVal * 18432) : null;
    var baudVal = baudIn(coreNorm);
    var frameVal = frameIn(coreNorm);
    var adcCh = adcChannelIn(coreNorm);

    function finishUC(mode, extra) {
      var spec = { kind: 'unit_challenge', mode: mode, slots: slots, gaps: [] };
      Object.keys(extra || {}).forEach(function (k) { spec[k] = extra[k]; });
      return spec;
    }

    if (hasSram && found.length === 1) {
      var filter = conditionalSramSpec(coreNorm);
      if (filter) return filter;
      var blockOp = sramBlockOpSpec(coreNorm);
      if (blockOp) return blockOp;
    }

    // 8255 有状态位边沿检测与计数（PA/PC/K 任意位上升沿/下降沿/双边沿 -> PB LED 二进制或 BCD）
    var edgeSpec = ppiEdgeCountSpec(coreNorm, found, slots);
    if (edgeSpec) return edgeSpec;

    // 8259 双中断向 SRAM 追加日志记录
    var irqLogSpec = irqDualLogSpec(coreNorm, found, slots);
    if (irqLogSpec) return irqLogSpec;

    // 8251 串口双字节原始命令帧分发（ACK/NAK + 非法帧整帧消耗）
    var uFrameSpec = uartFrameProtocolSpec(coreNorm, found, slots, baudVal, frameVal);
    if (uFrameSpec) return uFrameSpec;

    // 高频可视化现象原语：双阈值回差报警 / 按键模式来回切换 / 串口单字符步进 / 键盘两键拼字节
    var hystSpec = hysteresisSpec(coreNorm, found, slots, adcCh);
    if (hystSpec) return hystSpec;
    var togSpec = modeToggleSpec(coreNorm, found, slots, adcCh);
    if (togSpec) return togSpec;
    var uStepSpec = uartCharStepSpec(coreNorm, found, slots, baudVal, frameVal);
    if (uStepSpec) return uStepSpec;
    var kbSpec = keyByteSpec(coreNorm, found, slots);
    if (kbSpec) return kbSpec;
    var stSpec = segTimerSpec(coreNorm, found, slots);
    if (stSpec) return stSpec;

    // 01-08: 有效门控低四位取反送 D0..D3
    if (hasSw && hasLed && !hasSram && !hasAdc && !hasDac && !hasPit && !hasUart && !hasSeg && !hasKey && !hasPulse) {
      var gateM = /k([0-7])\s*(?:是|作为|为)\s*(?:有效|使能)门/.exec(coreNorm);
      if (gateM && /低\s*[四4]\s*位\s*取反/.test(coreNorm) && /其余(?:灯不亮|灭)|全灭/.test(coreNorm)) {
        return finishUC('ppi_gate_mask', { gateBit: Number(gateM[1]) });
      }
      var debM = /连续(?:采样|读(?:取|到)?)\s*(\d+|[一二两三四五六七八九十])\s*次[^，,。；;\n]{0,6}(?:完全)?相同/.exec(coreNorm);
      if (debM) {
        return finishUC('ppi_debounce3', { stableCount: parseSmallNum(debM[1], 3) });
      }
    }

    // 03-07 / 03-08 / 03-09
    if (hasPulse && !hasSw && !hasSram && !hasAdc && !hasDac && !hasPit && !hasUart && !hasSeg && !hasKey) {
      if (hasLed) {
        var satRangeM = /范围\s*0\s*[~～\-—到至]\s*(\d+)/.exec(coreNorm);
        var satInitM = /上电(?:初始)?(?:显示|为)\s*(\d+)/.exec(coreNorm);
        if (satRangeM && /不回绕/.test(coreNorm) && /kk1/.test(coreNorm) && /kk2/.test(coreNorm)) {
          return finishUC('irq_sat_cnt_led', {
            maxVal: Number(satRangeM[1]),
            initVal: satInitM ? Number(satInitM[1]) : 0
          });
        }
      } else {
        if (/两位十六进制累计次数/.test(coreNorm) && /0?ffh/i.test(coreNorm) && /kk2[^，,。；;\n]{0,10}清零/.test(coreNorm)) {
          return finishUC('irq_hex_cnt_screen', {});
        }
        var q1M = /kk1\+?[^0-9a-f\n]{0,8}入队\s*0?([0-9a-f]{2})h/i.exec(coreNorm);
        var q2M = /kk2\+?[^0-9a-f\n]{0,8}入队\s*0?([0-9a-f]{2})h/i.exec(coreNorm);
        var qCapM = /队列满\s*(\d+)\s*项/.exec(coreNorm);
        if (q1M && q2M && qCapM) {
          return finishUC('irq_fifo_screen', {
            code1: parseInt(q1M[1], 16),
            code2: parseInt(q2M[1], 16),
            queueSize: Number(qCapM[1])
          });
        }
      }
    }

    // 04-07 / 04-09
    if (hasAdc && !hasSw && !hasSram && !hasDac && !hasPit && !hasUart && !hasSeg && !hasKey && !hasPulse) {
      if (hasLed && /保留最近\s*[三3]\s*(?:个|次)\s*读数/.test(coreNorm) && /中间值/.test(coreNorm)) {
        return finishUC('adc_median3_led', { adcChannel: adcCh !== null ? adcCh : 3 });
      }
      var dualChM = /轮流转换\s*in([0-7])\s*(?:与|和)\s*in([0-7])/i.exec(coreNorm);
      if (dualChM && /绝对差/.test(coreNorm) && /diff/i.test(rawText) && /超时/.test(coreNorm)) {
        return finishUC('adc_dual_ch_diff', { chA: Number(dualChM[1]), chB: Number(dualChM[2]) });
      }
    }

    // 05-07 / 05-08 / 05-09
    if (hasDac && !hasSw && !hasLed && !hasSram && !hasAdc && !hasPit && !hasUart && !hasSeg && !hasKey) {
      var triRngM = /从\s*0?([0-9a-f]{2})h\s*升(?:到|至)\s*0?([0-9a-f]{2})h/i.exec(coreNorm);
      var triStpM = /(?:步增\/步减|步进|步长)[^0-9a-f\n]{0,6}0?([0-9a-f]{2})h/i.exec(coreNorm);
      if (!hasPulse && /三角波/.test(coreNorm) && triRngM && triStpM && /(?:顶点|最高点)[^，,。；;\n]{0,8}(?:只占|不重复)/.test(coreNorm)) {
        return finishUC('dac_single_tri', {
          loVal: parseInt(triRngM[1], 16),
          hiVal: parseInt(triRngM[2], 16),
          step: parseInt(triStpM[1], 16)
        });
      }
      var st4M = /0?([0-9a-f]{2})h\s*[、,，]\s*0?([0-9a-f]{2})h\s*[、,，]\s*0?([0-9a-f]{2})h\s*[、,，]\s*0?([0-9a-f]{2})h/i.exec(coreNorm);
      if (!hasPulse && st4M && /首周期每档写/.test(coreNorm) && /次周期每档写/.test(coreNorm)) {
        return finishUC('dac_two_cycle_stair', {
          table: [1, 2, 3, 4].map(function (i) { return parseInt(st4M[i], 16); })
        });
      }
      if (hasPulse && /当前周期结束才/.test(coreNorm) && /不允许波形中间跳变/.test(coreNorm)) {
        return finishUC('dac_pending_wave_swap', {});
      }
    }

    // 06-07 / 06-08 / 06-09
    if (hasPit && !hasSw && !hasSram && !hasAdc && !hasDac && !hasUart && !hasSeg && !hasKey && !hasPulse) {
      // 由各端口的频率逐级求计数初值（支持三频率直接求解，或给定 CLK0/OUT1 自动均衡分解，支持方式 2/3）
      if (/out0\s*(?:接|连接|→|->)\s*clk1/.test(coreNorm) && /方式\s*[23]/.test(coreNorm) && !/方式\s*[0145]/.test(coreNorm)) {
        var rates = {};
        var pinRate = /\b(clk0|out0|out1)\s*(?:的)?\s*(?:输入|输出|接)?\s*(?:时钟|频率)?\s*(?:应为|为|=|:|是|约)?\s*(\d+(?:\.\d+)?)\s*(mhz|khz|hz)\b/gi;
        var freqMatch, inconsistent = false;
        while ((freqMatch = pinRate.exec(coreNorm))) {
          var pin = freqMatch[1], hz = Number(freqMatch[2]) * { mhz: 1000000, khz: 1000, hz: 1 }[freqMatch[3]];
          if (rates[pin] && rates[pin] !== hz) inconsistent = true;
          rates[pin] = hz;
        }
        var m0 = /(?:通道\s*0|ch0)[^，,。；;\n]{0,12}方式\s*([23])/.exec(coreNorm);
        var m1 = /(?:通道\s*1|ch1)[^，,。；;\n]{0,12}方式\s*([23])/.exec(coreNorm);
        var defMode = /方式\s*2/.test(coreNorm) && !/方式\s*3/.test(coreNorm) ? 2 : 3;
        var mode0 = m0 ? Number(m0[1]) : defMode;
        var mode1 = m1 ? Number(m1[1]) : defMode;
        if (!inconsistent && rates.clk0 && rates.out0 && rates.out1) {
          var stage0 = rates.clk0 / rates.out0, stage1 = rates.out0 / rates.out1;
          if ([stage0, stage1].every(function (d) { return d >= 2 && d <= 65535 && d === Math.floor(d); })) {
            return finishUC('pit_cascade_exact', { div0: stage0, div1: stage1, clockHz: rates.clk0, mode0: mode0, mode1: mode1 });
          }
        } else if (!inconsistent && rates.clk0 && rates.out1 && !rates.out0) {
          var factored = factorCascadeDivisors(rates.clk0 / rates.out1);
          if (factored) {
            return finishUC('pit_cascade_exact', { div0: factored[0], div1: factored[1], clockHz: rates.clk0, mode0: mode0, mode1: mode1 });
          }
        }
      }
      var casM = /(\d+)\s*[×x*]\s*(\d+)/.exec(coreNorm);
      if (casM && /两级.{0,6}方式\s*3/.test(coreNorm)) {
        return finishUC('pit_cascade_exact', { div0: Number(casM[1]), div1: Number(casM[2]) });
      }
      if (hasLed && pitTicks && pitTicks >= 2 && pitTicks <= 65536) {
        var led4M = /0?([0-9a-f]{2})h\s*[、,，]\s*0?([0-9a-f]{2})h\s*[、,，]\s*0?([0-9a-f]{2})h\s*[、,，]\s*0?([0-9a-f]{2})h/i.exec(coreNorm);
        if (led4M && /(?:之间循环|循环输出[^，,。；;\n]{0,10}灯码)/.test(coreNorm)) {
          return finishUC('pit_led_table', {
            pitTicks: pitTicks,
            table: [1, 2, 3, 4].map(function (i) { return parseInt(led4M[i], 16); })
          });
        }
        var winOnM = /第\s*(\d+)\s*拍\s*才?点亮\s*d([0-7])\b/.exec(coreNorm);
        var winOffM = /第\s*(\d+)\s*拍\s*熄灭/.exec(coreNorm);
        if (winOnM && winOffM) {
          return finishUC('pit_led_window', {
            pitTicks: pitTicks,
            onTick: Number(winOnM[1]),
            ledBit: Number(winOnM[2]),
            offTick: Number(winOffM[1])
          });
        }
      }
    }

    // 07-08: 8251 只接收不发送 + 帧错误检测跳过清错
    if (hasUart && !hasSw && !hasLed && !hasSram && !hasAdc && !hasDac && !hasSeg && !hasKey && !hasPulse) {
      if (/只接收/.test(coreNorm) && /帧错误/.test(coreNorm) && /清错误/.test(coreNorm)) {
        return finishUC('uart_rx_only_fe', {
          baud: baudVal || 9600,
          frameMode: frameVal || '8N1'
        });
      }
    }

    // 08-07 / 08-08
    if (hasSeg && !hasSw && !hasLed && !hasSram && !hasAdc && !hasDac && !hasPit && !hasUart && !hasKey && !hasPulse) {
      var altF1M = /['"“「](\d{2})['"”」]\s*靠左/.exec(rawText);
      var altF2M = /['"“「](\d{2})['"”」]\s*靠右/.exec(rawText);
      if (altF1M && altF2M && /空白一帧|整屏空白/.test(coreNorm)) {
        return finishUC('seg_alt_blank_frames', { leftText: altF1M[1], rightText: altF2M[1] });
      }
      var subBM = /['"“「](\d{2})['"”」][^0-9\n]{0,12}第\s*([1-6])[^第\n]{0,30}第\s*([1-6])\s*[~～\-—到至]\s*([1-6])\s*位内移动/.exec(rawText);
      if (subBM && /乒乓往返/.test(coreNorm)) {
        return finishUC('seg_subwindow_bounce', {
          displayText: subBM[1],
          winStart0: Number(subBM[3]) - 1,
          winEnd0: Number(subBM[4]) - 1
        });
      }
    }

    // 09-07 / 09-08 / 09-09
    if (hasKey && hasSeg && !hasSw && !hasLed && !hasSram && !hasAdc && !hasDac && !hasPit && !hasUart && !hasPulse) {
      var pwd3M = /3\s*位密码\s*(\d{3})/.exec(coreNorm);
      if (pwd3M && /输错[^，,。；;\n]{0,4}显(?:示)?\s*e/.test(coreNorm)) {
        var cfmK = /([a-f])\s*确认/i.exec(coreNorm);
        var clrK = /([a-f])\s*清空/i.exec(coreNorm);
        return finishUC('key_pwd3_err', {
          pwdDigits: pwd3M[1].split('').map(Number),
          confirmKey: cfmK ? parseInt(cfmK[1], 16) : 0x0D,
          clearKey: clrK ? parseInt(clrK[1], 16) : 0x0B
        });
      }
      if (/相邻[两2]次键值相同则只保留/.test(coreNorm)) {
        return finishUC('key_dedup_hist', {});
      }
      if (/最低两位间切换光标/.test(coreNorm) && /锁定后\s*d\s*才能解锁/.test(coreNorm)) {
        return finishUC('key_cursor_lock', {});
      }
    }

    // 10-07 / 10-08 / 10-09
    if (hasPit && hasKey && hasSeg && !hasSw && !hasLed && !hasSram && !hasAdc && !hasDac && !hasUart && !hasPulse) {
      var intvM = /先倒\s*(\d+)\s*秒[^0-9\n]{0,12}(\d+)\s*秒\s*休息/.exec(coreNorm);
      var rndM = /重复\s*(\d+|[一二两三四五六七八九十])\s*轮/.exec(coreNorm);
      if (intvM && rndM && /间歇计时/.test(coreNorm)) {
        return finishUC('timer_interval_rounds', {
          workSecs: Number(intvM[1]),
          restSecs: Number(intvM[2]),
          rounds: parseSmallNum(rndM[1], 3)
        });
      }
      var stepCdM = /a\s*启动\s*(\d+)\s*秒/.exec(coreNorm);
      var stepKM = /暂停后用\s*([a-f])\s*单步走/i.exec(coreNorm);
      if (stepCdM && stepKM && /到零后不能下溢/.test(coreNorm)) {
        return finishUC('timer_pause_step', {
          startSecs: Number(stepCdM[1]),
          stepKey: parseInt(stepKM[1], 16)
        });
      }
      var dropM = /等满\s*(\d+)\s*拍/.exec(coreNorm);
      if (dropM && pitTicks && /丢弃已积累的分拍/.test(coreNorm)) {
        return finishUC('timer_subtick_drop', {
          pitTicks: pitTicks,
          subTicks: Number(dropM[1])
        });
      }
    }

    return null;
  }

  function extractMultiPipelineSpec(seg, text, found) {
    var coreNorm = requirementText(seg.coreText || seg.matchText);
    var rawText = foldWidth(seg.coreText || seg.matchText);
    var slots = specifiedSlots(text);
    var cnNum = { '一': 1, '二': 2, '两': 2, '三': 3, '四': 4, '五': 5, '六': 6, '七': 7, '八': 8, '九': 9, '十': 10 };
    function parseSmallNum(s, def) {
      if (!s) return def;
      if (Object.prototype.hasOwnProperty.call(cnNum, s)) return cnNum[s];
      var n = parseInt(s, 10);
      return isNaN(n) ? def : n;
    }
    var hasSram = found.indexOf(10) >= 0;
    var hasLed = found.indexOf(3) >= 0;
    var hasSw = found.indexOf(8) >= 0;
    var hasAdc = found.indexOf(4) >= 0;
    var hasDac = found.indexOf(5) >= 0;
    var hasPit = found.indexOf(0) >= 0;
    var hasUart = found.indexOf(9) >= 0;
    var hasSeg = found.indexOf(6) >= 0;
    var hasKey = found.indexOf(7) >= 0;
    var hasPulse = found.indexOf(11) >= 0;
    var sramOffM = /8000h?\s*:\s*([0-9a-f]{3,4})h\b/i.exec(coreNorm);
    var sramOff = sramOffM ? parseInt(sramOffM[1], 16) : null;
    var secVal = secondsIn(coreNorm);
    var pitTicks = (secVal !== null && secVal > 0) ? Math.round(secVal * 18432) : null;
    var baudVal = baudIn(coreNorm);
    var frameVal = frameIn(coreNorm);

    function finishM(mode, extra) {
      var spec = { kind: 'multi_pipeline', mode: mode, slots: slots, gaps: [] };
      Object.keys(extra || {}).forEach(function (k) { spec[k] = extra[k]; });
      return spec;
    }

    // 综01: 拨码送 LED + KK1(MIR7) 低四位取反存 SRAM + KK2(MIR6) 清索引全置 FFH
    if (hasSw && hasLed && hasSram && hasPulse && !hasPit && !hasUart && !hasAdc && !hasDac) {
      if (sramOff !== null && /低\s*[四4]\s*位\s*取反/.test(coreNorm) && /0?ffh/i.test(coreNorm) && /kk2/.test(coreNorm)) {
        var c1 = /(\d+)\s*字节/.exec(coreNorm);
        return finishM('m01_sw_irq_sram_clear', { sramOff: sramOff, count: c1 ? Number(c1[1]) : 8 });
      }
    }

    // 综02: 8254 定时 LED 计数 + K1=1 门控写 SRAM 8 字节
    if (hasPit && hasLed && hasSw && hasSram && !hasAdc && !hasDac && !hasUart && !hasPulse) {
      var g2 = /k([0-7])\s*=\s*1\s*(?:时)?才(?:允许|把)/.exec(coreNorm);
      if (g2 && sramOff !== null && pitTicks && /二进制(?:计数|递增)/.test(coreNorm)) {
        var c2 = /(\d+)\s*字节/.exec(coreNorm);
        return finishM('m02_pit_led_sw_sram', { pitTicks: pitTicks, sramOff: sramOff, gateBit: Number(g2[1]), count: c2 ? Number(c2[1]) : 8 });
      }
    }

    // 综03: ADC 原码送 LED + K2 切 DAC 原码/高四位
    if (hasAdc && hasDac && hasLed && hasSw && !hasPit && !hasSram && !hasUart) {
      var g3 = /k([0-7])\s*=\s*0[^，,。；;\n]{0,24}原码/.exec(coreNorm);
      if (g3 && /高\s*[四4]\s*位/.test(coreNorm)) {
        return finishM('m03_sw_adc_dac_led', { selBit: Number(g3[1]) });
      }
    }

    // 综04: 8254 CH0 半秒 + CH2 供 8251(2400/8E1)；K0=1 发送 K7..K1 右移一位，K0=0 静默
    if (hasPit && hasUart && hasSw && !hasLed && !hasSram && !hasAdc && !hasDac && !hasSeg && !hasKey) {
      if (/k0\s*=\s*1/.test(coreNorm) && /右移到低\s*[七7]\s*位/.test(coreNorm) && pitTicks) {
        return finishM('m04_pit_uart_sw_gate', { pitTicks: pitTicks, baud: baudVal || 2400, frameMode: frameVal || '8E1' });
      }
    }

    // 综05: PC4(K4) 选 0.25s/0.5s + 键盘 A 启动 C 退出 + 数码管 96 加 3 超 105 回 96
    if (hasPit && hasKey && hasSeg && hasSw && !hasLed && !hasSram && !hasAdc && !hasDac && !hasUart) {
      var rng5 = /从\s*(\d+)\s*加\s*(\d+)[^0-9\n]{0,8}超过\s*(\d+)\s*回到\s*\1/.exec(coreNorm);
      if (rng5 && /pc4/.test(coreNorm)) {
        return finishM('m05_sw_key_pit_seg', {
          fastTicks: 4608, slowTicks: 9216,
          minVal: Number(rng5[1]), step: Number(rng5[2]), maxVal: Number(rng5[3])
        });
      }
    }

    // 综06: KK2+(MIR6) 发起 ADC 单次采样 + EOC 查询 + 高字节序号写奇址 SRAM
    if (hasPulse && hasAdc && hasSram && !hasPit && !hasDac && !hasUart && !hasSeg && !hasKey) {
      if (sramOff !== null && /kk2/.test(coreNorm) && /eoc/.test(coreNorm) && /高字节为当前序号/.test(coreNorm)) {
        var c6 = /(\d+|[一二两三四五六七八九十])\s*次有效转换/.exec(coreNorm);
        return finishM('m06_irq_adc_eoc_sram_word', { sramOff: sramOff, count: c6 ? parseSmallNum(c6[1], 4) : 4 });
      }
    }

    // 综07: 定时器每 0.875s 采 ADC 12 点存 SRAM 追加最小与最大后停采等 Esc
    if (hasPit && hasAdc && hasSram && !hasSw && !hasLed && !hasDac && !hasUart && !hasSeg && !hasKey && !hasPulse) {
      var c7 = /起\s*(\d+)\s*点/.exec(coreNorm);
      if (sramOff !== null && pitTicks && /追加最小与最大/.test(coreNorm)) {
        return finishM('m07_pit_adc_sram_minmax', { pitTicks: pitTicks, sramOff: sramOff, count: c7 ? Number(c7[1]) : 12 });
      }
    }

    // 综08: 8254 方式 2 以 128Hz 双向折返播发 SRAM 16 点到 TLC7528
    if (hasPit && hasDac && hasSram && !hasSw && !hasLed && !hasAdc && !hasUart && !hasSeg && !hasKey && !hasPulse) {
      var f8 = /(\d+)\s*hz\s*节拍/i.exec(coreNorm);
      var c8 = /(\d+)\s*个样点/.exec(coreNorm);
      if (sramOff !== null && f8 && /倒播到第\s*1\s*点|无端点重/.test(coreNorm)) {
        return finishM('m08_pit_sram_bounce_dac', {
          pitTicks: Math.round(18432 / Number(f8[1])),
          sramOff: sramOff,
          count: c8 ? Number(c8[1]) : 16
        });
      }
    }

    // 综09: 矩阵键录入 6 次数字到 SRAM + E 取消 + F 经 8251 回环并上数码管
    if (hasKey && hasSeg && hasSram && hasUart && !hasAdc && !hasDac && !hasSw && !hasLed && !hasPulse) {
      if (sramOff !== null && /录入\s*[六6]\s*次数字/.test(coreNorm) && /回环/.test(coreNorm)) {
        return finishM('m09_key_sram_uart_loop_seg', { sramOff: sramOff, baud: baudVal || 1200, frameMode: frameVal || '8N1' });
      }
    }

    // 综10: KK1+ 触发 ADC 转换，十进制三位上数码管右三位 + 8251 发三位+CR
    if (hasPulse && hasAdc && hasSeg && hasUart && !hasSram && !hasDac && !hasSw && !hasLed && !hasKey) {
      if (/十进制\s*[三3]\s*位/.test(coreNorm) && /发(?:送)?\s*[三3]\s*位\s*和\s*cr/.test(coreNorm)) {
        return finishM('m10_irq_adc_seg_uart_dec3', { baud: baudVal || 9600, frameMode: frameVal || '8N1' });
      }
    }

    // 综11: 8254 CH0 48Hz 播 6 点表，数码管最右显示点号 0..5，KK2+(MIR6) 清相位回第 0 点
    if (hasPit && hasDac && hasSeg && hasPulse && !hasSram && !hasAdc && !hasUart && !hasSw && !hasLed && !hasKey) {
      var f11 = /(\d+)\s*hz\s*中断节拍/i.exec(coreNorm);
      var t11 = /0?([0-9a-f]{2})h\s*[、,，]\s*0?([0-9a-f]{2})h\s*[、,，]\s*0?([0-9a-f]{2})h\s*[、,，]\s*0?([0-9a-f]{2})h\s*[、,，]\s*0?([0-9a-f]{2})h\s*[、,，]\s*0?([0-9a-f]{2})h/i.exec(coreNorm);
      if (f11 && t11 && /清相位/.test(coreNorm)) {
        return finishM('m11_pit_dac_seg_irq_phase', {
          pitTicks: Math.round(18432 / Number(f11[1])),
          table: [1, 2, 3, 4, 5, 6].map(function (i) { return parseInt(t11[i], 16); })
        });
      }
    }

    // 综12: 倒计时 A 启动 34s + OUT0->MIR7 + KK1+->MIR6 扣 5s（不足归零）+ B 暂停
    if (hasPit && hasKey && hasSeg && hasPulse && !hasSram && !hasAdc && !hasDac && !hasUart && !hasSw && !hasLed) {
      var st12 = /启动\s*(\d+)\s*秒/.exec(coreNorm);
      var sub12 = /扣去\s*(\d+)\s*秒/.exec(coreNorm);
      if (st12 && sub12 && /倒计时/.test(coreNorm) && /kk1/.test(coreNorm)) {
        return finishM('m12_cd_irq_sub5', { startSecs: Number(st12[1]), subStep: Number(sub12[1]) });
      }
    }

    // 综13: 8254 每 0.1875s 采 ADC，仅相邻差值绝对值 >= 20H 才刷新 TLC7528
    if (hasPit && hasAdc && hasDac && !hasSw && !hasLed && !hasSram && !hasUart && !hasSeg && !hasKey && !hasPulse) {
      var d13 = /绝对(?:值|差)\s*(?:达到|不小于|超过|>=|≥)\s*0?([0-9a-f]{2})h/i.exec(coreNorm);
      if (d13 && pitTicks && /刷新\s*tlc7528/.test(coreNorm)) {
        return finishM('m13_pit_adc_delta_dac', { pitTicks: pitTicks, deltaThr: parseInt(d13[1], 16) });
      }
    }

    // 综14: 8254 每 0.625s 采 ADC，数码管显示最小与最大（各三位十进制），刷新最大时 8251 发原码
    if (hasPit && hasAdc && hasSeg && hasUart && !hasSram && !hasDac && !hasSw && !hasLed && !hasKey && !hasPulse) {
      if (pitTicks && /最小值和最大值/.test(coreNorm) && /刷新最大/.test(coreNorm)) {
        return finishM('m14_pit_adc_minmax_seg_uart', { pitTicks: pitTicks, baud: baudVal || 4800, frameMode: frameVal || '8N1' });
      }
    }

    // 综15: 8254 每秒采 ADJ，键 1 设阈值 63H、键 2 设阈值 A9H，左显编号、右显连续超阈次数
    if (hasPit && hasAdc && hasKey && hasSeg && !hasSram && !hasDac && !hasUart && !hasSw && !hasLed && !hasPulse) {
      var t15 = /1\s*设阈值\s*0?([0-9a-f]{2})h[^0-9a-f\n]{0,8}2\s*设阈值\s*0?([0-9a-f]{2})h/i.exec(coreNorm);
      if (t15 && /连续超阈次数/.test(coreNorm)) {
        return finishM('m15_pit_adc_key_thr_streak', { thr1: parseInt(t15[1], 16), thr2: parseInt(t15[2], 16) });
      }
    }

    // 综17: 四片选采样回放仪（A 采 12 点到 SRAM，B 倒序播 DAC，C 停止）
    if (hasPit && hasAdc && hasDac && hasKey && hasSeg && hasSram && !hasUart && !hasSw && !hasLed) {
      var c17 = /采\s*(\d+)\s*点/.exec(coreNorm);
      if (sramOff !== null && /采样回放仪|倒序播放/.test(coreNorm)) {
        return finishM('m17_recorder_player_4chip', { sramOff: sramOff, count: c17 ? Number(c17[1]) : 12 });
      }
    }

    // 综18: K6 门控半秒采样拨码送 LED 并存 7 字节环形 SRAM + KK2(MIR6) 经 8251 由旧到新上传
    if (hasPit && hasSw && hasLed && hasSram && hasPulse && hasUart && !hasDac && !hasSeg && !hasKey &&
        !/\badc|\badj\b|\bin[0-7]\b|电位器/.test(coreNorm)) {
      var g18 = /k([0-7])\s*门控记录/.exec(coreNorm);
      var c18 = /(\d+)\s*字节环形记录/.exec(coreNorm);
      if (g18 && sramOff !== null && /kk2/.test(coreNorm) && /从最旧到最新/.test(coreNorm)) {
        return finishM('m18_sw_pit_ring_sram_irq_uart', {
          gateBit: Number(g18[1]), sramOff: sramOff, ringCap: c18 ? Number(c18[1]) : 7,
          baud: baudVal || 9600, frameMode: frameVal || '8N1'
        });
      }
    }

    // 综19: ADC0809 中断采集（EOC->MIR6/MIR7）+ 8255 两位开关控制 LED 掩码/模式显示
    var hasPic = found.indexOf(1) >= 0;
    if (hasAdc && hasSw && hasLed && hasPic && !hasSram && !hasDac && !hasPit && !hasUart && !hasSeg && !hasKey && !hasPulse) {
      var hasAdcIrqCue = /(?:eoc[^，,。；;\n]{0,28}(?:mir[67]|irq[67]|ir[67]|8259|中断)|(?:转换完成|adc)[^，,。；;\n]{0,28}(?:产生中断|触发中断|发送中断|进入中断|中断服务|ir[67]|mir[67]|irq[67])|中断(?:服务程序|方式)?[^，,。；;\n]{0,24}(?:读取|读出|采[集样]).{0,14}adc|adc\s*中断)/i.test(coreNorm);
      var hasSwDispCue = /(?:开关|k[0-7])[^，,。；;\n]{0,28}(?:决定|控制|切换|选择)[^，,。；;\n]{0,24}(?:led|灯|显示|输出)|(?:低\s*[4四]\s*位|高\s*[4四]\s*位|0fh|f0h)/i.test(coreNorm);
      if (hasAdcIrqCue && hasSwDispCue) {
        var irqNum = 7;
        if (/eoc[^，,。；;\n]{0,24}(?:mir6|irq6|\bir6\b)|(?:mir6|irq6|\bir6\b)[^，,。；;\n]{0,24}eoc/.test(coreNorm) ||
            (/\b(?:mir6|irq6|ir6)\b/.test(coreNorm) && !/\b(?:mir7|irq7|ir7)\b/.test(coreNorm))) {
          irqNum = 6;
        } else if (/eoc[^，,。；;\n]{0,24}(?:mir7|irq7|\bir7\b)|(?:mir7|irq7|\bir7\b)[^，,。；;\n]{0,24}eoc/.test(coreNorm)) {
          irqNum = 7;
        }
        var hiBit19 = 1, loBit19 = 0;
        var pairSwM = /k([1-7])\s*[,，、/与和]?\s*k([0-6])\b/.exec(coreNorm);
        if (pairSwM && Number(pairSwM[1]) === Number(pairSwM[2]) + 1) {
          hiBit19 = Number(pairSwM[1]);
          loBit19 = Number(pairSwM[2]);
        }
        var adcSlot19 = typeof slots['ADC0809'] === 'number' ? slots['ADC0809'] : chipSlot(coreNorm, 'adc0809|adc|模数', null);
        var ppiSlot19 = typeof slots['8255'] === 'number' ? slots['8255'] : chipSlot(coreNorm, '8255|并行口', null);
        if (ppiSlot19 === null) {
          var paBaseM = /8255[^，,。；;\n]{0,12}(?:pa口?|a口|端口a)?[^，,。；;\n]{0,8}0?(6[048c]0)h\b/i.exec(coreNorm);
          if (paBaseM) {
            var paBaseMap = { '600': 0, '640': 1, '680': 2, '6c0': 3 };
            if (paBaseMap[paBaseM[1].toLowerCase()] !== undefined) ppiSlot19 = paBaseMap[paBaseM[1].toLowerCase()];
          }
        }
        if (adcSlot19 === null) {
          var adcBaseM = /adc(?:0809)?[^，,。；;\n]{0,16}0?(6[048c]0)h\b/i.exec(coreNorm);
          if (adcBaseM) {
            var adcBaseMap = { '600': 0, '640': 1, '680': 2, '6c0': 3 };
            if (adcBaseMap[adcBaseM[1].toLowerCase()] !== undefined) adcSlot19 = adcBaseMap[adcBaseM[1].toLowerCase()];
          }
        }
        var actions19 = ['off', 'low4', 'high4', 'full'];
        var parsedActions19 = {};
        var lines19 = String(seg.coreText || seg.matchText || '').split(/\r?\n/);
        function classifyLedAction(desc) {
          var d = normalized(desc || '');
          if (/(?:全灭|熄灭|灭灯|\b00h\b)/.test(d) && !/low|低\s*[4四]|高\s*[4四]|0fh|f0h|完整/.test(d)) return 'off';
          if (/(?:全亮|\b0?ffh\b)/.test(d) && !/取反|反码|xor/.test(d)) return 'on';
          if (/(?:取反|反码|按位取反|not\s+value|xor\s+0?ffh)/.test(d)) return 'inv';
          if (/(?:低\s*[4四]\s*位|0?0fh\b|and\s+0?0fh)/.test(d)) return 'low4';
          if (/(?:高\s*[4四]\s*位|0?f0h\b|and\s+0?f0h)/.test(d)) {
            if (/(?:右移|移到低|移至低|移到\s*d[0-3])/.test(d) && !/不(?:进行)?移位|原位/.test(d)) return 'high4_shift';
            return 'high4';
          }
          if (/(?:完整|原样|全部\s*8\s*位|8\s*位(?:全部|结果)|直接显示|\bvalue\b)/.test(d)) return 'full';
          return null;
        }
        var stateIdxMap = { '00': 0, '01': 1, '10': 2, '11': 3 };
        for (var li19 = 0; li19 < lines19.length; li19 += 1) {
          var curL19 = lines19[li19].replace(/^\s+|\s+$/g, '');
          var stM19 = /^(?:k[0-7]\s*k[0-7]\s*(?:=|为)?\s*)?(00|01|10|11)\b(?:\s*[:：→\-\s]\s*(.*))?$/i.exec(curL19);
          if (stM19) {
            var code19 = stM19[1];
            var desc19 = stM19[2] || '';
            if (!desc19 && li19 + 1 < lines19.length) {
              desc19 = lines19[li19 + 1] + ' ' + (lines19[li19 + 2] || '');
            }
            var act19 = classifyLedAction(desc19);
            if (act19) parsedActions19[stateIdxMap[code19]] = act19;
          } else {
            var inlineRe19 = /(?:k[0-7]\s*k[0-7]\s*(?:=|为)?\s*|状态\s*)?(00|01|10|11)(?:\s*(?:时|[:：→-])\s*|\s*(?=(?:所有|全[亮灭]|熄灭|灭灯|显示|输出|保留|按位|取反|反码|高\s*[4四]|低\s*[4四]|完整|原样|直接|value|not|00h|0?ffh|0?0fh|0?f0h)))([^，,。；;\n]+)/gi;
            var im19;
            while ((im19 = inlineRe19.exec(curL19))) {
              var ia19 = classifyLedAction(im19[2]);
              if (ia19) parsedActions19[stateIdxMap[im19[1]]] = ia19;
            }
          }
        }
        if (Object.keys(parsedActions19).length >= 2) {
          for (var ai19 = 0; ai19 < 4; ai19 += 1) {
            if (parsedActions19[ai19]) actions19[ai19] = parsedActions19[ai19];
          }
          var slots19 = {};
          Object.keys(slots).forEach(function (k) { slots19[k] = slots[k]; });
          if (adcSlot19 !== null) slots19['ADC0809'] = adcSlot19;
          if (ppiSlot19 !== null) slots19['8255'] = ppiSlot19;
          var adcCh19 = adcChannelIn(coreNorm);
          var spec19 = finishM('m19_adc_irq_sw_led', {
            irqNum: irqNum,
            adcChannel: adcCh19 !== null ? adcCh19 : 0,
            hiBit: hiBit19,
            loBit: loBit19,
            actions: actions19
          });
          spec19.slots = slots19;
          return spec19;
        }
      }
    }

    return null;
  }

  function extractSynthesisSpec(seg, text, found) {
    var mockSimSpec = extractMockSimSpec(seg, text, found);
    if (mockSimSpec) return mockSimSpec;
    var multiSpec = extractMultiPipelineSpec(seg, text, found);
    if (multiSpec) return multiSpec;
    var unitChallengeSpec = extractUnitChallengeSpec(seg, text, found);
    if (unitChallengeSpec) return unitChallengeSpec;
    var dualAbcSpec = extractDualFamilyABCSpec(seg, text, found);
    if (dualAbcSpec) return dualAbcSpec;
    var dualDefSpec = extractDualFamilyDEFSpec(seg, text, found);
    if (dualDefSpec) return dualDefSpec;
    var swSramSpec = extractSwSramModeSpec(seg, text, found);
    if (swSramSpec) return swSramSpec;
    var swIrqSramSpec = extractSwIrqSramSpec(seg, text, found);
    if (swIrqSramSpec) return swIrqSramSpec;
    var swDacSpec = extractSwDacLevelSpec(seg, text, found);
    if (swDacSpec) return swDacSpec;
    var swUartSpec = extractSwUartTxSpec(seg, text, found);
    if (swUartSpec) return swUartSpec;
    var swPitSpec = extractSwPitFreqSpec(seg, text, found);
    if (swPitSpec) return swPitSpec;
    var swLedSpec = extractSwLedModeSpec(seg, text, found);
    if (swLedSpec) return swLedSpec;
    var swLedFlowSpec = extractSwLedFlowSpec(seg, text, found);
    if (swLedFlowSpec) return swLedFlowSpec;
    var irqLedFlowSpec = extractIrqLedFlowSpec(seg, text, found);
    if (irqLedFlowSpec) return irqLedFlowSpec;
    var pitDacCycleSpec = extractPitDacCycleSpec(seg, text, found);
    if (pitDacCycleSpec) return pitDacCycleSpec;
    var irqPitPeriodSpec = extractIrqPitPeriodSpec(seg, text, found);
    if (irqPitPeriodSpec) return irqPitPeriodSpec;

    var coreNorm = requirementText(seg.coreText || seg.matchText);
    var hasSeg = found.indexOf(6) >= 0;
    var hasLed = found.indexOf(3) >= 0;
    var hasAdc = found.indexOf(4) >= 0;
    var hasKey = found.indexOf(7) >= 0;
    // 合成器 G：矩阵键盘 -> 8 位 LED 联动（单片 8255 81H：PA 扫列、PC 低 4 位读行、PB 控 LED）
    if (hasKey && hasLed && !hasSeg && ![0, 1, 4, 5, 8, 9, 10, 11].some(function (m) { return found.indexOf(m) >= 0; })) {
      var klMode = /流水|跑马|循环移位|(?:左到右|右到左).{0,6}流水/.test(coreNorm) ? 'single_flow' :
        (/强制点亮|保留已经点亮|保持已点亮|锁存点亮/.test(coreNorm) ? 'latch_or' :
        (/二进制|原码/.test(coreNorm) ? 'binary' :
        (/单灯|对应灯|对应.*(?:led|[dl]0|[dl]7)|翻转(?:对应)?|亮灭切换|点亮对应/.test(coreNorm) ? 'onehot' :
        (/累加|求和|相加|总和/.test(coreNorm) ? 'accum' : 'binary'))));
      var klCounter = extractKeyLedCounter(coreNorm);
      var klPrintScreen = /(?:屏幕|控制台)[^，,。；;\n]{0,12}(?:显示|打印|输出)|(?:显示|打印)[^，,。；;\n]{0,10}(?:到|在)\s*(?:屏幕|控制台)/.test(coreNorm);
      var klSpec = { kind: 'key_led_bridge', keyLedMode: klMode, printScreen: klPrintScreen, slots: {} };
      if (klCounter.error) klSpec.error = klCounter.error;
      if (klCounter.actions && (klMode === 'binary' || klMode === 'accum')) {
        klSpec.keyLedMode = 'key_counter';
        klSpec.keyActions = klCounter.actions;
        klSpec.keyInitial = klCounter.initial;
      }
      var clrKeyM = /(?:按\s*)?\b([a-f])\s*(?:键\s*)?(?:清(?:除|零|空)?(?:所有|全部)?(?:灯|led)|全灭)/i.exec(coreNorm);
      if (clrKeyM) klSpec.clearKey = parseInt(clrKeyM[1], 16);
      var klSlot = chipSlot(text, '8255|并行口|键盘', null);
      if (klSlot !== null) {
        if (klSlot < 0 || klSlot > 3 || klSlot % 1 !== 0) klSpec.error = '8255 的片选 IOY' + klSlot + ' 无效，请使用 IOY0–IOY3。';
        else klSpec.slots['8255'] = klSlot;
      }
      klSpec.gaps = synthesisGaps(klSpec, seg.coreText || seg.matchText).concat(klCounter.warnings || []);
      if (klCounter.actions && klSpec.keyLedMode !== 'key_counter') {
        klSpec.gaps.push('当前程序尚未把独立按键计数与指定灯效合并。');
      }
      if (klSpec.keyLedMode === 'binary' && /\b[0-9a-f]\s*(?:键\s*)?(?:清零|归零|暂停|继续|全灭)/.test(coreNorm)) {
        klSpec.gaps.push('当前模板把键值直接送到 LED，题面指定按键的清零或状态控制需另写。');
      }
      return klSpec;
    }

    var otherMajor = [5, 7, 8, 9, 10].some(function (module) { return found.indexOf(module) >= 0; });
    if (!hasSeg || otherMajor) return null;

    var spec;
    var timing = found.indexOf(0) >= 0;
    var pulse = found.indexOf(11) >= 0;
    var dual = (/kk1/.test(text) && /kk2/.test(text)) || (/mir6/.test(text) && /mir7/.test(text)) || /双脉冲|双中断/.test(text);
    var counter = /计数|加一|加\s*\d|减一|减\s*\d|自增|自减|递增|递减|00h.{0,14}ffh/.test(text) &&
      !/移位|右移|左移|移动|往返|乒乓|折返|滚动|倒计时|秒表|电子钟|交通灯|流水灯/.test(text);
    var period = secondsIn(text);
    if (!hasAdc && counter && (hasLed || timing || (!dual && pulse))) {
      spec = counterValues(coreNorm);
      spec.kind = 'sync_counter';
      spec.withLed = hasLed;
      if (/六位.{0,8}(?:一起|同时|同步)|(?:000000|111111|999999)/.test(coreNorm)) {
        spec.allSixSync = true;
        spec.radix = 10;
        spec.low = 0;
        spec.modVal = 10;
        spec.initVal = 0;
        spec.step = 1;
      }
      spec.trigger = /软件延时/.test(text) && !/8254/.test(text) ? 'soft' :
        timing ? 'pit' : dual ? 'kk1_kk2' : pulse ? 'kk1' : 'pit';
      spec.countKey = !dual && /kk2/.test(text) ? 'KK2' : 'KK1';
      if (spec.trigger === 'kk1' && /\b(?:mir6|irq6|ir6)\b/.test(coreNorm) && !/\b(?:mir7|irq7|ir7)\b/.test(coreNorm)) {
        spec.irqLine = 'MIR6';
      }
      spec.periodSec = period === null ? 1 : period;
      var periods = [];
      text.split(/[,，;；。\n]/).forEach(function (part) {
        var value = secondsIn(part);
        if (value !== null && periods.indexOf(value) < 0) periods.push(value);
      });
      if (spec.trigger === 'pit' && periods.length > 1 && !/(?:周期|间隔)\s*改为/.test(text)) {
        spec.error = '题面给出了多个计数周期（' + periods.join('、') + ' 秒）。请写明当前周期或分开描述各阶段。';
      }
      var pause = /按(?:下)?\s*(kk[12])\s*\+?\s*(?:键\s*)?(?:时\s*)?暂停[^。；;\n]{0,16}(?:再按|再次按)[^。；;\n]{0,12}(?:继续|恢复)/.exec(coreNorm);
      var pauseConflictMir7 = pause && new RegExp(pause[1] + '[^，,。；;\\n]{0,12}(?:mir7|irq7)', 'i').test(coreNorm);
      var pitConflictMir6 = /(?:8254|out0|定时)[^，,。；;\n]{0,14}(?:mir6|irq6)/i.test(coreNorm);
      if (spec.trigger === 'pit' && pause && !/长按|按住|松开/.test(coreNorm) && !pauseConflictMir7 && !pitConflictMir6) {
        spec.pauseKey = pause[1].toUpperCase();
      }
      if (spec.step % 1 !== 0 || spec.step < 1 || spec.step > 255) {
        spec.error = '计数步长须为 1–255 的整数，请核对每次加减的数量。';
      } else if (spec.low % 1 !== 0 || spec.low < 0 || spec.low >= spec.modVal || spec.modVal % 1 !== 0 ||
          spec.initVal < spec.low || spec.initVal >= spec.modVal || spec.initVal % 1 !== 0 ||
          spec.modVal > (spec.radix === 10 ? 100 : 256)) {
        spec.error = '指定的初值或计数范围超出可表示范围，请核对初值和回绕上限。';
      } else if (spec.trigger === 'pit') {
        var ticks = Math.round(18432 * spec.periodSec);
        if (!(ticks >= 2 && ticks <= 65535 * 65536)) spec.error = '指定周期超出 18.432 kHz 定时与 16 位软件分频可表示的范围。';
      }
    } else if (hasAdc && hasLed && !/倒计时|秒表|电子钟/.test(text)) {
      var segMode = (/电压|x\.xx|伏/.test(coreNorm) && !/原始十六进制|两位十六进制|16\s*进制/.test(coreNorm)) ? 'volt' : 'hex2';
      var ledMode = /光柱|电平条|灯条|进度条|连续(?:点)?亮|九档/.test(coreNorm) ? 'bar' :
        (/报警|告警|超限|越限|超过.{0,8}(?:亮|灯)|低于.{0,8}(?:亮|灯)/.test(coreNorm) ? 'alarm' : 'raw');
      var adcThrVal = 0x99;
      var adcBelow = false;
      if (ledMode === 'alarm') {
        var lowM = lowAlarmRequest.exec(coreNorm);
        var hexTM = /(?:阈值|超过|大于|高于|低于|小于|>=|≥)\s*0?([0-9a-f]{2})h\b/i.exec(coreNorm);
        if (hexTM) adcThrVal = parseInt(hexTM[1], 16);
        else {
          var vT = voltIn(coreNorm);
          if (vT !== null && vT >= 0.1 && vT <= 5.0) adcThrVal = Math.max(1, Math.min(254, Math.round((vT * 255) / 5)));
        }
        if (lowM) adcBelow = true;
      }
      spec = {
        kind: 'adc_seg_led',
        adcChannel: adcChannelIn(coreNorm),
        segMode: segMode,
        ledMode: ledMode,
        alarmThr: adcThrVal,
        alarmBelow: adcBelow
      };
      if (spec.adcChannel !== null && (spec.adcChannel < 0 || spec.adcChannel > 7 || spec.adcChannel % 1 !== 0)) {
        spec.error = 'ADC0809 的采样通道必须是 IN0–IN7，请核对通道号。';
      }
    } else {
      return null;
    }

    spec.segAlign = detectSegAlign(coreNorm);
    spec.slots = {};
    var hardwareSlots = [['8255', '8255|并行口|数码管']];
    if (spec.kind === 'adc_seg_led') hardwareSlots.push(['ADC0809', 'adc0809|adc|模数']);
    else if (spec.trigger === 'pit') hardwareSlots.push(['8254', '8254|定时|计数器']);
    hardwareSlots.forEach(function (entry) {
      var slot = chipSlot(text, entry[1], null);
      if (slot === null) return;
      if (slot < 0 || slot > 3 || slot % 1 !== 0) {
        if (!spec.error) spec.error = entry[0] + ' 的片选 IOY' + slot + ' 无效，请使用 IOY0–IOY3。';
      } else if (entry[0] !== '8255' && spec.slots['8255'] === slot) {
        if (!spec.error) spec.error = '8255 与 ' + entry[0] + ' 都指定了 IOY' + slot + '，请分配不同片选。';
      } else {
        spec.slots[entry[0]] = slot;
      }
    });
    spec.gaps = synthesisGaps(spec, seg.coreText || seg.matchText);
    return spec;
  }

  function switchExamples(seg) {
    var byte = '(0x[0-9a-f]+|[0-9a-f]+h|[01]+b|[01]{8})';
    var re = new RegExp('(?:输入|开关值?|拨码值)\\s*(?:为|=|:)?\\s*' + byte +
      '\\s*(?:时|则)?\\s*[,，]?\\s*(?:→|->)?\\s*(?:输出|灯码|led)\\s*(?:为|=|:)?\\s*' + byte + '(?![a-z0-9])', 'gi');
    var text = normalized([seg.coreText].concat(seg.acceptance).join('\n'));
    var examples = [], match;
    function value(token) { return /^(?:[01]+b|[01]{8})$/.test(token) ? parseInt(token, 2) : parseInt(token, 16); }
    while ((match = re.exec(text))) {
      var input = value(match[1]), output = value(match[2]);
      examples.push({ input: input, output: output });
    }
    // 表头注明两列方向时也接受紧凑写法，如“输入→输出：01H→80H，12H→48H”。
    var sampleCue = /(?:输入|开关值?)\s*(?:→|->)\s*(?:输出|灯码)\s*:|(?:例如|比如|样例(?:为)?|示例(?:为)?|验收(?:样例)?)\s*:?\s*|[:：]/g;
    var pair = new RegExp('^\\s*' + byte + '\\s*(?:→|->|⇒)\\s*' + byte + '\\s*$');
    text.replace(sampleCue, '\n').split(/[,，、。；;\n]/).forEach(function (entry) {
      var row = pair.exec(entry);
      if (row) examples.push({ input: value(row[1]), output: value(row[2]) });
    });
    return examples;
  }

  function inferSwitchOperation(examples, operations, explicit) {
    var engine = window.tdxEngine;
    if (examples.some(function (pair) { return pair.input > 255 || pair.output > 255; })) {
      return { error: '开关输入和 LED 灯码均为八位，样例值必须在 00H–FFH 以内。' };
    }
    function fits(ops) {
      return examples.every(function (pair) { return engine.switchOutput(pair.input, ops) === pair.output; });
    }
    if (explicit) return fits(operations) ? {} : { error: '题面写出的开关变换与输入输出样例冲突，请核对运算顺序和灯码。' };

    // 穷举实验中常见的单步字节变换。排除恒等、取反的重复表示。
    var choices = [[], [{ kind: 'not' }], [{ kind: 'swap' }], [{ kind: 'reverse' }]];
    for (var mask = 0; mask < 256; mask += 1) {
      if (mask !== 255) choices.push([{ kind: 'and', value: mask }]);
      if (mask !== 0) choices.push([{ kind: 'or', value: mask }]);
      if (mask !== 0 && mask !== 255) choices.push([{ kind: 'xor', value: mask }]);
    }
    var observed = Object.create(null);
    for (var i = 0; i < examples.length; i += 1) {
      var pair = examples[i];
      if (observed[pair.input] !== undefined && observed[pair.input] !== pair.output) {
        return { error: '同一开关输入给出了不同灯码，请核对样例或补充状态条件。' };
      }
      observed[pair.input] = pair.output;
    }
    var possible = choices.filter(fits);
    if (!possible.length) return { error: '没有已支持的单步字节变换能解释全部样例，请核对灯码，或补充多步运算及其顺序。' };
    var distinctInputs = examples.some(function (p) { return p.input !== examples[0].input; });
    if (possible.length === 1 && distinctInputs) {
      return { operations: possible[0], note: '在原样、取反、位序颠倒、半字节交换和常量与或异或中，仅此规则符合全部样例。请用另一组开关值验证。' };
    }
    // 选一个能产生最多不同预测的输入；若候选同时包含原样与位序颠倒，优先保证能区分二者（非位回文），避免像 7EH 那样无法区分原样与位序颠倒。
    var hasIdentity = possible.some(function (ops) { return ops.length === 0; });
    var hasReverse = possible.some(function (ops) { return ops.length === 1 && ops[0].kind === 'reverse'; });
    var best = 0, bestCount = -1, bestSepRev = false, bestAsym = false;
    for (var input = 0; input < 256; input += 1) {
      if (observed[input] !== undefined) continue;
      var outputs = {};
      possible.forEach(function (ops) { outputs[engine.switchOutput(input, ops)] = true; });
      var count = Object.keys(outputs).length;
      var rev = engine.switchOutput(input, [{ kind: 'reverse' }]);
      var sepRev = (hasIdentity && hasReverse) ? (rev !== input) : true;
      var asym = (rev !== input) && (((input << 4 | input >> 4) & 255) !== input);
      var better = false;
      if (hasIdentity && hasReverse && sepRev !== bestSepRev) {
        better = sepRev && count >= 2;
      } else if (count > bestCount || (count === bestCount && asym && !bestAsym)) {
        better = true;
      }
      if (better) {
        best = input;
        bestCount = count;
        bestSepRev = sepRev;
        bestAsym = asym;
      }
    }
    return { error: '现有样例不足以确定开关变换，请再给出输入 ' + engine.formatAsmHex(best, 2) + ' 时的输出灯码。' };
  }

  var forbiddenInversion = '(?:不要|禁止|不得|不许|不应|不允许|不能|无需|不用|不必|不再|不)\\s*' +
    '(?:(?:把|将|对)\\s*[^，,。；;\\n]{1,16}?\\s*)?(?:进行|执行)?\\s*(?:逐位|按位)?\\s*(?:取反|反相)';

  function switchMutationSpec(id, coreNorm, text, seg) {
    var sampleNote;
    var bitOp = { operations: [] };
    var hasBitOp = false;
    var forbidsInversion = new RegExp(forbiddenInversion).test(coreNorm);
    var active = coreNorm.replace(new RegExp(forbiddenInversion, 'g'), ' ')
      .replace(/(?:不要|禁止|无需|不用|不再|不)(?:进行|执行)?\s*(?:按位)?(?:异或|与|或)\s*(?:0x[0-9a-f]+|[0-9a-f]+h|[01]+b|\d+)/g, ' ')
      .replace(/(?:不要|无需|不用|禁止|不必|不再|不)\s*(?:进行|执行)?\s*(?:按位)?(?:取反|反相|交换高低四位)/g, ' ');
    // 条件分支的两条路径不能展平为同一串指令。保留母题并在结果中指出缺口。
    var conditional = active.replace(/(?:当|若|如果)[^，,。；;\n]*(?:全\s*[01]|全部关闭)[^，,。；;\n]*(?:退出|返回dos)/g, '');
    if (/(?:如果|若|否则|当[^。；;\n]{0,30}时|k[0-7]\s*(?:=|为)\s*[01])/.test(conditional) &&
        /按位|取反|反相|交换|对调|只保留|异或/.test(conditional)) {
      return { warning: '题面要求按条件变换开关数据，当前模板未实现该分支，请核对条件成立和不成立时的两个输出。' };
    }
    var rules = [
      ['swap', /(?:高[四4]位|高半字节).{0,8}(?:低[四4]位|低半字节).{0,8}(?:交换|互换|对调)|(?:交换|互换|对调).{0,8}(?:高[四4]位|高半字节|高低[四4]位|高低半字节)|高低(?:[四4]位|半字节).{0,4}(?:交换|互换|对调)/],
      ['not', /取反|反相(?:输出|显示|点亮|控灯)|反码|开关.{0,4}相反|拨上.{0,6}灭.{0,8}拨下.{0,6}亮|打开.{0,6}灭.{0,8}关闭.{0,6}亮|(?:led|灯)[^，,。；;\n]{0,6}低电平(?:有效|点亮|亮)|低电平(?:有效|点亮)(?:led|灯)/],
      ['reverse', /(?:按位|高低位|位序|顺序).{0,6}(?:颠倒|倒序|逆序|反序)|k0.{0,6}d7[\s\S]{0,16}k7.{0,6}d0/],
      ['and', /只(?:保留|点亮|亮|显示|输出)(?:开关的)?\s*(?:低[四4]位|低半字节|d0.{0,3}d3)/, 15],
      ['and', /只(?:保留|点亮|亮|显示|输出)(?:开关的)?\s*(?:高[四4]位|高半字节|d4.{0,3}d7)/, 240],
      ['and', /只(?:保留|点亮|亮|显示|输出)(?:开关的)?\s*(?:高[三3]位|d5.{0,3}d7)/, 224],
      ['and', /只(?:保留|点亮|亮|显示|输出)(?:开关的)?\s*(?:低[三3]位|d0.{0,3}d2)/, 7],
      ['and', /只(?:保留|点亮|亮)\s*偶数位/, 85],
      ['and', /只(?:保留|点亮|亮)\s*奇数位/, 170]
    ];
    rules.forEach(function (rule) {
      var matched = rule[1].exec(active);
      if (matched) bitOp.operations.push({ at: matched.index, kind: rule[0], value: rule[2] });
    });
    var bitIndex = '(?:第\\s*)?(?:\\d+|[零一二两三四五六七八九十]+)';
    var flipClause = new RegExp('(?:翻转|反转|切换)\\s*(第\\s*' + bitIndex +
      '(?:\\s*位?\\s*(?:、|和|及|与|,)\\s*' + bitIndex + ')*\\s*位)').exec(active);
    if (flipClause && /(?:不(?:要|用|需|许|得)?|禁止)\s*$/.test(active.slice(0, flipClause.index))) {
      return { warning: '题面禁止翻转指定开关位，请核对其余操作是否与当前模板一致。' };
    }
    if (flipClause) {
      var positions = flipClause[1].match(/\d+|[零一二两三四五六七八九十]+/g) || [];
      var toggleMask = 0;
      if (positions.some(function (token) {
        var bit = /^\d+$/.test(token) ? Number(token) : Number(numberText(token));
        if (bit < 0 || bit > 7) return true;
        toggleMask |= 1 << bit;
        return false;
      }) || !toggleMask) return { error: '八位开关的位编号应在 0–7，请核对要翻转的位。' };
      bitOp.operations.push({ at: flipClause.index, kind: 'xor', value: toggleMask });
    }
    var cnRot = { '一': 1, '二': 2, '两': 2, '三': 3, '四': 4, '五': 5, '六': 6, '七': 7 };
    var rotM = /循环(左|右)移\s*([1-7一二两三四五六七])\s*位/.exec(active);
    if (rotM) {
      var rotCnt = cnRot[rotM[2]] || Number(rotM[2]);
      bitOp.operations.push({ at: rotM.index, kind: rotM[1] === '左' ? 'rol' : 'ror', value: rotCnt });
    }
    var shiftM = /逻辑\s*(左|右)移\s*([1-7一二两三四五六七])\s*位/.exec(active);
    if (shiftM) {
      bitOp.operations.push({
        at: shiftM.index, kind: shiftM[1] === '左' ? 'shl' : 'shr',
        value: cnRot[shiftM[2]] || Number(shiftM[2])
      });
    }
    var parityM = /奇偶(?:检查|校验|判断)/.exec(active);
    if (parityM && !bitOp.operations.length) {
      var oddBitM = /奇(?:数)?[^，,。；;\n]{0,8}亮\s*d([0-7])\b/.exec(active);
      var evenBitM = /(?:否则|偶(?:数)?)[^，,。；;\n]{0,8}亮\s*d([0-7])\b/.exec(active);
      if (oddBitM && evenBitM) {
        bitOp.operations.push({
          at: parityM.index,
          kind: 'parity',
          oddMask: 1 << Number(oddBitM[1]),
          evenMask: 1 << Number(evenBitM[1])
        });
      }
    }
    if (/置\s*1\s*的位数|1\s*的个数/.test(active) && /二进制|d3.{0,3}d0|低四位/.test(active) && !parityM && !bitOp.operations.length) {
      bitOp.operations.push({ at: active.search(/置\s*1\s*的位数|1\s*的个数/), kind: 'popcount' });
    }
    var literal = '(0x[0-9a-f]+|[0-9a-f]+h|[01]+b|[+\\-]?\\d+(?:\\.\\d+)?)(?![a-z0-9.])';
    var operator = '(按位与|按位或|按位异或|异或|置位|and|xor|or)';
    var byteOp = new RegExp('(?:与|和|同)\\s*' + literal + '\\s*(?:进行|做|作)?\\s*' + operator +
      '|' + operator + '\\s*' + literal, 'gi');
    var opNames = { '按位与': 'and', '按位或': 'or', '置位': 'or', '按位异或': 'xor', '异或': 'xor', and: 'and', or: 'or', xor: 'xor' };
    var matched;
    while ((matched = byteOp.exec(active))) {
      var token = matched[1] || matched[4];
      var val = /h$/.test(token) ? parseInt(token, 16) : /^0x/.test(token) ? Number(token) :
        /b$/.test(token) ? parseInt(token, 2) : Number(token);
      if (val < 0 || val > 255 || val % 1 !== 0) return { error: '开关的位运算常量须为 00H–FFH，请核对 ' + token + '。' };
      bitOp.operations.push({ at: matched.index, kind: opNames[matched[2] || matched[3]], value: val });
    }
    bitOp.operations.sort(function (a, b) { return a.at - b.at; });
    if (forbidsInversion && bitOp.operations.some(function (op) { return op.kind === 'not'; })) {
      return { error: '题面同时要求和禁止开关数据取反，请核对这两处要求。' };
    }
    hasBitOp = bitOp.operations.length > 0;
    var combinedExit = /(?:只有|仅当|当|同时满足)\s*(?:同时满足\s*)?(k[0-7]\s*(?:=|为)\s*[01](?:\s*(?:且|并且|和|与)\s*k[0-7]\s*(?:=|为)\s*[01])+)\s*(?:时|才|就|则|立即)*\s*(?:退出|结束程序|返回\s*dos)/.exec(active);
    if (combinedExit) {
      var condition = /k([0-7])\s*(?:=|为)\s*([01])/g;
      var test, mask = 0, value = 0;
      while ((test = condition.exec(combinedExit[1]))) {
        var bitMask = 1 << Number(test[1]);
        var isOn = test[2] === '1';
        if ((mask & bitMask) && Boolean(value & bitMask) !== isOn) {
          return { error: '同一个拨码位在退出条件中同时要求 0 和 1，请核对。' };
        }
        mask |= bitMask;
        if (isOn) value |= bitMask;
      }
      bitOp.exitMask = mask;
      bitOp.exitVal = value;
      hasBitOp = true;
    } else if (/全\s*0.{0,8}(?:退出|返回\s*dos)|全部(?:关闭|拨\s*0).{0,8}(?:退出|返回\s*dos)/.test(text)) {
      bitOp.exitVal = 0x00; hasBitOp = true;
    } else if (id === 'E01B1' && /全\s*1.{0,8}(?:退出|返回\s*dos)|全部拨\s*1.{0,8}(?:退出|返回\s*dos)/.test(text)) {
      bitOp.exitVal = 0xFF; hasBitOp = true;
    }
    var examples = switchExamples(seg);
    if (examples.length && id === 'E01B1' && bitOp.exitVal === undefined) {
      var inference = inferSwitchOperation(examples, bitOp.operations, hasBitOp || /原样|直接送/.test(active));
      if (inference.error) return { error: inference.error, reasonTitle: '请核对输入输出样例' };
      if (inference.operations) {
        if (forbidsInversion && inference.operations.some(function (op) { return op.kind === 'not'; })) {
          return { error: '题面禁止将开关数据取反，但样例要求取反，请核对灯码。', reasonTitle: '请核对输入输出样例' };
        }
        bitOp.operations = inference.operations;
        sampleNote = inference.note;
        hasBitOp = true;
      }
    }
    if (!flipClause && /(?:翻转|反转)\s*第|\b(?:shl|shr)\b|(?:逻辑|算术)\s*[左右]移/.test(active) && !shiftM) {
      return { warning: '当前开关程序未应用这项位翻转或移位要求，请核对位号、方向与补位方式。' };
    }
    if (hasBitOp && id === 'E01O1' && bitOp.exitVal === undefined) bitOp.exitVal = 255;
    return hasBitOp ? { switchBitOp: bitOp, sampleNote: sampleNote } : null;
  }

  function extractPpiPortSwap(coreNorm) {
    var inM = /(?:([abc])\s*口|p([abc])\s*口?)[^，,。；;\n]{0,8}?(?:读(?:取)?|接(?:入)?|连(?:接)?)\s*(?:拨码)?开关|(?:拨码)?开关[^，,。；;\n]{0,8}?(?:接(?:到|入)?|连(?:到)?|经)\s*(?:8255\s*的?\s*)?(?:([abc])\s*口|p([abc])0?)/i.exec(coreNorm);
    var outM = /(?:([abc])\s*口|p([abc])\s*口?)[^，,。；;\n]{0,8}?(?:输出|驱动|控制|控|接)\s*(?:到)?\s*(?:8\s*(?:位|盏|个))?\s*(?:led|灯)|(?:led|灯)[^，,。；;\n]{0,8}?(?:接(?:到|在)?|连(?:到)?|由)\s*(?:8255\s*的?\s*)?(?:([abc])\s*口|p([abc])0?)/i.exec(coreNorm);
    var inP = inM ? (inM[1] || inM[2] || inM[3] || inM[4]).toUpperCase() : null;
    var outP = outM ? (outM[1] || outM[2] || outM[3] || outM[4]).toUpperCase() : null;
    if (inP && outP && inP !== outP && !(inP === 'A' && outP === 'B')) {
      return { inPort: inP, outPort: outP };
    }
    return null;
  }

  function extractSramByteWrite(id, text) {
    var countToken = '([+\\-]?\\d+(?:\\.\\d+)?|' + chineseNumber + ')';
    var qualifier = '(?:(?:相同的?|同样的?|同一个|固定的?|指定的?|连续|递增|递减|8\\s*位)\\s*)*';
    var byteCount = new RegExp('(?:写入|写|填入|填充|存放|存入)\\s*(?:(?:连续|逐字节|依次)\\s*)*' +
      countToken + '\\s*(?:个\\s*)?' + qualifier + '字节', 'g');
    var byteValue = '(0x[0-9a-f]+|[0-9a-f]+h|[+\\-]?\\d+(?:\\.\\d+)?)(?![a-z0-9.])';
    var fixed = new RegExp('(?:固定|相同|同样|同一个)\\s*(?:的\\s*)?(?:8\\s*位\\s*)?' +
      '(?:字节|数据|值)?\\s*(?:为|是|=|:)?\\s*' + byteValue + '|(?:填充为|均为|都为|都写成|统一写入)\\s*' + byteValue).exec(text);
    var seed = new RegExp('(?:内容从|数据从|初值|起始值|第一个字节|首字节)\\s*(?:为|是|=|:)?\\s*' + byteValue).exec(text);
    var range = /\b(0x[0-9a-f]+|[0-9a-f]+h)\s*(?:…+|~|-|到|至)\s*(0x[0-9a-f]+|[0-9a-f]+h)\b/.exec(text);
    if (range && /(?:8000h?\s*:|只写|偏移(?:为|从)?|地址(?:为|从)?)\s*$/.test(text.slice(0, range.index))) {
      range = null;
    }
    var literalList = /(?:字节\s*[:：]?|(?:内容|数据|写入值)\s*(?:依次)?\s*(?:为|是|=|:))\s*((?:(?:0x[0-9a-f]+|[0-9a-f]+h)\s*[、,，]\s*)+(?:0x[0-9a-f]+|[0-9a-f]+h))(?![a-z0-9])/i.exec(text);
    var values = literalList ? literalList[1].split(/\s*[、,，]\s*/).map(parseAsmNumToken) : null;
    var stepMatch = new RegExp('(?:每(?:字节|步|次)\\s*(?:都)?\\s*(?:递)?([加减])|步长\\s*(?:为|是|=|:)?)\\s*' + countToken).exec(text);
    function numeric(token) {
      return /^[+\-\d.]/.test(token) ? Number(token) : Number(numberText(token));
    }
    var defaultOffset = id === 'V02BYTES' ? 0x10 : 0;
    var defaultStart = id === 'V02BYTES' ? 0x20 : 0;
    var requestedOffset = sramWordOffset(text);
    var offset = requestedOffset === null ? defaultOffset : requestedOffset;
    var wantsFixed = Boolean(fixed || /(?:相同|同样|固定)(?:的)?\s*(?:8\s*位\s*)?字节/.test(text));
    if (wantsFixed && !fixed && !seed) return { error: '题目要求每个 SRAM 字节写相同的值，请给出该字节的数值。' };
    var start = fixed ? parseAsmNumToken(fixed[1] || fixed[2]) :
      seed ? parseAsmNumToken(seed[1]) : range ? parseAsmNumToken(range[1]) : values ? values[0] : defaultStart;
    var end = range ? parseAsmNumToken(range[2]) : null;
    var step = stepMatch ? (stepMatch[1] === '减' ? -1 : 1) * numeric(stepMatch[2]) :
      wantsFixed ? 0 : /递减/.test(text) || (end !== null && end < start) ? -1 : 1;
    if (wantsFixed && (step !== 0 || /递[增减]/.test(text))) {
      return { error: '题目同时要求固定字节值和递增或递减，请核对写入规则。' };
    }
    if ((fixed && seed && start !== parseAsmNumToken(seed[1])) ||
        (range && start !== parseAsmNumToken(range[1]))) {
      return { error: 'SRAM 首字节与题面给出的数据范围或填充值冲突。' };
    }
    var count = null, match;
    while ((match = byteCount.exec(text))) {
      var candidate = numeric(match[1]);
      if (count !== null && count !== candidate) return { error: '题面给出了不同的 SRAM 字节数，请核对本次写入长度。' };
      count = candidate;
    }
    if (count === null && values) count = values.length;
    if (count === null && end !== null && step !== 0) count = (end - start) / step + 1;
    if (count === null) count = 16;
    if (count < 1 || count > 256 || count % 1 !== 0 || offset + count > 0x10000) {
      return { error: 'SRAM 写入长度须为 1–256 个整字节，且结束位置不得超出段内 FFFFH。' };
    }
    if (start === null || start < 0 || start > 255 || Math.abs(step) > 255 || step % 1 !== 0) {
      return { error: 'SRAM 数据和步长超出 8 位字节的范围，请核对。' };
    }
    if (end !== null && (end < 0 || end > 255 || ((start + (count - 1) * step) & 255) !== end)) {
      return { error: 'SRAM 写入数量、步长与数据终值不一致，请核对。' };
    }
    var constrainsSequence = Boolean(stepMatch || wantsFixed || range || /递[增减]/.test(text));
    if (values && (values.length !== count || values.some(function (value, index) {
      return value > 255 || (constrainsSequence && value !== ((start + index * step) & 255)) ||
        (seed && index === 0 && value !== start);
    }))) return { error: 'SRAM 字节表与题面指定的写入数量或数据规则不一致，或包含超出 8 位的数值。' };
    var protectedOffset = /\b([0-9a-f]{1,4})h\s*(?:及|和|与)?\s*(?:后续|之后|以后)(?:地址)?[^，,。；;\n]{0,8}(?:保持|不变|不写|不修改)/.exec(text);
    if (protectedOffset && offset + count > parseInt(protectedOffset[1], 16)) {
      return { error: 'SRAM 写入范围会覆盖题面明确要求保持的地址 ' + protectedOffset[1].toUpperCase() + 'H。' };
    }
    if (offset === defaultOffset && start === defaultStart && count === 16 && step === 1 && !values) return null;
    return { offset: offset, count: count, startVal: start, fixed: step === 0, step: step, values: values };
  }

  function sramWordOffset(text) {
    var match = /8000h?\s*:\s*([0-9a-f]+)h?\b/.exec(text);
    return match ? parseInt(match[1], 16) : null;
  }

  function sramWordMode(text) {
    if (/逐字节|按字节(?:方式)?写|8\s*位\s*字节|(?:写(?:入)?|存入|填充)\s*(?:连续\s*)?(?:\d+|[一二两三四五六七八九十])\s*(?:个\s*)?(?:固定\s*)?(?:8\s*位\s*)?字节/.test(text)) return '';
    if (/非规则字|奇(?:数)?地址|奇偏移/.test(text)) return 'odd';
    if (/规则字|偶(?:数)?地址|偶偏移/.test(text)) return 'even';
    if (/(?:按字(?!节)|16\s*位\s*(?:递增)?字|(?:\d+|[一二两三四五六七八九十])\s*个\s*(?:连续\s*)?(?:16\s*位\s*)?(?:递增\s*)?字(?!节))/.test(text)) {
      var offset = sramWordOffset(text);
      return offset !== null && offset % 2 === 1 ? 'odd' : 'even';
    }
    return '';
  }

  function alternateLedPattern(text) {
    var evenBits = /(?:d?0\s*[、,，/]\s*d?2\s*[、,，/]\s*d?4\s*[、,，/]\s*d?6|偶数?(?:位|灯))/.test(text);
    var oddBits = /(?:d?1\s*[、,，/]\s*d?3\s*[、,，/]\s*d?5\s*[、,，/]\s*d?7|奇数(?:位|灯))/.test(text);
    var flip = /交替|轮换|剩下的亮|其余的亮|亮的灭[^。；;\n]{0,16}灭的亮|互换亮灭/.test(text);
    if (/奇偶.{0,8}交替|55h.{0,8}aah/.test(text)) return 'blink_alt';
    if (flip && /隔一个亮一个|隔一亮一/.test(text) && !evenBits && !oddBits) return 'blink_alt';
    if (flip && evenBits) return 'blink_alt';
    if (flip && oddBits) return 'blink_alt_odd';
    return '';
  }

  var keepCurrentWave = /(?:锁(?:定|住)|保持|只(?:输出|重复|循环))[^。；;\n]{0,8}(?:当前|现有|当时|这一种)[^。；;\n]{0,4}波?/;
  var lowAlarmRequest = /(?:低于|小于|低过)\s*(\d+(?:\.\d+)?\s*(?:伏|v\b)|0?[0-9a-f]{2}h\b)\s*(?:时|才|则|就|立即|开始|触发|使|指示灯|led|灯|\s){0,8}(?:报警|亮灯|点亮)/;

  function extractMutationSpec(id, seg, text, found, rawQuestion) {
    var coreNorm = stripNegatedHardware(requirementText((seg && seg.coreText) ? seg.coreText : text));
    var rawNorm = normalized(rawQuestion || '');
    var spec = {};
    var hasAny = false;

    if (id === 'E01B1' || id === 'E01O1') {
      var swRes = switchMutationSpec(id, coreNorm, text, seg);
      var ppiSwap = extractPpiPortSwap(coreNorm);
      if (swRes && swRes.error) return swRes;
      if (swRes && ppiSwap) { swRes.ppiPortSwap = ppiSwap; return swRes; }
      if (ppiSwap) return { ppiPortSwap: ppiSwap };
      return swRes;
    }

    // 2. 开关 / ADC -> 数码管进制与位选位置变形 (C0108HEX / C0408ADC)
    if (id === 'C0108HEX' || id === 'C0408ADC') {
      var onlyHex = id === 'C0108HEX'
        ? ((/十六进制|16\s*进制|hex/.test(coreNorm) && !/十进制|10\s*进制/.test(coreNorm)) || /只显示[^。；;\n]{0,10}(?:十六进制|16\s*进制)|其余四位熄灭|其余灭/.test(coreNorm))
        : (/十六进制|16\s*进制|hex/.test(coreNorm) && (/只在|仅在|只显示|其余四位熄灭|其余灭/.test(coreNorm) || !/x\.xx|电压值|伏特/.test(coreNorm)));
      var onlyDec = id === 'C0108HEX'
        ? ((/十进制|10\s*进制/.test(coreNorm) && !/十六进制|16\s*进制|hex/.test(coreNorm)) || /只显示[^。；;\n]{0,10}(?:十进制|10\s*进制)|其余三位熄灭/.test(coreNorm))
        : (/十进制|10\s*进制/.test(coreNorm) && !/十六进制|16\s*进制|hex/.test(coreNorm) && /0.{0,4}255|原码|不换算电压|左三位(?:全)?灭|右三位/.test(coreNorm));
      if (onlyHex || onlyDec) {
        spec.segFormat = onlyHex ? 'hex2' : 'dec3';
        spec.segAlign = detectSegAlign(coreNorm);
        spec.suppressLeadZero = /(?:不显示|去掉|消隐|熄灭|省略)\s*前导\s*0|高位为\s*0.{0,6}(?:熄灭|消隐|不亮)/.test(coreNorm);
        hasAny = true;
      }
    }

    // 3. 数码管字符串往返/整组/环形移动与软延时切换 (C0808BND / V08GROUP / C368MOV / E08O2 / C0308MOV / E08B2 / V08FIXED)
    if (id === 'C0808BND' || id === 'V08GROUP') {
      var moveStr = extractDisplayLiteral(coreNorm, 5);
      if (moveStr && moveStr !== '123') {
        spec.displayText = moveStr;
        hasAny = true;
      }
      if (id === 'V08GROUP') {
        if (/整体左移|每拍[^，,。；;\n]{0,6}左移|向左移/.test(coreNorm)) {
          spec.moveDir = 'left';
          hasAny = true;
        }
        if (/起始[^，,。；;\n]{0,8}(?:最右|右侧)|从最右(?:侧)?(?:开始|出发)/.test(coreNorm)) {
          spec.startEdge = 'right';
          hasAny = true;
        }
      }
      var negatedTimer = /(?:不用|不需要|无需|不接|不要用?)\s*(?:8254|定时器|计数器)/.test(rawNorm);
      if ((/软件延时/.test(text) && !/8254|定时器/.test(text)) || negatedTimer) {
        spec.softwareTimingOnly = true;
        var sPeriod = secondsIn(text);
        if (sPeriod !== null) spec.periodSec = sPeriod;
        hasAny = true;
      }
    } else if (id === 'C368MOV' || id === 'E08O2' || id === 'C0308MOV') {
      var ringStr = extractDisplayLiteral(coreNorm, 5);
      if (ringStr && ringStr !== '123') {
        spec.displayText = ringStr;
        hasAny = true;
      }
    } else if (id === 'E08B2' || id === 'V08FIXED') {
      var fixedStr = extractDisplayLiteral(coreNorm, 6);
      var defaultFixed = id === 'V08FIXED' ? '654321' : '123456';
      if (fixedStr && fixedStr !== defaultFixed) {
        spec.displayText = fixedStr;
        spec.segAlign = detectSegAlign(coreNorm);
        hasAny = true;
      }
      if (coreNorm.split(/[，,。；;！？\n]+/).some(function (part) { return displayEscClause.test(part.trim()); })) {
        spec.displayEscExit = true;
        hasAny = true;
      }
      var scanOrdM = /扫描顺序[^1-6\n]{0,8}([1-6](?:\s*[、,，]\s*[1-6]){5})/.exec(coreNorm);
      if (scanOrdM) {
        var ordNums = scanOrdM[1].split(/\s*[、,，]\s*/).map(Number);
        var seenOrd = {};
        if (ordNums.length === 6 && ordNums.every(function (n) { if (seenOrd[n]) return false; seenOrd[n] = true; return n >= 1 && n <= 6; })) {
          spec.scanOrder = ordNums;
          hasAny = true;
        }
      }
      var dpBlinkM = /第\s*([1-6])(?:\s*(?:与|和|、|,|，)\s*第?\s*([1-6]))+\s*位的?小数点[^，,。；;\n]{0,8}闪烁/.exec(coreNorm);
      if (dpBlinkM) {
        var dpPosList = [];
        var dpNumRe = /[1-6]/g;
        var dpNm;
        while ((dpNm = dpNumRe.exec(dpBlinkM[0])) !== null) {
          var p1 = Number(dpNm[0]);
          if (dpPosList.indexOf(p1) === -1) dpPosList.push(p1);
        }
        if (dpPosList.length >= 1) {
          spec.blinkDpPositions = dpPosList;
          hasAny = true;
        }
      }
    }

    // 4. DAC 波形增删、重排与初始波形设定 (E05O1 / C0305BI / C0508DSP / C0509WAV / E05B1)
    if (id === 'E05O1' || id === 'C0305BI' || id === 'C0508DSP' || id === 'C0509WAV' || id === 'E05B1') {
      var defWList = id === 'C0509WAV' ? ['saw', 'square', 'triangle', 'sine'] : ['saw', 'square', 'triangle', 'stair'];
      var wSpec = extractWaveSpec(coreNorm, text, defWList);
      if (wSpec) {
        spec.waveList = wSpec.waveList;
        spec.initWaveIdx = wSpec.initWaveIdx;
        hasAny = true;
      }
    }

    // 5. 8254 定时 LED 花样变形 (V06LED2S / E06O1)
    if (id === 'V06LED2S' || id === 'E06O1') {
      var explicitSpecial = /流水灯|跑马灯|(?:循环|依次|逐位|逐盏|轮流)(?:左移|右移)|乒乓|往返|折返|来回|汇聚|扩散|二进制(?:递增|递减|加|减|计数)|逐盏熄灭|全亮.*熄灭|(?:高[四4]位.*低[四4]位|低[四4]位.*高[四4]位).{0,6}交替|0fh.*f0h|(?:交替|整体|全部|同时|轮流).{0,6}(?:翻转|取反|闪烁|亮灭)/.test(coreNorm) && !/累加(?:点)?亮|多点?亮/.test(coreNorm);
      var hasInc = !explicitSpecial && increase.test(coreNorm);
      if (hasInc && /全亮后.{0,8}(?:全灭|清零|熄灭|重新|回到\s*00)|ffh\s*后.{0,8}00h/.test(coreNorm)) {
        spec.ledPattern = 'accum_wrap'; hasAny = true;
      } else if (hasInc && /从\s*[dl]7|从高位/.test(coreNorm)) {
        spec.ledPattern = 'accum_high'; hasAny = true;
      } else if (!hasInc) {
        var alternating = alternateLedPattern(coreNorm);
        var altPairM = /0?([0-9a-f]{2})h\s*(?:和|与|、)\s*0?([0-9a-f]{2})h.{0,10}交替/i.exec(coreNorm);
        var startLedBitM = /从\s*[dl]([0-7])\b\s*开始/.exec(coreNorm);
        if (/乒乓|往返|折返|来回(?:流动|移动|移位|跑)/.test(coreNorm)) { spec.ledPattern = 'pingpong'; hasAny = true; }
        else if (/向中间|两端.*中间|两边.*中间|汇聚|81h.{0,8}42h/.test(coreNorm)) { spec.ledPattern = 'converge'; hasAny = true; }
        else if (/向两端|向两边|中间.*两端|中间.*两边|扩散|18h.{0,8}24h/.test(coreNorm)) { spec.ledPattern = 'expand'; hasAny = true; }
        else if (/(?:高[四4]位.*低[四4]位|低[四4]位.*高[四4]位).{0,6}(?:交替|轮换|闪烁)|0fh.{0,8}f0h|f0h.{0,8}0fh/.test(coreNorm)) { spec.ledPattern = 'nibble_alt'; hasAny = true; }
        else if (/逐盏熄灭|全亮.{0,8}(?:逐[个盏位]?熄灭|逐[个盏位]?灭)/.test(coreNorm)) { spec.ledPattern = 'drain_off'; hasAny = true; }
        else if (/二进制.{0,6}(?:递减|减\s*1|减一|倒数)|ffh.{0,8}00h/.test(coreNorm)) { spec.ledPattern = 'bin_down'; hasAny = true; }
        else if (/二进制.{0,6}(?:递增|加\s*1|加一|计数)|00h.{0,8}ffh/.test(coreNorm)) { spec.ledPattern = 'bin_up'; hasAny = true; }
        else if (alternating) { spec.ledPattern = alternating; hasAny = true; }
        else if (altPairM) {
          spec.ledPattern = 'alt_custom';
          spec.altPair = [parseInt(altPairM[1], 16), parseInt(altPairM[2], 16)];
          hasAny = true;
        }
        else if (/(?:全部|8\s*(?:个|盏)|所有|整体)[^，,。；;\n]{0,14}(?:交替|同时|整体)?(?:闪烁|亮灭|翻转|取反)|全亮.{0,6}全灭|(?:交替|轮流)(?:翻转|取反|闪烁|亮灭)/.test(coreNorm)) { spec.ledPattern = 'blink_all'; hasAny = true; }
        else if (/(?:循环|依次|逐位|逐盏|轮流)?右移|从\s*[dl]7.{0,8}[dl]0|80h\s*→\s*40h/.test(coreNorm)) {
          spec.ledPattern = 'chase_right';
          if (startLedBitM) spec.initLed = 1 << Number(startLedBitM[1]);
          hasAny = true;
        }
        else if (/流水灯|跑马灯|(?:循环|依次|逐位|逐盏|轮流)左移|单灯|每次只亮一盏|依次轮流点亮|01h\s*→\s*02h/.test(coreNorm)) {
          spec.ledPattern = 'chase_left';
          if (startLedBitM) spec.initLed = 1 << Number(startLedBitM[1]);
          hasAny = true;
        }
      }
    }

    // 5b（P1）. 8254 定时流水灯 + 单脉冲 KK1 暂停/继续 (C0306RUN)
    if (id === 'C0306RUN' && /暂停|启停/.test(coreNorm) && !/换向|反向|反转(?:移动)?方向|改方向/.test(coreNorm)) {
      spec.pauseMode = true;
      spec.shiftDir = /右移|从\s*[dl]7.{0,8}[dl]0/.test(coreNorm) ? 'right' : 'left';
      hasAny = true;
    }

    // 6. 单脉冲/计数打印自定义字符 (E03B1/E06B1)、E06B1 计数驱动 LED、8254 方波周期/单级频率 (E06B2)、密码锁自定义密码 (C09LOCK) 与双中断计数范围 (C0308CNT)
    if (id === 'E06B1' && led.test(coreNorm) && !/打印|屏幕|显示\s*['"‘’“”「」]?[a-z]/i.test(coreNorm)) {
      spec.countLedAction = /左移|流水|移位/.test(coreNorm) ? 'chase_left' :
        (/二进制|加\s*1|加一|累加|计数显示/.test(coreNorm) ? 'bin_up' :
        (/(?:全部|8\s*(?:个|盏)|整体).{0,6}(?:翻转|闪烁|亮灭)/.test(coreNorm) ? 'blink_all' :
        (/全亮/.test(coreNorm) ? 'all_on' : 'toggle_d0')));
      var ppiS = chipSlot(text, '8255|并行口', null);
      if (ppiS !== null && ppiS >= 0 && ppiS <= 3 && ppiS % 1 === 0) spec.ledSlot = ppiS;
      hasAny = true;
    } else if ((id === 'E03B1' || id === 'E06B1') && rawQuestion) {
      var rawChSrc = foldWidth(seg && seg.coreText ? seg.coreText : rawQuestion);
      var altChM = id === 'E03B1' ? /在\s*['"‘’“”「」]?([A-Za-z0-9])['"‘’“”「」]?\s*[、,，与和]\s*['"‘’“”「」]?([A-Za-z0-9])['"‘’“”「」]?\s*(?:两个)?[^，,。；;\n]{0,8}交替/.exec(rawChSrc) : null;
      if (altChM && altChM[1] !== altChM[2]) {
        spec.altChars = [altChM[1], altChM[2]];
        hasAny = true;
      } else {
        var chM = /(?:打印|输出|显示)\s*(?:一个)?\s*(?:大写|小写)?(?:字符|字母|符号|星号|井号)?\s*(?:改为|改成|换为|换成)?\s*['"‘’“”「」]?([A-Za-z0-9*#!?@$%])['"‘’“”「」]?(?=$|[\s，,。；;])/.exec(rawChSrc);
        var defaultCh = id === 'E06B1' ? 'M' : '7';
        if (chM && chM[1] !== defaultCh) { spec.printChar = chM[1]; hasAny = true; }
      }
    }
    if (id === 'E03B2' && rawQuestion) {
      var cntVarM = /(?:16\s*位)?变量\s*([A-Za-z][A-Za-z0-9_]{0,10})\s*[、,，和与]\s*([A-Za-z][A-Za-z0-9_]{0,10})/.exec(foldWidth(rawQuestion));
      if (cntVarM) {
        spec.irqCounters = [cntVarM[1].toUpperCase(), cntVarM[2].toUpperCase()];
        hasAny = true;
      }
    }
    if (id === 'V03SHIFT') {
      var kk1Mask = /kk1[^。；;\n]{0,24}(?:高半组|高[四4]位)/.test(coreNorm) ? 0xF0 :
        (/kk1[^。；;\n]{0,24}(?:低半组|低[四4]位)/.test(coreNorm) ? 0x0F : null);
      var kk2Mask = /kk2[^。；;\n]{0,24}(?:低半组|低[四4]位)/.test(coreNorm) ? 0x0F :
        (/kk2[^。；;\n]{0,24}(?:高半组|高[四4]位)/.test(coreNorm) ? 0xF0 : null);
      if (kk1Mask !== null && kk2Mask !== null) {
        var swapIrq = /kk1\+?\s*(?:→|->|接|（|\()?\s*mir7/.test(coreNorm) && /kk2\+?\s*(?:→|->|接|（|\()?\s*mir6/.test(coreNorm);
        spec.irqLedMasks = {
          irq6Mask: swapIrq ? kk2Mask : kk1Mask,
          irq7Mask: swapIrq ? kk1Mask : kk2Mask,
          initMask: /上电灭灯|初始(?:全灭|灭灯|为\s*0)/.test(coreNorm) ? 0x00 : 0x01,
          swapIrq: swapIrq
        };
        hasAny = true;
      }
    }
    if (id === 'C0301CNT') {
      var togBitM = /kk1[^，,。；;\n]{0,16}翻转|翻转[^，,。；;\n]{0,12}d([0-7])\b/.test(coreNorm) ? /d([0-7])\b[^，,。；;\n]{0,8}翻转|翻转[^，,。；;\n]{0,8}d([0-7])\b/.exec(coreNorm) : null;
      if (togBitM && /kk2[^，,。；;\n]{0,16}(?:熄灭|清零|全灭)/.test(coreNorm)) {
        spec.irqLedToggle = { bit: Number(togBitM[1] || togBitM[2]) };
        hasAny = true;
      }
    }
    if (id === 'E05B1') {
      var cnDac = { '一': 1, '二': 2, '两': 2, '三': 3, '四': 4, '五': 5, '六': 6, '七': 7, '八': 8, '九': 9, '十': 10 };
      var tabM = /(?:波?表(?:为|是|=|:)|样点表(?:为|是|=|:))\s*((?:0?[0-9a-f]{2}h\s*[、,，]\s*){2,}0?[0-9a-f]{2}h)/i.exec(coreNorm);
      var rectHiM = /前\s*(\d+|[一二两三四五六七八九十])\s*点[^0-9a-f\n]{0,6}?0?([0-9a-f]{2})h/i.exec(coreNorm);
      var rectLoM = /后\s*(\d+|[一二两三四五六七八九十])\s*点[^0-9a-f\n]{0,6}?0?([0-9a-f]{2})h/i.exec(coreNorm);
      var sqLoM = /低电平(?:码)?\s*(?:为|是|=|:)?\s*0?([0-9a-f]{2})h/i.exec(coreNorm);
      var sqHiM = /高电平(?:码)?\s*(?:为|是|=|:)?\s*0?([0-9a-f]{2})h/i.exec(coreNorm);
      var stairM = /只[^，,。；;\n]{0,6}(?:循环)?(?:输出|产生)[^，,。；;\n]{0,6}阶梯波/.test(coreNorm) ? /(\d+|[一二两三四五六七八九十])\s*个?\s*(?:等时)?(?:台阶|阶)/.exec(coreNorm) : null;
      if (tabM) {
        spec.customDac = {
          kind: 'table',
          values: tabM[1].split(/\s*[、,，]\s*/).map(function (t) { return parseInt(t.replace(/h$/i, ''), 16); })
        };
        hasAny = true;
      } else if (rectHiM && rectLoM) {
        spec.customDac = {
          kind: 'rect_samples',
          highCnt: cnDac[rectHiM[1]] || Number(rectHiM[1]),
          high: parseInt(rectHiM[2], 16),
          lowCnt: cnDac[rectLoM[1]] || Number(rectLoM[1]),
          low: parseInt(rectLoM[2], 16)
        };
        hasAny = true;
      } else if (/方波|矩形波/.test(coreNorm) && sqLoM && sqHiM) {
        spec.customDac = {
          kind: 'square',
          low: parseInt(sqLoM[1], 16),
          high: parseInt(sqHiM[1], 16)
        };
        hasAny = true;
      } else if (/下降锯齿波|递减锯齿波|从\s*0?ffh\s*(?:逐级)?下降/.test(coreNorm) && !/三角波|正弦波|阶梯波|方波|切换/.test(coreNorm)) {
        spec.customDac = { kind: 'saw_down' };
        hasAny = true;
      } else if (stairM) {
        spec.customDac = { kind: 'stair', steps: cnDac[stairM[1]] || Number(stairM[1]) };
        hasAny = true;
      }
    }
    if (id === 'E06B2') {
      var singleFreqM = /(?:输出|产生)\s*(\d+(?:\.\d+)?)\s*(khz|hz)\b/i.exec(coreNorm);
      var isCascade = /两级|级联|串联|out0.{0,6}clk1/.test(coreNorm);
      if (singleFreqM && !isCascade) {
        var fHz = Number(singleFreqM[1]) * (singleFreqM[2].toLowerCase() === 'khz' ? 1000 : 1);
        var clkHz = /18\.432\s*khz/i.test(coreNorm) ? 18432 : 1000000;
        var spCh = /通道\s*1|clk1|out1/.test(coreNorm) && !/通道\s*0|clk0|out0/.test(coreNorm) ? 1 : 0;
        var spMode = /方式\s*2|窄脉冲/.test(coreNorm) ? 2 : 3;
        var fDiv = Math.round(clkHz / fHz);
        if (fHz > 0 && fDiv >= 2 && fDiv <= 65536) {
          spec.singleFreqHz = fHz;
          spec.singleClkHz = clkHz;
          spec.singleCh = spCh;
          spec.singleMode = spMode;
          hasAny = true;
        }
      } else {
        var sqSec = secondsIn(coreNorm);
        if (sqSec !== null && sqSec > 0 && Math.abs(sqSec - 1) > 0.001) {
          spec.squarePeriodSec = sqSec;
          hasAny = true;
        }
      }
    }
    if (id === 'E09B1') {
      if (/只允许.{0,10}0.{0,3}9|仅.{0,6}0.{0,3}9/.test(coreNorm) && /f\s*(?:键)?[^，,。；;\n]{0,8}退出/.test(coreNorm)) {
        spec.keyDispMode = 'dec_only_f_exit';
        hasAny = true;
      } else if (/历史右移|右移显示|新按的键放数码管最左位/.test(coreNorm)) {
        spec.keyDispMode = 'shift_right';
        hasAny = true;
      } else if (/保持显示在数码管最左位|最左位.{0,8}其他五位(?:始终)?灭/.test(coreNorm)) {
        spec.keyDispMode = 'single_left';
        hasAny = true;
      } else if (/最右两位显示.{0,8}十进制|十进制值.{0,10}10.{0,3}15/.test(coreNorm)) {
        spec.keyDispMode = 'key_dec2';
        hasAny = true;
      }
    }
    if (id === 'V09EDIT') {
      var editRule = {};
      var hasEditRule = false;
      var delOldM = /(?:按\s*([a-f])\s*(?:键)?\s*删除最早|([a-f])\s*(?:键)?\s*(?:用来)?删除最早)/i.exec(coreNorm);
      var clrKeyM = /(?:按\s*([a-f])\s*(?:键)?\s*(?:清空|清屏)|([a-f])\s*(?:键)?\s*(?:用来)?(?:清空|清屏))/i.exec(coreNorm);
      var histLenM = /只保存最近\s*([1-5])\s*个|保留最近\s*([1-5])\s*个/.exec(coreNorm);
      var digitRangeM = /([0-9])\s*[~～\-—到至]\s*([0-9])/.exec(coreNorm);
      if (delOldM) {
        editRule.deleteOldestKey = parseInt(delOldM[1] || delOldM[2], 16);
        hasEditRule = true;
      }
      if (clrKeyM) {
        editRule.clearKey = parseInt(clrKeyM[1] || clrKeyM[2], 16);
        hasEditRule = true;
      }
      if (histLenM) {
        editRule.histLen = Number(histLenM[1] || histLenM[2]);
        hasEditRule = true;
      }
      if (digitRangeM) {
        editRule.minDigit = Number(digitRangeM[1]);
        editRule.maxDigit = Number(digitRangeM[2]);
        if (editRule.minDigit > 0 || editRule.maxDigit < 9) hasEditRule = true;
      } else if (/输入数字/.test(coreNorm) && hasEditRule) {
        editRule.minDigit = 0;
        editRule.maxDigit = 9;
      }
      if (hasEditRule) {
        if (editRule.minDigit === undefined) editRule.minDigit = 0;
        if (editRule.maxDigit === undefined) editRule.maxDigit = 9;
        if (editRule.clearKey === undefined) editRule.clearKey = 0x0F;
        spec.editRule = editRule;
        hasAny = true;
      }
    }
    if (id === 'E10B1') {
      var exitKeyM = /改(?:键|为|用)?\s*([a-f])\s*(?:键)?\s*退出/i.exec(coreNorm);
      if (exitKeyM) {
        spec.exitKey = parseInt(exitKeyM[1], 16);
        hasAny = true;
      }
      var fixedTimerM = /固定(?:为)?\s*(\d{2}):?(\d{2})\b/.exec(coreNorm);
      if (fixedTimerM && /不用输入分钟|无需输入/.test(coreNorm)) {
        spec.presetSeconds = Number(fixedTimerM[1]) * 60 + Number(fixedTimerM[2]);
        hasAny = true;
      }
      var minMaxM = /(?:只|仅)允许输入\s*(\d{1,2})\s*[~～\-—到至]\s*(\d{1,2})\s*分钟/.exec(coreNorm);
      if (minMaxM) {
        spec.minMinutes = Number(minMaxM[1]);
        spec.maxMinutes = Number(minMaxM[2]);
        hasAny = true;
      }
      if (/(?:归零|到零)[^，,。；;\n]{0,8}(?:不闪|常亮)|不闪(?:烁)?直接保持/.test(coreNorm)) {
        spec.noFlash = true;
        hasAny = true;
      }
      var adjSecM = /(?:另加|按)?\s*([a-f])\s*(?:键)?[^，,。；;\n]{0,12}剩余秒数\s*(?:增加|加)\s*(\d{1,3})\s*秒/i.exec(coreNorm);
      if (adjSecM) {
        var capM = /上限\s*(\d{2}):(\d{2})/.exec(coreNorm);
        spec.adjustSecs = {
          key: parseInt(adjSecM[1], 16),
          delta: Number(adjSecM[2]),
          maxSecs: capM ? (Number(capM[1]) * 60 + Number(capM[2])) : 3599
        };
        hasAny = true;
      }
    }
    if (id === 'C0609SW') {
      var swStartM = /(?:在|从)\s*(\d{2}):(\d{2})\s*(?:起跑|开始|起步)/.exec(coreNorm);
      var swStopM = /(?:数到|计到|到)\s*(\d{2}):(\d{2})[^，,。；;\n]{0,6}(?:停|保持)/.exec(coreNorm);
      if (swStartM || swStopM) {
        if (swStartM) spec.startSecs = Number(swStartM[1]) * 60 + Number(swStartM[2]);
        if (swStopM) spec.stopSecs = Number(swStopM[1]) * 60 + Number(swStopM[2]);
        hasAny = true;
      }
    }
    if (id === 'C0408ADC' || id === 'C0408ALM') {
      var avgM = /(?:连续)?(?:采样|采集)\s*(\d+)\s*次[^，,。；;\n]{0,10}(?:平均|均值)/.exec(coreNorm);
      if (avgM && Number(avgM[1]) >= 2 && Number(avgM[1]) <= 64) {
        spec.avgSamples = Number(avgM[1]);
        hasAny = true;
      }
    }
    if (id === 'C09LOCK' || id === 'C09PWD2') {
      var pwdM = /(?:密码|口令)[^0-9\n]{0,8}?(\d{4})(?!\d)/.exec(coreNorm);
      if (pwdM && pwdM[1] !== '2427') { spec.password4 = pwdM[1]; hasAny = true; }
    }
    if (id === 'C0308CNT') {
      var modM = /\b00?\s*(?:到|至|~|-|→)\s*(\d{2})\b/.exec(coreNorm);
      if (modM && Number(modM[1]) + 1 !== 100 && Number(modM[1]) >= 1) {
        spec.countMod = Number(modM[1]) + 1; hasAny = true;
      }
    }

    // 7. ADC0809 自定义通道 IN0..IN7 与 V04LEVEL 比较阈值
    if (recipeById[id] && recipeById[id][4].indexOf(4) >= 0) {
      var channel = adcChannelIn(coreNorm);
      if (channel !== null && channel >= 0 && channel <= 7 && channel % 1 === 0) {
        spec.adcChannel = channel; hasAny = true;
      }
      if (id === 'V04LEVEL') {
        var cnV4 = { '一': 1, '二': 2, '两': 2, '三': 3, '四': 4, '五': 5, '六': 6, '七': 7, '八': 8, '九': 9, '十': 10 };
        var avgLedM = /连续\s*(\d+|[一二两三四五六七八九十])\s*(?:点|次)[^，,。；;\n]{0,12}(?:算术平均|平均|均值)/.exec(coreNorm);
        var bandM = /(?:小于|低于)\s*0?([0-9a-f]{2})h[^。；;\n]{0,10}灭[^0-9a-f\n]{0,8}0?[0-9a-f]{2}h\s*[~～\-—到至]\s*0?([0-9a-f]{2})h[^。；;\n]{0,10}亮\s*d([0-7])\b[^。；;\n]{0,16}(?:大于|超过|高于)\s*0?[0-9a-f]{2}h[^。；;\n]{0,10}亮\s*d([0-7])\b/i.exec(coreNorm);
        var streakM = /连续\s*(\d+|[一二两三四五六七八九十])\s*次(?:采样)?(?:严格)?(?:超过|大于|高于)\s*0?([0-9a-f]{2})h[^，,。；;\n]{0,10}亮\s*d([0-7])\b/i.exec(coreNorm);
        if (avgLedM) {
          spec.adcAvgLed = { count: cnV4[avgLedM[1]] || Number(avgLedM[1]) };
          hasAny = true;
        } else if (bandM) {
          spec.adcBands = {
            low: parseInt(bandM[1], 16),
            high: parseInt(bandM[2], 16),
            midMask: 1 << Number(bandM[3]),
            highMask: 1 << Number(bandM[4])
          };
          hasAny = true;
        } else if (streakM) {
          spec.adcStreak = {
            streak: cnV4[streakM[1]] || Number(streakM[1]),
            threshold: parseInt(streakM[2], 16),
            ledMask: 1 << Number(streakM[3])
          };
          hasAny = true;
        } else {
          var lowerAlarm = lowAlarmRequest.exec(coreNorm) || /(?:低于|小于)\s*0?([0-9a-f]{2})h[^，,。；;\n]{0,12}(?:点?亮|报警|输出)/i.exec(coreNorm);
          var hexThrM = /(?:阈值|超过|大于(?:或等于)?|高于|不小于|低于|小于|≥|>=)\s*0?([0-9a-f]{2})h\b/i.exec(coreNorm);
          if (hexThrM) {
            spec.hexThreshold = parseInt(hexThrM[1], 16);
            hasAny = true;
          } else {
            var vThr = lowerAlarm && /伏|v$/.test(lowerAlarm[1]) ? parseFloat(lowerAlarm[1]) : voltIn(coreNorm);
            if (vThr !== null && vThr >= 0.1 && vThr <= 5.0) {
              spec.hexThreshold = Math.max(1, Math.min(254, Math.round((vThr * 255) / 5)));
              hasAny = true;
            }
          }
          if (lowerAlarm && spec.hexThreshold >= 1 && spec.hexThreshold <= 254 &&
              !/迟滞|回差|蜂鸣|低电平(?:点亮|有效)|连续[^，,。；;\n]{0,8}次/.test(coreNorm)) {
            spec.alarmBelow = true;
            var alarmBit = /(?:报警(?:灯|led)?|信号灯|led)\s*(?:接(?:到|至)?|由|用)\s*(?:8255\s*(?:的\s*)?)?pb([0-7])\b|(?:只|仅)?(?:点)?亮\s*d([0-7])\b/.exec(coreNorm);
            if (alarmBit) spec.alarmLedBit = Number(alarmBit[1] || alarmBit[2]);
            hasAny = true;
          }
        }
      }
    }

    // 8. 8251 循环发送字节/字符串/原始字节列 (E07B1)、回环源/目的偏移 (E07B2) 与 SRAM 连续字节参数 (E02O2 / V02BYTES)
    if (id === 'E07B1' || id === 'E07B2') {
      var rawFullFold = foldWidth(rawQuestion || (seg && seg.coreText) || '');
      var rawBytesM = id === 'E07B1' ? /发送[^：:\n]{0,16}(?:原始)?字节[^：:\n]{0,8}[：:]\s*((?:0?[0-9a-f]{2}h\s*[、,，]\s*){2,}0?[0-9a-f]{2}h)/i.exec(rawFullFold) : null;
      var txStrM = id === 'E07B1' ? /发送\s*(?:字符串|文本|消息|串)\s*['"“‘「]?([A-Za-z0-9_!?\-+=.@#]{2,24})['"”’」]?/.exec(rawFullFold) : null;
      if (rawBytesM) {
        spec.txBytes = rawBytesM[1].split(/\s*[、,，]\s*/).map(function (t) { return parseInt(t.replace(/h$/i, ''), 16); });
        hasAny = true;
      } else if (txStrM && !/^(?:0?[0-9a-f]{2}h|[5-8][neo][12]|9600|4800|2400|1200|19200)$/i.test(txStrM[1])) {
        spec.txString = txStrM[1];
        spec.appendCrlf = /换行|回车|crlf/.test(coreNorm);
        hasAny = true;
      } else {
        var txM = /(?:发送|输出)[^0-9a-f\n]{0,6}?0?([0-9a-f]{1,2})h\b/i.exec(coreNorm);
        var txChar = /发送\s*(?:字符|字母)\s*['"“‘「]?([ -~])(?=['"”’」\s，,。；;]|$)/.exec(foldWidth(seg.coreText));
        if (txM || txChar) {
          spec.txByte = txM ? parseInt(txM[1], 16) : txChar[1].charCodeAt(0);
          spec.repeatLoopback = /循环|连续|持续|反复/.test(coreNorm);
          hasAny = true;
        }
      }
      if (id === 'E07B2' && spec.txByte === undefined) {
        var transfer = serialTransferIn(coreNorm);
        if (transfer.serialSrcOff !== null || transfer.serialDstOff !== null ||
            transfer.serialCount !== null || transfer.compare) {
          spec.serialTransfer = transfer;
          hasAny = true;
        }
      }
    }
    if (id === 'E02O2' || id === 'V02BYTES') {
      var byteWrite = extractSramByteWrite(id, coreNorm);
      if (byteWrite) {
        if (byteWrite.error) spec.error = byteWrite.error;
        else spec.sramWrite = byteWrite;
        hasAny = true;
      }
    }

    // 9（P1）. 串口回环字节数 (E07B2 / P07SAFE)、SRAM 字数/记录条数 (E02B1 / E02O1 / C0206TIM / C246LOG)、交通灯绿黄秒数 (C0608TRF)
    if (id === 'P07SAFE') {
      var scM = /(?:回环|收发|自发自收|自收自发|传输|发送|读取)\s*(\d+)\s*(?:个)?字节/.exec(coreNorm);
      var defSc = 8;
      if (scM && Number(scM[1]) >= 1 && Number(scM[1]) <= 256 && Number(scM[1]) !== defSc) {
        spec.serialCount = Number(scM[1]);
        hasAny = true;
      }
    }
    if (id === 'E02B1' || id === 'E02O1') {
      var cnW = { '一': 1, '二': 2, '两': 2, '三': 3, '四': 4, '五': 5, '六': 6, '七': 7, '八': 8, '九': 9, '十': 10 };
      var allOffs = [];
      var offRe = /8000h?\s*:\s*([0-9a-f]{2,4})h?\b/gi;
      var om;
      while ((om = offRe.exec(coreNorm)) !== null) allOffs.push(parseInt(om[1], 16));
      var byteCntM = /(\d+|[一二两三四五六七八九十])\s*(?:个)?\s*(?:源)?字节/.exec(coreNorm);
      var byteCnt = byteCntM ? (cnW[byteCntM[1]] || Number(byteCntM[1])) : 0;
      if (id === 'E02B1' && /逆序|倒序/.test(coreNorm) && /复制|搬运|拷贝/.test(coreNorm) && allOffs.length >= 2 && byteCnt >= 1) {
        spec.sramOp = { kind: 'rev_copy', srcOff: allOffs[0], dstOff: allOffs[1], count: byteCnt,
          desc: '从 8000:' + window.tdxEngine.formatAsmHex(allOffs[0], 4) + ' 逆序复制 ' + byteCnt + ' 字节到 8000:' + window.tdxEngine.formatAsmHex(allOffs[1], 4) };
        hasAny = true;
      } else if (id === 'E02B1' && /异或校验|逐字节异或/.test(coreNorm) && allOffs.length >= 1 && byteCnt >= 1) {
        var xorDstM = /(?:保存到|存入|写到|写入)\s*(?:8000h?\s*:\s*)?([0-9a-f]{3,4})h\b/i.exec(coreNorm);
        if (xorDstM) {
          spec.sramOp = { kind: 'xor_chk', srcOff: allOffs[0], dstOff: parseInt(xorDstM[1], 16), count: byteCnt,
            desc: '计算 ' + byteCnt + ' 字节异或校验并保存到 8000:' + xorDstM[1].toUpperCase() + 'H' };
          hasAny = true;
        }
      } else if (id === 'E02B1' && /重叠/.test(coreNorm) && /搬运|复制|移动/.test(coreNorm) && allOffs.length >= 2 && byteCnt >= 1) {
        spec.sramOp = { kind: 'overlap_move', srcOff: allOffs[0], dstOff: allOffs[1], count: byteCnt,
          desc: '向高地址重叠区间反向安全搬运 ' + byteCnt + ' 字节' };
        hasAny = true;
      } else if (id === 'E02B1' && /回读|核对/.test(coreNorm) && /bad_offset/i.test(coreNorm) && allOffs.length >= 1 && byteCnt >= 1) {
        var fvM = /填(?:充|为|入)?\s*(?:为)?\s*0?([0-9a-f]{2})h\b/i.exec(coreNorm);
        if (fvM) {
          spec.sramOp = { kind: 'fill_verify', srcOff: allOffs[0], count: byteCnt, fillVal: parseInt(fvM[1], 16),
            desc: '填充 ' + fvM[1].toUpperCase() + 'H 并逐字节回读核对（出错偏移记入 BAD_OFFSET）' };
          hasAny = true;
        }
      } else if (id === 'E02B1' && /有符号/.test(coreNorm) && /排序/.test(coreNorm) && allOffs.length >= 1) {
        var swCntM = /(\d+|[一二两三四五六七八九十])\s*(?:个)?\s*(?:小端)?\s*有符号\s*(?:16\s*位)?字/.exec(coreNorm);
        var swCnt = swCntM ? (cnW[swCntM[1]] || Number(swCntM[1])) : 6;
        spec.sramOp = { kind: 'signed_sort', srcOff: allOffs[0], count: swCnt,
          desc: '对 ' + swCnt + ' 个小端有符号 16 位字原地从小到大排序' };
        hasAny = true;
      } else {
        var wcM = /(?:写(?:入)?|存入|填充)\s*(?:连续\s*)?(\d+|[一二两三四五六七八九十])\s*(?:个)?\s*(?:16\s*位\s*)?(?:递增\s*)?(?:非?规则\s*)?(?:16\s*位\s*)?字(?!节)/.exec(coreNorm);
        var wordOffset = sramWordOffset(coreNorm);
        var defaultWordOffset = id === 'E02O1' ? 1 : 0;
        var wordLiteral = '(0x[0-9a-f]+|[0-9a-f]+h)(?![a-z0-9])';
        var wordRange = new RegExp(wordLiteral + '\\s*(?:~|…+|\\.\\.\\.|-|到|至)\\s*' + wordLiteral).exec(coreNorm);
        var wordList = /(?:(?:内容|数据|写入值)\s*(?:依次)?\s*(?:为|是|=|:)\s*|(?:16\s*位\s*)?字\s+)((?:[0-9a-fx]+h?\s*[、,，]\s*)+[0-9a-fx]+h?)/.exec(coreNorm);
        var wordStart = new RegExp('(?:初值|起始值|首字|内容从|数据从)\\s*(?:为|是|=|:)?\\s*' + wordLiteral).exec(coreNorm);
        var wordFixed = new RegExp('(?:固定(?:字|数据|值)?|每(?:个|一)字)\\s*(?:为|是|=|:)?\\s*' + wordLiteral).exec(coreNorm);
        var wordValues = wordList ? wordList[1].split(/\s*[、,，]\s*/).map(parseAsmNumToken) : null;
        var firstWord = wordFixed ? parseAsmNumToken(wordFixed[1]) :
          wordRange ? parseAsmNumToken(wordRange[1]) : wordStart ? parseAsmNumToken(wordStart[1]) : 0;
        var rangeWords = wordRange ? parseAsmNumToken(wordRange[2]) - firstWord + 1 : null;
        var wordCount = wcM ? (cnW[wcM[1]] || Number(wcM[1])) : wordValues ? wordValues.length : rangeWords !== null ? rangeWords : 16;
        var offset = wordOffset === null ? defaultWordOffset : wordOffset;
        var explicitWord = Boolean(wcM || wordValues || /非?规则字|16\s*位\s*(?:递增)?字|按字(?!节)/.test(coreNorm));
        if (wordOffset !== null && explicitWord && (offset % 2 !== defaultWordOffset)) {
          spec.error = 'SRAM 起始地址的奇偶性与指定的按字写入方式不一致，请核对起始偏移。';
          hasAny = true;
        } else if (wordCount < 1 || wordCount > 256 || offset + wordCount * 2 > 0x10000) {
          spec.error = 'SRAM 写入长度须为 1–256 个字，且末字节不得超出段内 FFFFH。';
          hasAny = true;
        } else if ((wordValues && (wordValues.length !== wordCount || wordValues.some(function (value) {
          return value === null || value > 0xFFFF;
        }))) || (rangeWords !== null && wordCount !== rangeWords) || firstWord > 0xFFFF ||
            (!wordValues && !wordFixed && firstWord + wordCount - 1 > 0xFFFF)) {
          spec.error = 'SRAM 写入字数与数据表或范围不一致，或数据超出 0000H–FFFFH。';
          hasAny = true;
        } else if (explicitWord && (offset !== defaultWordOffset || wordCount !== 16 || firstWord !== 0 || wordFixed || wordValues)) {
          spec.sramWords = { offset: offset, count: wordCount, startVal: firstWord,
            fixed: Boolean(wordFixed), values: wordValues };
          hasAny = true;
        }
      }
    }
    if (id === 'C0206TIM' || id === 'C246LOG') {
      var lcM = /(?:连续|记录|采集|写入|满)\s*(\d+)\s*(?:秒|次|点|个|条)/.exec(coreNorm);
      if (lcM && Number(lcM[1]) >= 1 && Number(lcM[1]) <= 255 && Number(lcM[1]) !== 16) {
        spec.logCount = Number(lcM[1]);
        hasAny = true;
      }
    }
    if (id === 'C0608TRF') {
      var gM = /(?:绿灯|通行)[^，,。；;\d\n]{0,6}?(\d+)\s*秒/.exec(coreNorm);
      var yM = /黄灯[^，,。；;\d\n]{0,6}?(\d+)\s*秒/.exec(coreNorm);
      if (gM || yM) {
        var gVal = gM ? Number(gM[1]) : 15;
        var yVal = yM ? Number(yM[1]) : 3;
        if (gVal >= 1 && gVal <= 99 && yVal >= 1 && yVal <= 30 && (gVal !== 15 || yVal !== 3)) {
          spec.trafficSec = { green: gVal, yellow: yVal };
          hasAny = true;
        }
      }
    }

    // 10（P1）. 单路中断线 MIR7 -> MIR6 全自动联动改写（仅限原本只使用 MIR7 且题干明确指定 MIR6/IRQ6 的模板）
    if (/(?:接(?:到|至)?|改接(?:到|至)?|连(?:到|至)?|用|改用|触发)[^，,。；;\n]{0,10}(?:mir6|irq6|ir6)\b|\b(?:mir6|irq6|ir6)\s*(?:中断|触发)/.test(coreNorm) &&
        !/\b(?:mir7|irq7|ir7)\b/.test(coreNorm) && !(/\bkk1\b/.test(coreNorm) && /\bkk2\b/.test(coreNorm))) {
      var irqSrc = window.tdxAsmSources && window.tdxAsmSources[id];
      var irqInf = irqSrc && window.tdxEngine && window.tdxEngine.inspectTemplate(id, irqSrc);
      if (irqInf && irqInf.usesIrq7 && !irqInf.usesIrq6) {
        spec.irqLine = 'MIR6';
        if (/\bkk2\b/.test(coreNorm) && !/\bkk1\b/.test(coreNorm)) spec.irqKey = 'KK2+';
        hasAny = true;
      }
    }

    return hasAny ? spec : null;
  }

  function patchRecipeForMutation(baseRecipe, wirePatch) {
    if (!wirePatch) return baseRecipe;
    var rows = baseRecipe[6].slice();
    var mods = baseRecipe[4].slice();
    if (wirePatch.removeChips && wirePatch.removeChips.length) {
      var remove8254 = wirePatch.removeChips.indexOf('8254') >= 0;
      var remove8259 = wirePatch.removeChips.indexOf('8259') >= 0;
      rows = rows.filter(function (r) {
        if (remove8254 && (r[0] === '8254 定时器' || r[1] === '8254 定时器')) return false;
        if (remove8259 && (r[0] === '系统主 8259' || r[1] === '系统主 8259')) return false;
        return true;
      });
      if (remove8254) mods = mods.filter(function (m) { return m !== 0; });
      if (remove8259) mods = mods.filter(function (m) { return m !== 1; });
    }
    if (wirePatch.adcChannel) {
      rows = rows.map(function (r) {
        if (r[1] === 'ADC0809' && /^IN[0-7]$/.test(r[3])) return [r[0], r[1], r[2], wirePatch.adcChannel];
        if (r[1] === 'ADC0809' && r[3] === 'C / B / A') return [r[0], r[1], wirePatch.adcAddress, r[3]];
        return r;
      });
    }
    if (wirePatch.irqLine === 'MIR6') {
      rows = rows.map(function (r) {
        if (r[1] === '系统主 8259' && r[3] === 'MIR7') return [r[0], r[1], wirePatch.irqKey || r[2], 'MIR6'];
        return r;
      });
    }
    if (wirePatch.swapKkIrq) {
      rows = rows.map(function (r) {
        if (r[2] === 'KK1+' && r[3] === 'MIR6') return [r[0], r[1], 'KK1+', 'MIR7'];
        if (r[2] === 'KK2+' && r[3] === 'MIR7') return [r[0], r[1], 'KK2+', 'MIR6'];
        return r;
      });
    }
    if (wirePatch.ppiSwap) {
      var inPre = 'P' + wirePatch.ppiSwap.inPort;
      var outPre = 'P' + wirePatch.ppiSwap.outPort;
      rows = rows.map(function (r) {
        if (r[0] === '拨码开关' && r[1] === '8255 并行接口') return [r[0], r[1], r[2], inPre + '0…' + inPre + '7'];
        if (r[0] === '8255 并行接口' && r[1] === 'LED 灯组') return [r[0], r[1], outPre + '0…' + outPre + '7', r[3]];
        return r;
      });
    }
    if (typeof wirePatch.addLedSlot === 'number') {
      rows = rows.concat(ledWires('IOY' + wirePatch.addLedSlot));
      if (mods.indexOf(2) < 0) mods.push(2);
      if (mods.indexOf(3) < 0) mods.push(3);
      mods.sort(function (a, b) { return a - b; });
    }
    if (wirePatch.singlePit) {
      var sp = wirePatch.singlePit;
      rows = rows.filter(function (r) {
        return !(r[2] === 'OUT0' && r[3] === 'CLK1') && r[3] !== 'GATE1' && r[2] !== 'OUT1' && r[3] !== 'CLK0';
      });
      rows.push(wire(sp.clkLabel === '18.432 kHz' ? '板载时钟' : '系统时钟', '8254 定时器', sp.clkLabel, sp.clkPin));
      rows.push(wire('8254 定时器', '辅助 ADC', sp.outPin, 'IN0'));
    } else if (wirePatch.singlePitCh0) {
      rows = rows.filter(function (r) {
        return !(r[2] === 'OUT0' && r[3] === 'CLK1') && r[3] !== 'GATE1' && r[2] !== 'OUT1';
      });
      rows.push(wire('8254 定时器', '辅助 ADC', 'OUT0', 'IN0'));
    }
    var cloned = baseRecipe.slice();
    cloned[4] = mods;
    cloned[6] = rows;
    return cloned;
  }

  function reconcileDualIrqSwap(result, text) {
    if (!result || !result.source || !result.wires) return;
    var links = specifiedIrqLinks(text);
    if (!links.length) return;
    var wantKk1Mir7 = links.some(function (l) { return l[0] === 'KK1+' && l[1] === 'MIR7'; });
    var wantKk2Mir6 = links.some(function (l) { return l[0] === 'KK2+' && l[1] === 'MIR6'; });
    if (!wantKk1Mir7 && !wantKk2Mir6) return;
    var hasKk1Mir6 = result.wires.some(function (w) { return w[2] === 'KK1+' && w[3] === 'MIR6'; });
    var hasKk2Mir7 = result.wires.some(function (w) { return w[2] === 'KK2+' && w[3] === 'MIR7'; });
    if (!hasKk1Mir6 || !hasKk2Mir7) return;
    var re6 = /(HANDLE_IRQ6:\s*\n)([\s\S]*?)(\n[ \t]*(?:;[^\n]*\n[ \t]*)?MOV\s+AL,\s*66H\s*\n[ \t]*OUT\s+20H,\s*AL)/i;
    var re7 = /(HANDLE_IRQ7:\s*\n)([\s\S]*?)(\n[ \t]*(?:;[^\n]*\n[ \t]*)?MOV\s+AL,\s*67H\s*\n[ \t]*OUT\s+20H,\s*AL)/i;
    var m6 = re6.exec(result.source);
    var m7 = re7.exec(result.source);
    if (!m6 || !m7) return;
    var body6 = m6[2];
    var body7 = m7[2];
    var swapped = result.source
      .replace(re6, '$1__TDX_SWAP_BODY_6__$3')
      .replace(re7, '$1' + body6.replace(/\$/g, '$$$$') + '$3')
      .replace('__TDX_SWAP_BODY_6__', body7);
    result.source = swapped;
    result.wires = result.wires.map(function (w) {
      if (w[2] === 'KK1+' && w[3] === 'MIR6') return [w[0], w[1], 'KK1+', 'MIR7'];
      if (w[2] === 'KK2+' && w[3] === 'MIR7') return [w[0], w[1], 'KK2+', 'MIR6'];
      return w;
    });
    result.changes = (result.changes || []).concat(['双脉冲中断重排：已按题面将 KK1+ 映射到 MIR7、KK2+ 映射到 MIR6，并同步互换两个 ISR 的响应动作']);
  }

  function buildSynthesizedResult(question, text, found, syn, candidates, seg, spec) {
    var engine = window.tdxEngine;
    var synRecipe = [
      syn.id, syn.title, syn.kindLabel, [], syn.modules,
      syn.scope, syn.rawWires, syn.figures, syn.check
    ];
    var info = engine.inspectTemplate(syn.id, syn.source);
    var wiring = templateWiring(synRecipe, info, syn.source);
    var variantNotes = spec.gaps.slice();
    if (usesAdcIn7(wiring.wires)) variantNotes.unshift(adcIn7Note);
    if (seg && seg.variant && seg.variant.length) {
      seg.variant.forEach(function (v) {
        variantNotes.push('进阶/变形提示：' + v);
      });
    }
    var synResult = {
      question: question,
      synthesized: true,
      mutated: true,
      approximate: false,
      inferred: false,
      recipe: synRecipe,
      candidates: candidates || [],
      bankMatch: null,
      title: syn.title,
      type: syn.kindLabel,
      modules: syn.modules,
      detectedModules: found,
      outside: found.filter(function (module) { return syn.modules.indexOf(module) === -1; }),
      scope: syn.scope,
      baseWires: wiring.wires,
      wires: wiring.wires.slice(),
      figures: wiring.figures.length ? wiring.figures : syn.figures,
      wiringNotes: wiring.notes,
      check: syn.check,
      gaps: variantNotes,
      acceptance: (seg && seg.acceptance) ? seg.acceptance.slice(0, 6) : [],
      stepsHint: (seg && seg.step) ? seg.step.slice(0, 4) : [],
      filename: syn.id + '.ASM',
      baseSource: syn.source,
      source: syn.source,
      templateInfo: info,
      activeOverrides: null,
      activeSlots: null,
      changes: syn.changes || [],
      codeHighlights: syn.highlights || [],
      codeFocus: (syn.highlights && syn.highlights[0]) || '',
      rewriteWarnings: [],
      baodi: recommendedBaodi(syn.modules),
      solverModules: toSolverModules(syn.modules, text)
    };
    if (info && info.hasEditable) {
      var synExt = extractPromptParams(text, info);
      if (Object.keys(synExt.slots).length > 0) {
        var synRw = rewriteForResult(synResult, { slots: synExt.slots, explicitSlots: synExt.explicitSlots });
        if (synRw.ok) {
          var prevChanges = synResult.changes.slice();
          applyResultRewrite(synResult, synRw, { slots: synExt.slots, explicitSlots: synExt.explicitSlots });
          synResult.changes = prevChanges.concat(synRw.changes);
        }
      }
    }
    return synResult;
  }

  function rewriteForResult(result, overrides) {
    var rewritten = window.tdxEngine.rewriteAsm(result.recipe[0], result.baseSource, overrides);
    if (!rewritten.ok) return rewritten;
    var usesAuxAdc = result.baseWires.some(function (row) { return row[1] === '辅助 ADC' && row[3] === 'CS' && row[2] === 'IOY3'; });
    if (usesAuxAdc && Object.keys(rewritten.slots).some(function (key) { return rewritten.slots[key] === 3; })) {
      return { ok: false, error: '示波器辅助电路的 A/D转换单元已占用 IOY3，请为其他芯片选择不同的片选。' };
    }
    return rewritten;
  }

  function applyResultRewrite(result, rewrite, overrides) {
    result.source = rewrite.source;
    result.wires = updateWiresForSlots(result.baseWires, rewrite.slots);
    result.activeOverrides = overrides;
    result.activeSlots = rewrite.slots;
    result.changes = rewrite.changes;
    result.rewriteWarnings = rewrite.warnings;
    result.codeFocus = rewrite.focusLine;
  }

  function buildSmartGaps(id, text, seg, found, outside, gaps, mutatedSpec) {
    var smart = [];
    var pushUnique = function (msg) {
      if (msg && smart.indexOf(msg) === -1) smart.push(msg);
    };
    var variantNorm = normalized((seg && seg.variantText) ? seg.variantText : '');

    // 仅对尚未被自动改写覆盖的附加“第二遍变形/备选实现”给出精确到符号的直达指引
    if (id === 'C0108HEX' && /移到最右两位|最右两位/.test(variantNorm) && (!mutatedSpec || mutatedSpec.segAlign !== 'right')) {
      pushUnique('第二遍变形直达（移到最右两位）：将代码中写缓冲的 DISPLAY_BUF[0]、DISPLAY_BUF[1] 改为 DISPLAY_BUF[4]、DISPLAY_BUF[5]（对应 X5、X6），其余不变。');
    }
    if (id === 'C0808BND' && /软件延时/.test(text) && (!mutatedSpec || !mutatedSpec.softwareTimingOnly)) {
      pushUnique('软件延时版参考：当前代码已配置 8254 硬件节拍；若先做纯软件延时版，可去掉 8254/8259 中断，在主循环每次 CALL REFRESH_DISPLAY 后累加帧计数满约 42 次更新一次 POS_X。');
    }

    var filtered = gaps.filter(function (part) {
      var p = requirementText(part);
      // 已被自动改写引擎真正落入 ASM 源码的需求，不再列为待办缺口
      if (mutatedSpec) {
        if (mutatedSpec.switchBitOp) {
          var operations = mutatedSpec.switchBitOp.operations;
          // 混合句中的额外动作仍须单列核对，不能因识别了一个运算而整句消失。
          if (/暂停|定时|延时|报警|长按|闪烁|存储|写入|串口/.test(p)) return true;
          if (operations.some(function (op) {
            return (op.kind === 'swap' && /交换|互换|对调/.test(p)) ||
              (op.kind === 'not' && /取反|反相|低电平(?:有效|点亮|亮)/.test(p)) ||
              (op.kind === 'reverse' && /颠倒|倒序|逆序|反序/.test(p)) ||
              (/^(?:shl|shr|rol|ror)$/.test(op.kind) && /(?:逻辑|循环)\s*[左右]移/.test(p)) ||
              (op.kind === 'xor' && /(?:翻转|反转)\s*第/.test(p)) ||
              (/^(?:and|or|xor)$/.test(op.kind) && /只(?:保留|点亮|显示|输出)|按位|异或/.test(p));
          })) return false;
          if (mutatedSpec.switchBitOp.exitVal !== undefined && /退出|返回\s*dos/.test(p)) return false;
        }
        if (mutatedSpec.segFormat && (/最左两位|最右两位|中间两位|其余.*熄灭|十六进制|十进制|前导\s*0/.test(p))) return false;
        if (mutatedSpec.displayEscExit && displayEscClause.test(p.trim())) return false;
        if (mutatedSpec.displayText && (p.indexOf(normalized(mutatedSpec.displayText)) >= 0 || /四位|4\s*位|每隔|整体移动|固定|稳定/.test(p)) &&
            !/整体左移|回到最右|第\s*[2-5].{0,4}[2-5]\s*位|内移动|扫描顺序/.test(p)) return false;
        if (mutatedSpec.softwareTimingOnly && /软件延时|每隔/.test(p) && !/整体左移|回到最右/.test(p)) return false;
        if (mutatedSpec.waveList && /删去|删除|去掉|三种|3\s*种|两种|2\s*种|锯齿|方波|三角|阶梯|正弦/.test(p) && !/周期结束|中间跳变|不允许/.test(p)) return false;
        if (mutatedSpec.ledPattern && /流水灯|跑马灯|循环|依次|逐位|轮流|闪烁|交替|全亮|乒乓|往返|折返|来回|汇聚|扩散|二进制|熄灭|高[四4]位|低[四4]位|0fh|f0h|从\s*[dl]7|从高位/.test(p)) return false;
        if (mutatedSpec.pauseMode && /暂停|继续|恢复|启停|kk[12]|单脉冲|左移|右移|流水灯/.test(p)) return false;
        if (mutatedSpec.txString && /发送|字符串|上位机|串口|8251/.test(p)) return false;
        if (mutatedSpec.countLedAction && /kk1|clk0|计数|中断|翻转|点亮|亮灭|led|[dl]0|左移|二进制/.test(p)) return false;
        if (mutatedSpec.singleFreqHz && /1\s*mhz|clk0|方式\s*3|通道\s*0|方波|khz|hz/.test(p)) return false;
        if (mutatedSpec.avgSamples && /采样|采集|平均|均值|电压|数码管/.test(p)) return false;
        if (mutatedSpec.password4 && /密码|口令/.test(p)) return false;
        if (mutatedSpec.countMod && /计数|回绕|00/.test(p)) return false;
        if (mutatedSpec.adcChannel !== undefined && /\bin\s*[0-7]\b|通道/.test(p) && !/收到|无请求|命令|字母|报警|平均|均值|回差|连续/.test(p)) return false;
        if (mutatedSpec.hexThreshold !== undefined && /阈值|超过|大于|高于/.test(p)) return false;
        if (mutatedSpec.alarmBelow && /(?:低于|小于).{0,20}(?:报警|点亮)|(?:达到|超过).{0,20}解除报警/.test(p) &&
            !/延时|串口|蜂鸣|回差/.test(p)) return false;
        if (mutatedSpec.txByte !== undefined && /发送|输出/.test(p)) return false;
        if (mutatedSpec.sramWrite && /8000:|字节|写入/.test(p)) return false;
        if (mutatedSpec.sramWords && /8000\s*:|写入|非规则字/.test(p) &&
            !/中断|按键|开关|校验|读取|显示|串口/.test(p)) return false;
        if (mutatedSpec.ppiPortSwap && /[abc]\s*口|p[abc]/.test(p) && !/暂停|定时|延时|报警|长按|闪烁|存储|串口/.test(p)) return false;
        if (mutatedSpec.irqLine === 'MIR6' && /\b(?:mir6|irq6)\b/.test(p) && !/暂停|继续|kk2|长按/.test(p)) return false;
        if (mutatedSpec.serialCount && /字节|回环|收发/.test(p) && !/统计|超时|校验/.test(p)) return false;
        if (mutatedSpec.sramWordCount && /8000:|规则字|写入/.test(p)) return false;
        if (mutatedSpec.logCount && /sram|8000:|连续|记录/.test(p)) return false;
        if (mutatedSpec.trafficSec && /绿灯|黄灯|通行/.test(p)) return false;
      }
      if (id === 'C0808BND' && smart.length && /软件延时|改用\s*8254|每隔/.test(p)) return false;
      return true;
    });
    return smart.concat(filtered);
  }

  function clauseCoveredByProfile(part, id, currentInfo, source, wires) {
    if ((id === 'E01B1' || id === 'E01O1') &&
        new RegExp(forbiddenInversion).test(requirementText(part)) &&
        !/\bNOT\s+AL\b|\bXOR\s+AL,\s*(?:0?FFH|255)\b/i.test(String(source || '').replace(/;[^\n]*/g, '')) &&
        !/暂停|定时|中断|延时|报警|长按|闪烁|存储|写入|串口|退出/.test(part)) return true;
    var profile = catalogProfileText[id];
    var doc = catalogDocs[id];
    if (!profile || !doc || !currentInfo) return false;
    var p = requirementText(part).trim();
    if (!p) return true;
    // 明确提出增量要求、修改动词、禁止/限制条件或特殊交互时，始终保留供用户核对
    if (/还要|另要求|另外|增加|新增|并要求|额外|附加|变形要求|第二遍|必须|不得|禁止|长按|蓝牙|统计[^，,。；;\n]{0,6}次数|自定义|移到|删去|去掉|改成|调整为|替换为|改用|小数|浮点/.test(p)) {
      return false;
    }
    if (/删除/.test(p) && !/退格/.test(profile)) return false;
    if (/改为/.test(p) && !/0\.5秒|2hz|两倍速|双倍速/.test(p)) return false;
    // 硬件与核心能力硬性护栏：只要子句提到模板不具备的能力，绝不消除缺口
    var guards = [
      [/暂停|继续/, /暂停/],
      [/复位|清零|归零/, /复位|清零|归零/],
      [/报警|告警|超限|过压/, /报警|告警|超限|\bhi\b/],
      [/闪烁/, /闪烁/],
      [/超时/, /超时/],
      [/回差/, /回差/],
      [/平均|滤波/, /平均|均值|滤波/],
      [/峰值|历史最高/, /峰值|最高/],
      [/光柱|电平条|灯条/, /光柱|电平条|连续/],
      [/温度|标度/, /温度|标度/],
      [/抢答/, /抢答/],
      [/乘法|乘积/, /乘/],
      [/求和|总和/, /累加|求和|总和/],
      [/镜像|首尾对调/, /镜像|翻转|对调/],
      [/掩码|遮盖|连错/, /掩码|遮盖|连错|锁定/],
      [/占空比|pwm/, /占空比|pwm/],
      [/计圈|打点/, /计圈|打点|秒数/],
      [/阶数|台阶/, /阶数|台阶/],
      [/倍频|档位/, /倍频|档位|步长/],
      [/校验和|累加和/, /校验和|累加和/],
      [/取反|反相/, /取反|反相/],
      [/交换|对调/, /交换|对调/],
      [/逆序|倒序|颠倒/, /逆序|倒序|颠倒/],
      [/\beoc\b/, /\beoc\b/],
      [/队列|入队|出队|丢弃最新/, /队列|fifo/],
      [/步增|步减|顶点|一轮\s*dac/, /步增|步减|顶点/],
      [/周期结束|中间跳变|不允许.{0,6}跳变/, /周期结束|中间跳变/],
      [/重发|最多接收|不计入|接收计数|等到\s*cr/, /重发|接收计数|0dh/],
      [/判断.{0,6}一致|打印\s*ok/, /打印\s*ok|逐字符判断/],
      [/整体左移|回到最右/, /整体左移|回到最右/],
      [/第\s*[2-5].{0,4}[2-5]\s*位|内移动/, /内移动/],
      [/删除最早|最近\s*[1-5]\s*个|最左两位.{0,4}熄灭|按\s*d\s*清空|e\s*用来清屏/, /删除最早|最近\s*4\s*个/],
      [/起跑|停止保持|数到\s*\d{2}:\d{2}/, /停止保持/],
      [/反向写|逆序写/, /反向写|逆序写/],
      [/收到.{0,8}(?:字母|字符|命令).{0,6}才|无请求时不/, /收到.*才|无请求/],
      [/只选择|发送缓冲|选项编号|固定字节/, /只选择|发送缓冲/],
      [/倒数\s*\d+\s*秒/, /倒数.*秒/]
    ];
    for (var gi = 0; gi < guards.length; gi += 1) {
      if (guards[gi][0].test(p) && !guards[gi][1].test(profile)) return false;
    }
    var memOffRe = /(?:8000|0000)h?\s*:\s*([0-9a-f]{3,4})h\b/gi;
    var memOffM;
    while ((memOffM = memOffRe.exec(p)) !== null) {
      var needOff = memOffM[1].toUpperCase();
      if (needOff !== '0000' && !new RegExp('\\b0?' + needOff + 'H\\b', 'i').test(String(source || ''))) return false;
    }
    if (/退出|返回\s*dos/.test(p) && !/4C00H/i.test(source)) return false;
    if (/sram|8000:/.test(p) && !currentInfo.usesSram) return false;
    if (/mir6|kk2/.test(p) && !currentInfo.usesIrq6) return false;
    if (/kk1/.test(p) && !currentInfo.usesIrq6 && !currentInfo.usesIrq7 && id !== 'E06B1') return false;

    // 标量参数一致性护栏：子句给出的具体数值必须与当前最终源码一致
    var params = currentInfo.params || {};
    var b = baudIn(p);
    if (b !== null && params.baud !== b) return false;
    var fm = frameIn(p);
    if (fm !== null && params.frameMode !== fm) return false;
    var sec = secondsIn(p);
    if (sec !== null && params.pitSec !== null && Math.abs(params.pitSec - sec) > Math.max(0.02, params.pitSec * 0.08)) return false;
    var v = voltIn(p);
    if (v !== null && params.alarmVolt !== null && Math.abs(params.alarmVolt - v) > 0.08) return false;
    var pc = pressCountIn(p);
    if (pc !== null && params.pressCount !== null && params.pressCount !== pc) return false;
    var fl = /闪烁\s*(\d+)\s*次/.exec(p);
    if (fl && params.flashCount !== null && params.flashCount !== Number(fl[1])) return false;
    var ch = adcChannelIn(p);
    if (ch !== null && wires && !wires.some(function (row) { return row[1] === 'ADC0809' && row[3] === 'IN' + ch; })) return false;
    var slotChecks = [
      ['8255', '8255|并行口|数码管'],
      ['8254', '8254|定时|计数器'],
      ['8251', '8251|串口'],
      ['ADC0809', 'adc0809|adc|模数'],
      ['TLC7528', 'tlc7528|dac|数模']
    ];
    var matchedSlotClause = false;
    for (var si = 0; si < slotChecks.length; si += 1) {
      var reqSlot = chipSlot(p, slotChecks[si][1], null);
      if (reqSlot !== null) {
        var chipObj = currentInfo.chipMap && currentInfo.chipMap[slotChecks[si][0]];
        if (!chipObj || chipObj.slot !== reqSlot) return false;
        matchedSlotClause = true;
      }
    }

    // 语义覆盖度校验：通过全部硬件、能力与数值护栏后，核验子句与模板画像的重叠度
    var sem = extractSemanticTokens(p);
    var domainHits = 0;
    sem.domain.forEach(function (term) {
      if (doc[term] || profile.indexOf(term) >= 0 || (matchedSlotClause && /^ioy[0-3]$/.test(term))) domainHits += 1;
    });
    var genHits = 0;
    sem.general.forEach(function (tok) {
      if (doc[tok] || profile.indexOf(tok) >= 0 || (matchedSlotClause && /^ioy[0-3]$/.test(tok))) genHits += 1;
    });
    var domainRatio = sem.domain.length ? (domainHits / sem.domain.length) : 1;
    var genRatio = sem.general.length ? (genHits / sem.general.length) : 1;
    return matchedSlotClause ||
      (sem.domain.length >= 2 && domainRatio >= 0.5) ||
      (sem.domain.length >= 1 && domainHits >= 1 && (genRatio >= 0.2 || genHits >= 1)) ||
      (genHits >= 2 && genRatio >= 0.3) ||
      (genHits >= 1 && p.length <= 12);
  }

  function buildResultForRecipe(question, text, found, recipe, candidates, chosenByUser, seg) {
    var id = recipe[0];
    var engine = window.tdxEngine;
    var baseSource = (window.tdxAsmSources && window.tdxAsmSources[id]) || '';
    var templateInfo = engine ? engine.inspectTemplate(id, baseSource) : null;
    var ranked = (candidates || []).filter(function (candidate) { return candidate.recipe === recipe; })[0];
    var bankMatch = ranked && ranked.bankMatch;
    var isExactBank = Boolean(bankMatch && bankMatch.exact);
    var isDirectIdQuery = /^\s*[a-z][a-z0-9]+(?:\.asm)?\s*$/i.test(String(question || ''));

    // 先准备基础结构，随后依次执行参数重写 (rewriteAsm) 与结构化逻辑手术刀重写 (mutateAsm)
    var wiring = templateWiring(recipe, templateInfo, baseSource);
    var baseWires = wiring.wires;
    var result = {
      question: question,
      synthesized: false,
      mutated: false,
      approximate: Boolean(ranked && !ranked.exact),
      inferred: Boolean(recipe[9]) && !/^C/.test(id),
      recipe: recipe,
      candidates: candidates || [],
      bankMatch: bankMatch || null,
      title: bankMatch ? (bankMatch.record.practice ? bankMatch.record.id + ' · ' : '') + bankMatch.record.title : recipe[1],
      type: recipe[2],
      modules: recipe[4],
      detectedModules: found,
      outside: [],
      scope: recipe[5],
      baseWires: baseWires,
      wires: baseWires.slice(),
      figures: /^C/.test(id) ? wiring.figures : recipe[7],
      wiringNotes: wiring.notes,
      check: recipe[8],
      gaps: [],
      acceptance: (seg && seg.acceptance) ? seg.acceptance.slice(0, 6) : [],
      stepsHint: (seg && seg.step) ? seg.step.slice(0, 4) : [],
      filename: id + '.ASM',
      baseSource: baseSource,
      source: baseSource,
      templateInfo: templateInfo,
      activeOverrides: null,
      changes: [],
      codeHighlights: [],
      rewriteWarnings: [],
      baodi: recommendedBaodi(found.length ? found : recipe[4]),
      solverModules: toSolverModules(found.length ? found : recipe[4], text)
    };

    var paramWarnings = [];
    // 1. 自动提取题目中的片选/周期/波特率/阈值等标量参数并套用
    if (engine && templateInfo && templateInfo.hasEditable && !isExactBank && !isDirectIdQuery) {
      var paramText = text;
      if ((id === 'V06LED2S' || id === 'E06O1') && alternateLedPattern(text) && secondsIn(text) === null) {
        var alternateDelay = /(\d+(?:\.\d+)?)\s*(秒|毫秒)\s*(?:钟)?(?:以后|之后|后)/.exec(text);
        if (alternateDelay) paramText += '\n每隔' + alternateDelay[1] + alternateDelay[2];
      }
      var extracted = extractPromptParams(paramText, templateInfo);
      paramWarnings = extracted.warnings.slice();
      var hasAuto = Object.keys(extracted.slots).length > 0 ||
        extracted.pitSec !== undefined || extracted.baud !== undefined ||
        extracted.frameMode !== undefined || extracted.alarmVolt !== undefined ||
        extracted.hiLimit !== undefined || extracted.loLimit !== undefined ||
        extracted.alarmLimit !== undefined || extracted.highTemp !== undefined ||
        extracted.lowTemp !== undefined || extracted.pressCount !== undefined ||
        extracted.softDiv !== undefined || extracted.flashCount !== undefined ||
        extracted.digits6 !== undefined;
      if (hasAuto) {
        var rw = rewriteForResult(result, extracted);
        if (rw.ok) {
          applyResultRewrite(result, rw, extracted);
          if (rw.focusLine) result.codeHighlights.push(rw.focusLine);
        } else {
          paramWarnings.push(rw.error);
        }
      }
    }

    // 2. 结构化模板手术刀重写（在已改好标量参数的 result.source 基础上自动改造业务逻辑与连线）
    var mutSpec = (!isExactBank && !isDirectIdQuery && engine && engine.mutateAsm) ?
      extractMutationSpec(id, seg, text, found, question) : null;
    var appliedMutation = null;
    if (mutSpec && mutSpec.error) return { modules: found, recipe: null, blockedReason: mutSpec.error, reasonTitle: mutSpec.reasonTitle };
    if (mutSpec) {
      if (mutSpec.warning) paramWarnings.push(mutSpec.warning);
      var mutRes = engine.mutateAsm(id, result.source, mutSpec);
      if (!mutRes.ok) paramWarnings.push(mutRes.error);
      if (mutRes.ok && mutRes.mutated) {
        appliedMutation = mutSpec;
        result.mutated = true;
        result.approximate = false;
        if (mutSpec.ledPattern === 'blink_alt' || mutSpec.ledPattern === 'blink_alt_odd') result.title = '8254 定时 · LED 奇偶位交替';
        else if (mutSpec.ledPattern === 'chase_left') result.title = '8254 定时 · 单灯循环左移流水灯';
        else if (mutSpec.ledPattern === 'chase_right') result.title = '8254 定时 · 单灯循环右移流水灯';
        else if (mutSpec.ledPattern === 'blink_all') result.title = '8254 定时 · LED 整体闪烁';
        else if (mutSpec.ledPattern === 'pingpong') result.title = '8254 定时 · 单灯乒乓往返流水灯';
        else if (mutSpec.ledPattern === 'converge') result.title = '8254 定时 · 双灯向中间汇聚';
        else if (mutSpec.ledPattern === 'expand') result.title = '8254 定时 · 双灯向两边扩散';
        else if (mutSpec.ledPattern === 'nibble_alt') result.title = '8254 定时 · 高低四位 LED 交替闪烁';
        else if (mutSpec.ledPattern === 'bin_up') result.title = '8254 定时 · LED 二进制递增计数';
        else if (mutSpec.ledPattern === 'bin_down') result.title = '8254 定时 · LED 二进制递减计数';
        else if (mutSpec.ledPattern === 'drain_off') result.title = '8254 定时 · LED 全亮逐盏熄灭';
        else if (mutSpec.pauseMode) result.title = '8254 定时流水灯 + KK1 暂停/继续';
        else if (mutSpec.txString) result.title = '8251 串口循环发送字符串 · ' + mutSpec.txString;
        else if (mutSpec.countLedAction) result.title = '8254 单脉冲计数中断驱动 LED';
        else if (mutSpec.singleFreqHz) result.title = '8254 单级 CH0 输出 ' + mutSpec.singleFreqHz + ' Hz 方波';
        else if (mutSpec.avgSamples) result.title = 'ADC ' + mutSpec.avgSamples + ' 次采样均值 · 数码管显示';
        result.source = mutRes.source;
        result.changes = result.changes.concat(mutRes.changes);
        mutRes.highlights.forEach(function (h) {
          if (result.codeHighlights.indexOf(h) === -1) result.codeHighlights.push(h);
        });
        if (!result.codeFocus && mutRes.highlights.length) result.codeFocus = mutRes.highlights[0];
        // 若手术刀改变了硬件拓扑或通道跳线，实时重算完整逐针连线与控制字说明
        var patchedRecipe = patchRecipeForMutation(recipe, mutRes.wirePatch);
        var updatedInfo = engine.inspectTemplate(id, result.source);
        var updatedWiring = templateWiring(patchedRecipe, updatedInfo, result.source);
        result.recipe = patchedRecipe;
        result.modules = patchedRecipe[4];
        result.templateInfo = updatedInfo;
        result.baseWires = updatedWiring.wires;
        result.wires = updateWiresForSlots(updatedWiring.wires, result.activeSlots);
        result.wiringNotes = updatedWiring.notes;
        if (updatedWiring.figures.length) result.figures = updatedWiring.figures;
        if (mutRes.changes.length) {
          result.scope = mutRes.changes.join('；') + '。';
        }
        if (mutSpec.txByte !== undefined) {
          var sentByte = engine.formatAsmHex(mutSpec.txByte, 2);
          result.check = id === 'E07B2' ?
            '短接 TXD 与 RXD，核对收发均为 ' + sentByte + '。退出码 1 为超时，2 为数据不符。' :
            '在示波器上核对 ' + sentByte + ' 的数据位、位宽及帧格式。';
        }
        if (mutRes.check) result.check = mutRes.check;
        if (mutSpec.sampleNote) result.sampleNote = mutSpec.sampleNote;
        if (mutSpec.printChar) {
          result.printChar = mutSpec.printChar;
          if (id === 'E03B1') result.check = '每按一次 KK1，屏幕应输出一个 ' + mutSpec.printChar + '。';
        }
      }
    }

    // 3. 计算剩余真实差异（剔除已被自动改写解决的需求与模板原生已实现的能力复述）
    var currentInfo = (engine && result.source !== baseSource) ? engine.inspectTemplate(id, result.source) : result.templateInfo;
    var gapSource = (seg && seg.gapText) ? seg.gapText : question;
    var rawGaps = clauses(gapSource).filter(function (part) {
      if (!contrastNotes(normalized(part), id)) return false;
      if (!chosenByUser && !(bankMatch && bankMatch.exact && bankMatch.record.practice) && clauseCoveredByProfile(part, id, currentInfo, result.source, result.wires)) {
        return false;
      }
      return true;
    });
    if (templateInfo && templateInfo.params.baud !== null) {
      var serialParams = engine.inspectTemplate(id, result.source).params;
      rawGaps = rawGaps.filter(function (part) {
        return !appliedSerialSettings(requirementText(part).trim(), serialParams);
      });
    }
    if (result.activeOverrides) {
      var applied = result.activeOverrides;
      rawGaps = rawGaps.filter(function (part) {
        var phrase = requirementText(part).trim().replace(/^.*?\b[cevpq][a-z0-9]+(?:\.asm)?\s*(?:的基础上)?\s*,\s*/i, '');
        if (/^归零后闪烁\s*\d+\s*次$/.test(phrase) && applied.flashCount !== undefined) return false;
        if (/^(?:把|将)?(?:波特率|周期|间隔|阈值)\s*(?:改为|改成|设为|为|:|=)?\s*[+\-]?(?:\d*\.)?\d+\s*(?:波特|bps|秒钟?|毫秒|ms|s|伏特?|v)?$/.test(phrase)) {
          if (/波特率/.test(phrase)) return applied.baud !== baudIn(phrase);
          if (/阈值/.test(phrase)) return applied.alarmVolt !== voltIn(phrase);
          return applied.pitSec !== secondsIn(phrase);
        }
        if (applied.slots && Object.keys(applied.slots).length &&
            /^(?:825[145]|adc0809|adc|tlc7528|dac|数码管|并行口|定时器|串口)[^,，。；;\n]{0,12}(?:ioy[0-3]|0?6[048c]0h)\b/i.test(phrase) &&
            !/[，,]/.test(phrase)) return false;
        if (applied.alarmLimit !== undefined && /^(?:满|达到|超过)\s*\d+\s*件[^，,。；;\n]{0,12}(?:报警|hi)\b/i.test(phrase)) return false;
        if (applied.highTemp !== undefined && /^(?:高于|超过)\s*\d+(?:\.\d+)?\s*(?:度|℃)[^，,。；;\n]{0,10}h\b/i.test(phrase)) return false;
        if (applied.lowTemp !== undefined && /^(?:低于|小于)\s*\d+(?:\.\d+)?\s*(?:度|℃)[^，,。；;\n]{0,10}l\b/i.test(phrase)) return false;
        return true;
      });
    }
    var outside = found.filter(function (module) { return result.modules.indexOf(module) === -1; });
    if (mutSpec && mutSpec.softwareTimingOnly) {
      outside = outside.filter(function (m) { return m !== 0 && m !== 1; });
    }
    result.outside = outside;
    var gaps = buildSmartGaps(id, text, seg, found, outside, rawGaps, appliedMutation);
    if (id === 'E07B2' && !isExactBank && !isDirectIdQuery && currentInfo && currentInfo.params.serialCount !== null) {
      gaps = describeSerialTransfer(result, text, currentInfo.params).concat(gaps);
    }
    if (found.indexOf(9) >= 0 && !isExactBank) gaps = serialModeGaps(result, text, currentInfo && currentInfo.params).concat(gaps);
    var requestedChannel = found.indexOf(4) >= 0 ? adcChannelIn(text) : null;
    if (requestedChannel !== null && (requestedChannel < 0 || requestedChannel > 7 || requestedChannel % 1 !== 0)) {
      gaps.push('ADC0809 的采样通道必须是 IN0–IN7，当前模板没有应用该通道。');
    }
    if (wantsLoopback(text) && /8251|串口|txd/.test(text) && !result.wires.some(function (row) {
      return row[2] === 'TXD' && row[3] === 'RXD';
    })) gaps.push('当前代码未实现题目指定的串口回环。');
    paramWarnings.forEach(function (w) { gaps.push('题目参数提醒：' + w); });
    if (outside.length) gaps.push('还需处理 ' + outside.map(moduleName).join('、') + '。');
    if (result.modules.indexOf(5) >= 0 && keepCurrentWave.test(text) && /开关|拨动/.test(text)) {
      gaps.unshift('题目要求拨动开关后保持切换前正在输出的波形。当前模板需增加波形锁定状态，请核对轮播和锁定两种行为。');
    }
    if (id === 'V04LEVEL' && lowAlarmRequest.test(text) && !(appliedMutation && appliedMutation.alarmBelow)) {
      gaps.unshift('当前模板默认达到阈值时输出报警，题面要求低于阈值时报警，请核对比较跳转和灯态。');
    }
    if (chosenByUser) gaps.unshift('当前为手动切换的起点模板，组合逻辑和题目要求请逐项核对。');
    if (id === 'E03B1' && /灯码/.test(text) && sram.test(text)) {
      gaps.push('当前程序只演示 KK1 中断。读取灯码、写入 SRAM 和写满停止仍需组合实现。');
    }
    if (result.sampleNote) gaps.unshift(result.sampleNote);
    if (!isExactBank && !isDirectIdQuery && !result.mutated && !chosenByUser &&
        ranked && !ranked.exact && !ranked.variantHit && !bankMatch && !gaps.length) {
      gaps.push('当前为近似硬件匹配（未命中专属场景规则），请重点核对题面核心要求与源码顶部注释，必要时切换上方候选模板。');
    }
    // 考场分步保底拿分保护器：当跨模块怪题无法一次覆盖全部外设时，明确给出“先跑通核心子系统拿基础分 + 预留空闲 IOY 槽位”路线
    if (!isExactBank && !isDirectIdQuery && !chosenByUser && !result.mutated && outside.length > 0 && found.length >= 2) {
      var coveredMods = found.filter(function (m) { return result.modules.indexOf(m) >= 0; });
      if (coveredMods.length > 0) {
        var usedSlots = Object.create(null);
        result.wires.forEach(function (row) {
          var sm = /^IOY([0-3])$/.exec(row[2]);
          if (sm) usedSlots[Number(sm[1])] = true;
        });
        var reservedSlots = specifiedSlots(text);
        Object.keys(reservedSlots).forEach(function (chip) { usedSlots[reservedSlots[chip]] = true; });
        var freeSlots = [];
        for (var fi = 0; fi <= 3; fi += 1) {
          if (!usedSlots[fi]) freeSlots.push('IOY' + fi);
        }
        if (outside.length >= 1 && (!ranked || (!ranked.exact && !ranked.variantHit))) {
          result.title = '【分步保底】' + result.title;
        }
        gaps.unshift('【考场分步保底策略】当前参考模板包含「' +
          coveredMods.map(moduleName).join(' + ') + '」。核对接线与程序后，按「资料查阅 → 基础模块」逐项补充「' +
          outside.map(moduleName).join('、') + '」。' +
          (freeSlots.length ? '尚未被题面指定或模板占用的片选：' + freeSlots.join(' / ') + '。' :
            '题面和模板已分配全部 IOY，组合前请核对片选分配。'));
      }
    }
    result.gaps = gaps;

    if (id === 'V06LED2S' && !result.mutated) {
      var seconds = secondsIn(text);
      if (outside.indexOf(11) !== -1 && !gaps.length) gaps.push('单脉冲按键需要另外设定功能和中断线路。');
      if (seconds === null) gaps.push('基础模板按 2 秒给出；请核对题目要求的间隔。');
      if (/从\s*d[1-7]\s*(?:开始|起)|(?:高位|最左)\s*(?:开始|起)/.test(text)) gaps.push('模板从 D0 开始；起始灯位需要手动调整。');
      if (/mir6/.test(text) && /out0|定时中断/.test(text) && !/mir7/.test(text)) {
        gaps.push('模板的定时中断使用 MIR7，请核对题目指定的 MIR6 用途。');
      }
      if (/kk[12]|按键/.test(text) && /暂停|继续/.test(text)) {
        result.advice = '先跑定时灯，再给按键加暂停标志。暂停时跳过灯码更新。';
      }
    }

    if (bankMatch && bankMatch.exact && !bankMatch.record.practice) result.gaps = [];
    if (usesAdcIn7(result.wires)) result.gaps.unshift(adcIn7Note);
    var sramWrite = appliedMutation && appliedMutation.sramWrite;
    if (sramWrite && sramWrite.offset + sramWrite.count > 0x4000) {
      result.gaps.unshift(sramHighNote);
      result.wiringNotes.push(sramHighNote);
    }
    var sramWords = appliedMutation && appliedMutation.sramWords;
    if (sramWords && sramWords.offset + sramWords.count * 2 > 0x4000) {
      result.gaps.unshift(sramHighNote);
      result.wiringNotes.push(sramHighNote);
    }
    return result;
  }

  function checkHardwareBoundaries(question, text, found, seg) {
    var raw = normalized(question || '');
    // 1. 同一开关输入要求同时输出两个不同灯码（无模式开关）
    var conflictOut = /同一(?:个)?(?:输入|开关(?:值|输入)?)[^，,。；;\n]{0,16}?(0x[0-9a-f]+|[0-9a-f]+h)[^，,。；;\n]{0,16}?同时(?:输出|显示|点亮)[^，,。；;\n]{0,8}?(0x[0-9a-f]+|[0-9a-f]+h)\s*(?:和|与|及|、)\s*(0x[0-9a-f]+|[0-9a-f]+h)/i.exec(raw);
    if (conflictOut && conflictOut[2].toLowerCase() !== conflictOut[3].toLowerCase() && /没有(?:模式)?开关|无模式|同一(?:个)?输入/.test(raw)) {
      return {
        modules: found, detectedModules: found, recipe: null, candidates: [],
        reasonTitle: '输入输出规则存在矛盾',
        blockedReason: '同一开关输入 ' + conflictOut[1].toUpperCase() + ' 要求同时输出 ' + conflictOut[2].toUpperCase() + ' 和 ' + conflictOut[3].toUpperCase() + '，在无模式开关条件下互相冲突、无法同时满足。'
      };
    }
    // 2. 8251 硬件数据位上限（仅支持 5–8 位，拦截 9N1 / 9 位数据）
    if ((found.indexOf(9) >= 0 || /8251|串口/.test(raw)) && (/\b9[neo][12]\b|9\s*个?\s*数据位|9\s*位数据/.test(raw))) {
      return {
        modules: found, detectedModules: found, recipe: null, candidates: [],
        reasonTitle: '8251 帧格式超出硬件能力',
        blockedReason: '8251 硬件方式字最多支持 8 位数据位（5–8 位），不支持 9N1 / 9 个数据位格式，无法按此要求生成串口配置。'
      };
    }
    // 3. SRAM 仅用 MY0 且明确禁止地址镜像时，检查是否跨出 16 KiB（8000:0000H–3FFFH）窗口
    if ((found.indexOf(10) >= 0 || /sram|my0|8000\s*:/.test(raw)) && /禁止.{0,6}镜像|绝不能.{0,6}镜像|不能.{0,6}镜像|不允许.{0,6}镜像/.test(raw)) {
      var offM = /8000h?\s*:\s*([0-9a-f]+)h?\b/i.exec(raw);
      if (offM) {
        var offVal = parseInt(offM[1], 16);
        var isWord = /16\s*位字|\d+\s*个\s*(?:16\s*位)?字(?!节)|[一二两三四五六七八九十]\s*个\s*(?:16\s*位)?字(?!节)/.test(raw);
        var cntM = /(\d+|[一二两三四五六七八九十])\s*个\s*(?:16\s*位)?(?:字|字节)/.exec(raw);
        var cnMap = { '一': 1, '二': 2, '两': 2, '三': 3, '四': 4, '五': 5, '六': 6, '七': 7, '八': 8, '九': 9, '十': 10 };
        var cnt = cntM ? (cnMap[cntM[1]] || Number(cntM[1])) : 1;
        var endAddr = offVal + cnt * (isWord ? 2 : 1);
        if (endAddr > 0x4000) {
          return {
            modules: found, detectedModules: found, recipe: null, candidates: [],
            reasonTitle: 'SRAM 超出 MY0 的 16 KiB 窗口',
            blockedReason: '板载外扩 SRAM 在单 MY0 片选下仅有 16 KiB（8000:0000H–3FFFH）独立空间；从 8000:' + offM[1].toUpperCase() + 'H 写入会超出 3FFFH 窗口并产生地址镜像，无法满足禁止地址镜像的要求。'
          };
        }
      }
    }
    // 4. 8254 单通道精确分频超出 65536 上限或非整数，且明确禁止级联/软分频/近似
    if ((found.indexOf(0) >= 0 || /8254/.test(raw)) && /(?:不许|禁止|不允许|不得).{0,10}(?:级联|软件分频|近似)/.test(raw)) {
      var clkM = /(\d+(?:\.\d+)?)\s*(mhz|khz)\b/i.exec(raw);
      var outHzM = /输出[^，,。；;\n]{0,8}?(\d+(?:\.\d+)?)\s*(khz|hz)\b/i.exec(raw);
      if (clkM && outHzM) {
        var cHz = Number(clkM[1]) * (/mhz/i.test(clkM[2]) ? 1000000 : 1000);
        var tHz = Number(outHzM[1]) * (/khz/i.test(outHzM[2]) ? 1000 : 1);
        if (tHz > 0) {
          var divExact = cHz / tHz;
          if (divExact > 65536 || divExact < 2 || Math.abs(divExact - Math.round(divExact)) > 1e-6) {
            return {
              modules: found, detectedModules: found, recipe: null, candidates: [],
              reasonTitle: '8254 单通道分频超出硬件限制',
              blockedReason: '在 ' + clkM[0] + ' 输入时钟下输出精确 ' + outHzM[1] + ' ' + outHzM[2] + ' 需要分频值 ' + Number(divExact.toFixed(2)) + '，超出单级 16 位计数器上限 65536（或非整数）；在禁止级联、软件分频与近似的条件下无法精确实现。'
            };
          }
        }
      }
    }
    // 5. 5 个独立片选芯片挤 4 个 IOY0–IOY3 片选口
    var ioyChips = 0;
    if (/8255/.test(raw) || found.indexOf(2) >= 0 || found.indexOf(6) >= 0 || found.indexOf(7) >= 0) ioyChips += 1;
    if (/8254/.test(raw) || found.indexOf(0) >= 0) ioyChips += 1;
    if (/8251/.test(raw) || found.indexOf(9) >= 0) ioyChips += 1;
    if (/adc0809|\badc\b/.test(raw) || found.indexOf(4) >= 0) ioyChips += 1;
    if (/tlc7528|\bdac\b/.test(raw) || found.indexOf(5) >= 0) ioyChips += 1;
    if (ioyChips >= 5 && (/ioy0.{0,4}ioy3|四个片选|4\s*个片选|不允许共享|各占一个独立片选/.test(raw))) {
      return {
        modules: found, detectedModules: found, recipe: null, candidates: [],
        reasonTitle: '片选 IOY0–IOY3 资源不足',
        blockedReason: '实验箱仅提供 IOY0–IOY3 共 4 个 I/O 片选口，题设要求 8255、8254、8251、ADC0809、TLC7528 共 5 个芯片各占独立片选且同时工作，IOY0–IOY3 已满无法分配。'
      };
    }
    // 6. 3 路及以上独立外部中断挤 MIR6/MIR7 两路
    if (/mir6.{0,6}mir7|两路.{0,6}中断|限用\s*mir6/.test(raw) && /禁止查询|独立.{0,6}中断|分别使用独立/.test(raw)) {
      var irqSrcCount = 0;
      if (/kk[12]|单脉冲|按键/.test(raw)) irqSrcCount += 1;
      if (/\beoc\b|adc/.test(raw)) irqSrcCount += 1;
      if (/out[012]|8254/.test(raw)) irqSrcCount += 1;
      if (irqSrcCount >= 3) {
        return {
          modules: found, detectedModules: found, recipe: null, candidates: [],
          reasonTitle: '外部中断线 MIR6/MIR7 不足',
          blockedReason: '实验箱仅支持两路独立中断（MIR6 与 MIR7），外部中断线不足，存在 IRQ 冲突，无法为 3 路信号同时分配各自独立的 8259 中断；必须至少将一路改为查询方式或分时复用。'
        };
      }
    }
    // 7. 单片 8255 同时固定接数码管 + 矩阵键盘 + 8 位拨码 + 8 位 LED（物理引脚不足）
    if (/只给一片\s*8255|单片\s*8255/.test(raw) && /不能复用|各自独占/.test(raw) &&
        /数码管|位选|段码/.test(raw) && /矩阵键盘|键盘行/.test(raw) && /8\s*个拨码|拨码/.test(raw) && /8\s*个\s*led|led/.test(raw)) {
      return {
        modules: found, detectedModules: found, recipe: null, candidates: [],
        reasonTitle: '单片 8255 端口引脚不足',
        blockedReason: '单片 8255 仅有 24 根 I/O 引脚（PA/PB/PC）；固定 PA 接数码管位选兼键盘列、PB 接段码、PC0–PC3 接键盘行后只剩 PC4–PC7 共 4 根引脚，端口引脚不足，无法再同时独占接入 8 位拨码开关和 8 位 LED。'
      };
    }
    return null;
  }

  function analyze(question, chosenRecipe) {
    var result = analyzeQuestion(question, chosenRecipe);
    if (result.recipe && result.source && !(result.bankMatch && result.bankMatch.exact)) {
      var seg = segmentQuestion(question);
      var text = stripNegatedHardware(requirementText(seg.coreText || seg.matchText));
      reconcileDualIrqSwap(result, text);
      verifySpecifiedWiring(result, text);
      var requestedPins = text.match(/\bin[0-7]\b/g) || [];
      var fixedSelect = ['A', 'B', 'C'].every(function (pin) {
        return result.wires.some(function (wire) {
          return /ADC0809/i.test(wire[1]) && wire[3] === pin && /^(GND|VCC|\+5V|0|1)$/i.test(wire[2]);
        });
      });
      if (fixedSelect && requestedPins.some(function (pin) { return pin !== requestedPins[0]; }) &&
          !result.gaps.some(function (gap) { return gap.indexOf('固定 ADC 通道') >= 0; })) {
        result.gaps.unshift('接线将 A、B、C 接到固定电平，只能读取一个固定 ADC 通道；尚未实现题面要求的多通道采样。');
        result.approximate = true;
      }
      // 硬件边界自检 1：TDX-PITE 主片 8259 仅对外引出 MIR6/MIR7（IR4 供系统串口，从片仅开放 SIR1）
      var irBoundaryText = stripIr4SerialContext(text)
        .replace(/从片[^，,。；;\n]{0,10}\b(?:ir|irq)1\b/gi, '')
        .replace(/\bsir1\b/gi, '')
        .replace(/\bir0\s*(?:优先级)?最高/gi, '')
        .replace(/\bir0\s*(?:到|至|~|-|～)\s*ir7\b/gi, '');
      if (/\b8259a?\b|中断|ocw|icw|eoi/.test(irBoundaryText)) {
        var unavailIrs = [];
        var irRe = /\b(?:m?irq?|ir)([01235])\b/gi;
        var irM;
        while ((irM = irRe.exec(irBoundaryText))) {
          var irLbl = 'IR' + irM[1];
          if (unavailIrs.indexOf(irLbl) < 0) unavailIrs.push(irLbl);
        }
        if (unavailIrs.length) {
          if (!result.gaps.some(function (gap) { return gap.indexOf('未引出主片') >= 0; })) {
            result.gaps.unshift('硬件边界：TDX-PITE 实验箱主片 8259 仅对外开放 MIR6(0EH) 与 MIR7(0FH)（IR4 供联机串口使用，从片仅开放 SIR1），未引出主片 ' +
              unavailIrs.join('、') + '；实箱上机无法直接接入这些引脚，且重设主片 ICW 或屏蔽 IR4 会导致联机断开。');
          }
          result.approximate = true;
        }
      }
      // 硬件边界自检 2：TDX-PITE 板载 TLC7528 单元电路仅引出 OUTA 单路输出，未引出 DACA/DACB 与 OUTB
      if (/tlc7528|\bdac\b|数模/.test(text) &&
          /(?:双通道|两路\s*(?:dac|输出|模拟)|dac\s*a[^，,。；;\n]{0,24}dac\s*b|通道\s*a[^，,。；;\n]{0,24}通道\s*b)/i.test(text)) {
        if (!result.gaps.some(function (gap) { return gap.indexOf('OUTA') >= 0; })) {
          result.gaps.unshift('硬件边界：TDX-PITE 板载 TLC7528 单元仅引出 OUTA 单路输出，未引出 DACA/DACB 通道选择端与 OUTB；仅用板载单 /CS 接口无法独立输出两路模拟电压（双路需在扩展区接地址线至 DACA/DACB 并自搭 B 路运放）。');
        }
        result.approximate = true;
      }

      // 全局“代码 vs 题面”反向语义残差审计器：不轻信上游模板的 gaps=[]，直接核验 ASM 实际指令证据
      var rid = result.recipe[0];
      var codeOnly = result.source.replace(/;[^\n]*/g, '').toUpperCase();
      var canonAudit = canonicalizeDomainText(stripNonPeripheralContext(text));
      var auditMissing = [];
      if (/^E02(?:B1|O1|O2)$/.test(rid) &&
          /(?:替换|改写|排序|冒泡|升序|降序|从小到大|从大到小|校验和|累加和|异或和|最大(?:值|码)|最小(?:值|码)|倒序|逆序|搬移|复制|统计)/.test(canonAudit)) {
        if (!result.gaps.some(function (g) { return g.indexOf('直接覆盖 SRAM') >= 0; })) {
          result.gaps.unshift('当前模板仅写入固定序列，会直接覆盖 SRAM 原数据，尚未实现题面读取与处理算法；请勿对验收数据直接运行。');
        }
        result.approximate = true;
      }
      if (/(?:冒泡|排序|从小到大|从大到小|升序|降序)/.test(canonAudit) &&
          !/(?:\bXCHG\b|\[SI\s*\+\s*1\]|SWAP_)/.test(codeOnly)) {
        auditMissing.push('排序/冒泡比较交换算法');
      }
      if (/(?:回差|滞回|双阈值|(?:降到|低于|小于)[^，,。；;\n]{0,16}才(?:熄灭|灭|关闭|停止)|(?:其余|中间)(?:区间|情况)?保持(?:原状|不变))/.test(canonAudit)) {
        var cmpLits = {};
        var cmRe = /\bCMP\s+(?:AL|AX)\s*,\s*([0-9A-F]+H|\d+)\b/g;
        var cmHit;
        while ((cmHit = cmRe.exec(codeOnly))) cmpLits[cmHit[1]] = true;
        if (Object.keys(cmpLits).length < 2 && !/HYST|THR_LO|ALARM_STATE|HI_THR|LO_THR/.test(codeOnly)) {
          auditMissing.push('双阈值回差/滞回保持状态机');
        }
      }
      if (/(?:来回切换|交替切换|切换(?:显示)?模式|两种模式[^，,。；;\n]{0,8}切换|模式\s*0[^。；;\n]{0,28}模式\s*1|每按一[次下][^，,。；;\n]{0,14}(?:切换|翻转)(?:模式|显示|状态))/.test(canonAudit) &&
          !/(?:\bXOR\s+(?:BYTE\s+PTR\s+)?[A-Z0-9_]*(?:MODE|FLAG|DIR|INV|STATE)|DIR_FLAG|WAVE_MODE|MODE_IDX|INV_MODE|TOGGLE|\bNOT\s+(?:BYTE\s+PTR\s+)?[A-Z0-9_]*(?:MODE|FLAG|INV)|XOR\s+AL\s*,\s*0?1H)/.test(codeOnly)) {
        auditMissing.push('按键/中断模式状态翻转逻辑');
      }
      if (/(?:(?:屏幕|控制台)[^，,。；;\n]{0,12}(?:显示|打印|输出)|(?:显示|打印|输出)[^，,。；;\n]{0,10}(?:到|在)\s*(?:屏幕|控制台))/.test(canonAudit) &&
          !/(?:MOV\s+AH\s*,\s*0?[269]H|INT\s+10H|PRINT_|DISP_CHAR|SHOW_CHAR|PUTCHAR)/.test(codeOnly)) {
        auditMissing.push('PC 屏幕字符/数值打印输出 (INT 21H AH=02H/09H)');
      }
      if (/(?:控制速度|快慢|慢速[^，,。；;\n]{0,16}快速|快速[^，,。；;\n]{0,16}慢速)/.test(canonAudit) &&
          !/(?:FAST_TICKS|SLOW_TICKS|SPEED_|DELAY_FAST|DELAY_SLOW)/.test(codeOnly)) {
        auditMissing.push('快慢双档延时速度切换逻辑');
      }
      var edgeAuditText = canonAudit
        .replace(/8259a?[^，,。；;\n]{0,16}边沿触发|边沿触发[^，,。；;\n]{0,12}固定优先级/gi, '')
        .replace(/eoc[^，,。；;\n]{0,20}(?:上升沿|下降沿)/gi, '');
      if (/(?:从0变为1|从1变为0|上升沿|下降沿|边沿计数|跳变次数)/.test(edgeAuditText) &&
          (result.modules || []).indexOf(8) >= 0 &&
          !/(?:PREV_|OLD_|LAST_|EDGE_CNT|INITED)/.test(codeOnly)) {
        auditMissing.push('开关位边沿前后状态比对与计数');
      }
      if (/(?:算术平均|滑动平均|求平均|平均值|中值滤波|中位数|去掉最大)/.test(canonAudit) &&
          !/(?:\bDIV\b|AVG_|SUM_|MEDIAN|MID_VAL|SHR\s+AX|SHR\s+AL)/.test(codeOnly)) {
        auditMissing.push('多次采样均值/中值滤波算法');
      }
      if (/(?:每条(?:命令|指令)为两|双字节(?:命令|指令|帧)|两字节(?:命令|指令|帧)|两个(?:原始)?字节|(?:首字节|第[一1]个?字节)[^，,。；;\n]{0,28}(?:第二字节|第[二2]个?字节))/.test(canonAudit) &&
          !/(?:CMD_BYTE|ARG_BYTE|RX_FRAME)/.test(codeOnly)) {
        auditMissing.push('多字节串口命令帧解析与应答');
      }
      if (/(?:连续输入两[位个]|拼成一个字节|先高\s*4\s*位后低\s*4\s*位|两位十六进制数[^，,。；;\n]{0,12}(?:拼|合|送))/.test(canonAudit) &&
          !/(?:\bSHL\b|\bROL\b|KEY_HI|HIGH_NIB)/.test(codeOnly)) {
        auditMissing.push('连续两键拼接单字节逻辑');
      }
      if (/全亮/.test(canonAudit) && !/初始[^，,。；;\n]{0,6}全亮|全亮[^，,。；;\n]{0,4}全灭/.test(canonAudit) &&
          (result.modules || []).indexOf(3) >= 0 && !/0?FFH/.test(codeOnly)) {
        auditMissing.push('LED 全亮（0FFH）输出灯态');
      }
      if (auditMissing.length && !result.gaps.some(function (g) { return g.indexOf('【考场分步保底策略】') >= 0; })) {
        auditMissing.forEach(function (item) {
          if (!result.gaps.some(function (g) { return g.indexOf(item) >= 0; })) {
            result.gaps.push('代码反向审计：当前生成程序尚未包含「' + item + '」对应指令，请在该位置按题面补全。');
          }
        });
        result.approximate = true;
      }

    }
    if (result.source && result.recipe[0] === 'E02O2' && /(?:为|等于|=)\s*[01]\s*的字节/.test(question) && /替换|改写|改为/.test(question)) {
      result.approximate = true;
      result.gaps.unshift('当前模板会直接覆盖 SRAM。题目要求先读原值再判断；请勿用待验收的数据直接运行此模板。');
    }
    if (result.source && result.gaps && result.gaps.length && !result.wiringConflicts && !(result.rewriteWarnings || []).length) {
      var asm = result.source.replace(/;[^\n]*/g, '');
      if (result.recipe[0] === 'SYN_UNIVPIPE' && /CALL READ_ADC/.test(asm) && /CALL WRITE_SRAM_NEXT/.test(asm) &&
          /MOV VALUE, AL\s+MOV OUT_VAL, AL\s+MOV AL, OUT_VAL\s+CALL WRITE_SRAM_NEXT/.test(asm)) {
        var base = /SRAM_BASE\s+EQU ([0-9A-F]+H)/i.exec(asm);
        var count = /SRAM_COUNT\s+EQU (\d+)/.exec(asm);
        if (base && count) result.partialDemo = '固定通道采样并写入 SRAM。先把接入通道的电压调低，运行后退出，查看 8000:' +
          base[1] + ' 起的 ' + count[1] + ' 个字节；调高电压后重新运行，比较两次记录的数值。';
      } else if (result.recipe[0] === 'E01B1' && /IN\s+AL, DX\s+MOV DX, PORT_B\s+OUT DX, AL/.test(asm)) {
        result.partialDemo = '验证开关到 LED 的通路。将 PA 的输入从 00H 改为 01H，观察 PB 从 00H 变为 01H；拨回后 PB 也应回到 00H。';
      } else if (result.recipe[0] === 'SYN_IRQLOG' && /LOG_BASE/.test(asm)) {
        result.partialDemo = '验证双中断向 SRAM 追加日志：在 TDX-PITE 实箱上将两路脉冲接至 MIR6/MIR7（并保持 IR4 开放），触发数次后按 ESC 退出，在 8000:LOG_BASE 查看依次追加的中断编号。';
      } else if (result.recipe[0] === 'SYN_UARTFRAME' && /USART_DATA/.test(asm)) {
        result.partialDemo = '验证串口双字节协议与单路 DAC/应答通路：用串口调试助手发送 2 字节命令帧（如 41H + 80H）观察回传 ACK 与 OUTA 电压变化，再发送非法首字节 2 字节帧确认回传 NAK 且输出不变。';
      } else if (result.recipe[0] === 'SYN_SCAFFOLD') {
        var liveParts = [];
        if (/CALL REFRESH_SEG/.test(asm)) liveParts.push('6 位数码管开机即亮并随输入实时刷新');
        if (/MOV DX, PORT_C\s+OUT DX, AL/.test(asm) && /CALL REFRESH_SEG/.test(asm)) liveParts.push('LED 灯组（PC0–PC7）开机先亮首灯并同步刷新');
        else if (/MOV DX, PORT_B\s+OUT DX, AL/.test(asm) && !/CALL REFRESH_SEG/.test(asm)) liveParts.push('LED 灯组开机先亮首灯并随触发/输入实时跳动');
        if (/CALL PRINT_HEX/.test(asm)) liveParts.push('PC 控制台屏幕实时打印当前十六进制数值');
        if (/CALL UART_TX_HEX/.test(asm)) liveParts.push('串口调试助手实时收到可读十六进制 ASCII');
        else if (/TEST AL, 02H/.test(asm) && /USART_DATA/.test(asm)) liveParts.push('串口调试助手发来任意字节后数码管与灯组即时更新');
        if (/MOV DX, DAC_PORT\s+OUT DX, AL/.test(asm)) liveParts.push('TLC7528 示波器输出随输入或锯齿扫描变化');
        if (liveParts.length) {
          result.partialDemo = '考场活现象保底演示：按接线烧录运行后，' + liveParts.join('，') + '；若需冲高分，请在 MAIN_LOOP 的「★ 考场改分点 / TODO」处补充题面细节算法。';
        }
      } else if (result.approximate && (result.modules || []).some(function (m) { return m === 3 || m === 6 || m === 5 || m === 9; })) {
        var modHints = [];
        if ((result.modules || []).indexOf(3) >= 0) modHints.push('LED 灯组点亮变化');
        if ((result.modules || []).indexOf(6) >= 0) modHints.push('数码管点亮显示');
        if ((result.modules || []).indexOf(5) >= 0) modHints.push('示波器 DAC 波形/电压变化');
        if ((result.modules || []).indexOf(9) >= 0) modHints.push('串口收发通信');
        result.partialDemo = '考场保底通路演示：先按接线图接好并运行，向老师演示「' + modHints.join('、') + '」基础硬件通路，再按上方缺口提示补全剩余条件逻辑。';
      }
    }
    return result;
  }

  function analyzeQuestion(question, chosenRecipe) {
    ensureCatalog();
    var seg = segmentQuestion(question);
    var excluded = [];
    var text = stripIr4SerialContext(stripNegatedHardware(requirementText(seg.matchText), excluded));
    var hardwareText = text.replace(quotedDisplayLiteral, '$1');
    var found = detectedModules(hardwareText);
    if (!chosenRecipe) {
      var boundaryBlock = checkHardwareBoundaries(question, text, found, seg);
      if (boundaryBlock) return boundaryBlock;
    }
    var outsidePeripheral = outsidePeripheralRe.exec(text);
    if (outsidePeripheral && outsidePeripheral[1] === '温度传感器' &&
        /adc0809|adc\b|模数|模拟[^，,。；;\n]{0,8}温度传感器|温度[^，,。；;\n]{0,8}标度|in[0-7]|adj\b/.test(text) &&
        !/ds18b20|dht11|dht22|lm75|i2c|spi/.test(text)) {
      outsidePeripheral = null;
    }
    var isDirectId = /^\s*([a-z][a-z0-9]+)(?:\.asm)?\s*$/i.test(String(question || ''));
    var bankMatch = chosenRecipe ? null : matchBankQuestion(String(question || ''), text);
    if (bankMatch && bankMatch.exact) {
      var record = bankMatch.record;
      var bankText = stripNegatedHardware(normalized(record.prompt));
      var bankRecipe = recipeById[record.code];
      var bankCandidate = { recipe: bankRecipe, exact: !record.practice, bankMatch: bankMatch };
      var bankCandidates = [bankCandidate];
      if (record.codes) {
        record.codes.slice(1).forEach(function (code) {
          bankCandidates.push({ recipe: recipeById[code], exact: true });
        });
      }
      var bankResult = buildResultForRecipe(question, bankText, detectedModules(bankText), bankRecipe, bankCandidates, false,
        segmentQuestion(record.prompt));
      if (bankCandidates.length > 1) {
        bankResult.gaps.push('讲义本题包含 ' + record.codes.join('、') + '。当前显示 ' + record.code +
          '，其余实现可在本实验的 ASM 源码中查看，或输入对应编号。');
      }
      return bankResult;
    }
    if (!chosenRecipe && (foldWidth(String(question || '')).match(/^\s*第\s*[\d零一二三四五六七八九十]+\s*题\s*[:：、.]/gm) || []).length > 1) {
      return { modules: found, recipe: null, reasonTitle: '检测到多道题目',
        blockedReason: '请一次粘贴一道题目，再分别识别各题的接线和程序。' };
    }
    if (!chosenRecipe && !isDirectId && !outsidePeripheral && window.tdxEngine && window.tdxEngine.synthesizeAsm) {
      var idDisplaySpec = extractTimedIdDisplay(text, found);
      if (idDisplaySpec) {
        var idDisplay = idDisplaySpec.error ? null : window.tdxEngine.synthesizeAsm(idDisplaySpec);
        if (idDisplay) return checkExclusions(buildSynthesizedResult(question, text, found, idDisplay, [], seg, idDisplaySpec), excluded);
        return { modules: found, detectedModules: found, recipe: null, candidates: [],
          reasonTitle: '学号定时显示需要核对',
          blockedReason: idDisplaySpec.error || '当前未能生成通过汇编检查的学号显示程序。' };
      }
    }
    // 明确指出母题时，用其真实源码作为改写起点；单纯查编号仍走上面的原题入口。
    var reference = /(?:^\s*|(?:基于|沿用|在|修改|改编自|以)\s*)([cevp][a-z0-9]*\d[a-z0-9]*|q\d{1,3})(?:\.asm)?(?=\s*(?:的?基础上|[，,。:：]|改编|变形|模板|为基础|中|的|把|将))/i.exec(text);
    var base;
    if (reference && /基于|沿用|模板|为基础|改|调整|换|增加|减去|缩短|延长|设为|变形|基础上/.test(text)) {
      var namedId = reference[1].toUpperCase();
      var origin = /^Q\d/.test(namedId) && matchBankQuestion(namedId, namedId);
      base = origin && origin.exact ? recipeById[origin.record.code] : recipeById[namedId];
    }
    var referencedIds = text.match(/\b(?:[cevp]\d[a-z0-9]*|q\d{1,3})\b/g) || [];
    if (!chosenRecipe && base && referencedIds.every(function (id) { return id === reference[1]; })) {
      var adapted = buildResultForRecipe(question, text, found, base, [{ recipe: base, exact: false }], false, seg);
      if (adapted.recipe) {
        adapted.baseTemplateId = base[0];
        adapted.title = reference[1].toUpperCase() + ' 改编 · ' + base[1];
        if (!adapted.changes.length && !adapted.gaps.length) adapted.gaps.push('已找到母题，请核对新增要求与模板程序的差异。');
        if (outsidePeripheral) adapted.gaps.push('当前模板未提供 ' + outsidePeripheral[1] + ' 的驱动。');
      }
      return checkExclusions(adapted, excluded);
    }
    if (!chosenRecipe && !isDirectId && !outsidePeripheral) {
      var preferred;
      var fixedLit = extractDisplayLiteral(text, 6);
      var wordMode = sramWordMode(text);
      if (wordMode && sram.test(text) && /写(?:入|存储器|数据|字|\s*\d)|存入|填充/.test(text) &&
          !/读取|读出|回读|比对|逐字核对|校验|按开关|从.{0,12}(?:复制|搬运)/.test(text) &&
          found.every(function (m) { return m === 10; })) {
        preferred = recipeById[wordMode === 'odd' ? 'E02O1' : 'E02B1'];
      } else if (/8254|计数器/.test(text) && /kk1|单脉冲/.test(text) && pressCountIn(text) > 1 &&
          /计数中断|计满.{0,6}中断/.test(text) && /显示.{0,6}字符|屏幕.{0,10}显示|打印/.test(text) &&
          found.every(function (m) { return m === 0 || m === 1 || m === 11; })) {
        preferred = recipeById.E06B1;
      } else if (/8254|定时器/.test(text) && led.test(text) && alternateLedPattern(text) &&
          !/开关|键盘|暂停|停止|复位|只亮|只使用|不使用|软件延时/.test(text) &&
          found.every(function (m) { return m <= 3; })) {
        preferred = recipeById.V06LED2S;
      } else if (segments.test(hardwareText) && /(?:固定|静态|稳定)\s*显示/.test(hardwareText) &&
          !/滚动|移位|往返|移动|循环左移|循环右移/.test(hardwareText) &&
          found.every(function (m) { return m === 2 || m === 6; }) && fixedLit) {
        preferred = (fixedLit === '654321' && !/\besc\b/i.test(text) && recipeById.V08FIXED) ? recipeById.V08FIXED : recipeById.E08B2;
      } else if (timed.test(text) && led.test(text) && /右移/.test(text) &&
          /流水灯|跑马灯|单灯|只亮一盏|循环右移|d7.{0,12}d0/.test(text) &&
          !/拨码|\bk[0-7]\b|暂停|继续|复位|停止|换向|改向|mir6|闪烁|逐个点亮|累加|out[12]/.test(text) &&
          found.every(function (m) { return m <= 3; })) {
        preferred = recipeById.V06LED2S;
      }
      if (preferred) {
        var alternatives = rankCandidates(text, found, excluded).filter(function (candidate) { return candidate.recipe !== preferred; });
        return checkExclusions(buildResultForRecipe(question, text, found, preferred,
          [{ recipe: preferred, exact: true }].concat(alternatives).slice(0, 3), false, seg), excluded);
      }
    }
    var candidates = rankCandidates(text, found, excluded);

    // 当题干属于题库空白的跨模块组合（如数码管+LED同步定时计数、ADC同步送数码管+LED），启动积木合成器生成精确代码与连线
    if (!chosenRecipe && !isDirectId && !outsidePeripheral && window.tdxEngine && window.tdxEngine.synthesizeAsm) {
      var synSpec = extractSynthesisSpec(seg, text, found);
      if (synSpec) {
        var synOut = synSpec.error ? null : window.tdxEngine.synthesizeAsm(synSpec);
        if (synOut) {
          return checkExclusions(buildSynthesizedResult(question, text, found, synOut, candidates, seg, synSpec), excluded);
        }
        return { modules: found, detectedModules: found, recipe: null, candidates: [], blockedReason: synSpec.error ||
          '这组要求无法生成有效的 ASM，请核对参数与接线后重试。' };
      }
    }

    if (bankMatch && !bankMatch.exact && !outsidePeripheral) {
      var similar = recipeById[bankMatch.record.code];
      var exSet = excludedModuleSet(excluded);
      var similarViolatesExcl = similar && (similar[4] || []).some(function (m) { return exSet[m]; });
      var similarAddsUnmentioned = false;
      if (similar && candidates.length && (candidates[0].exact || candidates[0].variantHit) && candidates[0].recipe !== similar) {
        var topMods = candidates[0].recipe[4] || [];
        var simMods = similar[4] || [];
        var topExtra = 0;
        var simExtra = 0;
        topMods.forEach(function (m) { if (found.indexOf(m) === -1) topExtra += 1; });
        simMods.forEach(function (m) { if (found.indexOf(m) === -1) simExtra += 1; });
        if (simExtra > topExtra && simExtra >= 2 && bankMatch.confidence < 0.82) similarAddsUnmentioned = true;
      }
      var similarHasUnmetRule = similar && (similar[3].length > 0 || Boolean(variantFeatures[similar[0]])) &&
        !candidates.some(function (entry) { return entry.recipe === similar && (entry.exact || entry.variantHit); });
      var overrideThreshold = (candidates.length && (candidates[0].variantHit || similarHasUnmetRule)) ? 0.72 : 0.58;
      // 保留针对新题的手工与专职特征规则。题干证据足够且未违反硬件排除约束时，优先显示题库中的组合。
      if (!similarViolatesExcl && !similarAddsUnmentioned &&
          (!candidates.length || (!candidates[0].exact && !candidates[0].variantHit) || candidates[0].recipe === similar || bankMatch.confidence >= overrideThreshold)) {
        var keepExact = Boolean(candidates.length && candidates[0].recipe === similar && candidates[0].exact);
        candidates = [{ recipe: similar, exact: keepExact, bankMatch: bankMatch }].concat(candidates.filter(function (entry) {
          return entry.recipe !== similar;
        })).slice(0, 3);
      }
    }
    var explicitTdxChip = /\b(?:825[1459]|adc0809|tlc7528|sram|kk[12]|mir[67]|ioy[0-3]|led)\b|825[1459]|adc0809|tlc7528|数码管|矩阵键盘|拨码开关|单脉冲|灯组|数据灯|指示灯|发光二极管|流水灯/.test(text);
    if (!chosenRecipe && outsidePeripheral && (!explicitTdxChip || !candidates.length || (!candidates[0].exact && found.length <= 2))) {
      return {
        modules: found,
        detectedModules: found,
        outsidePeripheral: outsidePeripheral[1],
        recipe: null,
        candidates: [],
        baodi: recommendedBaodi(found),
        solverModules: toSolverModules(found, text)
      };
    }
    var hardwareIntent = /\b(?:825[1459]|8086|adc(?:0809)?|dac|tlc7528|sram|led|txd|rxd|kk[12]|mir[67]|irq[67]|ir[67]|ioy[0-3]|p[abc][0-7]|[dl][0-7]|k[0-7]|clk[0-2]|out[0-2])\b|p[abc]\s*口|825[1459]|adc0809|tlc7528|数码管|数字电压表|段码|位码|段选|拨码|矩阵键盘|单脉冲|外扩存储|8000:|规则字|非规则字|电位器|波特率|串口|灯组|灯码|灯亮|灯灭|数据灯|指示灯|发光二极管|流水灯|跑马灯|交通灯|红绿灯|定时器|计数器|蜂鸣器|示波器|秒表|电子钟|倒计时|抢答器?|密码锁|计算器|电子琴|锯齿波?|矩形波?|三角波|阶梯波?|正弦波?|整组.{0,8}(?:移动|回到)|(?:数字|字符).{0,18}(?:向右移|向左移|往返)/.test(text);
    var weakEvidence = !chosenRecipe && !isDirectId && !bankMatch &&
      candidates.length && !candidates[0].exact && !candidates[0].variantHit &&
      found.length <= 1 && extractSemanticTokens(text).domain.length === 0;
    if (weakEvidence) {
      return {
        modules: found,
        detectedModules: found,
        outsidePeripheral: outsidePeripheral ? outsidePeripheral[1] : null,
        recipe: null,
        candidates: candidates,
        baodi: recommendedBaodi(found),
        solverModules: toSolverModules(found, text),
        reasonTitle: '题目信息不足',
        blockedReason: '当前仅识别到' + (found.length ? '「' + found.map(moduleName).join('、') + '」' : '少量碎片信息') +
          '，缺少输入、输出与控制要求。请补充完整实验描述（例如外设接法与现象）后重试。'
      };
    }
    // 错配熔断器：在非精确兜底模式下，若首选候选夹带了题干未要求的重外设（ADC/DAC/键盘/串口/SRAM），自动替换为“零多余重外设、覆盖核心外设最多”的纯净保底主干
    if (!chosenRecipe && !isDirectId && !bankMatch && candidates.length && !candidates[0].exact && !candidates[0].variantHit && found.length >= 2) {
      var heavyList = [4, 5, 7, 9, 10];
      var topMods0 = candidates[0].recipe[4] || [];
      var topUnwanted = topMods0.filter(function (m) { return heavyList.indexOf(m) >= 0 && found.indexOf(m) < 0; });
      if (topUnwanted.length > 0) {
        var cleanPool = ensureCatalog().filter(function (rec) {
          var rms = rec[4] || [];
          var bad = rms.some(function (m) { return heavyList.indexOf(m) >= 0 && found.indexOf(m) < 0; });
          if (bad) return false;
          var exS = excludedModuleSet(excluded);
          if (rms.some(function (m) { return exS[m]; })) return false;
          return rms.some(function (m) { return found.indexOf(m) >= 0; });
        }).map(function (rec) {
          var rms = rec[4] || [];
          var ov = 0;
          var heavyOv = 0;
          found.forEach(function (m) {
            if (rms.indexOf(m) >= 0) {
              ov += 1;
              if (heavyList.indexOf(m) >= 0 || m === 6) heavyOv += 1;
            }
          });
          var extraCnt = Math.max(0, rms.length - ov);
          return { recipe: rec, score: 320 + ov * 100 + heavyOv * 65 - extraCnt * 25, exact: false };
        }).sort(function (a, b) { return b.score - a.score; });
        if (cleanPool.length) {
          var rescue = cleanPool[0];
          candidates = [rescue].concat(candidates.filter(function (c) { return c.recipe !== rescue.recipe; })).slice(0, 3);
        }
      }
    }
    var recipe = chosenRecipe || (candidates.length && (isDirectId || hardwareIntent || candidates[0].exact) ? candidates[0].recipe : null);
    if (!recipe) {
      return {
        modules: found,
        detectedModules: found,
        outsidePeripheral: outsidePeripheral ? outsidePeripheral[1] : null,
        recipe: null,
        candidates: [],
        baodi: recommendedBaodi(found),
        solverModules: toSolverModules(found, text)
      };
    }
    var res = buildResultForRecipe(question, text, found, recipe, candidates, Boolean(chosenRecipe), seg);
    if (outsidePeripheral && res.recipe) {
      res.gaps.unshift('题面包含非 TDX-PITE 实验箱标准外设（' + outsidePeripheral[1] + '），驱动逻辑需结合芯片手册另行扩展。');
    }
    // 通用四段积木拼装 + 无幻觉多芯片可编译骨架：仅当老模板未精确命中、漏掉核心硬件模块或留有可由通用积木完整解决的业务缺口时介入
    if (!chosenRecipe && !isDirectId && !outsidePeripheral && !bankMatch &&
        window.tdxEngine && window.tdxEngine.synthesizeAsm && res && res.recipe) {
      var coveredSet = Object.create(null);
      (res.modules || []).forEach(function (m) { coveredSet[m] = true; });
      var exclSet = excludedModuleSet(excluded);
      var missingMods = found.filter(function (m) { return !coveredSet[m] && !exclSet[m]; });
      var heavyMissing = missingMods.filter(function (m) {
        if (m === 2) return /8255|并行口|\bp[abc][0-7]\b|\bp[abc]\s*口/i.test(text);
        return [0, 1, 3, 4, 5, 6, 7, 8, 9, 10, 11].indexOf(m) >= 0;
      });
      var topCand = candidates && candidates[0];
      var topExact = Boolean(topCand && (topCand.exact || topCand.variantHit));
      var hasWiringConflict = Boolean(res.wiringConflicts && res.wiringConflicts.length > 0);
      var hasUnmetLogicGap = Boolean(res.gaps && res.gaps.length > 0 && !hasWiringConflict &&
        (found.length >= 4 || found.indexOf(4) >= 0));
      var byteAlarm = found.indexOf(3) >= 0 &&
        (found.indexOf(4) >= 0 || found.indexOf(8) >= 0 || found.indexOf(9) >= 0) &&
        found.every(function (m) { return m === 0 || m === 2 || m === 3 || m === 4 || m === 8 || m === 9; }) &&
        (byteAlarmRule(requirementText(seg.coreText || text)) || scaledAlarmRule(requirementText(seg.coreText || text)));
      var needsUniversal = !hasWiringConflict && (
        byteAlarm ||
        (heavyMissing.length > 0 && !(topExact && res.recipe[0] === 'V06LED2S')) ||
        (!topExact && (res.approximate === true || (res.gaps && res.gaps.length > 0))) ||
        hasUnmetLogicGap
      );
      if (needsUniversal) {
        var univSpec = extractUniversalPipelineSpec(seg, text, found);
        var allowOverrideGap = !hasUnmetLogicGap || heavyMissing.length > 0 || !topExact ||
          (univSpec && (univSpec.transform.kind !== 'raw' || (univSpec.input === 'uart_rx' && res.recipe[0] === 'C0107SW')) &&
            (found.length >= 4 || !(univSpec.gaps && univSpec.gaps.length)));
        if (univSpec && allowOverrideGap) {
          var univOut = window.tdxEngine.synthesizeAsm(univSpec);
          if (univOut) {
            var univRes = buildSynthesizedResult(question, text, found, univOut, candidates, seg, univSpec);
            if (univSpec.gaps.length) {
              univRes.approximate = true;
              univRes.gaps = (univRes.gaps || []).concat(univSpec.gaps.filter(function (gap) {
                return (univRes.gaps || []).indexOf(gap) < 0;
              }));
            }
            return checkExclusions(univRes, excluded);
          }
        }
        // 当老模板漏掉核心硬件模块且未完美闭环改写（且物理片选 <= 4）时，改用无幻觉多芯片可编译骨架
        var allowScaffold = heavyMissing.length > 0 && !(topExact && res.recipe[0] === 'V06LED2S') &&
          !(topExact && heavyMissing.length === 1 && heavyMissing[0] === 11) &&
          !(res.mutated && (!res.gaps || res.gaps.length === 0));
        if (allowScaffold) {
          var scafSpec = extractSmartScaffoldSpec(seg, text, found);
          if (scafSpec) {
            var scafOut = window.tdxEngine.synthesizeAsm(scafSpec);
            if (scafOut) {
              var scafRes = buildSynthesizedResult(question, text, found, scafOut, candidates, seg, scafSpec);
              scafRes.approximate = true;
              var scafGaps = (res.gaps || []).filter(function (g) {
                return g.indexOf('【考场分步保底策略】') < 0 && g.indexOf('还需处理') < 0 && g.indexOf('当前接线缺少') < 0 && g.indexOf('已被') < 0;
              });
              scafGaps.unshift('【考场分步保底策略】已按题面全部硬件（「' + found.map(moduleName).join(' + ') +
                '」）生成零冲突接线与可直接编译通过的多芯片驱动骨架，请在 MAIN_LOOP / DEV_ISR 的 TODO 处补全题面核心算法逻辑。');
              scafRes.gaps = scafGaps;
              return checkExclusions(scafRes, excluded);
            }
          }
        }
      }
    }
    // 通用诚实安全网：老模板绝不能静默吞掉题干明确要求的未实现算术/位运算/状态过滤/协议条件
    if (!chosenRecipe && !isDirectId && res && res.source && (!res.gaps || res.gaps.length === 0)) {
      var coreCheck = stripNonPeripheralContext(requirementText(seg.coreText || seg.matchText || ''));
      var srcUp = res.source.toUpperCase();
      var silentUnmet = [];
      if (/乘以\s*\d+|乘\s*\d+/.test(coreCheck) && !/\bMUL\b|\bIMUL\b|\bSHL\b/.test(srcUp)) silentUnmet.push('乘法缩放运算');
      if (/除以\s*\d+/.test(coreCheck) && !/\bDIV\b|\bIDIV\b|\bSHR\b/.test(srcUp)) silentUnmet.push('除法缩放运算');
      if (/(?:求|取)补码|取负/.test(coreCheck) && !/\bNEG\b/.test(srcUp)) silentUnmet.push('求补码（NEG）运算');
      if (/大于前一次|与上一次不同|与前一次不同/.test(coreCheck) && !/LAST_|PREV_/.test(srcUp)) silentUnmet.push('与前一次样本比对过滤');
      if (/(?:从\s*0\s*变(?:为|成)\s*1|从\s*1\s*变(?:为|成)\s*0|上升沿|下降沿|边沿计数)/.test(coreCheck) &&
          found.indexOf(8) >= 0 && !/PREV_|OLD_|EDGE/.test(srcUp)) silentUnmet.push('开关位边沿状态检测与计数');
      if (/(?:每条命令为两个|双字节命令|两个原始字节|首字节[^，,。；;\n]{0,20}第二字节)/.test(coreCheck) &&
          !/CMD_BYTE|RX_FRAME|SYN_UARTFRAME/.test(srcUp)) silentUnmet.push('多字节串口命令帧解析与应答');
      if (found.indexOf(10) >= 0 && /(?:校验和|异或和|累加和|最大值|最小值|倒序|逆序)/.test(coreCheck) &&
          res.recipe && /^E02(?:B1|O1|O2)$/.test(res.recipe[0])) silentUnmet.push('SRAM 数据遍历计算/搬移逻辑');
      if (silentUnmet.length) {
        res.gaps = (res.gaps || []).concat(['当前模板尚未实现题面要求的「' + silentUnmet.join('、') + '」，请在输出前补充相应汇编指令。']);
        res.approximate = true;
      }
    }
    return checkExclusions(res, excluded);
  }

  function extractAllSlots(text, coreNorm) {
    var slots = specifiedSlots(text);
    var map = { '600': 0, '640': 1, '680': 2, '6c0': 3 };
    var pairs = [
      ['ADC0809', 'adc0809|adc|模数'],
      ['8255', '8255|并行口'],
      ['8254', '8254|定时器|计数器'],
      ['TLC7528', 'tlc7528|dac|数模'],
      ['8251', '8251|串口']
    ];
    pairs.forEach(function (p) {
      if (typeof slots[p[0]] === 'number') return;
      var s = chipSlot(coreNorm, p[1], null);
      if (s !== null && s >= 0 && s <= 3 && s % 1 === 0) {
        slots[p[0]] = s;
        return;
      }
      var bm = new RegExp('(?:' + p[1] + ')[^，,。；;\\n]{0,16}0?(6[048c]0)h\\b', 'i').exec(coreNorm);
      if (bm && map[bm[1].toLowerCase()] !== undefined) slots[p[0]] = map[bm[1].toLowerCase()];
    });
    return slots;
  }

  function classifyUniversalAction(desc) {
    var d = normalized(desc || '');
    if (/(?:全灭|熄灭|灭灯|\b00h\b)/.test(d) && !/低\s*[4四]|高\s*[4四]|0fh|f0h|完整|原样|原码/.test(d)) return 'off';
    if (/(?:全亮|\b0?ffh\b)/.test(d) && !/取反|反码|xor/.test(d)) return 'on';
    if (/(?:高低[4四]位(?:互换|交换)|半字节交换|交换高低)/.test(d)) return 'swap';
    if (/(?:取反|反码|按位取反|not\s+value|xor\s+0?ffh)/.test(d)) return 'inv';
    if (/(?:低\s*[4四]\s*位|0?0fh\b|and\s+0?0fh)/.test(d)) return 'low4';
    if (/(?:高\s*[4四]\s*位|0?f0h\b|and\s+0?f0h)/.test(d)) {
      if (/(?:右移|移到低|移至低|移到\s*d[0-3])/.test(d) && !/不(?:进行)?移位|原位/.test(d)) return 'high4_shift';
      return 'high4';
    }
    if (/(?:完整|原样|原码|全部\s*8\s*位|8\s*位(?:全部|结果)|直接(?:显示|输出)|\bvalue\b)/.test(d)) return 'full';
    return null;
  }

  // 先读取操作和操作数，再根据输出动词的位置确定每一步的作用范围。
  function parseByteFlow(text, outputs) {
    var steps = [], branches = {}, gaps = [], labels = [];
    var binary = {
      '异或': 'XOR', '按位异或': 'XOR', '按位与': 'AND', '按位或': 'OR',
      '加上': 'ADD', '减去': 'SUB',
      '上限为': 'MAX', '封顶在': 'MAX', '不高于': 'MAX', '截断在': 'MAX',
      '下限为': 'MIN', '不低于': 'MIN'
    };
    var token = /(按位异或|异或|按位与|按位或|加上|减去|上限为|封顶在|不高于|截断在|下限为|不低于|\bxor|\band|\bor|\badd|\bsub)\s*(0x[0-9a-f]+|[0-9a-f]+h|\d+)?|(?:将|把)?(最高位|最低位|第?\s*[0-7]\s*位|[dDbB][0-7])\s*(置\s*1|置高|清零|置\s*0|置低)|高低[四4]位(?:互换|交换)|半字节(?:互换|交换)|交换高低|求补码|取补码|取负|(?:按位)?取反|反码|(?:保留(?:最)?[高低]|(?:最)?[高低])(?:[一二三四五六七八]|[1-8])位(?:清零)?|(循环|逻辑)?([左右])移\s*([一二三四五六七八\d]+)\s*位/gi;
    var split = /[，,；;。\n]|(?:并且|同时|并|再)(?=[将把])/;
    var clauses = text.split(split);
    var pending = [], routed = false;
    clauses.forEach(function (clause) {
      var operations = [], m;
      token.lastIndex = 0;
      while ((m = token.exec(clause))) {
        var op, n;
        if (m[1]) {
          op = binary[m[1]] || m[1].toUpperCase();
          var literal = m[2] || '';
          n = /h$/i.test(literal) ? parseInt(literal, 16) : Number(literal);
          if (!literal || n > 255 || !isFinite(n)) {
            gaps.push('请核对字节运算的操作数：' + m[0]); continue;
          }
        } else if (m[3] && m[4]) {
          var bitIdx;
          if (m[3] === '最高位') bitIdx = 7;
          else if (m[3] === '最低位') bitIdx = 0;
          else bitIdx = Number(m[3].replace(/[^0-7]/g, ''));
          if (/置\s*1|置高/.test(m[4])) { op = 'OR'; n = 1 << bitIdx; }
          else { op = 'AND'; n = (~(1 << bitIdx)) & 255; }
        } else if (m[6]) {
          var isRot = m[5] === '循环';
          op = isRot ? (m[6] === '左' ? 'ROL' : 'ROR') : (m[6] === '左' ? 'SHL' : 'SHR');
          n = /^\d+$/.test(m[7]) ? Number(m[7]) : '一二三四五六七八'.indexOf(m[7]) + 1;
          if (n < 1 || n > 8) { gaps.push('请核对移位位数：' + m[0]); continue; }
        } else if (/半字节|互换|交换/.test(m[0])) {
          op = 'SWAP'; n = 4;
        } else if (/补码|取负/.test(m[0])) {
          op = 'NEG';
        } else if (/[高低]/.test(m[0])) {
          if (!/保留|清零/.test(m[0])) continue;
          var widthText = m[0].match(/([一二三四五六七八1-8])位/)[1];
          var width = Number(widthText) || '一二三四五六七八'.indexOf(widthText) + 1;
          n = (1 << width) - 1;
          if (/高/.test(m[0])) n <<= 8 - width;
          if (/清零/.test(m[0])) n ^= 255;
          op = 'AND';
        } else {
          op = 'NOT';
        }
        operations.push({ op: op, value: n });
        labels.push(m[0]);
      }
      pending = pending.concat(operations);
      var dest = /(?:送到|送给|送入|输出到|输出至|写入|送至|送往|送)(.*)/i.exec(clause);
      if (!dest) return;
      var names = { led: /led|灯组|pb口/i, dac: /dac|tlc7528/i, sram_write: /sram/i, uart_tx: /8251|串口/i, seg: /数码管/ };
      var targets = outputs.filter(function (name) { return names[name].test(dest[1]); });
      if (!targets.length) return;
      if (routed && /上述结果|处理结果|上一步|中间结果/.test(clause)) gaps.push('请核对后续输出引用的中间结果：' + clause);
      routed = true;
      targets.forEach(function (name) {
        if (branches[name]) gaps.push('请核对多次输出到同一设备的顺序：' + clause);
        branches[name] = pending.slice();
      });
      pending = [];
    });
    if (routed && pending.length) gaps.push('请核对末尾数据运算对应的输出设备');
    if (!routed) steps = pending;
    if (routed && labels.length && outputs.some(function (name) { return !branches[name]; })) {
      gaps.push('部分输出设备的数据来源尚未确认，请核对原值与处理值的分配');
    }
    return { steps: steps, branches: branches, gaps: gaps, label: labels.join('、') };
  }

  // 线性物理标度单阈值比较（如 0~5V 对应 0~100℃、高于 60℃ 报警）
  function scaledAlarmRule(text) {
    var scaleM = /对应\s*(\d+(?:\.\d+)?)\s*(?:~|～|-|至|到)\s*(\d+(?:\.\d+)?)\s*(摄氏度|度|℃|%|cm|mm|rpm)/i.exec(text);
    if (!scaleM) return null;
    var lo = Number(scaleM[1]), hi = Number(scaleM[2]), unit = scaleM[3];
    if (!isFinite(lo) || !isFinite(hi) || hi <= lo) return null;
    var operators = {
      '大于': 'JA', '高于': 'JA', '超过': 'JA', '>': 'JA',
      '不小于': 'JAE', '不低于': 'JAE', '至少': 'JAE', '大于等于': 'JAE', '>=': 'JAE', '≥': 'JAE',
      '小于': 'JB', '低于': 'JB', '<': 'JB',
      '不超过': 'JBE', '不高于': 'JBE', '至多': 'JBE', '小于等于': 'JBE', '<=': 'JBE', '≤': 'JBE'
    };
    var rel = /(大于等于|小于等于|不小于|不低于|不超过|不高于|大于|高于|超过|至少|小于|低于|至多|>=|<=|[<>≥≤])\s*(\d+(?:\.\d+)?)\s*(?:摄氏度|度|℃|%|cm|mm|rpm)/i.exec(text);
    if (!rel || /回差|滞回|分档|三档/.test(text)) return null;
    var physVal = Number(rel[2]);
    if (!isFinite(physVal) || physVal < lo || physVal > hi) return null;
    var thrByte = Math.max(0, Math.min(255, Math.round(((physVal - lo) / (hi - lo)) * 255)));
    var tail = text.slice(rel.index + rel[0].length);
    var arms = tail.split(/否则|其余(?:情况)?|其他(?:情况)?/);
    if (arms.length !== 2) return null;
    function parseLamp(clause) {
      var actions = clause.match(/全灭|灭灯|熄灭|全亮|(?:点亮|亮)\s*d[0-7]/gi);
      if (!actions || actions.length !== 1) return null;
      return /^(?:全灭|灭灯|熄灭)$/.test(actions[0]) ? 0 : actions[0] === '全亮' ? 255 : (1 << Number(actions[0].slice(-1)));
    }
    var hit = parseLamp(arms[0]), miss = parseLamp(arms[1]);
    if (hit === null || miss === null) return null;
    return {
      kind: 'threshold', thr: thrByte, jump: operators[rel[1]], hiVal: hit, loVal: miss,
      label: '线性标度[' + lo + '..' + hi + unit + '] ' + rel[1] + physVal + unit + ' → 换算采样码 ' + window.tdxEngine.formatAsmHex(thrByte, 2)
    };
  }

  // 单一字节比较。把关系、阈值和两支的灯码一起解析，避免只替换 CMP 常量。
  function byteAlarmRule(text) {
    var operators = {
      '大于':'JA', '高于':'JA', '超过':'JA', '>':'JA',
      '不小于':'JAE', '不低于':'JAE', '至少':'JAE', '大于等于':'JAE', '大于或等于':'JAE', '>=':'JAE', '≥':'JAE',
      '小于':'JB', '低于':'JB', '<':'JB',
      '不超过':'JBE', '不高于':'JBE', '至多':'JBE', '小于等于':'JBE', '小于或等于':'JBE', '<=':'JBE', '≤':'JBE',
      '等于':'JE', '==':'JE', '不等于':'JNE', '!=':'JNE', '≠':'JNE'
    };
    var relation = /(大于或等于|小于或等于|大于等于|小于等于|不小于|不低于|不超过|不高于|不等于|大于|高于|超过|至少|小于|低于|至多|等于|>=|<=|!=|==|[<>≥≤≠])\s*(0x[0-9a-f]+|[0-9a-f]+h|\d+)(?![\da-z.伏度℃%次秒档])/gi;
    var match = relation.exec(text);
    if (!match || relation.exec(text) || /摄氏|温度|标度|对应\s*\d+\s*[~～\-至到]\s*\d+|连续\s*(?:[2-9]|[一二三四五六七八九十])|均值|平均|分档|回差|滞回|累计|保持|闪烁|延时|多次|翻转|取反|异或|先前|上一次/.test(text)) return null;
    var tail = text.slice(match.index + match[0].length);
    var arms = tail.split(/否则|其余(?:情况)?|其他(?:情况)?/);
    if (arms.length !== 2) return null;
    function lampValue(clause) {
      var hexOut = clause.match(/(?:输出|显示|送出|点亮|写入)\s*(0x[0-9a-f]+|[0-9a-f]+h)\b/gi);
      if (hexOut && hexOut.length === 1 && !/d[0-7]/i.test(clause)) {
        var hv = parseByteLiteral(hexOut[0].replace(/^[^0-9a-fx]+/i, ''));
        if (!isNaN(hv) && hv >= 0 && hv <= 255) return hv;
      }
      var actions = clause.match(/全灭|灭灯|熄灭|全亮|(?:点亮|亮)\s*d[0-7]/gi);
      if (!actions || actions.length !== 1 || /d[0-7]\s*(?:和|与|、|及|同时|至|到|~|-)/i.test(clause)) return null;
      return /^(?:全灭|灭灯|熄灭)$/.test(actions[0]) ? 0 : actions[0] === '全亮' ? 255 : 1 << Number(actions[0].slice(-1));
    }
    var hit = lampValue(arms[0]), miss = lampValue(arms[1]);
    var value = /h$/i.test(match[2]) ? parseInt(match[2], 16) : Number(match[2]);
    if (value > 255 || hit === null || miss === null) return null;
    return { kind: 'threshold', thr: value, jump: operators[match[1]], hiVal: hit, loVal: miss, label: match[0] };
  }

  function extractUniversalPipelineSpec(seg, text, found) {
    var coreRaw = String(seg.coreText || seg.matchText || '');
    var coreNorm = canonicalizeDomainText(stripNonPeripheralContext(requirementText(coreRaw)));
    // 严格诚实守门：遇到多阶段复杂状态机/高级算法/多档分段/连续防抖/串口故障协议/专用交互应用时，不强行伪装完全合成
    if (/中值|中位数|排序|冒泡|滑动平均|算术平均|平均值|均值|去掉最大|回差|滞回|双阈值|(?:降到|低于|小于)[^，,。；;\n]{0,16}才(?:熄灭|灭|关闭)|来回切换|交替切换|切换(?:显示)?模式|两种模式[^，,。；;\n]{0,8}切换|模式\s*0[^。；;\n]{0,28}模式\s*1|三档|分级|多档|连续\s*(?:[二两三四五六七八九十]|\d+)\s*次|清零计数|超时重发|重发|校验错误|奇偶错误|帧错误|溢出错误|密码|计算器|电子琴|音符|交通灯|红绿灯|倒计时|秒表|电子钟|流水灯|跑马灯|抢占|优先级|双中断|两路独立中断|退格|清屏|方波|三角波|锯齿波|正弦波|阶梯波|波形|回环|自收自发|自发自收|非规则字|奇地址|规则字|学号|忙标志|防重入|连续超阈|收到\s*['"‘“]?[a-z0-9+\-]['"’”]?\s*时[^。；;\n]{0,28}收到\s*['"‘“]?[a-z0-9+\-]['"’”]?\s*时/i.test(coreNorm)) {
      return null;
    }

    var hasPit = found.indexOf(0) >= 0;
    var hasPic = found.indexOf(1) >= 0;
    var hasLed = found.indexOf(3) >= 0;
    var hasAdc = found.indexOf(4) >= 0;
    var hasDac = found.indexOf(5) >= 0;
    var hasSeg = found.indexOf(6) >= 0;
    var hasKey = found.indexOf(7) >= 0;
    var hasSw = found.indexOf(8) >= 0;
    var hasUart = found.indexOf(9) >= 0;
    var hasSram = found.indexOf(10) >= 0;
    var hasPulse = found.indexOf(11) >= 0;
    // 1. 解析触发源（Trigger）
    var trigger = 'poll';
    var irqNum = 7;
    var keyName = 'KK1';
    var periodSec = secondsIn(coreNorm);
    var hasEocIrq = hasAdc && hasPic && !hasPulse && !hasPit &&
      (/(?:eoc[^，,。；;\n]{0,24}(?:mir[67]|irq[67]|ir[67]|8259|中断)|转换完成[^，,。；;\n]{0,24}(?:中断|ir[67]|mir[67])|中断(?:服务程序)?[^，,。；;\n]{0,20}(?:读|采).{0,10}adc)/.test(coreNorm));
    var hasEocPoll = hasAdc && !hasEocIrq && /(?:pc0[^，,。；;\n]{0,16}eoc|eoc[^，,。；;\n]{0,16}pc0|查询\s*eoc)/.test(coreNorm);
    var hasPitPeriodic = hasPit && (periodSec !== null || /定时(?:中断|采样|触发|读取|发送)|周期(?:采样|触发)|每(?:隔)?\s*(?:半|\d)/.test(coreNorm));
    // 矩阵键盘与 ADC/拨码/CH0定时/单脉冲并用时属于复杂控制状态机（仅 8251 附带的 8254 CH2 波特率时钟不冲突）
    if (hasKey && (hasAdc || hasSw || hasPitPeriodic || hasPulse)) return null;

    if (hasEocIrq) {
      trigger = 'eoc_irq';
      if (/\b(?:mir6|irq6|ir6)\b/.test(coreNorm) && !/\b(?:mir7|irq7|ir7)\b/.test(coreNorm)) irqNum = 6;
      else if (/eoc[^，,。；;\n]{0,24}(?:mir6|irq6|\bir6\b)/.test(coreNorm)) irqNum = 6;
    } else if (hasPitPeriodic) {
      trigger = 'pit_irq';
      if (periodSec === null) periodSec = 1;
      if (/\b(?:mir6|irq6|ir6)\b/.test(coreNorm) && !/\b(?:mir7|irq7|ir7)\b/.test(coreNorm)) irqNum = 6;
      else if (/(?:8254|out0|定时)[^，,。；;\n]{0,20}(?:mir6|irq6|\bir6\b)/.test(coreNorm)) irqNum = 6;
    } else if (hasPulse) {
      trigger = 'key_irq';
      keyName = /kk2/.test(coreNorm) && !/kk1/.test(coreNorm) ? 'KK2' : 'KK1';
      if (/\b(?:mir6|irq6|ir6)\b/.test(coreNorm) && !/\b(?:mir7|irq7|ir7)\b/.test(coreNorm)) irqNum = 6;
      else if (/kk[12]\+?[^，,。；;\n]{0,16}(?:mir6|irq6|\bir6\b)/.test(coreNorm)) irqNum = 6;
    } else if (hasEocPoll) {
      trigger = 'eoc_poll';
    }

    // 若题面明确提到 8259 中断但未识别到任何中断触发方式，不硬拼
    if (hasPic && trigger === 'poll') return null;

    // 2. 解析主输入（Input）与输出列表（Outputs）
    var hostToUart = hasUart && (/(?:上位机|pc|终端|电脑)[^，,。；;\n]{0,20}(?:给|向)\s*(?:8251\s*串口|串口\s*8251|8251|串口)\s*发/.test(coreNorm) ||
      /(?:上位机|pc|终端|电脑)[^。；;\n]{0,16}(?:通过|经|用)\s*(?:8251\s*串口|串口\s*8251|8251|串口)\s*发[^。；;\n]{0,24}(?:收到|接收)/.test(coreNorm));
    var uartRxCue = hasUart && (hostToUart || /(?:串口|8251)[^，,。；;\n]{0,16}(?:接收|收到|读入|输入)|(?:接收|收到)(?:来自)?(?:串口|8251|上位机)/.test(coreNorm));
    var uartTxCue = hasUart && (/(?:串口|8251)[^，,。；;\n]{0,24}(?:发送|上传|发给|输出|回发|回传)|(?:经|通过|用)\s*(?:8251|串口)[^，,。；;\n]{0,20}(?:发送|上传|发)|(?:十六进制|hex)\s*ascii\s*发/.test(coreNorm) && !(uartRxCue && !/上传|回发|回传|发给\s*(?:上位机|pc|终端)|发回/.test(coreNorm)));
    var sramReadCue = hasSram && /(?:从\s*sram|读(?:取|出)?\s*sram|sram[^，,。；;\n]{0,14}(?:读取|读出|播发|播放|依次读))/.test(coreNorm);
    var sramWriteCue = hasSram && !sramReadCue;
    var pcKeyCue = !hasKey && !hasAdc && !hasSw && !uartRxCue && !sramReadCue &&
      /(?:(?:从\s*)?(?:pc|主机|微机|电脑)?\s*键盘\s*(?:输入|键入|读入|按下)|(?:pc|主机|电脑)\s*键盘[^，,。；;\n]{0,12}(?:输入|控制|选择)|键盘输入\s*(?:0\s*[~-～到至]\s*[9f]|数字|字符|字母|十六进制))/i.test(coreNorm) &&
      !/(?:4\s*[x×*]\s*4|矩阵|小键盘)/.test(coreNorm);

    var input = null;
    if (hasKey && !uartRxCue && !sramReadCue) input = 'keypad';
    else if (pcKeyCue) input = 'pc_key';
    else if (hasAdc) input = 'adc';
    else if (uartRxCue && !hasSw) input = 'uart_rx';
    else if (uartRxCue && hasSw && /(?:开关|k[0-7])[^，,。；;\n]{0,18}(?:门控|使能|决定|控制|切换|选择|=0|=1)/.test(coreNorm)) input = 'uart_rx';
    else if (sramReadCue) input = 'sram_read';
    else if (hasSw) input = 'sw';
    else if (uartRxCue) input = 'uart_rx';
    if (!input) return null;

    var outputs = [];
    if (hasLed) outputs.push('led');
    if (hasDac) outputs.push('dac');
    if (hasSeg && (!hasLed || (!hasSw && !hasKey && !hasEocPoll))) outputs.push('seg');
    if (sramWriteCue) outputs.push('sram_write');
    if (uartTxCue || (hasUart && input !== 'uart_rx')) outputs.push('uart_tx');
    if (/(?:屏幕|控制台)[^，,。；;\n]{0,12}(?:显示|打印|输出)|(?:显示|打印)[^，,。；;\n]{0,10}(?:到|在)\s*(?:屏幕|控制台)/.test(coreNorm)) {
      outputs.push('screen');
    }
    if (!outputs.length) return null;

    // 3. 解析数据处理/开关控制积木（Transform）
    var transform = { kind: 'raw' };
    var transformLabel = '原样直通';

    // 3a. 两位开关四态控制（如 K1K0 / K7K6）
    var pairSwM = /k([1-7])\s*[,，、/与和]?\s*k([0-6])\b/.exec(coreNorm);
    var parsed4 = {};
    if (hasSw && (pairSwM || /(?:00|01|10|11)[^0-9]{0,20}(?:00|01|10|11)/.test(coreNorm))) {
      var lines4 = coreRaw.split(/\r?\n/);
      var stMap4 = { '00': 0, '01': 1, '10': 2, '11': 3 };
      for (var li4 = 0; li4 < lines4.length; li4 += 1) {
        var cur4 = lines4[li4].replace(/^\s+|\s+$/g, '');
        var row4 = /^(?:k[0-7]\s*k[0-7]\s*(?:=|为)?\s*)?(00|01|10|11)\b(?:\s*[:：→\-\s]\s*(.*))?$/i.exec(cur4);
        if (row4) {
          var d4 = row4[2] || ((lines4[li4 + 1] || '') + ' ' + (lines4[li4 + 2] || ''));
          var a4 = classifyUniversalAction(d4);
          if (a4) parsed4[stMap4[row4[1]]] = a4;
        } else {
          var inl4 = /(?:k[0-7]\s*k[0-7]\s*(?:=|为)?\s*|状态\s*)?(00|01|10|11)(?:\s*(?:时|[:：→-])\s*|\s*(?=(?:所有|全[亮灭]|熄灭|灭灯|显示|输出|保留|按位|取反|反码|高\s*[4四]|低\s*[4四]|完整|原样|原码|直接|value|not|00h|0?ffh|0?0fh|0?f0h)))([^，,。；;\n]+)/gi;
          var im4;
          while ((im4 = inl4.exec(cur4))) {
            var ia4 = classifyUniversalAction(im4[2]);
            if (ia4) parsed4[stMap4[im4[1]]] = ia4;
          }
        }
      }
    }
    if (Object.keys(parsed4).length >= 2) {
      var acts4 = ['off', 'low4', 'high4', 'full'];
      for (var k4 = 0; k4 < 4; k4 += 1) if (parsed4[k4]) acts4[k4] = parsed4[k4];
      var hi4 = pairSwM && Number(pairSwM[1]) === Number(pairSwM[2]) + 1 ? Number(pairSwM[1]) : 1;
      var lo4 = pairSwM && Number(pairSwM[1]) === Number(pairSwM[2]) + 1 ? Number(pairSwM[2]) : 0;
      transform = { kind: 'sw_mode4', hiBit: hi4, loBit: lo4, actions: acts4 };
      transformLabel = 'K' + hi4 + 'K' + lo4 + ' 四态控制(' + acts4.join('/') + ')';
    }

    // 3b. 单开关二选一 / 开关门控（如 K0=0 灭灯/原码，K0=1 输出高4位/取反）
    if (transform.kind === 'raw' && hasSw) {
      var bit0M = /k([0-7])\s*(?:=|为)\s*0\s*(?:时|则)?\s*([^，,。；;\n]+)/i.exec(coreNorm);
      var bit1M = /k([0-7])\s*(?:=|为)\s*1\s*(?:时|则)?\s*([^，,。；;\n]+)/i.exec(coreNorm);
      if (bit0M && bit1M && bit0M[1] === bit1M[1]) {
        var bIdx = Number(bit0M[1]);
        var a0 = classifyUniversalAction(bit0M[2]);
        var a1 = classifyUniversalAction(bit1M[2]);
        if (a0 === 'off' && a1 && a1 !== 'off') {
          transform = { kind: 'sw_gate', bit: bIdx, activeLow: false, onAction: a1 };
          transformLabel = 'K' + bIdx + ' 门控(K' + bIdx + '=0 灭灯, K' + bIdx + '=1 ' + a1 + ')';
        } else if (a1 === 'off' && a0 && a0 !== 'off') {
          transform = { kind: 'sw_gate', bit: bIdx, activeLow: true, onAction: a0 };
          transformLabel = 'K' + bIdx + ' 门控(K' + bIdx + '=1 灭灯, K' + bIdx + '=0 ' + a0 + ')';
        } else if (a0 && a1 && a0 !== a1) {
          transform = { kind: 'sw_mode2', bit: bIdx, lowAction: a0, highAction: a1 };
          transformLabel = 'K' + bIdx + ' 二态切换(' + a0 + '/' + a1 + ')';
        }
      } else if (/(?:门控|使能)/.test(coreNorm)) {
        var gBitM = /k([0-7])\b/.exec(coreNorm);
        if (gBitM) {
          var gAct = classifyUniversalAction(coreNorm) || 'full';
          if (gAct === 'off') gAct = 'full';
          transform = { kind: 'sw_gate', bit: Number(gBitM[1]), activeLow: false, onAction: gAct };
          transformLabel = 'K' + gBitM[1] + ' 门控(' + gAct + ')';
        }
      } else if (input !== 'sw') {
        var swSelM = /k([0-7])[^，,。；;\n]{0,16}(?:原码|原样)[^，,。；;\n]{0,12}(?:取反|反码)/.exec(coreNorm);
        if (swSelM) {
          transform = { kind: 'sw_mode2', bit: Number(swSelM[1]), lowAction: 'full', highAction: 'inv' };
          transformLabel = 'K' + swSelM[1] + ' 切换原码/取反';
        }
      }
    }

    // 3c. 单阈值判断（十六进制、线性物理标度或电压值）
    if (transform.kind === 'raw' && hasLed && (hasAdc || hasSw || hasUart)) {
      var alarmRule = byteAlarmRule(coreNorm) || (hasAdc ? scaledAlarmRule(coreNorm) : null);
      if (alarmRule) {
        transform = alarmRule;
        transformLabel = alarmRule.label + '，命中与未命中灯码分别为 ' +
          window.tdxEngine.formatAsmHex(alarmRule.hiVal, 2) + ' / ' + window.tdxEngine.formatAsmHex(alarmRule.loVal, 2);
      }
    }
    if (transform.kind === 'raw' && /(?:阈值|超过|大于|高于|不低于|低于|小于|越限|报警)/.test(coreNorm)) {
      var thrVal = null;
      var hexThrM = /(?:阈值|超过|大于|高于|不低于|低于|小于|>=|≥|<=|≤)\s*0?([0-9a-f]{2})h\b/i.exec(coreNorm);
      if (hexThrM) thrVal = parseInt(hexThrM[1], 16);
      else {
        var vThr = voltIn(coreNorm);
        if (vThr !== null && vThr >= 0.1 && vThr <= 4.95) thrVal = Math.max(1, Math.min(254, Math.round((vThr * 255) / 5)));
      }
      if (thrVal !== null) {
        var isBelow = /(?:低于|小于|不超过|<=|≤)\s*(?:0?[0-9a-f]{2}h|\d+(?:\.\d+)?\s*(?:v|伏))[^，,。；;\n]{0,24}(?:全亮|点亮|报警|亮\s*d[0-7])/i.test(coreNorm);
        var lampBitM = /(?:报警|越限|超过|大于|高于|低于|小于)[^，,。；;\n]{0,24}(?:点亮|亮)\s*d([0-7])\b/i.exec(coreNorm);
        var hiOut = lampBitM ? (1 << Number(lampBitM[1])) : 0xFF;
        var hexFmt = window.tdxEngine.formatAsmHex;
        transform = { kind: 'threshold', thr: thrVal, below: isBelow, hiVal: hiOut, loVal: 0x00 };
        transformLabel = '阈值判断(' + (isBelow ? '<=' : '>=') + hexFmt(thrVal, 2) + ' → ' + hexFmt(hiOut, 2) + ')';
      }
    }

    // 3d. 算术/位运算变换（异或 / 取反 / 半字节交换 / 掩码 / 加减常量）
    if (transform.kind === 'raw') {
      var hexFmt2 = window.tdxEngine.formatAsmHex;
      var xorM = /(?:异或|xor)\s*0?([0-9a-f]{2})h\b/i.exec(coreNorm);
      var addM = /(?:加上|加\s*\+?|\+)\s*0?([0-9a-f]{2})h\b/i.exec(coreNorm);
      var subM = /(?:减去|减\s*-?)\s*0?([0-9a-f]{2})h\b/i.exec(coreNorm);
      if (xorM) {
        transform = { kind: 'xor', mask: parseInt(xorM[1], 16) };
        transformLabel = '异或 ' + hexFmt2(transform.mask, 2);
      } else if (/高低[4四]位(?:互换|交换)|半字节(?:互换|交换)|交换高低/.test(coreNorm)) {
        transform = { kind: 'swap_nibble' };
        transformLabel = '高低半字节交换';
      } else if (/按位取反|取反后|取反(?:输出|发送|送|写)/.test(coreNorm)) {
        transform = { kind: 'not' };
        transformLabel = '按位取反';
      } else if (/低\s*[4四]\s*位|0?0fh\b/.test(coreNorm) && !/高\s*[4四]\s*位/.test(coreNorm)) {
        transform = { kind: 'mask_low4' };
        transformLabel = '保留低 4 位(AND 0FH)';
      } else if (/高\s*[4四]\s*位|0?f0h\b/.test(coreNorm) && !/低\s*[4四]\s*位/.test(coreNorm)) {
        var shiftHi = /右移|移到低|移至低/.test(coreNorm) && !/不(?:进行)?移位|原位/.test(coreNorm);
        transform = { kind: shiftHi ? 'mask_high4_shift' : 'mask_high4' };
        transformLabel = shiftHi ? '高 4 位右移至低 4 位' : '保留高 4 位(AND 0F0H)';
      } else if (addM) {
        transform = { kind: 'add', delta: parseInt(addM[1], 16) };
        transformLabel = '加 ' + hexFmt2(transform.delta, 2);
      } else if (subM) {
        transform = { kind: 'sub', delta: parseInt(subM[1], 16) };
        transformLabel = '减 ' + hexFmt2(transform.delta, 2);
      }
    }

    var flow = parseByteFlow(coreNorm, outputs);
    var flowGaps = flow.gaps;
    if (input === 'adc') {
      var pins = coreNorm.match(/\bin[0-7]\b/g) || [];
      if (pins.some(function (pin) { return pin !== pins[0]; }) ||
          /(?:多|双|[二三四五六七八2-8])(?:路|通道)|逐(?:路|通道)|轮询各通道/.test(coreNorm)) {
        flowGaps.push('当前只读取一个固定 ADC 通道；逐通道切换和扫描尚未实现。');
      }
      if (/(?:最大|最小)(?:值|码)|峰值|极值/.test(coreNorm)) {
        flowGaps.push('程序没有保存并比较历次采样的极值。' +
          (/并列|相等|相同时/.test(coreNorm) ? '并列时选择哪个通道也尚未实现。' : ''));
      }
      if (/转换完成后|等待转换完成/.test(coreNorm) && trigger !== 'eoc_irq' && trigger !== 'eoc_poll') {
        flowGaps.push('程序按固定延时读数；没有检测转换完成信号。');
      }
    }
    if (flow.label && /^(raw|xor|not|mask_high4|mask_low4|swap_nibble|add|sub)$/.test(transform.kind)) {
      transform = { kind: 'byte_flow', flow: flow };
      transformLabel = flow.label;
    } else if (flow.label && transform.kind !== 'raw' && /先|再|然后/.test(coreNorm)) {
      flowGaps.push('请核对条件判断与各步数据运算的执行顺序');
    }
    if (/乘以|除以|逆序|只在|仅当|仅在|才(?:输出|发送)|上一次|前一次|饱和|限幅|否则|分别/.test(coreNorm) &&
        !/^(sw_mode2|sw_mode4|sw_gate|threshold)$/.test(transform.kind)) {
      var clausesToReview = coreRaw.split(/[，,。；;\n]/).filter(function (clause) {
        return /乘以|除以|逆序|只在|仅当|仅在|才(?:输出|发送)|上一次|前一次|饱和|限幅|否则|分别/.test(clause);
      });
      flowGaps.push('尚需核对这项要求：' + clausesToReview.join('，'));
    }

    // 4. 汇总全部外设参数
    var slots = extractAllSlots(text, coreNorm);
    var sramOffM = /8000h?\s*:\s*([0-9a-f]{3,4})h?\b/i.exec(coreNorm);
    var sramCntM = /(?:连续|共|写|读|存|放)?\s*(\d+)\s*(?:个)?\s*字节/.exec(coreNorm);
    var uartHex = /十六进制\s*ascii|两位(?:大写)?十六进制|hex\s*ascii|转成?两位十六进制/i.test(coreNorm);
    var uartCr = /回车|\bcr\b|0dh/i.test(coreNorm);
    var wantsVoltSeg = hasAdc && /(?:x\.xx\s*v|电压(?:值|表)?|显示[^，,。；;\n]{0,10}伏|\d+\.\d+\s*v)/i.test(coreNorm);
    var wantsHexSeg = /十六进制|hex/i.test(coreNorm);
    var segMode = (wantsVoltSeg && wantsHexSeg) ? 'hex_volt' :
      (wantsVoltSeg ? 'volt' : ((/十进制|dec|3\s*位/.test(coreNorm) && !wantsHexSeg) ? 'dec3' : 'hex2'));

    var pcExitM = /按\s*['"‘“]?([a-z])['"’”]?\s*(?:键)?\s*退出/i.exec(coreRaw || text || coreNorm);
    var pcKeyMode = /ascii|字母|任意字符/i.test(coreNorm) ? 'ascii' : (/0\s*[~-～到至]\s*f|十六进制/i.test(coreNorm) ? 'hex' : 'digit');

    return {
      kind: 'universal_pipeline',
      trigger: trigger,
      irqNum: irqNum,
      keyName: keyName,
      periodSec: periodSec,
      input: input,
      pcKeyMode: pcKeyMode,
      exitKey: pcExitM ? pcExitM[1].toUpperCase() : null,
      adcChannel: adcChannelIn(coreNorm),
      transform: transform,
      transformLabel: transformLabel,
      outputs: outputs,
      baud: baudIn(coreNorm) || 9600,
      frameMode: frameIn(coreNorm) || '8N1',
      uartHexAscii: uartHex,
      uartAppendCr: uartCr,
      sramOff: sramOffM ? parseInt(sramOffM[1], 16) : 0x0100,
      sramCount: sramCntM ? Number(sramCntM[1]) : 16,
      sramRing: /环形|循环覆[盖写]|覆盖最旧/.test(coreNorm),
      segMode: segMode,
      slots: slots,
      gaps: flowGaps
    };
  }

  function extractSmartScaffoldSpec(seg, text, found) {
    var coreNorm = stripNonPeripheralContext(requirementText(seg.coreText || seg.matchText || ''));
    // 若题面属于 5 子系统固定资源核对测试（同时含键盘+数码管+串口+ADC+SRAM 且指定双 IRQ），保持原有接线冲突诊断
    var irqLinks = specifiedIrqLinks(text);
    var is5Subsys = found.indexOf(4) >= 0 && found.indexOf(6) >= 0 && found.indexOf(7) >= 0 && found.indexOf(9) >= 0 && found.indexOf(10) >= 0;
    if (irqLinks.length >= 2 && is5Subsys) return null;
    var dualIrq = irqLinks.length >= 2 || (/\b(?:mir6|irq6|ir6)\b/.test(coreNorm) && /\b(?:mir7|irq7|ir7)\b/.test(coreNorm));
    var slots = extractAllSlots(text, coreNorm);
    var irqNum = (/\b(?:mir6|irq6|ir6)\b/.test(coreNorm) && !/\b(?:mir7|irq7|ir7)\b/.test(coreNorm)) ? 6 : 7;
    var sramOffM = /8000h?\s*:\s*([0-9a-f]{3,4})h?\b/i.exec(coreNorm);
    var wantsScreen = /屏幕|控制台|显示字符|打印|输出字符|界面输出/.test(coreNorm);
    var wantsVoltSeg = found.indexOf(4) >= 0 && found.indexOf(6) >= 0 && /(?:x\.xx\s*v|电压(?:值|表)?|显示[^，,。；;\n]{0,10}伏|\d+\.\d+\s*v)/i.test(coreNorm);
    var hostToUart = found.indexOf(9) >= 0 && (/(?:上位机|pc|终端|电脑)[^，,。；;\n]{0,20}(?:给|向)\s*(?:8251\s*串口|串口\s*8251|8251|串口)\s*发/.test(coreNorm) ||
      /(?:上位机|pc|终端|电脑)[^。；;\n]{0,16}(?:通过|经|用)\s*(?:8251\s*串口|串口\s*8251|8251|串口)\s*发[^。；;\n]{0,24}(?:收到|接收)/.test(coreNorm));
    var uartRx = found.indexOf(9) >= 0 && (hostToUart || /(?:串口|8251)[^，,。；;\n]{0,16}(?:接收|收到|读入)|(?:接收|收到)(?:来自)?(?:串口|8251|上位机)/.test(coreNorm)) && !/上传|回发|回传|发回/.test(coreNorm);
    return {
      kind: 'smart_scaffold',
      modules: found.slice(),
      slots: slots,
      irqNum: irqNum,
      dualIrq: dualIrq,
      adcChannel: adcChannelIn(coreNorm),
      periodSec: secondsIn(coreNorm) || 0.5,
      baud: baudIn(coreNorm) || 9600,
      frameMode: frameIn(coreNorm) || '8N1',
      sramOff: sramOffM ? parseInt(sramOffM[1], 16) : 0x0100,
      wantsScreen: wantsScreen,
      uartRx: uartRx,
      segMode: wantsVoltSeg ? 'volt' : 'hex2',
      gaps: []
    };
  }

  function moduleName(index) {
    return hardware[index][0];
  }

  // 导出给自动化测试和跨模块调用
  window.tdxRecognizeAnalyze = analyze;
  window.tdxTemplateWiring = function (id) {
    ensureCatalog();
    var recipe = recipeById[id];
    if (!recipe) return null;
    var source = window.tdxAsmSources[id];
    return templateWiring(recipe, window.tdxEngine.inspectTemplate(id, source), source);
  };

  var $ = function (id) { return document.getElementById(id); };
  var all = function (selector) { return Array.prototype.slice.call(document.querySelectorAll(selector)); };
  if (!$('problem')) return;

  var current;
  var checkedWires = Object.create(null);
  var openGroups = Object.create(null);
  var renderedQuestion = '';
  var selectedWireKey = '';
  var restoreCodeScroll = null;
  var assetRoot = 'assets/';
  var input = $('problem');

  function node(tag, text, css) {
    var element = document.createElement(tag);
    element.textContent = text || '';
    if (css) element.className = css;
    return element;
  }

  function svgIcon(symbolId) {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('class', 'icon');
    svg.setAttribute('aria-hidden', 'true');
    var use = document.createElementNS(ns, 'use');
    use.setAttribute('href', '#' + symbolId);
    use.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', '#' + symbolId);
    svg.appendChild(use);
    return svg;
  }

  function put(id, text) {
    var el = $(id);
    if (el) el.textContent = text;
  }

  var moduleDisplayLabels = {
    0: ['8254 定时器', 'i-chip'],
    1: ['8259 中断', 'i-chip'],
    2: ['8255 并口', 'i-chip'],
    3: ['LED 输出', 'i-bulb'],
    4: ['ADC0809 采样', 'i-chip'],
    5: ['TLC7528 数模', 'i-chip'],
    6: ['数码管显示', 'i-grid-4'],
    7: ['矩阵键盘', 'i-grid-4'],
    8: ['拨码开关', 'i-layers'],
    9: ['8251 串口', 'i-chip'],
    10: ['外扩 SRAM', 'i-chip'],
    11: ['单脉冲按键', 'i-clock']
  };

  function blank(result) {
    $('result-body').hidden = true;
    $('recognition-form').hidden = false;
    $('rec-no-match').hidden = !result;
    document.body.setAttribute('data-rec-state', 'input');
    if (!result) return;
    put('rec-no-match-title', result.reasonTitle || (result.blockedReason ? '请核对题目参数' : '暂未匹配到题型'));
    put('rec-no-match-message', result.blockedReason || (result.outsidePeripheral ?
      '暂无「' + result.outsidePeripheral + '」对应的实验模板。' : '请补充芯片型号、输入和输出要求，再试一次。'));
    $('rec-no-match-close').focus();
  }

  function dismissNoMatch() {
    $('rec-no-match').hidden = true;
    input.focus();
  }

  function wireKey(row) {
    return JSON.stringify(row);
  }

  function groupLabel(row) {
    var names = window.tdxLibraryWiring.displayRow(row);
    if (row[0] === '系统总线' || /^(?:IOY[0-3]|MY0)$/.test(row[2])) {
      return names[1] + ' · 系统总线' + (row[1] === '辅助 ADC' ? '（示波器辅助电路）' : '');
    }
    if (row[1] === '8254 定时器' && /^CLK/.test(row[3])) return '8254单元 · 时钟输入';
    if (row[0] === '8254 定时器' && /^MIR/.test(row[3])) return '8254单元 · 中断输出';
    if (row[1] === '8254 定时器' && /^GATE/.test(row[3])) return '8254单元 · 门控输入';
    if (row[1] === 'LED 灯组') return names[1] + ' · LED 输出';
    if (row[0] === '拨码开关') return names[0] + ' · 开关输入';
    return (names[0] || names[2]) + ' → ' + (names[1] || names[3]) +
      (row[1] === '辅助 ADC' ? '（示波器辅助电路）' : '');
  }

  function wiringGroups(result) {
    var byLabel = Object.create(null);
    var groups = [];
    result.wires.forEach(function (row, i) {
      var label = groupLabel(row);
      if (!byLabel[label]) {
        byLabel[label] = { label: label, entries: [] };
        groups.push(byLabel[label]);
      }
      byLabel[label].entries.push({ row: row, number: i + 1 });
    });
    if (isTimerLed(result)) {
      var order = ['8254单元 · 系统总线', '8254单元 · 时钟输入', '8254单元 · 中断输出',
        '8255单元 · 系统总线', '开关及LED显示单元 · LED 输出'];
      groups.sort(function (a, b) { return order.indexOf(a.label) - order.indexOf(b.label); });
    }
    var number = 0;
    groups.forEach(function (group) {
      group.entries.forEach(function (entry) { entry.number = ++number; });
    });
    return groups;
  }

  function figureForWire(row, result) {
    var endpoints = row[0] + ' ' + row[1];
    if (row[1] === '电子发声单元') return [14, '1-15'];
    if (result.recipe[0] === 'E06B2' && /8254|辅助 ADC/.test(endpoints)) return [66, '3-6-4'];
    if (result.recipe[0] === 'E07B1' && /8251|8254|辅助 ADC/.test(endpoints)) return [71, '3-7-6'];
    if (/8254/.test(endpoints) && !/^(?:CLK0|MIR7)$/.test(row[3]) && result.wires.some(function (part) {
      return part[1] === '8251 串口';
    })) return [72, '3-7-7'];
    if (/8254/.test(endpoints)) {
      return [66, /^CLK/.test(row[3]) && /时钟/.test(row[0]) ? '3-6-4' : '3-6-3'];
    }
    if (/数码管|矩阵键盘/.test(endpoints)) return [74, '3-8-3'];
    if (/LED|拨码开关/.test(endpoints)) return [48, '3-1-4'];
    if (/辅助 ADC|TLC7528/.test(endpoints)) return [63, '3-5-3'];
    if (/ADC0809/.test(endpoints)) return [60, '3-4-3'];
    if (/8251/.test(endpoints)) return [72, '3-7-7'];
    if (/SRAM/.test(endpoints)) return [50, '3-2-4'];
    if (/MIR/.test(row[3])) {
      var dual = result.wires.some(function (wireRow) { return wireRow[3] === 'MIR6'; });
      return dual ? [58, '3-3-4'] : [57, '3-3-2'];
    }
    if (/8255/.test(endpoints)) {
      return result.wires.some(function (wireRow) { return /数码管|矩阵键盘/.test(wireRow[1]); }) ? [74, '3-8-3'] : [48, '3-1-4'];
    }
    return result.recipe[7].length ? [result.recipe[7][0], ''] : null;
  }

  function setDiagramZoom(enlarged) {
    var button = $('rec-diagram-zoom');
    button.setAttribute('aria-pressed', String(enlarged));
    button.textContent = enlarged ? '还原' : '放大';
    $('rec-pin-visual').tabIndex = enlarged ? 0 : -1;
    toggleClass($('result-wiring').querySelector('.rec-wiring-grid'), 'is-enlarged', enlarged);
  }

  function renderWiringDiagram(result) {
    var wiring = window.tdxLibraryWiring;
    var timerLed = result.recipe[0] === 'E06O1' || isTimerLed(result);
    var groups = wiring.groups(result.wires, timerLed);
    var canvas = $('rec-pin-visual');
    var diagram = $('pin-diagram');
    diagram.innerHTML = wiring.diagram(result.wires, groups, timerLed);
    canvas.hidden = !diagram.firstChild;
    $('rec-diagram-zoom').hidden = canvas.hidden;
    $('rec-diagram-empty').hidden = !canvas.hidden;
    if (canvas.hidden) setDiagramZoom(false);
    toggleClass(canvas, 'library-timer-diagram', timerLed && diagram.children.length === 1);
    toggleClass(diagram, 'is-three-panel', diagram.children.length === 3);
  }

  function selectWiringRow(result, row) {
    selectedWireKey = row ? wireKey(row) : '';
    all('#pin-diagram [data-wire]').forEach(function (line) {
      var key = wireKey(result.wires[Number(line.getAttribute('data-wire'))]);
      line.setAttribute('class', 'lib-schematic-wire' +
        (key === selectedWireKey ? ' is-active' : '') + (checkedWires[key] ? ' is-checked' : ''));
    });
    all('#result-wire-list tr[data-wire-key]').forEach(function (tr) {
      var active = tr.getAttribute('data-wire-key') === selectedWireKey;
      toggleClass(tr, 'is-active', active);
      if (active) tr.setAttribute('aria-current', 'true');
      else tr.removeAttribute('aria-current');
    });
  }

  function checkWire() {
    var total = 0;
    var completed = 0;
    all('#result-wire-list .rec-wire-group').forEach(function (group) {
      var rows = group.querySelectorAll('input[type="checkbox"]');
      var count = 0;
      Array.prototype.forEach.call(rows, function (checkbox) { if (checkbox.checked) count += 1; });
      group.querySelector('.rec-group-progress').textContent = count + ' / ' + rows.length;
      toggleClass(group, 'is-complete', count === rows.length);
      toggleClass(group, 'is-started', count > 0);
      completed += count;
      total += rows.length;
    });
    $('result-wire-progress').innerHTML = '<strong>' + completed + '</strong> / ' + total;
    $('rec-progress-track').setAttribute('aria-valuemax', String(total || 1));
    $('rec-progress-track').setAttribute('aria-valuenow', String(completed));
    $('rec-progress-track').setAttribute('aria-valuetext', completed + ' / ' + total + ' 条已核对');
    $('rec-progress-fill').style.width = (total ? completed / total * 100 : 0) + '%';
  }

  function wireTable(result, group, scroll) {
    var wiring = window.tdxLibraryWiring;
    var table = node('table', '', 'rec-wire-table');
    table.setAttribute('aria-label', group.label);
    var head = document.createElement('thead');
    var trHead = document.createElement('tr');
    var first = wiring.displayRow(group.entries[0].row);
    var sharedFrom = first[0] && group.entries.every(function (entry) { return wiring.displayRow(entry.row)[0] === first[0]; });
    var sharedTo = first[1] && group.entries.every(function (entry) { return wiring.displayRow(entry.row)[1] === first[1]; });
    var fromHeading = sharedFrom ? '起点（' + first[0] + '）' : '起点';
    var toHeading = sharedTo ? '终点（' + first[1] + '）' : '终点';
    ['核对', '序号', fromHeading, '', toHeading].forEach(function (title, i) {
      var th = node('th', title);
      th.scope = 'col';
      if (i === 0 || i === 3) th.className = 'rec-wire-icon-col';
      if (i === 1) th.className = 'rec-wire-number-col';
      if (i === 0 || i === 3) th.setAttribute('aria-hidden', 'true');
      trHead.appendChild(th);
    });
    head.appendChild(trHead);
    table.appendChild(head);
    var tbody = document.createElement('tbody');
    group.entries.forEach(function (entry) {
      var row = entry.row;
      var names = wiring.displayRow(row);
      var key = wireKey(row);
      var tr = document.createElement('tr');
      tr.setAttribute('data-wire-key', key);
      var checkCell = node('td');
      var checkbox = node('input');
      checkbox.type = 'checkbox';
      checkbox.checked = Boolean(checkedWires[key]);
      var label = wiring.describe(row, ' 接 ');
      checkbox.setAttribute('aria-label', '核对 ' + label);
      checkbox.onclick = function (event) { event.stopPropagation(); };
      checkbox.onchange = function () {
        if (checkbox.checked) checkedWires[key] = true;
        else delete checkedWires[key];
        checkWire();
        selectWiringRow(result, row);
      };
      checkCell.appendChild(checkbox);
      tr.appendChild(checkCell);
      tr.appendChild(node('td', String(entry.number)));
      var fromCell = node('td');
      var selectWire = node('button', (sharedFrom || !names[0] ? '' : names[0] + ' ') + names[2], 'rec-select-wire');
      selectWire.type = 'button';
      selectWire.setAttribute('aria-label', '查看连接 ' + entry.number + '：' + label);
      fromCell.appendChild(selectWire);
      tr.appendChild(fromCell);
      var arrow = node('td');
      arrow.setAttribute('aria-hidden', 'true');
      arrow.appendChild(svgIcon('i-arrow'));
      tr.appendChild(arrow);
      tr.appendChild(node('td', (sharedTo || !names[1] ? '' : names[1] + ' ') + names[3]));
      tr.onclick = function () { selectWiringRow(result, row); };
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    scroll.appendChild(table);
    return tbody;
  }

  function renderWires(result) {
    var list = $('result-wire-list');
    var groups = wiringGroups(result);
    var retained = Object.create(null);
    result.wires.forEach(function (row) {
      var key = wireKey(row);
      if (checkedWires[key]) retained[key] = true;
    });
    checkedWires = retained;
    list.textContent = '';
    put('rec-schematic-title', result.inferred || result.wiringConflicts ? '参考接线图' : '完整接线图');
    var caveat = $('rec-wiring-caveat');
    caveat.hidden = !result.wiringNotes.length;
    caveat.textContent = result.wiringNotes.join(' ');
    groups.forEach(function (group, index) {
      var box = node('section', '', 'rec-wire-group');
      var head = node('button', '', 'rec-wire-group-toggle');
      var open = Object.prototype.hasOwnProperty.call(openGroups, group.label) ? openGroups[group.label] : index === 0;
      head.type = 'button';
      head.appendChild(svgIcon('i-chevron'));
      head.appendChild(node('strong', (index + 1) + '. ' + group.label + '（' + group.entries.length + ' 条）'));
      var status = node('span', '', 'rec-group-status');
      status.appendChild(svgIcon('i-check'));
      status.appendChild(node('span', '', 'rec-group-progress'));
      head.appendChild(status);
      box.appendChild(head);
      var content = node('div', '', 'rec-wire-group-content');
      content.id = 'rec-wires-' + index;
      head.setAttribute('aria-controls', content.id);
      var scroll = node('div', '', 'rec-wire-scroll');
      if (group.entries.length > 5) {
        scroll.tabIndex = 0;
        scroll.setAttribute('role', 'region');
        scroll.setAttribute('aria-label', group.label + '，可滚动');
      }
      var tbody = wireTable(result, group, scroll);
      content.appendChild(scroll);
      if (group.entries.length > 5) {
        var hint = node('p', '', 'rec-wire-scroll-hint');
        function updateHint() {
          var edge = scroll.getBoundingClientRect().bottom;
          var visibleThrough = Array.prototype.filter.call(tbody.rows, function (row) {
            return row.getBoundingClientRect().bottom <= edge + 1;
          }).length;
          var atEnd = scroll.scrollTop + scroll.clientHeight >= scroll.scrollHeight - 1;
          var remaining = atEnd ? 0 : group.entries.length - visibleThrough;
          hint.textContent = remaining ? '已显示 ' + visibleThrough + ' / ' + group.entries.length + ' · 向下滚动查看其余 ' + remaining + ' 根' :
            '已到本组末尾 · 共 ' + group.entries.length + ' 根';
        }
        scroll.onscroll = updateHint;
        content.appendChild(hint);
      }
      function setGroup(next) {
        open = next;
        openGroups[group.label] = next;
        head.setAttribute('aria-expanded', String(next));
        content.hidden = !next;
        if (next && scroll.onscroll) scroll.onscroll();
      }
      head.onclick = function () {
        var wasOpen = open;
        setGroup(!wasOpen);
        if (!wasOpen) selectWiringRow(result, group.entries[0].row);
      };
      setGroup(open);
      box.appendChild(content);
      list.appendChild(box);
    });
    if (!groups.length) list.appendChild(node('p', '请先查看题目解析及讲义。', 'rec-wiring-caveat'));
    checkWire();
    renderWiringDiagram(result);
    var selected = result.wires.filter(function (row) { return wireKey(row) === selectedWireKey; })[0];
    selectWiringRow(result, selected || result.wires[0]);
  }

  function updateVisibleCodeLines() {
    var code = $('result-code');
    if (!code.clientHeight || !code.firstChild) return;
    var count = code.children.length;
    var lineHeight = code.firstChild.offsetHeight || 1;
    var padding = code.firstChild.offsetTop;
    var first = Math.max(1, Math.ceil((code.scrollTop - padding) / lineHeight) + 1);
    var last = Math.min(count, Math.floor((code.scrollTop + code.clientHeight - padding) / lineHeight));
    put('result-lines', '第 ' + first + (first === last ? '' : '–' + last) + ' 行 / 共 ' + count + ' 行');
  }

  function renderSource(result) {
    var code = $('result-code');
    restoreCodeScroll = null;
    var study = window.tdxEngine.formatStudyAsm(result.source, result.codeFocus);
    var resolvedHighlights = [];
    (result.codeHighlights || []).forEach(function (h) {
      var mapped = window.tdxEngine.formatStudyAsm(result.source, h).focusLine;
      var target = (mapped || h || '').replace(/^\s+|\s+$/g, '');
      if (target && resolvedHighlights.indexOf(target) === -1) resolvedHighlights.push(target);
    });
    var renderOpts = { focusLine: study.focusLine };
    if (resolvedHighlights.length > 1) {
      renderOpts.isEmphasis = function (line) {
        var trimmed = String(line || '').replace(/^\s+|\s+$/g, '');
        return Boolean(trimmed && resolvedHighlights.indexOf(trimmed) >= 0);
      };
    }
    var info = window.tdxRenderAsm(code, study.source, renderOpts);
    put('result-lines', '共 ' + info.totalLines + ' 行');
    all('#result-code .line.emphasis').forEach(function (el) { el.classList.add('parameter-change'); });
    $('result-copy').disabled = !result.source;
    code.onscroll = updateVisibleCodeLines;
  }

  function showTab(name, focus) {
    var wasAsm = !$('result-asm').hidden;
    var code = $('result-code');
    if (wasAsm && name !== 'asm' && code.clientHeight) restoreCodeScroll = code.scrollTop;
    document.body.setAttribute('data-rec-tab', name);
    all('[data-result-tab]').forEach(function (button) {
      var tabId = button.getAttribute('data-result-tab');
      var selected = tabId === name;
      button.setAttribute('aria-selected', String(selected));
      button.tabIndex = selected ? 0 : -1;
      $('result-' + tabId).hidden = !selected;
      if (selected && focus) button.focus();
    });
    $('rec-wire-progress-box').hidden = name !== 'wiring';
    if (name === 'wiring') {
      all('#result-wire-list .rec-wire-group-content:not([hidden]) .rec-wire-scroll').forEach(function (scroll) {
        if (scroll.onscroll) scroll.onscroll();
      });
    }
    if (name === 'asm') {
      if (restoreCodeScroll === null) {
        var changed = code.querySelector('.parameter-change');
        code.scrollTop = changed ? changed.offsetTop - 6 : 0;
        restoreCodeScroll = code.scrollTop;
      } else if (!wasAsm) {
        code.scrollTop = restoreCodeScroll;
      }
      updateVisibleCodeLines();
    }
  }

  function diagnosticPath(result) {
    var byRecipe = {
      E10B1: 'timer-start', C10TIMER: 'timer-format', C10CLK: 'clock', C0609MS: 'stopwatch', C0609SW: 'stopwatch',
      C0609MUS: 'speaker', C09CALC: 'keypad-calc', C09LOCK: 'keyboard-lock', V09EDIT: 'keys-edit',
      C0601TRF: 'traffic', C0207RAM: 'serial-buffer', C0108HEX: 'numeric-format',
      P04EOC: 'eoc', E04O2: 'eoc', E04O3: 'adc-irq', E06O1: 'pit-one', V06LED2S: 'pit-one', E06B1: 'pit-count', E06B2: 'pit-cascade', P07SAFE: 'serial-wait'
    };
    var specific = result.recipe && byRecipe[result.recipe[0]];
    var defaults = [[6, 'display'], [3, 'led'], [4, 'adc'], [9, 'serial'], [1, 'irq'], [5, 'wave'],
      [7, 'keys-none'], [10, 'ram'], [0, 'pit-none'], [8, 'led'], [2, 'port'], [11, 'irq']];
    var match = defaults.filter(function (entry) { return result.modules.indexOf(entry[0]) >= 0; })[0];
    return '#troubleshoot/' + (specific || (match ? match[1] : 'general'));
  }

  var repairStoragePrefix = 'tdx-repair-exercise:';

  window.tdxRestoreRepairExercise = function (id) {
    if (current && current.repairContextId === id) return true;
    var snapshot;
    try {
      snapshot = JSON.parse(sessionStorage.getItem(repairStoragePrefix + id));
    } catch (ignored) { return false; }
    if (!snapshot || typeof snapshot.prompt !== 'string' || !snapshot.prompt || snapshot.prompt.length > input.maxLength) return false;
    ensureCatalog();
    var recipe = Object.prototype.hasOwnProperty.call(recipeById, snapshot.template) && recipeById[snapshot.template];
    if (!recipe) return false;
    var result = analyze(snapshot.prompt.replace(/^\s+|\s+$/g, ''), recipe);
    if (snapshot.overrides) {
      var rewrite = rewriteForResult(result, snapshot.overrides);
      if (rewrite.ok) applyResultRewrite(result, rewrite, snapshot.overrides);
    }
    input.value = snapshot.prompt;
    updateProblemCount();
    result.originalText = snapshot.prompt;
    result.repairContextId = id;
    renderedQuestion = result.question;
    checkedWires = Object.create(null);
    openGroups = Object.create(null);
    (snapshot.checked || []).forEach(function (key) { checkedWires[key] = true; });
    (snapshot.groups || []).forEach(function (key) { openGroups[key] = true; });
    selectedWireKey = snapshot.selectedWire || '';
    render(result);
    return true;
  };

  function renderAnalysisHardware(result, info, bench) {
    var rows = [];
    var hex = window.tdxEngine.formatAsmHex;
    var ports = { '8254': ['CH0', 'CH1', 'CH2', '控制口'], '8255': ['A 口', 'B 口', 'C 口', '控制口'], '8251': ['数据口', '控制口'] };
    if (info) {
      info.chips.forEach(function (chip) {
        rows.push([chip.key + ' 片选', 'IOY' + chip.slot + ' · ' + hex(chip.base, 4)]);
        var names = ports[chip.key];
        if (!names) return;
        var addresses = [];
        names.forEach(function (name, index) {
          var port = chip.equs.filter(function (equ) { return equ.offset === index * 2; })[0];
          if (port) addresses.push(name + ' ' + hex(port.addr, 4));
        });
        if (addresses.length) rows.push([chip.key + ' 端口', addresses.join(' / ')]);
      });
      var ppiControl = /MOV[ \t]+DX,[ \t]*(?:PPI_CTL|CONTROL|CTRL_55)[ \t]*(?:;[^\r\n]*)?\r?\n[ \t]*MOV[ \t]+AL,[ \t]*([0-9][0-9A-F]*H)[ \t]*(?:;[^\r\n]*)?\r?\n[ \t]*OUT[ \t]+DX,[ \t]*AL\b/i.exec(result.source);
      if (info.chipMap['8255'] && ppiControl) rows.push(['8255 控制字', ppiControl[1]]);
      var params = info.params;
      var count = result.recipe[0] === 'E06B1';
      var timer = isTimerLed(result);
      if (count || timer) {
        rows.push(['8254 控制字', count ? '10H（方式 0）' : '34H（方式 2）']);
        if (count && params.pressCount) rows.push(['计数初值', (params.pressCount - 1) + '（按 ' + params.pressCount + ' 次）']);
        if (timer) rows.push(['定时周期', timerSeconds(result) + ' 秒']);
        rows.push(['中断向量', 'MIR7 · 0FH × 4'], ['特定 EOI', '67H']);
      } else if (params.pitSec !== null) {
        rows.push(['定时周期', params.pitSec + ' 秒']);
      }
      if (params.softDiv !== null) rows.push(['翻转间隔', params.softDiv + ' 个节拍']);
      var comparisons = result.serialComparison || [];
      comparisons.forEach(function (field) {
        rows.push([field.label, '题目 ' + field.requested + ' / 当前 ' + field.actual]);
      });
      if (params.baud !== null && !comparisons.some(function (field) { return field.label === '串口波特率'; })) {
        rows.push(['串口波特率', params.baud + ' bps']);
      }
      if (params.frameMode && !comparisons.some(function (field) { return field.label === '串口帧格式'; })) {
        rows.push(['串口帧格式', params.frameMode]);
      }
      if (params.alarmVolt !== null) rows.push(['阈值电压', params.alarmVolt.toFixed(2) + ' V']);
      if (info.usesSram) rows.push(['SRAM 段地址', '8000H']);
    }

    var list = $('rec-analysis-params');
    list.textContent = '';
    rows.forEach(function (row) {
      var item = node('div');
      item.appendChild(node('dt', row[0]));
      var value = item.appendChild(node('dd'));
      value.appendChild(node('code', row[1]));
      list.appendChild(item);
    });
    list.hidden = !rows.length;
    $('rec-analysis-bench').hidden = !bench;
    put('rec-analysis-bench-text', bench);
    $('rec-analysis-hardware').hidden = !rows.length && !bench;
  }

  function renderAnalysisFlow(steps, result) {
    var flow = $('rec-analysis-flow');
    flow.textContent = '';
    steps.forEach(function (step, index) {
      var item = node('li');
      if (index) item.appendChild(svgIcon('i-arrow'));
      item.appendChild(node('span', step[0]));
      item.appendChild(node('strong', step[1]));
      flow.appendChild(item);
    });
    flow.hidden = !steps.length;

    var signals = $('rec-analysis-signal-list');
    signals.textContent = '';
    if (!steps.length) {
      result.recipe[6].filter(function (row) {
        return !/^(?:系统片选|系统总线|电平端|通道选择)$/.test(row[0]);
      }).slice(0, 4).forEach(function (row) {
        var names = window.tdxLibraryWiring.displayRow(row);
        var item = node('li');
        item.appendChild(node('strong', names[1]));
        item.appendChild(node('span', names[2] + ' → ' + names[3]));
        signals.appendChild(item);
      });
    }
    $('rec-analysis-signals').hidden = !signals.children.length;
  }

  function renderAnalysis(result) {
    var id = result.recipe[0];
    var timer = isTimerLed(result);
    var countExercise = id === 'E06B1';
    var lookup = id === 'V01K23';
    var exactLookupQuestion = lookup && result.bankMatch && result.bankMatch.exact && result.bankMatch.record.id === 'Q01';
    var info = result.source === result.baseSource ? result.templateInfo : window.tdxEngine.inspectTemplate(id, result.source);
    var params = info ? info.params : {};
    var steps = [];
    var method = result.scope || '';
    var bench = '';
    var check = result.inferred ? '' : result.check;
    if (timer && !result.mutated) {
      var period = timerSeconds(result);
      steps = [['时钟输入', '18.432 kHz'], ['定时', '8254 CLK0'], ['中断', '8259 MIR7'], ['输出', '8255 B 口 → LED']];
      method = '8254 每 ' + period + ' 秒触发一次 IRQ7。中断里更新灯码，从 D0 开始逐盏点亮，已亮的灯保持。';
      bench = '18.432 kHz 接 CLK0，OUT0 接 MIR7。PB0–PB7 对应 LED D0–D7。';
      var times = [1, 2, 3].map(function (beat) { return Number((period * beat).toFixed(5)); });
      check = '启动时全灭，约第 ' + times.join('、') + ' 秒灯码依次为 01H、03H、07H。';
    } else if (countExercise) {
      var printChar = result.printChar || 'M';
      steps = [['触发', '单脉冲 KK1+'], ['计数', '8254 CLK0'], ['中断', '8259 MIR7'], ['输出', '屏幕打印 ' + printChar]];
      method = 'KK1+ 每按一次给 CLK0 一个脉冲。计数到点时，OUT0 触发 IRQ7，程序打印 ' + printChar + ' 并重装初值。';
      bench = '方式 0 的首个脉冲用于装载初值，按满 N 次触发时写 N−1。GATE0 已在板内上拉，留空。保留系统串口 IRQ4。';
      var pressCount = params.pressCount;
      if (pressCount) check = '前 ' + (pressCount - 1) + ' 次不输出，第 ' + pressCount + ' 次显示 ' + printChar + '。再按 ' +
        pressCount + ' 次，应再显示一个 ' + printChar + '。';
    } else if (lookup) {
      steps = [['输入', '拨码 K3:K2'], ['取位', 'AND 0CH，右移 2 位'], ['查表', 'XLAT 灯码表'], ['输出', '8255 B 口 → LED']];
      method = '从 8255 A 口读入开关状态，用 0CH 提取 K3、K2。右移两位得到 0–3 的下标，查表后从 B 口输出灯码。';
      check = 'K3:K2 为 00、01、10、11 时，灯码依次为 00H、F0H、0FH、FFH。拨动其余开关，灯态应保持。';
    } else if (id === 'E01B1' && !result.mutated) {
      steps = [['输入', '拨码 K0–K7'], ['读取', '8255 A 口'], ['输出', '8255 B 口 → LED']];
      method = '循环读取 A 口，把同一个字节写到 B 口。K0–K7 与 D0–D7 逐位对应。';
      check = '单独拨 K0 和 K7，检查 D0 和 D7。再拨中间任一开关，确认只改变对应的一盏灯。';
    } else if (id === 'P06DIV') {
      var interval = params.softDiv;
      if (interval) {
        steps = [['定时', '8254 每秒一拍'], ['中断', '8259 MIR7'], ['分频', '累计 ' + interval + ' 拍'], ['输出', '翻转 LED D0']];
        method = '用中断程序累加节拍。到达设定拍数时翻转 D0，并清零软件计数器。';
        check = '启动时 D0 熄灭，约第 ' + interval + ' 秒点亮，第 ' + (interval * 2) + ' 秒熄灭。';
      }
    } else if (result.changes.length) {
      method = (result.synthesized ? '已为你智能组装代码与接线：' : '已在模板基础上自动改造代码与接线：') + result.changes.join('；') + '。';
    }

    renderAnalysisFlow(steps, result);
    renderAnalysisHardware(result, info, bench);
    $('rec-task-main').hidden = !method;
    put('rec-analysis-method', method);
    var partial = !exactLookupQuestion && (result.approximate || result.gaps.length || (result.rewriteWarnings || []).length);
    var label = partial ? '模板运行现象' : '运行验收';
    if (!check && result.acceptance.length) {
      check = result.acceptance.join(' / ');
      label = '原题验收';
    }
    $('rec-task-check').hidden = !check;
    put('rec-task-check-label', label);
    put('rec-task-check-text', check || '');

    var list = $('rec-task-notes');
    list.textContent = '';
    var key = timerKeyGap(result);
    var notes = (exactLookupQuestion ? [] : result.gaps).concat(result.rewriteWarnings || []);
    if (key) {
      notes = notes.filter(function (note) {
        var sameKey = new RegExp(key, 'i').test(note) &&
          /^(?:按下?\s*KK[12]\s*(?:暂停|继续)|单脉冲按键需要另外设定)/i.test(note);
        var repeatedAction = /^(?:再按(?:一次)?(?:同一键)?(?:就|即)?继续|(?:暂停时)?保持(?:当前)?灯态)[。！]?$/i.test(note);
        return !sameKey && !repeatedAction;
      });
      notes.unshift('当前 ASM 未实现 ' + key + ' 暂停 / 继续。实现时先确认按键中断接线，暂停时保留灯码。');
    }
    notes.filter(function (note, index) { return notes.indexOf(note) === index; }).forEach(function (note) {
      list.appendChild(node('li', note));
    });
    $('rec-analysis-notes').hidden = !list.children.length;
    $('rec-to-wiring').hidden = !result.wires.length;
    $('rec-to-asm').hidden = !result.source;
    $('rec-analysis-links').hidden = !result.wires.length && !result.source;
  }

  function revealPanel(id, trigger, open) {
    var panel = $(id);
    panel.hidden = !open;
    $(trigger).setAttribute('aria-expanded', String(open));
  }

  function showOriginal(open, focus) {
    revealPanel('rec-original', 'toggle-prompt-btn', open);
    put('toggle-prompt-label', open ? '收起原题' : '查看原题');
    if (open && focus) $('rec-original-title').focus();
  }

  function render(result) {
    current = result;
    if (!result.recipe) {
      window.tdxCurrentExercise = null;
      blank(result);
      return;
    }
    if (renderedQuestion !== result.question) {
      checkedWires = Object.create(null);
      openGroups = Object.create(null);
      selectedWireKey = '';
      renderedQuestion = result.question;
    }
    var repairPath = diagnosticPath(result);
    window.tdxCurrentExercise = {
      title: result.title,
      diagnosticId: repairPath.split('/')[1],
      filename: result.filename,
      modules: result.modules.map(moduleName),
      wires: result.wires,
      source: result.source,
      slots: result.activeSlots || null
    };
    $('recognition-form').hidden = true;
    $('rec-no-match').hidden = true;
    $('result-body').hidden = false;
    document.body.setAttribute('data-rec-state', 'result');
    put('result-title', result.title);
    var bank = result.bankMatch;
    var isBankExact = Boolean(bank && bank.exact);
    $('toggle-prompt-btn').hidden = isBankExact;
    put('rec-original-text', isBankExact ? '' : (result.originalText || input.value));
    showOriginal(false, false);
    var hasRequirements = Boolean(result.gaps.length || result.approximate || (result.rewriteWarnings || []).length);
    var hasGaps = hasRequirements || result.inferred;
    toggleClass($('result-badge'), 'partial', hasGaps || Boolean(bank && !bank.exact));
    var referenceLink = $('rec-bank-link');
    referenceLink.hidden = !bank;
    if (bank) {
      referenceLink.href = '#library/' + bank.record.id;
      put('rec-bank-link-label', bank.record.practice ? '查看答案' : '查看题库原题');
    }
    put('result-badge', result.wiringConflicts ? '接线与题面不一致' : result.sampleNote ? '按输入输出样例推断 · 待验证' : bank ? (bank.exact ? (bank.record.practice ? '已识别演练题' : '已识别题库原题') : '相近题库题') :
      result.baseTemplateId ? (result.changes.length ? '指定母题 · 已应用改动' : '指定母题 · 参考模板') :
      result.synthesized ? (hasRequirements ? '已合成基础方案 · 有待实现要求' : '已智能合成代码与接线') :
      (result.mutated && !hasRequirements) ? '已按题意自动改写' :
      (result.approximate ? '相近模板 · 需组合' : (hasGaps ? (result.mutated ? '已自动改写 · 含进阶提示' : '部分匹配') : '完全匹配')));
    put('result-modules', result.modules.map(function (index) {
      return (moduleDisplayLabels[index] || [moduleName(index)])[0];
    }).join(' · '));
    var key = timerKeyGap(result);
    var gapLink = $('rec-gap-link');
    put('rec-partial-demo', result.partialDemo ? '可先演示：' + result.partialDemo : '');
    $('rec-partial-demo').hidden = !result.partialDemo;
    gapLink.hidden = !hasRequirements;
    gapLink.textContent = bank && bank.record.practice ? '核对参考模板的适用范围' :
      key ? key + ' 暂停 / 继续待补，见题目解析' :
      result.gaps.length ? (result.gaps[0].length > 64 ? result.gaps[0].slice(0, 61) + '…' : result.gaps[0]) :
      result.approximate ? '差异见题目解析' : '待核对要点见题目解析';
    put('result-filename', result.filename);
    $('result-feedback').hidden = true;
    renderWires(result);
    renderSource(result);
    renderAnalysis(result);
    showTab('wiring', false);
  }

  function updateProblemCount() {
    put('problem-chars', input.value.length + ' / 4000 字');
  }

  function inputChanged() {
    updateProblemCount();
    input.removeAttribute('aria-invalid');
    $('problem-status').className = '';
    put('problem-status', '');
    if (current) {
      current = null;
      window.tdxCurrentExercise = null;
      blank();
    }
  }

  function submit(shouldFocus) {
    var text = input.value.replace(/^\s+|\s+$/g, '');
    if (!text) {
      input.setAttribute('aria-invalid', 'true');
      $('problem-status').className = 'invalid';
      put('problem-status', '请先粘贴完整实验题目。');
      input.focus();
      return;
    }
    if (input.value.length > input.maxLength) {
      input.setAttribute('aria-invalid', 'true');
      $('problem-status').className = 'invalid';
      put('problem-status', '题目超过 4000 字，请缩短后重新识别。');
      input.focus();
      return;
    }
    var result = analyze(text);
    result.originalText = input.value;
    render(result);
    if (shouldFocus && result.recipe) {
      window.scrollTo(0, 0);
      $('result-title').focus();
    }
  }

  $('rec-no-match-close').onclick = dismissNoMatch;
  $('rec-no-match').onkeydown = function (event) {
    if (event.key === 'Escape' || event.key === 'Esc') {
      event.preventDefault();
      dismissNoMatch();
    } else if (event.key === 'Tab') {
      event.preventDefault();
    }
  };
  window.addEventListener('hashchange', function () {
    if (document.body.getAttribute('data-page') !== 'recognize') $('rec-no-match').hidden = true;
  });

  input.oninput = inputChanged;
  input.onpaste = function (event) {
    var clipboard = event.clipboardData || window.clipboardData;
    if (!clipboard) return;
    var text = clipboard.getData(event.clipboardData ? 'text/plain' : 'Text');
    var selectedLength = typeof input.selectionStart === 'number' ? input.selectionEnd - input.selectionStart : 0;
    var length = input.value.length - selectedLength + text.replace(/\r\n?/g, '\n').length;
    if (length <= input.maxLength) return;
    event.preventDefault();
    input.setAttribute('aria-invalid', 'true');
    $('problem-status').className = 'invalid';
    put('problem-status', '粘贴后将超过 4000 字。请缩短题目后重新粘贴。');
  };
  input.onkeydown = function (event) {
    if (!event.isComposing && (event.ctrlKey || event.metaKey) && event.key === 'Enter') {
      event.preventDefault();
      submit(true);
    }
  };
  $('recognition-form').onsubmit = function (event) {
    event.preventDefault();
    submit(true);
  };
  $('problem-clear').onclick = function () {
    input.value = '';
    inputChanged();
    input.focus();
  };
  all('[data-result-tab]').forEach(function (button) {
    button.onclick = function () { showTab(button.getAttribute('data-result-tab'), false); };
    button.onkeydown = function (event) {
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight' || event.key === 'Left' || event.key === 'Right' || event.key === 'Home' || event.key === 'End') {
        event.preventDefault();
        var tabs = ['wiring', 'asm', 'verify'];
        var index = tabs.indexOf(button.getAttribute('data-result-tab'));
        var isLeft = event.key === 'ArrowLeft' || event.key === 'Left';
        var next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 :
          (index + (isLeft ? tabs.length - 1 : 1)) % tabs.length;
        showTab(tabs[next], true);
      }
    };
  });
  $('rec-diagram-zoom').onclick = function () {
    setDiagramZoom(this.getAttribute('aria-pressed') === 'false');
  };
  $('result-copy').onclick = function () {
    if (!current || !current.source) return;
    var code = current.source;
    window.tdxCopyText(window.tdxEngine.formatStudyAsm(code).source, function (copied) {
      if (!current || current.source !== code) return;
      put('result-feedback', copied ? '已复制完整 ASM。' : '自动复制失败，请在代码区手动选择并复制。');
      $('result-feedback').hidden = false;
    }, $('result-copy'));
  };
  $('toggle-prompt-btn').onclick = function () { showOriginal($('rec-original').hidden, true); };
  $('switch-prompt-btn').onclick = function () {
    inputChanged();
    input.focus();
    window.scrollTo(0, 0);
  };
  $('rec-gap-link').onclick = function () { showTab('verify', true); };
  $('rec-to-wiring').onclick = function () { showTab('wiring', true); };
  $('rec-to-asm').onclick = function () { showTab('asm', true); };

  window.addEventListener('resize', updateVisibleCodeLines);

  updateProblemCount();
  if (document.body.getAttribute('data-page') === 'recognize') blank();
}());
