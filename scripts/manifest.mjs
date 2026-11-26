// Builds custom-elements.json (Custom Elements Manifest schema 2.1.0) from meta/components.json.
// The same metadata feeds the docs site, and tests/meta.test.ts keeps it honest against the real elements.
import { readFileSync, writeFileSync } from 'node:fs';

const meta = JSON.parse(readFileSync('meta/components.json', 'utf8'));
const modules = new Map();

for (const c of meta.components) {
  const path = `src/components/${c.module}.ts`;
  const mod = modules.get(path) ?? { kind: 'javascript-module', path, declarations: [], exports: [] };
  modules.set(path, mod);
  mod.declarations.push({
    kind: 'class',
    name: c.class,
    tagName: c.tag,
    ...(c.extends
      ? {
          superclass: {
            name: meta.components.find((p) => p.tag === c.extends).class,
            module: `src/components/${meta.components.find((p) => p.tag === c.extends).module}.ts`,
          },
        }
      : {}),
    customElement: true,
    description: c.summary,
    attributes: c.attributes.map((a) => ({
      name: a.name,
      type: { text: a.type },
      ...(a.default !== '' ? { default: a.default } : {}),
      description: a.description,
    })),
    members: [
      ...c.attributes.map((a) => ({
        kind: 'field',
        name: a.name.replace(/-([a-z])/g, (_, ch) => ch.toUpperCase()),
        type: { text: a.type },
        attribute: a.name,
        description: a.description,
      })),
      ...c.properties.map((p) => ({ kind: 'field', name: p.name, description: p.description })),
      ...c.methods.map((m) => ({
        kind: 'method',
        name: m.name,
        description: `${m.signature}: ${m.description}`,
      })),
    ],
    events: c.events.map((e) => ({
      name: e.name,
      type: { text: e.detail.startsWith('{') || e.detail === 'void' ? `CustomEvent<${e.detail}>` : e.detail },
      description: e.description,
    })),
    slots: c.slots.map((s) => ({ name: s.name, description: s.description })),
    cssParts: c.parts.map((p) => ({ name: p.name, description: p.description })),
    cssProperties: c.cssProperties,
  });
  mod.exports.push(
    { kind: 'js', name: c.class, declaration: { name: c.class, module: path } },
    { kind: 'custom-element-definition', name: c.tag, declaration: { name: c.class, module: path } },
  );
}

const manifest = { schemaVersion: '2.1.0', readme: 'README.md', modules: [...modules.values()] };
writeFileSync('custom-elements.json', `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`custom-elements.json: ${meta.components.length} elements`);
