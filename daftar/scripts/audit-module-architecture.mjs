import { readFileSync } from 'node:fs';
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path';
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
const sourcePaths = parsed.fileNames
  .filter((file) => /\.(?:ts|tsx|mts|cts)$/.test(file))
  .map((file) => resolve(file))
  .sort();

const sourceSet = new Set(sourcePaths);
const resolutionCache = ts.createModuleResolutionCache(cwd, (name) => name, parsed.options);
const edges = [];
const unresolvedLocal = [];
const nonSourceLocalImports = [];
const parseErrors = [];
const nonLiteralDynamicImports = [];

function insideSource(file) {
  const rel = relative(sourceRoot, resolve(file));
  return rel !== '' && !rel.startsWith('..') && !isAbsolute(rel);
}

function moduleTarget(specifier, containingFile) {
  const result = ts.resolveModuleName(
    specifier,
    containingFile,
    parsed.options,
    ts.sys,
    resolutionCache,
  ).resolvedModule;

  if (!result) {
    if (specifier.startsWith('.') || specifier.startsWith('@/')) {
      const item = { from: relative(sourceRoot, containingFile).split(sep).join('/'), specifier };
      if (/\\.(?:css|scss|sass|less|svg|png|jpe?g|webp|gif|ico|json|xml|toml|ya?ml|kts)(?:\\?.*)?$/i.test(specifier) || specifier.includes('?raw')) {
        nonSourceLocalImports.push(item);
      } else {
        unresolvedLocal.push(item);
      }
    }
    return null;
  }

  const target = resolve(result.resolvedFileName);
  return insideSource(target) && sourceSet.has(target) ? target : null;
}

function addEdge(from, specifier, kind) {
  const target = moduleTarget(specifier, from);
  if (!target) return;

  edges.push({
    from: relative(sourceRoot, from).split(sep).join('/'),
    to: relative(sourceRoot, target).split(sep).join('/'),
    kind,
    specifier,
  });
}

function importKind(node) {
  const clause = node.importClause;
  if (!clause) return 'runtime';
  if (clause.isTypeOnly) return 'type-only';
  if (clause.name) return 'runtime';
  if (!clause.namedBindings) return 'runtime';
  if (ts.isNamespaceImport(clause.namedBindings)) return 'runtime';
  return clause.namedBindings.elements.some((element) => !element.isTypeOnly)
    ? 'runtime'
    : 'type-only';
}

function exportKind(node) {
  if (node.isTypeOnly) return 'type-only-re-export';
  if (node.exportClause && ts.isNamedExports(node.exportClause)) {
    return node.exportClause.elements.every((element) => element.isTypeOnly)
      ? 'type-only-re-export'
      : 'runtime-re-export';
  }
  return 'runtime-re-export';
}

for (const file of sourcePaths) {
  const text = readFileSync(file, 'utf8');
  const scriptKind = file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, scriptKind);

  for (const diagnostic of source.parseDiagnostics) {
    parseErrors.push({
      file: relative(sourceRoot, file).split(sep).join('/'),
      message: ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'),
    });
  }

  function visit(node) {
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
      addEdge(file, node.moduleSpecifier.text, importKind(node));
    } else if (ts.isExportDeclaration(node) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) {
      addEdge(file, node.moduleSpecifier.text, exportKind(node));
    } else if (
      ts.isCallExpression(node) &&
      node.expression.kind === ts.SyntaxKind.ImportKeyword
    ) {
      if (node.arguments.length === 1 && ts.isStringLiteralLike(node.arguments[0])) {
        addEdge(file, node.arguments[0].text, 'dynamic-import');
      } else {
        nonLiteralDynamicImports.push(relative(sourceRoot, file).split(sep).join('/'));
      }
    } else if (
      ts.isCallExpression(node) &&
      ts.isIdentifier(node.expression) &&
      node.expression.text === 'require' &&
      node.arguments.length === 1 &&
      ts.isStringLiteralLike(node.arguments[0])
    ) {
      addEdge(file, node.arguments[0].text, 'require');
    } else if (
      ts.isImportTypeNode(node) &&
      ts.isLiteralTypeNode(node.argument) &&
      ts.isStringLiteral(node.argument.literal)
    ) {
      addEdge(file, node.argument.literal.text, 'type-only-import-type');
    } else if (
      ts.isImportEqualsDeclaration(node) &&
      ts.isExternalModuleReference(node.moduleReference) &&
      node.moduleReference.expression &&
      ts.isStringLiteral(node.moduleReference.expression)
    ) {
      addEdge(file, node.moduleReference.expression.text, node.isTypeOnly ? 'type-only' : 'require');
    }

    ts.forEachChild(node, visit);
  }

  visit(source);
}

const runtimeKinds = new Set(['runtime', 'runtime-re-export', 'dynamic-import', 'require']);
const nodes = sourcePaths.map((file) => relative(sourceRoot, file).split(sep).join('/'));
const isTestSource = (file) =>
  /(?:^|\/)(?:__tests__|test)(?:\/|$)|\.(?:test|spec)\.(?:ts|tsx|mts|cts)$/i.test(file);
const productionNodes = nodes.filter((node) => !isTestSource(node));
const testNodes = nodes.filter(isTestSource);
const runtimeEdges = edges.filter(
  (edge) =>
    runtimeKinds.has(edge.kind) &&
    !isTestSource(edge.from) &&
    !isTestSource(edge.to),
);
const adjacency = new Map(productionNodes.map((node) => [node, []]));

for (const edge of runtimeEdges) adjacency.get(edge.from)?.push(edge.to);

let nextIndex = 0;
const stack = [];
const onStack = new Set();
const indexByNode = new Map();
const lowByNode = new Map();
const cycles = [];

function strongConnect(node) {
  indexByNode.set(node, nextIndex);
  lowByNode.set(node, nextIndex);
  nextIndex += 1;
  stack.push(node);
  onStack.add(node);

  for (const target of adjacency.get(node) ?? []) {
    if (!indexByNode.has(target)) {
      strongConnect(target);
      lowByNode.set(node, Math.min(lowByNode.get(node), lowByNode.get(target)));
    } else if (onStack.has(target)) {
      lowByNode.set(node, Math.min(lowByNode.get(node), indexByNode.get(target)));
    }
  }

  if (lowByNode.get(node) === indexByNode.get(node)) {
    const component = [];
    let current;
    do {
      current = stack.pop();
      onStack.delete(current);
      component.push(current);
    } while (current !== node);

    if (component.length > 1 || (adjacency.get(node) ?? []).includes(node)) {
      cycles.push(component.sort());
    }
  }
}

for (const node of productionNodes) {
  if (!indexByNode.has(node)) strongConnect(node);
}

function layer(file) {
  return file.split('/')[0] ?? '(root)';
}

const crossLayerCounts = {};
for (const edge of edges) {
  if (isTestSource(edge.from) || isTestSource(edge.to)) continue;
  const from = layer(edge.from);
  const to = layer(edge.to);
  if (from === to) continue;
  const key = `${from} -> ${to}`;
  crossLayerCounts[key] = (crossLayerCounts[key] ?? 0) + 1;
}

const kindCounts = {};
for (const edge of edges) kindCounts[edge.kind] = (kindCounts[edge.kind] ?? 0) + 1;

const report = {
  sourceRoot: 'src',
  sourceFileCount: sourcePaths.length,
  productionSourceFileCount: productionNodes.length,
  testSourceFileCount: testNodes.length,
  internalEdgeCount: edges.length,
  testInternalEdgeCount: edges.filter((edge) => isTestSource(edge.from) || isTestSource(edge.to)).length,
  runtimeEdgeCount: runtimeEdges.length,
  edgeKindCounts: kindCounts,
  runtimeCycleCount: cycles.length,
  runtimeCycles: cycles,
  unresolvedLocalImports: unresolvedLocal,
  nonSourceLocalImports,
  nonLiteralDynamicImports,
  parseErrorCount: parseErrors.length,
  parseErrors,
  crossLayerCounts: Object.fromEntries(
    Object.entries(crossLayerCounts).sort((a, b) => b[1] - a[1]),
  ),
  edges,
};

if (process.argv.includes('--json')) {
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
} else {
  console.log(`Module import audit: ${report.sourceFileCount} source files (${report.productionSourceFileCount} production, ${report.testSourceFileCount} tests), ${report.internalEdgeCount} internal edges.`);
  console.log(`Runtime graph: ${report.runtimeEdgeCount} edges, ${report.runtimeCycleCount} strongly connected component(s).`);
  console.log('Edge kinds:', JSON.stringify(report.edgeKindCounts));
  console.log('Cross-layer imports:', JSON.stringify(report.crossLayerCounts, null, 2));
  if (cycles.length) {
    console.log('Runtime import cycles:');
    for (const cycle of cycles) console.log(`- ${cycle.join(' <-> ')}`);
  } else {
    console.log('Runtime import cycles: none detected.');
  }
  if (nonLiteralDynamicImports.length) {
    console.log('Non-literal dynamic imports (cannot be statically resolved):', nonLiteralDynamicImports.join(', '));
  }
  if (nonSourceLocalImports.length) {
    console.log('Local asset/resource imports excluded from the TS graph:', nonSourceLocalImports.length);
  }
  if (unresolvedLocal.length) {
    console.log('Unresolved local imports (review; non-TS assets may be expected):');
    for (const item of unresolvedLocal) console.log(`- ${item.from} -> ${item.specifier}`);
  }
  if (parseErrors.length) {
    console.error('TypeScript parse errors:');
    for (const error of parseErrors) console.error(`- ${error.file}: ${error.message}`);
  }
}

if (parseErrors.length > 0) process.exitCode = 1;
if (process.env.MODULE_AUDIT_FAIL_ON_RUNTIME_CYCLE === '1' && cycles.length > 0) {
  process.exitCode = 1;
}
