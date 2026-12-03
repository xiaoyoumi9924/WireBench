/* Wiring diagrams and checklists share the template's individual jumpers. */
(function () {
  'use strict';

  function xml(value) {
    return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  var shortNames = {
    '系统片选': '系统总线', '8254 定时器': '8254', '8255 并行接口': '8255',
    '8251 串口': '8251', '系统主 8259': '主 8259', '拨码开关': '拨码开关',
    '板载时钟': '板载时钟', '通道选择': '电平端'
  };

  function deviceName(label) {
    return shortNames[label] || label;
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
    var first = items[0].row[column];
    var last = items[items.length - 1].row[column];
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
      group.from = deviceName(row[0]) + ' ' + range(group.wires, 2);
      group.to = deviceName(row[1]) + ' ' + range(group.wires, 3);
      group.unresolved = group.wires.some(function (wire) { return /…|\.\.\.|–/.test(wire.row[2] + wire.row[3]); });
    });
    return groups;
  }

  function label(x, y, text, css, align) {
    return '<text x="' + x + '" y="' + y + '" text-anchor="' + (align || 'start') +
      '" class="' + css + '">' + xml(text) + '</text>';
  }

  function box(x, y, width, height, title, subtitle) {
    return '<rect x="' + x + '" y="' + y + '" width="' + width + '" height="' + height +
      '" rx="9" class="lib-schematic-node"/>' +
      label(x + width / 2, y + 23, title, 'lib-schematic-title', 'middle') +
      (subtitle ? label(x + width / 2, y + 41, subtitle, 'lib-schematic-subtitle', 'middle') : '');
  }

  function wireLine(wire, points, from, to) {
    var row = wire.row;
    var last = points[points.length - 1];
    var path = 'M' + points.map(function (point) { return point.join(','); }).join('L');
    return '<g class="lib-schematic-wire" data-wire="' + wire.index + '"><title>' +
      xml(deviceName(row[0]) + ' ' + row[2] + ' ↔ ' + deviceName(row[1]) + ' ' + row[3]) + '</title>' +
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
      box(258, 15, 151, 208, '8254', '定时／计数器') +
      box(258, 238, 151, 208, '8255', '并行接口') +
      box(510, 52, 130, 74, '8259', '主中断控制器') +
      box(510, 247, 130, 191, 'LED 灯组') +
      box(15, 16, 123, 58, '板载时钟');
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
        var ledY = 290 + lampPins++ * 18;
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
        var last = panels[panels.length - 1];
        if (!last || last.from !== from || last.to !== to) {
          last = { from: from, to: to, wires: [] };
          panels.push(last);
        }
        last.wires.push(wire);
      });
    });
    return panels.map(function (panel) {
      var height = 52 + panel.wires.length * 17;
      var content = box(5, 5, 105, height - 10, panel.from) + box(218, 5, 105, height - 10, panel.to);
      panel.wires.forEach(function (wire, index) {
        var y = 43 + index * 17;
        content += wireLine(wire, [[110, y], [218, y]], [102, y + 4, 'end'], [226, y + 4]);
      });
      return svg(328, height, panel.from + '和' + panel.to + '的端子', content);
    });
  }

  window.tdxLibraryWiring = {
    groups: buildGroups,
    diagram: function (rows, groups, timerLed) {
      return (timerLed && timerDiagram(rows)) || diagramPanels(groups).join('');
    }
  };
}());
