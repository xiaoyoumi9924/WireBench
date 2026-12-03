(function () {
  'use strict';

  var storagePrefix = 'tdx-pite:practice:v2:';
  var questionList = window.tdxPracticeQuestions || [];
  var categoryList = window.tdxPracticeCategories || [{ id: 'all', label: '全部题目' }];
  var questionsById = Object.create(null);
  var records = Object.create(null);
  var activeCategory = 'all';
  var unmasteredOnly = false;
  var selected = questionList[0] || null;
  var answerOpen = false;
  var practiceRouteVisited = false;
  var storageFailed = false;
  var $ = function (id) { return document.getElementById('practice-' + id); };
  var page = document.getElementById('practice');

  function isInt(value) {
    return typeof value === 'number' && isFinite(value) && Math.floor(value) === value;
  }

  function trim(text) {
    return String(text || '').replace(/^\s+|\s+$/g, '');
  }

  function toggleClass(element, name, active) {
    if (!element) return;
    if (active) element.classList.add(name);
    else element.classList.remove(name);
  }

  function focusNoScroll(element) {
    if (!element) return;
    try {
      element.focus({ preventScroll: true });
    } catch (error) {
      element.focus();
    }
  }

  function node(tag, text, className) {
    var item = document.createElement(tag);
    if (text) item.textContent = text;
    if (className) item.className = className;
    return item;
  }

  function put(id, text) {
    var el = $(id);
    if (el) el.textContent = text;
  }

  function directoryArrow() {
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    var use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    svg.setAttribute('class', 'icon');
    svg.setAttribute('aria-hidden', 'true');
    use.setAttribute('href', '#i-chevron');
    use.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', '#i-chevron');
    svg.appendChild(use);
    return svg;
  }

  function updateStorageStatus() {
    if ($('storage')) $('storage').hidden = !storageFailed;
    if ($('save-status')) $('save-status').hidden = storageFailed;
  }

  function restoreRecord(q, raw) {
    if (!raw) return null;
    var parsed;
    try {
      parsed = JSON.parse(raw);
    } catch (error) {
      return null;
    }
    if (!parsed || typeof parsed !== 'object') return null;
    var draft = typeof parsed.draft === 'string' ? parsed.draft.slice(0, 12000) : '';
    var checked = [];
    var total = q.checkpoints ? q.checkpoints.length : 0;
    if (Array.isArray(parsed.checked)) {
      parsed.checked.forEach(function (idx) {
        if (isInt(idx) && idx >= 0 && idx < total && checked.indexOf(idx) < 0) {
          checked.push(idx);
        }
      });
    }
    if (!trim(draft) && !checked.length) return null;
    return { draft: draft, checked: checked };
  }

  function saveRecord(q) {
    if (!q) return;
    try {
      var rec = records[q.id];
      var key = storagePrefix + q.id;
      if (rec && (trim(rec.draft) || rec.checked.length)) {
        localStorage.setItem(key, JSON.stringify(rec));
      } else {
        delete records[q.id];
        localStorage.removeItem(key);
      }
    } catch (error) {
      storageFailed = true;
    }
    updateStorageStatus();
  }

  function ensureRecord(q) {
    if (!records[q.id]) {
      records[q.id] = { draft: '', checked: [] };
    }
    return records[q.id];
  }

  function isMastered(q) {
    var rec = records[q.id];
    var total = q.checkpoints ? q.checkpoints.length : 0;
    return Boolean(rec && total > 0 && rec.checked.length >= total);
  }

  function isTried(q) {
    var rec = records[q.id];
    return Boolean(rec && (trim(rec.draft) || rec.checked.length > 0));
  }

  questionList.forEach(function (q, idx) {
    q.order = idx + 1;
    q.searchBlob = [
      q.id,
      q.title,
      q.topic,
      q.level,
      q.code,
      q.prompt.join(' '),
      q.answer.join(' ')
    ].join(' ').toLowerCase();
    questionsById[q.id] = q;
    try {
      var rec = restoreRecord(q, localStorage.getItem(storagePrefix + q.id));
      if (rec) records[q.id] = rec;
    } catch (error) {
      storageFailed = true;
    }
  });

  function renderPrompt(paragraphs) {
    var container = $('prompt');
    container.textContent = '';
    paragraphs.forEach(function (paragraph) { container.appendChild(node('p', paragraph)); });
  }

  function matchesFilter(q, catId, queryText, onlyUnmastered) {
    if (catId !== 'all' && q.cat !== catId) return false;
    if (onlyUnmastered && isMastered(q)) return false;
    if (queryText && q.searchBlob.indexOf(queryText) === -1) return false;
    return true;
  }

  function getFilteredQuestions() {
    var query = trim($('search') ? $('search').value : '').toLowerCase();
    return questionList.filter(function (q) {
      return matchesFilter(q, activeCategory, query, unmasteredOnly);
    });
  }

  function updateGlobalStats() {
    var tried = 0;
    var mastered = 0;
    questionList.forEach(function (q) {
      if (isTried(q)) tried += 1;
      if (isMastered(q)) mastered += 1;
    });
    put('tried-count', tried + ' / ' + questionList.length);
    put('mastered-count', String(mastered));
    if ($('unmastered')) {
      $('unmastered').setAttribute('aria-pressed', String(unmasteredOnly));
    }
  }

  function renderCategories() {
    var wrap = $('cats');
    if (!wrap) return;
    var query = trim($('search') ? $('search').value : '').toLowerCase();
    var focusedCategory = wrap.contains(document.activeElement) && document.activeElement.getAttribute('data-category');
    wrap.textContent = '';
    categoryList.forEach(function (cat) {
      var count = questionList.filter(function (q) {
        return matchesFilter(q, cat.id, query, unmasteredOnly);
      }).length;
      var btn = node('button', '', 'practice-cat-btn');
      btn.type = 'button';
      btn.setAttribute('data-category', cat.id);
      btn.setAttribute('aria-pressed', String(activeCategory === cat.id));
      btn.appendChild(node('span', cat.label));
      btn.setAttribute('aria-label', cat.label + '，' + count + ' 题');
      btn.onclick = function () {
        activeCategory = cat.id;
        applyFilters(false);
      };
      wrap.appendChild(btn);
      if (focusedCategory === cat.id) focusNoScroll(btn);
    });
  }

  function syncFilteredSelection(forceFirst) {
    var filtered = getFilteredQuestions();
    if (!filtered.length) return filtered;
    if ((forceFirst || filtered.indexOf(selected) === -1) && selected !== filtered[0]) {
      selected = filtered[0];
      answerOpen = isMastered(selected);
    }
    return filtered;
  }

  function updateCharCounter(val) {
    var len = (val || '').length;
    put('char-count', String(len) + ' / 12000');
    put('save-label', trim(val) ? '草稿已保存' : '草稿自动保存在本地');
    if ($('clear-draft')) {
      $('clear-draft').hidden = !trim(val);
    }
  }

  function renderQuestionDirectory(filtered) {
    var summary = $('written');
    if (summary) {
      var isFiltered = unmasteredOnly || trim($('search').value);
      summary.textContent = isFiltered ? '筛选 · ' : (activeCategory === 'all' ? '共 ' : '当前专题 · ');
      summary.appendChild(node('strong', String(filtered.length)));
      summary.appendChild(document.createTextNode(' 题'));
    }
    var list = $('progress-list');
    if (!list) return;
    var prevScroll = list.scrollTop;
    var hadFocus = list.contains(document.activeElement);
    list.textContent = '';
    var activeRow = null;

    filtered.forEach(function (q) {
      var li = node('li');
      var isCurrent = selected && q.id === selected.id;
      var mastered = isMastered(q);
      var tried = isTried(q);
      var btn = node('button', '', 'practice-row-button');
      btn.type = 'button';
      btn.setAttribute('data-question', q.id);
      if (isCurrent) {
        btn.setAttribute('aria-current', 'true');
        activeRow = li;
      }
      btn.appendChild(node('span', q.id, 'practice-row-id number'));
      var copy = node('span', '', 'practice-row-copy');
      var title = node('strong', q.listTitle || q.title);
      if (q.listTitle) title.title = q.title;
      copy.appendChild(title);
      var status = node('small', q.level + (mastered ? ' · 已掌握' : (tried ? ' · 已记录' : '')));
      if (mastered) status.setAttribute('data-state', 'mastered');
      copy.appendChild(status);
      btn.appendChild(copy);
      btn.appendChild(directoryArrow());

      btn.onclick = function () {
        selectQuestionByObj(q, false);
      };
      li.appendChild(btn);
      list.appendChild(li);
    });

    list.scrollTop = prevScroll;
    if (activeRow) {
      if (hadFocus) focusNoScroll(activeRow.firstChild);
      var box = list.getBoundingClientRect();
      var rowRect = activeRow.getBoundingClientRect();
      if (box.height > 0) {
        if (rowRect.bottom > box.bottom) list.scrollTop += rowRect.bottom - box.bottom + 8;
        else if (rowRect.top < box.top) list.scrollTop -= box.top - rowRect.top + 8;
      }
    }
  }

  function renderCheckpoints(q) {
    var rubric = $('rubric');
    if (!rubric) return;
    var rec = records[q.id];
    var checked = rec ? rec.checked : [];
    var total = q.checkpoints ? q.checkpoints.length : 0;
    rubric.textContent = '';

    (q.checkpoints || []).forEach(function (label, idx) {
      var isChecked = checked.indexOf(idx) >= 0;
      var row = node('label', '', 'practice-check' + (isChecked ? ' checked' : ''));
      var input = node('input');
      input.type = 'checkbox';
      input.value = String(idx);
      input.checked = isChecked;
      row.appendChild(input);
      var copy = node('span', '', 'practice-check-copy');
      var title = q.checkpointTitles && q.checkpointTitles[idx];
      if (title) copy.appendChild(node('strong', title));
      copy.appendChild(node('span', label));
      row.appendChild(copy);
      rubric.appendChild(row);
    });

    put('q-score', '已核对 ' + checked.length + ' / ' + total);
  }

  function syncAnswerVisibility() {
    $('answer').hidden = !answerOpen;
    toggleClass($('review-layout'), 'is-reviewing', answerOpen);
    $('submit').setAttribute('aria-expanded', String(answerOpen));
    put('submit-label', answerOpen ? '收起自检，继续作答' : '得分点自检');
  }

  function focusPanel(title, panel) {
    focusNoScroll(title);
    var bounds = panel.getBoundingClientRect();
    if (bounds.top < 0 || bounds.bottom > window.innerHeight) panel.scrollIntoView(true);
  }

  function renderQuestionTopic(q) {
    var tags = $('q-topic');
    tags.textContent = '';
    q.topic.split(/\s*·\s*/).forEach(function (topic) {
      tags.appendChild(node('span', topic, 'practice-topic-tag'));
    });
  }

  function renderActiveQuestion(filtered) {
    var hasHits = filtered.length > 0 && Boolean(selected);
    if ($('empty')) $('empty').hidden = hasHits;
    if ($('questions')) $('questions').hidden = !hasHits;
    if ($('submit')) $('submit').disabled = !hasHits;
    if (!hasHits) return;

    var q = selected;
    var rec = records[q.id];
    var draftVal = rec ? rec.draft : '';
    put('q-badge', q.id);
    put('q-level', q.level);
    renderQuestionTopic(q);
    $('view-answer').href = '#library/' + q.id;
    put('question-title', q.title);
    renderPrompt(q.prompt);

    if ($('draft') && document.activeElement !== $('draft')) {
      $('draft').value = draftVal;
    } else if ($('draft') && $('draft').value !== draftVal) {
      $('draft').value = draftVal;
    }
    updateCharCounter(draftVal);

    renderCheckpoints(q);
    syncAnswerVisibility();

    updateQuestionNavigation(filtered);
  }

  function adjacentQuestion(filtered, delta) {
    if (!selected || !filtered.length) return null;
    var idx = filtered.indexOf(selected);
    if (idx >= 0) return filtered[idx + delta] || null;
    // A just-mastered question can stay open while the unmastered list updates.
    if (delta > 0) {
      return filtered.filter(function (q) { return q.order > selected.order; })[0] || filtered[0];
    }
    return filtered.filter(function (q) { return q.order < selected.order; }).pop() || null;
  }

  function updateQuestionNavigation(filtered) {
    var idx = filtered.indexOf(selected);
    put('pos-indicator', idx < 0 ? '已掌握' : ((idx + 1) + ' / ' + filtered.length));
    $('prev').disabled = !adjacentQuestion(filtered, -1);
    $('next').disabled = !adjacentQuestion(filtered, 1);
    $('random').disabled = !filtered.length;
  }

  function renderAll() {
    updateStorageStatus();
    if ($('retake-confirm')) $('retake-confirm').hidden = true;
    var filtered = syncFilteredSelection(false);
    updateGlobalStats();
    renderCategories();
    renderActiveQuestion(filtered);
    renderQuestionDirectory(filtered);
    $('random').disabled = !filtered.length;
  }

  function updateQuestionRoute() {
    if (!selected || !/^#practice(?:\/|$)/.test(location.hash) || !window.history || !window.history.replaceState) return;
    var targetHash = '#practice/' + selected.id;
    if (location.hash !== targetHash) {
      try {
        window.history.replaceState(null, '', targetHash);
      } catch (ignored) {
        // file:// in IE11 / HTA may reject history.replaceState
      }
    }
  }

  function applyFilters(forceFirst) {
    if (syncFilteredSelection(forceFirst).length) updateQuestionRoute();
    renderAll();
  }

  function selectQuestionByObj(q, focusHeading) {
    if (!q) return;
    if (selected !== q) {
      selected = q;
      answerOpen = isMastered(q);
    }
    updateQuestionRoute();
    renderAll();
    if (focusHeading && $('question-title')) {
      var title = $('question-title');
      focusNoScroll(title);
      var bounds = title.getBoundingClientRect();
      if (bounds.top < 0 || bounds.bottom > window.innerHeight) title.scrollIntoView(true);
    }
  }

  function routePractice() {
    var parts = location.hash.slice(1).split('/');
    if (parts[0] !== 'practice') return;
    var target = parts[1] && questionsById[parts[1].toUpperCase()];
    if (target) {
      if (!practiceRouteVisited || target !== selected) {
        answerOpen = isMastered(target);
      }
      selected = target;
      if (activeCategory !== 'all' && activeCategory !== target.cat) {
        activeCategory = 'all';
      }
      if (unmasteredOnly && isMastered(target)) {
        unmasteredOnly = false;
      }
      if ($('search') && trim($('search').value)) {
        var qText = trim($('search').value).toLowerCase();
        if (target.searchBlob.indexOf(qText) === -1) $('search').value = '';
      }
    }
    practiceRouteVisited = true;
    renderAll();
  }

  if ($('search-form')) {
    $('search-form').onsubmit = function (ev) {
      ev.preventDefault();
      applyFilters(true);
    };
  }
  if ($('search')) {
    $('search').oninput = function () {
      applyFilters(true);
    };
  }
  if ($('unmastered')) {
    $('unmastered').onclick = function () {
      unmasteredOnly = !unmasteredOnly;
      applyFilters(true);
    };
  }
  if ($('clear-filter')) {
    $('clear-filter').onclick = function () {
      activeCategory = 'all';
      unmasteredOnly = false;
      if ($('search')) $('search').value = '';
      applyFilters(true);
      if ($('search')) $('search').focus();
    };
  }
  if ($('random')) {
    $('random').onclick = function () {
      var pool = getFilteredQuestions();
      if (!pool.length) return;
      var candidates = pool.length > 1 ? pool.filter(function (q) { return q !== selected; }) : pool;
      var pick = candidates[Math.floor(Math.random() * candidates.length)];
      selectQuestionByObj(pick, true);
    };
  }

  if ($('draft')) {
    $('draft').oninput = function () {
      if (!selected) return;
      var rec = ensureRecord(selected);
      rec.draft = this.value.slice(0, 12000);
      updateCharCounter(rec.draft);
      saveRecord(selected);
      updateGlobalStats();
      renderCategories();
      renderQuestionDirectory(getFilteredQuestions());
    };
  }

  if ($('clear-draft')) {
    $('clear-draft').onclick = function () {
      if (!selected) return;
      var rec = records[selected.id];
      if (rec) {
        rec.draft = '';
        saveRecord(selected);
      }
      if ($('draft')) {
        $('draft').value = '';
        $('draft').focus();
      }
      updateCharCounter('');
      updateGlobalStats();
      renderCategories();
      renderQuestionDirectory(getFilteredQuestions());
    };
  }

  $('submit').onclick = function () {
    if (!selected) return;
    answerOpen = !answerOpen;
    syncAnswerVisibility();
    if (answerOpen) focusPanel($('grading-title'), $('answer'));
    else if ($('draft')) $('draft').focus();
  };

  if ($('prev')) {
    $('prev').onclick = function () {
      selectQuestionByObj(adjacentQuestion(getFilteredQuestions(), -1), true);
    };
  }
  if ($('next')) {
    $('next').onclick = function () {
      selectQuestionByObj(adjacentQuestion(getFilteredQuestions(), 1), true);
    };
  }

  if ($('rubric')) {
    $('rubric').onchange = function (event) {
      var input = event.target;
      if (!selected || input.type !== 'checkbox') return;
      var idx = Number(input.value);
      var rec = ensureRecord(selected);
      toggleClass(input.parentNode, 'checked', input.checked);
      if (input.checked) {
        if (rec.checked.indexOf(idx) < 0) rec.checked.push(idx);
      } else {
        rec.checked = rec.checked.filter(function (item) { return item !== idx; });
      }
      saveRecord(selected);
      put('q-score', '已核对 ' + rec.checked.length + ' / ' + (selected.checkpoints ? selected.checkpoints.length : 0));
      var filtered = getFilteredQuestions();
      updateGlobalStats();
      renderCategories();
      renderQuestionDirectory(filtered);
      updateQuestionNavigation(filtered);
    };
  }

  if ($('reset-all')) {
    $('reset-all').onclick = function () {
      $('retake-confirm').hidden = false;
      focusNoScroll($('retake-no'));
    };
  }
  if ($('retake-no')) {
    $('retake-no').onclick = function () {
      $('retake-confirm').hidden = true;
      focusNoScroll($('reset-all'));
    };
  }
  if ($('retake-yes')) {
    $('retake-yes').onclick = function () {
      questionList.forEach(function (q) {
        delete records[q.id];
        try {
          localStorage.removeItem(storagePrefix + q.id);
        } catch (error) {
          storageFailed = true;
        }
      });
      answerOpen = false;
      if ($('draft')) $('draft').value = '';
      renderAll();
      focusNoScroll($('title'));
    };
  }

  window.addEventListener('storage', function (event) {
    if (!event.key || event.key.indexOf(storagePrefix) !== 0) return;
    var qId = event.key.slice(storagePrefix.length);
    var q = questionsById[qId];
    if (!q) return;
    var updated = restoreRecord(q, event.newValue);
    if (updated) records[qId] = updated;
    else delete records[qId];
    if (!page || page.hidden) return;
    renderAll();
  });

  window.addEventListener('hashchange', routePractice);
  renderAll();
  routePractice();
}());
