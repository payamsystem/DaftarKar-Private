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
const services = sources.filter((source) =>
  source.fileName.includes(sep + 'services' + sep) && /\.(?:ts|mts|cts)$/.test(source.fileName));
const parseErrors = [];
const exported = new Map();

function fileOf(source) {
  return relative(root, source.fileName).split(sep).join('/');
}
function consumerKind(file) {
  if (file.includes('/__tests__/') || file.endsWith('.test.ts') || file.endsWith('.test.tsx') || file.endsWith('.spec.ts') || file.endsWith('.spec.tsx')) return 'test';
  if (file.startsWith('pages/')) return 'page';
  if (file.startsWith('components/forms/')) return 'form';
  if (file.startsWith('components/')) return 'component';
  if (file.startsWith('hooks/')) return 'hook';
  if (file.startsWith('store/')) return 'store';
  if (file.startsWith('services/')) return 'service';
  if (file.startsWith('domain/')) return 'domain';
  return 'other';
}
function lineOf(node, source) {
  return source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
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
function callableDeclaration(declaration) {
  if (ts.isFunctionDeclaration(declaration) || ts.isMethodDeclaration(declaration)) return true;
  if (ts.isVariableDeclaration(declaration) && declaration.initializer) {
    let init = declaration.initializer;
    while (ts.isParenthesizedExpression(init) || ts.isAsExpression(init) ||
      ts.isTypeAssertionExpression(init) || ts.isSatisfiesExpression(init)) init = init.expression;
    return ts.isArrowFunction(init) || ts.isFunctionExpression(init);
  }
  return false;
}
function enclosingFunction(node) {
  for (let current = node.parent; current; current = current.parent) {
    if ((ts.isFunctionDeclaration(current) || ts.isMethodDeclaration(current) ||
      ts.isFunctionExpression(current) || ts.isArrowFunction(current)) && current.name) {
      return current.name.getText();
    }
    if ((ts.isFunctionExpression(current) || ts.isArrowFunction(current)) && !current.name) {
      return '(anonymous function)';
    }
    if (ts.isVariableDeclaration(current) && current.initializer &&
      (ts.isArrowFunction(current.initializer) || ts.isFunctionExpression(current.initializer))) {
      return current.name.getText();
    }
  }
  return '(module scope)';
}
function isImportOrDeclarationIdentifier(node) {
  let current = node;
  for (let i = 0; i < 4 && current.parent; i++, current = current.parent) {
    if (ts.isImportDeclaration(current) || ts.isExportDeclaration(current) ||
      ts.isImportClause(current) || ts.isImportSpecifier(current) ||
      ts.isNamespaceImport(current) || ts.isExportSpecifier(current)) return true;
  }
  return false;
}

// Collect function-like named exports from every service module.
for (const source of services) {
  for (const diagnostic of source.parseDiagnostics) {
    parseErrors.push({ file: fileOf(source), message: ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n') });
  }
  const moduleSymbol = checker.getSymbolAtLocation(source);
  if (!moduleSymbol) continue;
  for (const exportSymbol of checker.getExportsOfModule(moduleSymbol)) {
    const target = unwrapAlias(exportSymbol);
    const declarations = (target?.declarations ?? []).filter(callableDeclaration);
    if (!declarations.length) continue;
    const declaration = declarations[0];
    const declarationSource = declaration.getSourceFile();
    if (!services.includes(declarationSource)) continue;
    const key = declarationSource.fileName + '::' + target.getName();
    if (!exported.has(key)) {
      exported.set(key, {
        key,
        name: exportSymbol.getName(),
        symbol: target,
        file: fileOf(declarationSource),
        line: lineOf(declaration, declarationSource),
        declarationKind: ts.isFunctionDeclaration(declaration) ? 'function' : 'function-value',
        callsites: [],
        references: [],
      });
    }
  }
}

// Resolve imports/re-exports to the original symbol and inventory all in-source references.
const bySymbol = new Map([...exported.values()].map((item) => [item.symbol, item]));
for (const source of sources) {
  for (const diagnostic of source.parseDiagnostics) {
    parseErrors.push({ file: fileOf(source), message: ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n') });
  }
  function visit(node) {
    if (ts.isIdentifier(node) && !isImportOrDeclarationIdentifier(node)) {
      const raw = checker.getSymbolAtLocation(node);
      const target = unwrapAlias(raw);
      const item = target ? bySymbol.get(target) : null;
      if (item) {
        const parent = node.parent;
        const isCall = ts.isCallExpression(parent) && parent.expression === node;
        const sourceFile = node.getSourceFile();
        const referenceFile = fileOf(sourceFile);
        const reference = {
          file: referenceFile,
          line: lineOf(node, sourceFile),
          enclosingFunction: enclosingFunction(node),
          consumerKind: consumerKind(referenceFile),
          kind: isCall ? 'call' : 'reference',
        };
        if (isCall) item.callsites.push(reference);
        else item.references.push(reference);
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
}

const entries = [...exported.values()].map(({ symbol, key, ...item }) => ({
  ...item,
  callsites: item.callsites.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line),
  references: item.references.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line),
})).sort((a, b) => a.file.localeCompare(b.file) || a.name.localeCompare(b.name));
function countConsumers(references) {
  return references.reduce((counts, reference) => {
    counts[reference.consumerKind] = (counts[reference.consumerKind] ?? 0) + 1;
    return counts;
  }, {});
}
const allCallsites = entries.flatMap((entry) => entry.callsites);
const allReferences = entries.flatMap((entry) => entry.references);
const report = {
  sourceFileCount: sources.length,
  serviceFileCount: services.length,
  exportedServiceFunctionCount: entries.length,
  calledExportCount: entries.filter((entry) => entry.callsites.length > 0).length,
  uncalledExportCount: entries.filter((entry) => entry.callsites.length === 0).length,
  callsiteConsumerCounts: countConsumers(allCallsites),
  referenceConsumerCounts: countConsumers(allReferences),
  parseErrors,
  exports: entries,
};

if (process.argv.includes('--json')) {
  process.stdout.write(JSON.stringify(report, null, 2) + '\n');
} else {
  console.log('Service call-graph audit: ' + report.sourceFileCount + ' TS/TSX files, ' +
    report.serviceFileCount + ' service modules.');
  console.log('Exported callable service functions: ' + report.exportedServiceFunctionCount +
    '; with in-source calls: ' + report.calledExportCount +
    '; without detected calls: ' + report.uncalledExportCount + '.');
  console.log('Callsite consumer layers: ' + JSON.stringify(report.callsiteConsumerCounts));
  console.log('Reference consumer layers: ' + JSON.stringify(report.referenceConsumerCounts));
  for (const entry of entries) {
    console.log(entry.file + ':' + entry.line + ' ' + entry.name +
      ' | calls=' + entry.callsites.length + ' | references=' + entry.references.length);
    for (const call of entry.callsites) {
      console.log('  -> ' + call.file + ':' + call.line + ' [' + call.enclosingFunction + ']');
    }
  }
  if (parseErrors.length) {
    console.error('TypeScript parse errors:');
    for (const error of parseErrors) console.error('- ' + error.file + ': ' + error.message);
  }
}
if (parseErrors.length) process.exitCode = 1;
