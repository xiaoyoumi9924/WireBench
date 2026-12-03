/* Wiring diagrams and checklists share the template's individual jumpers. */
(function () {
  'use strict';

  function xml(value) {
    return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  // Match the blocks in handout figures 3-1-4 through 3-8-3.
  // The wiring engine still distinguishes roles such as the IOY3 scope input.
  var unitNames = {
    '系统片选': '系统总线', '内存片选': '系统总线', '系统控制': '系统总线',
    '系统时钟': '系统总线', '板载时钟': '系统总线', '系统主 8259': '系统总线',
    '8254 定时器': '8254单元', '8255 并行接口': '8255单元', '8251 串口': '8251单元',
    '外扩 SRAM': 'SRAM单元', 'ADC0809': 'A/D转换单元', 'ADC0809 模数转换': 'A/D转换单元',
    '辅助 ADC': 'A/D转换单元', '软件示波器辅助 ADC': 'A/D转换单元',
    'TLC7528': 'D/A转换单元', 'TLC7528 数模转换': 'D/A转换单元',
    '拨码开关': '开关及LED显示单元', 'LED 灯组': '开关及LED显示单元',
    '数码管位选': '键盘及数码管显示单元', '数码管段线': '键盘及数码管显示单元',
    '矩阵键盘': '键盘及数码管显示单元', '单脉冲按键': '单次脉冲单元',
    '可调电压': '', '电平端': '', '通道选择': '', '电源': '', '扬声器': '电子发声单元'
  };
  var clockPins = { '1 MHz': 'CLK', '1.8432 MHz': '1.8432M', '18.432 kHz': '18.432KHz' };
  var titleLines = {
    '开关及LED显示单元': ['开关及LED', '显示单元'],
    '键盘及数码管显示单元': ['键盘及数码管', '显示单元']
  };

  function deviceName(label) {
    return Object.prototype.hasOwnProperty.call(unitNames, label) ? unitNames[label] : label;
  }

  function pinName(device, pin) {
    if (device === '系统时钟' || device === '板载时钟') return clockPins[pin] || pin;
    if (device === '扬声器' && pin === '输入端') return 'SPK';
    return pin;
  }

  function isScope(device) {
    return device === '辅助 ADC' || device === '软件示波器辅助 ADC';
  }

  function displayRow(row) {
    return [deviceName(row[0]), deviceName(row[1]), pinName(row[0], row[2]), pinName(row[1], row[3])];
  }

  function endpoint(device, pin) {
    return device ? device + ' ' + pin : pin;
  }

  function describe(row, separator) {
    var names = displayRow(row);
    return endpoint(names[0], names[2]) + separator + endpoint(names[1], names[3]);
  }

  function pinSeries(pin) {
    var numbered = /^([A-Z]+)\d+$/.exec(pin);
    return numbered ? numbered[1] : pin;
  }

  function wireKind(wire) {
    var row = wire.row;
    var first = /^XA/.test(row[2]) && row[1] !== '外扩 SRAM' ? row[2] : pinSeries(row[2]);
    return row[0] + ':' + row[1] + ':' + first + ':' +
      (row[1] === '数码管段线' ? '段线' : pinSeries(row[3]));
  }

  function range(items, column) {
    var first = displayRow(items[0].row)[column];
    var last = displayRow(items[items.length - 1].row)[column];
    return first === last ? first : first + '–' + last;
  }

  function buildGroups(rows, timerLed) {
    var wires = rows.map(function (row, index) { return { row: row, index: index }; });
    if (timerLed) {
      function isClockOrInterrupt(wire) { return wire.row[3] === 'CLK0' || wire.row[3] === 'MIR7'; }
      wires = wires.filter(isClockOrInterrupt).concat(wires.filter(function (wire) { return !isClockOrInterrupt(wire); }));
    }
    var groups = [];
    wires.forEach(function (wire) {
      var previous = groups[groups.length - 1];
      var key = wireKind(wire);
      if (previous && previous.key === key) previous.wires.push(wire);
      else groups.push({ key: key, wires: [wire] });
    });
    groups.forEach(function (group) {
      var row = group.wires[0].row;
      group.from = endpoint(deviceName(row[0]), range(group.wires, 2));
      group.to = endpoint(deviceName(row[1]), range(group.wires, 3));
      group.unresolved = group.wires.some(function (wire) { return /…|\.\.\.|–/.test(wire.row[2] + wire.row[3]); });
    });
    return groups;
  }

  function label(x, y, text, css, align) {
    return '<text x="' + x + '" y="' + y + '" text-anchor="' + (align || 'start') +
      '" class="' + css + '">' + xml(text) + '</text>';
  }

  function box(x, y, width, height, title, subtitle) {
    if (!title) return '';
    var lines = titleLines[title] || [title];
    return '<rect x="' + x + '" y="' + y + '" width="' + width + '" height="' + height +
      '" rx="9" class="lib-schematic-node"/>' +
      lines.map(function (line, i) {
        return label(x + width / 2, y + 23 + i * 17, line, 'lib-schematic-title', 'middle');
      }).join('') +
      (subtitle ? label(x + width / 2, y + 23 + lines.length * 17, subtitle, 'lib-schematic-subtitle', 'middle') : '');
  }

  function wireLine(wire, points, from, to) {
    var row = displayRow(wire.row);
    var last = points[points.length - 1];
    var path = 'M' + points.map(function (point) { return point.join(','); }).join('L');
    return '<g class="lib-schematic-wire" data-wire="' + wire.index + '"><title>' +
      xml(describe(wire.row, ' ↔ ')) + '</title>' +
      '<path d="' + path + '"/>' +
      '<circle cx="' + points[0][0] + '" cy="' + points[0][1] + '" r="2.5"/>' +
      '<circle cx="' + last[0] + '" cy="' + last[1] + '" r="2.5"/>' +
      label(from[0], from[1], row[2], 'lib-schematic-pin', from[2]) +
      label(to[0], to[1], row[3], 'lib-schematic-pin', to[2]) + '</g>';
  }

  function svg(width, height, title, content) {
    return '<svg class="lib-schematic" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + width + ' ' + height +
      '" width="' + width + '" height="' + height + '" role="img"><title>' + xml(title) + '</title>' + content + '</svg>';
  }

  function timerDiagram(rows) {
    var content = box(15, 96, 112, 350, '系统总线') +
      box(258, 15, 151, 208, deviceName('8254 定时器')) +
      box(258, 238, 151, 208, deviceName('8255 并行接口')) +
      box(510, 52, 130, 74, deviceName('系统主 8259'), '主8259') +
      box(510, 247, 130, 191, deviceName('LED 灯组')) +
      box(15, 16, 123, 58, deviceName('板载时钟'));
    var pitPins = 0;
    var ppiPins = 0;
    var lampPins = 0;
    rows.forEach(function (row, index) {
      var wire = { row: row, index: index };
      if ((row[0] === '系统总线' || row[0] === '系统片选') && /^825[45]/.test(row[1])) {
        var upper = row[1] === '8254 定时器';
        var local = upper ? pitPins++ : ppiPins++;
        var sourceY = upper ? 133 + local * 12 : 301 + local * 11;
        var targetY = upper ? 64 + local * 12 : sourceY;
        var laneX = 149 + local * 8;
        content += wireLine(wire, [[127, sourceY], [laneX, sourceY], [laneX, targetY], [258, targetY]],
          [118, sourceY + 4, 'end'], [267, targetY + 4]);
      } else if (row[1] === 'LED 灯组') {
        var ledY = 305 + lampPins++ * 18;
        content += wireLine(wire, [[409, ledY], [510, ledY]], [400, ledY + 4, 'end'], [520, ledY + 4]);
      } else if (row[3] === 'CLK0') {
        content += wireLine(wire, [[138, 49], [258, 49]], [129, 58, 'end'], [267, 51]);
      } else if (row[2] === 'OUT0' && row[3] === 'MIR7') {
        content += wireLine(wire, [[409, 112], [510, 112]], [400, 116, 'end'], [520, 116]);
      }
    });
    if (pitPins !== 13 || ppiPins !== 13 || lampPins !== 8 || rows.length !== 36) return '';
    return svg(655, 457, '8254 点灯的全部外接跳线，每根线均标出两端引脚', content);
  }

  function diagramPanels(groups) {
    var panels = [];
    groups.forEach(function (group) {
      group.wires.forEach(function (wire) {
        if (group.unresolved) return;
        var from = deviceName(wire.row[0]);
        var to = deviceName(wire.row[1]);
        var fromScope = isScope(wire.row[0]);
        var toScope = isScope(wire.row[1]);
        var last = panels[panels.length - 1];
        if (!last || last.from !== from || last.to !== to || last.fromScope !== fromScope || last.toScope !== toScope) {
          last = { from: from, to: to, fromScope: fromScope, toScope: toScope, wires: [] };
          panels.push(last);
        }
        last.wires.push(wire);
      });
    });
    return panels.map(function (panel) {
      var extra = titleLines[panel.from] || titleLines[panel.to] || panel.fromScope || panel.toScope ? 17 : 0;
      var height = 52 + panel.wires.length * 17 + extra;
      var content = box(5, 5, 112, height - 10, panel.from, panel.fromScope && '示波器辅助电路') +
        box(225, 5, 112, height - 10, panel.to, panel.toScope && '示波器辅助电路');
      panel.wires.forEach(function (wire, index) {
        var y = 43 + extra + index * 17;
        content += wireLine(wire, [[117, y], [225, y]], [109, y + 4, 'end'], [233, y + 4]);
      });
      var names = displayRow(panel.wires[0].row);
      return svg(342, height, (panel.from || names[2]) + '和' + (panel.to || names[3]) + '的端子', content);
    });
  }

  window.tdxLibraryWiring = {
    deviceName: deviceName,
    displayRow: displayRow,
    describe: describe,
    groups: buildGroups,
    diagram: function (rows, groups, timerLed) {
      return (timerLed && timerDiagram(rows)) || diagramPanels(groups).join('');
    }
  };
}());
