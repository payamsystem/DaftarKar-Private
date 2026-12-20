import { consumerKind, isWithinTransactionCallback } from './database-audit-utils.mjs';
import { dirname, relative, resolve, sep } from 'node:path';
import ts from 'typescript';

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
const dbFile = sourceFiles.find((file) => file.fileName.endsWith(sep + 'db' + sep + 'db.ts'));
if (!dbFile) {
  console.error('Could not locate src/db/db.ts');
  process.exit(1);
}

const tableNames = new Set();
let dbClassFound = false;
function visitSchema(node) {
  if (ts.isClassDeclaration(node) && node.name?.text === 'DaftarDB') {
    dbClassFound = true;
    for (const member of node.members) {
      if (!ts.isPropertyDeclaration(member) || !member.name || !ts.isIdentifier(member.name)) continue;
      const typeText = member.type ? member.type.getText(dbFile) : '';
      if (/^(?:import\(["']dexie["']\)\.)?Table\s*</.test(typeText) || /\bTable\s*</.test(typeText)) {
        tableNames.add(member.name.text);
      }
    }
  }
  ts.forEachChild(node, visitSchema);
}
visitSchema(dbFile);
if (!dbClassFound || tableNames.size === 0) {
  console.error('Could not extract Dexie table declarations from DaftarDB.');
  process.exit(1);
}

function readStringArrayConstant(name) {
  let values = null;
  function visit(node) {
    const initializer = node.initializer ? unwrap(node.initializer) : null;
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) &&
        node.name.text === name && initializer && ts.isArrayLiteralExpression(initializer)) {
      values = initializer.elements.map((element) =>
        ts.isStringLiteral(element) || ts.isNoSubstitutionTemplateLiteral(element) ? element.text : null);
    }
    ts.forEachChild(node, visit);
  }
  visit(dbFile);
  return values;
}

const dataTables = readStringArrayConstant('DATA_TABLES');
const backupTables = readStringArrayConstant('BACKUP_TABLES');
const tableSetErrors = [];
if (!dataTables || !backupTables || dataTables.some((name) => name === null) || backupTables.some((name) => name === null)) {
  tableSetErrors.push('Could not extract literal DATA_TABLES and BACKUP_TABLES declarations.');
} else {
  const unique = (values) => new Set(values).size === values.length;
  if (!unique(dataTables)) tableSetErrors.push('DATA_TABLES contains duplicate table names.');
  if (!unique(backupTables)) tableSetErrors.push('BACKUP_TABLES contains duplicate table names.');
  for (const name of dataTables) if (!tableNames.has(name)) tableSetErrors.push('DATA_TABLES references an undeclared Dexie table: ' + name);
  for (const name of backupTables) {
    if (!dataTables.includes(name)) tableSetErrors.push('BACKUP_TABLES must be a subset of DATA_TABLES: ' + name);
  }
  for (const name of dataTables) {
    if (name !== 'notification_state' && !backupTables.includes(name)) {
      tableSetErrors.push('Every DATA_TABLES entry except notification_state must be portable: ' + name);
    }
  }
  if (!dataTables.includes('notification_state')) tableSetErrors.push('notification_state must remain in local/reset DATA_TABLES.');
  if (backupTables.includes('notification_state')) tableSetErrors.push('Device-local notification_state must stay outside portable BACKUP_TABLES.');
  if (!tableNames.has('snapshot_staging') || dataTables.includes('snapshot_staging') || backupTables.includes('snapshot_staging')) {
    tableSetErrors.push('snapshot_staging must be declared as an internal Dexie table outside DATA_TABLES and BACKUP_TABLES.');
  }
}
if (tableSetErrors.length) {
  console.error('Dexie table ownership contract failed:');
  for (const error of tableSetErrors) console.error('- ' + error);
  process.exit(1);
}

const readMethods = new Set([
  // Terminal operations that actually execute a read against IndexedDB.
  'get', 'getKey', 'bulkGet', 'toArray', 'first', 'last', 'count', 'keys', 'primaryKeys',
  'each', 'eachKey', 'eachPrimaryKey', 'sortBy',
]);
const queryMethods = new Set([
  // Query/collection builders: they shape a query but do not execute a read by themselves.
  'where', 'orderBy', 'filter', 'and', 'equals', 'equalsIgnoreCase', 'above', 'aboveOrEqual',
  'below', 'belowOrEqual', 'between', 'startsWith', 'startsWithIgnoreCase', 'anyOf',
  'anyOfIgnoreCase', 'noneOf', 'inAnyRange', 'notEqual', 'limit', 'offset', 'reverse',
  'distinct', 'until', 'or',
]);
const lifecycleMethods = new Set(['hook']);
const writeMethods = new Set([
  'add', 'put', 'update', 'delete', 'clear', 'bulkAdd', 'bulkPut', 'bulkUpdate',
  'bulkDelete', 'modify',
]);
const rows = new Map();
const dynamic = [];
const parseErrors = [];
const unknownMethods = [];
const seen = new Set();

function fileName(source) {
  return relative(sourceRoot, source.fileName).split(sep).join('/');
}
function lineOf(node, source) {
  return source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
}
function unwrap(node) {
  while (node && (
    ts.isParenthesizedExpression(node) ||
    ts.isAsExpression(node) ||
    ts.isTypeAssertionExpression(node) ||
    ts.isNonNullExpression(node) ||
    ts.isSatisfiesExpression(node)
  )) node = node.expression;
  return node;
}
function symbolTypes(type) {
  const values = type.isUnionOrIntersection() ? type.types : [type];
  return values.map((part) => part.aliasSymbol ?? part.getSymbol()).filter(Boolean);
}
function isDexieTable(node) {
  const type = checker.getTypeAtLocation(node);
  const symbols = symbolTypes(type);
  if (symbols.some((symbol) => symbol.getName() === 'Table' &&
      (symbol.declarations ?? []).some((decl) => decl.getSourceFile().fileName.replace(/\\/g, '/').includes('/node_modules/dexie/')))) return true;
  return /\bTable\s*</.test(checker.typeToString(type));
}
function isDaftarDb(node) {
  const type = checker.getTypeAtLocation(node);
  return symbolTypes(type).some((symbol) => symbol.getName() === 'DaftarDB') ||
    /\bDaftarDB\b/.test(checker.typeToString(type));
}
function bindingTableName(identifier) {
  const symbol = checker.getSymbolAtLocation(identifier);
  for (const declaration of symbol?.declarations ?? []) {
    if (!ts.isBindingElement(declaration)) continue;
    const pattern = declaration.parent;
    if (!ts.isObjectBindingPattern(pattern) || !ts.isVariableDeclaration(pattern.parent)) continue;
    const init = pattern.parent.initializer;
    if (!init) continue;
    const property = declaration.propertyName ?? declaration.name;
    if (ts.isIdentifier(property) && tableNames.has(property.text) && isDaftarDb(init)) return property.text;
    if (ts.isStringLiteral(property) && tableNames.has(property.text) && isDaftarDb(init)) return property.text;
  }
  return null;
}
function resolveOrigin(input, visited = new Set()) {
  const node = unwrap(input);
  if (!node || visited.has(node)) return null;
  visited.add(node);

  if (ts.isPropertyAccessExpression(node)) {
    const name = node.name.text;
    if (tableNames.has(name) && isDexieTable(node)) return { table: name, dynamic: false };
    return resolveOrigin(node.expression, visited);
  }
  if (ts.isElementAccessExpression(node)) {
    const arg = node.argumentExpression;
    if (arg && (ts.isStringLiteral(arg) || ts.isNoSubstitutionTemplateLiteral(arg)) &&
        tableNames.has(arg.text) && isDexieTable(node)) return { table: arg.text, dynamic: false };
    if (isDaftarDb(node.expression) || isDexieTable(node)) return { table: null, dynamic: true };
    return resolveOrigin(node.expression, visited);
  }
  if (ts.isIdentifier(node)) {
    const knownBinding = bindingTableName(node);
    if (knownBinding) return { table: knownBinding, dynamic: false };
    const symbol = checker.getSymbolAtLocation(node);
    for (const declaration of symbol?.declarations ?? []) {
      if (ts.isVariableDeclaration(declaration) && declaration.initializer) {
        const origin = resolveOrigin(declaration.initializer, visited);
        if (origin) return origin;
      }
    }
    if (isDexieTable(node)) return { table: null, dynamic: true };
    return null;
  }
  if (ts.isCallExpression(node)) {
    if (ts.isPropertyAccessExpression(node.expression)) {
      return resolveOrigin(node.expression.expression, visited);
    }
    if (isDexieTable(node)) return { table: null, dynamic: true };
  }
  if (ts.isConditionalExpression(node)) {
    const left = resolveOrigin(node.whenTrue, visited);
    const right = resolveOrigin(node.whenFalse, visited);
    if (left?.table && left.table === right?.table) return left;
    if (left || right) return { table: null, dynamic: true };
  }
  if (isDexieTable(node)) return { table: null, dynamic: true };
  return null;
}
function enclosingFunction(node) {
  for (let current = node.parent; current; current = current.parent) {
    if ((ts.isFunctionDeclaration(current) || ts.isMethodDeclaration(current) ||
         ts.isMethodSignature(current)) && current.name) return current.name.getText();
    if (ts.isVariableDeclaration(current) && current.initializer &&
        (ts.isArrowFunction(current.initializer) || ts.isFunctionExpression(current.initializer))) {
      return current.name.getText();
    }
  }
  return '(module scope)';
}
function add(table, kind, method, node, source, extra = {}) {
  const file = fileName(source);
  const line = lineOf(node, source);
  const fn = enclosingFunction(node);
  const key = [file, line, table ?? '*dynamic*', kind, method ?? ''].join('|');
  if (seen.has(key)) return;
  seen.add(key);
  const entry = { file, line, function: fn, consumerKind: consumerKind(file), kind, method: method ?? null, ...extra };
  if (table) {
    if (!rows.has(table)) rows.set(table, []);
    rows.get(table).push(entry);
  } else {
    dynamic.push(entry);
  }
}

for (const source of sourceFiles) {
  for (const diagnostic of source.parseDiagnostics) {
    parseErrors.push({ file: fileName(source), message: ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n') });
  }
  function visit(node) {
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)) {
      const method = node.expression.name.text;
      const receiver = node.expression.expression;
      const origin = resolveOrigin(receiver);
      if (origin) {
        const kind = writeMethods.has(method) ? 'write' : readMethods.has(method) ? 'read' :
          queryMethods.has(method) ? 'query' : lifecycleMethods.has(method) ? 'lifecycle' : 'unknown';
        const details = { ...(origin.dynamic ? { dynamic: true } : {}), transactionScoped: isWithinTransactionCallback(node, ts) };
        add(origin.table, kind, method, node, source, details);
        if (kind === 'unknown') unknownMethods.push({ file: fileName(source), line: lineOf(node, source), method, table: origin.table });
      }
    }

    if (ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)) {
      const origin = resolveOrigin(node);
      const isTableValue = isDexieTable(node);
      if (origin && isTableValue) {
        if (origin.dynamic) {
          add(null, 'dynamic-table-reference', ts.isPropertyAccessExpression(node) ? node.name.text : null, node, source);
        } else {
          add(origin.table, isWithinTransactionCallback(node, ts) ? 'transaction-scope' : 'table-reference',
            ts.isPropertyAccessExpression(node) ? node.name.text : null, node, source,
            { transactionScoped: isWithinTransactionCallback(node, ts) });
        }
      } else if (ts.isElementAccessExpression(node) && isDaftarDb(node.expression) &&
          !(node.argumentExpression && (ts.isStringLiteral(node.argumentExpression) || ts.isNoSubstitutionTemplateLiteral(node.argumentExpression)))) {
        add(null, 'dynamic-db-index', null, node, source);
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
}

function countConsumers(entries) {
  return entries.reduce((counts, entry) => {
    counts[entry.consumerKind] = (counts[entry.consumerKind] ?? 0) + 1;
    return counts;
  }, {});
}

const report = {
  sourceFileCount: sourceFiles.length,
  tableCount: tableNames.size,
  dataTableCount: dataTables.length,
  backupTableCount: backupTables.length,
  infrastructureTableCount: tableNames.size - dataTables.length,
  tables: [...tableNames].sort().map((table) => {
    const entries = (rows.get(table) ?? []).sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line);
    return {
      table,
      readCalls: entries.filter((entry) => entry.kind === 'read').length,
      queryCalls: entries.filter((entry) => entry.kind === 'query').length,
      writeCalls: entries.filter((entry) => entry.kind === 'write').length,
      lifecycleRegistrations: entries.filter((entry) => entry.kind === 'lifecycle').length,
      unknownCalls: entries.filter((entry) => entry.kind === 'unknown').length,
      transactionScopes: entries.filter((entry) => entry.kind === 'transaction-scope').length,
      transactionScopedCalls: entries.filter((entry) => entry.transactionScoped && ['read', 'write', 'unknown'].includes(entry.kind)).length,
      nonTransactionalWriteCalls: entries.filter((entry) => entry.kind === 'write' && !entry.transactionScoped).length,
      readConsumerCounts: countConsumers(entries.filter((entry) => entry.kind === 'read')),
      writeConsumerCounts: countConsumers(entries.filter((entry) => entry.kind === 'write')),
      writeSites: entries.filter((entry) => entry.kind === 'write'),
      files: [...new Set(entries.map((entry) => entry.file))],
      accesses: entries,
    };
  }),
  dynamicAccesses: dynamic.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line),
  unknownMethods,
  parseErrors,
};

if (process.argv.includes('--json')) {
  process.stdout.write(JSON.stringify(report, null, 2) + '\n');
} else {
  console.log('Dexie access audit: ' + report.sourceFileCount + ' TS/TSX files, ' + report.tableCount + ' declared tables.');
  console.log('Table sets: ' + dataTables.length + ' local/reset, ' + backupTables.length + ' portable backup, ' + (tableNames.size - dataTables.length) + ' infrastructure tables outside DATA_TABLES.');
  console.log('Table | executed reads | query builders | writes | lifecycle hooks | unknown calls | transaction scopes | source files');
  for (const item of report.tables) {
    console.log(item.table + ' | ' + item.readCalls + ' | ' + item.queryCalls + ' | ' + item.writeCalls + ' | ' +
      item.lifecycleRegistrations + ' | ' + item.unknownCalls + ' | ' + item.transactionScopes + ' | ' + item.files.length);
  }
  console.log('Dynamic table/DB accesses requiring manual review: ' + report.dynamicAccesses.length);
  for (const item of report.dynamicAccesses) {
    console.log('- ' + item.file + ':' + item.line + ' [' + item.kind + '] ' + (item.function ?? ''));
  }
  console.log('Unknown table methods requiring classification: ' + report.unknownMethods.length);
  for (const item of report.unknownMethods) {
    console.log('- ' + item.file + ':' + item.line + ' ' + (item.table ?? 'dynamic') + '.' + item.method);
  }
  if (report.parseErrors.length) {
    console.error('TypeScript parse errors:');
    for (const item of report.parseErrors) console.error('- ' + item.file + ': ' + item.message);
  }
}
if (parseErrors.length) process.exitCode = 1;
