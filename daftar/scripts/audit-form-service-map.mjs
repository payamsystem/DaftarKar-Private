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
const sources = program.getSourceFiles().filter((source) =>
  !source.isDeclarationFile && source.fileName.startsWith(root + sep) &&
  /\.(?:ts|tsx|mts|cts)$/.test(source.fileName));
const relativeFile = (source) => relative(root, source.fileName).split(sep).join('/');
const lineOf = (node, source) => source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
const parseErrors = [];

function unwrapAlias(symbol) {
  let current = symbol;
  const seen = new Set();
  while (current && (current.flags & ts.SymbolFlags.Alias) && !seen.has(current)) {
    seen.add(current);
    current = checker.getAliasedSymbol(current);
  }
  return current;
}
function declarationsFor(symbol) {
  return unwrapAlias(symbol)?.declarations ?? [];
}
function exportedFunctionName(declaration) {
  if (ts.isFunctionDeclaration(declaration) && declaration.name) return declaration.name.text;
  if (ts.isVariableDeclaration(declaration) && declaration.initializer &&
      (ts.isArrowFunction(declaration.initializer) || ts.isFunctionExpression(declaration.initializer)) &&
      ts.isIdentifier(declaration.name)) return declaration.name.text;
  return null;
}
function enclosingRegisteredComponent(node, components) {
  for (let current = node.parent; current; current = current.parent) {
    let candidate = null;
    if ((ts.isFunctionDeclaration(current) || ts.isMethodDeclaration(current)) && current.name) {
      candidate = current.name.text;
    } else if ((ts.isArrowFunction(current) || ts.isFunctionExpression(current)) &&
        ts.isVariableDeclaration(current.parent) && ts.isIdentifier(current.parent.name)) {
      candidate = current.parent.name.text;
    }
    if (candidate && components.has(candidate)) return candidate;
  }
  return null;
}

const formHost = sources.find((source) => relativeFile(source) === 'components/forms/FormHost.tsx');
if (!formHost) throw new Error('Could not locate components/forms/FormHost.tsx.');
const formTypeDeclaration = sources.flatMap((source) => source.statements)
  .find((statement) => ts.isTypeAliasDeclaration(statement) && statement.name.text === 'FormType');
if (!formTypeDeclaration) throw new Error('Could not locate the FormType type alias.');
const formTypeType = checker.getTypeFromTypeNode(formTypeDeclaration.type);
const declaredFormTypes = (formTypeType.isUnion() ? formTypeType.types : [formTypeType])
  .filter((member) => (member.flags & ts.TypeFlags.StringLiteral) !== 0)
  .map((member) => member.value);

const componentImports = new Map();
for (const statement of formHost.statements) {
  if (!ts.isImportDeclaration(statement) || !statement.importClause?.namedBindings ||
      !ts.isNamedImports(statement.importClause.namedBindings)) continue;
  const moduleName = statement.moduleSpecifier;
  if (!ts.isStringLiteral(moduleName) || !moduleName.text.startsWith('./')) continue;
  for (const element of statement.importClause.namedBindings.elements) {
    const localName = element.name.text;
    const symbol = checker.getSymbolAtLocation(element.name);
    const target = declarationsFor(symbol).find((decl) => exportedFunctionName(decl));
    componentImports.set(localName, {
      component: target ? exportedFunctionName(target) : null,
      file: target ? relativeFile(target.getSourceFile()) : null,
    });
  }
}

let registry;
function findRegistry(node) {
  if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.name.text === 'REGISTRY' &&
      node.initializer && ts.isObjectLiteralExpression(node.initializer)) registry = node.initializer;
  ts.forEachChild(node, findRegistry);
}
findRegistry(formHost);
if (!registry) throw new Error('Could not locate the FormHost REGISTRY object.');

const registryEntries = [];
const registryErrors = [];
const seenKeys = new Set();
for (const property of registry.properties) {
  if (!ts.isPropertyAssignment(property)) continue;
  const key = ts.isIdentifier(property.name) || ts.isStringLiteral(property.name) ? property.name.text : null;
  const value = ts.isIdentifier(property.initializer) ? property.initializer.text : null;
  if (!key || !value) {
    registryErrors.push('Registry contains a non-static key or component reference.');
    continue;
  }
  if (seenKeys.has(key)) registryErrors.push('Duplicate FormType registry key: ' + key);
  seenKeys.add(key);
  const target = componentImports.get(value);
  if (!target?.component || !target.file) {
    registryErrors.push('Registry component could not be resolved: ' + key + ' -> ' + value);
    continue;
  }
  registryEntries.push({ formType: key, component: target.component, file: target.file });
}
for (const formType of declaredFormTypes) {
  if (!seenKeys.has(formType)) registryErrors.push('FormType is missing from FormHost registry: ' + formType);
}
for (const key of seenKeys) {
  if (!declaredFormTypes.includes(key)) registryErrors.push('FormHost registry key is absent from FormType: ' + key);
}

const componentToForm = new Map(registryEntries.map((entry) => [entry.component, entry]));
const serviceCalls = [];
for (const source of sources) {
  for (const diagnostic of source.parseDiagnostics) {
    parseErrors.push({ file: relativeFile(source), message: ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n') });
  }
  function visit(node) {
    if (ts.isCallExpression(node)) {
      const component = enclosingRegisteredComponent(node, componentToForm);
      const form = component ? componentToForm.get(component) : null;
      if (form) {
        const expression = node.expression;
        const symbolNode = ts.isPropertyAccessExpression(expression) ? expression.name : expression;
        const symbol = ts.isIdentifier(symbolNode) ? unwrapAlias(checker.getSymbolAtLocation(symbolNode)) : null;
        const declaration = symbol?.declarations?.find((decl) => {
          const file = decl.getSourceFile().fileName.replace(/\\/g, '/');
          return file.includes('/src/services/') && exportedFunctionName(decl);
        });
        if (declaration) {
          const serviceSource = declaration.getSourceFile();
          serviceCalls.push({
            formType: form.formType,
            component: form.component,
            formFile: form.file,
            service: exportedFunctionName(declaration),
            serviceFile: relativeFile(serviceSource),
            line: lineOf(node, source),
          });
        }
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
}

const mappedComponents = new Set(registryEntries.map((entry) => entry.component));
const exportedFormComponents = [];
for (const source of sources.filter((item) => relativeFile(item).startsWith('components/forms/') &&
    /(?:FinanceForms|CrmForms|WorkForms|MoreForms)\.tsx$/.test(relativeFile(item)))) {
  for (const statement of source.statements) {
    if (ts.isFunctionDeclaration(statement) && statement.name &&
        statement.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword) &&
        statement.parameters.some((parameter) => parameter.type?.getText(source).includes('Props<'))) {
      exportedFormComponents.push({ component: statement.name.text, file: relativeFile(source) });
    }
  }
}
const unregisteredComponents = exportedFormComponents.filter((item) => !mappedComponents.has(item.component));
const report = {
  sourceFileCount: sources.length,
  declaredFormTypeCount: declaredFormTypes.length,
  registryEntryCount: registryEntries.length,
  registeredComponents: registryEntries.sort((a, b) => a.formType.localeCompare(b.formType)),
  serviceCallCount: serviceCalls.length,
  serviceCalls: serviceCalls.sort((a, b) => a.formType.localeCompare(b.formType) ||
    a.component.localeCompare(b.component) || a.serviceFile.localeCompare(b.serviceFile) || a.line - b.line),
  unregisteredComponents,
  registryErrors,
  parseErrors,
};

if (process.argv.includes('--json')) process.stdout.write(JSON.stringify(report, null, 2) + '\n');
else {
  console.log(`Form registry audit: ${report.sourceFileCount} TS/TSX files scanned.`);
  console.log(`FormTypes: ${report.declaredFormTypeCount}; registry entries: ${report.registryEntryCount}; resolved Service calls: ${report.serviceCallCount}.`);
  for (const entry of report.registeredComponents) {
    const calls = report.serviceCalls.filter((call) => call.formType === entry.formType);
    console.log(`${entry.formType} -> ${entry.component} (${entry.file}) | Service calls=${calls.length}`);
    for (const call of calls) console.log(`  -> ${call.serviceFile}:${call.line} ${call.service}`);
  }
  console.log(`Unregistered exported form components: ${report.unregisteredComponents.length}`);
  for (const item of report.unregisteredComponents) console.log(`  -> ${item.file} ${item.component}`);
  for (const error of report.registryErrors) console.error(error);
  for (const error of report.parseErrors) console.error(error.file + ': ' + error.message);
}
if (report.registryErrors.length || report.parseErrors.length) process.exitCode = 1;
