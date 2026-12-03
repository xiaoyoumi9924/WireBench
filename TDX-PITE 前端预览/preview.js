var timerSource = tdxAsmSources.V06LED2S;

(function () {
  'use strict';

  var get = function (id) { return document.getElementById(id); };
  var all = function (selector) { return Array.prototype.slice.call(document.querySelectorAll(selector)); };
  var put = function (id, value) { get(id).textContent = value; };
  var titles = { 1: '每秒增加一盏灯', 2: '定时累加点灯' };
  var preset = 2;
  var generated;
  var fullCode = false;
  var timerLines = window.tdxEngine.formatStudyAsm(timerSource).source.split('\n');
  var timerLine = 0;
  var index;
  for (index = 0; index < timerLines.length; index += 1) {
    if (timerLines[index] === 'PROGRAM_SECOND_TIMER PROC NEAR') {
      timerLine = index;
      break;
    }
  }
  var wireChecks = all('.wire-table input');
  var tabNames = ['code', 'wiring'];
  var feedbackTimer;
  var toolFeedbackTimer;
  var latestPpiAsm = '';
  var latestSegmentDb = '';

  function toggleClass(element, name, active) {
    if (!element) return;
    if (active) element.classList.add(name);
    else element.classList.remove(name);
  }

  function hex(value, size) {
    var raw = value.toString(16).toUpperCase();
    while (raw.length < size) raw = '0' + raw;
    return raw.slice(-size) + 'H';
  }

  function escapeMarkup(value) {
    return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  var mnemonicPattern = /\b(MOV|OUT|IN|AND|OR|XOR|NOT|TEST|CMP|ADD|SUB|INC|DEC|MUL|DIV|SHL|SHR|ROL|ROR|SAR|SAL|XCHG|XLAT|LEA|JMP|JE|JZ|JNE|JNZ|JA|JAE|JB|JBE|JG|JGE|JL|JLE|JC|JNC|JCXZ|LOOP|CALL|RET|IRET|INT|PUSH|POP|PUSHF|POPF|CLI|STI|CLD|STC|CLC|PROC|ENDP|NEAR|FAR|EQU|DB|DW|DD|DUP|SEGMENT|ENDS|ASSUME|GROUP|STACK|PUBLIC|END|BYTE|WORD|PTR|OFFSET)\b|\b([0-9][0-9A-F]*H|[0-9]+)\b|\b([A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+)\b/g;

  function colorCode(line) {
    var commentIndex = line.indexOf(';');
    var codePart = commentIndex >= 0 ? line.slice(0, commentIndex) : line;
    var commentPart = commentIndex >= 0 ? line.slice(commentIndex) : '';
    var highlighted = escapeMarkup(codePart).replace(mnemonicPattern, function (match, mnemonic, value) {
      var css = mnemonic ? 'syntax-key' : value ? 'syntax-value' : 'syntax-label';
      return '<span class="' + css + '">' + match + '</span>';
    });
    if (commentPart) {
      highlighted += '<span class="syntax-comment">' + escapeMarkup(commentPart) + '</span>';
    }
    return highlighted;
  }

  function renderAsmListing(container, source, options) {
    var opts = options || {};
    var normalized = String(source || '').replace(/\r\n/g, '\n').replace(/\s+$/, '');
    var allLines = normalized ? normalized.split('\n') : [''];
    var start = typeof opts.start === 'number' ? opts.start : 0;
    var lines = typeof opts.limit === 'number' ? allLines.slice(start, start + opts.limit) : allLines;
    var focusText = opts.focusLine ? String(opts.focusLine).replace(/^\s+|\s+$/g, '') : '';
    var markedFocus = false;

    container.innerHTML = lines.map(function (line, idx) {
      var absoluteIndex = start + idx;
      var emphasis = false;
      if (typeof opts.isEmphasis === 'function') {
        emphasis = Boolean(opts.isEmphasis(line, absoluteIndex));
      } else if (focusText && !markedFocus && line.replace(/^\s+|\s+$/g, '') === focusText) {
        emphasis = true;
        markedFocus = true;
      }
      return '<div class="line' + (emphasis ? ' emphasis' : '') + '"><span class="line-no" aria-hidden="true">' +
        (absoluteIndex + 1) + '</span><code>' + colorCode(line) + '</code></div>';
    }).join('');
    return {
      totalLines: allLines.length,
      focusElement: container.querySelector('.line.emphasis')
    };
  }

  function copyText(source, onResult, focusTarget) {
    function fallback() {
      var copied = false;
      var field = document.createElement('textarea');
      field.value = source;
      field.className = 'copy-fallback';
      document.body.appendChild(field);
      field.select();
      try {
        copied = document.execCommand('copy');
      } catch (error) {
        copied = false;
      }
      if (field.parentNode) field.parentNode.removeChild(field);
      if (!copied && window.clipboardData && window.clipboardData.setData) {
        try {
          copied = Boolean(window.clipboardData.setData('Text', source));
        } catch (error) {
          copied = false;
        }
      }
      if (focusTarget) focusTarget.focus();
      onResult(copied);
    }

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(source).then(function () {
        onResult(true);
      }, fallback);
    } else {
      fallback();
    }
  }

  function encodeAsm(source) {
    var text = String(source || '').replace(/\r?\n/g, '\r\n');
    if (typeof Uint8Array === 'undefined' || typeof tdxAsmGbk === 'undefined') return text;
    var bytes = new Uint8Array(text.length * 2);
    var length = 0;
    var i, code, mapped;
    for (i = 0; i < text.length; i += 1) {
      code = text.charCodeAt(i);
      if (code < 128) {
        bytes[length++] = code;
      } else {
        mapped = tdxAsmGbk[text.charAt(i)];
        if (!mapped) return text;
        bytes[length++] = mapped >> 8;
        bytes[length++] = mapped & 255;
      }
    }
    return bytes.subarray(0, length);
  }

  function saveAsmInHta(filename, source) {
    if (typeof ActiveXObject === 'undefined' || !document.getElementById('TDXPITEExamHelper')) return false;
    var text = String(source || '').replace(/\r?\n/g, '\r\n');
    var safeName = String(filename || 'EXPORT.ASM').replace(/[<>:"/\\|?*]+/g, '_');
    try {
      var fso = new ActiveXObject('Scripting.FileSystemObject');
      var baseDir = '';
      try {
        var rawPath = decodeURIComponent(location.pathname || '').replace(/^\/([A-Za-z]:)/, '$1').replace(/\//g, '\\');
        if (rawPath) baseDir = fso.GetParentFolderName(rawPath);
      } catch (ignored) {
        baseDir = '';
      }
      var targets = [];
      if (baseDir) targets.push(baseDir + '\\EXPORT');
      try {
        var shell = new ActiveXObject('WScript.Shell');
        var desktop = shell.SpecialFolders('Desktop');
        if (desktop) targets.push(desktop);
      } catch (ignored) {}
      var i, dir, fullPath, stream;
      for (i = 0; i < targets.length; i += 1) {
        dir = targets[i];
        try {
          if (!fso.FolderExists(dir)) fso.CreateFolder(dir);
          fullPath = dir + '\\' + safeName;
          stream = new ActiveXObject('ADODB.Stream');
          stream.Type = 2;
          stream.Charset = 'gbk';
          stream.Open();
          stream.WriteText(text);
          stream.SaveToFile(fullPath, 2);
          stream.Close();
          alert('已导出 GBK/CRLF 汇编文件：\n' + fullPath);
          return true;
        } catch (writeErr) {
          try { if (stream) stream.Close(); } catch (ignored) {}
        }
      }
    } catch (error) {
      return false;
    }
    return false;
  }

  function downloadAsm(filename, source) {
    if (saveAsmInHta(filename, source)) return;
    var encoded = encodeAsm(source);
    var charset = typeof encoded === 'string' ? 'utf-8' : 'gbk';
    if (typeof Blob === 'undefined') {
      alert('当前旧版浏览器不支持直接下载，请点击「复制代码」后在记事本以 ANSI 编码保存为 ' + filename);
      return;
    }
    var blob = new Blob([encoded], { type: 'text/plain;charset=' + charset });
    if (navigator.msSaveOrOpenBlob) {
      try {
        if (navigator.msSaveOrOpenBlob(blob, filename)) return;
      } catch (ignored) {}
    }
    if (window.URL && URL.createObjectURL) {
      var link = document.createElement('a');
      var url = URL.createObjectURL(blob);
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      if (link.parentNode) link.parentNode.removeChild(link);
      setTimeout(function () { URL.revokeObjectURL(url); }, 3000);
      return;
    }
    alert('当前环境不支持直接下载，请点击「复制代码」后在记事本以 ANSI 编码保存为 ' + filename);
  }

  window.tdxRenderAsm = renderAsmListing;
  window.tdxCopyText = copyText;
  window.tdxDownloadAsm = downloadAsm;

  function timerValue(frequency, seconds) {
    if (!isFinite(frequency) || !isFinite(seconds) || frequency <= 0 || seconds <= 0) return null;
    var ticks = Math.round(frequency * seconds);
    return ticks >= 2 && ticks <= 65536 ? ticks : null;
  }

  function inputState() {
    var clock = Number(get('clock').getAttribute('data-hz'));
    var seconds = Number(get('interval').value);
    var pit = Number(get('pit').value);
    var ppi = Number(get('ppi').value);
    var ticks = timerValue(clock, seconds);
    return { clock: clock, seconds: seconds, pit: pit, ppi: ppi, ticks: ticks };
  }

  function sameParameters(a, b) {
    return a && b && a.clock === b.clock && a.seconds === b.seconds && a.pit === b.pit && a.ppi === b.ppi;
  }

  function base(slot) {
    return 0x600 + 0x40 * slot;
  }

  function readout() {
    var state = inputState();
    var sync = sameParameters(state, generated);
    put('ticks', state.ticks ? state.ticks.toLocaleString('en-US') : '—');
    put('ticks-hex', state.ticks ? hex(state.ticks % 65536, 4) : '—');
    toggleClass(get('sync'), 'pending', !sync);
    get('sync').lastElementChild.textContent = sync ? '与当前参数一致' : '参数已变更，待生成';
    get('copy').disabled = !sync;
    get('export').disabled = !sync;
    get('parameter-error').hidden = true;
    get('interval').removeAttribute('aria-invalid');
    get('ppi').removeAttribute('aria-invalid');
  }

  function explainError(id, message) {
    put('parameter-error', message);
    get('parameter-error').hidden = false;
    get(id).setAttribute('aria-invalid', 'true');
    get(id).focus();
  }

  function updateChecks() {
    var checked = 0;
    wireChecks.forEach(function (input) {
      if (input.checked) checked += 1;
      toggleClass(input.parentElement, 'checked', input.checked);
    });
    put('wire-progress', checked + ' / ' + wireChecks.length + ' 已核对');
  }

  function resetChecks() {
    wireChecks.forEach(function (input) { input.checked = false; });
    updateChecks();
  }

  function updateAcceptance(seconds) {
    all('.sample-time').forEach(function (element, idx) {
      element.textContent = String(Number((seconds * (idx + 1)).toFixed(4))) + ' 秒';
    });
  }

  function buildTimerSource(state) {
    var defaultPorts = state.pit === 0 && state.ppi === 1;
    var sourceFile = defaultPorts && state.seconds === 2 ? 'V06LED2S' :
      defaultPorts && state.seconds === 1 ? 'E06O1' : 'PITLED';
    state.filename = sourceFile + '.ASM';
    var source = timerSource
      .replace(/^;[^\n]+/, '; 定时点灯：每 ' + state.seconds + ' 秒累加点亮一盏 LED。')
      .replace(/^(PIT_CH0 EQU )\S+/m, function (_, prefix) { return prefix + hex(base(state.pit), 4); })
      .replace(/^(PIT_CTL EQU )\S+/m, function (_, prefix) { return prefix + hex(base(state.pit) + 6, 4); })
      .replace(/^(PORT_B  EQU )\S+/m, function (_, prefix) { return prefix + hex(base(state.ppi) + 2, 4); })
      .replace(/^(PPI_CTL EQU )\S+/m, function (_, prefix) { return prefix + hex(base(state.ppi) + 6, 4); })
      .replace('MOV AX, 36864', 'MOV AX, ' + (state.ticks % 65536));
    state.source = window.tdxEngine.formatStudyAsm(source).source;
    return state;
  }

  function renderCode() {
    var listing = get('listing');
    var info = renderAsmListing(listing, generated.source, {
      start: fullCode ? 0 : timerLine,
      limit: fullCode ? undefined : 12,
      isEmphasis: function (line, absoluteIndex) {
        return /^\s*MOV AX, \d+$/.test(line) && absoluteIndex >= timerLine && absoluteIndex < timerLine + 12;
      }
    });
    listing.scrollTop = 0;
    listing.setAttribute('aria-label', fullCode ? '完整 ASM 代码' : 'ASM 定时器配置片段');
    put('code-range', fullCode ? '完整源文件 / ' + info.totalLines + ' 行' : '定时器配置片段');
  }

  function assemble() {
    var state = inputState();
    if (state.pit === state.ppi) {
      explainError('ppi', '两片芯片使用了同一个片选，请给 8255 选一个不同的 IOY。');
      return;
    }
    if (state.ticks === null) {
      explainError('interval', '请输入有效间隔。18.432 kHz 下，单级计数约支持 0.00011–3.55556 秒；超长周期可到「硬件速算」查两级分频或软件累加。');
      return;
    }

    if (!generated || state.pit !== generated.pit || state.ppi !== generated.ppi) resetChecks();
    generated = state;
    buildTimerSource(state);
    put('filename', state.filename);
    put('wire-pit', 'IOY' + state.pit);
    put('wire-ppi', 'IOY' + state.ppi);
    get('copy-feedback').hidden = true;
    updateAcceptance(state.ticks / state.clock);
    renderCode();
    readout();
  }

  function activateTab(name, focus) {
    tabNames.forEach(function (tabName) {
      var selected = name === tabName;
      var tab = get('tab-' + tabName);
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      get('panel-' + tabName).hidden = !selected;
      if (selected && focus) tab.focus();
    });
  }

  tabNames.forEach(function (name) {
    var tab = get('tab-' + name);
    tab.onclick = function () { activateTab(name, false); };
    tab.onkeydown = function (event) {
      if (event.key === 'Home' || event.key === 'End' || event.key === 'ArrowLeft' || event.key === 'ArrowRight' || event.key === 'Left' || event.key === 'Right') {
        event.preventDefault();
        var next = event.key === 'Home' ? 'code' : event.key === 'End' ? 'wiring' :
          tabNames[1 - tabNames.indexOf(name)];
        activateTab(next, true);
      }
    };
  });

  function reportCopy(message) {
    clearTimeout(feedbackTimer);
    put('copy-feedback', message);
    get('copy-feedback').hidden = false;
    feedbackTimer = setTimeout(function () { get('copy-feedback').hidden = true; }, 3500);
  }

  function restore(seconds) {
    preset = seconds;
    all('.template').forEach(function (button) {
      button.setAttribute('aria-pressed', String(Number(button.getAttribute('data-seconds')) === preset));
    });
    put('preset-title', titles[preset]);
    put('preset-description', '每隔 ' + preset + ' 秒，从 D0 开始多点亮一盏灯。');
    get('parameters').reset();
    get('interval').value = preset;
    resetChecks();
    assemble();
  }

  get('parameters').addEventListener('input', readout);
  get('parameters').addEventListener('change', readout);
  get('parameters').onsubmit = function (event) { event.preventDefault(); assemble(); };
  get('reset').onclick = function () { restore(preset); };
  get('export').onclick = function () { downloadAsm(generated.filename, generated.source); };
  get('copy').onclick = function () {
    copyText(generated.source, function (copied) {
      reportCopy(copied ? '已复制完整 ASM。' : '当前浏览器无法复制，可使用「导出 ASM」。');
    }, get('copy'));
  };
  get('snippet').onclick = function () {
    fullCode = !fullCode;
    get('snippet').setAttribute('aria-pressed', String(fullCode));
    get('snippet').firstChild.nodeValue = fullCode ? '返回定时器片段' : '查看完整代码';
    renderCode();
  };
  wireChecks.forEach(function (input) { input.onchange = updateChecks; });
  all('.template').forEach(function (button) {
    button.onclick = function () { restore(Number(button.getAttribute('data-seconds'))); };
  });
  get('template-search').oninput = function () {
    var query = this.value.replace(/^\s+|\s+$/g, '').toLowerCase();
    var entries = all('.templates li');
    entries.forEach(function (item) { item.hidden = item.textContent.toLowerCase().indexOf(query) === -1; });
    get('template-empty').hidden = entries.some(function (item) { return !item.hidden; });
  };
  all('.lamps').forEach(function (row) {
    for (var position = 7; position >= 0; position -= 1) {
      var lamp = document.createElement('i');
      lamp.setAttribute('aria-hidden', 'true');
      if (position < Number(row.getAttribute('data-lit'))) lamp.className = 'lit';
      row.appendChild(lamp);
    }
  });

  function findCascadePair(totalTicks) {
    var best = null;
    var n0;
    for (n0 = 2; n0 <= 65536; n0 += 1) {
      var n1 = Math.round(totalTicks / n0);
      if (n1 < 2 || n1 > 65536) continue;
      var product = n0 * n1;
      var error = Math.abs(product - totalTicks);
      var balance = Math.abs(n0 - n1);
      var niceBonus = (n0 % 100 === 0 ? 1 : 0) + (n1 % 100 === 0 ? 1 : 0);
      if (!best || error < best.error ||
          (error === best.error && niceBonus > best.niceBonus) ||
          (error === best.error && niceBonus === best.niceBonus && balance < best.balance)) {
        best = { n0: n0, n1: n1, product: product, error: error, balance: balance, niceBonus: niceBonus };
        if (error === 0 && niceBonus === 2) break;
      }
    }
    return best;
  }

  var segmentMap = {
    '0': '3F', '1': '06', '2': '5B', '3': '4F', '4': '66', '5': '6D', '6': '7D', '7': '07',
    '8': '7F', '9': '6F', 'A': '77', 'B': '7C', 'C': '39', 'D': '5E', 'E': '79', 'F': '71',
    'H': '76', 'I': '06', 'L': '38', 'N': '37', 'O': '5C', 'P': '73', 'R': '50', 'S': '6D',
    'U': '3E', 'Y': '6E', '-': '40', '_': '00', ' ': '00'
  };

  function parseSegments(raw) {
    if (!raw.length) return { error: '请输入 1–6 位字符（如 123456、3.00、HI、PASS、Err、-9）。' };
    var items = [];
    var i;
    for (i = 0; i < raw.length; i += 1) {
      var ch = raw.charAt(i);
      if (ch === '.') {
        return { error: '小数点「.」请紧跟在对应数字后面，例如 3.00 或 12.34。' };
      }
      var key = ch === 'o' || ch === 'r' ? ch.toUpperCase() : ch.toUpperCase();
      var baseHex = segmentMap[key];
      if (!baseHex) {
        return { error: '暂不支持字符「' + ch + '」。可用 0–9、A–F、H、L、P、U、r、o、-、空格及小数点。' };
      }
      var hasDot = raw.charAt(i + 1) === '.';
      if (hasDot) i += 1;
      var value = parseInt(baseHex, 16) | (hasDot ? 0x80 : 0);
      var displayChar = (ch === ' ' ? '空格' : ch) + (hasDot ? '.' : '');
      items.push({ label: displayChar, code: hex(value, 2) });
      if (items.length > 6) {
        return { error: '实验箱为 6 位数码管，最多支持 6 位有效字符（小数点与前一位共用段码）。' };
      }
    }
    return { items: items };
  }

  function setDetailLines(id, lines) {
    var box = get(id);
    box.innerHTML = lines.map(function (line) { return '<p>' + line + '</p>'; }).join('');
  }

  function updateTools() {
    var slot = Number(get('port-select').value);
    var origin = base(slot);
    var chip = get('chip-select').value;
    var chipMeta = {
      '8255': {
        regs: [['A 口', 0], ['B 口', 2], ['C 口', 4], ['控制口', 6]],
        hint: '地址线接法：系统 <code>XA1 → A0</code>、<code>XA2 → A1</code>（偶地址步进 +2）。片选 <code>IOY' + slot + ' → CS</code>。'
      },
      '8254': {
        regs: [['通道 0', 0], ['通道 1', 2], ['通道 2', 4], ['控制口', 6]],
        hint: '地址线接法：系统 <code>XA1 → A0</code>、<code>XA2 → A1</code>。写 16 位初值时先写低字节 AL、再写高字节 AH 到同一通道口。'
      },
      '8251': {
        regs: [['数据口', 0], ['状态 / 控制口', 2]],
        hint: '地址线接法：系统 <code>XA1 → A0</code>。实验 7 通常令 8251 用 <code>IOY0</code>，配套波特率 8254 用 <code>IOY1</code>。'
      },
      'ADC0809': {
        regs: [['启动转换（OUT）/ 读结果（IN）', 0]],
        hint: '通道 <code>IN0…IN7</code> 由硬件引脚 <code>C : B : A</code> 电平决定（如 IN0 全接地，IN3=011），软件读写均访问基址 <code>' + hex(origin, 4) + '</code>。'
      },
      'TLC7528': {
        regs: [['DAC A 写样点口（OUT）', 0]],
        hint: '连接 <code>XD0…XD7 → D0…D7</code>、<code>IOW# → WR</code>。若需虚拟示波器观察，待测输出接 A/D转换单元的 <code>IN0</code>（A/D转换单元固定占 <code>IOY3</code>）。'
      }
    }[chip];

    get('port-results').innerHTML = chipMeta.regs.map(function (entry) {
      return '<div><dt>' + entry[0] + '</dt><dd>' + hex(origin + entry[1], 4) + '</dd></div>';
    }).join('');
    var ioy3Note = slot === 3 ?
      ' 注意：示波器辅助电路的 A/D转换单元默认占用 <code>IOY3</code>（<code>IN0</code>）；若同时开启虚拟示波器，独立业务芯片建议选 <code>IOY0–IOY2</code>。' : '';
    setDetailLines('port-wiring-hint', [chipMeta.hint + ioy3Note]);

    var ppiChecked = all('#ppi-settings input:checked');
    var control = ppiChecked.reduce(function (sum, checkbox) {
      return sum + Number(checkbox.value);
    }, 128);
    var controlHex = hex(control, 2);
    var binary = ('00000000' + control.toString(2)).slice(-8);
    put('ppi-value', controlHex);
    latestPpiAsm = 'MOV DX, PPI_CTL\nMOV AL, ' + controlHex + '\nOUT DX, AL';
    var directions = [
      'A 口' + (control & 16 ? '输入' : '输出'),
      'B 口' + (control & 2 ? '输入' : '输出'),
      'PC7…4 ' + (control & 8 ? '输入' : '输出'),
      'PC3…0 ' + (control & 1 ? '输入' : '输出')
    ].join(' · ');
    setDetailLines('ppi-detail', [
      '二进制位：<code>' + binary.slice(0, 4) + ' ' + binary.slice(4) + 'B</code>（' + directions + '）。',
      '初始化模板：<code>MOV AL, ' + ( /^[A-F]/.test(controlHex) ? '0' + controlHex : controlHex ) + '</code> 后 <code>OUT DX, AL</code>。'
    ]);

    var frequency = Number(get('pit-hz').value);
    var duration = Number(get('pit-seconds').value);
    var rawTicks = isFinite(frequency) && isFinite(duration) && frequency > 0 && duration > 0 ?
      Math.round(frequency * duration) : null;
    if (!rawTicks || rawTicks < 2) {
      put('pit-value', '请输入有效频率与周期');
      setDetailLines('pit-detail', ['计数点数 N = 时钟频率 × 目标周期，至少需要 2 个时钟周期。']);
    } else if (rawTicks <= 65536) {
      var encoded = rawTicks % 65536;
      var actualSec = rawTicks / frequency;
      put('pit-value', rawTicks.toLocaleString('en-US') + ' / ' + hex(encoded, 4));
      var zeroNote = encoded === 0 ? '（65,536 在 16 位二进制方式下写入 <code>0000H</code>）' : '';
      setDetailLines('pit-detail', [
        '<strong>单级直出可用</strong>：控制字常用 <code>34H</code>（通道 0、低字节后高字节、方式 2）或 <code>36H</code>（方式 3 方波），装载初值 <code>' + rawTicks + '</code> ' + zeroNote + '。',
        '实际输出周期约为 <code>' + Number(actualSec.toFixed(6)) + ' 秒</code>（' + Number((actualSec * 1000).toFixed(3)) + ' ms）。'
      ]);
    } else {
      put('pit-value', '需分频：共 ' + rawTicks.toLocaleString('en-US') + ' 拍（超单级 65,536）');
      var lines = [];
      var cascade = findCascadePair(rawTicks);
      if (cascade) {
        lines.push('<strong>方案 1 · 硬件两级级联（OUT0 → CLK1）</strong>：通道 0 初值 <code>' + cascade.n0 + ' (' + hex(cascade.n0 % 65536, 4) + ')</code>，通道 1 初值 <code>' + cascade.n1 + ' (' + hex(cascade.n1 % 65536, 4) + ')</code>，GATE1 接 +5V，总分频 <code>' + cascade.product.toLocaleString('en-US') + '</code>（周期约 ' + Number((cascade.product / frequency).toFixed(4)) + ' 秒，参考 <code>E06B2</code>）。');
      }
      var baseSecTicks = Math.round(frequency);
      if (baseSecTicks >= 2 && baseSecTicks <= 65536 && duration >= 1) {
        var softCount = Math.round(duration);
        lines.push('<strong>方案 2 · 单级 1 秒节拍 + 软件累加（推荐中断题）</strong>：通道 0 写 1 秒初值 <code>' + baseSecTicks + ' (' + hex(baseSecTicks % 65536, 4) + ')</code>，ISR 每次累加计数，满 <code>' + softCount + '</code> 拍执行一次动作（参考 <code>P06DIV</code>）。');
      } else {
        var stepDiv = Math.ceil(rawTicks / 65536);
        var perTick = Math.round(rawTicks / stepDiv);
        lines.push('<strong>方案 2 · 单级定时 + 软件计数</strong>：通道 0 初值设 <code>' + perTick + ' (' + hex(perTick % 65536, 4) + ')</code>，软件累计 <code>' + stepDiv + '</code> 次中断触发目标动作。');
      }
      setDetailLines('pit-detail', lines);
    }

    var parsed = parseSegments(get('segment-text').value);
    var breakdown = get('segment-breakdown');
    breakdown.textContent = '';
    if (parsed.error) {
      put('segment-value', parsed.error);
      latestSegmentDb = '';
      get('segment-copy').disabled = true;
    } else {
      get('segment-copy').disabled = false;
      var codes = parsed.items.map(function (item) { return item.code; });
      put('segment-value', codes.join(' '));
      latestSegmentDb = 'DB ' + codes.map(function (code) {
        return /^[A-F]/.test(code) ? '0' + code : code;
      }).join(', ');
      parsed.items.forEach(function (item, pos) {
        var chipNode = document.createElement('span');
        chipNode.className = 'segment-chip';
        chipNode.innerHTML = '<span>X' + (pos + 1) + '</span><strong>' + escapeMarkup(item.label) + '</strong><code>' + item.code + '</code>';
        breakdown.appendChild(chipNode);
      });
    }
  }

  function showToolFeedback(message) {
    clearTimeout(toolFeedbackTimer);
    put('tool-copy-feedback', message);
    get('tool-copy-feedback').hidden = false;
    toolFeedbackTimer = setTimeout(function () { get('tool-copy-feedback').hidden = true; }, 3000);
  }

  get('tools').addEventListener('input', updateTools);
  get('tools').addEventListener('change', updateTools);
  all('[data-ppi-preset]').forEach(function (button) {
    button.onclick = function () {
      var mask = Number(button.getAttribute('data-ppi-preset') || 0);
      all('#ppi-settings input').forEach(function (box) {
        box.checked = Boolean(mask & Number(box.value));
      });
      updateTools();
    };
  });
  all('[data-pit-clock]').forEach(function (button) {
    button.onclick = function () {
      get('pit-hz').value = button.getAttribute('data-pit-clock');
      updateTools();
    };
  });
  all('[data-seg-preset]').forEach(function (button) {
    button.onclick = function () {
      get('segment-text').value = button.getAttribute('data-seg-preset');
      updateTools();
    };
  });
  get('ppi-copy').onclick = function () {
    copyText(latestPpiAsm, function (ok) {
      showToolFeedback(ok ? '已复制 8255 初始化指令。' : '复制失败，请手动选中控制字。');
    }, get('ppi-copy'));
  };
  get('segment-copy').onclick = function () {
    if (!latestSegmentDb) return;
    copyText(latestSegmentDb, function (ok) {
      showToolFeedback(ok ? '已复制 MASM 段码表：' + latestSegmentDb : '复制失败，请手动复制段码。');
    }, get('segment-copy'));
  };

  function selectTool(id) {
    all('.tools-nav button').forEach(function (item) {
      var toolId = item.getAttribute('data-tool');
      var selected = toolId === id;
      item.setAttribute('aria-pressed', String(selected));
      get(toolId).hidden = !selected;
    });
    get('tool-copy-feedback').hidden = true;
  }

  all('.tools-nav button').forEach(function (button) {
    button.onclick = function () { location.hash = 'tools/' + button.getAttribute('data-tool'); };
  });

  /* ---------- 防冲突片选与连线求解器 ---------- */
  var solverSelected = [];
  var latestSolverEqu = '';

  function renderSolverResult() {
    if (!window.tdxEngine || !get('solver-alerts')) return;
    var res = window.tdxEngine.solveResources(solverSelected);
    var alerts = get('solver-alerts');
    var summary = get('solver-summary');
    var equWrap = get('solver-equ-wrap');
    var wiresWrap = get('solver-wires-wrap');
    alerts.textContent = '';
    summary.textContent = '';

    if (!solverSelected.length) {
      alerts.innerHTML = '<div class="solver-banner info">勾选上方任意外设组合，即可自动分配片选、中断源、8255 控制字并检查物理冲突。</div>';
      equWrap.hidden = true;
      wiresWrap.hidden = true;
      return;
    }

    if (res.errors.length) {
      res.errors.forEach(function (err) {
        var box = document.createElement('div');
        box.className = 'solver-banner error';
        box.innerHTML = '<strong>冲突拦截：' + escapeMarkup(err.title) + '</strong><p>' + escapeMarkup(err.detail) + '</p>';
        alerts.appendChild(box);
      });
    } else {
      var okBox = document.createElement('div');
      okBox.className = 'solver-banner ok';
      okBox.innerHTML = '<strong>方案通过物理防撞车检查</strong><p>以下片选、中断向量和 8255 引脚互不冲突，可直接按清单断电接线。</p>';
      alerts.appendChild(okBox);
    }

    res.warnings.forEach(function (w) {
      var wBox = document.createElement('div');
      wBox.className = 'solver-banner warn';
      wBox.innerHTML = '<strong>注意：</strong>' + escapeMarkup(w);
      alerts.appendChild(wBox);
    });

    // IOY 槽位分布卡片
    var slotHtml = '<div class="solver-card"><h3>IOY0–IOY3 片选分配</h3><dl class="solver-dl">';
    [0, 1, 2, 3].forEach(function (idx) {
      var owner = res.ioyAlloc[idx];
      slotHtml += '<div><dt>IOY' + idx + ' (' + window.tdxEngine.formatAsmHex(0x600 + idx * 0x40, 4) + ')</dt><dd>' +
        (owner ? escapeMarkup(window.tdxLibraryWiring.deviceName(owner.label)) : '<span class="muted">空闲</span>') + '</dd></div>';
    });
    slotHtml += '</dl></div>';

    if (res.ppiPlan) {
      slotHtml += '<div class="solver-card"><h3>8255 引脚分工 · 控制字 <code>' + res.ppiPlan.cw + '</code></h3><dl class="solver-dl">' +
        '<div><dt>PA 口</dt><dd>' + escapeMarkup(res.ppiPlan.pa) + '</dd></div>' +
        '<div><dt>PB 口</dt><dd>' + escapeMarkup(res.ppiPlan.pb) + '</dd></div>' +
        '<div><dt>PC3–0</dt><dd>' + escapeMarkup(res.ppiPlan.pcLow) + '</dd></div>' +
        '<div><dt>PC7–4</dt><dd>' + escapeMarkup(res.ppiPlan.pcHigh) + '</dd></div>' +
        '</dl></div>';
    }

    if (res.irqAlloc.mir6 || res.irqAlloc.mir7) {
      slotHtml += '<div class="solver-card"><h3>主 8259 中断分配</h3><dl class="solver-dl">' +
        '<div><dt>MIR6 (0EH*4)</dt><dd>' + (res.irqAlloc.mir6 ? escapeMarkup(res.irqAlloc.mir6.label) + ' · EOI <code>66H</code>' : '未用') + '</dd></div>' +
        '<div><dt>MIR7 (0FH*4)</dt><dd>' + (res.irqAlloc.mir7 ? escapeMarkup(res.irqAlloc.mir7.label) + ' · EOI <code>67H</code>' : '未用') + '</dd></div>' +
        '<div><dt>21H 放通掩码</dt><dd><code>AND AL, ' + res.irqAlloc.maskAnd + '</code>（务必基于 OLD_MASK 保留 IR4）</dd></div>' +
        '</dl></div>';
    }
    summary.innerHTML = slotHtml;

    latestSolverEqu = res.equSnippet;
    equWrap.hidden = !res.equSnippet;
    if (res.equSnippet) put('solver-equ', res.equSnippet);

    var wireList = get('solver-wires');
    wireList.textContent = '';
    wiresWrap.hidden = !res.wires.length;
    function updateSolverWireProgress() {
      var boxes = all('#solver-wires input');
      var done = 0;
      boxes.forEach(function (b) {
        if (b.checked) done += 1;
        b.parentNode.className = b.checked ? 'checked' : '';
      });
      put('solver-wire-progress', done + ' / ' + boxes.length + ' 项已核对');
    }
    res.wires.forEach(function (w) {
      var names = window.tdxLibraryWiring.displayRow(w);
      var row = document.createElement('label');
      row.innerHTML = '<span>' + escapeMarkup(names[0]) + ' <code>' + escapeMarkup(names[2]) + '</code></span><i aria-hidden="true"></i><span>' +
        escapeMarkup(names[1]) + ' <code>' + escapeMarkup(names[3]) + '</code></span>';
      var cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.onchange = updateSolverWireProgress;
      row.appendChild(cb);
      wireList.appendChild(row);
    });
    updateSolverWireProgress();
  }

  function setSolverSelection(ids) {
    solverSelected = (ids || []).slice();
    all('#solver-modules input').forEach(function (box) {
      box.checked = solverSelected.indexOf(box.value) >= 0;
    });
    renderSolverResult();
  }

  function initSolver() {
    var box = get('solver-modules');
    if (!box || !window.tdxEngine) return;
    box.textContent = '';
    window.tdxEngine.SOLVER_MODULES.forEach(function (mod) {
      var lbl = document.createElement('label');
      lbl.className = 'solver-chip';
      var cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.value = mod.id;
      cb.onchange = function () {
        solverSelected = all('#solver-modules input:checked').map(function (el) { return el.value; });
        renderSolverResult();
      };
      lbl.appendChild(cb);
      var span = document.createElement('span');
      span.textContent = mod.label;
      lbl.appendChild(span);
      box.appendChild(lbl);
    });
    all('[data-solver-preset]').forEach(function (btn) {
      btn.onclick = function () {
        var ids = btn.getAttribute('data-solver-preset').split(',').filter(Boolean);
        setSolverSelection(ids);
      };
    });
    if (get('solver-clear')) {
      get('solver-clear').onclick = function () { setSolverSelection([]); };
    }
    if (get('solver-copy-equ')) {
      get('solver-copy-equ').onclick = function () {
        if (!latestSolverEqu) return;
        copyText(latestSolverEqu, function (ok) {
          showToolFeedback(ok ? '已复制自动生成的端口 EQU 片段。' : '复制失败，请手动选中。');
        }, get('solver-copy-equ'));
      };
    }
    renderSolverResult();
  }

  /* ---------- ASM 上机前排雷体检器 ---------- */
  var lintReference = null;
  var DEMO_BUGGY_ASM = [
    '; 排雷演示：这一段故意包含实验中常见的错误。',
    '; 端口错误：B 口用了奇地址，8254 和 8255 都占了 IOY1。',
    'PORT_B  EQU 0643H',
    'PPI_CTL EQU 0646H',
    'PIT_CH0 EQU 0640H',
    'IRQ7_VECTOR EQU 0FH * 4',
    '',
    'DGROUP GROUP DATA_SEG, STACK_SEG',
    '',
    'CODE SEGMENT WORD PUBLIC "CODE"',
    'ASSUME CS:CODE, DS:DGROUP, SS:DGROUP',
    '',
    '; 大模块：初始化。错误示范中，段地址被直接写入 DS。',
    'START:',
    '    MOV DS, DGROUP',
    '    MOV DX, PPI_CTL',
    '    MOV AL, 80H',
    '    OUT DX, AL',
    '    ; FFH 少了前导 0，且硬写 21H 会屏蔽 IR4 串口联机中断。',
    '    MOV AL, FFH',
    '    OUT 21H, AL',
    '    MOV WORD PTR ES:[IRQ7_VECTOR], OFFSET HANDLE_IRQ7',
    '    MOV CX, 2000',
    '    ; DL 是寄存器名，不能当循环标号。',
    'DL: LOOP DL',
    '    MOV AX, 4C00H',
    '    INT 21H',
    '',
    '; 大模块：IRQ7 中断处理。这里缺 EOI，还误用了 RET。',
    'HANDLE_IRQ7:',
    '    PUSH AX',
    '    RET',
    'CODE ENDS',
    '',
    'DATA_SEG SEGMENT WORD PUBLIC "DATA"',
    'DATA_SEG ENDS',
    '',
    'STACK_SEG SEGMENT PARA STACK "STACK"',
    '    DB 100H DUP (?)',
    'STACK_SEG ENDS',
    '; 本例故意缺少 END START。'
  ].join('\n');

  function lintSourceShape(source) {
    return source.replace(/\r\n/g, '\n').split('\n').map(function (line) {
      return line.split(';')[0].trim().replace(/^MOV\s+DX,\s*(?:\d[\dA-F]*H|\d+)$/i, 'MOV DX, address');
    }).join('\n');
  }

  function loadStudyAsmForLint(source, slots) {
    var study = window.tdxEngine.formatStudyAsm(source);
    get('lint-source').value = study.source;
    lintReference = { slots: slots, portNames: study.portNames, shape: lintSourceShape(study.source) };
  }

  function runAsmLint() {
    if (!window.tdxEngine || !get('lint-source')) return;
    var src = get('lint-source').value;
    var report = get('lint-report');
    var expected = lintReference && lintReference.shape === lintSourceShape(src) ? lintReference : null;
    var res = window.tdxEngine.lintAsm(src, expected);
    report.hidden = false;
    put('lint-meta', '共 ' + res.lineCount + ' 行 · 致命 ' + res.errors.length + ' · 提醒 ' + res.warnings.length);

    var html = '';
    if (res.ok && !res.warnings.length) {
      html += '<div class="solver-banner ok"><strong>体检全部通过，未发现已知考场编译/硬件雷区！</strong><p>可以放心复制到 TDX-PTE 中汇编、链接并上箱验收。</p></div>';
    } else if (res.ok) {
      html += '<div class="solver-banner warn"><strong>无致命阻断，有 ' + res.warnings.length + ' 项建议核对</strong><p>通常可直接编译，但建议上箱前确认下方黄色提醒。</p></div>';
    } else {
      html += '<div class="solver-banner error"><strong>发现 ' + res.errors.length + ' 处致命问题（先修完再进 TDX-PTE）</strong><p>下面按严重程度列出问题行号和直接改法。</p></div>';
    }

    if (res.errors.length) {
      html += '<ul class="lint-list errors">' + res.errors.map(function (e) {
        return '<li><strong>' + (e.line ? '第 ' + e.line + ' 行 · ' : '') + escapeMarkup(e.title) + '</strong><p>' + escapeMarkup(e.detail) + '</p></li>';
      }).join('') + '</ul>';
    }
    if (res.warnings.length) {
      html += '<ul class="lint-list warnings">' + res.warnings.map(function (w) {
        return '<li><strong>' + (w.line ? '第 ' + w.line + ' 行 · ' : '') + escapeMarkup(w.title) + '</strong><p>' + escapeMarkup(w.detail) + '</p></li>';
      }).join('') + '</ul>';
    }
    if (res.passed.length) {
      html += '<div class="lint-passed"><strong>已通过检查：</strong>' + res.passed.map(function (p) {
        return '<span>✓ ' + escapeMarkup(p) + '</span>';
      }).join('') + '</div>';
    }
    report.innerHTML = html;
  }

  function initLinter() {
    var area = get('lint-source');
    if (!area || !window.tdxEngine) return;
    get('lint-run').onclick = runAsmLint;
    get('lint-load-current').onclick = function () {
      var cur = window.tdxCurrentExercise;
      if (!cur || !cur.source) {
        showToolFeedback('请先在「智能识别」中识别一道题，或从「资料查阅」点击排雷体检。');
        return;
      }
      loadStudyAsmForLint(cur.source, cur.slots || null);
      put('lint-context', '当前体检对象：' + cur.title + '（' + cur.filename + '）');
      get('lint-context').hidden = false;
      runAsmLint();
    };
    get('lint-load-demo').onclick = function () {
      lintReference = null;
      area.value = DEMO_BUGGY_ASM;
      put('lint-context', '已载入「7 项考场典型踩坑演示代码」，可直观查看拦截效果。');
      get('lint-context').hidden = false;
      runAsmLint();
    };
    get('lint-strip-zh').onclick = function () {
      var lines = area.value.replace(/\r\n/g, '\n').split('\n');
      var cleaned = lines.map(function (line) {
        var idx = line.indexOf(';');
        if (idx >= 0 && /[^\x00-\x7F]/.test(line.slice(idx))) {
          return line.slice(0, idx).replace(/\s+$/, '');
        }
        return line;
      }).join('\n');
      area.value = cleaned;
      showToolFeedback('已清理含中文的注释行，保留纯 ASCII 指令。');
      runAsmLint();
    };
    get('lint-copy-clean').onclick = function () {
      if (!area.value) return;
      copyText(area.value, function (ok) {
        showToolFeedback(ok ? '已复制体检区 ASM 代码。' : '复制失败，请手动选中。');
      }, get('lint-copy-clean'));
    };
  }

  window.tdxOpenSolver = function (modIds) {
    setSolverSelection(modIds);
    location.hash = 'tools/resource-solver';
  };

  window.tdxOpenLinter = function (source, label, expectedSlots) {
    if (get('lint-source')) {
      loadStudyAsmForLint(source || '', expectedSlots || null);
      if (label) {
        put('lint-context', '当前体检对象：' + label + (expectedSlots ? '（同步核对已选片选 IOY）' : ''));
        get('lint-context').hidden = false;
      }
    }
    location.hash = 'tools/asm-lint';
    runAsmLint();
  };

  // Older offline browsers expose these elements without native disclosure behavior.
  if (!('open' in document.createElement('details'))) {
    all('details').forEach(function (details) {
      var summary = details.querySelector('summary');
      if (!summary) return;
      function setOpen(open) {
        if (open) details.setAttribute('open', '');
        else details.removeAttribute('open');
        summary.setAttribute('aria-expanded', String(open));
      }
      Object.defineProperty(details, 'open', {
        get: function () { return details.hasAttribute('open'); },
        set: function (open) { setOpen(Boolean(open)); }
      });
      details.classList.add('details-fallback');
      summary.tabIndex = 0;
      summary.setAttribute('role', 'button');
      setOpen(details.open);
      summary.onclick = function () { details.open = !details.open; };
      summary.onkeydown = function (event) {
        if (event.key === 'Enter' || event.key === ' ' || event.key === 'Spacebar') {
          event.preventDefault();
          summary.click();
        }
      };
    });
  }

  var pageLabels = {
    recognize: '智能识别',
    library: '资料查阅',
    troubleshoot: '问题修复',
    practice: '考前演练',
    tools: '硬件速算与排雷',
    workbench: '代码拼装工作台'
  };

  function setSidebarOpen(open) {
    var sidebar = get('sidebar');
    var backdrop = get('sidebar-backdrop');
    var toggle = get('sidebar-toggle');
    if (!sidebar) return;
    toggleClass(sidebar, 'is-open', open);
    if (backdrop) backdrop.hidden = !open;
    if (toggle) {
      toggle.setAttribute('aria-expanded', String(Boolean(open)));
      if (open) {
        var target = sidebar.querySelector('.main-nav [aria-current="page"]');
        if (target) target.focus();
      } else if (sidebar.contains(document.activeElement) && toggle.offsetWidth) {
        toggle.focus();
      }
    }
  }

  if (get('sidebar-toggle')) {
    get('sidebar-toggle').onclick = function () {
      var sidebar = get('sidebar');
      var isOpen = sidebar && sidebar.classList.contains('is-open');
      setSidebarOpen(!isOpen);
    };
  }
  if (get('sidebar-backdrop')) {
    get('sidebar-backdrop').onclick = function () { setSidebarOpen(false); };
  }
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' || event.key === 'Esc') setSidebarOpen(false);
  });

  function setSidebarCollapsed(collapsed, persist) {
    toggleClass(document.body, 'sidebar-collapsed', Boolean(collapsed));
    var btn = get('sidebar-collapse');
    if (btn) {
      btn.setAttribute('aria-pressed', String(Boolean(collapsed)));
      btn.setAttribute('aria-label', collapsed ? '展开侧边栏' : '收起侧边栏');
      btn.title = collapsed ? '展开侧边栏' : '收起侧边栏（适合 1024px / 半屏对照）';
    }
    if (persist) {
      try {
        localStorage.setItem('tdx-pite:sidebar-collapsed', collapsed ? '1' : '0');
      } catch (error) {
        // ignore storage errors in restricted environments
      }
    }
  }
  if (get('sidebar-collapse')) {
    get('sidebar-collapse').onclick = function () {
      setSidebarCollapsed(!document.body.classList.contains('sidebar-collapsed'), true);
    };
    try {
      if (localStorage.getItem('tdx-pite:sidebar-collapsed') === '1') {
        setSidebarCollapsed(true, false);
      }
    } catch (error) {
      // ignore storage errors
    }
  }

  var previousPage;
  function route() {
    var parts = location.hash.slice(1).split('/');
    var page = parts[0];
    if (['recognize', 'workbench', 'library', 'tools', 'troubleshoot', 'practice'].indexOf(page) === -1) page = 'recognize';
    all('.page').forEach(function (section) { section.hidden = section.id !== page; });
    document.body.setAttribute('data-page', page);
    var topPage = (page === 'workbench' || page === 'tools') ? 'library' : page;
    all('.main-nav a').forEach(function (link) {
      if (link.getAttribute('data-page') === topPage) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
    put('topbar-current', pageLabels[page]);
    setSidebarOpen(false);
    if (page === 'tools') {
      selectTool(['ports', 'ppi-calc', 'pit-calc', 'segment-calc', 'resource-solver', 'asm-lint'].indexOf(parts[1]) >= 0 ? parts[1] : 'ports');
    }
    if (page !== previousPage) {
      window.scrollTo(0, 0);
      setTimeout(function () { window.scrollTo(0, 0); }, 0);
    }
    previousPage = page;
  }

  window.tdxBuildTimer = function (seconds, pit, ppi) {
    var clock = 18432;
    var ticks = timerValue(clock, seconds);
    if (ticks === null || pit === ppi || pit < 0 || pit > 3 || ppi < 0 || ppi > 3) return null;
    return buildTimerSource({clock: clock, seconds: seconds, pit: pit, ppi: ppi, ticks: ticks});
  };
  window.addEventListener('hashchange', route);
  window.addEventListener('load', function () { window.scrollTo(0, 0); });
  initSolver();
  initLinter();
  assemble();
  updateTools();
  route();
}());
