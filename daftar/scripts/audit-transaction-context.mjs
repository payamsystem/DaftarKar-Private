import { dirname, relative, resolve, sep } from 'node:path';
import ts from 'typescript';
import { classifyFunctionContexts } from './transaction-context-utils.mjs';

const cwd = process.cwd();
const configPath = resolve(cwd, 'tsconfig.app.json');
const configRead = ts.readConfigFile(configPath, ts.sys.readFile);
if (configRead.error) {
  console.error(ts.flattenDiagnosticMessageText(configRead.error.messageText, '\n'));
  process.exit(1);
}
const parsed = ts.parseJsonConfigFileContent(configRead.config, ts.sys, dirname(configPath), undefined, configPath);
const sourceRoot = resolve(cwd, 'src');
const program = ts.createProgram(parsed.fileNames, parsed.options);
const checker = program.getTypeChecker();
const sourceFiles = program.getSourceFiles()
  .filter((file) => !file.isDeclarationFile && file.fileName.startsWith(sourceRoot + sep) && /\.(?:ts|tsx|mts|cts)$/.test(file.fileName))
  .sort((a, b) => a.fileName.localeCompare(b.fileName));

const functionNodes = [];
const functionIdByNode = new WeakMap();
const functionIdsBySymbol = new Map();
const functionInfo = new Map();
function sourceName(source) {
  return relative(sourceRoot, source.fileName).split(sep).join('/');
}
function lineOf(node, source) {
  return source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
}
function unwrap(node) {
  while (node && (ts.isParenthesizedExpression(node) || ts.isAsExpression(node) ||
      ts.isTypeAssertionExpression(node) || ts.isNonNullExpression(node) || ts.isSatisfiesExpression(node))) {
    node = node.expression;
  }
  return node;
}
function isFunctionWithBody(node) {
  return ts.isFunctionLike(node) && Boolean(node.body);
}
function declarationNameNode(node) {
  if (node.name) return node.name;
  const parent = node.parent;
  if (ts.isVariableDeclaration(parent) && parent.initializer === node) return parent.name;
  if (ts.isPropertyAssignment(parent) && parent.initializer === node) return parent.name;
  return null;
}
function isExported(node) {
  const hasExport = (candidate) => Boolean(candidate?.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword));
  if (hasExport(node)) return true;
  const parent = node.parent;
  if (ts.isVariableDeclaration(parent) && ts.isVariableStatement(parent.parent)) return hasExport(parent.parent);
  if (ts.isMethodDeclaration(node) && ts.isClassDeclaration(node.parent)) return hasExport(node.parent);
  return false;
}

for (const source of sourceFiles) {
  function collect(node) {
    if (isFunctionWithBody(node)) {
      const nameNode = declarationNameNode(node);
      const name = nameNode ? nameNode.getText() : 'anonymous';
      const id = sourceName(source) + ':' + lineOf(node, source) + ':' + name + ':' + functionNodes.length;
      const info = { id, node, source, name, line: lineOf(node, source), exported: isExported(node) };
      functionNodes.push(info);
      functionInfo.set(id, info);
      functionIdByNode.set(node, id);
      if (nameNode) {
        const symbol = checker.getSymbolAtLocation(nameNode);
        if (symbol) {
          if (!functionIdsBySymbol.has(symbol)) functionIdsBySymbol.set(symbol, new Set());
          functionIdsBySymbol.get(symbol).add(id);
        }
      }
    }
    ts.forEachChild(node, collect);
  }
  collect(source);
}

function resolveFunctionIds(expression) {
  const node = unwrap(expression);
  if (!node) return [];
  const direct = functionIdByNode.get(node);
  if (direct) return [direct];
  let symbolNode = node;
  if (ts.isCallExpression(node)) symbolNode = node.expression;
  const symbol = checker.getSymbolAtLocation(symbolNode);
  if (!symbol) return [];
  const ids = new Set(functionIdsBySymbol.get(symbol) ?? []);
  if (symbol.flags & ts.SymbolFlags.Alias) {
    try {
      const target = checker.getAliasedSymbol(symbol);
      for (const id of functionIdsBySymbol.get(target) ?? []) ids.add(id);
    } catch { /* unresolved or circular alias */ }
  }
  for (const declaration of symbol.declarations ?? []) {
    const id = functionIdByNode.get(declaration);
    if (id) ids.add(id);
    if (ts.isVariableDeclaration(declaration) && declaration.initializer) {
      const initializerId = functionIdByNode.get(unwrap(declaration.initializer));
      if (initializerId) ids.add(initializerId);
    }
  }
  return [...ids];
}

const transactionRoots = new Set();
const calls = [];
const nonTransactionRoots = new Set();
const parseErrors = [];
const writeSites = [];
const writeMethods = new Set(['add', 'put', 'update', 'delete', 'clear', 'bulkAdd', 'bulkPut', 'bulkUpdate', 'bulkDelete', 'modify']);

function isDexieTable(node) {
  const type = checker.getTypeAtLocation(node);
  const parts = type.isUnionOrIntersection() ? type.types : [type];
  return parts.some((part) => {
    const symbol = part.aliasSymbol ?? part.getSymbol();
    return symbol?.getName() === 'Table' &&
      (symbol.declarations ?? []).some((declaration) => declaration.getSourceFile().fileName.replace(/\\/g, '/').includes('/node_modules/dexie/'));
  }) || parts.some((part) => /^(?:import\([\"']dexie[\"']\)\.)?Table\s*</.test(checker.typeToString(part)));
}
function tableOrigin(node, visited = new Set()) {
  node = unwrap(node);
  if (!node || visited.has(node)) return null;
  visited.add(node);
  if (ts.isPropertyAccessExpression(node)) {
    if (isDexieTable(node)) return node.name.text;
    return tableOrigin(node.expression, visited);
  }
  if (ts.isElementAccessExpression(node)) {
    const arg = node.argumentExpression;
    if (arg && (ts.isStringLiteral(arg) || ts.isNoSubstitutionTemplateLiteral(arg)) && isDexieTable(node)) return arg.text;
    return tableOrigin(node.expression, visited);
  }
  if (ts.isIdentifier(node)) {
    const symbol = checker.getSymbolAtLocation(node);
    for (const declaration of symbol?.declarations ?? []) {
      if (ts.isVariableDeclaration(declaration) && declaration.initializer) {
        const origin = tableOrigin(declaration.initializer, visited);
        if (origin) return origin;
      }
    }
  }
  if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)) {
    return tableOrigin(node.expression.expression, visited);
  }
  return isDexieTable(node) ? '(table alias)' : null;
}
function isLexicallyInTransaction(node) {
  for (let current = node.parent; current; current = current.parent) {
    if (!ts.isFunctionLike(current)) continue;
    const parent = current.parent;
    if (parent && ts.isCallExpression(parent) && ts.isPropertyAccessExpression(parent.expression) &&
        parent.expression.name.text === 'transaction' && parent.arguments.some((argument) => unwrap(argument) === current)) return true;
  }
  return false;
}
function visitWithoutNestedFunctions(root, visitor) {
  function visit(node, isRoot = false) {
    if (!isRoot && isFunctionWithBody(node)) return;
    visitor(node);
    ts.forEachChild(node, (child) => visit(child, false));
  }
  visit(root, true);
}

for (const source of sourceFiles) {
  for (const diagnostic of source.parseDiagnostics) {
    parseErrors.push({ file: sourceName(source), message: ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n') });
  }
  function inspect(node) {
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) &&
        node.expression.name.text === 'transaction') {
      for (const argument of node.arguments) {
        const roots = resolveFunctionIds(argument);
        for (const id of roots) transactionRoots.add(id);
      }
    }
    ts.forEachChild(node, inspect);
  }
  inspect(source);
}

// A callback stored on an object argument may be invoked by a helper from
// inside its Dexie transaction (e.g. executeLocalCommand({ mutate: ... })).
// Propagate that transaction context to the callback only when the helper
// invokes the matching parameter property lexically inside its transaction.
const callbackPropertiesByFunction = new Map();
for (const info of functionNodes) {
  info.node.parameters.forEach((parameter, index) => {
    if (!ts.isIdentifier(parameter.name)) return;
    const parameterName = parameter.name.text;
    const properties = new Set();
    function findInvokedCallbacks(node) {
      if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) &&
          ts.isIdentifier(node.expression.expression) && node.expression.expression.text === parameterName &&
          isLexicallyInTransaction(node)) {
        properties.add(node.expression.name.text);
      }
      ts.forEachChild(node, findInvokedCallbacks);
    }
    findInvokedCallbacks(info.node.body);
    if (properties.size) callbackPropertiesByFunction.set(info.id, [
      ...(callbackPropertiesByFunction.get(info.id) ?? []),
      ...[...properties].map((property) => ({ index, property })),
    ]);
  });
}

function propertyInitializer(object, propertyName) {
  if (!object || !ts.isObjectLiteralExpression(unwrap(object))) return null;
  const literal = unwrap(object);
  for (const property of literal.properties) {
    if (ts.isPropertyAssignment(property) &&
        (ts.isIdentifier(property.name) || ts.isStringLiteral(property.name)) &&
        property.name.text === propertyName) return property.initializer;
    if (ts.isShorthandPropertyAssignment(property) && property.name.text === propertyName) return property.name;
  }
  return null;
}

for (const source of sourceFiles) {
  function propagateCallbackArguments(node) {
    if (ts.isCallExpression(node)) {
      for (const target of resolveFunctionIds(node.expression)) {
        for (const mapping of callbackPropertiesByFunction.get(target) ?? []) {
          const argument = node.arguments[mapping.index];
          const callback = propertyInitializer(argument, mapping.property);
          if (callback) for (const callbackId of resolveFunctionIds(callback)) transactionRoots.add(callbackId);
        }
      }
    }
    ts.forEachChild(node, propagateCallbackArguments);
  }
  propagateCallbackArguments(source);
}

for (const info of functionNodes) {
  if (info.exported) nonTransactionRoots.add(info.id);
  visitWithoutNestedFunctions(info.node, (node) => {
    if (ts.isCallExpression(node)) {
      for (const target of resolveFunctionIds(node.expression)) {
        if (target !== info.id) {
          calls.push([info.id, target]);
        }
      }
    }
  });
}

for (const source of sourceFiles) {
  function visit(node, owner = null) {
    const currentOwner = functionIdByNode.get(node) ?? owner;
    if (ts.isCallExpression(node)) {
      if (!currentOwner) {
        for (const target of resolveFunctionIds(node.expression)) nonTransactionRoots.add(target);
      }
      if (ts.isPropertyAccessExpression(node.expression) && writeMethods.has(node.expression.name.text)) {
        const receiver = node.expression.expression;
        const table = tableOrigin(receiver);
        if (table) {
          writeSites.push({
            file: sourceName(source),
            line: lineOf(node, source),
            table,
            method: node.expression.name.text,
            function: currentOwner ? functionInfo.get(currentOwner).name : '(module scope)',
            functionId: currentOwner,
            lexicalTransaction: isLexicallyInTransaction(node),
          });
        }
      }
    }
    ts.forEachChild(node, (child) => visit(child, currentOwner));
  }
  visit(source);
}

const contexts = classifyFunctionContexts({
  functions: functionNodes.map((info) => info.id),
  transactionRoots: [...transactionRoots],
  nonTransactionRoots: [...nonTransactionRoots],
  calls,
});

const contextCounts = { lexical: 0, transitive: 0, mixed: 0, outside: 0, unknown: 0 };
const auditedWriteSites = writeSites.map((site) => {
  let context = site.lexicalTransaction ? 'lexical' : site.functionId ? contexts[site.functionId]?.context : 'non-transactional';
  if (context === 'transaction-only') context = 'transitive';
  else if (context === 'non-transactional') context = 'outside';
  else if (context === 'unreachable') context = 'unknown';
  contextCounts[context] = (contextCounts[context] ?? 0) + 1;
  return { ...site, context };
});

const report = {
  sourceFileCount: sourceFiles.length,
  functionCount: functionNodes.length,
  transactionRootCount: transactionRoots.size,
  nonTransactionRootCount: nonTransactionRoots.size,
  callEdgeCount: calls.length,
  writeSiteCount: writeSites.length,
  contextCounts,
  writeSites: auditedWriteSites,
  functions: functionNodes.map((info) => ({
    id: info.id,
    file: sourceName(info.source),
    line: info.line,
    name: info.name,
    exported: info.exported,
    ...(contexts[info.id] ?? { context: 'unreachable', transactionReachable: false, nonTransactionReachable: false }),
  })),
  parseErrors,
};

if (process.argv.includes('--json')) process.stdout.write(JSON.stringify(report, null, 2) + '\n');
else {
  console.log('Interprocedural transaction audit: ' + report.sourceFileCount + ' files, ' + report.functionCount + ' functions, ' + report.callEdgeCount + ' call edges.');
  console.log('Write sites: ' + report.writeSiteCount + '; context counts: ' + JSON.stringify(report.contextCounts));
  for (const site of report.writeSites) console.log(site.context + ' | ' + site.file + ':' + site.line + ' | ' + site.table + '.' + site.method + ' | ' + site.function);
  if (parseErrors.length) console.error('TypeScript parse errors: ' + parseErrors.length);
}
if (parseErrors.length) process.exitCode = 1;
