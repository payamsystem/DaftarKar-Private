export function consumerKind(file) {
  if (file.includes('/__tests__/') || /\\.(?:test|spec)\\.tsx?$/.test(file)) return 'test';
  if (file.startsWith('pages/')) return 'page';
  if (file.startsWith('components/forms/')) return 'form';
  if (file.startsWith('components/')) return 'component';
  if (file.startsWith('hooks/')) return 'hook';
  if (file.startsWith('store/')) return 'store';
  if (file.startsWith('services/')) return 'service';
  if (file.startsWith('domain/')) return 'domain';
  return 'other';
}

// This is a lexical AST signal only: it identifies operations inside an
// inline callback passed directly to a Dexie transaction() call. It does not
// prove runtime transaction membership for callbacks passed by reference.
export function isWithinTransactionCallback(node, ts) {
  for (let current = node.parent; current; current = current.parent) {
    if (!ts.isFunctionLike(current)) continue;
    const parent = current.parent;
    if (parent && ts.isCallExpression(parent) &&
        ts.isPropertyAccessExpression(parent.expression) &&
        parent.expression.name.text === 'transaction' &&
        parent.arguments.some((argument) => argument === current)) return true;
  }
  return false;
}
