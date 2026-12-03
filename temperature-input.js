(function (root, factory) {
  const api = factory();

  if (typeof module === "object" && module.exports) {
    module.exports = api;
  } else {
    root.TemperatureInput = api.TemperatureInput;
    root.TemperatureInputModel = api.TemperatureInputModel;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const VERSION = "1.3.0";
  const MAX_HISTORY = 50;
  const INTEGER_VALUES = [36, 37, 38, 39];
  const DECIMAL_VALUES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0];
  let instanceCount = 0;

  // 内置语言包：zh-CN（简体中文）、en（English）
  const I18N = {
    "zh-CN": {
      label: "体温",
      placeholder: "可输入 24.0-46.5",
      rangeError: "温度不合理，请输入 24.0-46.5℃",
      integerGroup: "整数位",
      decimalGroup: "小数位",
      keypadGroup: "数字键盘",
      historyGroup: "录入历史",
      undo: "撤销录入",
      redo: "重做录入",
      undoTitle: "撤销",
      redoTitle: "重做",
      delete: "删除",
      integerKeyFormat: "整数 {n}",
      decimalKeyFormat: "小数 {n}"
    },
    en: {
      label: "Temperature",
      placeholder: "Enter 24.0-46.5",
      rangeError: "Invalid temperature. Enter a value between 24.0 and 46.5 ℃",
      integerGroup: "Integer part",
      decimalGroup: "Decimal digit",
      keypadGroup: "Numeric keypad",
      historyGroup: "Input history",
      undo: "Undo entry",
      redo: "Redo entry",
      undoTitle: "Undo",
      redoTitle: "Redo",
      delete: "Delete",
      integerKeyFormat: "Integer {n}",
      decimalKeyFormat: "Decimal {n}"
    }
  };

  // locale 解析：显式 locale 优先（支持语言前缀匹配，如 en-GB → en、zh-TW → zh-CN），
  // "auto" 或未指定时按浏览器语言，均未命中回退 zh-CN
  function resolveLocale(locale) {
    const wanted = typeof locale === "string" ? locale.trim().toLowerCase() : "";
    const candidates = [];
    if (wanted && wanted !== "auto") candidates.push(wanted);
    if (typeof navigator !== "undefined" && navigator.language) {
      candidates.push(String(navigator.language).toLowerCase());
    }
    const keys = Object.keys(I18N);
    for (let i = 0; i < candidates.length; i += 1) {
      const tag = candidates[i];
      for (let j = 0; j < keys.length; j += 1) {
        const key = keys[j].toLowerCase();
        if (key === tag || key.split("-")[0] === tag.split("-")[0]) return keys[j];
      }
    }
    return "zh-CN";
  }

  function normalizeValue(value) {
    return value === null || value === undefined ? "" : String(value);
  }

  function isAllowedValue(value) {
    return /^(?:\d{1,2}(?:\.\d?)?)?$/.test(normalizeValue(value));
  }

  function isTemperatureInRange(value) {
    const normalized = normalizeValue(value);
    if (!/^\d{1,2}\.\d$/.test(normalized)) return false;
    const temperature = Number(normalized);
    return temperature >= 24 && temperature <= 46.5;
  }

  function parseValue(value) {
    const match = /^(3[6-9])\.([0-9])$/.exec(normalizeValue(value));
    return match
      ? { integer: Number(match[1]), decimal: Number(match[2]) }
      : { integer: null, decimal: null };
  }

  class TemperatureInputModel {
    constructor(value = "") {
      const initialValue = normalizeValue(value);
      this._value = isAllowedValue(initialValue) ? initialValue : "";
      this._history = this._value === "" ? [] : [this._value];
      this._historyIndex = this._history.length - 1;
      this._sessionBase = undefined;
    }

    get value() {
      return this._value;
    }

    get selection() {
      return parseValue(this.value);
    }

    get canUndo() {
      return this._historyIndex > 0;
    }

    get canRedo() {
      return this._historyIndex >= 0 && this._historyIndex < this._history.length - 1;
    }

    // 编辑会话（数字键盘/直接输入）期间存在未提交的改动
    get hasPendingEdits() {
      return this._sessionBase !== undefined && this._value !== this._sessionBase;
    }

    // 编辑会话：会话内的整段输入只在结束时记为一次完整温度
    beginEditSession() {
      if (this._sessionBase !== undefined) return;
      this._sessionBase = this._value;
    }

    endEditSession() {
      if (this._sessionBase === undefined) return;
      const final = this._value;
      const changed = final !== this._sessionBase;
      this._sessionBase = undefined;
      if (!changed || !isTemperatureInRange(final)) return;
      this._pushHistory(final);
    }

    _pushHistory(value) {
      if (this._history[this._historyIndex] === value) return;
      this._history.splice(this._historyIndex + 1);
      this._history.push(value);
      this._historyIndex += 1;
      // 历史条数上限：超出后丢弃最旧的条目
      const overflow = this._history.length - MAX_HISTORY;
      if (overflow > 0) {
        this._history.splice(0, overflow);
        this._historyIndex -= overflow;
      }
    }

    setValue(value) {
      const nextValue = normalizeValue(value);
      if (!isAllowedValue(nextValue) || nextValue === this.value) return false;

      this._value = nextValue;
      if (nextValue === "") return true;

      // 会话内不逐字入历史，由 endEditSession 记一次完整温度
      if (this._sessionBase === undefined) this._pushHistory(nextValue);
      return true;
    }

    pressInteger(integer) {
      if (!INTEGER_VALUES.includes(integer)) {
        throw new RangeError("整数位只能是 36、37、38 或 39");
      }

      const { integer: currentInteger, decimal } = this.selection;
      this.setValue(
        currentInteger === integer ? "" : `${integer}.${decimal === null ? 5 : decimal}`
      );
      return this.value;
    }

    pressDecimal(decimal) {
      if (!DECIMAL_VALUES.includes(decimal)) {
        throw new RangeError("小数位只能是 0 到 9 的整数");
      }

      const { integer, decimal: currentDecimal } = this.selection;
      this.setValue(currentDecimal === decimal ? "" : `${integer === null ? 36 : integer}.${decimal}`);
      return this.value;
    }

    undo() {
      if (this.hasPendingEdits) {
        // 会话内撤销：一步丢弃未提交的整段输入，回到会话起点
        this._value = this._sessionBase;
        return true;
      }
      if (!this.canUndo) return false;
      this._historyIndex -= 1;
      this._value = this._history[this._historyIndex];
      return true;
    }

    redo() {
      if (!this.canRedo) return false;
      this._historyIndex += 1;
      this._value = this._history[this._historyIndex];
      return true;
    }
  }

  function resolveElement(target) {
    if (typeof target === "string") {
      const element = document.querySelector(target);
      if (!element) throw new Error(`找不到挂载元素：${target}`);
      return element;
    }
    if (target && target.nodeType === 1) return target;
    throw new TypeError("target 必须是 DOM 元素或有效的 CSS 选择器");
  }

  function createIcon(path) {
    return `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;
  }

  class TemperatureInput {
    constructor(target, options = {}) {
      this.element = resolveElement(target);
      this.options = options;
      this.locale = resolveLocale(options.locale);
      this.texts = { ...I18N[this.locale], ...(options.texts || {}) };
      this._destroyed = false;
      this.model = new TemperatureInputModel(options.value);
      this._editing = false;
      this.integerButtons = new Map();
      this.decimalButtons = new Map();
      this._listeners = [];
      this._build();
      this._render();
      if (this.model.value !== "" && !isTemperatureInRange(this.model.value)) {
        if (this.options.invalidPolicy !== "keep") this.model.setValue("");
        this._render();
        this._showRangeError();
      }
    }

    get value() {
      return this.model.value;
    }

    getValue() {
      return this.model.value;
    }

    // 完整且在范围内的温度返回数值，其余（空值、中间态、超范围）返回 null
    getNumber() {
      return isTemperatureInRange(this.model.value) ? Number(this.model.value) : null;
    }

    setValue(value) {
      this._commitValue(value, "api");
      return this;
    }

    undo() {
      if (this.model.undo()) {
        this._hideRangeError();
        this._render();
        // 编辑态下部分内核会先失焦：把光标放回行尾，保持编辑态可继续输入
        if (this._editing) {
          this.input.focus({ preventScroll: true });
          this.input.setSelectionRange(this.input.value.length, this.input.value.length);
        }
        this._emitChange("undo");
      }
      return this;
    }

    redo() {
      if (this.model.redo()) {
        this._hideRangeError();
        this._render();
        if (this._editing) {
          this.input.focus({ preventScroll: true });
          this.input.setSelectionRange(this.input.value.length, this.input.value.length);
        }
        this._emitChange("redo");
      }
      return this;
    }

    destroy() {
      this._destroyed = true;
      this._listeners.forEach(({ element, type, listener }) => {
        element.removeEventListener(type, listener);
      });
      this._listeners = [];
      this.element.replaceChildren();
      this.element.classList.remove("temperature-input");
    }

    _listen(element, type, listener) {
      element.addEventListener(type, listener);
      this._listeners.push({ element, type, listener });
    }

    // 编辑态下阻止指针按下的默认行为（浏览器不再把焦点转移到按键上）：
    // pointerdown 覆盖现代浏览器与触屏；mousedown 兜底不支持 Pointer Events 的
    // 旧内核（部分安卓定制 WebView、早期鸿蒙内核）。数字键、小数点、删除、撤销、
    // 重做统一走此守卫，否则 blur 会先退出编辑态、键盘切回快捷方块，导致无法
    // 连续输入（如录入 40.5 时点 4 后即无法再点 0）
    _preventFocusLoss(element) {
      this._listen(element, "pointerdown", (event) => {
        if (this._editing) event.preventDefault();
      });
      this._listen(element, "mousedown", (event) => {
        if (this._editing) event.preventDefault();
      });
    }

    _createButton(text, className, label) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = className;
      button.textContent = text;
      button.setAttribute("aria-label", label);
      button.setAttribute("aria-pressed", "false");
      return button;
    }

    _build() {
      const id = `temperature-input-${++instanceCount}`;
      this.element.classList.add("temperature-input");
      this.element.replaceChildren();

      const field = document.createElement("div");
      field.className = "temperature-input__field";
      const label = document.createElement("label");
      label.className = "temperature-input__label";
      label.htmlFor = id;
      label.textContent = this.options.label || this.texts.label;
      this.input = document.createElement("input");
      this.input.id = id;
      this.input.className = "temperature-input__input";
      this.input.type = "text";
      this.input.inputMode = "none";
      this.input.autocomplete = "off";
      this.input.spellcheck = false;
      // 默认占位符带输入引导（同时提示可直接键入与合法范围），可显式覆盖
      this.input.placeholder = this.options.placeholder ?? this.texts.placeholder;
      const unit = document.createElement("span");
      unit.className = "temperature-input__unit";
      unit.textContent = "℃";
      unit.setAttribute("aria-hidden", "true");
      this.errorMessage = document.createElement("span");
      this.errorMessage.id = `${id}-error`;
      this.errorMessage.className = "temperature-input__error";
      this.errorMessage.setAttribute("role", "alert");
      this.errorMessage.textContent = this.texts.rangeError;
      this.errorMessage.hidden = true;
      this.input.setAttribute("aria-describedby", this.errorMessage.id);
      this.input.setAttribute("aria-invalid", "false");
      field.append(label, this.input, unit, this.errorMessage);

      this.body = document.createElement("div");
      this.body.className = "temperature-input__body";
      this.integerGroup = document.createElement("div");
      this.integerGroup.className = "temperature-input__grid temperature-input__grid--integers";
      this.integerGroup.setAttribute("role", "group");
      this.integerGroup.setAttribute("aria-label", this.texts.integerGroup);

      INTEGER_VALUES.forEach((integer) => {
        const button = this._createButton(
          String(integer),
          "temperature-input__key",
          this.texts.integerKeyFormat.replace("{n}", String(integer))
        );
        this._listen(button, "click", () => {
          this.model.pressInteger(integer);
          this._hideRangeError();
          this._render();
          this._emitChange("integer");
        });
        this.integerButtons.set(integer, button);
        this.integerGroup.append(button);
      });

      this.dotButton = document.createElement("button");
      this.dotButton.type = "button";
      this.dotButton.className = "temperature-input__dot";
      this.dotButton.textContent = ".";
      this.dotButton.setAttribute("aria-label", "小数点");
      this.dotButton.setAttribute("aria-hidden", "true");
      this.dotButton.disabled = true;
      this.dotButton.hidden = true;
      this.dotButton.tabIndex = -1;
      this._listen(this.dotButton, "click", () => this._insertCharacter("."));
      this._preventFocusLoss(this.dotButton);

      this.decimalGroup = document.createElement("div");
      this.decimalGroup.className = "temperature-input__grid temperature-input__grid--decimals";
      this.decimalGroup.setAttribute("role", "group");
      this.decimalGroup.setAttribute("aria-label", this.texts.decimalGroup);

      DECIMAL_VALUES.forEach((decimal) => {
        const button = this._createButton(
          String(decimal),
          "temperature-input__key",
          this.texts.decimalKeyFormat.replace("{n}", String(decimal))
        );
        this._listen(button, "click", () => {
          if (this._editing) {
            this._insertCharacter(String(decimal));
          } else {
            this.model.pressDecimal(decimal);
            this._hideRangeError();
            this._render();
            this._emitChange("decimal");
          }
        });
        this._preventFocusLoss(button);
        this.decimalButtons.set(decimal, button);
        this.decimalGroup.append(button);
      });

      this.history = document.createElement("div");
      this.history.className = "temperature-input__history";
      this.history.setAttribute("role", "group");
      this.history.setAttribute("aria-label", this.texts.historyGroup);
      this.undoButton = document.createElement("button");
      this.undoButton.type = "button";
      this.undoButton.className = "temperature-input__icon-button temperature-input__icon-button--undo";
      this.undoButton.setAttribute("aria-label", this.texts.undo);
      this.undoButton.title = this.texts.undoTitle;
      this.undoButton.innerHTML = createIcon("M9 7 4 12l5 5M4 12h9a7 7 0 0 1 7 7");
      this.redoButton = document.createElement("button");
      this.redoButton.type = "button";
      this.redoButton.className = "temperature-input__icon-button temperature-input__icon-button--redo";
      this.redoButton.setAttribute("aria-label", this.texts.redo);
      this.redoButton.title = this.texts.redoTitle;
      this.redoButton.innerHTML = createIcon("m15 7 5 5-5 5m5-5h-9a7 7 0 0 0-7 7");
      this._listen(this.undoButton, "click", () => this.undo());
      this._listen(this.redoButton, "click", () => this.redo());
      this._preventFocusLoss(this.undoButton);
      this._preventFocusLoss(this.redoButton);
      this.history.append(this.undoButton, this.redoButton);
      this.decimalGroup.append(this.history);

      this.deleteButton = this._createButton("⌫", "temperature-input__key temperature-input__delete", this.texts.delete);
      this.deleteButton.title = this.texts.delete;
      this.deleteButton.hidden = true;
      this.deleteButton.tabIndex = -1;
      this.deleteButton.removeAttribute("aria-pressed");
      this._listen(this.deleteButton, "click", () => this._deleteCharacter());
      this._preventFocusLoss(this.deleteButton);
      // 小数点按钮固定在小数网格内（编辑态作键盘键），快捷态隐藏，
      // 组间分隔点由 .temperature-input__body::before 承担，避免移动 DOM
      this.decimalGroup.insertBefore(this.deleteButton, this.history);
      this.decimalGroup.insertBefore(this.dotButton, this.deleteButton);
      this.body.append(this.integerGroup, this.decimalGroup);
      this.element.append(field, this.body);

      this._listen(this.input, "focus", () => {
        this._setEditing(true);
        this.model.beginEditSession();
        this.input.select();
      });
      this._listen(this.input, "blur", () => {
        // 部分手机内核点自绘按键时会先让 input 失焦（preventDefault 不生效），
        // 若立即切回快捷态，布局重排会让随后的 click 落空、数字输不上。
        // 延迟一拍：若按键的 click 已把焦点拉回 input（内部按键引起），保持编辑态；
        // 只有焦点确实离开（点到外部）才切回快捷态并结束录入会话。
        setTimeout(() => {
          if (this._destroyed) return;
          if (document.activeElement === this.input) return;
          this._setEditing(false);
          if (this.model.value !== "" && !isTemperatureInRange(this.model.value)) {
            this._rejectValue("blur");
          }
          this.model.endEditSession();
          this._render();
        }, 0);
      });
      this._listen(this.input, "input", () => {
        this._commitValue(this.input.value, "input");
      });
    }

    _commitValue(value, source) {
      const normalized = normalizeValue(value);
      if (/^\d{1,2}\.\d$/.test(normalized) && !isTemperatureInRange(normalized)) {
        // invalidPolicy "clear"（默认）：立即清空并提示；"keep"：保留值标红待改，失焦才清空
        if (this.options.invalidPolicy === "keep") {
          const kept = this.model.setValue(normalized);
          this._showRangeError();
          this._render();
          if (kept) this._emitChange(source);
          return true;
        }
        this._rejectValue(source);
        return false;
      }

      const changed = this.model.setValue(normalized);
      this._hideRangeError();
      this._render();
      if (changed) this._emitChange(source);
      return changed;
    }

    _rejectValue(source) {
      const changed = this.model.setValue("");
      this._render();
      this._showRangeError();
      if (changed) this._emitChange(source);
    }

    _showRangeError() {
      this.errorMessage.hidden = false;
      this.input.setAttribute("aria-invalid", "true");
    }

    _hideRangeError() {
      this.errorMessage.hidden = true;
      this.input.setAttribute("aria-invalid", "false");
    }

    _setEditing(editing) {
      this._editing = editing;
      this.body.classList.toggle("is-editing", editing);
      this.integerGroup.hidden = editing;
      this.dotButton.hidden = !editing;
      this.dotButton.disabled = !editing;
      this.dotButton.tabIndex = editing ? 0 : -1;
      this.dotButton.setAttribute("aria-hidden", String(!editing));
      this.deleteButton.hidden = !editing;
      this.deleteButton.tabIndex = editing ? 0 : -1;
      this.decimalGroup.setAttribute("aria-label", editing ? this.texts.keypadGroup : this.texts.decimalGroup);
      this._render();
    }

    _insertCharacter(character) {
      if (!this._editing || (character === "." && this.input.value.includes("."))) return;

      const value = this.input.value;
      const start = this.input.selectionStart === null ? value.length : this.input.selectionStart;
      const end = this.input.selectionEnd === null ? value.length : this.input.selectionEnd;
      const changed = this._commitValue(value.slice(0, start) + character + value.slice(end), "keypad");
      const caret = this.model.value === "" ? 0 : changed ? start + character.length : start;
      this.input.focus({ preventScroll: true });
      this.input.setSelectionRange(caret, caret);
    }

    _deleteCharacter() {
      if (!this._editing) return;

      const value = this.input.value;
      const start = this.input.selectionStart === null ? value.length : this.input.selectionStart;
      const end = this.input.selectionEnd === null ? value.length : this.input.selectionEnd;
      if (start === 0 && end === 0) return;

      const deleteFrom = start === end ? start - 1 : start;
      const nextValue = value.slice(0, deleteFrom) + value.slice(end);
      this._commitValue(nextValue, "delete");
      this.input.focus({ preventScroll: true });
      this.input.setSelectionRange(deleteFrom, deleteFrom);
    }

    _render() {
      const { integer, decimal } = this.model.selection;
      if (this.input.value !== this.model.value) this.input.value = this.model.value;

      this.integerButtons.forEach((button, value) => {
        const selected = !this._editing && value === integer;
        button.classList.toggle("is-selected", selected);
        button.setAttribute("aria-pressed", String(selected));
      });
      this.decimalButtons.forEach((button, value) => {
        const selected = !this._editing && value === decimal;
        button.classList.toggle("is-selected", selected);
        button.setAttribute("aria-pressed", String(selected));
      });
      this.undoButton.disabled = !(this.model.canUndo || this.model.hasPendingEdits);
      this.redoButton.disabled = !this.model.canRedo;
    }

    _emitChange(source) {
      const detail = {
        value: this.model.value,
        integer: this.model.selection.integer,
        decimal: this.model.selection.decimal,
        source
      };
      const CustomEventClass = this.element.ownerDocument.defaultView.CustomEvent;
      this.element.dispatchEvent(new CustomEventClass("temperature-input:change", { detail, bubbles: true }));
      if (typeof this.options.onChange === "function") this.options.onChange(detail);
    }
  }

  TemperatureInput.version = VERSION;
  return { TemperatureInput, TemperatureInputModel };
});
