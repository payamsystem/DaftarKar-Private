/** Classify functions by the transaction and non-transaction roots that can reach them. */
export function classifyFunctionContexts({ functions, transactionRoots, nonTransactionRoots, calls }) {
  const known = new Set(functions);
  const graph = new Map(functions.map((id) => [id, new Set()]));
  for (const [from, to] of calls) {
    if (known.has(from) && known.has(to)) graph.get(from).add(to);
  }

  function reachableFrom(roots) {
    const reached = new Set();
    const queue = [...new Set(roots)].filter((id) => known.has(id));
    while (queue.length) {
      const current = queue.shift();
      if (reached.has(current)) continue;
      reached.add(current);
      for (const next of graph.get(current) ?? []) {
        if (!reached.has(next)) queue.push(next);
      }
    }
    return reached;
  }

  const transactionReachable = reachableFrom(transactionRoots);
  const nonTransactionReachable = reachableFrom(nonTransactionRoots);
  return Object.fromEntries(functions.map((id) => {
    const inTransaction = transactionReachable.has(id);
    const outsideTransaction = nonTransactionReachable.has(id);
    const context = inTransaction && outsideTransaction ? 'mixed'
      : inTransaction ? 'transaction-only'
        : outsideTransaction ? 'non-transactional' : 'unreachable';
    return [id, { context, transactionReachable: inTransaction, nonTransactionReachable: outsideTransaction }];
  }));
}
