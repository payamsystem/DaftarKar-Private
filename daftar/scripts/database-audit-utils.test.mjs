import assert from 'node:assert/strict';
import test from 'node:test';
import ts from 'typescript';
import { consumerKind, isWithinTransactionCallback } from './database-audit-utils.mjs';

test('classifies database consumers by source layer', () => {
  const cases = [
    ['pages/Finance.tsx', 'page'],
    ['components/forms/CustomerForm.tsx', 'form'],
    ['components/CustomerCard.tsx', 'component'],
    ['hooks/useFinance.ts', 'hook'],
    ['store/finance.ts', 'store'],
    ['services/finance.ts', 'service'],
    ['domain/finance.ts', 'domain'],
    ['services/__tests__/finance.test.ts', 'test'],
    ['misc/adapter.ts', 'other'],
  ];
  for (const [file, expected] of cases) assert.equal(consumerKind(file), expected, file);
});

test('detects an operation inside an inline Dexie transaction callback', () => {
  const source = ts.createSourceFile('fixture.ts',
    "db.transaction('rw', db.notes, async () => { await db.notes.put(note); });",
    ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  let putCall;
  function visit(node) {
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) &&
        node.expression.name.text === 'put') putCall = node;
    ts.forEachChild(node, visit);
  }
  visit(source);
  assert.ok(putCall);
  assert.equal(isWithinTransactionCallback(putCall, ts), true);
});

test('does not classify a write outside a transaction as transaction-scoped', () => {
  const source = ts.createSourceFile('fixture.ts', 'await db.notes.put(note);',
    ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  let putCall;
  function visit(node) {
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) &&
        node.expression.name.text === 'put') putCall = node;
    ts.forEachChild(node, visit);
  }
  visit(source);
  assert.ok(putCall);
  assert.equal(isWithinTransactionCallback(putCall, ts), false);
});

test('detects nested operations within an inline transaction callback', () => {
  const source = ts.createSourceFile('fixture.ts',
    "db.transaction('rw', db.notes, async () => { await Promise.resolve().then(() => db.notes.put(note)); });",
    ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  let putCall;
  function visit(node) {
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) &&
        node.expression.name.text === 'put') putCall = node;
    ts.forEachChild(node, visit);
  }
  visit(source);
  assert.ok(putCall);
  assert.equal(isWithinTransactionCallback(putCall, ts), true);
});
