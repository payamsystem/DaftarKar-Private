import assert from 'node:assert/strict';
import test from 'node:test';
import { classifyFunctionContexts } from './transaction-context-utils.mjs';

test('propagates transaction context through multiple helper layers and cycles', () => {
  const result = classifyFunctionContexts({
    functions: ['transactionCallback', 'saveAggregate', 'writeChild', 'readBack'],
    transactionRoots: ['transactionCallback'],
    nonTransactionRoots: [],
    calls: [
      ['transactionCallback', 'saveAggregate'],
      ['saveAggregate', 'writeChild'],
      ['writeChild', 'saveAggregate'],
      ['saveAggregate', 'readBack'],
    ],
  });
  assert.equal(result.saveAggregate.context, 'transaction-only');
  assert.equal(result.writeChild.context, 'transaction-only');
  assert.equal(result.readBack.context, 'transaction-only');
});

test('marks a helper mixed when it is reachable both inside and outside transactions', () => {
  const result = classifyFunctionContexts({
    functions: ['transactionCallback', 'pageAction', 'sharedWriter'],
    transactionRoots: ['transactionCallback'],
    nonTransactionRoots: ['pageAction'],
    calls: [
      ['transactionCallback', 'sharedWriter'],
      ['pageAction', 'sharedWriter'],
    ],
  });
  assert.equal(result.sharedWriter.context, 'mixed');
  assert.equal(result.sharedWriter.transactionReachable, true);
  assert.equal(result.sharedWriter.nonTransactionReachable, true);
});

test('keeps exported or otherwise external entrypoints outside transaction context', () => {
  const result = classifyFunctionContexts({
    functions: ['transactionCallback', 'privateWriter', 'exportedWriter'],
    transactionRoots: ['transactionCallback'],
    nonTransactionRoots: ['exportedWriter'],
    calls: [['transactionCallback', 'privateWriter']],
  });
  assert.equal(result.privateWriter.context, 'transaction-only');
  assert.equal(result.exportedWriter.context, 'non-transactional');
});

test('does not infer context for functions unreachable from known roots', () => {
  const result = classifyFunctionContexts({
    functions: ['orphan'],
    transactionRoots: [],
    nonTransactionRoots: [],
    calls: [],
  });
  assert.equal(result.orphan.context, 'unreachable');
});
