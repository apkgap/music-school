#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const ts = require("../node_modules/typescript");

const FRONTEND_DIR = path.resolve(import.meta.dirname, "..");
const TARGET_ROOTS = [
  path.join(FRONTEND_DIR, "src", "app"),
  path.join(FRONTEND_DIR, "src", "components"),
];

const TAG_ELEMENT_ALIAS = {
  div: "box",
  span: "text",
  p: "desc",
  h1: "title",
  h2: "heading",
  h3: "subheading",
  h4: "label-title",
  a: "link",
  Link: "link",
  button: "btn",
  input: "input",
  select: "select",
  textarea: "textarea",
  label: "label",
  form: "form",
  table: "table",
  thead: "thead",
  tbody: "tbody",
  tr: "row",
  th: "th",
  td: "cell",
  ul: "list",
  ol: "list",
  li: "item",
  i: "icon",
  img: "img",
  svg: "svg",
  path: "svg-path",
  circle: "svg-circle",
  rect: "svg-rect",
  line: "svg-line",
  polyline: "svg-polyline",
  polygon: "svg-polygon",
  section: "section",
  header: "header",
  footer: "footer",
  nav: "nav",
  aside: "aside",
  main: "main",
  strong: "strong",
  small: "small",
  code: "code",
  pre: "pre",
};

function toKebab(str) {
  return str
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();
}

function deriveSectionFromFile(filePath) {
  const rel = path.relative(path.join(FRONTEND_DIR, "src"), filePath).replace(/\\/g, "/");
  if (rel === "app/page.tsx") return "dashboard";
  if (rel === "app/layout.tsx") return "root-layout";
  if (rel === "app/loading.tsx") return "app-loading";

  if (rel.startsWith("app/")) {
    const parts = rel
      .replace(/^app\//, "")
      .replace(/\/(page|loading|layout)\.tsx$/, "")
      .split("/")
      .map((p) => {
        if (p === "[id]") return "detail";
        if (p.startsWith("[") && p.endsWith("]")) return p.slice(1, -1);
        return p;
      });
    const suffix = rel.endsWith("/loading.tsx") ? "-loading" : "";
    return toKebab(parts.join("-")) + suffix;
  }

  const base = path.basename(filePath, ".tsx");
  return toKebab(base);
}

function collectTsxFiles(dir) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectTsxFiles(full));
    } else if (entry.isFile() && entry.name.endsWith(".tsx")) {
      results.push(full);
    }
  }
  return results.sort();
}

function getTagName(opening) {
  const tag = opening.tagName;
  if (ts.isIdentifier(tag)) return tag.text;
  return null;
}

function isTargetTag(tagName) {
  if (!tagName) return false;
  if (tagName === "Link") return true;
  return /^[a-z]/.test(tagName);
}

function getAttr(opening, attrName) {
  for (const prop of opening.attributes.properties) {
    if (ts.isJsxAttribute(prop) && ts.isIdentifier(prop.name) && prop.name.text === attrName) {
      return prop;
    }
  }
  return null;
}

function getStaticStringFromAttr(attr) {
  if (!attr || !attr.initializer) return null;
  if (ts.isStringLiteral(attr.initializer)) return attr.initializer.text;
  if (
    ts.isJsxExpression(attr.initializer) &&
    attr.initializer.expression &&
    (ts.isStringLiteral(attr.initializer.expression) ||
      ts.isNoSubstitutionTemplateLiteral(attr.initializer.expression))
  ) {
    return attr.initializer.expression.text;
  }
  return null;
}

function hasMusicSchoolClass(classAttr, sourceFile) {
  if (!classAttr || !classAttr.initializer) return false;
  const text = classAttr.initializer.getText(sourceFile);
  return /\bmusic-school-[a-z0-9_-]+/.test(text);
}

function extractExistingSection(sourceFile) {
  let found = null;
  function visit(node) {
    if (found) return;
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const idAttr = getAttr(node, "id");
      const idVal = getStaticStringFromAttr(idAttr);
      if (idVal && idVal.startsWith("music-school-") && !idVal.includes("__")) {
        const clsAttr = getAttr(node, "className");
        const clsVal = getStaticStringFromAttr(clsAttr);
        if (clsVal) {
          const m = clsVal.match(/\b(music-school-[a-z0-9-]+)(?:\s|$)/);
          if (m && !m[1].includes("__")) {
            found = m[1].replace(/^music-school-/, "");
            return;
          }
        }
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(sourceFile);
  return found;
}

function findEnclosingMaps(node) {
  const maps = [];
  let cur = node.parent;
  while (cur) {
    if (
      (ts.isArrowFunction(cur) || ts.isFunctionExpression(cur)) &&
      cur.parent &&
      ts.isCallExpression(cur.parent) &&
      ts.isPropertyAccessExpression(cur.parent.expression) &&
      cur.parent.expression.name.text === "map" &&
      cur.parent.arguments[0] === cur
    ) {
      maps.push(cur);
    }
    cur = cur.parent;
  }
  return maps.reverse();
}

function getOrPlanMapIndexVar(fnNode, depth, mapPlans, sourceFile) {
  if (mapPlans.has(fnNode)) return mapPlans.get(fnNode);
  if (fnNode.parameters.length >= 2) {
    const p1 = fnNode.parameters[1];
    if (ts.isIdentifier(p1.name)) {
      const plan = { varName: p1.name.text, needsParamEdit: false };
      mapPlans.set(fnNode, plan);
      return plan;
    }
  }
  // Needs to add an index parameter if there is 1 parameter (or 0)
  const used = new Set();
  const fnText = fnNode.getText(sourceFile);
  let idxName = `_idx${depth === 0 ? "" : depth}`;
  while (fnText.includes(idxName) || used.has(idxName)) {
    idxName = `_${idxName}`;
  }
  used.add(idxName);
  const plan = {
    varName: idxName,
    needsParamEdit: fnNode.parameters.length <= 1,
    fnNode,
  };
  mapPlans.set(fnNode, plan);
  return plan;
}

function buildClassInsertion(classAttr, bemClass, sourceFile) {
  const init = classAttr.initializer;
  if (!init) return null;
  if (ts.isStringLiteral(init)) {
    const quote = init.getText(sourceFile)[0];
    const inner = init.text.trim();
    const next = inner ? `${bemClass} ${inner}` : bemClass;
    return {
      start: init.getStart(sourceFile),
      end: init.getEnd(),
      text: `${quote}${next}${quote}`,
    };
  }
  if (ts.isJsxExpression(init) && init.expression) {
    const expr = init.expression;
    if (ts.isTemplateExpression(expr)) {
      const pos = expr.head.getStart(sourceFile) + 1; // right after `
      return {
        start: pos,
        end: pos,
        text: `${bemClass} `,
      };
    }
    if (ts.isNoSubstitutionTemplateLiteral(expr)) {
      const pos = expr.getStart(sourceFile) + 1;
      return {
        start: pos,
        end: pos,
        text: `${bemClass} `,
      };
    }
    // Arbitrary expression e.g. className={clsx(...)} or className={cond ? "a" : "b"}
    const exprText = expr.getText(sourceFile);
    return {
      start: init.getStart(sourceFile),
      end: init.getEnd(),
      text: `{\`${bemClass} \${${exprText}}\`}`,
    };
  }
  return null;
}

function inferElementSlug(opening, tagName, usedBemCounts, section) {
  const clsAttr = getAttr(opening, "className");
  if (clsAttr && clsAttr.initializer) {
    const txt = clsAttr.initializer.getText();
    const bemMatch = txt.match(new RegExp(`music-school-${section}__([a-z0-9-]+)`));
    if (bemMatch) return bemMatch[1];
  }
  const base = TAG_ELEMENT_ALIAS[tagName] || toKebab(tagName);
  const count = (usedBemCounts.get(base) || 0) + 1;
  usedBemCounts.set(base, count);
  return count === 1 ? base : `${base}-${count}`;
}

function processFile(filePath, mode) {
  const content = fs.readFileSync(filePath, "utf8");
  const sourceFile = ts.createSourceFile(filePath, content, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);

  const section = extractExistingSection(sourceFile) || deriveSectionFromFile(filePath);
  const blockClass = `music-school-${section}`;

  const usedIds = new Set();
  const usedBemCounts = new Map();
  const mapPlans = new Map();
  const nodes = [];

  function collect(node) {
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const tagName = getTagName(node);
      if (isTargetTag(tagName)) {
        const idAttr = getAttr(node, "id");
        const staticId = getStaticStringFromAttr(idAttr);
        if (staticId) usedIds.add(staticId);
        nodes.push({ node, tagName });
      }
    }
    ts.forEachChild(node, collect);
  }
  collect(sourceFile);

  const edits = [];
  const issues = [];
  let isFirstTarget = true;

  for (const { node, tagName } of nodes) {
    const idAttr = getAttr(node, "id");
    const classAttr = getAttr(node, "className");
    const maps = findEnclosingMaps(node);

    const hasId = Boolean(idAttr);
    const hasCls = Boolean(classAttr);
    const hasBem = hasMusicSchoolClass(classAttr, sourceFile);
    const orderWrong =
      idAttr &&
      classAttr &&
      classAttr.getStart(sourceFile) < idAttr.getStart(sourceFile);

    const staticId = getStaticStringFromAttr(idAttr);
    const needsLoopSuffix = maps.length > 0 && hasId && staticId !== null;

    if (!hasId || !hasCls || !hasBem || orderWrong || needsLoopSuffix) {
      const elemSlug = isFirstTarget ? null : inferElementSlug(node, tagName, usedBemCounts, section);
      const targetBemClass = isFirstTarget ? blockClass : `${blockClass}__${elemSlug}`;

      let targetIdExpr;
      if (hasId && !needsLoopSuffix) {
        targetIdExpr = null; // keep existing id
      } else {
        let baseId = staticId || (isFirstTarget ? blockClass : `${blockClass}-${elemSlug}`);
        if (!staticId) {
          while (usedIds.has(baseId)) {
            const c = (usedBemCounts.get(`id:${baseId}`) || 1) + 1;
            usedBemCounts.set(`id:${baseId}`, c);
            baseId = `${baseId}-${c}`;
          }
          usedIds.add(baseId);
        }

        if (maps.length > 0) {
          const suffixes = maps.map((fn, idx) => {
            const plan = getOrPlanMapIndexVar(fn, idx, mapPlans, sourceFile);
            return `\${${plan.varName}}`;
          });
          targetIdExpr = `{\`${baseId}-${suffixes.join("-")}\`}`;
        } else {
          targetIdExpr = `"${baseId}"`;
        }
      }

      if (mode === "check") {
        const line = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1;
        const reasons = [];
        if (!hasId) reasons.push("missing id");
        if (needsLoopSuffix) reasons.push("static id inside .map()");
        if (!hasCls) reasons.push("missing className");
        else if (!hasBem) reasons.push("missing music-school-* BEM class");
        if (orderWrong) reasons.push("className appears before id");
        issues.push(`${path.relative(FRONTEND_DIR, filePath)}:${line} <${tagName}> (${reasons.join(", ")})`);
      } else {
        // Apply edits for this JSX opening / self-closing element
        if (orderWrong && idAttr && classAttr) {
          // Move existing (or loop-updated) id right before className
          const nextIdAttrText = needsLoopSuffix ? `id=${targetIdExpr}` : idAttr.getText(sourceFile);
          edits.push({
            start: idAttr.getFullStart(),
            end: idAttr.getEnd(),
            text: "",
          });

          const clsStart = classAttr.getStart(sourceFile);
          edits.push({ start: clsStart, end: clsStart, text: `${nextIdAttrText} ` });

          if (!hasBem) {
            const clsEdit = buildClassInsertion(classAttr, targetBemClass, sourceFile);
            if (clsEdit) edits.push(clsEdit);
          }
        } else {
          if (!hasId && !hasCls) {
            const tagEnd = node.tagName.getEnd();
            edits.push({
              start: tagEnd,
              end: tagEnd,
              text: ` id=${targetIdExpr} className="${targetBemClass}"`,
            });
          } else {
            if (!hasId || needsLoopSuffix) {
              if (idAttr && needsLoopSuffix) {
                edits.push({
                  start: idAttr.getStart(sourceFile),
                  end: idAttr.getEnd(),
                  text: `id=${targetIdExpr}`,
                });
              } else if (classAttr) {
                const clsStart = classAttr.getStart(sourceFile);
                edits.push({
                  start: clsStart,
                  end: clsStart,
                  text: `id=${targetIdExpr} `,
                });
              } else {
                const tagEnd = node.tagName.getEnd();
                edits.push({
                  start: tagEnd,
                  end: tagEnd,
                  text: ` id=${targetIdExpr}`,
                });
              }
            }

            if (!hasCls) {
              const insertPos =
                idAttr && !needsLoopSuffix ? idAttr.getEnd() : node.tagName.getEnd();
              edits.push({
                start: insertPos,
                end: insertPos,
                text: ` className="${targetBemClass}"`,
              });
            } else if (!hasBem) {
              const clsEdit = buildClassInsertion(classAttr, targetBemClass, sourceFile);
              if (clsEdit) edits.push(clsEdit);
            }
          }
        }
      }
    }

    isFirstTarget = false;
  }

  if (mode === "write") {
    // Add index parameter to .map((param) => ...) where needed
    for (const plan of mapPlans.values()) {
      if (!plan.needsParamEdit) continue;
      const fn = plan.fnNode;
      if (fn.parameters.length === 0) {
        const openParen = content.indexOf("(", fn.getStart(sourceFile));
        const closeParen = content.indexOf(")", openParen);
        if (openParen !== -1 && closeParen !== -1) {
          edits.push({
            start: openParen + 1,
            end: closeParen,
            text: `_, ${plan.varName}`,
          });
        }
        continue;
      }
      const p0 = fn.parameters[0];
      const p0Text = content.slice(p0.getStart(sourceFile), p0.getEnd());
      const between = content.slice(fn.getStart(sourceFile), p0.getStart(sourceFile));
      if (between.includes("(")) {
        // Already wrapped in parens: .map((p0) => ...)
        edits.push({
          start: p0.getEnd(),
          end: p0.getEnd(),
          text: `, ${plan.varName}`,
        });
      } else {
        // Unparenthesized single param: .map(p0 => ...)
        edits.push({
          start: p0.getStart(sourceFile),
          end: p0.getEnd(),
          text: `(${p0Text}, ${plan.varName})`,
        });
      }
    }

    if (edits.length > 0) {
      // Sort edits descending by start, then end (so non-overlapping insertions at same start stay ordered)
      edits.sort((a, b) => b.start - a.start || b.end - a.end);
      let nextContent = content;
      for (const e of edits) {
        nextContent = nextContent.slice(0, e.start) + e.text + nextContent.slice(e.end);
      }
      fs.writeFileSync(filePath, nextContent, "utf8");
    }
  }

  return { editsCount: edits.length, issues };
}

const args = process.argv.slice(2);
const mode = args.includes("--write") ? "write" : "check";
const files = TARGET_ROOTS.flatMap(collectTsxFiles);

let totalIssues = [];
let modifiedFiles = 0;

for (const file of files) {
  const { editsCount, issues } = processFile(file, mode);
  if (mode === "write" && editsCount > 0) modifiedFiles++;
  if (issues.length > 0) totalIssues.push(...issues);
}

if (mode === "write") {
  console.log(`Updated ${modifiedFiles} of ${files.length} files.`);
} else {
  if (totalIssues.length === 0) {
    console.log(`PASS: All ${files.length} files satisfy id-before-className and music-school-* BEM rules.`);
    process.exit(0);
  } else {
    console.error(`FAIL: Found ${totalIssues.length} element issues across ${files.length} files:`);
    for (const issue of totalIssues.slice(0, 50)) {
      console.error(`  - ${issue}`);
    }
    if (totalIssues.length > 50) {
      console.error(`  ... and ${totalIssues.length - 50} more.`);
    }
    process.exit(1);
  }
}
