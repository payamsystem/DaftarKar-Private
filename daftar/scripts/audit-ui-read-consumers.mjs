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
const program = ts.createProgram(parsed.fileNames, parsed.options);
const checker = program.getTypeChecker();
const root = resolve(cwd, 'src');
const sources = program.getSourceFiles()
  .filter((source) => !source.isDeclarationFile && source.fileName.startsWith(root + sep) &&
    /\.(?:ts|tsx|mts|cts)$/.test(source.fileName))
  .sort((a, b) => a.fileName.localeCompare(b.fileName));
const relativeFile = (source) => relative(root, source.fileName).split(sep).join('/');
const lineOf = (node, source) => source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
const parseErrors = [];
const dynamicAccesses = [];
const reads = [];
const tableNames = new Set();
const storePath = resolve(root, 'store', 'data.ts').replace(/\\/g, '/');

function unwrap(node) {
  while (node && (ts.isParenthesizedExpression(node) || ts.isAsExpression(node) ||
    ts.isTypeAssertionExpression(node) || ts.isNonNullExpression(node) ||
    ts.isSatisfiesExpression(node))) node = node.expression;
  return node;
}
function unwrapAlias(symbol) {
  let current = symbol;
  const seen = new Set();
  while (current && (current.flags & ts.SymbolFlags.Alias) && !seen.has(current)) {
    seen.add(current);
    current = checker.getAliasedSymbol(current);
  }
  return current;
}
function symbolName(node) {
  if (!node || !ts.isIdentifier(node)) return null;
  return unwrapAlias(checker.getSymbolAtLocation(node));
}
function isStoreExport(node, name) {
  const symbol = symbolName(node);
  return Boolean(symbol && symbol.getName() === name &&
    (symbol.declarations ?? []).some((decl) =>
      decl.getSourceFile().fileName.replace(/\\/g, '/') === storePath));
}
function consumerKind(file) {
  if (file.includes('/__tests__/') || /\.(?:test|spec)\.tsx?$/.test(file)) return 'test';
  if (file.startsWith('pages/')) return 'page';
  if (file.startsWith('components/forms/')) return 'form';
  if (file.startsWith('components/')) return 'component';
  if (file.startsWith('hooks/')) return 'hook';
  if (file.startsWith('store/')) return 'store';
  if (file.startsWith('services/')) return 'service';
  if (file.startsWith('domain/')) return 'domain';
  return 'other';
}
function addRead(table, node, source, access, helper) {
  reads.push({
    table: table,
    file: relativeFile(source),
    line: lineOf(node, source),
    consumerKind: consumerKind(relativeFile(source)),
    access: access,
    helper: helper,
  });
}
function addDynamic(node, source, helper, expression) {
  dynamicAccesses.push({
    file: relativeFile(source),
    line: lineOf(node, source),
    consumerKind: consumerKind(relativeFile(source)),
    helper: helper,
    expression: expression ? expression.getText(source).slice(0, 180) : '(unknown)',
  });
}
function resolveVariableInitializer(identifier) {
  const symbol = checker.getSymbolAtLocation(identifier);
  for (const declaration of symbol ? (symbol.declarations || []) : []) {
    if (ts.isVariableDeclaration(declaration) && declaration.initializer) return unwrap(declaration.initializer);
  }
  return null;
}
function resolveFunction(node, seen) {
  seen = seen || new Set();
  node = unwrap(node);
  if (!node || seen.has(node)) return [];
  seen.add(node);
  if (ts.isArrowFunction(node) || ts.isFunctionExpression(node) || ts.isFunctionDeclaration(node)) return [node];
  if (ts.isIdentifier(node)) {
    const symbol = checker.getSymbolAtLocation(node);
    const result = [];
    for (const declaration of symbol ? (symbol.declarations || []) : []) {
      if (ts.isVariableDeclaration(declaration) && declaration.initializer) {
        result.push(...resolveFunction(declaration.initializer, seen));
      } else if (ts.isFunctionDeclaration(declaration)) result.push(declaration);
    }
    return result;
  }
  if (ts.isCallExpression(node)) {
    for (const arg of node.arguments) {
      const nested = resolveFunction(arg, seen);
      if (nested.length) return nested;
    }
  }
  return [];
}
function selectorTables(selector, call, source) {
  const functions = resolveFunction(selector);
  if (!functions.length) {
    addDynamic(call, source, 'useData', selector);
    return;
  }
  for (const fn of functions) {
    const parameter = fn.parameters[0];
    if (!parameter) continue;
    const paramSymbol = ts.isIdentifier(parameter.name) ? checker.getSymbolAtLocation(parameter.name) : null;
    if (ts.isObjectBindingPattern(parameter.name)) {
      for (const element of parameter.name.elements) {
        const prop = element.propertyName || element.name;
        const table = ts.isIdentifier(prop) || ts.isStringLiteral(prop) ? prop.text : null;
        if (table && tableNames.has(table)) addRead(table, element, source, 'selector-destructure', 'useData');
        else addDynamic(element, source, 'useData-destructure', prop);
      }
    }
    function visit(node) {
      if (ts.isPropertyAccessExpression(node) && ts.isIdentifier(node.expression) &&
          paramSymbol && checker.getSymbolAtLocation(node.expression) === paramSymbol &&
          tableNames.has(node.name.text)) {
        addRead(node.name.text, node, source, 'selector', 'useData');
      } else if (ts.isElementAccessExpression(node) && ts.isIdentifier(node.expression) &&
          paramSymbol && checker.getSymbolAtLocation(node.expression) === paramSymbol) {
        const arg = unwrap(node.argumentExpression);
        if (arg && (ts.isStringLiteral(arg) || ts.isNoSubstitutionTemplateLiteral(arg)) && tableNames.has(arg.text)) {
          addRead(arg.text, node, source, 'selector-computed-literal', 'useData');
        } else addDynamic(node, source, 'useData-selector', node.argumentExpression);
      }
      ts.forEachChild(node, visit);
    }
    visit(fn.body);
  }
}
function isGetStateCall(node) {
  node = unwrap(node);
  return ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) &&
    node.expression.name.text === 'getState' && isStoreExport(node.expression.expression, 'useData');
}
function isGetDataCall(node) {
  node = unwrap(node);
  return ts.isCallExpression(node) && isStoreExport(node.expression, 'getData');
}
function rootIdentifier(node) {
  node = unwrap(node);
  while (node && (ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node))) node = unwrap(node.expression);
  return node && ts.isIdentifier(node) ? node : null;
}
function stateOrigin(identifier) {
  const init = resolveVariableInitializer(identifier);
  if (!init) return null;
  if (isGetStateCall(init)) return 'useData.getState';
  if (isGetDataCall(init)) return 'getData';
  if (ts.isIdentifier(init)) return stateOrigin(init);
  return null;
}
function scanStateProperty(node, source) {
  if (!ts.isPropertyAccessExpression(node) && !ts.isElementAccessExpression(node)) return;
  let directCall = null;
  let current = node;
  while (ts.isPropertyAccessExpression(current) || ts.isElementAccessExpression(current)) {
    if (ts.isCallExpression(unwrap(current.expression))) {
      directCall = unwrap(current.expression);
      break;
    }
    current = current.expression;
  }
  const rootId = rootIdentifier(node);
  let origin = directCall && isGetStateCall(directCall) ? 'useData.getState' :
    directCall && isGetDataCall(directCall) ? 'getData' : null;
  if (!origin && rootId) origin = stateOrigin(rootId);
  if (!origin) return;
  let first = null;
  current = node;
  while (ts.isPropertyAccessExpression(current) || ts.isElementAccessExpression(current)) {
    if (ts.isCallExpression(unwrap(current.expression))) {
      if (ts.isPropertyAccessExpression(current)) first = current.name.text;
      else {
        const arg = unwrap(current.argumentExpression);
        first = arg && (ts.isStringLiteral(arg) || ts.isNoSubstitutionTemplateLiteral(arg)) ? arg.text : null;
      }
      break;
    }
    if (rootId && current.expression === rootId) {
      if (ts.isPropertyAccessExpression(current)) first = current.name.text;
      else {
        const arg = unwrap(current.argumentExpression);
        first = arg && (ts.isStringLiteral(arg) || ts.isNoSubstitutionTemplateLiteral(arg)) ? arg.text : null;
      }
      break;
    }
    current = current.expression;
  }
  if (first && tableNames.has(first)) addRead(first, node, source, 'snapshot-property', origin);
  else if (ts.isElementAccessExpression(node) && !first) addDynamic(node, source, origin, node.argumentExpression);
}
function scanDestructuring(node, source) {
  if (!ts.isVariableDeclaration(node) || !ts.isObjectBindingPattern(node.name) || !node.initializer) return;
  const init = unwrap(node.initializer);
  let origin = isGetStateCall(init) ? 'useData.getState' : isGetDataCall(init) ? 'getData' : null;
  if (!origin && ts.isIdentifier(init)) origin = stateOrigin(init);
  if (!origin) return;
  for (const element of node.name.elements) {
    const prop = element.propertyName || element.name;
    const table = ts.isIdentifier(prop) || ts.isStringLiteral(prop) ? prop.text : null;
    if (table && tableNames.has(table)) addRead(table, element, source, 'snapshot-destructure', origin);
    else addDynamic(element, source, origin, prop);
  }
}
function visitSchema(node) {
  if (ts.isClassDeclaration(node) && node.name && node.name.text === 'DaftarDB') {
    for (const member of node.members) {
      if (ts.isPropertyDeclaration(member) && member.name && ts.isIdentifier(member.name) &&
          member.type && /\bTable\s*</.test(member.type.getText())) tableNames.add(member.name.text);
    }
  }
  ts.forEachChild(node, visitSchema);
}
function readStringArrayConstant(source, name) {
  let values = null;
  function visit(node) {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.name.text === name &&
        node.initializer && ts.isArrayLiteralExpression(unwrap(node.initializer))) {
      values = unwrap(node.initializer).elements.map((element) =>
        ts.isStringLiteral(element) || ts.isNoSubstitutionTemplateLiteral(element) ? element.text : null);
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  return values;
}
const dbSource = sources.find((source) => relativeFile(source) === 'db/db.ts');
if (!dbSource) throw new Error('Could not locate src/db/db.ts.');
visitSchema(dbSource);
const dataTableNames = readStringArrayConstant(dbSource, 'DATA_TABLES');
if (tableNames.size !== 31 || !dataTableNames || dataTableNames.some((name) => !name || !tableNames.has(name)) ||
    !tableNames.has('backup_history')) {
  throw new Error('Could not verify 31 Dexie tables and literal DATA_TABLES/backup_history ownership.');
}
const wholeStoreTables = [...new Set([...dataTableNames, 'backup_history'])];
for (const source of sources) {
  for (const diagnostic of source.parseDiagnostics) {
    parseErrors.push({ file: relativeFile(source), message: ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n') });
  }
  function visit(node) {
    if (ts.isCallExpression(node)) {
      const expression = unwrap(node.expression);
      if (ts.isIdentifier(expression) && isStoreExport(expression, 'useData')) {
        if (node.arguments[0]) selectorTables(node.arguments[0], node, source);
        else {
          for (const table of wholeStoreTables) addRead(table, node, source, 'whole-store-subscription', 'useData');
        }
      } else if (ts.isIdentifier(expression) && isStoreExport(expression, 'useAlive')) {
        const arg = node.arguments[0] ? unwrap(node.arguments[0]) : null;
        if (arg && (ts.isStringLiteral(arg) || ts.isNoSubstitutionTemplateLiteral(arg)) && tableNames.has(arg.text)) {
          addRead(arg.text, node, source, 'helper-table-argument', 'useAlive');
        } else addDynamic(node, source, 'useAlive', arg);
      } else if (ts.isIdentifier(expression) && isStoreExport(expression, 'useById')) {
        const arg = node.arguments[0] ? unwrap(node.arguments[0]) : null;
        if (arg && (ts.isStringLiteral(arg) || ts.isNoSubstitutionTemplateLiteral(arg)) && tableNames.has(arg.text)) {
          addRead(arg.text, node, source, 'helper-table-argument', 'useById');
        } else addDynamic(node, source, 'useById', arg);
      } else if (ts.isIdentifier(expression) && isStoreExport(expression, 'useSettings')) {
        addRead('app_settings', node, source, 'helper-fixed-table', 'useSettings');
      }
    }
    if (ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)) scanStateProperty(node, source);
    scanDestructuring(node, source);
    ts.forEachChild(node, visit);
  }
  visit(source);
}
const uniqueReads = new Map();
for (const read of reads) {
  const key = [read.table, read.file, read.line, read.access, read.helper].join('|');
  uniqueReads.set(key, read);
}
const finalReads = [...uniqueReads.values()].sort((a, b) =>
  a.table.localeCompare(b.table) || a.file.localeCompare(b.file) || a.line - b.line);
const byTable = [...tableNames].sort().map((table) => {
  const entries = finalReads.filter((read) => read.table === table);
  return {
    table: table,
    readCallsiteCount: entries.length,
    consumerKinds: [...new Set(entries.map((entry) => entry.consumerKind))].sort(),
    consumers: [...new Set(entries.map((entry) => entry.file))].sort(),
  };
});
const report = {
  sourceFileCount: sources.length,
  tableCount: tableNames.size,
  tableReadCallsiteCount: finalReads.length,
  tablesWithDetectedReads: byTable.filter((table) => table.readCallsiteCount > 0).length,
  tablesWithoutDetectedReads: byTable.filter((table) => table.readCallsiteCount === 0).map((table) => table.table),
  dynamicAccessCount: dynamicAccesses.length,
  wholeStoreSubscriptionCount: reads.filter((read) => read.access === 'whole-store-subscription').length / wholeStoreTables.length,
  wholeStoreTables: wholeStoreTables,
  tables: byTable,
  reads: finalReads,
  dynamicAccesses: dynamicAccesses.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line),
  parseErrors: parseErrors,
  limitations: [
    'This audit maps Zustand selectors and known store helpers; it is not a proof of all runtime reads.',
    'Indirect values passed through arbitrary functions, reflection, string-built property names, and consumers outside src are not fully resolved.',
    'Dexie direct reads are inventoried separately by audit-database-access.mjs.',
    'Dynamic accesses are reported separately and must be manually triaged; they are not silently assigned to a table.',
  ],
};
if (process.argv.includes('--json')) process.stdout.write(JSON.stringify(report, null, 2) + '\n');
else {
  console.log('UI/store read consumer audit: ' + report.sourceFileCount + ' TS/TSX files; ' + report.tableCount + ' Dexie tables.');
  console.log('Detected read callsites: ' + report.tableReadCallsiteCount + '; tables with reads: ' +
    report.tablesWithDetectedReads + '; dynamic accesses: ' + report.dynamicAccessCount +
    '; parse errors: ' + report.parseErrors.length + '.');
  for (const table of report.tables) console.log(table.table + ': reads=' + table.readCallsiteCount +
    '; consumers=' + (table.consumers.join(', ') || '(none detected)'));
  for (const item of report.dynamicAccesses) console.log('DYNAMIC ' + item.file + ':' + item.line + ' ' +
    item.helper + ': ' + item.expression);
  for (const error of report.parseErrors) console.error(error.file + ': ' + error.message);
}
if (report.parseErrors.length) process.exitCode = 1;
