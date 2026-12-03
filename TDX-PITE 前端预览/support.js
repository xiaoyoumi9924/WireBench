(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var all = function (selector) { return Array.prototype.slice.call(document.querySelectorAll(selector)); };
  var assetRoot = 'assets/';
  var sourceNames = tdxReferenceFiles.sourceNotes;
  var baodiSourceMap = Object.create(null);
  if (window.tdxBaodiData && window.tdxBaodiData.items) {
    window.tdxBaodiData.items.forEach(function (item) {
      baodiSourceMap[item.id] = item.code;
    });
  }
  var toolNames = {
    'ports': '端口地址速算', 'ppi-calc': '8255 控制字速算', 'pit-calc': '8254 初值速算',
    'segment-calc': '数码管段码速算', 'resource-solver': '防冲突片选与接线', 'asm-lint': 'ASM 排雷体检'
  };
  var libraryModes = ['experiments', 'combinations', 'baodi'];
  var libraryModeTitles = {
    experiments: '实验目录',
    combinations: '组合与变形',
    baodi: '基础模块'
  };
  var libraryPlaceholders = {
    experiments: '在实验中搜索…', combinations: '搜索题名、Q 题号或 ASM 编号…',
    baodi: '搜功能、芯片、编号…'
  };
  var libraryTabs = ['overview', 'figures', 'source'];
  var checkedPlans = Object.create(null);
  var openTemplateByStudy = Object.create(null);
  var selectedMode = 'experiments';
  var selectedModuleGroup = 'all';
  var activeStudy;
  var selectedStudy = '06';
  var selectedSource;
  var selectedLibraryTab = 'overview';
  var focusOriginal = false;
  var copyFeedbackTimer;

  function svgUse(symbolId, extraClass) {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('class', extraClass ? ('icon ' + extraClass) : 'icon');
    svg.setAttribute('aria-hidden', 'true');
    var use = document.createElementNS(ns, 'use');
    use.setAttribute('href', '#' + symbolId);
    use.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', '#' + symbolId);
    svg.appendChild(use);
    return svg;
  }

  function toggleClass(node, name, active) {
    if (!node) return;
    if (active) node.classList.add(name);
    else node.classList.remove(name);
  }

  function focusNoScroll(node) {
    if (!node) return;
    try {
      node.focus({ preventScroll: true });
    } catch (error) {
      node.focus();
    }
  }

  function findClosestLink(target, root) {
    var current = target;
    while (current && current !== root) {
      if (current.tagName === 'A' && /^#troubleshoot(?:\/|$)/.test(current.getAttribute('href') || '')) {
        return current;
      }
      current = current.parentNode;
    }
    return null;
  }

  function element(tag, text, css) {
    var item = document.createElement(tag);
    if (text) item.textContent = text;
    if (css) item.className = css;
    return item;
  }

  function put(id, text) {
    $(id).textContent = text;
  }

  function makeLink(label, href, css) {
    var link = element('a', label, css || 'btn');
    link.href = href;
    return link;
  }

  function restoreSelection(list, scrollTop, restoreFocus) {
    list.scrollTop = scrollTop;
    var link = list.querySelector('[aria-current="page"]');
    if (!link) return;
    var container = list.getBoundingClientRect();
    var row = link.getBoundingClientRect();
    if (row.bottom > container.bottom) list.scrollTop += row.bottom - container.bottom + 6;
    if (row.top < container.top) list.scrollTop -= container.top - row.top + 6;
    if (restoreFocus) focusNoScroll(link);
  }

  function sourceCode(id) {
    var source = tdxAsmSources[id] || baodiSourceMap[id] || tdxLibraryModuleAsm[id];
    return source ? window.tdxEngine.formatStudyAsm(source).source : '';
  }

  function externalLink(label, href, css) {
    var link = makeLink(label, href, css);
    link.target = '_blank';
    link.rel = 'noopener';
    return link;
  }

  var experimentsBySource = Object.create(null);
  var glossary = { '02': 'SRAM 存储器扩展 片内读写', '09': '矩阵键盘与显示', '10': '综合设计与调试' };
  var studies = Object.create(null);
  var groups = {
    experiments: tdxExperiments.map(function (data) {
      var study = {
        id: data[0], title: data[1], keywords: data[2] + ' ' + (glossary[data[0]] || ''),
        description: data[3], verify: data[4], notes: [data[5], data[6]], figures: data[7],
        sources: data[8], mode: 'experiments', type: '实验 ' + data[0]
      };
      study.questions = tdxLibraryQuestions[study.id];
      study.sources.forEach(function (id) { if (/^E/.test(id)) experimentsBySource[id] = study; });
      return study;
    }),
    combinations: Object.keys(tdxAsmSources).filter(function (id) { return /^[CVP]/.test(id); }).map(function (id) {
      var type = { C: '多模块组合', V: '单实验变形', P: '排错与边界模板' }[id.charAt(0)];
      var description = sourceNames[id] || id;
      var question = tdxLibraryCombinationQuestions[id];
      var modulePath = tdxLibraryModulePaths[id];
      var title = (question && question[1]) || (modulePath && modulePath[0]) || description;
      var wiring = window.tdxTemplateWiring(id);
      return { id: id, title: title, description: description, combinationQuestion: question, type: type, figures: wiring.figures,
        sources: [id], mode: 'combinations', wiring: wiring, verify: wiring.check };
    }).concat(window.tdxPracticeQuestions.map(function (question) {
      var wiring = window.tdxTemplateWiring(question.code);
      return { id: question.id, title: question.title, type: '考前演练', keywords: question.topic + ' ' + question.level,
        description: question.prompt.join(' '), figures: wiring.figures, sources: [question.code],
        mode: 'combinations', wiring: wiring, practiceQuestion: question };
    })),
    baodi: ((window.tdxBaodiData && window.tdxBaodiData.items) || []).map(function (item) {
      var lesson = tdxLibraryModules[item.shortId];
      var group = tdxLibraryModuleGroups[lesson[0]];
      return { id: item.id, shortId: item.shortId, title: lesson[1], moduleGroup: lesson[0],
        keywords: [group.title, group.chip, item.title].join(' '), description: lesson[2], verify: lesson[3],
        integration: lesson[4], notes: item.wiring, figures: [], sources: [item.id], mode: 'baodi', type: '基础模块' };
    }).concat(Object.keys(tdxLibraryModuleAdditions).map(function (id) {
      var module = tdxLibraryModuleAdditions[id];
      var group = tdxLibraryModuleGroups[module[1]];
      return { id: id, shortId: id, title: module[2], moduleGroup: module[1],
        keywords: [group.title, group.chip, tdxLibraryModuleKeywords[id] || ''].join(' '), description: module[3], verify: module[4],
        integration: module[5], notes: [], figures: [], sources: [module[0]], relatedCombos: module[6],
        moduleTemplate: module[7] || module[0], mode: 'baodi', type: '基础模块' };
    }))
  };

  var reviewedVariants = [
    'V01K23', 'V02BYTES', 'V03SHIFT', 'V04LEVEL', 'V05SIN', 'V05WAVE',
    'V06LED2S', 'V07LOOP', 'V08FIXED', 'V08GROUP', 'V09EDIT', 'V10FLASH',
    'P02CHK', 'P04EOC', 'P06DIV', 'P07SAFE'
  ];

  function baodiWiring(key) {
    var template = tdxLibraryBaodiWiring[key];
    if (!template) return { wires: [], figures: [], notes: [], noWires: key === 'B23' };
    var base = window.tdxTemplateWiring(template);
    var figures = base.figures.slice();
    var notes = base.notes.slice();
    var rows = base.wires.filter(function (wire) {
      var origin = wire[0];
      if (key === 'B01' || key === 'B03') return origin !== '拨码开关';
      if (key === 'B04') return origin !== '拨码开关' || wire[2] === 'K0';
      if (key === 'B05' || key === 'B08' || key === 'B09') {
        var count = { B05: 1, B08: 2, B09: 4 }[key];
        return wire[1] !== '数码管位选' || Number(wire[3].slice(1)) <= count;
      }
      if (key === 'B12') return wire[2] !== 'KK1+';
      if (key === 'B15') return wire[1] !== '辅助 ADC';
      if (key === 'B16') return origin !== '单脉冲按键' && wire[3] !== 'MIR7';
      return true;
    }).map(function (wire) {
      if (key === 'B12' && wire[2] === 'KK2+') return [wire[0], wire[1], 'KK1+', wire[3]];
      if (key === 'B13' && /^KK[12]\+$/.test(wire[2])) return [wire[0], wire[1], wire[2] === 'KK1+' ? 'KK2+' : 'KK1+', wire[3]];
      return wire;
    });
    if (key === 'B12') figures = [48, 57];
    if (key === 'B13') notes.unshift('本模块的 KK1+ 接 MIR7，KK2+ 接 MIR6。讲义实验三的双路范例分配不同。');
    if (key === 'B15') {
      var ledPlan = window.tdxTemplateWiring('E06O1');
      rows = rows.concat(ledPlan.wires.filter(function (wire) {
        return wire[1] === '8255 并行接口' || wire[1] === 'LED 灯组';
      }), [['8254 定时器', '系统主 8259', 'OUT1', 'MIR7']]);
      figures = [66, 48, 57];
      notes = ledPlan.notes;
    }
    if (key === 'B16') {
      rows.push(['系统时钟', '8254 定时器', '1 MHz', 'CLK0']);
      rows.push(['8254 定时器', '电子发声单元', 'OUT0', 'SPK']);
      figures = [66, 14, 63];
      notes = [base.notes[0], '发声单元的 SPK 输入见图 1-15。软件示波器是另一种观察方式。'];
    }
    return { wires: rows, figures: figures, notes: notes };
  }

  function libraryPlan(study, id) {
    if (study.mode === 'baodi') {
      if (!study.moduleTemplate) return baodiWiring(study.shortId);
      id = study.moduleTemplate;
      var limits = tdxLibraryModuleWireLimits[study.id];
      if (limits) {
        var plan = /^B/.test(id) ? baodiWiring(id) : libraryPlan({ id: id }, id);
        var wires = plan.wires.filter(function (row) {
          if (limits.leds && row[1] === 'LED 灯组') return Number(row[3].slice(1)) < limits.leds;
          if (limits.switches && row[0] === '拨码开关') return Number(row[2].slice(1)) < limits.switches;
          return true;
        });
        return { wires: wires, figures: plan.figures, notes: plan.notes, pending: plan.pending };
      }
      if (/^B/.test(id)) return baodiWiring(id);
    }
    var base = id === study.id && study.wiring ? study.wiring : window.tdxTemplateWiring(id);
    if (!base) return { wires: [], figures: [], notes: [], pending: true };
    var known = /^E\d{2}[BO]/.test(id) || reviewedVariants.indexOf(id) >= 0 || /^(C0609SW|C0609MS|C10CLK)$/.test(id);
    var wires = known || /^C/.test(id) ? base.wires : base.wires.filter(function (row) {
      return row[0] === '系统总线' || row[0] === '系统片选';
    });
    var seen = Object.create(null);
    var conflicts = Object.create(null);
    wires.forEach(function (row) {
      var destination = row[1] + ':' + row[3];
      var origin = row[0] + ':' + row[2];
      if (seen[destination] && seen[destination] !== origin) conflicts[destination] = true;
      seen[destination] = origin;
    });
    var safe = wires.filter(function (row) { return !conflicts[row[1] + ':' + row[3]]; });
    var notes = known || /^C/.test(id) ? base.notes.slice() : [];
    if (/^[EV]08/.test(id)) notes.unshift('按图 3-8-3 和源码接线：PA 接位选，PB 接段线。讲义实验八的题干把 A、B 口的用途写反了。');
    return { wires: safe, figures: base.figures, notes: notes,
      pending: (!known && !/^C/.test(id)) || safe.length !== wires.length };
  }

  libraryModes.forEach(function (mode) {
    groups[mode].forEach(function (study) {
      studies[study.id] = study;
      var questions = study.questions;
      var combination = study.combinationQuestion;
      var pages = study.figures.slice();
      if (study.mode === 'baodi') pages = libraryPlan(study, study.sources[0]).figures;
      if (study.mode === 'experiments') {
        study.sources.forEach(function (id) {
          window.tdxTemplateWiring(id).figures.forEach(function (page) {
            if (pages.indexOf(page) < 0) pages.push(page);
          });
        });
      }
      var figureLabels = pages.map(function (page) {
        return 'P' + page + ' PDF第' + page + '页 ' + (tdxLibraryFigureIndex[page] || []).join(' ');
      });
      study.corpus = normalizeQuery([
        study.id, study.title, study.type, study.keywords, study.description, study.verify, study.integration,
        study.shortId ? study.shortId + '.ASM' : '', tdxLibraryModulePaths[study.id] ? tdxLibraryModulePaths[study.id][0] : '',
        (study.notes || []).join(' '), (study.sources || []).join(' '),
        study.sources.map(function (id) { return (sourceNames[id] || '') + ' ' + id + '.ASM'; }).join(' '),
        combination ? combination[0].join(' ') : '',
        study.practiceQuestion ? study.practiceQuestion.answer.join(' ') : '',
        questions ? questions.base.concat(questions.optional).join(' ') : '', figureLabels.join(' ')
      ].join(' '));
    });
  });

  var modulesByShortId = Object.create(null);
  var pathsByModule = Object.create(null);
  var additionalStepsByCombo = Object.create(null);
  groups.baodi.forEach(function (study) {
    modulesByShortId[study.shortId] = study;
    if (!study.relatedCombos) return;
    pathsByModule[study.shortId] = study.relatedCombos;
    study.relatedCombos.forEach(function (combo) {
      if (!additionalStepsByCombo[combo]) additionalStepsByCombo[combo] = [];
      additionalStepsByCombo[combo].push(study);
    });
  });
  Object.keys(tdxLibraryModulePaths).forEach(function (id) {
    tdxLibraryModulePaths[id][1].forEach(function (shortId) {
      if (!pathsByModule[shortId]) pathsByModule[shortId] = [];
      pathsByModule[shortId].push(id);
    });
  });

  var moduleGroupInput = $('library-module-group');
  moduleGroupInput.options[0].textContent = '全部功能（' + groups.baodi.length + '）';
  Object.keys(tdxLibraryModuleGroups).forEach(function (id) {
    var count = groups.baodi.filter(function (study) { return study.moduleGroup === id; }).length;
    var option = element('option', tdxLibraryModuleGroups[id].title + '（' + count + '）');
    option.value = id;
    moduleGroupInput.appendChild(option);
  });

  function normalizeQuery(text) {
    var query = String(text || '');
    if (query.normalize) query = query.normalize('NFKC');
    return query.toLowerCase().replace(/图\s*(?=\d+[-－–—.．]\d)/g, '')
      .replace(/(\d)\s*[-－–—.．]\s*(?=\d)/g, '$1-')
      .replace(/(?:pdf\s*)?第\s*(\d+)\s*页/g, 'p$1')
      .replace(/^\s+|\s+$/g, '');
  }

  function matchesStudy(study, query) {
    return !query || query.split(/\s+/).every(function (word) { return study.corpus.indexOf(word) >= 0; });
  }

  function renderLibraryList(hits, total, hasQuery) {
    var list = $('library-list');
    var hasFocus = list.contains(document.activeElement);
    var scrollTop = list.scrollTop;
    list.textContent = '';
    put('library-rail-heading', libraryModeTitles[selectedMode]);
    put('library-count', hasQuery ? '（' + hits.length + ' 项 ／ 全库 ' + total + ' 项）' : '（' + hits.length + '）');
    $('library-directory-search').placeholder = libraryPlaceholders[selectedMode];
    $('library-module-filter').hidden = selectedMode !== 'baodi';
    moduleGroupInput.value = selectedModuleGroup;
    var lastGroup;
    hits.forEach(function (study) {
      if (selectedMode === 'combinations') {
        var group = study.practiceQuestion ? '考前演练' : '组合与变形模板';
        if (group !== lastGroup) {
          list.appendChild(element('li', group, 'library-directory-group'));
          lastGroup = group;
        }
      }
      var row = element('li');
      var label = study.shortId || study.id;
      var link = makeLink('', libraryPath(study, 'overview'), 'support-item');
      if (study.id === selectedStudy) link.setAttribute('aria-current', 'page');
      link.appendChild(element('span', label, 'support-item-id' + (label.length > 2 ? ' wide-id' : '')));
      var description = element('span', '', 'support-item-text');
      description.appendChild(element('strong', study.title));
      link.appendChild(description);
      link.appendChild(svgUse('i-chevron', 'item-chevron'));
      row.appendChild(link);
      list.appendChild(row);
    });
    restoreSelection(list, scrollTop, hasFocus);
    $('library-empty').hidden = hits.length > 0;
  }

  function libraryPath(study, tab, key) {
    return '#library/' + study.id + (tab === 'overview' ? '' : '/' + tab + (key ? '/' + key : ''));
  }

  function heading(text, icon) {
    var title = element('h3', '', 'library-section-title');
    title.appendChild(svgUse(icon));
    title.appendChild(element('span', text));
    return title;
  }

  function listParagraphs(section, items, ordered) {
    var list = element(ordered ? 'ol' : 'ul');
    items.forEach(function (item) { list.appendChild(element('li', item)); });
    section.appendChild(list);
  }

  function renderQuestions(root, questions) {
    root.appendChild(heading('题目原文', 'i-doc'));
    var original = element('div', '', 'library-question-text');
    questions.base.forEach(function (text) { original.appendChild(element('p', text)); });
    root.appendChild(original);
    var grid = element('div', '', 'library-question-grid');
    [questions.base, questions.optional].forEach(function (items, index) {
      if (!items.length) return;
      var section = element('section', '', 'library-requirements' + (index ? ' library-optional' : ''));
      section.appendChild(heading(index ? '选作实验要求' : '基础实验要求', index ? 'i-library-flask' : 'i-target'));
      listParagraphs(section, items, true);
      grid.appendChild(section);
    });
    root.appendChild(grid);
  }

  function renderModule(root, study) {
    var overview = element('section', '', 'library-module-overview');
    overview.appendChild(element('h3', '完成标准'));
    overview.appendChild(element('p', study.verify.replace(/^(?:加载并运行|直接加载运行)[，,]/, ''), 'library-module-result'));

    var related = pathsByModule[study.shortId] || [];
    var followUp = { B15: 'B14', B24: 'M37', M43: 'B15', M53: 'M54' }[study.shortId];
    var application = element('div', '', 'library-module-application');
    application.id = 'library-module-application';
    application.hidden = true;
    application.appendChild(element('p', study.integration));
    var links = element('ul');
    if (related.length) {
      related.forEach(function (target) {
        var row = element('li');
        row.appendChild(makeLink(studies[target].title, libraryPath(studies[target], 'overview'), 'library-module-link'));
        links.appendChild(row);
      });
    } else if (followUp) {
      var next = modulesByShortId[followUp];
      var comparison = element('li');
      comparison.appendChild(makeLink(next.title, libraryPath(next, 'overview'), 'library-module-link'));
      links.appendChild(comparison);
    }
    if (links.childElementCount) application.appendChild(links);

    var toggle = element('button', '在组合题中怎么用', 'library-module-application-toggle');
    toggle.type = 'button';
    toggle.setAttribute('aria-controls', application.id);
    toggle.setAttribute('aria-expanded', 'false');
    toggle.appendChild(svgUse('i-chevron'));
    toggle.onclick = function () {
      application.hidden = !application.hidden;
      toggle.setAttribute('aria-expanded', String(!application.hidden));
    };
    overview.appendChild(toggle);
    overview.appendChild(application);
    root.appendChild(overview);
  }

  function renderModulePath(root, id, path) {
    var section = element('section', '', 'library-module-path');
    var title = element('h3');
    var toggle = element('button', '', 'library-module-path-toggle');
    toggle.type = 'button';
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-controls', 'library-module-path-content');
    toggle.appendChild(svgUse('i-layers'));
    toggle.appendChild(element('span', '可先完成的基础模块'));
    toggle.appendChild(svgUse('i-chevron', 'library-path-chevron'));
    title.appendChild(toggle);
    section.appendChild(title);
    var content = element('div', '', 'library-module-path-content');
    content.id = 'library-module-path-content';
    content.hidden = true;
    toggle.onclick = function () {
      content.hidden = !content.hidden;
      toggle.setAttribute('aria-expanded', String(!content.hidden));
    };
    var steps = element('ol');
    path[1].forEach(function (id) {
      var study = modulesByShortId[id];
      var item = element('li');
      item.appendChild(makeLink(study.title, libraryPath(study, 'overview'), 'library-module-step'));
      steps.appendChild(item);
    });
    content.appendChild(steps);
    content.appendChild(element('p', '各模块可单独验收。合并时对照本题的接线图和 ASM，核对片选、端口方向和中断。'));
    if (additionalStepsByCombo[id]) {
      var alternatives = element('div', '', 'library-module-actions library-module-more');
      content.appendChild(element('h4', '还可以单练'));
      additionalStepsByCombo[id].forEach(function (study) {
        alternatives.appendChild(makeLink(study.title, libraryPath(study, 'overview')));
      });
      content.appendChild(alternatives);
    }
    section.appendChild(content);
    root.appendChild(section);
  }

  function showOverview(study) {
    var notes = $('library-notes');
    notes.textContent = '';
    toggleClass(notes, 'has-experiment-questions', Boolean(study.questions));
    if (study.questions) {
      renderQuestions(notes, study.questions);
      return;
    }
    if (study.mode === 'baodi') {
      renderModule(notes, study);
      return;
    }
    if (study.practiceQuestion) {
      var practice = study.practiceQuestion;
      var answer = element('section', '', 'library-practice-answer');
      answer.appendChild(heading('参考答案', 'i-book'));
      listParagraphs(answer, practice.answer, true);
      notes.appendChild(answer);

      var references = element('div', '', 'library-practice-references');
      practice.links.forEach(function (reference) {
        if (reference[1].split('/')[3] !== practice.code) {
          references.appendChild(makeLink(reference[0], reference[1], 'library-module-link'));
        }
      });
      if (references.children.length) answer.appendChild(references);

      var prompt = element('section', '', 'library-practice-prompt');
      prompt.appendChild(heading('题目要求', 'i-doc'));
      listParagraphs(prompt, practice.prompt, false);
      notes.appendChild(prompt);
      return;
    }
    var question = study.combinationQuestion;
    if (question) {
      var requirements = element('section', '', 'library-requirements library-combination-requirements');
      requirements.appendChild(heading('题目要求', 'i-doc'));
      listParagraphs(requirements, question[0], true);
      notes.appendChild(requirements);
    } else {
      notes.appendChild(heading('题目要求', 'i-doc'));
      notes.appendChild(element('p', study.description, 'library-question-text'));
    }
    if (tdxLibraryModulePaths[study.id]) renderModulePath(notes, study.id, tdxLibraryModulePaths[study.id]);
  }

  function sourceType(id) {
    if (/^E\d+B/.test(id)) return '必修源码';
    if (/^E\d+O/.test(id)) return '选修源码';
    return { V: '变形源码', P: '补充源码', B: '模块源码', M: '模块源码', C: '组合源码' }[id.charAt(0)] || '源码';
  }

  function showLibrarySource(study, wanted) {
    var exact = typeof wanted === 'string' ? wanted.replace(/\.asm$/i, '').toUpperCase() : '';
    var chosen = study.sources.indexOf(exact) >= 0 ? exact : librarySourceOrder(study)[0];
    if (!chosen) return;
    var picker = $('library-asm-select');
    var restoreFocus = picker.contains(document.activeElement);
    picker.textContent = '';
    librarySourceOrder(study).forEach(function (id) {
      var link = makeLink('', libraryPath(study, 'source', id), 'btn library-file-tab');
      var label = sourceType(id);
      var filename = id + '.ASM';
      link.appendChild(svgUse('i-doc'));
      link.appendChild(element('span', label.replace(/源码$/, '') + ' · ' + filename));
      link.setAttribute('aria-label', label + ' · ' + filename);
      if (id === chosen) {
        link.setAttribute('aria-current', 'true');
      }
      picker.appendChild(link);
    });
    var selectedLink = picker.querySelector('[aria-current="true"]');
    if (restoreFocus) focusNoScroll(selectedLink);
    var code = $('library-code');
    var source = sourceCode(chosen);
    if (code.getAttribute('data-source') !== chosen) {
      var info = window.tdxRenderAsm(code, source);
      put('library-lines', '共 ' + info.totalLines + ' 行');
      code.setAttribute('data-source', chosen);
      code.scrollTop = 0;
      code.scrollLeft = 0;
    }
    selectedSource = chosen;
    openTemplateByStudy[study.id] = chosen;
    put('library-filename', chosen + '.ASM');
    put('library-source-type', sourceType(chosen));
    $('library-copy-feedback').hidden = true;
    $('library-copy').disabled = !source;
  }

  function librarySourceOrder(study) {
    return study.sources.slice().sort(function (a, b) {
      var order = { B: 0, O: 1 };
      var first = /^E/.test(a) ? order[a.charAt(3)] : 2;
      var second = /^E/.test(b) ? order[b.charAt(3)] : 2;
      return first - second || a.localeCompare(b);
    });
  }

  function figureUrl(page) {
    return assetRoot + 'FIG/P' + page + '.png';
  }

  function assignFigure(study, id, page, isChapterReference) {
    var original = $('library-original');
    original.hidden = !page;
    $('library-pdf').href = assetRoot + '微机系统与接口实验讲义（2026版）.pdf' + (page ? '#page=' + page : '');
    if (!page) return;
    var image = $('library-diagram');
    var url = figureUrl(page);
    $('library-diagram-error').hidden = true;
    if (image.getAttribute('src') !== url) image.setAttribute('src', url);
    image.alt = '2026 版讲义 PDF 第 ' + page + ' 页原图';
    $('figure-original').href = url;
    $('library-hide-original').href = libraryPath(study, 'figures', id);
    put('diagram-caption', '讲义 P' + page + ' · PDF 第 ' + page + ' 页' +
      (isChapterReference ? ' · 章节参考，当前接线按清单' : ''));
    if (focusOriginal) {
      focusOriginal = false;
      $('diagram-caption').focus();
    }
  }

  function renderPlanPicker(study, id, pages, page) {
    var picker = $('library-wire-plan');
    picker.textContent = '';
    librarySourceOrder(study).forEach(function (code) {
      var option = element('option', sourceType(code).replace(/源码$/, '') + ' · ' +
        code + '.ASM · ' + (sourceNames[code] || study.title));
      option.value = code;
      picker.appendChild(option);
    });
    picker.value = id;
    picker.onchange = function () { location.hash = libraryPath(study, 'figures', picker.value).slice(1); };
    $('library-plan-picker').hidden = study.sources.length <= 1;

    var correspondingSource = $('library-wire-source');
    correspondingSource.href = libraryPath(study, 'source', id);
    correspondingSource.textContent = '查看 ' + id + '.ASM';

    var controls = $('figure-picker');
    var hadFocus = controls.contains(document.activeElement);
    controls.textContent = '';
    pages.forEach(function (number) {
      var figures = tdxLibraryFigureIndex[number] || [];
      var link = makeLink('原图 P' + number, libraryPath(study, 'figures', id + '/P' + number), 'btn');
      if (number === page) link.setAttribute('aria-current', 'true');
      link.title = figures.length ? '图 ' + figures.join('、') : '讲义 PDF 第 ' + number + ' 页';
      link.onclick = function (event) {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        if (number === page) $('diagram-caption').focus();
        else focusOriginal = true;
      };
      controls.appendChild(link);
    });
    if (hadFocus) focusNoScroll(controls.querySelector('[aria-current="true"]'));
  }

  function wireNotes(caption, items) {
    var panel = element('div', '', 'library-board-notes');
    var button = element('button', caption, 'library-note-toggle');
    var content = element('div');
    button.type = 'button';
    button.setAttribute('aria-expanded', 'false');
    content.hidden = true;
    listParagraphs(content, items, false);
    button.onclick = function () {
      content.hidden = !content.hidden;
      button.setAttribute('aria-expanded', String(!content.hidden));
    };
    panel.appendChild(button);
    panel.appendChild(content);
    return panel;
  }

  function wireRow(wire) {
    return wire[0] + ' ' + wire[2] + ' → ' + wire[1] + ' ' + wire[3];
  }

  function renderWiring(study, id, plan) {
    var root = $('library-wire-view');
    var planKey = study.id + '/' + id;
    if (root.getAttribute('data-plan') === planKey) return;
    root.setAttribute('data-plan', planKey);
    root.textContent = '';
    var timerLed = /^(E06O1|V06LED2S)$/.test(id);
    var groupsForPlan = window.tdxLibraryWiring.groups(plan.wires, timerLed);
    var checks = checkedPlans[planKey] || (checkedPlans[planKey] = Object.create(null));
    var notices = [];
    if (plan.pending) notices.push('仍有接线端子待核对。图中只画现有资料可定位的连接。');
    if (plan.noWires) notices.push('本程序只在联机软件中运行，无需外接跳线。');
    if (groupsForPlan.some(function (group) { return group.unresolved; })) notices.push('存在待核对的端子范围，请查看清单对应项和原始资料。');
    notices.forEach(function (note) { root.appendChild(element('p', note, plan.pending ? 'library-wire-warning' : 'library-wire-note')); });
    if (!groupsForPlan.length) return;

    var layout = element('div', '', 'library-wire-layout');
    var drawing = element('section', '', 'library-wire-card');
    var drawHead = element('div', '', 'library-wire-head');
    drawHead.appendChild(heading('完整接线图', 'i-wire'));
    drawing.appendChild(drawHead);
    var zoom = element('button', '放大', 'btn library-zoom');
    zoom.type = 'button';
    zoom.setAttribute('aria-pressed', 'false');
    zoom.setAttribute('aria-controls', 'library-wiring-diagrams');
    drawHead.appendChild(zoom);
    var canvas = element('div', '', 'library-schematic-canvas' + (timerLed ? ' library-timer-diagram' : ''));
    canvas.id = 'library-wiring-diagrams';
    var frame = element('div', '', 'library-schematic-frames');
    frame.innerHTML = window.tdxLibraryWiring.diagram(plan.wires, groupsForPlan, timerLed);
    canvas.appendChild(frame);
    drawing.appendChild(canvas);
    zoom.onclick = function () {
      var enlarged = zoom.getAttribute('aria-pressed') === 'false';
      zoom.setAttribute('aria-pressed', String(enlarged));
      zoom.textContent = enlarged ? '还原' : '放大';
      toggleClass(layout, 'is-enlarged', enlarged);
    };

    var listCard = element('section', '', 'library-wire-card');
    var listHead = element('div', '', 'library-wire-head');
    listHead.appendChild(heading('连接说明', 'i-doc'));
    listCard.appendChild(listHead);
    var progress = element('span', '', 'library-wire-progress');
    progress.setAttribute('aria-live', 'polite');
    listHead.appendChild(progress);
    var list = element('ol', '', 'library-wire-steps');
    var wireNodes = canvas.querySelectorAll('[data-wire]');
    var svgByIndex = Object.create(null);
    Array.prototype.forEach.call(wireNodes, function (node) { svgByIndex[node.getAttribute('data-wire')] = node; });
    var checkboxes = [];
    var selected = [];
    var activeButton;

    function refreshChecks() {
      var count = 0;
      checkboxes.forEach(function (entry) {
        var checked = Boolean(checks[entry.index]);
        entry.box.checked = checked;
        if (checked) count += 1;
        if (svgByIndex[entry.index]) {
          svgByIndex[entry.index].setAttribute('class', 'lib-schematic-wire' +
            (selected.indexOf(entry.index) >= 0 ? ' is-active' : '') + (checked ? ' is-checked' : ''));
        }
      });
      progress.textContent = count + '/' + checkboxes.length + ' 根';
    }

    function selectGroup(button, indexes, reveal) {
      if (activeButton) activeButton.setAttribute('aria-pressed', 'false');
      activeButton = button;
      activeButton.setAttribute('aria-pressed', 'true');
      selected = indexes;
      refreshChecks();
      var node = svgByIndex[indexes[0]];
      if (!reveal || !node) return;
      var target = node.getBoundingClientRect();
      if (target.top < 0) window.scrollBy(0, target.top - 72);
      else if (target.bottom > window.innerHeight) window.scrollBy(0, target.bottom - window.innerHeight + 24);
    }

    groupsForPlan.forEach(function (group, index) {
      var row = element('li', '', 'library-wire-step' + (group.wires.length === 1 ? ' is-single' : ''));
      var action = element('button', '', 'library-wire-select');
      var description = element('span', group.from + ' → ' + group.to);
      action.type = 'button';
      action.appendChild(element('span', String(index + 1), 'library-wire-number'));
      action.appendChild(description);
      row.appendChild(action);
      if (group.unresolved) {
        action.disabled = true;
        row.appendChild(element('p', '端子范围待核对', 'library-wire-warning'));
      } else {
        action.setAttribute('aria-pressed', 'false');
        var cables = element('div', '', 'library-wire-cables');
        cables.hidden = group.wires.length > 1;
        var toggle;
        if (group.wires.length > 1) {
          toggle = element('button', group.wires.length + ' 根', 'library-wire-expand');
          toggle.type = 'button';
          toggle.setAttribute('aria-label', '逐根查看 ' + group.from + ' 到 ' + group.to);
          toggle.setAttribute('aria-expanded', String(!cables.hidden));
          toggle.onclick = function () {
            cables.hidden = !cables.hidden;
            this.setAttribute('aria-expanded', String(!cables.hidden));
          };
          row.appendChild(toggle);
        }
        group.wires.forEach(function (wire) {
          var label = element('label', '', 'library-wire-check');
          var box = element('input');
          box.type = 'checkbox';
          box.setAttribute('aria-label', wireRow(wire.row));
          box.onchange = function () {
            checks[wire.index] = box.checked;
            selectGroup(action, [wire.index], false);
          };
          checkboxes.push({ box: box, index: wire.index });
          label.appendChild(box);
          if (group.wires.length > 1) label.appendChild(element('span', wire.row[2] + ' → ' + wire.row[3]));
          cables.appendChild(label);
        });
        row.appendChild(cables);
        action.onclick = function () {
          selectGroup(action, group.wires.map(function (wire) { return wire.index; }), true);
        };
      }
      list.appendChild(row);
    });
    refreshChecks();
    listCard.appendChild(list);
    layout.appendChild(drawing);
    layout.appendChild(listCard);
    root.appendChild(layout);
    if (plan.notes.length) {
      drawing.appendChild(element('p', plan.notes[0], 'library-wire-note'));
      if (plan.notes.length > 1) {
        drawing.appendChild(wireNotes('板内连接与接线说明', plan.notes.slice(1)));
      }
    }
  }

  function showDiagram(study, key, pageKey, requestedSource) {
    var code = String(key || '').toUpperCase().replace(/\.ASM$/, '');
    var pageMatch = /^P(\d+)$/.exec(String(pageKey || code).toUpperCase());
    var hasExplicitTemplate = study.sources.indexOf(code) >= 0 || Boolean(requestedSource);
    var id = study.sources.indexOf(code) >= 0 ? code :
      (requestedSource || (study.id === '06' ? 'E06O1' : study.sources[0]));
    var plan = libraryPlan(study, id);
    var pages = plan.figures.filter(function (page) { return tdxLibraryFigureIndex[page]; });
    var requestedPage = pageMatch ? Number(pageMatch[1]) : null;
    if (requestedPage && pages.indexOf(requestedPage) < 0 && !hasExplicitTemplate) {
      var found = study.sources.filter(function (source) {
        return libraryPlan(study, source).figures.indexOf(requestedPage) >= 0;
      })[0];
      if (found) {
        id = found;
        plan = libraryPlan(study, id);
        pages = plan.figures.filter(function (page) { return tdxLibraryFigureIndex[page]; });
      }
    }
    // Preserve old bookmarks to chapter figures without offering unrelated figures for this template.
    var chapterReference = requestedPage && pages.indexOf(requestedPage) < 0 &&
      study.figures.indexOf(requestedPage) >= 0 && tdxLibraryFigureIndex[requestedPage];
    if (chapterReference) pages.push(requestedPage);
    var page = pages.indexOf(requestedPage) >= 0 ? requestedPage : null;
    openTemplateByStudy[study.id] = id;
    var isCombination = study.mode === 'combinations';
    $('library-figures').querySelector('.library-wire-toolbar').hidden = isCombination;
    if (!isCombination) renderPlanPicker(study, id, pages, page);
    assignFigure(study, id, page, chapterReference);
    renderWiring(study, id, plan);
  }

  function detail(study, tab, key, page, requestedSource) {
    var detailPanel = $('library-detail');
    $('library-no-detail').hidden = Boolean(study);
    detailPanel.hidden = !study;
    var studyChanged = activeStudy !== study;
    activeStudy = study;
    if (!study) return;
    selectedLibraryTab = libraryTabs.indexOf(tab) >= 0 ? tab : tab === 'handout' ? 'figures' : 'overview';
    var badge = study.mode === 'experiments' ? study.type : study.shortId || study.id;
    put('library-badge', badge);
    toggleClass($('library-badge'), 'wide', badge.length > 5);
    put('library-title', study.title);
    all('[data-library-tab]').forEach(function (button) {
      var name = button.getAttribute('data-library-tab');
      button.setAttribute('aria-selected', String(name === selectedLibraryTab));
      button.tabIndex = name === selectedLibraryTab ? 0 : -1;
      $('library-' + name).hidden = name !== selectedLibraryTab;
    });
    if (studyChanged) $('library-' + selectedLibraryTab).scrollTop = 0;
    put('library-tab-overview-label', study.practiceQuestion ? '参考答案' : (study.mode === 'baodi' ? '模块做法' : '题目要求'));
    put('library-tab-source-label', study.practiceQuestion ? '参考 ASM' : 'ASM 源码');
    if (selectedLibraryTab === 'overview') showOverview(study);
    if (selectedLibraryTab === 'figures') showDiagram(study, key, page, requestedSource);
    if (selectedLibraryTab === 'source') showLibrarySource(study, key || requestedSource);
  }

  var quickSearchButtons = all('[data-library-query]');

  function currentQuery() {
    return normalizeQuery($('library-search').value);
  }

  function refreshLibrary(tab, key, page, requestedSource) {
    var query = currentQuery();
    quickSearchButtons.forEach(function (button) {
      var matched = normalizeQuery(button.getAttribute('data-library-query')) === query;
      button.setAttribute('aria-pressed', String(matched));
    });
    var counts = Object.create(null);
    var hits = [];
    var total = 0;
    libraryModes.forEach(function (mode) {
      var matches = groups[mode].filter(function (study) { return matchesStudy(study, query); });
      if (mode === selectedMode) hits = matches;
      counts[mode] = matches.length;
      total += matches.length;
    });
    if (selectedMode === 'baodi' && selectedModuleGroup !== 'all') {
      hits = hits.filter(function (study) { return study.moduleGroup === selectedModuleGroup; });
    }
    var record = hits.filter(function (item) { return item.id === selectedStudy; })[0] || hits[0];
    if (record) selectedStudy = record.id;
    all('[data-library-mode]').forEach(function (button) {
      var mode = button.getAttribute('data-library-mode');
      var label = button.getAttribute('data-base-label');
      button.querySelector('span').textContent = query ? label + ' ' + counts[mode] : label;
      button.setAttribute('aria-pressed', String(selectedMode === mode));
    });
    renderLibraryList(hits, total, Boolean(query));
    detail(record, tab, key, page, requestedSource);
    var alternatives = $('library-other-modes');
    alternatives.textContent = '';
    if (!record) {
      var filteredModules = selectedMode === 'baodi' && selectedModuleGroup !== 'all' && counts.baodi;
      put('library-no-detail-title', total ? '当前分类没有匹配结果' : '没有找到匹配的资料');
      put('library-no-detail-hint', filteredModules ? '其他功能中有匹配模块，把功能筛选切回「全部功能」即可查看。' :
        total ? '全库找到 ' + total + ' 项，可切换到有结果的分类。' : '试试芯片型号、讲义图号或 ASM 文件名。');
      libraryModes.forEach(function (mode) {
        if (counts[mode] && !(filteredModules && mode === 'baodi')) alternatives.appendChild(makeLink(libraryModeTitles[mode] + '（' + counts[mode] + '）', '#library/' + mode));
      });
    }
  }

  function setSearch(value, tab, key) {
    $('library-search').value = value;
    $('library-directory-search').value = value;
    refreshLibrary(tab, key);
  }

  function setGlobalSearch(value) {
    selectedModuleGroup = 'all';
    setSearch(value, 'overview');
  }

  quickSearchButtons.forEach(function (button) {
    button.onclick = function () {
      var value = button.getAttribute('data-library-query');
      setGlobalSearch(currentQuery() === normalizeQuery(value) ? '' : value);
    };
  });

  function reportLibraryCopy(message) {
    clearTimeout(copyFeedbackTimer);
    put('library-copy-feedback', message);
    $('library-copy-feedback').hidden = false;
    copyFeedbackTimer = setTimeout(function () { $('library-copy-feedback').hidden = true; }, 4200);
  }

  $('library-search-form').onsubmit = function (event) {
    event.preventDefault();
    if (!activeStudy) return;
    var exactSource = currentQuery().toUpperCase().replace(/\.ASM$/, '');
    if (exactSource === activeStudy.shortId) exactSource = activeStudy.sources[0];
    var openSource = activeStudy.sources.indexOf(exactSource) >= 0;
    var tab = openSource ? 'source' : 'overview';
    var path = libraryPath(activeStudy, tab, openSource ? exactSource : null);
    if (location.hash !== path) location.hash = path.slice(1);
    else refreshLibrary(tab, exactSource);
  };
  ['library-search', 'library-directory-search'].forEach(function (id) {
    var composing = false;
    var input = $(id);
    function filter() {
      if (composing) return;
      if (id === 'library-search') setGlobalSearch(input.value);
      else setSearch(input.value, 'overview');
    }
    input.addEventListener('compositionstart', function () { composing = true; });
    input.addEventListener('compositionend', function () { composing = false; filter(); });
    input.oninput = filter;
  });
  $('library-reset-search').onclick = function () {
    setSearch('', 'overview');
    $('library-search').focus();
  };
  $('library-copy').onclick = function () {
    var id = selectedSource;
    var source = sourceCode(id);
    if (source) window.tdxCopyText(source, function (copied) {
      if (selectedSource !== id || selectedLibraryTab !== 'source') return;
      reportLibraryCopy(copied ? '已复制 ' + id + '.ASM 的完整源码。' : '复制失败，可以在源码区选中文本后手动复制。');
    }, $('library-copy'));
  };
  moduleGroupInput.onchange = function () {
    var route = 'library/baodi/' + moduleGroupInput.value;
    if (location.hash === '#' + route) supportRoute();
    else location.hash = route;
  };
  $('library-diagram').onerror = function () { $('library-diagram-error').hidden = false; };
  all('[data-library-mode]').forEach(function (button) {
    button.onclick = function () {
      var mode = button.getAttribute('data-library-mode');
      if (mode !== selectedMode) location.hash = 'library/' + mode;
    };
  });
  all('[data-library-tab]').forEach(function (button) {
    button.onclick = function () {
      if (!activeStudy) return;
      var tab = button.getAttribute('data-library-tab');
      if (tab === selectedLibraryTab) return;
      var template = openTemplateByStudy[activeStudy.id];
      location.hash = libraryPath(activeStudy, tab, template).slice(1);
    };
    button.onkeydown = function (event) {
      if (['ArrowLeft', 'ArrowRight', 'Home', 'End', 'Left', 'Right'].indexOf(event.key) < 0) return;
      var tabs = all('[data-library-tab]:not([hidden])');
      var index = tabs.indexOf(button);
      var direction = /Left$/.test(event.key) ? tabs.length - 1 : 1;
      var next = event.key === 'Home' ? tabs[0] : event.key === 'End' ? tabs[tabs.length - 1] : tabs[(index + direction) % tabs.length];
      event.preventDefault();
      next.click();
      next.focus();
    };
  });

  var repairGroups = Object.create(null);
  var repairGroupNames = Object.create(null);
  var diagnostics = Object.create(null);
  var repairGroupIcons = {common: 'i-wrench', software: 'i-code', bus: 'i-layers', led: 'i-bulb',
    ram: 'i-chip', irq: 'i-wire', adc: 'i-sliders', wave: 'i-wave', pit: 'i-clock', serial: 'i-plug',
    display: 'i-display', keys: 'i-keyboard', timer: 'i-clock'};
  var repairCardLabels = {software: '汇编链接与运行', bus: '片选与总线', pit: '8254 定时计数',
    led: 'LED 与开关', display: '数码管', keys: '键盘', serial: '串口与通信',
    adc: 'ADC 采样', ram: '外扩内存', wave: 'DAC 与波形', irq: '8259 中断',
    timer: '组合题与倒计时', common: '其他常见异常'};
  tdxDiagnostics.groups.forEach(function (group) {
    repairGroups[group.id] = [];
    repairGroupNames[group.id] = group.title;
  });
  tdxDiagnostics.cases.forEach(function (item) {
    diagnostics[item.id] = item;
    repairGroups[item.group].push(item);
  });
  var ambiguousAliases = ['全灭', '全亮', '乱码', '闪烁', '无响应', '没反应', '乱跳', '没有反应', '没有收到', '只响一次', '只触发一次', '接反', '读回ff'];
  var defaultIssues = {software: 'load', bus: 'port', led: 'led', ram: 'ram', irq: 'irq', adc: 'adc',
    wave: 'wave', pit: 'pit-none', serial: 'serial', display: 'display-dark', keys: 'keys-none', timer: 'timer-start'};
  var queryInput = $('diagnostic-query');
  var repairRoute;
  var focusAfterRepairRoute = null;
  var branches = Object.create(null);

  function normalizeRepair(value) {
    return value.replace(/[！-～]/g, function (letter) {
      return String.fromCharCode(letter.charCodeAt(0) - 0xFEE0);
    }).toLowerCase().replace(/\bcom(?=\d)/g, 'com ').replace(/[^a-z0-9\u3400-\u9fff]+/g, ' ').replace(/^\s+|\s+$/g, '');
  }

  function includesRepair(text, compact, phrase) {
    if (/[\u3400-\u9fff]/.test(phrase)) return compact.indexOf(phrase.replace(/ /g, '')) >= 0;
    return new RegExp('(^|[^a-z0-9])' + phrase + '($|[^a-z0-9])').test(text);
  }

  function findRepairs(text) {
    var compact = text.replace(/ /g, '');
    var context = tdxDiagnostics.groups.map(function (group) {
      var weight = group.keywords.reduce(function (score, term) {
        var word = normalizeRepair(term);
        return includesRepair(text, compact, word) ? Math.max(score, Math.min(word.length * 3, 16)) : score;
      }, 0);
      if (group.id === 'irq' && /(^|[^a-z0-9])(mir|irq) *[0-7](?![a-z0-9])/.test(text)) weight = Math.max(weight, 12);
      if (group.id === 'led' && /(^|[^a-z0-9])p[ab] *[0-7](?![a-z0-9])/.test(text)) weight = Math.max(weight, 12);
      return {group: group, weight: weight};
    }).filter(function (item) { return item.weight > 0; }).sort(function (a, b) {
      return b.weight - a.weight;
    });
    var groupWeights = Object.create(null);
    context.forEach(function (entry) { groupWeights[entry.group.id] = entry.weight; });

    var ranked = tdxDiagnostics.cases.map(function (item) {
      var weight = groupWeights[item.group] || 0;
      var title = normalizeRepair(item.title);
      var score = item.aliases.concat([title]).reduce(function (best, alias) {
        var phrase = normalizeRepair(alias);
        if (!phrase || !includesRepair(text, compact, phrase)) return best;
        if (phrase.replace(/ /g, '') === compact) return Math.max(best, 95 + weight);
        if (item.id === 'power' && new RegExp('(没有|没出现|未出现|无)' + phrase).test(compact)) return best;
        var approximate = ambiguousAliases.indexOf(phrase) >= 0;
        if (approximate && !weight && context.length) return best;
        var points = approximate ? 8 : 14 + Math.min(phrase.length, 16) * 3;
        return Math.max(best, points + weight);
      }, 0);
      item.signals.forEach(function (terms) {
        if (terms.every(function (term) { return includesRepair(text, compact, term); })) {
          score = Math.max(score, 17 + Math.min(terms.join('').length, 16) * 3 + weight);
        }
      });
      if (item.id === 'general' && score && context.length) score = 2;
      if (item.id === 'power' && score) score += 200;
      return {item: item, score: score};
    }).filter(function (entry) { return entry.score > 0; });

    if ((!ranked.length || ranked.every(function (entry) { return entry.item.id === 'general'; })) &&
        /没反应|无反应|没有反应|不工作|无响应|不响应|无法运行|跑不起来|不正常/.test(compact)) {
      context.forEach(function (entry) {
        var id = defaultIssues[entry.group.id];
        if (id) ranked.push({item: diagnostics[id], score: 4 + entry.weight});
      });
    }
    // A chip or signal name on its own lists the relevant group. Other unmatched
    // phrases keep their group links in the zero-result view.
    context.forEach(function (entry) {
      var isLookup = entry.group.keywords.some(function (keyword) { return normalizeRepair(keyword) === text; }) ||
        (/^(mir|irq)\s*[0-7]$/.test(text) && entry.group.id === 'irq') ||
        (/^p[ab]\s*[0-7]$/.test(text) && entry.group.id === 'led');
      if (!isLookup) return;
      repairGroups[entry.group.id].forEach(function (item) {
        if (!ranked.some(function (hit) { return hit.item === item; })) {
          ranked.push({item: item, score: Math.max(24, entry.weight)});
        }
      });
    });
    ranked.sort(function (a, b) { return b.score - a.score; });
    var bestScore = ranked.length ? ranked[0].score : 0;
    var cutoff = Math.min(24, bestScore > 2 ? Math.max(3, bestScore / 2) : bestScore);
    var results = ranked.filter(function (entry) {
      return entry.score >= cutoff;
    }).map(function (entry) { return entry.item; });
    var primary = results[0];
    var related = primary && primary.detail && primary.detail.related || [];
    related = related.map(function (id) { return diagnostics[id]; }).filter(function (item) {
      return item && results.indexOf(item) < 0;
    });
    return {results: results.concat(related), related: related, groups: context.map(function (entry) { return entry.group; })};
  }

  function repairHref(path, query, context) {
    var fields = [];
    if (query) fields.push('q=' + encodeURIComponent(query.replace(/[\ud800-\udbff]$/, '')));
    if (context) fields.push('from=' + context);
    return '#troubleshoot' + (path || fields.length ? '/' + (path || 'groups') : '') +
      (fields.length ? '?' + fields.join('&') : '');
  }

  function readRepairRoute() {
    var url = location.hash.split('?');
    var parts = url[0].slice(1).split('/');
    var fields = Object.create(null);
    (url[1] || '').split('&').forEach(function (pair) {
      var equal = pair.indexOf('=');
      if (equal < 0) return;
      try {
        fields[pair.slice(0, equal)] = decodeURIComponent(pair.slice(equal + 1));
      } catch (ignored) { /* Ignore a malformed shared URL field. */ }
    });
    var group = parts[1] === 'group' ? (parts[2] || '') : '';
    var expandedGroups = group === 'all' ? repairDisplayGroups.slice() :
      group.split(',').filter(function (id, index, ids) {
        return repairGroups[id] && ids.indexOf(id) === index;
      });
    return {
      id: parts[1], expandedGroups: expandedGroups,
      query: (fields.q || '').slice(0, queryInput.maxLength),
      from: /^[a-z0-9-]{1,50}$/.test(fields.from || '') ? fields.from : ''
    };
  }

  function repairCaseHref(item) {
    var inSearch = repairRoute.search && repairRoute.search.results.indexOf(item) >= 0;
    return repairHref(item.id, inSearch ? repairRoute.query : '', repairRoute.from);
  }

  function goToRepair(href, focus) {
    if (location.hash === href) {
      renderRepairs(focus);
    } else {
      focusAfterRepairRoute = {href: href, target: focus};
      location.hash = href;
    }
  }

  var repairCards = Object.create(null);
  var preferredGroupOrder = ['software', 'bus', 'pit', 'led', 'display', 'keys', 'serial', 'adc', 'ram', 'wave', 'irq', 'timer', 'common'];
  var repairDisplayGroups = preferredGroupOrder.concat(tdxDiagnostics.groups.map(function (group) { return group.id; }))
    .filter(function (id, index, allIds) { return repairGroups[id] && allIds.indexOf(id) === index; });
  var repairToggleAll = $('diagnostic-toggle-all');
  put('diagnostic-group-total', '（' + repairDisplayGroups.length + ' 组 · ' + tdxDiagnostics.cases.length + ' 条）');
  repairToggleAll.onclick = function () {
    var allExpanded = repairRoute.expandedGroups.length === repairDisplayGroups.length;
    goToRepair(repairHref(allExpanded ? '' : 'group/all', '', repairRoute.from), repairToggleAll.id);
  };
  repairDisplayGroups.forEach(function (id) {
    var card = element('section', '', 'repair-group');
    var button = element('button', '', 'repair-group-toggle');
    var copy = element('span', '', 'repair-group-name');
    var list = element('ul', '', 'repair-group-list');
    var entries = repairGroups[id];
    button.type = 'button';
    button.id = 'repair-group-' + id;
    list.id = button.id + '-cases';
    list.hidden = true;
    button.setAttribute('aria-controls', list.id);
    button.setAttribute('aria-expanded', 'false');
    copy.appendChild(element('strong', repairCardLabels[id] || repairGroupNames[id]));
    copy.appendChild(element('small', entries.length + ' 条'));
    button.appendChild(svgUse(repairGroupIcons[id], 'repair-group-icon'));
    button.appendChild(copy);
    button.appendChild(svgUse('i-chevron', 'repair-chevron'));
    button.onclick = function () {
      var groups = repairRoute.expandedGroups.slice();
      var index = groups.indexOf(id);
      if (index < 0) groups.push(id);
      else groups.splice(index, 1);
      var path = groups.length ? 'group/' + groups.join(',') : '';
      goToRepair(repairHref(path, '', repairRoute.from), button.id);
    };
    card.appendChild(button);
    card.appendChild(list);
    $('diagnostic-groups').appendChild(card);
    repairCards[id] = {button: button, list: list, links: entries.map(function (item) {
      var row = element('li');
      var link = makeLink(item.title, repairHref(item.id), 'repair-group-case');
      link.appendChild(svgUse('i-chevron', 'repair-chevron'));
      row.appendChild(link);
      list.appendChild(row);
      return link;
    })};
  });

  function renderRepairGroups() {
    var allExpanded = repairRoute.expandedGroups.length === repairDisplayGroups.length;
    repairToggleAll.setAttribute('aria-expanded', String(allExpanded));
    put('diagnostic-toggle-all-label', allExpanded ? '收起全部' : '展开全部');
    tdxDiagnostics.groups.forEach(function (group) {
      var card = repairCards[group.id];
      var active = repairRoute.expandedGroups.indexOf(group.id) >= 0;
      card.button.setAttribute('aria-expanded', String(active));
      card.list.hidden = !active;
      if (active) {
        card.links.forEach(function (link, index) {
          link.href = repairCaseHref(repairGroups[group.id][index]);
        });
      }
    });
  }

  function renderRepairRail(items, selected, matched) {
    var list = $('symptom-list');
    var scrollTop = list.scrollTop;
    var title = repairGroupNames[selected.group];
    put('diagnostic-list-label', matched ? (matched.related.length ? '相关故障 · 共' : '搜索结果 · 共') : title);
    put('diagnostic-count', String(items.length));
    var back = $('diagnostic-clear');
    back.href = repairHref(matched ? '' : 'group/' + selected.group, '', repairRoute.from);
    back.textContent = matched ? '返回分组' : '返回' + title;
    list.textContent = '';
    var rows = element('ul', '', 'repair-case-list');
    items.forEach(function (item, index) {
      var row = element('li');
      var link = makeLink('', repairCaseHref(item), 'repair-case-row');
      var copy = element('span', '', 'repair-case-copy');
      var titleLabel = element('strong', item.listTitle);
      if (item.listTitle !== item.title) titleLabel.title = item.title;
      copy.appendChild(titleLabel);
      var category = element('small', '');
      category.appendChild(svgUse(repairGroupIcons[item.group]));
      var related = matched && matched.related.indexOf(item) >= 0;
      category.appendChild(element('span', repairGroupNames[item.group]));
      if (related) category.appendChild(element('em', '关联', 'repair-related-tag'));
      copy.appendChild(category);
      if (item.id === selected.id) link.setAttribute('aria-current', 'true');
      link.appendChild(element('span', String(index + 1), 'repair-case-index'));
      link.appendChild(copy);
      link.appendChild(svgUse('i-chevron', 'repair-chevron'));
      row.appendChild(link);
      rows.appendChild(row);
    });
    list.appendChild(rows);
    list.scrollTop = scrollTop;
    var currentLink = list.querySelector('[aria-current="true"]');
    if (!currentLink) return;
    var bounds = list.getBoundingClientRect();
    var currentBounds = currentLink.getBoundingClientRect();
    if (currentBounds.bottom > bounds.bottom) list.scrollTop += currentBounds.bottom - bounds.bottom;
    if (currentBounds.top < bounds.top) list.scrollTop -= bounds.top - currentBounds.top;
  }

  function guideAsset(id) {
    if (!/^g\d{2}$/.test(id || '')) return '';
    var key = id.slice(1);
    var guide = tdxReferenceFiles.guides[key] || tdxLibraryExtraGuides[key];
    return guide ? assetRoot + 'guides/' + guide.file : '';
  }

  function repairResource(link) {
    var parts = link[1].split('/');
    if (parts[0] === 'troubleshoot' && diagnostics[parts[1]]) {
      return makeLink(link[0], repairCaseHref(diagnostics[parts[1]]), 'repair-resource');
    }
    if (parts[0] === 'supplement') parts = ['library', parts[1], 'source', parts[1]];
    var icon = 'i-doc';
    var label = link[0];
    var guide = parts[0] === 'library' && guideAsset(parts[1]);
    if (guide) {
      var documentLink = externalLink('', guide, 'repair-resource');
      documentLink.appendChild(svgUse(icon));
      documentLink.appendChild(element('span', label));
      return documentLink;
    }
    if (parts[0] === 'library' && studies[parts[1]]) {
      var study = studies[parts[1]];
      if (parts[2] === 'source') {
        if (study.sources.indexOf(parts[3]) < 0 || !sourceCode(parts[3])) return null;
        icon = 'i-code';
        label = parts[3] + '.ASM';
      } else if (parts[2] === 'figures') {
        if (parts[3] && study.sources.indexOf(parts[3]) < 0) return null;
        if (parts[4] && (!/^P\d+$/.test(parts[4]) || study.figures.indexOf(Number(parts[4].slice(1))) < 0)) return null;
        icon = 'i-book';
      }
    } else if (parts[0] === 'tools' && toolNames[parts[1]]) {
      icon = 'i-sliders';
    } else {
      return null;
    }
    var resource = makeLink('', '#' + parts.join('/'), 'repair-resource');
    resource.appendChild(svgUse(icon));
    resource.appendChild(element('span', label));
    return resource;
  }

  function appendRepairResources(container, links) {
    container.textContent = '';
    links.forEach(function (link) {
      var resource = repairResource(link);
      if (resource) container.appendChild(resource);
    });
  }

  function fillRepairList(list, items) {
    list.textContent = '';
    items.forEach(function (item) { list.appendChild(element('li', item)); });
  }

  function renderRepairContext() {
    var problem = repairRoute.from && window.tdxRestoreRepairExercise(repairRoute.from) && window.tdxCurrentExercise;
    $('diagnostic-context').hidden = !problem;
    if (problem) {
      put('diagnostic-exercise', problem.title + ' · ' + problem.filename);
      put('diagnostic-modules', problem.modules.join(' / '));
    }
    return problem;
  }

  function renderRepairDetail(item) {
    var details = item.detail;
    var isPit = item.id === 'pit-one';
    $('diagnostic-checks').setAttribute('data-case', item.id);
    put('diagnostic-title', item.title);
    put('diagnostic-category', repairGroupNames[item.group]);
    var icon = $('diagnostic-case-icon');
    icon.textContent = '';
    icon.appendChild(svgUse(repairGroupIcons[item.group]));
    put('diagnostic-summary', details ? details.phenomenon : item.title);
    fillRepairList($('diagnostic-knowledge'), details ? details.knowledge : [item.summary]);
    $('diagnostic-causes').hidden = !details;
    fillRepairList($('diagnostic-cause-list'), details ? details.causes : []);
    appendRepairResources($('diagnostic-links'), item.first[3]);
    put('diagnostic-action-label', item.first[0]);
    put('diagnostic-instruction', item.first[1]);
    put('diagnostic-expect', item.first[2]);
    $('diagnostic-wave').hidden = !isPit;
    $('diagnostic-purpose-row').hidden = !details;
    put('diagnostic-purpose', details ? item.summary : '');
    ['yes', 'no'].forEach(function (key, index) {
      put('diagnostic-' + key + '-label', item.outcomes[index][0]);
      put('diagnostic-' + key + '-next', details && details.next ? details.next[index] : item.outcomes[index][1]);
      var hint = details ? details.hints[index] : '';
      put('diagnostic-' + key + '-hint', hint);
      $('diagnostic-' + key + '-hint').hidden = !hint;
    });
    renderRepairBranch(item);
  }

  function renderRepairBranch(item) {
    var choice = branches[item.id];
    var panel = $('diagnostic-resolution');
    var chosen = typeof choice === 'number';
    $('diagnostic-yes').setAttribute('aria-pressed', String(choice === 0));
    $('diagnostic-no').setAttribute('aria-pressed', String(choice === 1));
    panel.hidden = !chosen;
    if (!chosen) return;
    var outcome = item.outcomes[choice];
    var body = $('diagnostic-resolution-body');
    body.textContent = '';
    panel.setAttribute('data-branch', choice === 0 ? 'yes' : 'no');
    put('diagnostic-resolution-title', outcome[1]);
    if (item.detail && item.detail.checklists) {
      var list = element('ol', '', 'repair-resolution-list');
      fillRepairList(list, item.detail.checklists[choice]);
      body.appendChild(list);
    } else {
      body.appendChild(element('p', outcome[2]));
    }
    put('diagnostic-retest', item.detail ? item.detail.retest :
      (item.id === 'power' ? '由老师或实验员确认后再继续。' : '处理后重新运行，按第一步再观察一次。'));
    appendRepairResources($('diagnostic-branch-links'), outcome[3]);
  }

  function renderRepairFallback(search, problem) {
    var groups = search.groups;
    var contextCase = problem && diagnostics[problem.diagnosticId];
    if (!groups.length && contextCase) {
      groups = tdxDiagnostics.groups.filter(function (group) { return group.id === contextCase.group; });
    }
    put('diagnostic-empty-hint', groups.length ?
      '可以先查看识别到的模块，或补充具体引脚和现象，例如「OUT0 没波形」。' :
      '试试加上芯片名、具体动作或结果区的第一条报错。');
    var suggestions = $('diagnostic-suggestions');
    suggestions.textContent = '';
    groups.slice(0, 4).forEach(function (group) {
      suggestions.appendChild(makeLink('查看' + group.title, repairHref('group/' + group.id, '', repairRoute.from), 'repair-resource'));
    });
    $('diagnostic-empty-general').href = repairCaseHref(diagnostics.general);
    $('diagnostic-empty-browse').href = repairHref('', '', repairRoute.from);
  }

  function syncRepairInput() {
    $('diagnostic-query-clear').hidden = !queryInput.value.length;
    $('diagnostic-input-hint').hidden = true;
    queryInput.removeAttribute('aria-invalid');
  }

  function renderRepairs(focus) {
    var oldRoute = repairRoute;
    repairRoute = readRepairRoute();
    var text = normalizeRepair(repairRoute.query);
    var search = text ? findRepairs(text) : null;
    repairRoute.search = search;
    var item = diagnostics[repairRoute.id];
    if (search && search.results.indexOf(item) < 0) item = search.results[0];
    repairRoute.item = item;
    var fallback = search && !item;
    var showBrowser = !item && !fallback;
    $('diagnostic-browser').hidden = !showBrowser;
    $('diagnostic-search-intro').hidden = !showBrowser;
    toggleClass($('diagnostic-search'), 'repair-search-home', showBrowser);
    $('diagnostic-results').hidden = !item;
    $('diagnostic-empty').hidden = !fallback;
    queryInput.value = repairRoute.query;
    syncRepairInput();
    var problem = renderRepairContext();
    if (item) {
      if (!oldRoute || oldRoute.query !== repairRoute.query || !oldRoute.item || oldRoute.item.group !== item.group) {
        $('symptom-list').scrollTop = 0;
      }
      renderRepairRail(search ? search.results : repairGroups[item.group], item, search);
      renderRepairDetail(item);
    } else if (fallback) {
      renderRepairFallback(search, problem);
    } else {
      renderRepairGroups();
    }
    put('diagnostic-status', search ? '找到 ' + search.results.length + ' 条相关故障' : '');
    if (showBrowser && !focus && oldRoute && oldRoute.item) {
      var previousGroup = oldRoute.item.group;
      if (repairRoute.expandedGroups.indexOf(previousGroup) >= 0) {
        focusNoScroll(repairCards[previousGroup].links[repairGroups[previousGroup].indexOf(oldRoute.item)]);
      }
    }
    if (focus === 'result') focus = item ? 'diagnostic-title' : (fallback ? 'diagnostic-empty-title' : 'diagnostic-browser-title');
    if (focus && $(focus)) $(focus).focus();
  }

  $('diagnostic-search').onsubmit = function (event) {
    event.preventDefault();
    var query = queryInput.value.slice(0, queryInput.maxLength).replace(/^\s+|\s+$/g, '');
    var text = normalizeRepair(query);
    if (!text) {
      $('diagnostic-input-hint').hidden = false;
      queryInput.setAttribute('aria-invalid', 'true');
      queryInput.focus();
      return;
    }
    var first = findRepairs(text).results[0];
    if (first && query !== repairRoute.query) delete branches[first.id];
    goToRepair(repairHref(first ? first.id : 'search', query, repairRoute.from), 'result');
  };
  queryInput.oninput = function () {
    syncRepairInput();
    if (!queryInput.value && repairRoute.query) goToRepair(repairHref('', '', repairRoute.from), 'diagnostic-query');
  };
  $('diagnostic-query-clear').onclick = function () {
    if (repairRoute.query) goToRepair(repairHref('', '', repairRoute.from), 'diagnostic-query');
    else {
      queryInput.value = '';
      syncRepairInput();
      queryInput.focus();
    }
  };

  $('troubleshoot').addEventListener('click', function (event) {
    var link = findClosestLink(event.target, $('troubleshoot'));
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button > 0) return;
    var href = link.getAttribute('href');
    event.preventDefault();
    goToRepair(href, 'result');
  });

  function chooseBranch(index) {
    var item = repairRoute.item;
    branches[item.id] = index;
    renderRepairBranch(item);
    $('diagnostic-resolution-title').focus();
  }

  $('diagnostic-yes').onclick = function () { chooseBranch(0); };
  $('diagnostic-no').onclick = function () { chooseBranch(1); };
  $('diagnostic-back').onclick = function () {
    delete branches[repairRoute.item.id];
    renderRepairBranch(repairRoute.item);
    $('diagnostic-action').focus();
  };
  $('diagnostic-back-to-wires').onclick = function () {
    $('result-tab-wiring').click();
  };

  function supportRoute() {
    var parts = location.hash.slice(1).split('/');
    if (parts[0] === 'library') {
      var localGuide = guideAsset(parts[1]);
      if (localGuide) {
        location.replace(localGuide);
        return;
      }
      var alias = String(parts[1] || '').replace(/\.asm$/i, '').toUpperCase();
      var study = studies[parts[1]] || studies[alias] || experimentsBySource[alias] || modulesByShortId[alias];
      if (study) {
        selectedMode = study.mode;
        selectedStudy = study.id;
        if (study.mode === 'baodi' && selectedModuleGroup !== study.moduleGroup) selectedModuleGroup = 'all';
        if (currentQuery() && !matchesStudy(study, currentQuery())) {
          $('library-search').value = '';
          $('library-directory-search').value = '';
        }
      } else if (libraryModes.indexOf(parts[1]) >= 0) {
        selectedMode = parts[1];
        selectedStudy = selectedMode === 'experiments' ? '06' : groups[selectedMode][0].id;
        if (selectedMode === 'baodi') {
          selectedModuleGroup = Object.prototype.hasOwnProperty.call(tdxLibraryModuleGroups, parts[2]) ? parts[2] : 'all';
        }
      }
      var requestedSource = experimentsBySource[alias] ? alias : null;
      refreshLibrary(parts[2] || (requestedSource ? 'source' : 'overview'), parts[3], parts[4], requestedSource);
    }
    if (parts[0] === 'troubleshoot') {
      var focus = focusAfterRepairRoute && focusAfterRepairRoute.href === location.hash ? focusAfterRepairRoute.target : null;
      focusAfterRepairRoute = null;
      renderRepairs(focus);
    }
  }

  window.addEventListener('hashchange', supportRoute);
  supportRoute();
}());
