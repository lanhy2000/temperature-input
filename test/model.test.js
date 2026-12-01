const test = require("node:test");
const assert = require("node:assert/strict");
const { TemperatureInputModel } = require("../temperature-input.js");

test("初始值为空时无选中方块，且不能撤销或重做", () => {
  const model = new TemperatureInputModel();
  assert.equal(model.value, "");
  assert.deepEqual(model.selection, { integer: null, decimal: null });
  assert.equal(model.canUndo, false);
  assert.equal(model.canRedo, false);
});

test("36.0 到 39.9 的全部 40 个值均能选中对应方块", () => {
  for (let integer = 36; integer <= 39; integer += 1) {
    for (let decimal = 0; decimal <= 9; decimal += 1) {
      const model = new TemperatureInputModel(`${integer}.${decimal}`);
      assert.deepEqual(model.selection, { integer, decimal });
    }
  }
});

test("非数字及不符合录入格式的值会被拒绝", () => {
  for (const value of ["36.00", "36.a", " 36.5", "abc", "100", ".", "1.23"]) {
    const model = new TemperatureInputModel(value);
    assert.equal(model.value, "");
    assert.deepEqual(model.selection, { integer: null, decimal: null });
  }

  const model = new TemperatureInputModel("36.5");
  for (const value of ["36.55", "abc", "100"]) {
    assert.equal(model.setValue(value), false);
    assert.equal(model.value, "36.5");
  }
});

test("合法输入过程中的不完整值可以保留，但不会选中方块", () => {
  for (const value of ["", "2", "3", "24", "36.", "46", "46."]) {
    const model = new TemperatureInputModel(value);
    assert.equal(model.value, value);
    assert.deepEqual(model.selection, { integer: null, decimal: null });
  }
});

test("快捷选区之外的合法温度不会误选 36-39 方块", () => {
  for (const value of ["24.0", "35.9", "40.0", "46.5", "47.0"]) {
    const model = new TemperatureInputModel(value);
    assert.equal(model.value, value);
    assert.deepEqual(model.selection, { integer: null, decimal: null });
  }
});

test("点击整数位默认补 .5，点击小数位默认使用整数 36", () => {
  const model = new TemperatureInputModel();
  model.pressInteger(38);
  assert.equal(model.value, "38.5");
  assert.deepEqual(model.selection, { integer: 38, decimal: 5 });

  model.setValue("");
  model.pressDecimal(7);
  assert.equal(model.value, "36.7");
});

test("切换整数位时保留当前小数位", () => {
  const model = new TemperatureInputModel("37.6");
  model.pressInteger(39);
  assert.equal(model.value, "39.6");
  model.pressDecimal(2);
  assert.equal(model.value, "39.2");
});

test("再次点击已选中的整数位或小数位会清空文本和选中状态", () => {
  const model = new TemperatureInputModel("36.8");
  model.pressInteger(36);
  assert.equal(model.value, "");
  assert.deepEqual(model.selection, { integer: null, decimal: null });

  model.setValue("39.9");
  model.pressDecimal(9);
  assert.equal(model.value, "");
});

test("撤销和重做恢复完整文本、选中状态及按钮可用状态", () => {
  const model = new TemperatureInputModel();
  model.pressInteger(36);
  model.pressDecimal(8);
  assert.equal(model.value, "36.8");
  assert.equal(model.canUndo, true);

  assert.equal(model.undo(), true);
  assert.equal(model.value, "36.5");
  assert.equal(model.canRedo, true);
  assert.equal(model.canUndo, false);
  assert.equal(model.undo(), false);
  assert.equal(model.value, "36.5");

  assert.equal(model.redo(), true);
  assert.equal(model.value, "36.8");
  assert.deepEqual(model.selection, { integer: 36, decimal: 8 });
  assert.equal(model.canRedo, false);
  assert.equal(model.redo(), false);
});

test("编辑会话整段输入只记一次完整温度，会话内撤销一步回到起点", () => {
  const model = new TemperatureInputModel("36.5");
  model.beginEditSession();
  model.setValue("36");
  model.setValue("36.");
  model.setValue("36.8");
  assert.equal(model.hasPendingEdits, true);
  model.undo();
  assert.equal(model.value, "36.5");
  assert.equal(model.hasPendingEdits, false);
  model.setValue("37.2");
  model.endEditSession();
  assert.equal(model.value, "37.2");
  assert.equal(model.canUndo, true);
  assert.equal(model.undo(), true);
  assert.equal(model.value, "36.5");
  assert.equal(model.redo(), true);
  assert.equal(model.value, "37.2");
});

test("会话以不完整值结束时该次输入不入历史", () => {
  const model = new TemperatureInputModel("36.5");
  model.beginEditSession();
  model.setValue("36.");
  model.endEditSession();
  assert.equal(model.value, "36.");
  assert.equal(model.canUndo, false);
  assert.equal(model.undo(), false);
});

test("会话结束时与会话起点相同则不重复入历史", () => {
  const model = new TemperatureInputModel("36.5");
  model.beginEditSession();
  model.setValue("36.8");
  model.setValue("36.5");
  model.endEditSession();
  assert.equal(model.canUndo, false);
  assert.equal(model.canRedo, false);
});

test("空文本不进入撤销和重做历史", () => {
  const model = new TemperatureInputModel();
  model.setValue("36.0");
  model.setValue("36.5");
  model.setValue("");
  assert.equal(model.value, "");
  assert.equal(model.canUndo, true);
  assert.equal(model.canRedo, false);
  assert.equal(model.undo(), true);
  assert.equal(model.value, "36.0");
  assert.equal(model.undo(), false);

  const singleValue = new TemperatureInputModel("38.2");
  singleValue.setValue("");
  assert.equal(singleValue.canUndo, false);
  assert.equal(singleValue.canRedo, false);
  assert.equal(singleValue.undo(), false);
  assert.equal(singleValue.redo(), false);
  assert.equal(singleValue.value, "");
});

test("撤销后录入新值会清空重做分支", () => {
  const model = new TemperatureInputModel();
  model.setValue("36.1");
  model.setValue("36.2");
  model.undo();
  assert.equal(model.value, "36.1");
  model.setValue("38.8");
  assert.equal(model.canRedo, false);
  assert.equal(model.redo(), false);
  assert.equal(model.value, "38.8");
});

test("相同值不会重复写入历史，null 和 undefined 转为空文本", () => {
  const model = new TemperatureInputModel("36.0");
  assert.equal(model.setValue("36.0"), false);
  assert.equal(model.canUndo, false);
  assert.equal(model.setValue(null), true);
  assert.equal(model.value, "");
  assert.equal(model.setValue(undefined), false);
  assert.equal(model.canUndo, false);
  model.setValue("36.0");
  assert.equal(model.canUndo, false);
  assert.equal(model.canRedo, false);
});

test("非法按键参数会被拒绝", () => {
  const model = new TemperatureInputModel();
  for (const integer of [35, 40, 36.5, "36"]) {
    assert.throws(() => model.pressInteger(integer), RangeError);
  }
  for (const decimal of [-1, 10, 1.5, "1"]) {
    assert.throws(() => model.pressDecimal(decimal), RangeError);
  }
});

test("历史记录超过上限时丢弃最旧条目", () => {
  const model = new TemperatureInputModel();
  for (let i = 0; i < 60; i += 1) {
    model.setValue(`${10 + Math.floor(i / 10)}.${i % 10}`);
  }
  assert.equal(model.value, "15.9");
  assert.equal(model.canRedo, false);
  for (let i = 0; i < 49; i += 1) model.undo();
  assert.equal(model.value, "11.0", "应只能回退到保留的第一条历史");
  assert.equal(model.undo(), false);
});
